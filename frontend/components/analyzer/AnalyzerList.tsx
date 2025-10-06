import React, { useState } from 'react'
import { Database, Loader2, Eye, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { AnalyzerItem } from '../../types'

interface AnalyzerListProps {
  analyzers: AnalyzerItem[]
  loading: boolean
  selectedAnalyzerId: string
  onAnalyzerSelect: (analyzerId: string) => void
  onAnalyzerDelete: (analyzerId: string) => Promise<boolean>
}

export function AnalyzerList({ 
  analyzers, 
  loading, 
  selectedAnalyzerId, 
  onAnalyzerSelect, 
  onAnalyzerDelete 
}: AnalyzerListProps) {
  const [deletingAnalyzer, setDeletingAnalyzer] = useState<string | null>(null)

  // Sort analyzers: custom analyzers first, then prebuilt ones
  const sortedAnalyzers = [...analyzers].sort((a, b) => {
    const aIsPrebuilt = a.id.startsWith('prebuilt-')
    const bIsPrebuilt = b.id.startsWith('prebuilt-')
    
    // Custom analyzers (non-prebuilt) come first
    if (!aIsPrebuilt && bIsPrebuilt) return -1
    if (aIsPrebuilt && !bIsPrebuilt) return 1
    
    // Within the same category, sort alphabetically
    return a.name.localeCompare(b.name)
  })

  const handleDelete = async (analyzerId: string, e: React.MouseEvent) => {
    e.stopPropagation() // Prevent triggering the click to select the analyzer
    
    setDeletingAnalyzer(analyzerId)
    try {
      const success = await onAnalyzerDelete(analyzerId)
      if (success && selectedAnalyzerId === analyzerId) {
        onAnalyzerSelect('')
      }
    } finally {
      setDeletingAnalyzer(null)
    }
  }

  return (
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
        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        )}

        {!loading && analyzers.length === 0 && (
          <div className="text-center py-8 text-slate-500">
            <Database className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <div className="text-sm">No analyzers found</div>
          </div>
        )}

        {!loading && analyzers.length > 0 && (
          <>
            {/* Custom Analyzers Section */}
            {sortedAnalyzers.some(a => !a.id.startsWith('prebuilt-')) && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-700 px-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                  Custom Analyzers
                </div>
                {sortedAnalyzers
                  .filter(analyzer => !analyzer.id.startsWith('prebuilt-'))
                  .map(analyzer => (
                    <AnalyzerCard
                      key={analyzer.id}
                      analyzer={analyzer}
                      isSelected={selectedAnalyzerId === analyzer.id}
                      onSelect={() => onAnalyzerSelect(analyzer.id)}
                      onDelete={handleDelete}
                      isDeleting={deletingAnalyzer === analyzer.id}
                    />
                  ))}
              </div>
            )}

            {/* Prebuilt Analyzers Section */}
            {sortedAnalyzers.some(a => a.id.startsWith('prebuilt-')) && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-700 px-2 mt-6">
                  <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                  Prebuilt Analyzers
                </div>
                {sortedAnalyzers
                  .filter(analyzer => analyzer.id.startsWith('prebuilt-'))
                  .map(analyzer => (
                    <AnalyzerCard
                      key={analyzer.id}
                      analyzer={analyzer}
                      isSelected={selectedAnalyzerId === analyzer.id}
                      onSelect={() => onAnalyzerSelect(analyzer.id)}
                      onDelete={handleDelete}
                      isDeleting={deletingAnalyzer === analyzer.id}
                    />
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

// Extract analyzer card into a separate component for better organization
interface AnalyzerCardProps {
  analyzer: AnalyzerItem
  isSelected: boolean
  onSelect: () => void
  onDelete: (analyzerId: string, e: React.MouseEvent) => Promise<void>
  isDeleting: boolean
}

function AnalyzerCard({ analyzer, isSelected, onSelect, onDelete, isDeleting }: AnalyzerCardProps) {
  return (
    <div
      className={clsx(
        'p-4 rounded-xl border transition-all duration-200 cursor-pointer',
        isSelected
          ? 'border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50 shadow-sm ring-1 ring-indigo-100'
          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
      )}
      onClick={onSelect}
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
              onClick={(e) => onDelete(analyzer.id, e)}
              disabled={isDeleting}
              className="p-1 hover:bg-red-100 rounded text-red-600 hover:text-red-800 transition-colors disabled:opacity-50"
              title="Delete analyzer"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
