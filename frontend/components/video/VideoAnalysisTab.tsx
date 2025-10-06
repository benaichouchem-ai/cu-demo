import React, { useState, useEffect, useRef } from 'react'
import { 
  Video, UploadCloud, Image as ImageIcon, AlertCircle, 
  CheckCircle2, FileVideo2, Loader2, Play, Clock, 
  BarChart3, Target
} from 'lucide-react'
import clsx from 'clsx'
import { useAnalyzers } from '../../hooks/useAnalyzers'
import { useVideoAnalysis } from '../../hooks/useVideoAnalysis'
import { AnalysisResults } from './AnalysisResults'
import { EnhancedSegmentedAnalysisResults } from './EnhancedSegmentedAnalysisResults'

export function VideoAnalysisTab() {
  console.log('📺 VIDEO ANALYSIS TAB COMPONENT LOADED!')
  
  const { analyzers, fetchAnalyzers, loadingAnalyzers } = useAnalyzers()
  const {
    file,
    setFile,
    selectedAnalyzer,
    setSelectedAnalyzer,
    analyzing,
    response,
    thumbIds,
    error,
    setError,
    onAnalyze,
    imageUrlFor
  } = useVideoAnalysis()

  const [dragActive, setDragActive] = useState(false)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoMetadata, setVideoMetadata] = useState<{
    duration: number
    width: number
    height: number
  } | null>(null)
  const [analyzerSegmentationMode, setAnalyzerSegmentationMode] = useState<string | null>(null)
  
  const videoRef = useRef<HTMLVideoElement>(null)

  // Fetch analyzers on component mount
  useEffect(() => {
    fetchAnalyzers()
  }, [fetchAnalyzers])

  // Fetch analyzer details when selected analyzer changes to get segmentationMode
  useEffect(() => {
    if (selectedAnalyzer) {
      const fetchAnalyzerDetails = async () => {
        try {
          console.log(`Fetching details for analyzer: ${selectedAnalyzer}`)
          const response = await fetch(`/api/analyzers/${selectedAnalyzer}`)
          console.log(`Response status: ${response.status}`)
          
          if (response.ok) {
            const analyzerDetails = await response.json()
            console.log('Analyzer details received:', analyzerDetails)
            
            const segmentationMode = analyzerDetails?.config?.segmentationMode || 'noSegmentation'
            setAnalyzerSegmentationMode(segmentationMode)
            console.log(`Analyzer ${selectedAnalyzer} segmentationMode:`, segmentationMode)
          } else {
            const errorText = await response.text()
            console.warn(`Failed to fetch details for analyzer ${selectedAnalyzer}. Status: ${response.status}, Error: ${errorText}`)
            setAnalyzerSegmentationMode(null)
          }
        } catch (error) {
          console.warn(`Error fetching analyzer details for ${selectedAnalyzer}:`, error)
          setAnalyzerSegmentationMode(null)
        }
      }
      fetchAnalyzerDetails()
    } else {
      setAnalyzerSegmentationMode(null)
    }
  }, [selectedAnalyzer])

  // Create and cleanup video URL when file changes
  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file)
      setVideoUrl(url)
      
      // Extract video metadata
      const video = document.createElement('video')
      video.preload = 'metadata'
      video.onloadedmetadata = () => {
        setVideoMetadata({
          duration: video.duration,
          width: video.videoWidth,
          height: video.videoHeight
        })
      }
      video.src = url
      
      return () => {
        URL.revokeObjectURL(url)
      }
    } else {
      setVideoUrl(null)
      setVideoMetadata(null)
    }
  }, [file])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  // Check if the selected analyzer uses segmentation
  const detectSegmentation = (analyzerId: string) => {
    // Custom analyzers that contain segmentation-related terms
    if (analyzerId.includes('segmented') || 
        analyzerId.includes('segment') || 
        analyzerId.toLowerCase().includes('auto') ||
        analyzerId.toLowerCase().includes('timeline')) {
      return true
    }
    
    // Check analyzer name patterns
    const analyzer = analyzers.find(a => a.id === analyzerId)
    if (analyzer) {
      const nameCheck = analyzer.name.toLowerCase()
      if (nameCheck.includes('segmented') || 
          nameCheck.includes('segment') || 
          nameCheck.includes('timeline') ||
          nameCheck.includes('auto') ||
          nameCheck.includes('compliance') ||
          nameCheck.includes('mcq')) {
        return true
      }
    }
    
    // Known prebuilt analyzers that support segmentation
    const segmentedAnalyzers = [
      'prebuilt-videoAnalyzer-segmented',
      // Add other known segmented analyzer IDs here
    ]
    
    // Custom analyzers created from segmented schemas (our schema files)
    const customSegmentedPatterns = [
      'simple_segmented',
      'compliance_segmented',
      'mcq_segmented',
      'custom-analyzer'  // Add our custom analyzer ID
    ]
    
    return segmentedAnalyzers.includes(analyzerId) || 
           customSegmentedPatterns.some(pattern => analyzerId.includes(pattern))
  }

  // Also check the response structure to detect segmented analysis
  const detectSegmentationFromResponse = (response: any) => {
    if (!response?.result?.contents?.[0]?.fields) {
      return false
    }
    
    const fields = response.result.contents[0].fields
    
    // Check if any field contains array data with valueArray (segmented structure)
    for (const fieldName in fields) {
      const field = fields[fieldName]
      if (field?.type === 'array' && field?.valueArray && Array.isArray(field.valueArray)) {
        // Check if the array items have the nested segmented structure
        const firstItem = field.valueArray[0]
        if (firstItem?.type === 'object' && firstItem?.valueObject) {
          console.log(`Detected segmented analysis from field: ${fieldName}`)
          return true
        }
      }
    }
    
    return false
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      setFile(e.target.files[0])
      setError(null)
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault(); e.stopPropagation(); setDragActive(false)
    if (e.dataTransfer.files?.length) {
      setFile(e.dataTransfer.files[0])
      setError(null)
    }
  }

  function onDragOver(e: React.DragEvent<HTMLDivElement>) { 
    e.preventDefault(); e.stopPropagation(); setDragActive(true) 
  }
  
  function onDragLeave(e: React.DragEvent<HTMLDivElement>) { 
    e.preventDefault(); e.stopPropagation(); setDragActive(false) 
  }

  const handleTimeSeek = (timeMs: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = timeMs / 1000
    }
  }

  // Check if analysis results are segmented based on reliable analyzer configuration
  const method1Check = (analyzerSegmentationMode === 'auto' || analyzerSegmentationMode === 'custom')
  const method2Check = response?.result?.contents?.[0]?.fields?.QatarLocations?.valueArray &&
    Array.isArray(response.result.contents[0].fields.QatarLocations.valueArray)
  const method3Check = response?.result?.contents?.[0]?.fields?.ComplianceAnalysis?.valueArray &&
    Array.isArray(response.result.contents[0].fields.ComplianceAnalysis.valueArray)
  const method4Check = response?.result?.contents?.[0]?.fields?.Segments?.valueArray &&
    Array.isArray(response.result.contents[0].fields.Segments.valueArray)
  
  const isSegmentedAnalysis = response && (method1Check || method2Check || method3Check || method4Check)
  
  // Debug logging for component selection
  console.log('🎯 VIDEO TAB COMPONENT SELECTION:', {
    hasResponse: !!response,
    analyzerSegmentationMode,
    method1Check: method1Check,
    method2Check: method2Check,
    method3Check: method3Check,
    method4Check: method4Check,
    isSegmentedAnalysis: isSegmentedAnalysis,
    fieldsAvailable: response?.result?.contents?.[0]?.fields ? Object.keys(response.result.contents[0].fields) : [],
  })
  
  // Debug logging to help understand the data structure
  if (response && response.result) {
    console.log('=== VIDEO ANALYSIS DEBUG ===')
    console.log('Analysis response structure:', response.result)
    console.log('Analyzer segmentation mode:', analyzerSegmentationMode)
    console.log('Selected analyzer:', selectedAnalyzer)
    console.log('Is segmented analysis:', isSegmentedAnalysis)
    
    if (response.result.contents && response.result.contents[0]) {
      console.log('First content item:', response.result.contents[0])
      if (response.result.contents[0].fields) {
        console.log('Available fields:', Object.keys(response.result.contents[0].fields))
        
        // Check each detection method
        const method1 = analyzerSegmentationMode === 'auto' || analyzerSegmentationMode === 'custom'
        console.log('Method 1 (segmentationMode):', method1)
        
        const complianceField = response.result.contents[0].fields.ComplianceAnalysis
        const method2 = complianceField && complianceField.valueArray && Array.isArray(complianceField.valueArray)
        console.log('Method 2 (ComplianceAnalysis field):', method2, complianceField)
        
        const segmentsField = response.result.contents[0].fields.Segments
        const method3 = segmentsField && segmentsField.valueArray && Array.isArray(segmentsField.valueArray)
        console.log('Method 3 (Segments field):', method3, segmentsField)
        
        // Check for Qatar locations in ComplianceAnalysis
        if (complianceField && complianceField.valueArray) {
          console.log('ComplianceAnalysis segments found:', complianceField.valueArray.length)
          // Check first segment for Qatar locations
          const firstSegment = complianceField.valueArray[0]
          if (firstSegment?.valueObject?.QatarLocations) {
            console.log('Qatar locations detected in first segment:', firstSegment.valueObject.QatarLocations)
          }
        }
      }
    }
    console.log('=== END DEBUG ===')
  }

  const selectedAnalyzerHasSegmentation = selectedAnalyzer ? analyzerSegmentationMode === 'auto' || analyzerSegmentationMode === 'custom' : false
  const selectedAnalyzerInfo = analyzers.find(a => a.id === selectedAnalyzer)

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center">
        <h2 className="text-3xl font-bold text-slate-900">Video Analysis</h2>
        <p className="text-slate-600 mt-2">Upload and analyze video content with AI</p>
        <div className="flex items-center justify-center gap-2 text-sm text-slate-500 mt-3">
          <Video className="h-4 w-4" />
          Powered by Azure Content Understanding
        </div>
      </div>

      {/* Centered Upload & Settings */}
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center mx-auto mb-4">
              <UploadCloud className="h-8 w-8 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-slate-900">Video Upload & Analysis</h3>
            <p className="text-slate-600 mt-1">Select a video file and analyzer to get started</p>
          </div>

          <div className="space-y-8">
            {/* Analyzer Selection */}
            <div>
              <label className="text-lg font-medium text-slate-700 block mb-4 text-center">Select Analyzer</label>
              <div className="space-y-4">
                <select
                  value={selectedAnalyzer}
                  onChange={e => setSelectedAnalyzer(e.target.value)}
                  disabled={loadingAnalyzers}
                  className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed text-center"
                >
                  <option value="">
                    {loadingAnalyzers ? 'Loading analyzers...' : 
                     analyzers.length === 0 ? 'No analyzers available' : 
                     'Select an analyzer...'}
                  </option>
                  {analyzers.map(analyzer => (
                    <option key={analyzer.id} value={analyzer.id}>
                      {analyzer.name} ({analyzer.id})
                    </option>
                  ))}
                </select>
                
                {/* Segmentation Indicator */}
                {selectedAnalyzer && (
                  <div className="flex items-center justify-between p-4 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-3">
                      <div className={clsx(
                        'flex items-center justify-center w-8 h-8 rounded-full',
                        selectedAnalyzerHasSegmentation
                          ? 'bg-purple-100'
                          : 'bg-blue-100'
                      )}>
                        {selectedAnalyzerHasSegmentation ? (
                          <BarChart3 className="h-4 w-4 text-purple-600" />
                        ) : (
                          <Target className="h-4 w-4 text-blue-600" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-slate-700">Analysis Mode</div>
                        <div className={clsx(
                          'flex items-center gap-1.5 text-xs font-medium',
                          selectedAnalyzerHasSegmentation
                            ? 'text-purple-700'
                            : 'text-blue-700'
                        )}>
                          {selectedAnalyzerHasSegmentation ? (
                            <>
                              <Clock className="h-3 w-3" />
                              Segmented Analysis
                            </>
                          ) : (
                            <>
                              <Video className="h-3 w-3" />
                              Single Analysis
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={clsx(
                        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium',
                        selectedAnalyzerHasSegmentation
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      )}>
                        <div className={clsx(
                          'w-1.5 h-1.5 rounded-full',
                          selectedAnalyzerHasSegmentation ? 'bg-purple-500' : 'bg-blue-500'
                        )}></div>
                        {selectedAnalyzerHasSegmentation ? 'Time-based segments' : 'Entire video'}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {selectedAnalyzerHasSegmentation 
                          ? 'Results broken down by time segments'
                          : 'Single analysis result for full video'
                        }
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Video Upload */}
            <div>
              <label className="text-lg font-medium text-slate-700 block mb-4 text-center">Upload Video</label>
              <div
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                className={clsx(
                  'relative border-2 border-dashed rounded-xl p-8 text-center transition-colors',
                  dragActive
                    ? 'border-indigo-400 bg-indigo-50'
                    : file
                    ? 'border-green-300 bg-green-50'
                    : 'border-slate-300 hover:border-slate-400'
                )}
              >
                <input
                  type="file"
                  accept="video/*"
                  onChange={onFileChange}
                  className={clsx(
                    "absolute inset-0 w-full h-full opacity-0 cursor-pointer",
                    file && "pointer-events-none"
                  )}
                />
                <div className="space-y-3">
                  {file ? (
                    <div className="space-y-4">
                      {/* Video Player */}
                      <div className="relative bg-black rounded-lg overflow-hidden">
                        <video
                          ref={videoRef}
                          controls
                          className="w-full max-h-64 object-contain"
                          preload="metadata"
                          src={videoUrl || undefined}
                        >
                          Your browser does not support the video tag.
                        </video>
                      </div>
                      
                      {/* File Info */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-center gap-4 text-sm">
                          <div className="flex items-center gap-2">
                            <FileVideo2 className="h-4 w-4 text-green-600" />
                            <span className="font-medium text-green-900">{file.name}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-center gap-6 text-xs text-slate-600">
                          <div className="flex items-center gap-1">
                            <span>Size:</span>
                            <span className="font-medium">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                          </div>
                          
                          {videoMetadata && (
                            <>
                              <div className="flex items-center gap-1">
                                <span>Duration:</span>
                                <span className="font-medium">{formatDuration(videoMetadata.duration)}</span>
                              </div>
                              
                              <div className="flex items-center gap-1">
                                <span>Resolution:</span>
                                <span className="font-medium">{videoMetadata.width}×{videoMetadata.height}</span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                      
                      {/* Change File Button */}
                      <div className="text-center">
                        <label className="inline-flex items-center gap-2 px-4 py-2 text-sm text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-medium rounded-lg transition-colors cursor-pointer">
                          <UploadCloud className="h-4 w-4" />
                          Change Video
                          <input
                            type="file"
                            accept="video/*"
                            onChange={onFileChange}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <>
                      <UploadCloud className={clsx('h-12 w-12 mx-auto', dragActive ? 'text-indigo-600' : 'text-slate-400')} />
                      <div>
                        <div className={clsx('font-medium', dragActive ? 'text-indigo-900' : 'text-slate-900')}>
                          {dragActive ? 'Drop your video here' : 'Upload a video file'}
                        </div>
                        <div className="text-sm text-slate-500">Drag & drop or click to browse</div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <button
                onClick={onAnalyze}
                disabled={!file || !selectedAnalyzer || analyzing}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-medium transition-all duration-200 transform hover:scale-[1.02] disabled:scale-100 text-lg"
              >
                {analyzing && <Loader2 className="h-5 w-5 animate-spin" />}
                <Play className="h-5 w-5" />
                {analyzing ? 'Analyzing...' : 'Start Analysis'}
              </button>
            </div>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="max-w-4xl mx-auto">
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-sm text-red-700">
                <AlertCircle className="h-4 w-4" />
                <div className="font-medium">Analysis Error</div>
              </div>
              <div className="text-sm text-red-600 mt-2">{error}</div>
              
              {/* Additional guidance for common errors */}
              {(error.includes('Video resolution') || error.includes('Video dimension')) && (
                <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="text-sm font-medium text-yellow-800 mb-1">💡 Video Format Requirements:</div>
                  <ul className="text-xs text-yellow-700 space-y-1">
                    <li>• Resolution must be between 320×240 (QVGA) and 1920×1080 (FHD)</li>
                    <li>• Try resizing your video using video editing software</li>
                    <li>• Common tools: FFmpeg, Handbrake, or online video resizers</li>
                  </ul>
                </div>
              )}
              
              {error.includes('content source') && !error.includes('Video resolution') && (
                <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="text-sm font-medium text-blue-800 mb-1">📋 Supported Formats:</div>
                  <div className="text-xs text-blue-700">
                    MP4, AVI, MOV, WMV, and other common video formats are supported.
                    Ensure your file is not corrupted and has valid video content.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Results Section - Full Width Below */}
        <div className="max-w-7xl mx-auto">
          {(() => {
            console.log('🎯 VideoAnalysisTab rendering decision:', {
              hasResponse: !!response,
              responseResult: !!response?.result,
              aboutToRenderEnhanced: !!response
            })
            return null
          })()}
          
          {response ? (
            // Always use EnhancedSegmentedAnalysisResults for better UI
            <EnhancedSegmentedAnalysisResults 
              data={response.result} 
              imageUrlFor={imageUrlFor}
              videoRef={videoRef}
              onTimeSeek={handleTimeSeek}
            />
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <div className="text-center py-12">
                <Video className="h-16 w-16 mx-auto text-slate-300 mb-4" />
                <h3 className="font-medium text-slate-900 text-xl">Ready to Analyze</h3>
                <p className="text-slate-600 mt-2">Upload a video and select an analyzer to get started</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
