import { useState, useCallback } from 'react'
import axios from 'axios'
import { AnalyzerItem } from '../types'

export function useAnalyzers() {
  const [analyzers, setAnalyzers] = useState<AnalyzerItem[]>([])
  const [loadingAnalyzers, setLoadingAnalyzers] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
    } catch (e: any) {
      console.warn('Failed to load analyzers', e)
      setError('Failed to load analyzers')
    } finally {
      setLoadingAnalyzers(false)
    }
  }, [])

  const deleteAnalyzer = useCallback(async (analyzerId: string) => {
    if (!confirm(`Are you sure you want to delete the analyzer "${analyzerId}"? This action cannot be undone.`)) {
      return false
    }

    setError(null)
    
    try {
      await axios.delete(`/api/analyzers/${analyzerId}`)
      
      // Remove from local state
      setAnalyzers(prev => prev.filter(a => a.id !== analyzerId))
      
      console.log(`Analyzer "${analyzerId}" deleted successfully`)
      return true
      
    } catch (e: any) {
      console.error('Failed to delete analyzer', e)
      const errorMsg = e.response?.data?.detail || e.message || 'Failed to delete analyzer'
      setError(errorMsg)
      return false
    }
  }, [])

  return {
    analyzers,
    loadingAnalyzers,
    error,
    setError,
    fetchAnalyzers,
    deleteAnalyzer,
    setAnalyzers
  }
}
