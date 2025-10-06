import React, { useState, useEffect } from 'react'
import { Menu, RefreshCw, AlertCircle, Loader2, CheckCircle2 } from 'lucide-react'
import clsx from 'clsx'
import { Sidebar } from './Sidebar'
import { AnalyzerManagerTab } from '../analyzer/AnalyzerManagerTab'
import { VideoAnalysisTab } from '../video/VideoAnalysisTab'
import { HistoryTab } from '../history/HistoryTab'
import { ComplianceTab } from '../compliance/ComplianceTab'
import { useAnalyzers } from '../../hooks/useAnalyzers'
import { useVideoAnalysis } from '../../hooks/useVideoAnalysis'
import { ActiveTab } from '../../types'

export function Layout() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('analyzers')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { loadingAnalyzers, fetchAnalyzers, error } = useAnalyzers()
  const { analyzing, response } = useVideoAnalysis()

  // Initialize analyzers on mount
  useEffect(() => {
    fetchAnalyzers()
  }, [fetchAnalyzers])

  function StatusBadge() {
    if (analyzing) return (
      <span className="inline-flex items-center gap-1 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
        <Loader2 className="h-3 w-3 animate-spin"/>
        Analyzing
      </span>
    )
    if (response) return (
      <span className="inline-flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
        <CheckCircle2 className="h-3 w-3"/>
        Done
      </span>
    )
    return (
      <span className="inline-flex items-center gap-1 text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded">
        Idle
      </span>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <Sidebar
        isOpen={sidebarOpen}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onClose={() => setSidebarOpen(false)}
      />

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
        <div className={clsx('transition-all duration-300', activeTab === 'history' ? 'p-0' : 'p-6')}>
          {activeTab === 'analyzers' && <AnalyzerManagerTab />}
          {activeTab === 'analysis' && <VideoAnalysisTab />}
          {activeTab === 'history' && <HistoryTab />}
          {activeTab === 'compliance' && <ComplianceTab />}
        </div>
      </div>
    </div>
  )
}
