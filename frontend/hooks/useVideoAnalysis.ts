import { useState, useCallback, useEffect } from 'react'
import axios from 'axios'
import { AnalyzeResponse } from '../types'
import { useAnalysisHistory } from './useAnalysisHistory'
import { useAnalyzers } from './useAnalyzers'

export function useVideoAnalysis() {
  const [file, setFile] = useState<File | null>(null)
  const [selectedAnalyzer, setSelectedAnalyzer] = useState('prebuilt-videoAnalyzer')
  const [analyzing, setAnalyzing] = useState(false)
  const [response, setResponse] = useState<AnalyzeResponse | null>(null)
  const [thumbIds, setThumbIds] = useState<string[]>([])
  const [cachedImages, setCachedImages] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  
  const { saveAnalysis } = useAnalysisHistory()
  const { analyzers } = useAnalyzers()

  // Cleanup blob URLs when component unmounts
  useEffect(() => {
    return () => {
      Object.values(cachedImages).forEach(blobUrl => {
        URL.revokeObjectURL(blobUrl)
      })
    }
  }, [cachedImages])

  // Cleanup blob URLs when starting new analysis
  const cleanupCachedImages = useCallback(() => {
    Object.values(cachedImages).forEach(blobUrl => {
      URL.revokeObjectURL(blobUrl)
    })
    setCachedImages({})
  }, [cachedImages])

  const extractThumbs = useCallback((r: AnalyzeResponse) => {
    const contents = r?.result?.contents || []
    console.log('Extracting thumbs from contents:', contents.length)
    
    const markdown = contents.map((c: any) => c.markdown || '').join('\n')
    console.log('Markdown content:', markdown.substring(0, 500) + '...')
    
    const ids: string[] = []
    
    // Method 1: Extract from markdown using regex
    const re = /keyFrame\.(\d+)\.jpg/g
    let m
    while ((m = re.exec(markdown)) !== null) {
      const imageId = `keyFrame.${m[1]}.jpg`
      ids.push(imageId)
      // console.log('Found keyframe from markdown:', imageId)
    }
    
    // Method 2: Try sequential numbering based on KeyFrameTimesMs array
    for (const c of contents) {
      if (c.KeyFrameTimesMs && Array.isArray(c.KeyFrameTimesMs)) {
        console.log('Found KeyFrameTimesMs:', c.KeyFrameTimesMs)
        
        // Try timestamp-based naming
        for (const timeMs of c.KeyFrameTimesMs) {
          const timestampId = `keyFrame.${timeMs}.jpg`
          if (!ids.includes(timestampId)) {
            ids.push(timestampId)
            console.log('Added timestamp-based ID:', timestampId)
          }
        }
        
        // Try sequential numbering (0, 1, 2, etc.)
        for (let i = 0; i < c.KeyFrameTimesMs.length; i++) {
          const sequentialId = `keyFrame.${i}.jpg`
          if (!ids.includes(sequentialId)) {
            ids.push(sequentialId)
            // console.log('Added sequential ID:', sequentialId)
          }
        }
        
        // Try without .jpg extension
        for (let i = 0; i < c.KeyFrameTimesMs.length; i++) {
          const noExtId = `keyFrame.${i}`
          if (!ids.includes(noExtId)) {
            ids.push(noExtId)
            console.log('Added no-extension ID:', noExtId)
          }
        }
      }
      
      const faces = c.faces || []
      for (const f of faces) if (f.faceId) ids.push(`face.${f.faceId}`)
    }
    
    const uniqueIds = Array.from(new Set(ids))
    console.log('Final unique IDs:', uniqueIds)
    setThumbIds(uniqueIds)
    return uniqueIds
  }, [])

  // Generate video thumbnails locally from the uploaded file
  const generateLocalThumbnails = useCallback(async (videoFile: File, keyframeTimes: number[]) => {
    console.log('Generating local thumbnails for', keyframeTimes.length, 'keyframes')
    const cached: Record<string, string> = {}
    
    try {
      // Create video element
      const video = document.createElement('video')
      video.preload = 'metadata'
      video.muted = true
      
      const videoUrl = URL.createObjectURL(videoFile)
      video.src = videoUrl
      
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve
        video.onerror = reject
      })
      
      console.log('Video loaded, duration:', video.duration)
      
      // Create canvas for thumbnail generation
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      
      if (!ctx) {
        throw new Error('Could not get canvas context')
      }
      
      // Set canvas size
      canvas.width = 320 // Smaller size for thumbnails
      canvas.height = 180
      
      for (let i = 0; i < keyframeTimes.length; i++) {
        const timeMs = keyframeTimes[i]
        const timeSeconds = timeMs / 1000
        
        try {
          // Seek to the timestamp
          video.currentTime = timeSeconds
          
          await new Promise((resolve) => {
            video.onseeked = resolve
            // Fallback timeout
            setTimeout(resolve, 1000)
          })
          
          // Draw current frame to canvas
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
          
          // Convert to blob URL
          const blob = await new Promise<Blob>((resolve) => {
            canvas.toBlob((blob) => {
              resolve(blob!)
            }, 'image/jpeg', 0.8)
          })
          
          const blobUrl = URL.createObjectURL(blob)
          const imageId = `keyFrame.${timeMs}.jpg`
          cached[imageId] = blobUrl
          
          // console.log(`✅ Generated local thumbnail for ${imageId}`)
          
        } catch (error) {
          console.warn(`Failed to generate thumbnail for ${timeMs}ms:`, error)
        }
      }
      
      // Cleanup
      URL.revokeObjectURL(videoUrl)
      
      console.log('Local thumbnail generation complete. Generated', Object.keys(cached).length, 'thumbnails')
      setCachedImages(cached)
      return cached
      
    } catch (error) {
      console.error('Failed to generate local thumbnails:', error)
      return {}
    }
  }, [])

  const onAnalyze = useCallback(async () => {
    if (!file) return
    setAnalyzing(true)
    setError(null)
    setResponse(null)
    setThumbIds([])
    cleanupCachedImages() // Clean up previous cached images
    const form = new FormData()
    form.append('analyzer_id', selectedAnalyzer)
    form.append('file', file)
    try {
      // Start operation (non-blocking)
      const startRes = await axios.post('/api/analyze/start', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      const operationLocation = startRes.data.operation_location
      
      // Capture video storage info from start response
      const videoStorageInfo = {
        analysis_id: startRes.data.analysis_id,
        video_stored: startRes.data.video_stored || false,
        video_info: startRes.data.video_info
      }
      
      console.log('📹 Video storage info:', videoStorageInfo)
      
      // Poll status until succeeded/failed
      let attempts = 0
      const maxAttempts = 600 // 600 * 2s = 20m safety
      while (attempts < maxAttempts) {
        attempts++
        const statusRes = await axios.get('/api/analyze/status', { params: { operation_location: operationLocation } })
        const payload = statusRes.data
        const status = String(payload.status || '').toLowerCase()
        if (status === 'succeeded') {
          const full = { result: payload.result || {}, operation_location: operationLocation }
          setResponse(full as any)
          const thumbs = extractThumbs(full as any)
          
          console.log('Analysis succeeded. Found thumb IDs:', thumbs)
          
          // Save to history
          if (file) {
            const analyzer = analyzers.find(a => a.id === selectedAnalyzer)
            const analyzerName = analyzer?.name || selectedAnalyzer
            
            // Detect segmentation from the actual results data - check all field types
            const hasSegments = !!(full.result?.contents?.[0]?.fields?.Segments?.valueArray?.length > 0)
            const hasComplianceAnalysis = !!(full.result?.contents?.[0]?.fields?.ComplianceAnalysis?.valueArray?.length > 0)
            const hasQatarLocations = !!(full.result?.contents?.[0]?.fields?.QatarLocations?.valueArray?.length > 0)
            
            // Check for Qatar locations nested within ComplianceAnalysis items
            const hasNestedQatarLocations = hasComplianceAnalysis && 
              full.result?.contents?.[0]?.fields?.ComplianceAnalysis?.valueArray?.some((item: any) => 
                item.valueObject?.QatarLocations?.valueArray?.length > 0
              )
            
            const hasSegmentation = hasSegments || hasComplianceAnalysis || hasQatarLocations || hasNestedQatarLocations
            
            console.log('🔍 Segmentation detection:', {
              analyzerHasSegmentation: analyzer?.hasSegmentation,
              dataHasSegments: hasSegments,
              dataHasComplianceAnalysis: hasComplianceAnalysis,
              dataHasQatarLocations: hasQatarLocations,
              dataHasNestedQatarLocations: hasNestedQatarLocations,
              finalHasSegmentation: hasSegmentation,
              segmentCount: (full.result?.contents?.[0]?.fields?.Segments?.valueArray?.length || 0),
              complianceAnalysisCount: (full.result?.contents?.[0]?.fields?.ComplianceAnalysis?.valueArray?.length || 0),
              qatarLocationsCount: (full.result?.contents?.[0]?.fields?.QatarLocations?.valueArray?.length || 0)
            })
            
            try {
              saveAnalysis(file, analyzerName, selectedAnalyzer, hasSegmentation, full.result, undefined, videoStorageInfo)
              console.log('Analysis saved to history successfully')
            } catch (historyError) {
              console.error('Failed to save analysis to history:', historyError)
            }
          }
          
          // Extract keyframe times for local thumbnail generation
          const contents = full.result?.contents || []
          const keyframeTimes: number[] = []
          for (const content of contents) {
            if (content.KeyFrameTimesMs && Array.isArray(content.KeyFrameTimesMs)) {
              keyframeTimes.push(...content.KeyFrameTimesMs)
            }
          }
          
          // Generate thumbnails locally from the video file
          if (keyframeTimes.length > 0 && file) {
            console.log('Generating local thumbnails for', keyframeTimes.length, 'keyframes...')
            await generateLocalThumbnails(file, keyframeTimes)
            console.log('Local thumbnail generation completed')
          } else {
            console.log('No keyframe times found or no video file available')
          }
          
          break
        }
        if (status === 'failed') {
          const errorMsg = 'Analysis failed (status endpoint).'
          setError(errorMsg)
          
          // Save failed analysis to history
          if (file) {
            const analyzer = analyzers.find(a => a.id === selectedAnalyzer)
            const analyzerName = analyzer?.name || selectedAnalyzer
            const hasSegmentation = analyzer?.hasSegmentation || false
            
            try {
              saveAnalysis(file, analyzerName, selectedAnalyzer, hasSegmentation, undefined, errorMsg, videoStorageInfo)
              console.log('Failed analysis saved to history')
            } catch (historyError) {
              console.error('Failed to save failed analysis to history:', historyError)
            }
          }
          
          break
        }
        await new Promise(r => setTimeout(r, 2000))
      }
      if (attempts >= maxAttempts) {
        const timeoutError = 'Polling timeout reached before completion.'
        setError(timeoutError)
        
        // Save timeout error to history
        if (file) {
          const analyzer = analyzers.find(a => a.id === selectedAnalyzer)
          const analyzerName = analyzer?.name || selectedAnalyzer
          const hasSegmentation = analyzer?.hasSegmentation || false
          
          // For timeout errors, we don't have video storage info
          const videoStorageInfo = {
            analysis_id: '',
            video_stored: false
          }
          
          try {
            saveAnalysis(file, analyzerName, selectedAnalyzer, hasSegmentation, undefined, timeoutError, videoStorageInfo)
            console.log('Timeout error saved to history')
          } catch (historyError) {
            console.error('Failed to save timeout error to history:', historyError)
          }
        }
      }
    } catch (e: any) {
      // Debug: Log the full error to see what we're getting
      console.error('Full error object:', e)
      console.error('Error response:', e.response)
      console.error('Error response data:', e.response?.data)
      
      // Extract detailed error message from backend response
      let errorMessage = 'Analysis failed.'
      
      if (e.response?.data?.detail) {
        // Backend returned a detailed error message
        errorMessage = e.response.data.detail
        console.log('Using error detail:', errorMessage)
      } else if (e.response?.data?.message) {
        errorMessage = e.response.data.message
        console.log('Using error message:', errorMessage)
      } else if (e.message) {
        errorMessage = e.message
        console.log('Using generic error message:', errorMessage)
      }
      
      console.error('Final error message set:', errorMessage)
      setError(errorMessage)
      
      // Save error to history
      if (file) {
        const analyzer = analyzers.find(a => a.id === selectedAnalyzer)
        const analyzerName = analyzer?.name || selectedAnalyzer
        const hasSegmentation = analyzer?.hasSegmentation || false
        
        // For general errors, we don't have video storage info
        const videoStorageInfo = {
          analysis_id: '',
          video_stored: false
        }
        
        try {
          saveAnalysis(file, analyzerName, selectedAnalyzer, hasSegmentation, undefined, errorMessage, videoStorageInfo)
          console.log('Error saved to history')
        } catch (historyError) {
          console.error('Failed to save error to history:', historyError)
        }
      }
    } finally {
      setAnalyzing(false)
    }
  }, [file, selectedAnalyzer, extractThumbs, generateLocalThumbnails, cleanupCachedImages, saveAnalysis, analyzers])

  const imageUrlFor = useCallback((id: string) => {
    console.log(`imageUrlFor called with id: ${id}`)
    console.log('Available cached images:', Object.keys(cachedImages))
    
    // First check if we have a cached blob URL
    if (cachedImages[id]) {
      console.log(`✅ Using cached image for ${id}:`, cachedImages[id])
      return cachedImages[id]
    }
    
    // Fallback to direct API call (may fail if operation expired)
    if (!response?.operation_location) {
      console.log(`❌ No operation_location available for ${id}`)
      return ''
    }
    
    const url = `/api/fetch_image?operation_location=${encodeURIComponent(response.operation_location)}&image_id=${encodeURIComponent(id)}`
    console.log(`⚠️ Using fallback URL for ${id}:`, url)
    return url
  }, [response?.operation_location, cachedImages])

  return {
    file,
    setFile,
    selectedAnalyzer,
    setSelectedAnalyzer,
    analyzing,
    response,
    setResponse,
    thumbIds,
    error,
    setError,
    onAnalyze,
    imageUrlFor
  }
}
