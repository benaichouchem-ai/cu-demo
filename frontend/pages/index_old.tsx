import React, { useEffect, useState, useCallback, useRef } from 'react'
import axios from 'axios'
import { 
  Loader2, Video, UploadCloud, Settings2, Image as ImageIcon, AlertCircle, 
  CheckCircle2, FileVideo2, RefreshCw, PlusCircle, Menu, X, Database, 
  Play, Sparkles, Code, Layers, ChevronRight, Eye, FileJson, Trash2
} from 'lucide-react'
import clsx from 'clsx'

interface AnalyzerItem { id: string; name: string }

interface AnalyzeResponse {
  result: any
  operation_location: string
}

type ActiveTab = 'analyzers' | 'analysis'

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzers')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  
  // Analyzer management state
  const [analyzers, setAnalyzers] = useState<AnalyzerItem[]>([])
  const [loadingAnalyzers, setLoadingAnalyzers] = useState(false)
  const [schemaFile, setSchemaFile] = useState<File | null>(null)
  const [creatingAnalyzer, setCreatingAnalyzer] = useState(false)
  const [customAnalyzerId, setCustomAnalyzerId] = useState('')
  const [selectedAnalyzerForView, setSelectedAnalyzerForView] = useState('')
  const [analyzerDetails, setAnalyzerDetails] = useState<any>(null)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [deletingAnalyzer, setDeletingAnalyzer] = useState<string | null>(null)
  
  // Input refs to maintain focus
  const analyzerIdInputRef = useRef<HTMLInputElement>(null)
  
  // Video analysis state
  const [selectedAnalyzer, setSelectedAnalyzer] = useState('prebuilt-videoAnalyzer')
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [response, setResponse] = useState<AnalyzeResponse | null>(null)
  const [expandedJson, setExpandedJson] = useState(false)
  const [thumbIds, setThumbIds] = useState<string[]>([])

  // Fetch analyzers
  const fetchAnalyzers = useCallback(async () => {
    setLoadingAnalyzers(true)
    setError(null)
    try {
      const res = await axios.get('/api/analyzers')
      console.debug('[analyzers][raw]', res.data)
      const list = res.data.analyzers || res.data.value || res.data || []
      const normalized = (Array.isArray(list) ? list : []).map((a: any, idx: number) => {
        const id = a.id || a.analyzerId || a.name || a.displayName || `analyzer_${idx}`
        const name = a.displayName || a.name || a.id || id
        return { id: String(id), name: String(name) }
      }).filter(a => a.id && a.name)
      // Deduplicate by id
      const dedupMap: Record<string, AnalyzerItem> = {}
      for (const a of normalized) dedupMap[a.id] = a
      const deduped = Object.values(dedupMap)
      setAnalyzers(deduped)
      if (deduped.length && !selectedAnalyzer) setSelectedAnalyzer(deduped[0].id)
    } catch (e: any) {
      console.warn('Failed to load analyzers', e)
      setError(prev => prev || 'Failed to load analyzers')
    } finally {
      setLoadingAnalyzers(false)
    }
  }, [])

  // Fetch analyzer details
  const fetchAnalyzerDetails = useCallback(async (analyzerId: string) => {
    if (!analyzerId) return
    setLoadingDetails(true)
    try {
      const res = await axios.get(`/api/analyzers/${analyzerId}`)
      setAnalyzerDetails(res.data)
    } catch (e: any) {
      console.warn('Failed to load analyzer details', e)
      setAnalyzerDetails(null)
    } finally {
      setLoadingDetails(false)
    }
  }, [])

  // Delete analyzer
  const deleteAnalyzer = useCallback(async (analyzerId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation() // Prevent triggering the click to select the analyzer
    }
    
    if (!confirm(`Are you sure you want to delete the analyzer "${analyzerId}"? This action cannot be undone.`)) {
      return
    }

    setDeletingAnalyzer(analyzerId)
    setError(null)
    
    try {
      await axios.delete(`/api/analyzers/${analyzerId}`)
      
      // Remove from local state
      setAnalyzers(prev => prev.filter(a => a.id !== analyzerId))
      
      // Clear selection if deleted analyzer was selected
      if (selectedAnalyzerForView === analyzerId) {
        setSelectedAnalyzerForView('')
        setAnalyzerDetails(null)
      }
      if (selectedAnalyzer === analyzerId) {
        setSelectedAnalyzer('prebuilt-videoAnalyzer')
      }
      
      // Show success (you could add a toast notification here)
      console.log(`Analyzer "${analyzerId}" deleted successfully`)
      
    } catch (e: any) {
      console.error('Failed to delete analyzer', e)
      const errorMsg = e.response?.data?.detail || e.message || 'Failed to delete analyzer'
      setError(errorMsg)
    } finally {
      setDeletingAnalyzer(null)
    }
  }, [selectedAnalyzerForView, selectedAnalyzer])

  // Memoize the onChange handler to prevent re-creation
  const handleAnalyzerIdChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomAnalyzerId(e.target.value)
  }, [])

  useEffect(() => { fetchAnalyzers() }, [fetchAnalyzers])

  useEffect(() => {
    if (selectedAnalyzerForView) {
      fetchAnalyzerDetails(selectedAnalyzerForView)
    }
  }, [selectedAnalyzerForView, fetchAnalyzerDetails])

  // Schema file handling
  async function onSchemaChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (files && files.length > 0) {
      setSchemaFile(files[0])
      setError(null)
    }
  }

  // Create analyzer
  async function onCreateAnalyzer() {
    if (!schemaFile) return
    setCreatingAnalyzer(true)
    setError(null)
    try {
      const text = await schemaFile.text()
      const template = JSON.parse(text)
      const targetId = customAnalyzerId.trim() || selectedAnalyzer
      const res = await axios.post('/api/analyzers/create_json', { analyzer_id: targetId, template })
      console.debug('Analyzer created:', res.data)
      setSchemaFile(null)
      setCustomAnalyzerId('')
      await fetchAnalyzers()
      setError(null)
      // Switch to the new analyzer
      if (res.data.analyzer_id) {
        setSelectedAnalyzerForView(res.data.analyzer_id)
      }
    } catch (e: any) {
      console.error('Failed to create analyzer', e)
      setError(`Failed to create analyzer: ${e.response?.data?.detail?.message || e.response?.data?.detail || e.message}`)
    } finally {
      setCreatingAnalyzer(false)
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) {
      setFile(e.target.files[0])
      setResponse(null)
      setThumbIds([])
    }
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault(); e.stopPropagation(); setDragActive(false)
    if (e.dataTransfer.files?.length) {
      setFile(e.dataTransfer.files[0])
      setResponse(null)
      setThumbIds([])
    }
  }

  function onDragOver(e: React.DragEvent<HTMLDivElement>) { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
  function onDragLeave(e: React.DragEvent<HTMLDivElement>) { e.preventDefault(); e.stopPropagation(); setDragActive(false) }

  async function onAnalyze() {
    if (!file) return
    setAnalyzing(true)
    setError(null)
    setResponse(null)
    setThumbIds([])
    const form = new FormData()
    form.append('analyzer_id', selectedAnalyzer)
    form.append('file', file)
    try {
      // Start operation (non-blocking)
      const startRes = await axios.post('/api/analyze/start', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      const operationLocation = startRes.data.operation_location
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
            extractThumbs(full as any)
            break
        }
        if (status === 'failed') {
          setError('Analysis failed (status endpoint).')
          break
        }
        await new Promise(r => setTimeout(r, 2000))
      }
      if (attempts >= maxAttempts) setError('Polling timeout reached before completion.')
    } catch (e: any) {
      setError('Analysis start or polling failed. Check backend logs.')
    } finally {
      setAnalyzing(false)
    }
  }

  function extractThumbs(r: AnalyzeResponse) {
    const contents = r?.result?.contents || []
    const markdown = contents.map((c: any) => c.markdown || '').join('\n')
    const re = /keyFrame\.(\d+)\.jpg/g
    const ids: string[] = []
    let m
    while ((m = re.exec(markdown)) !== null) ids.push(`keyFrame.${m[1]}`)
    for (const c of contents) {
      const faces = c.faces || []
      for (const f of faces) if (f.faceId) ids.push(`face.${f.faceId}`)
    }
    setThumbIds(Array.from(new Set(ids)))
  }

  function imageUrlFor(id: string) {
    if (!response?.operation_location) return ''
    return `/api/fetch_image?operation_location=${encodeURIComponent(response.operation_location)}&image_id=${encodeURIComponent(id)}`
  }

  function StatusBadge() {
    if (analyzing) return <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded"><Loader2 className="h-3 w-3 animate-spin"/>Analyzing</span>
    if (response) return <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-1 rounded"><CheckCircle2 className="h-3 w-3"/>Done</span>
    return <span className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">Idle</span>
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      {/* Sidebar */}
      <div className={clsx(
        'fixed inset-y-0 left-0 z-50 w-80 transform transition-transform duration-300 ease-in-out bg-white border-r border-slate-200 shadow-xl',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex h-full flex-col">
          {/* Sidebar Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 bg-gradient-to-r from-indigo-600 to-purple-600">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white">Content AI</h1>
                <p className="text-xs text-indigo-100">Azure Understanding</p>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Sidebar Navigation */}
          <div className="flex-1 px-4 py-6 space-y-2">
            <button
              onClick={() => setActiveTab('analyzers')}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                activeTab === 'analyzers'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg transform scale-[1.02]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <div className={clsx(
                'w-10 h-10 rounded-lg flex items-center justify-center transition-colors',
                activeTab === 'analyzers' ? 'bg-white/20' : 'bg-slate-100'
              )}>
                <Database className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="font-medium">Analyzer Manager</div>
                <div className="text-xs opacity-75">Create & manage analyzers</div>
              </div>
              <ChevronRight className={clsx('h-4 w-4 transition-transform', activeTab === 'analyzers' && 'rotate-90')} />
            </button>

            <button
              onClick={() => setActiveTab('analysis')}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                activeTab === 'analysis'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg transform scale-[1.02]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <div className={clsx(
                'w-10 h-10 rounded-lg flex items-center justify-center transition-colors',
                activeTab === 'analysis' ? 'bg-white/20' : 'bg-slate-100'
              )}>
                <Play className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="font-medium">Video Analysis</div>
                <div className="text-xs opacity-75">Analyze content with AI</div>
              </div>
              <ChevronRight className={clsx('h-4 w-4 transition-transform', activeTab === 'analysis' && 'rotate-90')} />
            </button>
          </div>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Code className="h-4 w-4" />
              <span>FastAPI + Next.js + Azure AI</span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className={clsx('transition-all duration-300', sidebarOpen ? 'lg:ml-80' : 'ml-0')}>
        {/* Top Bar */}
        <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur-xl">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <Menu className="h-5 w-5 text-slate-600" />
              </button>
              <div className="flex items-center gap-2">
                <StatusBadge />
                {error && (
                  <div className="flex items-center gap-1 text-xs bg-red-50 text-red-700 px-3 py-1.5 rounded-lg border border-red-200">
                    <AlertCircle className="h-3 w-3" />
                    Error
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={fetchAnalyzers}
              disabled={loadingAnalyzers}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors text-sm font-medium"
            >
              <RefreshCw className={clsx('h-4 w-4', loadingAnalyzers && 'animate-spin')} />
              Refresh Analyzers
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6">
          {activeTab === 'analyzers' && <AnalyzerManagerTab />}
          {activeTab === 'analysis' && <VideoAnalysisTab />}
        </div>
      </div>
    </div>
  )

  // Analyzer Manager Tab Component
  function AnalyzerManagerTab() {
    return (
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Analyzer Manager</h2>
            <p className="text-slate-600 mt-1">Create custom analyzers and manage existing ones</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Layers className="h-4 w-4" />
            {analyzers.length} analyzers available
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Create Analyzer Section */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-green-500 flex items-center justify-center">
                  <PlusCircle className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Create New Analyzer</h3>
                  <p className="text-sm text-slate-600">Upload a JSON schema to create a custom analyzer</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="text-xs text-amber-700 bg-gradient-to-r from-amber-50 to-orange-50 p-4 rounded-xl border border-amber-200">
                  <div className="font-medium mb-2">📋 Schema Format Requirements:</div>
                  <div className="space-y-1">
                    <div>• Use <code className="bg-amber-100 px-1 rounded text-[10px]">fieldSchema.properties</code> (auto-converted from <code className="bg-amber-100 px-1 rounded text-[10px]">fields</code>)</div>
                    <div>• Set <code className="bg-amber-100 px-1 rounded text-[10px]">baseAnalyzerId: "prebuilt-videoAnalyzer"</code></div>
                    <div>• Use <code className="bg-amber-100 px-1 rounded text-[10px]">method: "classify"|"generate"</code> for field types</div>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 block mb-2">Schema File (JSON)</label>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={onSchemaChange}
                    className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-colors"
                  />
                  {schemaFile && (
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                      <FileJson className="h-3 w-3" />
                      {schemaFile.name}
                      <button onClick={() => setSchemaFile(null)} className="text-red-600 hover:text-red-700">×</button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-slate-700 block mb-2">Analyzer ID</label>
                  <input
                    key="analyzer-id-input"
                    id="analyzer-id-input"
                    placeholder="e.g., my-custom-analyzer (optional)"
                    value={customAnalyzerId}
                    onChange={handleAnalyzerIdChange}
                    className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                  />
                </div>

                <button
                  onClick={onCreateAnalyzer}
                  disabled={!schemaFile || creatingAnalyzer}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-medium transition-all duration-200 transform hover:scale-[1.02] disabled:scale-100"
                >
                  {creatingAnalyzer && <Loader2 className="h-4 w-4 animate-spin" />}
                  <PlusCircle className="h-4 w-4" />
                  {creatingAnalyzer ? 'Creating...' : 'Create Analyzer'}
                </button>

                <div className="text-xs text-slate-500 space-y-1">
                  <div className="font-medium">Available Endpoints:</div>
                  <div>• <code className="bg-slate-100 px-1 rounded">/api/analyzers/create</code> - Multipart upload</div>
                  <div>• <code className="bg-slate-100 px-1 rounded">/api/analyzers/create_json</code> - Pure JSON ← <em>used</em></div>
                  <div>• <code className="bg-slate-100 px-1 rounded">/api/analyzers/auto_probe_json</code> - Schema testing</div>
                </div>
              </div>
            </div>
          </div>

          {/* Analyzer List Section */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center">
                  <Database className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Available Analyzers</h3>
                  <p className="text-sm text-slate-600">Browse and inspect your analyzers</p>
                </div>
              </div>

              <div className="space-y-3">
                {loadingAnalyzers && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                  </div>
                )}

                {!loadingAnalyzers && analyzers.length === 0 && (
                  <div className="text-center py-8 text-slate-500">
                    <Database className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <div className="text-sm">No analyzers found</div>
                  </div>
                )}

                {analyzers.map(analyzer => (
                  <div
                    key={analyzer.id}
                    className={clsx(
                      'p-4 rounded-xl border transition-all duration-200 cursor-pointer',
                      selectedAnalyzerForView === analyzer.id
                        ? 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    )}
                    onClick={() => setSelectedAnalyzerForView(analyzer.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="font-medium text-slate-900 truncate">{analyzer.name}</div>
                        <div className="text-xs text-slate-500 font-mono">{analyzer.id}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        {analyzer.id.startsWith('prebuilt-') && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">Built-in</span>
                        )}
                        <Eye className="h-4 w-4 text-slate-400" />
                        {!analyzer.id.startsWith('prebuilt-') && (
                          <button
                            onClick={(e) => deleteAnalyzer(analyzer.id, e)}
                            disabled={deletingAnalyzer === analyzer.id}
                            className="p-1 hover:bg-red-100 rounded text-red-600 hover:text-red-800 transition-colors disabled:opacity-50"
                            title="Delete analyzer"
                          >
                            {deletingAnalyzer === analyzer.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Analyzer Details */}
            {selectedAnalyzerForView && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h4 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Settings2 className="h-4 w-4" />
                  Analyzer Details
                </h4>

                {loadingDetails && (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                  </div>
                )}

                {!loadingDetails && analyzerDetails && (
                  <div className="space-y-3">
                    <div className="text-xs">
                      <div className="font-medium text-slate-700 mb-1">Configuration</div>
                      <pre className="bg-slate-50 p-3 rounded-lg text-[10px] overflow-auto max-h-40">
{JSON.stringify(analyzerDetails, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4" />
              <div className="font-medium">Error</div>
            </div>
            <div className="text-xs text-red-600 mt-1">{error}</div>
          </div>
        )}
      </div>
    )
  }

  // Video Analysis Tab Component
  function VideoAnalysisTab() {
    return (
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Video Analysis</h2>
            <p className="text-slate-600 mt-1">Upload videos and analyze them with AI-powered insights</p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <FileVideo2 className="h-4 w-4" />
            {file ? `${file.name} ready` : 'No video selected'}
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left Column - Controls */}
          <div className="lg:col-span-1 space-y-6">
            {/* Analyzer Selection */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center gap-3 mb-4">
                <Settings2 className="h-5 w-5 text-slate-600" />
                <h3 className="font-semibold text-slate-900">Analyzer Settings</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 block mb-2">Select Analyzer</label>
                  <select
                    value={selectedAnalyzer}
                    onChange={e => setSelectedAnalyzer(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                  >
                    {analyzers.length === 0 && (
                      <option value="" disabled>No analyzers available</option>
                    )}
                    {analyzers.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>

                {selectedAnalyzer && (
                  <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
                    <div className="font-medium mb-1">Selected:</div>
                    <div className="font-mono">{selectedAnalyzer}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Video Upload */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center gap-3 mb-4">
                <UploadCloud className="h-5 w-5 text-slate-600" />
                <h3 className="font-semibold text-slate-900">Video Upload</h3>
              </div>

              <div
                className={clsx(
                  'relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200',
                  dragActive ? 'border-indigo-400 bg-indigo-50' : 'border-slate-300 hover:border-slate-400',
                  file && 'border-green-400 bg-green-50'
                )}
                onDrop={onDrop}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
              >
                <input
                  type="file"
                  accept="video/*"
                  onChange={onFileChange}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />

                <div className="space-y-3">
                  {file ? (
                    <>
                      <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto" />
                      <div className="font-medium text-green-700">{file.name}</div>
                      <div className="text-xs text-green-600">Ready for analysis</div>
                    </>
                  ) : (
                    <>
                      <Video className="h-8 w-8 text-slate-400 mx-auto" />
                      <div className="font-medium text-slate-600">Drop video here or click to browse</div>
                      <div className="text-xs text-slate-500">Supports MP4, MOV, AVI and other video formats</div>
                    </>
                  )}
                </div>
              </div>

              {file && (
                <button
                  onClick={onAnalyze}
                  disabled={analyzing || !selectedAnalyzer}
                  className="w-full mt-4 flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-600 hover:to-purple-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-medium transition-all duration-200 transform hover:scale-[1.02] disabled:scale-100"
                >
                  {analyzing && <Loader2 className="h-4 w-4 animate-spin" />}
                  <Play className="h-4 w-4" />
                  {analyzing ? 'Analyzing...' : 'Start Analysis'}
                </button>
              )}
            </div>
          </div>

          {/* Right Column - Results */}
          <div className="lg:col-span-2 space-y-6">
            {response && (
              <>
                {/* Thumbnails */}
                {thumbIds.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <ImageIcon className="h-5 w-5 text-slate-600" />
                      <h3 className="font-semibold text-slate-900">Extracted Images</h3>
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded">{thumbIds.length}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {thumbIds.slice(0, 8).map(id => (
                        <div key={id} className="aspect-video rounded-lg overflow-hidden bg-slate-100 border">
                          <img
                            src={imageUrlFor(id)}
                            alt={id}
                            className="w-full h-full object-cover hover:scale-105 transition-transform duration-200"
                          />
                        </div>
                      ))}
                    </div>

                    {thumbIds.length > 8 && (
                      <div className="text-xs text-slate-500 mt-3 text-center">
                        +{thumbIds.length - 8} more images available
                      </div>
                    )}
                  </div>
                )}

                {/* Analysis Results */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Code className="h-5 w-5 text-slate-600" />
                      <h3 className="font-semibold text-slate-900">Analysis Results</h3>
                    </div>
                    <button
                      onClick={() => setExpandedJson(!expandedJson)}
                      className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1 rounded transition-colors"
                    >
                      {expandedJson ? 'Collapse' : 'Expand'}
                    </button>
                  </div>

                  <div className="bg-slate-50 rounded-lg">
                    <pre className={clsx(
                      'text-xs p-4 overflow-auto transition-all duration-200',
                      expandedJson ? 'max-h-96' : 'max-h-32'
                    )}>
{JSON.stringify(response.result, null, 2)}
                    </pre>
                  </div>
                </div>
              </>
            )}

            {!response && !analyzing && (
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
                <div className="space-y-4">
                  <div className="w-16 h-16 mx-auto bg-slate-100 rounded-2xl flex items-center justify-center">
                    <Play className="h-8 w-8 text-slate-400" />
                  </div>
                  <div>
                    <h3 className="font-medium text-slate-900">Ready to Analyze</h3>
                    <p className="text-sm text-slate-600 mt-1">Upload a video and select an analyzer to get started</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }
}
