import React, { useState } from 'react'
import { 
  Video, Clock, Eye, Shield, AlertTriangle, CheckCircle, 
  Image as ImageIcon, Camera, Play, ChevronDown, ChevronRight,
  FileText, Info, Star
} from 'lucide-react'
import clsx from 'clsx'

interface AnalysisField {
  type: string
  valueString: string
}

interface AnalysisContent {
  markdown: string
  fields: Record<string, AnalysisField>
  kind: string
  startTimeMs: number
  endTimeMs: number
  width: number
  height: number
  KeyFrameTimesMs: number[]
  cameraShotTimesMs?: number[]
}

interface AnalysisResultsProps {
  data: {
    analyzerId: string
    apiVersion: string
    createdAt: string
    stringEncoding: string
    warnings: string[]
    contents: AnalysisContent[]
  }
  imageUrlFor: (imageId: string) => string
}

export function AnalysisResults({ data, imageUrlFor }: AnalysisResultsProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    overview: true,
    compliance: true,
    keyframes: false,
    technical: false,
    rawJson: false
  })
  const [selectedKeyFrame, setSelectedKeyFrame] = useState<number | null>(null)

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  const content = data.contents[0] // Assuming single content for now
  const duration = (content.endTimeMs - content.startTimeMs) / 1000
  
  // Categorize fields
  const complianceFields = [
    'OffensiveContentLevel',
    'HateSpeechLevel', 
    'ReligiousOrCulturalOffence',
    'DrugAlcoholPromotion',
    'AnimalHarmOrSelfHarm',
    'HarassmentOrStalking'
  ]
  
  const contextFields = [
    'ContextJustification',
    'PublicInterestRationale', 
    'PrivacyConcerns',
    'FairnessAndAccuracy',
    'ImpartialityAssessment',
    'LicenseOrRegulatoryIssues'
  ]

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    const remainingMs = ms % 1000
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}.${Math.floor(remainingMs / 100)}`
  }

  const getComplianceStatus = (field: string, value: string) => {
    const cleanValue = value.toLowerCase()
    if (cleanValue.includes('none') || cleanValue.includes('noissue')) {
      return { status: 'safe', color: 'text-green-600 bg-green-50', icon: CheckCircle }
    }
    if (cleanValue.includes('low') || cleanValue.includes('minor')) {
      return { status: 'warning', color: 'text-yellow-600 bg-yellow-50', icon: AlertTriangle }
    }
    if (cleanValue.includes('high') || cleanValue.includes('severe')) {
      return { status: 'danger', color: 'text-red-600 bg-red-50', icon: AlertTriangle }
    }
    return { status: 'neutral', color: 'text-blue-600 bg-blue-50', icon: Info }
  }

  return (
    <div className="space-y-6">
      {/* Header Overview */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6 border border-purple-100">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Video className="h-6 w-6 text-purple-600" />
            Analysis Complete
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
              {duration.toFixed(1)}s
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Resolution</div>
            <div className="text-lg font-semibold text-slate-900">
              {content.width}×{content.height}
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Key Frames</div>
            <div className="text-lg font-semibold text-slate-900 flex items-center gap-1">
              <Camera className="h-4 w-4 text-purple-600" />
              {content.KeyFrameTimesMs.length}
            </div>
          </div>
          <div className="bg-white rounded-lg p-3 border border-purple-100">
            <div className="text-xs text-slate-500 mb-1">Analyzer</div>
            <div className="text-sm font-medium text-slate-900 truncate">
              {data.analyzerId}
            </div>
          </div>
        </div>
      </div>

      {/* Compliance Assessment */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('compliance')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-green-600" />
            <h3 className="text-lg font-semibold text-slate-900">Content Compliance</h3>
          </div>
          {expandedSections.compliance ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.compliance && (
          <div className="px-6 pb-6">
            <div className="grid gap-3">
              {complianceFields.map(field => {
                const fieldData = content.fields[field]
                if (!fieldData) return null
                
                const { status, color, icon: Icon } = getComplianceStatus(field, fieldData.valueString)
                
                return (
                  <div key={field} className={clsx('flex items-center justify-between p-3 rounded-lg', color)}>
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span className="font-medium">
                        {field.replace(/([A-Z])/g, ' $1').trim()}
                      </span>
                    </div>
                    <span className="text-sm font-medium">
                      {fieldData.valueString}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Key Frames */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('keyframes')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <ImageIcon className="h-6 w-6 text-blue-600" />
            <h3 className="text-lg font-semibold text-slate-900">Key Frames ({content.KeyFrameTimesMs.length})</h3>
          </div>
          {expandedSections.keyframes ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.keyframes && (
          <div className="px-6 pb-6">
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="text-sm text-blue-700">
                <strong>Note:</strong> Key frame thumbnails are generated locally from your uploaded video file 
                using the timestamps identified by Azure Content Understanding. These remain available for viewing 
                throughout your session.
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {content.KeyFrameTimesMs.map((timeMs, index) => (
                <div 
                  key={timeMs}
                  className={clsx(
                    'relative group cursor-pointer rounded-lg overflow-hidden border-2 transition-all',
                    selectedKeyFrame === index 
                      ? 'border-blue-500 scale-105' 
                      : 'border-slate-200 hover:border-slate-300'
                  )}
                  onClick={() => setSelectedKeyFrame(selectedKeyFrame === index ? null : index)}
                >
                  <div className="aspect-video bg-slate-100 flex items-center justify-center relative">
                    <img
                      src={imageUrlFor(`keyFrame.${timeMs}.jpg`)}
                      alt={`Key frame at ${formatTime(timeMs)}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement
                        target.style.display = 'none'
                        const errorDiv = target.nextElementSibling as HTMLElement
                        errorDiv.classList.remove('hidden')
                      }}
                    />
                    <div className="hidden flex-col items-center gap-2 text-slate-400">
                      <ImageIcon className="h-8 w-8" />
                      <span className="text-xs text-center">Image not available</span>
                      <span className="text-xs text-center text-slate-300">keyFrame.{timeMs}.jpg</span>
                    </div>
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                    <div className="text-white text-xs font-medium">
                      {formatTime(timeMs)}
                    </div>
                  </div>
                  <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded">
                    #{index + 1}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Context & Analysis */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200">
        <button
          onClick={() => toggleSection('overview')}
          className="w-full flex items-center justify-between p-6 text-left"
        >
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-purple-600" />
            <h3 className="text-lg font-semibold text-slate-900">Content Analysis</h3>
          </div>
          {expandedSections.overview ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.overview && (
          <div className="px-6 pb-6 space-y-4">
            {contextFields.map(field => {
              const fieldData = content.fields[field]
              if (!fieldData) return null
              
              return (
                <div key={field} className="bg-slate-50 rounded-lg p-4">
                  <div className="text-sm font-medium text-slate-700 mb-2">
                    {field.replace(/([A-Z])/g, ' $1').trim()}
                  </div>
                  <div className="text-sm text-slate-600 leading-relaxed">
                    {fieldData.valueString}
                  </div>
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
            <Info className="h-6 w-6 text-slate-600" />
            <h3 className="text-lg font-semibold text-slate-900">Technical Details</h3>
          </div>
          {expandedSections.technical ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.technical && (
          <div className="px-6 pb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-50 rounded-lg p-4">
                <div className="text-sm font-medium text-slate-700 mb-1">API Version</div>
                <div className="text-sm text-slate-600">{data.apiVersion}</div>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <div className="text-sm font-medium text-slate-700 mb-1">Encoding</div>
                <div className="text-sm text-slate-600">{data.stringEncoding}</div>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <div className="text-sm font-medium text-slate-700 mb-1">Content Type</div>
                <div className="text-sm text-slate-600">{content.kind}</div>
              </div>
              <div className="bg-slate-50 rounded-lg p-4">
                <div className="text-sm font-medium text-slate-700 mb-1">Warnings</div>
                <div className="text-sm text-slate-600">
                  {data.warnings.length === 0 ? 'None' : data.warnings.join(', ')}
                </div>
              </div>
              {content.cameraShotTimesMs && content.cameraShotTimesMs.length > 0 && (
                <div className="bg-slate-50 rounded-lg p-4 md:col-span-2">
                  <div className="text-sm font-medium text-slate-700 mb-1">Camera Shots</div>
                  <div className="text-sm text-slate-600">
                    {content.cameraShotTimesMs.map(time => formatTime(time)).join(', ')}
                  </div>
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
            <h3 className="text-lg font-semibold text-slate-900">Raw JSON Response</h3>
          </div>
          {expandedSections.rawJson ? 
            <ChevronDown className="h-5 w-5 text-slate-400" /> :
            <ChevronRight className="h-5 w-5 text-slate-400" />
          }
        </button>
        
        {expandedSections.rawJson && (
          <div className="px-6 pb-6">
            <pre className="bg-slate-50 p-4 rounded-lg text-xs overflow-auto max-h-96 border">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
