import React from 'react'
import { Database, Play, History, ChevronRight, X, Sparkles, Code, Shield } from 'lucide-react'
import clsx from 'clsx'
import { ActiveTab } from '../../types'

interface SidebarProps {
  isOpen: boolean
  activeTab: ActiveTab
  onTabChange: (tab: ActiveTab) => void
  onClose: () => void
}

export function Sidebar({ isOpen, activeTab, onTabChange, onClose }: SidebarProps) {
  return (
    <>
      {/* Sidebar */}
      <div className={clsx(
        'fixed inset-y-0 left-0 z-50 w-80 transform transition-transform duration-300 ease-in-out bg-white border-r border-slate-200 shadow-xl',
        isOpen ? 'translate-x-0' : '-translate-x-full'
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
              onClick={onClose}
              className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Sidebar Navigation */}
          <div className="flex-1 px-4 py-6 space-y-2">
            <button
              onClick={() => onTabChange('analyzers')}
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
              onClick={() => onTabChange('analysis')}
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

            <button
              onClick={() => onTabChange('history')}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                activeTab === 'history'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg transform scale-[1.02]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <div className={clsx(
                'w-10 h-10 rounded-lg flex items-center justify-center transition-colors',
                activeTab === 'history' ? 'bg-white/20' : 'bg-slate-100'
              )}>
                <History className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="font-medium">Analysis History</div>
                <div className="text-xs opacity-75">Review past results</div>
              </div>
              <ChevronRight className={clsx('h-4 w-4 transition-transform', activeTab === 'history' && 'rotate-90')} />
            </button>

            <button
              onClick={() => onTabChange('compliance')}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all duration-200',
                activeTab === 'compliance'
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-lg transform scale-[1.02]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              <div className={clsx(
                'w-10 h-10 rounded-lg flex items-center justify-center transition-colors',
                activeTab === 'compliance' ? 'bg-white/20' : 'bg-slate-100'
              )}>
                <Shield className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="font-medium">Script Compliance</div>
                <div className="text-xs opacity-75">AI safety & content review</div>
              </div>
              <ChevronRight className={clsx('h-4 w-4 transition-transform', activeTab === 'compliance' && 'rotate-90')} />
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
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
    </>
  )
}
