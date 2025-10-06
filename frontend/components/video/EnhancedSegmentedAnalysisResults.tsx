import React, { useState, useEffect, useRef } from 'react'
import { 
  Video, Clock, PlayCircle, SkipForward, ChevronDown, ChevronRight,
  AlertTriangle, CheckCircle, FileText, BarChart3, Target, Zap,
  Calendar, Users, Trophy, Activity, Shield, Eye, AlertCircle as AlertIcon,
  TrendingUp, Gauge, Timer, MapPin, Flag, Award, Star, Layers, Play, Pause
} from 'lucide-react'
import clsx from 'clsx'

interface SegmentData {
  SegmentId?: { valueString: string }
  SegmentType?: { valueString: string }
  PlayEvent?: { valueString: string }
  GameClock?: { valueString: string }
  OffensiveContentLevel?: { valueString: string }
  HateSpeechLevel?: { valueString: string }
  ReligiousOrCulturalOffence?: { valueString: string }
  DrugAlcoholPromotion?: { valueString: string }
  AnimalHarmOrSelfHarm?: { valueString: string }
  HarassmentOrStalking?: { valueString: string }
  StartTimeMs?: { valueInteger: number }
  EndTimeMs?: { valueInteger: number }
  // Fields for simplified Qatar locations schema (when QatarLocations is a direct segment array)
  LocationName?: { valueString: string }
  Confidence?: { valueString: string }
  SegmentSummary?: { valueString: string }
  // Legacy fields for compatibility with ComplianceAnalysis structure
  ContextJustification?: { valueString: string }
  ComplianceScore?: { valueString: string }
  QatarLocations?: { valueArray: any[] }
  // Pipe compliance fields
  PipeCorrosionLevel?: { valueString: string }
}

interface MarkdownSegmentData {
  description?: string
  transcript?: string
  keyframes?: string[]
}

interface EnhancedSegmentedAnalysisResultsProps {
  data: any
  imageUrlFor: (id: string) => string
  videoRef?: React.RefObject<HTMLVideoElement>
  onTimeSeek?: (time: number) => void
}

export function EnhancedSegmentedAnalysisResults({ data, imageUrlFor, videoRef, onTimeSeek }: EnhancedSegmentedAnalysisResultsProps) {
  console.log('🚀 ENHANCED COMPONENT STARTED - COMPONENT IS LOADING!')
  
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null)
  const [expandedSections, setExpandedSections] = useState({
    overview: true,
    timeline: true,
    segments: true,
    analytics: false,
    technical: false
  })
  const [currentTime, setCurrentTime] = useState<number | null>(null)
  const [playingSegment, setPlayingSegment] = useState<number | null>(null)
  const [hoveredSegment, setHoveredSegment] = useState<number | null>(null)

  // Extract content data - support QatarLocations, ComplianceAnalysis, and legacy Segments fields
  const content = data?.contents?.[0] || {}
  const segmentData: SegmentData[] = (
    content?.fields?.QatarLocations?.valueArray?.map((seg: any) => seg.valueObject) || 
    content?.fields?.ComplianceAnalysis?.valueArray?.map((seg: any) => seg.valueObject) || 
    content?.fields?.Segments?.valueArray?.map((seg: any) => seg.valueObject) || 
    []
  )
  const warnings = data?.warnings || []
  const markdown = content?.markdown || ''

  // Debug logging for enhanced component
  console.log('🎬 EnhancedSegmentedAnalysisResults Debug:', {
    dataReceived: !!data,
    contentFields: content?.fields ? Object.keys(content.fields) : [],
    segmentDataLength: segmentData.length,
    segmentDataSample: segmentData.slice(0, 2), // Show first 2 segments
    hasQatarLocations: !!content?.fields?.QatarLocations,
    hasComplianceAnalysis: !!content?.fields?.ComplianceAnalysis,
    hasSegments: !!content?.fields?.Segments,
    hasMarkdown: !!markdown,
    markdownLength: markdown.length
  })

  // Additional debug for segment data structure
  if (segmentData.length > 0) {
    console.log('🔍 Segment Data Structure Analysis:', {
      firstSegment: segmentData[0],
      firstSegmentKeys: Object.keys(segmentData[0] || {}),
      qatarLocationsInFirst: segmentData[0]?.QatarLocations,
      complianceAnalysisStructure: content?.fields?.ComplianceAnalysis?.valueArray?.[0],
      hasPipeCorrosion: segmentData.some(seg => seg.PipeCorrosionLevel)
    })
  }

  // Detect analysis type
  const isPipeCompliance = segmentData.some(seg => seg.PipeCorrosionLevel)
  const analysisType = isPipeCompliance ? 'Pipe Safety & Maintenance' : 
                      content?.fields?.QatarLocations ? 'Qatar Locations' : 
                      'Content Compliance'
  
  // Function to render description content with image handling
  const renderDescriptionWithImages = (description: string) => {
    if (!description) return <span>No description available</span>
    
    // Split by Key Frames section
    const parts = description.split('Key Frames')
    if (parts.length < 2) {
      return <div className="whitespace-pre-wrap">{description}</div>
    }
    
    const mainContent = parts[0].trim()
    const keyFramesContent = parts[1].trim()
    
    // Parse keyframes from the content
    const keyFrameMatches = keyFramesContent.match(/- (\d{2}:\d{2}\.\d{3}) !\[]\((keyFrame\.\d+\.jpg)\)/g) || []
    const keyFrames = keyFrameMatches.map(match => {
      const timeMatch = match.match(/(\d{2}:\d{2}\.\d{3})/)
      const imageMatch = match.match(/keyFrame\.(\d+)\.jpg/)
      return {
        time: timeMatch ? timeMatch[1] : '',
        imageId: imageMatch ? `keyFrame.${imageMatch[1]}.jpg` : '',
        timestamp: imageMatch ? parseInt(imageMatch[1]) : 0
      }
    })
    
    return (
      <div className="space-y-4">
        <div className="whitespace-pre-wrap text-slate-700">{mainContent}</div>
        
        {keyFrames.length > 0 && (
          <div>
            <div className="text-sm font-medium text-slate-600 mb-3 flex items-center gap-2">
              <Video className="h-4 w-4" />
              Key Frames ({keyFrames.length})
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {keyFrames.map((frame, index) => (
                <div 
                  key={index} 
                  className="group cursor-pointer bg-slate-50 border border-slate-200 rounded-lg p-2 hover:border-purple-300 hover:bg-purple-50 transition-all duration-200"
                  onClick={() => {
                    if (onTimeSeek) {
                      onTimeSeek(frame.timestamp)
                    }
                  }}
                >
                  <div className="aspect-video bg-slate-100 rounded overflow-hidden mb-2">
                    <img 
                      src={imageUrlFor(frame.imageId)} 
                      alt={`Keyframe at ${frame.time}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement
                        target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiBmaWxsPSIjZjFmNWY5Ii8+CjxwYXRoIGQ9Ik0xMiA5VjEzTTEyIDE3SDE2TDIwIDEzVjlIOEw0IDEzVjE3SDEyWiIgc3Ryb2tlPSIjOTRhM2I4IiBzdHJva2Utd2lkdGg9IjIiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgo8L3N2Zz4K'
                      }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 text-center font-mono">
                    {frame.time}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }
  
  console.log('Enhanced Segmented Analysis:', { data, content, segmentData, warnings })

  // Parse markdown for segment descriptions
  const parseMarkdownSegments = (): { [key: string]: MarkdownSegmentData } => {
    const segments: { [key: string]: MarkdownSegmentData } = {}
    
    const segmentRegex = /## Segment (\d+): ([\d:.]+) => ([\d:.]+)\n(.*?)(?=\n## |$)/gs
    let match
    
    while ((match = segmentRegex.exec(markdown)) !== null) {
      const segmentNum = match[1]
      const description = match[4].split('\n\nTranscript')[0].trim()
      
      // Extract transcript
      const transcriptMatch = match[4].match(/```[\s\S]*?```/)
      const transcript = transcriptMatch ? transcriptMatch[0] : ''
      
      // Extract keyframes
      const keyframeMatches = match[4].match(/- \d{2}:\d{2}\.\d{3} !\[]\(keyFrame\.\d+\.jpg\)/g) || []
      
      segments[segmentNum] = {
        description,
        transcript,
        keyframes: keyframeMatches
      }
    }
    
    return segments
  }

  const markdownSegments = parseMarkdownSegments()
  
  // Enrich segment data with markdown content
  console.log('🔄 Starting segment enrichment process...')
  const enrichedSegments = segmentData.map((segment, index) => {
    try {
      const segmentId = segment.SegmentId?.valueString || `segment_${index}`
      const markdownData: MarkdownSegmentData = markdownSegments[segmentId] || {}
      
      const enrichedSegment = {
        id: segmentId,
        type: segment.SegmentType?.valueString || segment.ComplianceScore?.valueString || 'Unknown',
        playEvent: segment.PlayEvent?.valueString || 'None',
        gameClock: segment.GameClock?.valueString || 'None',
        startTimeMs: segment.StartTimeMs?.valueInteger || 0,
        endTimeMs: segment.EndTimeMs?.valueInteger || 0,
        duration: ((segment.EndTimeMs?.valueInteger || 0) - (segment.StartTimeMs?.valueInteger || 0)) / 1000,
        description: markdownData.description || segment.SegmentSummary?.valueString || `Segment ${segmentId}`,
        transcript: markdownData.transcript || segment.ContextJustification?.valueString || '',
        keyframes: markdownData.keyframes || [],
        compliance: {
          offensiveContent: segment.OffensiveContentLevel?.valueString || 'None',
          hateSpeech: segment.HateSpeechLevel?.valueString || 'None',
          religiousCultural: segment.ReligiousOrCulturalOffence?.valueString || 'NoIssue',
          drugAlcohol: segment.DrugAlcoholPromotion?.valueString || 'None',
          animalHarm: segment.AnimalHarmOrSelfHarm?.valueString || 'None',
          harassment: segment.HarassmentOrStalking?.valueString || 'None',
          pipeCorrosion: segment.PipeCorrosionLevel?.valueString || 'None'
        },
        // Add Qatar locations data safely
        qatarLocations: segment.QatarLocations?.valueArray || [],
        complianceScore: segment.ComplianceScore?.valueString || 'Unknown'
      }
      
      if (index === 0) {
        console.log('📝 First enriched segment:', enrichedSegment)
      }
      
      return enrichedSegment
    } catch (error) {
      console.error(`❌ Error enriching segment ${index}:`, error, segment)
      return null
    }
  }).filter(Boolean) // Remove any null segments

  console.log('✅ Segment enrichment completed:', enrichedSegments.length, 'segments')

  const totalDuration = enrichedSegments.length > 0 ? 
    Math.max(...enrichedSegments.map(s => s.endTimeMs)) / 1000 : 0

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }

  const getComplianceStatus = (value: string) => {
    const cleanValue = value.toLowerCase()
    if (cleanValue === 'none' || cleanValue === 'noissue') {
      return { status: 'safe', color: 'text-green-600 bg-green-50 border-green-200', icon: CheckCircle }
    }
    if (cleanValue.includes('low') || cleanValue.includes('minor') || cleanValue.includes('moderate')) {
      return { status: 'warning', color: 'text-yellow-600 bg-yellow-50 border-yellow-200', icon: AlertTriangle }
    }
    if (cleanValue.includes('high') || cleanValue.includes('severe')) {
      return { status: 'danger', color: 'text-red-600 bg-red-50 border-red-200', icon: AlertTriangle }
    }
    return { status: 'unknown', color: 'text-gray-600 bg-gray-50 border-gray-200', icon: Eye }
  }

  const getComplianceFieldLabel = (key: string): string => {
    const labelMap: { [key: string]: string } = {
      'offensiveContent': 'Offensive Content',
      'hateSpeech': 'Hate Speech',
      'religiousCultural': 'Religious/Cultural Issues',
      'drugAlcohol': 'Drug/Alcohol Promotion',
      'animalHarm': 'Animal Harm/Self Harm',
      'harassment': 'Harassment/Stalking',
      'pipeCorrosion': 'Pipe Corrosion Level'
    }
    return labelMap[key] || key.replace(/([A-Z])/g, ' $1').trim()
  }

  const getSegmentOverallStatus = (segment: any) => {
    const complianceValues = Object.values(segment.compliance)
    const hasIssues = complianceValues.some((value: any) => 
      value.toLowerCase() !== 'none' && value.toLowerCase() !== 'noissue'
    )
    
    if (hasIssues) {
      const hasHighIssues = complianceValues.some((value: any) => 
        value.toLowerCase().includes('high') || value.toLowerCase().includes('severe')
      )
      return hasHighIssues ? 
        { status: 'danger', color: 'bg-red-100 border-red-300', textColor: 'text-red-800' } :
        { status: 'warning', color: 'bg-yellow-100 border-yellow-300', textColor: 'text-yellow-800' }
    }
    
    return { status: 'safe', color: 'bg-green-100 border-green-300', textColor: 'text-green-800' }
  }

  const getSegmentTypeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'introduction': return <Star className="h-4 w-4" />
      case 'action': return <Zap className="h-4 w-4" />
      case 'discussion': return <Users className="h-4 w-4" />
      case 'conclusion': return <Flag className="h-4 w-4" />
      default: return <Layers className="h-4 w-4" />
    }
  }

  const seekToTime = (timeMs: number) => {
    if (onTimeSeek) {
      onTimeSeek(timeMs / 1000)
    }
    if (videoRef?.current) {
      videoRef.current.currentTime = timeMs / 1000
    }
  }

  const playSegment = (segment: any, index: number) => {
    setPlayingSegment(playingSegment === index ? null : index)
    seekToTime(segment.startTimeMs)
    
    if (videoRef?.current) {
      if (playingSegment === index) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
        
        // Stop at segment end
        const stopHandler = () => {
          if (videoRef.current && videoRef.current.currentTime >= segment.endTimeMs / 1000) {
            videoRef.current.pause()
            setPlayingSegment(null)
            videoRef.current.removeEventListener('timeupdate', stopHandler)
          }
        }
        videoRef.current.addEventListener('timeupdate', stopHandler)
      }
    }
  }

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  return (
    <div className="space-y-6">
      {/* Enhanced Header Overview */}
      <div className="bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-200 shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-xl shadow-md">
              <Video className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Segmented Video Analysis</h2>
              <p className="text-sm text-slate-600 mt-1">{analysisType} - Temporal content understanding</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-medium">
              {data.analyzerId}
            </div>
          </div>
        </div>
        
        {/* Key Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white/80 backdrop-blur rounded-xl p-4 border border-purple-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-4 w-4 text-purple-600" />
              <span className="text-xs font-medium text-slate-600">Total Duration</span>
            </div>
            <div className="text-2xl font-bold text-slate-900">{formatTime(totalDuration * 1000)}</div>
          </div>
          
          <div className="bg-white/80 backdrop-blur rounded-xl p-4 border border-purple-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Layers className="h-4 w-4 text-purple-600" />
              <span className="text-xs font-medium text-slate-600">Segments</span>
            </div>
            <div className="text-2xl font-bold text-slate-900">{enrichedSegments.length}</div>
          </div>
          
          <div className="bg-white/80 backdrop-blur rounded-xl p-4 border border-purple-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Timer className="h-4 w-4 text-purple-600" />
              <span className="text-xs font-medium text-slate-600">Avg Length</span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {enrichedSegments.length > 0 ? (totalDuration / enrichedSegments.length).toFixed(1) : 0}s
            </div>
          </div>
          
          <div className="bg-white/80 backdrop-blur rounded-xl p-4 border border-purple-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-purple-600" />
              <span className="text-xs font-medium text-slate-600">
                {isPipeCompliance ? 'Issues Found' : 'Warnings'}
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {isPipeCompliance ? 
                enrichedSegments.filter(seg => seg.compliance.pipeCorrosion !== 'None').length : 
                warnings.length}
            </div>
          </div>
        </div>

        {/* Pipe-specific metrics */}
        {isPipeCompliance && (
          <>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-xs font-medium text-green-700">Good Condition</span>
                </div>
                <div className="text-xl font-bold text-green-800">
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'None').length}
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertTriangle className="h-4 w-4 text-yellow-600" />
                  <span className="text-xs font-medium text-yellow-700">Moderate Corrosion</span>
                </div>
                <div className="text-xl font-bold text-yellow-800">
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'Moderate').length}
                </div>
              </div>
              
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertIcon className="h-4 w-4 text-red-600" />
                  <span className="text-xs font-medium text-red-700">High Corrosion</span>
                </div>
                <div className="text-xl font-bold text-red-800">
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'High').length}
                </div>
              </div>
            </div>

            {/* Maintenance Recommendations */}
            {(enrichedSegments.filter(seg => seg.compliance.pipeCorrosion !== 'None').length > 0) && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <Gauge className="h-5 w-5 text-blue-600" />
                  <span className="font-semibold text-blue-900">Maintenance Recommendations</span>
                </div>
                <div className="space-y-2 text-sm text-blue-800">
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'High').length > 0 && (
                    <div className="flex items-start gap-2">
                      <AlertIcon className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="font-medium text-red-700">Immediate Action Required:</span> 
                        <span className="text-red-600"> {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'High').length} segment(s) with severe corrosion need emergency inspection and repair planning.</span>
                      </div>
                    </div>
                  )}
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'Moderate').length > 0 && (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="font-medium text-yellow-700">Schedule Inspection:</span>
                        <span className="text-yellow-600"> {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'Moderate').length} segment(s) with moderate corrosion require detailed assessment within 30 days.</span>
                      </div>
                    </div>
                  )}
                  {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'None').length > 0 && (
                    <div className="flex items-start gap-2">
                      <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="font-medium text-green-700">Maintain Schedule:</span>
                        <span className="text-green-600"> {enrichedSegments.filter(seg => seg.compliance.pipeCorrosion === 'None').length} segment(s) in good condition - continue regular monitoring protocol.</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Warnings */}
        {warnings.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-yellow-800 mb-2">
              <AlertTriangle className="h-4 w-4" />
              <span className="font-medium">Content Warnings</span>
            </div>
            <div className="space-y-2">
              {warnings.map((warning, index) => (
                <div key={index} className="text-sm text-yellow-700 bg-yellow-100 rounded-lg p-2">
                  <span className="font-medium">{warning.code}:</span> {warning.message}
                  {warning.target && <span className="text-xs ml-2 opacity-75">({warning.target})</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Interactive Timeline */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('timeline')}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 transition-colors rounded-t-2xl"
        >
          <div className="flex items-center gap-3">
            <BarChart3 className="h-6 w-6 text-indigo-600" />
            <h3 className="text-lg font-semibold text-slate-900">Interactive Timeline</h3>
          </div>
          {expandedSections.timeline ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.timeline && (
          <div className="px-6 pb-6 pt-16">
            <div className="relative">
              {/* Timeline Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm text-slate-600">Click segments to jump to timestamp</div>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-200 rounded"></div>
                    Safe
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-yellow-200 rounded"></div>
                    Warning
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-200 rounded"></div>
                    Issues
                  </div>
                </div>
              </div>

              {/* Timeline Bar */}
              <div className="relative h-24 bg-gradient-to-r from-slate-100 to-slate-200 rounded-lg overflow-visible border border-slate-300 shadow-inner mb-4">
                {/* Time markers */}
                <div className="absolute inset-0 flex">
                  {Array.from({ length: Math.ceil(totalDuration / 30) }, (_, i) => (
                    <div 
                      key={i} 
                      className="border-r border-slate-300 opacity-30" 
                      style={{ width: `${(30 / totalDuration) * 100}%` }}
                    />
                  ))}
                </div>
                
                {/* Time labels */}
                <div className="absolute top-2 left-2 right-2 flex justify-between text-xs text-slate-500">
                  <span>0:00</span>
                  {totalDuration > 60 && <span>{formatTime((totalDuration / 2) * 1000)}</span>}
                  <span>{formatTime(totalDuration * 1000)}</span>
                </div>
                
                {/* Segment blocks */}
                {enrichedSegments.map((segment, index) => {
                  const leftPercent = (segment.startTimeMs / 1000 / totalDuration) * 100
                  const widthPercent = (segment.duration / totalDuration) * 100
                  const status = getSegmentOverallStatus(segment)
                  
                  return (
                    <div
                      key={segment.id}
                      className={clsx(
                        'absolute top-6 bottom-3 cursor-pointer transition-all duration-200 hover:z-10 group rounded-sm shadow-sm border-2',
                        status.color,
                        selectedSegment === index && 'ring-2 ring-purple-500 ring-offset-1',
                        hoveredSegment === index && 'scale-105 shadow-lg'
                      )}
                      style={{
                        left: `${leftPercent}%`,
                        width: `${widthPercent}%`,
                      }}
                      onClick={() => {
                        setSelectedSegment(index)
                        seekToTime(segment.startTimeMs)
                      }}
                      onMouseEnter={() => setHoveredSegment(index)}
                      onMouseLeave={() => setHoveredSegment(null)}
                    >
                      {/* Segment content indicator */}
                      <div className="h-full flex items-center justify-center">
                        {getSegmentTypeIcon(segment.type)}
                      </div>
                      
                      {/* Hover tooltip */}
                      <div className="absolute bottom-full mb-6 left-1/2 transform -translate-x-1/2 bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-lg shadow-xl border border-slate-700 opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap z-50 pointer-events-none">
                        <div className="text-center">
                          <div className="font-semibold">Segment {segment.id}</div>
                          <div className="text-slate-300 text-xs mt-1">{segment.type} • {formatTime(segment.startTimeMs)} - {formatTime(segment.endTimeMs)}</div>
                          <div className="text-slate-400 text-xs">Duration: {segment.duration.toFixed(1)}s</div>
                          {isPipeCompliance && segment.compliance?.pipeCorrosion && (
                            <div className={clsx(
                              "text-xs mt-1 px-2 py-1 rounded",
                              segment.compliance.pipeCorrosion === 'None' && "bg-green-600 text-white",
                              segment.compliance.pipeCorrosion === 'Moderate' && "bg-yellow-600 text-white",
                              segment.compliance.pipeCorrosion === 'High' && "bg-red-600 text-white"
                            )}>
                              Corrosion: {segment.compliance.pipeCorrosion}
                            </div>
                          )}
                        </div>
                        {/* Tooltip arrow */}
                        <div className="absolute top-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-900"></div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Segment Type Legend */}
              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                {Array.from(new Set(enrichedSegments.map(s => s.type))).map(type => (
                  <div key={type} className="flex items-center gap-1">
                    {getSegmentTypeIcon(type)}
                    <span className="capitalize">{type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detailed Segments */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('segments')}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 transition-colors rounded-t-2xl"
        >
          <div className="flex items-center gap-3">
            <Target className="h-6 w-6 text-blue-600" />
            <h3 className="text-lg font-semibold text-slate-900">Segment Analysis</h3>
          </div>
          {expandedSections.segments ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.segments && (
          <div className="p-6 space-y-4">
            {enrichedSegments.map((segment, index) => {
              const isSelected = selectedSegment === index
              const isPlaying = playingSegment === index
              const status = getSegmentOverallStatus(segment)
              
              return (
                <div
                  key={segment.id}
                  className={clsx(
                    'border rounded-xl p-5 transition-all duration-200 hover:shadow-md',
                    isSelected ? 'border-purple-500 bg-purple-50 shadow-lg' : 'border-slate-200 bg-white hover:border-slate-300'
                  )}
                >
                  {/* Segment Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={clsx('px-3 py-1 rounded-full text-sm font-medium flex items-center gap-2', status.color, status.textColor)}>
                        {getSegmentTypeIcon(segment.type)}
                        Segment {segment.id}
                      </div>
                      <div className="text-sm text-slate-600">
                        {formatTime(segment.startTimeMs)} - {formatTime(segment.endTimeMs)} ({segment.duration.toFixed(1)}s)
                      </div>
                      <div className="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs capitalize">
                        {segment.type}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => seekToTime(segment.startTimeMs)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Jump to timestamp"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => playSegment(segment, index)}
                        className={clsx(
                          'p-2 rounded-lg transition-colors',
                          isPlaying 
                            ? 'text-red-600 bg-red-50 hover:bg-red-100' 
                            : 'text-green-600 bg-green-50 hover:bg-green-100'
                        )}
                        title={isPlaying ? 'Stop segment' : 'Play segment'}
                      >
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  
                  {/* Segment Description */}
                  <div className="mb-4 p-4 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg border border-slate-200">
                    <div className="text-sm text-slate-500 mb-2 flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      Content Summary
                    </div>
                    <div className="text-sm leading-relaxed">
                      {renderDescriptionWithImages(segment.description)}
                    </div>
                  </div>
                  
                  {/* Compliance Analysis */}
                  <div className="grid md:grid-cols-2 gap-3">
                    {Object.entries(segment.compliance).map(([key, value]) => {
                      if (value === 'None' || value === 'NoIssue') return null
                      
                      const complianceStatus = getComplianceStatus(value)
                      
                      return (
                        <div key={key} className={clsx('flex items-center justify-between p-3 rounded-lg border text-sm', complianceStatus.color)}>
                          <div className="flex items-center gap-2">
                            <complianceStatus.icon className="h-4 w-4" />
                            <span className="font-medium">
                              {getComplianceFieldLabel(key)}
                            </span>
                          </div>
                          <span className="font-bold">{value}</span>
                        </div>
                      )
                    })}
                    
                    {/* Show "All Clear" if no issues */}
                    {Object.values(segment.compliance).every(v => v === 'None' || v === 'NoIssue') && (
                      <div className="col-span-2 flex items-center justify-center p-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
                        <CheckCircle className="h-5 w-5 mr-2" />
                        <span className="font-medium">All compliance checks passed</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Pipe Corrosion Analysis - Highlighted for pipe compliance */}
                  {isPipeCompliance && segment.compliance?.pipeCorrosion && (
                    <div className="mt-4">
                      <div className="text-sm font-medium text-slate-900 mb-3 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-600" />
                        Pipe Safety Assessment
                      </div>
                      <div className={clsx(
                        "p-4 rounded-lg border-2",
                        segment.compliance.pipeCorrosion === 'None' && "bg-green-50 border-green-200",
                        segment.compliance.pipeCorrosion === 'Moderate' && "bg-yellow-50 border-yellow-300",
                        segment.compliance.pipeCorrosion === 'High' && "bg-red-50 border-red-300"
                      )}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {segment.compliance.pipeCorrosion === 'None' ? (
                              <CheckCircle className="h-5 w-5 text-green-600" />
                            ) : segment.compliance.pipeCorrosion === 'Moderate' ? (
                              <AlertTriangle className="h-5 w-5 text-yellow-600" />
                            ) : (
                              <AlertTriangle className="h-5 w-5 text-red-600" />
                            )}
                            <span className="font-semibold text-lg">
                              Corrosion Level: {segment.compliance.pipeCorrosion}
                            </span>
                          </div>
                        </div>
                        
                        <div className="text-sm text-slate-700">
                          {segment.compliance.pipeCorrosion === 'None' && (
                            <div className="flex items-start gap-2">
                              <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                              <span>Pipe condition is excellent with no visible corrosion. Regular monitoring recommended.</span>
                            </div>
                          )}
                          {segment.compliance.pipeCorrosion === 'Moderate' && (
                            <div className="space-y-2">
                              <div className="flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5 flex-shrink-0" />
                                <span>Moderate corrosion detected. Increased inspection frequency recommended.</span>
                              </div>
                              <div className="text-xs bg-yellow-100 p-2 rounded border border-yellow-200">
                                <strong>Action Required:</strong> Schedule detailed inspection within 30 days
                              </div>
                            </div>
                          )}
                          {segment.compliance.pipeCorrosion === 'High' && (
                            <div className="space-y-2">
                              <div className="flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                                <span>Severe corrosion detected. Immediate action required to prevent structural failure.</span>
                              </div>
                              <div className="text-xs bg-red-100 p-2 rounded border border-red-200">
                                <strong>Critical Action:</strong> Immediate inspection and repair planning required
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Qatar Locations */}
                  {segment.qatarLocations && segment.qatarLocations.length > 0 && (
                    <div className="mt-4">
                      <div className="text-sm font-medium text-slate-900 mb-3 flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-blue-600" />
                        Qatar Locations ({segment.qatarLocations.length})
                      </div>
                      <div className="space-y-3">
                        {segment.qatarLocations.map((location: any, locationIndex: number) => {
                          try {
                            const locationName = location.valueObject?.LocationName?.valueString || location.LocationName?.valueString || 'Unknown Location'
                            const confidence = location.valueObject?.Confidence?.valueString || location.Confidence?.valueString || 'Unknown'
                          
                            const confidenceColor = confidence === 'High' ? 'text-green-600 bg-green-50 border-green-200' :
                                                   confidence === 'Medium' ? 'text-yellow-600 bg-yellow-50 border-yellow-200' :
                                                   'text-red-600 bg-red-50 border-red-200'
                          
                            return (
                              <div key={locationIndex} className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-blue-600" />
                                    <span className="font-medium text-blue-900">{locationName}</span>
                                  </div>
                                  <span className={`px-2 py-1 text-xs rounded-full border ${confidenceColor}`}>
                                    {confidence} Confidence
                                  </span>
                                </div>
                              </div>
                            )
                          } catch (error) {
                            console.error('❌ Error rendering Qatar location:', error, location)
                            return (
                              <div key={locationIndex} className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                <span className="text-red-600">Error displaying location</span>
                              </div>
                            )
                          }
                        })}
                      </div>
                    </div>
                  )}
                  
                  {/* Additional Context */}
                  {(segment.playEvent !== 'None' || segment.gameClock !== 'None') && (
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      {segment.playEvent !== 'None' && (
                        <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                          <div className="text-xs text-blue-600 mb-1 flex items-center gap-1">
                            <Activity className="h-3 w-3" />
                            Play Event
                          </div>
                          <div className="text-sm font-medium text-blue-800">{segment.playEvent}</div>
                        </div>
                      )}
                      
                      {segment.gameClock !== 'None' && (
                        <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                          <div className="text-xs text-purple-600 mb-1 flex items-center gap-1">
                            <Timer className="h-3 w-3" />
                            Game Clock
                          </div>
                          <div className="text-sm font-medium text-purple-800">{segment.gameClock}</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Analytics Overview */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('analytics')}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 transition-colors rounded-t-2xl"
        >
          <div className="flex items-center gap-3">
            <TrendingUp className="h-6 w-6 text-emerald-600" />
            <h3 className="text-lg font-semibold text-slate-900">Content Analytics</h3>
          </div>
          {expandedSections.analytics ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.analytics && (
          <div className="p-6">
            <div className="grid md:grid-cols-3 gap-6">
              {/* Segment Types Distribution */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-slate-600" />
                  Segment Types
                </h4>
                <div className="space-y-2">
                  {Object.entries(
                    enrichedSegments.reduce((acc, seg) => {
                      acc[seg.type] = (acc[seg.type] || 0) + 1
                      return acc
                    }, {} as Record<string, number>)
                  ).map(([type, count]) => (
                    <div key={type} className="flex justify-between items-center text-sm">
                      <span className="capitalize">{type}</span>
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Compliance Overview */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-slate-600" />
                  Compliance Status
                </h4>
                <div className="space-y-2">
                  {['safe', 'warning', 'danger'].map(status => {
                    const count = enrichedSegments.filter(seg => getSegmentOverallStatus(seg).status === status).length
                    const percentage = ((count / enrichedSegments.length) * 100).toFixed(0)
                    
                    return (
                      <div key={status} className="flex justify-between items-center text-sm">
                        <span className="capitalize">{status}</span>
                        <span className="font-medium">{count} ({percentage}%)</span>
                      </div>
                    )
                  })}
                </div>
              </div>
              
              {/* Duration Analysis */}
              <div className="bg-slate-50 rounded-xl p-4">
                <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-600" />
                  Duration Analysis
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Shortest Segment</span>
                    <span className="font-medium">{Math.min(...enrichedSegments.map(s => s.duration)).toFixed(1)}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Longest Segment</span>
                    <span className="font-medium">{Math.max(...enrichedSegments.map(s => s.duration)).toFixed(1)}s</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Average Length</span>
                    <span className="font-medium">{(enrichedSegments.reduce((acc, s) => acc + s.duration, 0) / enrichedSegments.length).toFixed(1)}s</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Technical Details */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('technical')}
          className="w-full flex items-center justify-between p-6 text-left hover:bg-slate-50 transition-colors rounded-t-2xl"
        >
          <div className="flex items-center gap-3">
            <Gauge className="h-6 w-6 text-slate-600" />
            <h3 className="text-lg font-semibold text-slate-900">Technical Details</h3>
          </div>
          {expandedSections.technical ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.technical && (
          <div className="p-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-medium text-slate-900">Analysis Metadata</h4>
                <div className="bg-slate-50 rounded-lg p-4 text-sm">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Analyzer ID</span>
                      <span className="font-mono">{data.analyzerId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">API Version</span>
                      <span className="font-mono">{data.apiVersion}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Created At</span>
                      <span className="font-mono">{new Date(data.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Status</span>
                      <span className="font-mono">{data.status}</span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <h4 className="font-medium text-slate-900">Processing Stats</h4>
                <div className="bg-slate-50 rounded-lg p-4 text-sm">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Segments</span>
                      <span className="font-mono">{enrichedSegments.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Content Warnings</span>
                      <span className="font-mono">{warnings.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Duration</span>
                      <span className="font-mono">{formatTime(totalDuration * 1000)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Analysis Depth</span>
                      <span className="font-mono">Comprehensive</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
