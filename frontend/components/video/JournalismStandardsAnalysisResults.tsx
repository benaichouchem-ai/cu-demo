import React, { useState, useEffect } from 'react'
import { Clock, AlertTriangle, CheckCircle2, XCircle, Info, ChevronDown, ChevronRight } from 'lucide-react'
import clsx from 'clsx'

// Interface for journalism standards segment data (flattened structure)
interface JournalismStandardsSegmentData {
  SegmentId?: { valueString: string }
  SegmentType?: { valueString: string }
  StartTimeMs?: { valueNumber: number }
  EndTimeMs?: { valueNumber: number }
  
  // Part 1 Fields - Accuracy and Language
  TerminologyMisuse?: { valueString: string }
  VagueTimeReferences?: { valueString: string }
  TranslationAccuracy?: { valueString: string }
  RhetoricalLanguage?: { valueString: string }
  GrammarAndSyntax?: { valueString: string }
  
  // Part 1 Fields - Images and Visuals
  ArchivalFootageLabeling?: { valueString: string }
  VisualManipulation?: { valueString: string }
  GraphicContentWarnings?: { valueString: string }
  ImageAttribution?: { valueString: string }
  IdentityConcealment?: { valueString: string }
  
  // Part 1 Fields - Sources and Verification
  SourceCorroboration?: { valueString: string }
  AnonymousSourceJustification?: { valueString: string }
  SocialMediaVerification?: { valueString: string }
  SourceCredibility?: { valueString: string }
  StatisticsAttribution?: { valueString: string }
  
  // Part 1 Fields - Impartiality and Fairness
  ViewpointBalance?: { valueString: string }
  PersonalOpinions?: { valueString: string }
  PresenterBias?: { valueString: string }
  GuestTreatment?: { valueString: string }
  EmotionalLanguage?: { valueString: string }
  
  // Part 1 Fields - Privacy and Ethics
  PrivacyInvasion?: { valueString: string }
  CovertRecording?: { valueString: string }
  PropertyConsent?: { valueString: string }
  VulnerableIndividuals?: { valueString: string }
  
  // Part 2 Fields - Professional Conduct
  ConflictOfInterest?: { valueString: string }
  CompetitorAppearances?: { valueString: string }
  PersonalAffiliations?: { valueString: string }
  CredentialMisuse?: { valueString: string }
  ResourceMisuse?: { valueString: string }
  
  // Part 2 Fields - Sensitive Groups
  ReligiousMinorities?: { valueString: string }
  DisabilityLanguage?: { valueString: string }
  YouthBehavior?: { valueString: string }
  ChildConsent?: { valueString: string }
  
  // Part 2 Fields - Violence and Breaking News
  ReenactmentLabeling?: { valueString: string }
  HostageFootage?: { valueString: string }
  BreakingNewsJustification?: { valueString: string }
  ViolentImageryOveruse?: { valueString: string }
  
  // Part 2 Fields - Elections and Politics
  CandidateAirtime?: { valueString: string }
  PollResultsUsage?: { valueString: string }
  CampaignMaterialRestrictions?: { valueString: string }
  CandidateModeration?: { valueString: string }
  
  // Part 2 Fields - Presentation and Behavior
  PresenterAttire?: { valueString: string }
  FacialExpressions?: { valueString: string }
  MovementAndGestures?: { valueString: string }
  LanguageAppropriatenss?: { valueString: string }
  
  // Common fields
  OverallComplianceScore?: { valueString: string }
  SegmentSummary?: { valueString: string }
  EditorialRecommendations?: { valueString: string }
}

interface JournalismStandardsAnalysisResultsProps {
  data: any
  imageUrlFor?: (thumbId: string) => string
  videoRef?: React.RefObject<HTMLVideoElement>
  onTimeSeek?: (timeInSeconds: number) => void
}

// Category configurations for better organization (flattened structure)
const CATEGORY_CONFIG = {
  AccuracyAndLanguage: {
    title: "Accuracy & Language",
    icon: CheckCircle2,
    color: "blue",
    description: "Factual accuracy and language clarity",
    fields: ['TerminologyMisuse', 'VagueTimeReferences', 'TranslationAccuracy', 'RhetoricalLanguage', 'GrammarAndSyntax']
  },
  ImagesAndVisuals: {
    title: "Images & Visuals", 
    icon: Info,
    color: "purple",
    description: "Visual content quality and accuracy",
    fields: ['ArchivalFootageLabeling', 'VisualManipulation', 'GraphicContentWarnings', 'ImageAttribution', 'IdentityConcealment']
  },
  SourcesAndVerification: {
    title: "Sources & Verification",
    icon: Info,
    color: "green", 
    description: "Source credibility and verification",
    fields: ['SourceCorroboration', 'AnonymousSourceJustification', 'SocialMediaVerification', 'SourceCredibility', 'StatisticsAttribution']
  },
  ImpartialityAndFairness: {
    title: "Impartiality & Fairness",
    icon: CheckCircle2,
    color: "yellow",
    description: "Bias detection and balanced reporting",
    fields: ['ViewpointBalance', 'PersonalOpinions', 'PresenterBias', 'GuestTreatment', 'EmotionalLanguage']
  },
  PrivacyAndEthics: {
    title: "Privacy & Ethics",
    icon: AlertTriangle,
    color: "red",
    description: "Privacy rights and ethical standards",
    fields: ['PrivacyInvasion', 'CovertRecording', 'PropertyConsent', 'VulnerableIndividuals']
  },
  ProfessionalConduct: {
    title: "Professional Conduct",
    icon: CheckCircle2,
    color: "indigo",
    description: "Professional standards and conduct",
    fields: ['ConflictOfInterest', 'CompetitorAppearances', 'PersonalAffiliations', 'CredentialMisuse', 'ResourceMisuse']
  },
  SensitiveGroups: {
    title: "Sensitive Groups",
    icon: Info,
    color: "pink",
    description: "Coverage of sensitive groups",
    fields: ['ReligiousMinorities', 'DisabilityLanguage', 'YouthBehavior', 'ChildConsent']
  },
  ViolenceAndBreakingNews: {
    title: "Violence & Breaking News",
    icon: AlertTriangle,
    color: "red",
    description: "Violence and breaking news coverage",
    fields: ['ReenactmentLabeling', 'HostageFootage', 'BreakingNewsJustification', 'ViolentImageryOveruse']
  },
  ElectionsAndPolitics: {
    title: "Elections & Politics",
    icon: Info,
    color: "blue",
    description: "Electoral balance and political coverage",
    fields: ['CandidateAirtime', 'PollResultsUsage', 'CampaignMaterialRestrictions', 'CandidateModeration']
  },
  PresentationAndBehavior: {
    title: "Presentation & Behavior",
    icon: CheckCircle2,
    color: "green",
    description: "On-screen presentation standards",
    fields: ['PresenterAttire', 'FacialExpressions', 'MovementAndGestures', 'LanguageAppropriatenss']
  }
}

// Severity level configurations
const SEVERITY_CONFIG = {
  None: { color: "green", label: "None", score: 100 },
  Minor: { color: "yellow", label: "Minor", score: 80 },
  Few: { color: "yellow", label: "Few", score: 80 },
  Moderate: { color: "orange", label: "Moderate", score: 60 },
  Multiple: { color: "orange", label: "Multiple", score: 60 },
  Severe: { color: "red", label: "Severe", score: 30 },
  Excessive: { color: "red", label: "Excessive", score: 20 },
  Critical: { color: "red", label: "Critical", score: 10 }
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function JournalismStandardsAnalysisResults({ 
  data, 
  imageUrlFor, 
  videoRef, 
  onTimeSeek 
}: JournalismStandardsAnalysisResultsProps) {
  const [selectedSegment, setSelectedSegment] = useState<number | null>(null)
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set())

  console.log('🎯 JOURNALISM STANDARDS ANALYSIS RESULTS:', {
    data,
    hasContent: !!data?.contents?.[0],
    hasFields: !!data?.contents?.[0]?.fields,
    hasJournalismStandardsPart1: !!data?.contents?.[0]?.fields?.JournalismStandardsAnalysisPart1,
    hasJournalismStandardsPart2: !!data?.contents?.[0]?.fields?.JournalismStandardsAnalysisPart2,
    hasJournalismStandards: !!data?.contents?.[0]?.fields?.JournalismStandardsAnalysis
  })

  // Extract journalism standards data - support both Part 1, Part 2, and original structure
  const content = data?.contents?.[0]
  const segmentData: JournalismStandardsSegmentData[] = 
    content?.fields?.JournalismStandardsAnalysisPart1?.valueArray?.map((seg: any) => seg.valueObject) || 
    content?.fields?.JournalismStandardsAnalysisPart2?.valueArray?.map((seg: any) => seg.valueObject) || 
    content?.fields?.JournalismStandardsAnalysis?.valueArray?.map((seg: any) => seg.valueObject) || []

  console.log('📊 Journalism Standards Segments:', {
    segmentCount: segmentData.length,
    firstSegment: segmentData[0],
    allSegments: segmentData
  })

  const handleTimeSeek = (timeInSeconds: number) => {
    console.log('🎬 Seeking to time:', timeInSeconds)
    if (onTimeSeek) {
      onTimeSeek(timeInSeconds)
    }
  }

  const toggleCategory = (category: string) => {
    const newExpanded = new Set(expandedCategories)
    if (newExpanded.has(category)) {
      newExpanded.delete(category)
    } else {
      newExpanded.add(category)
    }
    setExpandedCategories(newExpanded)
  }

  const getSeverityInfo = (value: string) => {
    return SEVERITY_CONFIG[value as keyof typeof SEVERITY_CONFIG] || { 
      color: "gray", 
      label: value, 
      score: 50 
    }
  }

  const calculateCategoryScore = (segment: JournalismStandardsSegmentData, categoryFields: string[]): number => {
    const scores = categoryFields
      .map(fieldName => {
        const fieldValue = segment[fieldName as keyof JournalismStandardsSegmentData]
        if (fieldValue && typeof fieldValue === 'object' && 'valueString' in fieldValue) {
          return getSeverityInfo(fieldValue.valueString).score
        }
        return null
      })
      .filter(score => score !== null) as number[]
    
    return scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 100
  }

  const calculateOverallScore = (): number => {
    if (segmentData.length === 0) return 0
    
    const segmentScores = segmentData.map(segment => {
      // Use overall score if available
      if (segment.OverallComplianceScore?.valueString) {
        const complianceMap = {
          'FullyCompliant': 100,
          'MinorConcerns': 80,
          'ModerateConcerns': 60,
          'MajorConcerns': 40,
          'NonCompliant': 20
        }
        return complianceMap[segment.OverallComplianceScore.valueString as keyof typeof complianceMap] || 50
      }
      
      // Calculate from categories
      const categoryScores = Object.keys(CATEGORY_CONFIG).map(category => {
        const categoryConfig = CATEGORY_CONFIG[category as keyof typeof CATEGORY_CONFIG]
        return calculateCategoryScore(segment, categoryConfig.fields)
      })
      
      return categoryScores.reduce((a, b) => a + b, 0) / categoryScores.length
    })
    
    return Math.round(segmentScores.reduce((a, b) => a + b, 0) / segmentScores.length)
  }

  const renderCriterion = (segment: JournalismStandardsSegmentData, fieldName: string) => {
    const fieldData = segment[fieldName as keyof JournalismStandardsSegmentData]
    if (!fieldData || typeof fieldData !== 'object' || !('valueString' in fieldData)) return null
    
    const severity = getSeverityInfo(fieldData.valueString)
    
    return (
      <div key={fieldName} className="flex justify-between items-center py-2 px-3 bg-gray-50 rounded">
        <span className="text-sm font-medium text-gray-700">
          {fieldName.replace(/([A-Z])/g, ' $1').trim()}
        </span>
        <span className={clsx(
          "px-2 py-1 rounded-full text-xs font-medium",
          severity.color === "green" && "bg-green-100 text-green-800",
          severity.color === "yellow" && "bg-yellow-100 text-yellow-800", 
          severity.color === "orange" && "bg-orange-100 text-orange-800",
          severity.color === "red" && "bg-red-100 text-red-800",
          severity.color === "gray" && "bg-gray-100 text-gray-800"
        )}>
          {severity.label}
        </span>
      </div>
    )
  }

  const renderCategory = (segment: JournalismStandardsSegmentData, categoryKey: string) => {
    const config = CATEGORY_CONFIG[categoryKey as keyof typeof CATEGORY_CONFIG]
    const score = calculateCategoryScore(segment, config.fields)
    const isExpanded = expandedCategories.has(categoryKey)
    
    if (!config) return null

    return (
      <div key={categoryKey} className="border border-gray-200 rounded-lg overflow-hidden">
        <button
          onClick={() => toggleCategory(categoryKey)}
          className="w-full px-4 py-3 bg-white hover:bg-gray-50 flex items-center justify-between"
        >
          <div className="flex items-center space-x-3">
            <config.icon className={clsx("h-5 w-5", `text-${config.color}-600`)} />
            <div className="text-left">
              <h4 className="font-medium text-gray-900">{config.title}</h4>
              <p className="text-sm text-gray-500">{config.description}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className={clsx(
              "px-2 py-1 rounded-full text-xs font-medium",
              score >= 80 && "bg-green-100 text-green-800",
              score >= 60 && score < 80 && "bg-yellow-100 text-yellow-800",
              score >= 40 && score < 60 && "bg-orange-100 text-orange-800",
              score < 40 && "bg-red-100 text-red-800"
            )}>
              {score}%
            </span>
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-gray-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-gray-400" />
            )}
          </div>
        </button>
        
        {isExpanded && (
          <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
            <div className="space-y-2">
              {config.fields.map(fieldName => 
                renderCriterion(segment, fieldName)
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  if (!segmentData.length) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="text-center py-8">
          <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500 mb-4" />
          <h3 className="font-medium text-slate-900 text-xl">No Journalism Standards Data</h3>
          <p className="text-slate-600 mt-2">The analysis did not return journalism standards compliance data.</p>
        </div>
      </div>
    )
  }

  const overallScore = calculateOverallScore()
  const totalDuration = segmentData.reduce((acc, seg) => {
    const end = (seg.EndTimeMs?.valueNumber || 0) / 1000 // Convert ms to seconds
    return Math.max(acc, end)
  }, 0)

  return (
    <div className="space-y-6">
      {/* Overall Summary */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900">Journalism Standards Analysis</h2>
          <div className={clsx(
            "px-4 py-2 rounded-full text-lg font-bold",
            overallScore >= 80 && "bg-green-100 text-green-800",
            overallScore >= 60 && overallScore < 80 && "bg-yellow-100 text-yellow-800",
            overallScore >= 40 && overallScore < 60 && "bg-orange-100 text-orange-800",
            overallScore < 40 && "bg-red-100 text-red-800"
          )}>
            {overallScore.toFixed(1)}% Compliant
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Segments</span>
            <span className="font-mono">{segmentData.length}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Duration</span>
            <span className="font-mono">{formatTime(totalDuration)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Standards Checked</span>
            <span className="font-mono">{Object.keys(CATEGORY_CONFIG).length}</span>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Timeline</h3>
        
        <div className="relative">
          <div className="flex space-x-1 mb-2">
            {segmentData.map((segment, index) => {
              const start = (segment.StartTimeMs?.valueNumber || 0) / 1000 // Convert ms to seconds
              const end = (segment.EndTimeMs?.valueNumber || 0) / 1000 // Convert ms to seconds
              const duration = end - start
              const percentage = totalDuration > 0 ? (duration / totalDuration) * 100 : 100 / segmentData.length
              
              // Calculate segment score from flattened fields
              let segmentScore = 100
              if (segment.OverallComplianceScore?.valueString) {
                const complianceMap = {
                  'FullyCompliant': 100,
                  'MinorConcerns': 80,
                  'ModerateConcerns': 60,
                  'MajorConcerns': 40,
                  'NonCompliant': 20
                }
                segmentScore = complianceMap[segment.OverallComplianceScore.valueString as keyof typeof complianceMap] || 50
              } else {
                // Calculate from category scores
                const categoryScores = Object.keys(CATEGORY_CONFIG).map(category => {
                  const categoryConfig = CATEGORY_CONFIG[category as keyof typeof CATEGORY_CONFIG]
                  return calculateCategoryScore(segment, categoryConfig.fields)
                })
                segmentScore = categoryScores.reduce((a, b) => a + b, 0) / categoryScores.length
              }

              return (
                <button
                  key={index}
                  onClick={() => {
                    setSelectedSegment(index)
                    handleTimeSeek(start)
                  }}
                  className={clsx(
                    "relative h-8 rounded transition-all duration-200 hover:scale-105",
                    selectedSegment === index && "ring-2 ring-blue-500 ring-offset-1",
                    segmentScore >= 80 && "bg-green-400",
                    segmentScore >= 60 && segmentScore < 80 && "bg-yellow-400",
                    segmentScore >= 40 && segmentScore < 60 && "bg-orange-400",
                    segmentScore < 40 && "bg-red-400"
                  )}
                  style={{ width: `${Math.max(percentage, 2)}%` }}
                  title={`Segment ${index + 1}: ${formatTime(start)} - ${formatTime(end)} (${segmentScore.toFixed(1)}%)`}
                />
              )
            })}
          </div>
          
          <div className="flex justify-between text-xs text-gray-500">
            <span>0:00</span>
            <span>{formatTime(totalDuration)}</span>
          </div>
        </div>
      </div>

      {/* Segment Details */}
      {selectedSegment !== null && segmentData[selectedSegment] && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">
              Segment {selectedSegment + 1} Details
            </h3>
            <div className="flex items-center space-x-2 text-sm text-gray-500">
              <Clock className="h-4 w-4" />
              <span>
                {formatTime((segmentData[selectedSegment].StartTimeMs?.valueNumber || 0) / 1000)} - 
                {formatTime((segmentData[selectedSegment].EndTimeMs?.valueNumber || 0) / 1000)}
              </span>
            </div>
          </div>
          
          <div className="space-y-3">
            {Object.keys(CATEGORY_CONFIG).map(categoryKey => 
              renderCategory(segmentData[selectedSegment], categoryKey)
            )}
          </div>
        </div>
      )}
    </div>
  )
}
