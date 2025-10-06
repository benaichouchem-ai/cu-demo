import React, { useState } from 'react'
import { Shield, Send, AlertTriangle, CheckCircle, XCircle, Info, Loader2, MapPin, Upload } from 'lucide-react'
import clsx from 'clsx'

interface ComplianceIssue {
  Issue: string
  Severity: string
  TextFromScript: string
}

interface QatarPlace {
  PlaceName: string
  TextFromScript: string
}

// New interfaces for the complex nested structure from video analysis
interface QatarLocationValue {
  LocationName?: { type: string; valueString: string }
  LocationType?: { type: string; valueString: string }
  Confidence?: { type: string; valueString: string }
  VisualEvidence?: { type: string; valueString: string }
}

interface QatarLocationObject {
  type: string
  valueObject: QatarLocationValue
}

interface QatarLocationsField {
  type: string
  valueArray?: QatarLocationObject[]
}

interface ComplianceResult {
  IssuesList: ComplianceIssue[]
  QatarPlaces?: QatarPlace[]
  QatarLocations?: QatarLocationsField
}

export function ComplianceTab() {
  const [script, setScript] = useState('')
  const [result, setResult] = useState<ComplianceResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Helper function to extract Qatar locations from nested structure
  const extractQatarLocations = (result: ComplianceResult): QatarPlace[] => {
    const locations: QatarPlace[] = []
    
    // Handle simple QatarPlaces array (from OpenAI API)
    if (result.QatarPlaces && Array.isArray(result.QatarPlaces)) {
      locations.push(...result.QatarPlaces)
    }
    
    // Handle complex nested QatarLocations structure (from video analysis)
    if (result.QatarLocations?.valueArray && Array.isArray(result.QatarLocations.valueArray)) {
      for (const locationObj of result.QatarLocations.valueArray) {
        if (locationObj.type === 'object' && locationObj.valueObject) {
          const locationName = locationObj.valueObject.LocationName?.valueString || 'Unknown Location'
          const locationType = locationObj.valueObject.LocationType?.valueString || 'Unknown Type'
          const confidence = locationObj.valueObject.Confidence?.valueString || 'Unknown'
          const visualEvidence = locationObj.valueObject.VisualEvidence?.valueString || 'No description available'
          
          locations.push({
            PlaceName: `${locationName} (${locationType})`,
            TextFromScript: `${visualEvidence} [Confidence: ${confidence}]`
          })
        }
      }
    }
    
    return locations
  }

  // Function to handle file loading
  const handleFileLoad = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // Check if it's a text file
    if (!file.type.startsWith('text/') && !file.name.endsWith('.txt')) {
      setError('Please select a text file (.txt)')
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      setScript(content)
      setError(null)
    }
    reader.onerror = () => {
      setError('Failed to read the file')
    }
    reader.readAsText(file)

    // Clear the input so the same file can be selected again
    event.target.value = ''
  }

  // Function to create highlighted text with issues
  const createHighlightedText = (text: string, issues: ComplianceIssue[]): { text: string; isHighlighted: boolean; issue?: ComplianceIssue }[] => {
    if (!issues.length) {
      return [{ text: text, isHighlighted: false }]
    }

    // Create segments with highlighting information
    const segments: { text: string; isHighlighted: boolean; issue?: ComplianceIssue }[] = []
    let lastIndex = 0

    // Sort issues by their position in the text to handle overlaps
    const sortedIssues = issues
      .map(issue => ({
        ...issue,
        startIndex: text.toLowerCase().indexOf(issue.TextFromScript.toLowerCase())
      }))
      .filter(issue => issue.startIndex !== -1)
      .sort((a, b) => a.startIndex - b.startIndex)

    sortedIssues.forEach(issue => {
      const startIndex = issue.startIndex
      const endIndex = startIndex + issue.TextFromScript.length

      // Add text before the issue
      if (startIndex > lastIndex) {
        segments.push({
          text: text.slice(lastIndex, startIndex),
          isHighlighted: false
        })
      }

      // Add the highlighted issue text
      segments.push({
        text: text.slice(startIndex, endIndex),
        isHighlighted: true,
        issue: issue
      })

      lastIndex = endIndex
    })

    // Add remaining text
    if (lastIndex < text.length) {
      segments.push({
        text: text.slice(lastIndex),
        isHighlighted: false
      })
    }

    return segments
  }

  // Function to get highlight color based on severity
  const getHighlightColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'high':
      case 'critical':
        return 'bg-red-200 text-red-900 border-red-300'
      case 'medium':
      case 'moderate':
        return 'bg-yellow-200 text-yellow-900 border-yellow-300'
      case 'low':
      case 'minor':
        return 'bg-orange-200 text-orange-900 border-orange-300'
      default:
        return 'bg-gray-200 text-gray-900 border-gray-300'
    }
  }

  const handleCheckGPT5 = async () => {
    if (!script.trim()) {
      setError('Please enter a script to analyze')
      return
    }

    setLoading(true)
    setError(null)
    setResult(null)

    try {
      // Create an AbortController for timeout handling
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 60000) // 60 second timeout

      const response = await fetch('/api/checkcompliance-gpt5', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ script }),
        signal: controller.signal
      })

      clearTimeout(timeoutId) // Clear timeout if request completes

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || 'Failed to check compliance with GPT-5')
      }

      const data = await response.json()
      setResult(data)
      
      // Show processing time info
      if (data.processingTime) {
        setTimeout(() => {
          setError(`GPT-5 completed in ${data.processingTime.toFixed(2)}s`)
          setTimeout(() => setError(null), 3000)
        }, 500)
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError('Request timed out. Please try again.')
      } else {
        setError(err instanceof Error ? err.message : 'An error occurred')
      }
    } finally {
      setLoading(false)
    }
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'high':
      case 'majoroffence':
      case 'harassment':
      case 'animalharm':
      case 'selfharm':
        return 'bg-red-100 text-red-800 border-red-200'
      case 'medium':
      case 'moderate':
      case 'glamorizing':
      case 'potentialharassment':
        return 'bg-orange-100 text-orange-800 border-orange-200'
      case 'low':
      case 'minoroffence':
      case 'depictingwithoutpromotion':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'high':
      case 'majoroffence':
      case 'harassment':
      case 'animalharm':
      case 'selfharm':
        return <XCircle className="h-4 w-4" />
      case 'medium':
      case 'moderate':
      case 'glamorizing':
      case 'potentialharassment':
        return <AlertTriangle className="h-4 w-4" />
      case 'low':
      case 'minoroffence':
      case 'depictingwithoutpromotion':
        return <Info className="h-4 w-4" />
      default:
        return <Info className="h-4 w-4" />
    }
  }

  const getIssueTypeColor = (issueType: string) => {
    switch (issueType.toLowerCase()) {
      case 'hatespeech':
        return 'bg-red-50 border-red-200 text-red-700'
      case 'offensivecontent':
        return 'bg-orange-50 border-orange-200 text-orange-700'
      case 'religiousorculturaloffence':
        return 'bg-purple-50 border-purple-200 text-purple-700'
      case 'alcohol':
      case 'drugs/smoking':
        return 'bg-blue-50 border-blue-200 text-blue-700'
      case 'animalharm':
      case 'selfharm':
        return 'bg-red-50 border-red-200 text-red-700'
      case 'harassmentorstalking':
        return 'bg-pink-50 border-pink-200 text-pink-700'
      default:
        return 'bg-gray-50 border-gray-200 text-gray-700'
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
            <Shield className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Script Compliance</h1>
            <p className="text-slate-600">AI-powered content safety and compliance analysis</p>
          </div>
        </div>

        {/* Script Input */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label htmlFor="script" className="block text-sm font-medium text-slate-700">
              Enter your script for analysis
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 text-sm text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-medium rounded-lg transition-colors cursor-pointer border border-indigo-200 hover:border-indigo-300">
                <Upload className="h-4 w-4" />
                Load Text File
                <input
                  type="file"
                  accept=".txt,text/*"
                  onChange={handleFileLoad}
                  className="hidden"
                />
              </label>
            </div>
          </div>
          <textarea
            id="script"
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder="Paste your script here for compliance analysis..."
            rows={12}
            className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none font-mono text-sm"
          />
          
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-500">
              {script.length} characters
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleCheckGPT5}
                disabled={loading || !script.trim()}
                className={clsx(
                  'inline-flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all',
                  'bg-gradient-to-r from-green-500 to-emerald-600 text-white',
                  'hover:from-green-600 hover:to-emerald-700 disabled:opacity-50',
                  'disabled:cursor-not-allowed shadow-lg hover:shadow-xl'
                )}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    GPT-5 Analyzing...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Check Compliance
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <div className="flex items-center gap-2 text-red-800">
            <XCircle className="h-5 w-5" />
            <span className="font-medium">Error</span>
          </div>
          <p className="text-red-700 mt-1">{error}</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className={clsx(
              'w-10 h-10 rounded-lg flex items-center justify-center',
              result.IssuesList.length === 0 
                ? 'bg-green-100 text-green-600' 
                : 'bg-red-100 text-red-600'
            )}>
              {result.IssuesList.length === 0 ? (
                <CheckCircle className="h-5 w-5" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {result.IssuesList.length === 0 ? 'No Issues Found' : `${result.IssuesList.length} Issue${result.IssuesList.length === 1 ? '' : 's'} Found`}
                {(() => {
                  const qatarLocations = extractQatarLocations(result)
                  return qatarLocations.length > 0 && (
                    <span className="text-blue-600 ml-2">
                      • {qatarLocations.length} Qatar place{qatarLocations.length === 1 ? '' : 's'}
                    </span>
                  )
                })()}
              </h2>
              <p className="text-slate-600">
                {result.IssuesList.length === 0 
                  ? 'Your script appears to be compliant with content safety guidelines.'
                  : 'The following issues were identified in your script:'
                }
                {(() => {
                  const qatarLocations = extractQatarLocations(result)
                  return qatarLocations.length > 0 && result.IssuesList.length === 0 && (
                    <span> Qatar-related places were also detected.</span>
                  )
                })()}
              </p>
            </div>
          </div>

          {/* Highlighted Script View */}
          {script && (
            <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 mb-3">
                <Info className="h-4 w-4 text-slate-600" />
                <h3 className="text-sm font-medium text-slate-700">Script with Issues Highlighted</h3>
              </div>
              <div className="bg-white rounded-lg p-4 border max-h-96 overflow-y-auto">
                <div className="font-mono text-sm leading-relaxed whitespace-pre-wrap">
                  {createHighlightedText(script, result.IssuesList).map((segment, index) => (
                    segment.isHighlighted ? (
                      <span
                        key={index}
                        className={clsx(
                          'px-1 py-0.5 rounded border cursor-pointer relative group',
                          getHighlightColor(segment.issue?.Severity || 'low')
                        )}
                        title={`${segment.issue?.Issue} (${segment.issue?.Severity})`}
                      >
                        {segment.text}
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10 max-w-xs pointer-events-none">
                          <div className="font-medium">{segment.issue?.Issue}</div>
                          <div className="text-gray-300">Severity: {segment.issue?.Severity}</div>
                        </div>
                      </span>
                    ) : (
                      <span key={index}>{segment.text}</span>
                    )
                  ))}
                </div>
              </div>
              {result.IssuesList.length > 0 && (
                <div className="mt-3 flex items-center gap-4 text-xs text-slate-600">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded border bg-red-200 border-red-300"></div>
                    <span>High/Critical</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded border bg-yellow-200 border-yellow-300"></div>
                    <span>Medium/Moderate</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded border bg-orange-200 border-orange-300"></div>
                    <span>Low/Minor</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Issues List */}
          {result.IssuesList.length > 0 && (
            <div className="space-y-4">
              {result.IssuesList.map((issue, index) => (
                <div
                  key={index}
                  className="border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className={clsx(
                        'inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium border',
                        getIssueTypeColor(issue.Issue)
                      )}>
                        {issue.Issue}
                      </span>
                      <span className={clsx(
                        'inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium border',
                        getSeverityColor(issue.Severity)
                      )}>
                        {getSeverityIcon(issue.Severity)}
                        {issue.Severity}
                      </span>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-lg p-3">
                    <p className="text-sm font-medium text-slate-700 mb-1">Problematic Content:</p>
                    <p className="text-slate-900 font-mono text-sm bg-white rounded border px-3 py-2">
                      "{issue.TextFromScript}"
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Qatar Places List */}
          {(() => {
            const qatarLocations = extractQatarLocations(result)
            return qatarLocations.length > 0 && (
              <div className="mt-6 pt-6 border-t border-slate-200">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Qatar Places Mentioned ({qatarLocations.length})
                    </h3>
                    <p className="text-slate-600 text-sm">
                      Qatar-related locations identified in the content
                    </p>
                  </div>
                </div>
                
                <div className="space-y-3">
                  {qatarLocations.map((place, index) => (
                    <div
                      key={index}
                      className="border border-blue-200 bg-blue-50 rounded-xl p-4"
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-medium bg-blue-100 text-blue-800 border border-blue-200">
                          <MapPin className="h-3 w-3" />
                          {place.PlaceName}
                        </span>
                      </div>
                      
                      <div className="bg-white rounded-lg p-3">
                        <p className="text-sm font-medium text-slate-700 mb-1">Details:</p>
                        <p className="text-slate-900 font-mono text-sm bg-slate-50 rounded border px-3 py-2">
                          "{place.TextFromScript}"
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })()}

          {/* Summary Stats */}
          {result.IssuesList.length > 0 && (
            <div className="mt-6 pt-6 border-t border-slate-200">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {['High', 'Medium', 'Low'].map(severity => {
                  const count = result.IssuesList.filter(issue => 
                    issue.Severity.toLowerCase().includes(severity.toLowerCase()) ||
                    (severity === 'High' && ['majoroffence', 'harassment', 'animalharm', 'selfharm'].includes(issue.Severity.toLowerCase())) ||
                    (severity === 'Medium' && ['moderate', 'glamorizing', 'potentialharassment'].includes(issue.Severity.toLowerCase())) ||
                    (severity === 'Low' && ['minoroffence', 'depictingwithoutpromotion'].includes(issue.Severity.toLowerCase()))
                  ).length
                  
                  return (
                    <div key={severity} className="text-center">
                      <div className="text-2xl font-bold text-slate-900">{count}</div>
                      <div className="text-sm text-slate-600">{severity} Severity</div>
                    </div>
                  )
                })}
                <div className="text-center">
                  <div className="text-2xl font-bold text-slate-900">{result.IssuesList.length}</div>
                  <div className="text-sm text-slate-600">Total Issues</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
