import React, { useState, useEffect, useRef } from 'react'
import { 
  Video, UploadCloud, Image as ImageIcon, AlertCircle, 
  CheckCircle2, FileVideo2, Loader2, Play, Clock, 
  BarChart3, Target, X
} from 'lucide-react'
import clsx from 'clsx'
import { useAnalyzers } from '../../hooks/useAnalyzers'
import { useVideoAnalysis } from '../../hooks/useVideoAnalysis'
import { AnalysisResults } from './AnalysisResults'
import { EnhancedSegmentedAnalysisResults } from './EnhancedSegmentedAnalysisResults'

export function VideoAnalysisTab() {
  const { analyzers, fetchAnalyzers, loadingAnalyzers } = useAnalyzers()
  const {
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
  } = useVideoAnalysis()

  const [dragActive, setDragActive] = useState(false)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoMetadata, setVideoMetadata] = useState<{
    duration: number
    width: number
    height: number
  } | null>(null)
  
  const videoRef = useRef<HTMLVideoElement>(null)

  // Fetch analyzers on component mount
  useEffect(() => {
    fetchAnalyzers()
  }, [fetchAnalyzers])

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
      
      return () => URL.revokeObjectURL(url)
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

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragIn = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const handleDragOut = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    
    const files = Array.from(e.dataTransfer.files)
    const videoFile = files.find(f => f.type.startsWith('video/'))
    if (videoFile) {
      setFile(videoFile)
      setResponse(null)
      setError(null)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files[0]) {
      setFile(files[0])
      setResponse(null)
      setError(null)
    }
  }

  const handleTimeSeek = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
    }
  }

  // Detect if the selected analyzer supports segmentation
  const isSegmentedAnalysis = response && response.result?.contents?.[0]?.fields?.Segments?.valueArray?.length > 0

  return (
    <div className="h-full max-w-6xl mx-auto">
      {/* Upload Section - Only show when no results */}
      {!response && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-6">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-xl">
              <Video className="h-10 w-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900 mb-3">Video Content Analysis</h1>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">
              Upload your video and select an analyzer to get comprehensive AI-powered content understanding
            </p>
          </div>

          {/* File Upload Area */}
          <div 
            className={clsx(
              "relative border-2 border-dashed rounded-3xl p-12 transition-all duration-300 mb-8",
              dragActive 
                ? "border-indigo-400 bg-indigo-50 scale-[1.02]" 
                : file 
                  ? "border-green-300 bg-green-50" 
                  : "border-slate-300 hover:border-slate-400 hover:bg-slate-50"
            )}
            onDragEnter={handleDragIn}
            onDragLeave={handleDragOut}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            
            {file ? (
              <div className="text-center space-y-6">
                <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-green-900 mb-2">{file.name}</h3>
                  <div className="text-green-700 space-y-1">
                    <div>Size: {(file.size / 1024 / 1024).toFixed(1)} MB</div>
                    {videoMetadata && (
                      <>
                        <div>Duration: {formatDuration(videoMetadata.duration)}</div>
                        <div>Resolution: {videoMetadata.width} × {videoMetadata.height}</div>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setFile(null)
                    setError(null)
                  }}
                  className="text-slate-600 hover:text-slate-800 underline font-medium"
                >
                  Choose different file
                </button>
              </div>
            ) : (
              <div className="text-center space-y-6">
                <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto">
                  <UploadCloud className="h-8 w-8 text-slate-400" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-slate-900 mb-2">Upload your video</h3>
                  <p className="text-slate-600 mb-2">Drag and drop your video file here, or click to browse</p>
                  <p className="text-sm text-slate-500">Supported: MP4, AVI, MOV, WMV and more</p>
                </div>
              </div>
            )}
          </div>

          {/* Analyzer Selection */}
          <div className="max-w-md mx-auto mb-8">
            <label className="block text-lg font-semibold text-slate-900 mb-3 text-center">
              Select Analyzer
            </label>
            <select
              value={selectedAnalyzer}
              onChange={(e) => setSelectedAnalyzer(e.target.value)}
              className="w-full px-6 py-4 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white text-lg"
              disabled={loadingAnalyzers}
            >
              {loadingAnalyzers ? (
                <option>Loading analyzers...</option>
              ) : (
                analyzers.map((analyzer) => (
                  <option key={analyzer.id} value={analyzer.id}>
                    {analyzer.name} {analyzer.hasSegmentation && '(Segmented)'}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Analyze Button */}
          <div className="flex justify-center mb-8">
            <button
              onClick={onAnalyze}
              disabled={!file || !selectedAnalyzer || analyzing}
              className="inline-flex items-center gap-3 px-10 py-4 bg-gradient-to-r from-indigo-500 to-purple-500 text-white rounded-2xl font-semibold text-lg hover:from-indigo-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 shadow-xl hover:shadow-2xl hover:scale-105"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Analyzing Video...
                </>
              ) : (
                <>
                  <Play className="h-6 w-6" />
                  Start Analysis
                </>
              )}
            </button>
          </div>

          {/* Error Display */}
          {error && (
            <div className="max-w-2xl mx-auto bg-red-50 border border-red-200 rounded-2xl p-6">
              <div className="flex items-center gap-3 text-red-700 mb-3">
                <AlertCircle className="h-6 w-6" />
                <div className="font-semibold text-lg">Analysis Error</div>
              </div>
              <div className="text-red-600 mb-4">{error}</div>
              
              {/* Additional guidance for common errors */}
              {(error.includes('Video resolution') || error.includes('Video dimension')) && (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                  <div className="font-semibold text-yellow-800 mb-2">💡 Video Format Requirements:</div>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    <li>• Resolution must be between 320×240 (QVGA) and 1920×1080 (FHD)</li>
                    <li>• Try resizing your video using video editing software</li>
                    <li>• Common tools: FFmpeg, Handbrake, or online video resizers</li>
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Results Layout - Only show when we have results */}
      {response && (
        <div className="space-y-6">
          {/* Video Player Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
                    <FileVideo2 className="h-6 w-6 text-indigo-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">{file?.name}</h2>
                    <div className="text-sm text-slate-600">
                      {file && `${(file.size / 1024 / 1024).toFixed(1)} MB`}
                      {videoMetadata && ` • ${formatDuration(videoMetadata.duration)} • ${videoMetadata.width}×${videoMetadata.height}`}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="px-4 py-2 bg-green-100 text-green-700 rounded-xl font-medium flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5" />
                    Analysis Complete
                  </div>
                  <button
                    onClick={() => {
                      setResponse(null)
                      setError(null)
                    }}
                    className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                    title="Start new analysis"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
            
            {/* Video Player */}
            <div className="p-8">
              <div className="relative bg-black rounded-2xl overflow-hidden shadow-2xl max-w-4xl mx-auto">
                <video
                  ref={videoRef}
                  controls
                  className="w-full max-h-[500px] object-contain"
                  preload="metadata"
                  src={videoUrl || undefined}
                >
                  Your browser does not support the video tag.
                </video>
              </div>
            </div>
          </div>

          {/* Analysis Results */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {/* Always use EnhancedSegmentedAnalysisResults for better UI */}
            <EnhancedSegmentedAnalysisResults 
              data={response.result} 
              imageUrlFor={imageUrlFor}
              videoRef={videoRef}
              onTimeSeek={handleTimeSeek}
            />
          </div>
        </div>
      )}
    </div>
  )
}
