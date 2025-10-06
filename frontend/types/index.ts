export interface AnalyzerItem {
  id: string
  name: string
  hasSegmentation?: boolean
}

export interface AnalyzeResponse {
  result: any
  operation_location: string
}

export type ActiveTab = 'analyzers' | 'analysis' | 'history' | 'compliance'
