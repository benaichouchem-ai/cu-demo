import React, { useState, useEffect, useRef } from 'react'
import { 
  History, Clock, Play, FileVideo, AlertTriangle, CheckCircle, 
  XCircle, Trash2, Download, Eye, Calendar, BarChart3,
  Layers, Shield, Timer, Zap, Users, Star, Flag, RefreshCw,
  Search, Filter, ChevronDown, ChevronRight, ArrowUpDown
} from 'lucide-react'
import clsx from 'clsx'
import { HistoryStorage, AnalysisHistoryItem } from '../../utils/historyStorage'
import { EnhancedSegmentedAnalysisResults } from '../video/EnhancedSegmentedAnalysisResults'

interface HistoryTabProps {
  onLoadAnalysis?: (item: AnalysisHistoryItem) => void
}

export function HistoryTab({ onLoadAnalysis }: HistoryTabProps) {
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([])
  const [selectedItem, setSelectedItem] = useState<AnalysisHistoryItem | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'completed' | 'failed'>('all')
  const [filterType, setFilterType] = useState<'all' | 'segmented' | 'regular'>('all')
  const [sortBy, setSortBy] = useState<'timestamp' | 'name' | 'analyzer'>('timestamp')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [showFilters, setShowFilters] = useState(false)
  
  // Video ref for stored video playback
  const storedVideoRef = useRef<HTMLVideoElement>(null)

  const loadHistory = () => {
    const historyItems = HistoryStorage.getHistory()
    
    // Fix segmentation detection for existing items
    const fixedItems = historyItems.map(item => {
      if (item.status === 'completed' && item.results) {
        // Check for segmentation patterns like VideoAnalysisTab does
        const hasSegments = !!(item.results?.contents?.[0]?.fields?.Segments?.valueArray?.length > 0)
        const hasComplianceAnalysis = !!(item.results?.contents?.[0]?.fields?.ComplianceAnalysis?.valueArray?.length > 0)
        const hasQatarLocations = !!(item.results?.contents?.[0]?.fields?.QatarLocations?.valueArray?.length > 0)
        
        // Consider it segmented if it has any of these fields
        const actualHasSegmentation = hasSegments || hasComplianceAnalysis || hasQatarLocations
        
        if (actualHasSegmentation !== item.hasSegmentation) {
          console.log(`🔧 Fixing segmentation detection for ${item.videoFileName}: ${item.hasSegmentation} → ${actualHasSegmentation}`)
          console.log(`   - Segments: ${hasSegments}, ComplianceAnalysis: ${hasComplianceAnalysis}, QatarLocations: ${hasQatarLocations}`)
          return { ...item, hasSegmentation: actualHasSegmentation }
        }
      }
      return item
    })
    
    console.log('🔍 Loading history, found:', fixedItems.length, 'items')
    console.log('📊 History data:', fixedItems)
    setHistory(fixedItems)
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const stats = HistoryStorage.getHistoryStats()

  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000)
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
  }

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown size'
    const mb = bytes / (1024 * 1024)
    return `${mb.toFixed(1)} MB`
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getComplianceStatusColor = (status: string) => {
    switch (status) {
      case 'safe':
        return 'text-green-600 bg-green-50 border-green-200'
      case 'warning':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200'
      case 'danger':
        return 'text-red-600 bg-red-50 border-red-200'
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200'
    }
  }

  const deleteHistoryItem = (id: string) => {
    HistoryStorage.removeAnalysis(id)
    loadHistory()
    if (selectedItem?.id === id) {
      setSelectedItem(null)
    }
  }

  const clearAllHistory = () => {
    if (confirm('Are you sure you want to clear all analysis history? This cannot be undone.')) {
      HistoryStorage.clearHistory()
      loadHistory()
      setSelectedItem(null)
    }
  }

  const exportHistoryItem = (item: AnalysisHistoryItem) => {
    const dataStr = JSON.stringify(item, null, 2)
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr)
    
    const exportFileDefaultName = `analysis_${item.videoFileName}_${new Date(item.timestamp).toISOString().split('T')[0]}.json`
    
    const linkElement = document.createElement('a')
    linkElement.setAttribute('href', dataUri)
    linkElement.setAttribute('download', exportFileDefaultName)
    linkElement.click()
  }

  // Filter and sort history
  const filteredHistory = history
    .filter(item => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase()
        if (!item.videoFileName.toLowerCase().includes(query) && 
            !item.analyzerName.toLowerCase().includes(query)) {
          return false
        }
      }
      
      // Status filter
      if (filterStatus !== 'all' && item.status !== filterStatus) {
        return false
      }
      
      // Type filter
      if (filterType === 'segmented' && !item.hasSegmentation) return false
      if (filterType === 'regular' && item.hasSegmentation) return false
      
      return true
    })
    .sort((a, b) => {
      let comparison = 0
      
      switch (sortBy) {
        case 'timestamp':
          comparison = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          break
        case 'name':
          comparison = a.videoFileName.localeCompare(b.videoFileName)
          break
        case 'analyzer':
          comparison = a.analyzerName.localeCompare(b.analyzerName)
          break
      }
      
      return sortOrder === 'desc' ? -comparison : comparison
    })

  const imageUrlFor = (id: string) => `${process.env.NEXT_PUBLIC_API_BASE_URL}/images/${id}`

  // Handle time seeking for stored video
  const handleTimeSeek = (time: number) => {
    if (storedVideoRef.current) {
      storedVideoRef.current.currentTime = time
      // Auto-play when seeking to a specific time
      storedVideoRef.current.play().catch(console.error)
    }
  }

  return (
    <div className="h-full flex">
      {/* History List */}
      <div className="w-1/2 border-r border-slate-200 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-600 rounded-xl shadow-md">
                <History className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Analysis History</h2>
                <p className="text-sm text-slate-600">Review previous analysis results</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  // Test localStorage
                  console.log('🧪 Testing localStorage...')
                  try {
                    localStorage.setItem('test-key', 'test-value')
                    const testValue = localStorage.getItem('test-key')
                    console.log('✅ localStorage working:', testValue)
                    localStorage.removeItem('test-key')
                    
                    // Test actual history
                    const currentHistory = HistoryStorage.getHistory()
                    console.log('📊 Current history:', currentHistory)
                    
                    // Add a test item
                    const testFile = new File(['test'], 'test-video.mp4', { type: 'video/mp4' })
                    const testItem = HistoryStorage.addAnalysis({
                      videoFileName: 'test-video.mp4',
                      videoSize: 1000000,
                      analyzerName: 'Test Analyzer',
                      analyzerId: 'test-analyzer',
                      hasSegmentation: true,
                      status: 'completed',
                      results: { test: 'data' }
                    })
                    console.log('✅ Added test item:', testItem)
                    loadHistory()
                  } catch (error) {
                    console.error('❌ localStorage test failed:', error)
                  }
                }}
                className="p-2 text-slate-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors text-xs"
                title="Test storage"
              >
                🧪
              </button>
              <button
                onClick={loadHistory}
                className="p-2 text-slate-600 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                title="Refresh history"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              {history.length > 0 && (
                <button
                  onClick={clearAllHistory}
                  className="p-2 text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Clear all history"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-3 mb-4">
            <div className="bg-white/80 backdrop-blur rounded-lg p-3 border border-purple-100">
              <div className="text-xs text-purple-600 mb-1">Total</div>
              <div className="text-lg font-bold text-slate-900">{stats.total}</div>
            </div>
            <div className="bg-white/80 backdrop-blur rounded-lg p-3 border border-purple-100">
              <div className="text-xs text-green-600 mb-1">Completed</div>
              <div className="text-lg font-bold text-slate-900">{stats.completed}</div>
            </div>
            <div className="bg-white/80 backdrop-blur rounded-lg p-3 border border-purple-100">
              <div className="text-xs text-blue-600 mb-1">Segmented</div>
              <div className="text-lg font-bold text-slate-900">{stats.segmented}</div>
            </div>
            <div className="bg-white/80 backdrop-blur rounded-lg p-3 border border-purple-100">
              <div className="text-xs text-purple-600 mb-1">Recent</div>
              <div className="text-lg font-bold text-slate-900">{stats.recent}</div>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by video name or analyzer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 px-3 py-1 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors text-sm"
              >
                <Filter className="h-4 w-4" />
                Filters
                {showFilters ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
              
              {showFilters && (
                <>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as any)}
                    className="px-3 py-1 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="all">All Status</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </select>
                  
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as any)}
                    className="px-3 py-1 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="all">All Types</option>
                    <option value="segmented">Segmented</option>
                    <option value="regular">Regular</option>
                  </select>
                  
                  <select
                    value={`${sortBy}-${sortOrder}`}
                    onChange={(e) => {
                      const [field, order] = e.target.value.split('-')
                      setSortBy(field as any)
                      setSortOrder(order as any)
                    }}
                    className="px-3 py-1 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="timestamp-desc">Newest First</option>
                    <option value="timestamp-asc">Oldest First</option>
                    <option value="name-asc">Name A-Z</option>
                    <option value="name-desc">Name Z-A</option>
                    <option value="analyzer-asc">Analyzer A-Z</option>
                    <option value="analyzer-desc">Analyzer Z-A</option>
                  </select>
                </>
              )}
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto">
          {filteredHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center p-8">
              <History className="h-16 w-16 text-slate-300 mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">
                {history.length === 0 ? 'No Analysis History' : 'No Results Found'}
              </h3>
              <p className="text-sm text-slate-500 max-w-sm">
                {history.length === 0 
                  ? 'Start analyzing videos to build your history of results.'
                  : 'Try adjusting your search or filter criteria.'}
              </p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className={clsx(
                    'border rounded-xl p-4 cursor-pointer transition-all duration-200 hover:shadow-md',
                    selectedItem?.id === item.id 
                      ? 'border-purple-500 bg-purple-50 shadow-lg' 
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  )}
                  onClick={() => setSelectedItem(item)}
                >
                  {/* Item Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(item.status)}
                        <FileVideo className="h-4 w-4 text-slate-400" />
                        {/* Video storage indicator */}
                        {item.videoStoredLocally && (
                          <div className="flex items-center gap-1 px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-xs" title="Video available for replay">
                            <Play className="h-3 w-3" />
                            <span className="text-xs">Video</span>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-900 truncate" title={item.videoFileName}>
                          {item.videoFileName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(item.timestamp).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          exportHistoryItem(item)
                        }}
                        className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Export analysis"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          deleteHistoryItem(item.id)
                        }}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Delete analysis"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Analyzer Info */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs">
                      {item.analyzerName}
                    </div>
                    {item.hasSegmentation && (
                      <div className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        Segmented
                      </div>
                    )}
                    {item.summary && (
                      <div className={clsx('px-2 py-1 rounded text-xs border', getComplianceStatusColor(item.summary.complianceStatus))}>
                        {item.summary.complianceStatus}
                      </div>
                    )}
                  </div>

                  {/* Summary Stats */}
                  {item.summary && (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {item.summary.totalDuration > 0 && (
                        <div className="flex items-center gap-1 text-slate-600">
                          <Timer className="h-3 w-3" />
                          {formatTime(item.summary.totalDuration * 1000)}
                        </div>
                      )}
                      {item.summary.segmentCount && (
                        <div className="flex items-center gap-1 text-slate-600">
                          <BarChart3 className="h-3 w-3" />
                          {item.summary.segmentCount} segments
                        </div>
                      )}
                      {item.summary.warningCount > 0 && (
                        <div className="flex items-center gap-1 text-yellow-600">
                          <AlertTriangle className="h-3 w-3" />
                          {item.summary.warningCount} warnings
                        </div>
                      )}
                    </div>
                  )}

                  {/* Error Display */}
                  {item.status === 'failed' && item.error && (
                    <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                      {item.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Analysis Results Viewer */}
      <div className="w-1/2 flex flex-col">
        {selectedItem ? (
          <div className="h-full overflow-y-auto">
            {/* Video Player Section */}
            {selectedItem.videoStoredLocally && selectedItem.videoAnalysisId && (
              <div className="p-4 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Play className="h-5 w-5 text-purple-600" />
                    <h3 className="font-semibold text-slate-900">Video Replay</h3>
                  </div>
                  {selectedItem.videoInfo && (
                    <div className="text-xs text-slate-500">
                      {formatFileSize(selectedItem.videoInfo.file_size)} • {new Date(selectedItem.videoInfo.created_at).toLocaleDateString()}
                    </div>
                  )}
                </div>
                <div className="bg-black rounded-lg overflow-hidden">
                  <video
                    ref={storedVideoRef}
                    controls
                    className="w-full max-h-64"
                    src={`${process.env.NEXT_PUBLIC_API_BASE_URL}/video/${selectedItem.videoAnalysisId}`}
                  >
                    Your browser does not support the video tag.
                  </video>
                </div>
              </div>
            )}
            
            {/* Analysis Results */}
            {selectedItem.status === 'completed' && selectedItem.results ? (
              // Always use EnhancedSegmentedAnalysisResults for better UI and Qatar location support
              <EnhancedSegmentedAnalysisResults
                data={selectedItem.results}
                imageUrlFor={imageUrlFor}
                videoRef={selectedItem.videoStoredLocally ? storedVideoRef : undefined}
                onTimeSeek={selectedItem.videoStoredLocally ? handleTimeSeek : undefined}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <XCircle className="h-16 w-16 text-red-300 mb-4" />
                <h3 className="text-lg font-medium text-slate-900 mb-2">Analysis Failed</h3>
                <p className="text-sm text-slate-500 mb-4">
                  This analysis could not be completed successfully.
                </p>
                {selectedItem.error && (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 max-w-md">
                    <strong>Error:</strong> {selectedItem.error}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <Eye className="h-16 w-16 text-slate-300 mb-4" />
            <h3 className="text-lg font-medium text-slate-900 mb-2">Select an Analysis</h3>
            <p className="text-sm text-slate-500">
              Choose an analysis from the history to view detailed results.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
