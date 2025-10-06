import React, { useState } from 'react'
import axios from 'axios'
import { PlusCircle, Loader2, FileJson } from 'lucide-react'

interface AnalyzerCreatorProps {
  onAnalyzerCreated: () => void
  onError: (error: string) => void
  onAnalyzerSelected: (analyzerId: string) => void
}

export function AnalyzerCreator({ onAnalyzerCreated, onError, onAnalyzerSelected }: AnalyzerCreatorProps) {
  const [schemaFile, setSchemaFile] = useState<File | null>(null)
  const [creatingAnalyzer, setCreatingAnalyzer] = useState(false)
  const [customAnalyzerId, setCustomAnalyzerId] = useState('')
  const [detectedSegmentationMode, setDetectedSegmentationMode] = useState<string | null>(null)
  const [schemaPreview, setSchemaPreview] = useState<any>(null)

  // Schema file handling
  async function onSchemaChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (files && files.length > 0) {
      const file = files[0]
      setSchemaFile(file)
      onError('')
      
      // Parse the file to detect segmentation mode
      try {
        const text = await file.text()
        const schema = JSON.parse(text)
        setSchemaPreview(schema)
        
        // Detect segmentation mode from config
        const segmentationMode = schema?.config?.segmentationMode || 'noSegmentation'
        setDetectedSegmentationMode(segmentationMode)
      } catch (error) {
        console.error('Failed to parse schema file:', error)
        onError('Invalid JSON file')
        setDetectedSegmentationMode(null)
        setSchemaPreview(null)
      }
    }
  }

  // Create analyzer
  async function onCreateAnalyzer() {
    if (!schemaFile || !schemaPreview) return
    setCreatingAnalyzer(true)
    onError('')
    try {
      // Use the schema as-is from the file (don't modify segmentation settings)
      const template = schemaPreview
      
      const targetId = customAnalyzerId.trim() || 'custom-analyzer'
      const res = await axios.post('/api/analyzers/create_json', { analyzer_id: targetId, template })
      console.debug('Analyzer created:', res.data)
      setSchemaFile(null)
      setCustomAnalyzerId('')
      setDetectedSegmentationMode(null)
      setSchemaPreview(null)
      onAnalyzerCreated()
      onError('')
      // Switch to the new analyzer
      if (res.data.analyzer_id) {
        onAnalyzerSelected(res.data.analyzer_id)
      }
    } catch (e: any) {
      console.error('Failed to create analyzer', e)
      onError(`Failed to create analyzer: ${e.response?.data?.detail?.message || e.response?.data?.detail || e.message}`)
    } finally {
      setCreatingAnalyzer(false)
    }
  }

  return (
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
            placeholder="e.g., my-custom-analyzer (optional)"
            value={customAnalyzerId}
            onChange={(e) => setCustomAnalyzerId(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
          />
        </div>

        {detectedSegmentationMode && (
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-2">Detected Segmentation Mode</label>
            <div className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
              <div className="flex items-center gap-2">
                <span className="font-medium">{detectedSegmentationMode}</span>
                {detectedSegmentationMode === 'noSegmentation' && (
                  <span className="text-xs text-slate-500">- Whole video analysis</span>
                )}
                {detectedSegmentationMode === 'auto' && (
                  <span className="text-xs text-slate-500">- Automatic segmentation</span>
                )}
                {detectedSegmentationMode === 'custom' && (
                  <span className="text-xs text-slate-500">- Custom segmentation</span>
                )}
              </div>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Segmentation mode is read from the schema file's config.segmentationMode
            </div>
          </div>
        )}

        {schemaPreview && (
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-2">Schema Preview</label>
            <div className="max-h-32 overflow-auto bg-slate-50 rounded-lg p-3 text-xs font-mono border">
              <div className="text-slate-600">
                <div><strong>Description:</strong> {schemaPreview.description}</div>
                <div><strong>Base Analyzer:</strong> {schemaPreview.baseAnalyzerId}</div>
                <div><strong>Fields:</strong> {Object.keys(schemaPreview.fieldSchema?.fields || {}).length} defined</div>
                {schemaPreview.config?.segmentLength && (
                  <div><strong>Segment Length:</strong> {schemaPreview.config.segmentLength}s</div>
                )}
              </div>
            </div>
          </div>
        )}

        <button
          onClick={onCreateAnalyzer}
          disabled={!schemaFile || creatingAnalyzer}
          className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600 disabled:from-slate-300 disabled:to-slate-300 text-white font-medium transition-all duration-200 transform hover:scale-[1.02] disabled:scale-100"
        >
          {creatingAnalyzer && <Loader2 className="h-4 w-4 animate-spin" />}
          <PlusCircle className="h-4 w-4" />
          {creatingAnalyzer ? 'Creating...' : 'Create Analyzer'}
        </button>
      </div>
    </div>
  )
}
