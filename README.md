# Azure Content Understanding - Video Analysis Platform

A comprehensive video analysis platform that leverages Azure Content Understanding APIs to provide intelligent video content analysis with both regular and segmented analysis capabilities.

## Features

### Core Capabilities
- **Video Upload & Analysis**: Upload video files and analyze them using custom Azure Content Understanding analyzers
- **Custom Schema Creation**: Create and upload custom JSON schemas to define analysis fields and requirements
- **Segmented Analysis**: Perform time-based segmented analysis with automatic 10-second intervals
- **Interactive Timeline**: Navigate through segmented analysis results with visual timeline and video seeking
- **Real-time Results**: View analysis progress and results in real-time with automatic polling

### Analysis Types
- **Regular Analysis**: Single analysis result for entire video content
- **Segmented Analysis**: Time-based analysis with segments, perfect for detailed content review
- **Custom Field Extraction**: Define custom fields for compliance, content classification, sentiment analysis, etc.
- **Multi-format Support**: Support for various video formats and analysis schemas

### User Interface
- **Modern Next.js Frontend**: Clean, responsive interface built with React and Tailwind CSS
- **Video Player Integration**: Built-in video player with seeking capabilities for segmented analysis
- **Schema Management**: Upload, preview, and manage analysis schemas
- **Progress Tracking**: Real-time analysis progress with detailed status updates
- **Results Visualization**: Comprehensive display of analysis results with timeline navigation

## Architecture

### Frontend (Next.js)
- **Framework**: Next.js 14 with React 18
- **Styling**: Tailwind CSS with shadcn/ui components
- **Key Components**:
  - `VideoAnalysisTab`: Main analysis interface
  - `AnalyzerCreator`: Schema upload and analyzer creation
  - `SegmentedAnalysisResults`: Timeline-based results viewer
  - `VideoPlayer`: Integrated video playback with seeking

### Backend (FastAPI)
- **Framework**: FastAPI with Python
- **Key Features**:
  - Azure Content Understanding API integration
  - File upload and management
  - Real-time analysis polling
  - Segmented analyzer support

## Setup Instructions

### Prerequisites
- Python 3.8+ with pip
- Node.js 16+ with npm
- Azure Content Understanding service endpoint and API key

### Backend Setup

1. **Navigate to the project root**:
   ```bash
   cd content_understanding
   ```

2. **Create and activate virtual environment**:
   ```bash
   python -m venv .venv
   
   # Windows (Git Bash)
   source .venv/Scripts/activate
   
   # Windows (Command Prompt)
   .venv\Scripts\activate
   
   # macOS/Linux
   source .venv/bin/activate
   ```

3. **Install Python dependencies**:
   ```bash
   pip install --upgrade pip
   pip install -r requirements.txt
   ```

4. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your Azure credentials:
   ```
   AZURE_AI_ENDPOINT=https://your-endpoint.cognitiveservices.azure.com/
   AZURE_AI_API_KEY=your-api-key-here
   ```

5. **Start the FastAPI backend**:
   ```bash
   uvicorn backend.app.main:app --reload --port 8000
   ```

   The backend will be available at `http://localhost:8000`

### Frontend Setup

1. **Navigate to frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install Node.js dependencies**:
   ```bash
   npm install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```

   The frontend will be available at `http://localhost:3000`

### Alternative: Streamlit Demo

For a simpler demo interface, you can also run the original Streamlit app:

```bash
# From project root with activated virtual environment
streamlit run app.py
```

## Usage Guide

### Creating Custom Analyzers

1. **Prepare your schema**: Create a JSON schema file defining your analysis fields
   - For regular analysis: Use standard field types (string, integer, enum, etc.)
   - For segmented analysis: Use array types with object properties structure

2. **Upload schema**: Use the Analyzer Creator interface to upload your schema file
   - The system automatically detects if segmentation is enabled
   - Preview your schema before creating the analyzer

3. **Create analyzer**: Click "Create Analyzer" to deploy your custom analyzer to Azure

### Running Video Analysis

1. **Select analyzer**: Choose from your created analyzers or use prebuilt ones
2. **Upload video**: Select a video file for analysis
3. **Start analysis**: Begin the analysis process and monitor progress
4. **View results**: 
   - Regular analysis: View single result set
   - Segmented analysis: Navigate through timeline and seek to specific segments

### Segmented Analysis Features

- **Timeline Navigation**: Click on timeline segments to jump to specific times
- **Video Seeking**: Automatically seek video to selected segment timestamps
- **Segment Details**: View detailed analysis results for each time segment
- **Visual Indicators**: Color-coded timeline for quick identification of content types

## Schema Examples

### Simple Segmented Schema
```json
{
  "description": "Simple segmented test analyzer",
  "baseAnalyzerId": "prebuilt-videoAnalyzer",
  "config": {
    "returnDetails": true,
    "segmentationMode": "auto"
  },
  "fieldSchema": {
    "fields": {
      "Summary": {
        "type": "string",
        "description": "Brief summary of the video segment"
      },
      "Sentiment": {
        "type": "string",
        "method": "classify",
        "enum": ["Positive", "Neutral", "Negative"]
      }
    }
  }
}
```

### Complex Compliance Schema
See `schemas_segmented.json` for a comprehensive compliance analysis example with multiple field types and validation rules.

## Development

### Project Structure
```
content_understanding/
├── frontend/           # Next.js frontend application
│   ├── components/     # React components
│   ├── pages/         # Next.js pages
│   ├── hooks/         # Custom React hooks
│   └── types/         # TypeScript type definitions
├── backend/           # FastAPI backend application
│   └── app/          # FastAPI application modules
├── python/           # Python utilities and clients
├── schemas/          # Example analysis schemas
├── scripts/          # Setup and utility scripts
└── uploads/          # File upload directory
```

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Troubleshooting

### Common Issues

1. **Azure API Key Issues**: Ensure your `.env` file has the correct endpoint and API key
2. **Schema Validation Errors**: Check that your schema follows Azure's required format
3. **Segmentation Errors**: Ensure array fields use `properties` structure for object items
4. **File Upload Issues**: Check file size limits and supported video formats

### Getting Help

- Check the Azure Content Understanding documentation
- Review schema examples in the `schemas/` directory
- Ensure all dependencies are properly installed
- Verify Azure service permissions and quotas

## License

This project is licensed under the MIT License. See LICENSE file for details.