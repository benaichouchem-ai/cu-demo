import React, { useState, useEffect } from 'react'
import axios from 'axios'
import { Settings2, Loader2 } from 'lucide-react'

interface AnalyzerDetailsProps {
  analyzerId: string
}

export function AnalyzerDetails({ analyzerId }: AnalyzerDetailsProps) {
  const [analyzerDetails, setAnalyzerDetails] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!analyzerId) {
      setAnalyzerDetails(null)
      return
    }

    const fetchDetails = async () => {
      setLoading(true)
      try {
        const res = await axios.get(`/api/analyzers/${analyzerId}`)
        setAnalyzerDetails(res.data)
      } catch (e: any) {
        console.warn('Failed to load analyzer details', e)
        setAnalyzerDetails(null)
      } finally {
        setLoading(false)
      }
    }

    fetchDetails()
  }, [analyzerId])

  if (!analyzerId) {
    return null
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <h4 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
        <Settings2 className="h-4 w-4" />
        Analyzer Details
      </h4>

      {loading && (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
        </div>
      )}

      {!loading && analyzerDetails && (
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
  )
}
