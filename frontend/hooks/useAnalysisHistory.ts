import { useCallback } from 'react'
import { HistoryStorage, AnalysisHistoryItem } from '../utils/historyStorage'

export function useAnalysisHistory() {
  const saveAnalysis = useCallback((
    videoFile: File,
    analyzerName: string,
    analyzerId: string,
    hasSegmentation: boolean,
    results?: any,
    error?: string,
    videoStorageInfo?: { analysis_id: string, video_stored: boolean, video_info?: any }
  ) => {
    try {
      const status = error ? 'failed' : 'completed'
      const summary = results && !error ? 
        HistoryStorage.generateSummary(results, hasSegmentation) : undefined

      const historyItem = HistoryStorage.addAnalysis({
        videoFileName: videoFile.name,
        videoSize: videoFile.size,
        videoDuration: undefined, // We don't have this info easily available
        analyzerName,
        analyzerId,
        hasSegmentation,
        status,
        results: results || undefined,
        error: error || undefined,
        summary,
        // Video storage info
        videoStoredLocally: videoStorageInfo?.video_stored || false,
        videoAnalysisId: videoStorageInfo?.analysis_id,
        videoInfo: videoStorageInfo?.video_info
      })

      console.log('💾 Saved analysis to history:', {
        id: historyItem.id,
        videoFileName: videoFile.name,
        analyzerName,
        status,
        hasSegmentation,
        videoStoredLocally: videoStorageInfo?.video_stored || false,
        videoAnalysisId: videoStorageInfo?.analysis_id,
        resultsStructure: results ? {
          hasContents: !!results.contents,
          contentsLength: results.contents?.length,
          firstContentKeys: results.contents?.[0] ? Object.keys(results.contents[0]) : [],
          hasWarnings: !!results.warnings,
          warningsLength: results.warnings?.length
        } : 'No results'
      })

      return historyItem
    } catch (err) {
      console.error('Failed to save analysis to history:', err)
      return null
    }
  }, [])

  const getHistory = useCallback(() => {
    return HistoryStorage.getHistory()
  }, [])

  const removeAnalysis = useCallback((id: string) => {
    HistoryStorage.removeAnalysis(id)
  }, [])

  const clearHistory = useCallback(() => {
    HistoryStorage.clearHistory()
  }, [])

  const getStats = useCallback(() => {
    return HistoryStorage.getHistoryStats()
  }, [])

  return {
    saveAnalysis,
    getHistory,
    removeAnalysis,
    clearHistory,
    getStats
  }
}
