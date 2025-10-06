import React, { useState, useEffect } from 'react'
import { Layers, AlertCircle } from 'lucide-react'
import { AnalyzerCreator } from './AnalyzerCreator'
import { AnalyzerList } from './AnalyzerList'
import { AnalyzerDetails } from './AnalyzerDetails'
import { useAnalyzers } from '../../hooks/useAnalyzers'

export function AnalyzerManagerTab() {
  const { analyzers, loadingAnalyzers, error, setError, fetchAnalyzers, deleteAnalyzer } = useAnalyzers()
  const [selectedAnalyzerForView, setSelectedAnalyzerForView] = useState('')

  useEffect(() => {
    fetchAnalyzers()
  }, [fetchAnalyzers])

  const handleAnalyzerCreated = () => {
    fetchAnalyzers()
  }

  const handleAnalyzerSelected = (analyzerId: string) => {
    setSelectedAnalyzerForView(analyzerId)
  }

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

      {/* Create Analyzer Section */}
      <div className="max-w-3xl">
        <AnalyzerCreator
          onAnalyzerCreated={handleAnalyzerCreated}
          onError={setError}
          onAnalyzerSelected={handleAnalyzerSelected}
        />
      </div>

      {/* Analyzer List and Details Section */}
      <div className="grid gap-8 lg:grid-cols-3">
        {/* Analyzer List - Takes 1/3 of the width */}
        <div className="lg:col-span-1">
          <AnalyzerList
            analyzers={analyzers}
            loading={loadingAnalyzers}
            selectedAnalyzerId={selectedAnalyzerForView}
            onAnalyzerSelect={setSelectedAnalyzerForView}
            onAnalyzerDelete={deleteAnalyzer}
          />
        </div>

        {/* Analyzer Details - Takes 2/3 of the width, appears right next to the list */}
        <div className="lg:col-span-2">
          {selectedAnalyzerForView ? (
            <AnalyzerDetails analyzerId={selectedAnalyzerForView} />
          ) : (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
              <div className="text-center text-slate-500">
                <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium text-slate-700 mb-2">Select an Analyzer</h3>
                <p className="text-sm">Choose an analyzer from the list to view its details and configuration</p>
              </div>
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
