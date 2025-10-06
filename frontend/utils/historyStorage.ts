export interface AnalysisHistoryItem {
  id: string
  timestamp: string
  videoFileName: string
  videoSize?: number
  videoDuration?: number
  analyzerName: string
  analyzerId: string
  hasSegmentation: boolean
  status: 'completed' | 'failed'
  results?: any
  error?: string
  thumbnail?: string
  summary?: {
    totalDuration: number
    segmentCount?: number
    warningCount: number
    complianceStatus: 'safe' | 'warning' | 'danger'
  }
  // New video storage fields
  videoStoredLocally?: boolean
  videoAnalysisId?: string
  videoInfo?: {
    analysis_id: string
    original_filename: string
    stored_filename: string
    file_size: number
    created_at: string
  }
}

const STORAGE_KEY = 'content-analysis-history'
const MAX_HISTORY_ITEMS = 100

export class HistoryStorage {
  static getHistory(): AnalysisHistoryItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      console.log('📖 Reading from localStorage:', stored ? 'Found data' : 'No data found')
      if (!stored) return []
      
      const history = JSON.parse(stored) as AnalysisHistoryItem[]
      console.log('📊 Parsed history items:', history.length)
      // Sort by timestamp, newest first
      return history.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    } catch (error) {
      console.error('❌ Failed to load analysis history:', error)
      return []
    }
  }

  static addAnalysis(item: Omit<AnalysisHistoryItem, 'id' | 'timestamp'>): AnalysisHistoryItem {
    const newItem: AnalysisHistoryItem = {
      ...item,
      id: `analysis_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString()
    }

    try {
      const history = this.getHistory()
      console.log('💾 Adding analysis to history. Current count:', history.length)
      
      // Add new item to the beginning
      history.unshift(newItem)
      
      // Keep only the most recent items
      const trimmedHistory = history.slice(0, MAX_HISTORY_ITEMS)
      
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmedHistory))
      console.log('✅ Successfully saved to localStorage. New count:', trimmedHistory.length)
      
      return newItem
    } catch (error) {
      console.error('❌ Failed to save analysis to history:', error)
      return newItem
    }
  }

  static removeAnalysis(id: string): void {
    try {
      const history = this.getHistory()
      const filtered = history.filter(item => item.id !== id)
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered))
    } catch (error) {
      console.error('Failed to remove analysis from history:', error)
    }
  }

  static clearHistory(): void {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch (error) {
      console.error('Failed to clear analysis history:', error)
    }
  }

  static updateAnalysis(id: string, updates: Partial<AnalysisHistoryItem>): void {
    try {
      const history = this.getHistory()
      const index = history.findIndex(item => item.id === id)
      
      if (index !== -1) {
        history[index] = { ...history[index], ...updates }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(history))
      }
    } catch (error) {
      console.error('Failed to update analysis in history:', error)
    }
  }

  static generateSummary(results: any, hasSegmentation: boolean): AnalysisHistoryItem['summary'] {
    try {
      if (hasSegmentation) {
        const content = results?.contents?.[0] || {}
        const segments = content?.fields?.Segments?.valueArray || []
        const warnings = results?.warnings || []
        
        // Calculate total duration from segments
        let totalDuration = 0
        let hasIssues = false
        
        if (segments.length > 0) {
          const segmentData = segments.map((seg: any) => seg.valueObject)
          totalDuration = Math.max(...segmentData.map((s: any) => s.EndTimeMs.valueInteger)) / 1000
          
          // Check for compliance issues
          hasIssues = segmentData.some((segment: any) => {
            const compliance = [
              segment.OffensiveContentLevel?.valueString,
              segment.HateSpeechLevel?.valueString,
              segment.ReligiousOrCulturalOffence?.valueString,
              segment.DrugAlcoholPromotion?.valueString,
              segment.AnimalHarmOrSelfHarm?.valueString,
              segment.HarassmentOrStalking?.valueString
            ]
            return compliance.some(level => 
              level && level.toLowerCase() !== 'none' && level.toLowerCase() !== 'noissue'
            )
          })
        }
        
        const complianceStatus = warnings.length > 0 || hasIssues ? 
          (warnings.some((w: any) => w.severity === 'High') ? 'danger' : 'warning') : 'safe'
        
        return {
          totalDuration,
          segmentCount: segments.length,
          warningCount: warnings.length,
          complianceStatus: complianceStatus as 'safe' | 'warning' | 'danger'
        }
      } else {
        // Handle regular analysis
        const warnings = results?.warnings || []
        const content = results?.contents?.[0] || {}
        
        return {
          totalDuration: 0, // We don't have duration info for regular analysis
          warningCount: warnings.length,
          complianceStatus: warnings.length > 0 ? 'warning' : 'safe'
        }
      }
    } catch (error) {
      console.error('Failed to generate summary:', error)
      return {
        totalDuration: 0,
        warningCount: 0,
        complianceStatus: 'safe'
      }
    }
  }

  static getHistoryStats() {
    const history = this.getHistory()
    
    return {
      total: history.length,
      completed: history.filter(h => h.status === 'completed').length,
      failed: history.filter(h => h.status === 'failed').length,
      segmented: history.filter(h => h.hasSegmentation).length,
      recent: history.filter(h => {
        const itemDate = new Date(h.timestamp)
        const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
        return itemDate > dayAgo
      }).length
    }
  }
}
