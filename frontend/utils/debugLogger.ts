// Debug logging utilities for journalism standards analyzer
export const DebugLogger = {
  logAnalysisStart: (analyzerName: string, fileName: string) => {
    console.log('🎯 ANALYSIS DEBUG - START:', {
      timestamp: new Date().toISOString(),
      analyzerName,
      fileName,
      isJournalismAnalyzer: analyzerName.toLowerCase().includes('journalism') || analyzerName.toLowerCase().includes('standards')
    })
  },

  logAnalysisResponse: (response: any) => {
    console.log('🎯 ANALYSIS DEBUG - RESPONSE:', {
      timestamp: new Date().toISOString(),
      hasResult: !!response?.result,
      hasContent: !!response?.result?.content,
      hasFields: !!response?.result?.content?.fields,
      fieldKeys: response?.result?.content?.fields ? Object.keys(response.result.content.fields) : [],
      hasJournalismStandards: !!response?.result?.content?.fields?.JournalismStandardsAnalysis,
      hasQatarLocations: !!response?.result?.content?.fields?.QatarLocations,
      hasComplianceAnalysis: !!response?.result?.content?.fields?.ComplianceAnalysis
    })
  },

  logAnalysisError: (error: any, analyzerName: string) => {
    console.error('🎯 ANALYSIS DEBUG - ERROR:', {
      timestamp: new Date().toISOString(),
      analyzerName,
      errorMessage: error?.message || 'Unknown error',
      errorResponse: error?.response?.data || null,
      errorStatus: error?.response?.status || null,
      fullError: error
    })
  },

  logSchemaDetection: (detectedType: string, response: any) => {
    console.log('🎯 SCHEMA DETECTION DEBUG:', {
      timestamp: new Date().toISOString(),
      detectedType,
      availableFields: response?.result?.content?.fields ? Object.keys(response.result.content.fields) : [],
      responseStructure: {
        hasResult: !!response?.result,
        hasContent: !!response?.result?.content,
        hasFields: !!response?.result?.content?.fields
      }
    })
  }
}
