import React, { useState, useRef, useEffect } from 'react'
import { 
  Video, Clock, Eye, Shield, AlertTriangle, CheckCircle, 
  Image as ImageIcon, Camera, Play, ChevronDown, ChevronRight,
  FileText, Info, Star, SkipForward, PlayCircle
} from 'lucide-react'
import clsx from 'clsx'

interface AnalysisField {
  type: string
  valueString?: string
  valueArray?: Array<{
    type: string
    valueObject?: Record<string, any>
  }>
}

interface AnalysisSegment {
  markdown: string
  fields: Record<string, AnalysisField>
  kind: string
  startTimeMs: number
  endTimeMs: number
  width: number
  height: number
  KeyFrameTimesMs: number[]
  cameraShotTimesMs?: number[]
  segments?: Array<{
    startTimeMs: number
    endTimeMs: number
    segmentId: string
    description: string
  }>
}

interface SegmentedAnalysisResultsProps {
  data: {
    analyzerId: string
    apiVersion: string
    createdAt: string
    stringEncoding: string
    warnings: string[]
    contents: AnalysisSegment[]
  }
  imageUrlFor: (imageId: string) => string
  videoRef?: React.RefObject<HTMLVideoElement>
  onTimeSeek?: (timeMs: number) => void
}

export function SegmentedAnalysisResults({ 
  data, 
  imageUrlFor, 
  videoRef,
  onTimeSeek 
}: SegmentedAnalysisResultsProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    overview: true,
    timeline: true,
    segments: false,
    technical: false,
    rawJson: false
  })
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null)
  const [playingSegment, setPlayingSegment] = useState<number | null>(null)

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  const content = data.contents[0] // Assuming single content for now
  const totalDuration = content ? (content.endTimeMs - content.startTimeMs) / 1000 : 0
  
  // Get segments from the new valueArray structure
  const segmentData = content?.fields?.Segments?.valueArray || []
  
  // Parse markdown to extract segment descriptions if available
  const parseSegmentFromMarkdown = (markdown: string, segmentIndex: number) => {
    if (!markdown) return null
    
    const segmentPattern = new RegExp(`## Segment ${segmentIndex + 1}:[^#]*?\\n([^#]+?)(?=\\n##|$)`, 's')
    const match = markdown.match(segmentPattern)
    if (match && match[1]) {
      // Extract first sentence as description
      const description = match[1].trim().split('\n')[0]
      return description.length > 150 ? description.substring(0, 150) + '...' : description
    }
    return null
  }
  
  // Create enriched segments from the valueArray data
  const enrichedSegments = segmentData.map((segmentItem, index) => {
    const segmentInfo = segmentItem?.valueObject || {}
    
    // Extract timing information
    const startTimeMs = segmentInfo.StartTimeMs?.valueInteger || 0
    const endTimeMs = segmentInfo.EndTimeMs?.valueInteger || 0
    const segmentId = segmentInfo.SegmentId?.valueString || `segment_${index + 1}`
    
    // Extract description from markdown if available
    const markdownDescription = parseSegmentFromMarkdown(content?.markdown || '', index)
    
    // Extract all analysis data
    const analysisData: Record<string, any> = {}
    Object.keys(segmentInfo).forEach(key => {
      const value = segmentInfo[key]
      if (value && typeof value === 'object' && value.valueString !== undefined) {
        analysisData[key] = value.valueString
      } else if (value && typeof value === 'object' && value.valueInteger !== undefined) {
        analysisData[key] = value.valueInteger
      } else if (typeof value === 'string' || typeof value === 'number') {
        analysisData[key] = value
      }
    })
    
    return {
      startTimeMs,
      endTimeMs,
      segmentId,
      description: markdownDescription || `Segment ${index + 1}: ${formatTime(startTimeMs)} - ${formatTime(endTimeMs)}`,
      analysisData
    }
  })

  const totalDurationCalc = enrichedSegments.length > 0 ? 
    (Math.max(...enrichedSegments.map(s => s.endTimeMs)) - Math.min(...enrichedSegments.map(s => s.startTimeMs))) / 1000 : totalDuration
  
  // Categorize fields - Updated for segmented analysis
  const complianceFields = [
    'OffensiveContentLevel',
    'HateSpeechLevel', 
    'ReligiousOrCulturalOffence',
    'DrugAlcoholPromotion',
    'AnimalHarmOrSelfHarm',
    'HarassmentOrStalking',
    'ComplianceScore',
    // Additional fields that might appear in segmented analysis
    'ContentCompliance',
    'SafetyLevel',
    'ToxicityLevel',
    'InappropriateContent',
    'PolicyViolation'
  ]

  // Debug: Log what fields we actually have in segments
  if (enrichedSegments.length > 0) {
    console.log('Segmented analysis data structure:', enrichedSegments[0])
    console.log('Available fields in first segment:', Object.keys(enrichedSegments[0].analysisData))
  }

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const getComplianceStatus = (field: string, value: string) => {
    const cleanValue = value?.toLowerCase() || ''
    if (cleanValue.includes('none') || cleanValue.includes('noissue') || cleanValue.includes('compliant')) {
      return { status: 'safe', color: 'text-green-600 bg-green-50', icon: CheckCircle }
    }
    if (cleanValue.includes('low') || cleanValue.includes('minor') || cleanValue.includes('minorconcern')) {
      return { status: 'warning', color: 'text-yellow-600 bg-yellow-50', icon: AlertTriangle }
    }
    if (cleanValue.includes('high') || cleanValue.includes('severe') || cleanValue.includes('noncompliant') || cleanValue.includes('majorconcern')) {
      return { status: 'danger', color: 'text-red-600 bg-red-50', icon: AlertTriangle }
    }
    return { status: 'neutral', color: 'text-blue-600 bg-blue-50', icon: Info }
  }

  const seekToSegment = (segment: any, segmentIndex: number) => {
    if (onTimeSeek) {
      onTimeSeek(segment.startTimeMs)
    }
    if (videoRef?.current) {
      videoRef.current.currentTime = segment.startTimeMs / 1000
    }
    setSelectedSegment(segmentIndex)
  }

  const playSegment = (segment: any, segmentIndex: number) => {
    if (videoRef?.current) {
      videoRef.current.currentTime = segment.startTimeMs / 1000
      videoRef.current.play()
      setPlayingSegment(segmentIndex)
      
      // Stop at end of segment
      const stopHandler = () => {
        if (videoRef.current && videoRef.current.currentTime * 1000 >= segment.endTimeMs) {
          videoRef.current.pause()
          setPlayingSegment(null)
          videoRef.current.removeEventListener('timeupdate', stopHandler)
        }
      }
      videoRef.current.addEventListener('timeupdate', stopHandler)
    }
  }

  const getSegmentComplianceOverall = (segment: any) => {
    const data = segment.analysisData
    console.log('Getting compliance for segment:', segment.segmentId, 'data:', data)
    
    // First try ComplianceScore if available
    const complianceScore = data?.['ComplianceScore']
    if (complianceScore) {
      const status = getComplianceStatus('ComplianceScore', String(complianceScore))
      console.log('Found ComplianceScore:', complianceScore, 'status:', status)
      return status
    }
    
    // Check all possible compliance-related fields
    const complianceValues = complianceFields
      .map(field => ({ field, value: data[field] }))
      .filter(item => item.value !== undefined && item.value !== null && item.value !== '')
    
    console.log('Found compliance values:', complianceValues)
    
    if (complianceValues.length === 0) {
      // Check if there are any other fields that might contain compliance info
      const allFields = Object.keys(data)
      const possibleComplianceFields = allFields.filter(field => 
        field.toLowerCase().includes('compliance') ||
        field.toLowerCase().includes('safety') ||
        field.toLowerCase().includes('content') ||
        field.toLowerCase().includes('level') ||
        field.toLowerCase().includes('score') ||
        field.toLowerCase().includes('toxic') ||
        field.toLowerCase().includes('offensive')
      )
      console.log('No standard compliance fields found. Possible compliance fields:', possibleComplianceFields)
      
      if (possibleComplianceFields.length > 0) {
        const firstField = possibleComplianceFields[0]
        const value = data[firstField]
        const status = getComplianceStatus(firstField, String(value))
        console.log('Using alternative field:', firstField, 'value:', value, 'status:', status)
        return status
      }
      
      console.log('No compliance data found at all')
      return { status: 'unknown', color: 'text-gray-600 bg-gray-100', icon: AlertTriangle }
    }
    
    // Determine overall status based on worst compliance value
    let worstStatus = 'safe'
    let worstStatusData = { status: 'safe', color: 'text-green-600 bg-green-50', icon: CheckCircle }
    
    complianceValues.forEach(({ field, value }) => {
      const status = getComplianceStatus(field, String(value))
      if (status.status === 'danger' || (status.status === 'warning' && worstStatus === 'safe')) {
        worstStatus = status.status
        worstStatusData = status
      }
    })
    
    console.log('Final compliance status:', worstStatusData)
    return worstStatusData
  }

  return (
    <div className="space-y-6">
      {/* Header Overview */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Video className="h-6 w-6 text-purple-600" />
            Segmented Analysis Complete
          </h3>
          <div className="text-sm text-slate-600">
            {new Date(data.createdAt).toLocaleString()}
          </div>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Duration</div>
            <div className="text-lg font-semibold text-slate-900 flex items-center gap-1">
              <Clock className="h-4 w-4 text-purple-600" />
              {totalDurationCalc.toFixed(1)}s
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Segments</div>
            <div className="text-lg font-semibold text-slate-900">
              {enrichedSegments.length}
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Avg Duration</div>
            <div className="text-lg font-semibold text-slate-900">
              {enrichedSegments.length > 0 ? (totalDurationCalc / enrichedSegments.length).toFixed(1) : 0}s
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Analyzer</div>
            <div className="text-sm font-medium text-slate-900 truncate">
              {data.analyzerId}
            </div>
          </div>
        </div>
        
        {/* Warnings Section */}
        {data.warnings && data.warnings.length > 0 && (
          <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center gap-2 text-sm font-medium text-yellow-800 mb-2">
              <AlertTriangle className="h-4 w-4" />
              Content Warnings ({data.warnings.length})
            </div>
            <div className="space-y-1">
              {data.warnings.map((warning, index) => (
                <div key={index} className="text-sm text-yellow-700">
                  {typeof warning === 'string' ? warning : JSON.stringify(warning)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Timeline Overview */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('timeline')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <Clock className="h-6 w-6 text-blue-600" />
            <h3 className="text-lg font-semibold text-slate-900">Timeline Overview</h3>
          </div>
          {expandedSections.timeline ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.timeline && (
          <div className="px-6 pb-6">
            <div className="relative">
              {/* Timeline bar */}
              <div className="flex mb-4">
                {enrichedSegments.map((segment, index) => {
                  const { color } = getSegmentComplianceOverall(segment)
                  const duration = (segment.endTimeMs - segment.startTimeMs) / 1000
                  const width = totalDurationCalc > 0 ? (duration / totalDurationCalc) * 100 : 0
                  
                  return (
                    <div
                      key={index}
                      className={clsx(
                        'h-8 border-r border-white cursor-pointer transition-all hover:opacity-80',
                        color.replace('text-', 'bg-').replace('-600', '-200'),
                        selectedSegment === index && 'ring-2 ring-purple-500'
                      )}
                      style={{ width: `${width}%` }}
                      onClick={() => seekToSegment(segment, index)}
                      title={`Segment ${index + 1}: ${formatTime(segment.startTimeMs)} - ${formatTime(segment.endTimeMs)}`}
                    />
                  )
                })}
              </div>
              
              {/* Time markers */}
              <div className="flex justify-between text-xs text-slate-500">
                <span>0:00</span>
                <span>{formatTime(totalDurationCalc * 1000)}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Detailed Segments */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('segments')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-green-600" />
            <h3 className="text-lg font-semibold text-slate-900">Segment Analysis ({enrichedSegments.length})</h3>
          </div>
          {expandedSections.segments ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.segments && (
          <div className="px-6 pb-6 space-y-4">
            {enrichedSegments.map((segment, index) => {
              const { color, icon: Icon } = getSegmentComplianceOverall(segment)
              const duration = (segment.endTimeMs - segment.startTimeMs) / 1000
              const isSelected = selectedSegment === index
              const isPlaying = playingSegment === index
              
              return (
                <div 
                  key={index} 
                  className={clsx(
                    'border rounded-lg p-4 transition-all',
                    isSelected ? 'border-purple-500 bg-purple-50' : 'border-slate-200 hover:border-slate-300'
                  )}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={clsx('px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1', color)}>
                        <Icon className="h-3 w-3" />
                        Segment {index + 1}
                      </div>
                      <div className="text-sm text-slate-600">
                        {formatTime(segment.startTimeMs)} - {formatTime(segment.endTimeMs)} ({duration.toFixed(1)}s)
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => seekToSegment(segment, index)}
                        className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                        title="Seek to timestamp"
                      >
                        <SkipForward className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => playSegment(segment, index)}
                        className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                        title="Play segment"
                      >
                        <PlayCircle className={clsx('h-4 w-4', isPlaying && 'text-green-600')} />
                      </button>
                    </div>
                  </div>
                  
                  {/* Segment Description */}
                  {segment.description && segment.description !== `Segment ${index + 1}: ${formatTime(segment.startTimeMs)} - ${formatTime(segment.endTimeMs)}` && (
                    <div className="mb-3 p-3 bg-gradient-to-r from-slate-50 to-slate-100 rounded-lg border border-slate-200">
                      <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
                        <FileText className="h-3 w-3" />
                        Segment Content
                      </div>
                      <div className="text-sm text-slate-700 leading-relaxed">
                        {segment.description}
                      </div>
                    </div>
                  )}
                  
                  {/* Segment Summary */}
                  {(segment.analysisData?.['SegmentSummary'] || segment.analysisData?.['Summary']) && (
                    <div className="mb-3 p-3 bg-slate-50 rounded-lg">
                      <div className="text-xs text-slate-500 mb-1">Summary</div>
                      <div className="text-sm text-slate-700">
                        {segment.analysisData?.['SegmentSummary'] || segment.analysisData?.['Summary']}
                      </div>
                    </div>
                  )}
                  
                  {/* Analysis Data - Show ALL available fields */}
                  <div className="grid gap-2">
                    {/* First show compliance fields if they exist */}
                    {complianceFields.map(field => {
                      const fieldValue = segment.analysisData?.[field]
                      if (!fieldValue) return null
                      
                      const { color: fieldColor, icon: FieldIcon } = getComplianceStatus(field, String(fieldValue))
                      
                      return (
                        <div key={field} className={clsx('flex items-center justify-between p-2 rounded text-xs', fieldColor)}>
                          <div className="flex items-center gap-2">
                            <FieldIcon className="h-3 w-3" />
                            <span className="font-medium">
                              {field.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                          </div>
                          <span className="font-medium">
                            {String(fieldValue)}
                          </span>
                        </div>
                      )
                    })}
                    
                    {/* Then show any other analysis fields not in compliance list */}
                    {Object.keys(segment.analysisData || {}).filter(field => 
                      !complianceFields.includes(field) && 
                      !['SegmentSummary', 'Summary', 'ContextJustification', 'StartTimeMs', 'EndTimeMs', 'SegmentId'].includes(field)
                    ).map(field => {
                      const fieldValue = segment.analysisData[field]
                      if (!fieldValue) return null
                      
                      return (
                        <div key={field} className="flex items-center justify-between p-2 rounded text-xs bg-slate-50 text-slate-700">
                          <div className="flex items-center gap-2">
                            <FileText className="h-3 w-3 text-slate-500" />
                            <span className="font-medium">
                              {field.replace(/([A-Z])/g, ' $1').trim()}
                            </span>
                          </div>
                          <span className="font-medium truncate max-w-32" title={String(fieldValue)}>
                            {String(fieldValue)}
                          </span>
                        </div>
                      )
                    })}
                    
                    {/* Show message if no analysis data found */}
                    {Object.keys(segment.analysisData || {}).length === 0 && (
                      <div className="p-3 bg-yellow-50 rounded-lg text-xs text-yellow-700">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="h-3 w-3" />
                          No analysis data found for this segment
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Context Justification */}
                  {segment.analysisData?.['ContextJustification'] && (
                    <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                      <div className="text-xs text-blue-600 mb-1">Context</div>
                      <div className="text-sm text-blue-700">
                        {segment.analysisData['ContextJustification']}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Technical Details */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('technical')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-slate-600" />
            <h3 className="text-lg font-semibold text-slate-900">Technical Details</h3>
          </div>
          {expandedSections.technical ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.technical && (
          <div className="px-6 pb-6">
            <div className="grid gap-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Analyzer ID:</span>
                <span className="font-mono">{data.analyzerId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">API Version:</span>
                <span className="font-mono">{data.apiVersion}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">String Encoding:</span>
                <span className="font-mono">{data.stringEncoding}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Segments:</span>
                <span className="font-mono">{enrichedSegments.length}</span>
              </div>
              {data.warnings && data.warnings.length > 0 && (
                <div>
                  <div className="text-slate-500 mb-2">Warnings:</div>
                  <ul className="list-disc list-inside space-y-1 text-yellow-700">
                    {data.warnings.map((warning, index) => (
                      <li key={index}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Raw JSON */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('rawJson')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-slate-600" />
            <h3 className="text-lg font-semibold text-slate-900">Raw JSON Data</h3>
          </div>
          {expandedSections.rawJson ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.rawJson && (
          <div className="px-6 pb-6">
            <pre className="bg-slate-50 rounded-lg p-4 text-xs overflow-auto max-h-96">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
