"""FastAPI backimport os
import sys
import tempfile
import logging
import json
from pathlib import Path
from typing import Optionalosing Azure Content Understanding functionality.

Endpoints:
- GET /api/analyzers
- GET /api/analyzers/{analyzer_id}
- POST /api/analyze  (multipart form: analyzer_id, file)
- POST /api/analyze/start (multipart form: analyzer_id, file) -> returns operation_location immediately
- GET /api/analyze/status (query: operation_location) -> returns current operation status JSON without polling loop
- GET /api/fetch_image (query: operation_location, image_id) - proxies image bytes
 - POST /api/analyzers/create (multipart form: analyzer_id, schema_file) -> create/update analyzer from uploaded JSON schema

This backend reuses the existing `python/content_understanding_client.py` implementation
present in the repo.
"""

import os
import sys
import tempfile
import logging
import json
import requests
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Body
from pydantic import BaseModel


from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from dotenv import load_dotenv, find_dotenv

LOG = logging.getLogger("backend.app.main")
logging.basicConfig(level=logging.INFO)

# Reduce debug logging from external libraries
logging.getLogger("urllib3").setLevel(logging.WARNING)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

# ensure repo root is on path so we can import python package
REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.append(str(REPO_ROOT))

# Use the local content_understanding_client with improved error handling
from .content_understanding_client import AzureContentUnderstandingClient
from .video_storage import video_storage
from .azure_oai import call_gpt5

# Load .env robustly (search upwards). Log which file is used.
env_path = find_dotenv(usecwd=True)
if env_path:
    load_dotenv(env_path)
    LOG.info("Loaded environment variables from %s", env_path)
else:
    # Fallback: attempt explicit repo root .env
    explicit_env = REPO_ROOT / ".env"
    if explicit_env.exists():
        load_dotenv(explicit_env)
        LOG.info("Loaded environment variables from %s", explicit_env)
    else:
        LOG.warning("No .env file found via find_dotenv or at repo root (%s)", explicit_env)

_client: Optional[AzureContentUnderstandingClient] = None


def get_client() -> AzureContentUnderstandingClient:
    """Create (lazily) and return the AzureContentUnderstandingClient.

    Reads environment variables at call time so a restart after editing .env is sufficient.
    Provides a detailed diagnostic if required vars are missing.
    """
    global _client
    if _client is None:
        endpoint = os.getenv("AZURE_AI_ENDPOINT")
        api_key = os.getenv("AZURE_AI_API_KEY")
        api_version = os.getenv("AZURE_AI_API_VERSION", "2025-05-01-preview")
        use_aad = os.getenv("USE_AAD", "false").lower() in ("1", "true", "yes")

        missing = []
        if not endpoint:
            missing.append("AZURE_AI_ENDPOINT")
        if use_aad and not (os.getenv("AZURE_CLIENT_ID") and os.getenv("AZURE_TENANT_ID") and os.getenv("AZURE_CLIENT_SECRET") or os.getenv("AZURE_CLIENT_ID") and os.getenv("AZURE_TENANT_ID")):
            LOG.info("Using AAD auth - ensure Azure CLI login or service principal env vars are set.")

        if missing:
            raise RuntimeError(
                "Missing required environment variables: " + ", ".join(missing) +
                f". Checked .env path='{env_path or ''}'. Ensure .env is at repo root ({REPO_ROOT}) or export vars."
            )
        LOG.info("Initializing AzureContentUnderstandingClient (AAD=%s, api_version=%s)", use_aad, api_version)
        _client = AzureContentUnderstandingClient(
            endpoint=endpoint,
            api_version=api_version,
            subscription_key=api_key if (api_key and not use_aad) else None,
            use_azure_ad=use_aad,
        )
    return _client


app = FastAPI(title="Content Understanding Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Pydantic models
class ComplianceRequest(BaseModel):
    script: str


@app.get("/api/analyzers")
async def list_analyzers():
    client = get_client()
    try:
        return JSONResponse(content=client.get_all_analyzers())
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/analyzers/{analyzer_id}")
async def analyzer_detail(analyzer_id: str):
    client = get_client()
    try:
        return JSONResponse(content=client.get_analyzer_detail_by_id(analyzer_id))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/analyzers/{analyzer_id}")
async def delete_analyzer(analyzer_id: str):
    """Delete a custom analyzer by ID."""
    client = get_client()
    try:
        success = client.delete_analyzer(analyzer_id)
        if success:
            return JSONResponse(content={"message": f"Analyzer '{analyzer_id}' deleted successfully"})
        else:
            raise HTTPException(status_code=404, detail=f"Analyzer '{analyzer_id}' not found")
    except AttributeError as e:
        # Handle case where delete_analyzer method doesn't exist
        LOG.error("Delete analyzer method not available: %s", e)
        raise HTTPException(status_code=501, detail="Analyzer deletion is not supported by the current Azure Content Understanding API")
    except requests.exceptions.HTTPError as e:
        if e.response.status_code == 404:
            raise HTTPException(status_code=404, detail=f"Analyzer '{analyzer_id}' not found")
        elif e.response.status_code == 405:
            # Method Not Allowed - API doesn't support DELETE
            LOG.warning("Azure Content Understanding API doesn't support DELETE for analyzers")
            raise HTTPException(status_code=501, detail="Analyzer deletion is not supported by the Azure Content Understanding API")
        else:
            LOG.error("HTTP error deleting analyzer %s: %s", analyzer_id, e)
            raise HTTPException(status_code=500, detail=f"Failed to delete analyzer: {str(e)}")
    except HTTPException:
        raise
    except Exception as e:
        LOG.error("Failed to delete analyzer %s: %s", analyzer_id, e)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/analyze")
async def analyze_file(analyzer_id: str = Form(...), file: UploadFile = File(...), timeout_seconds: int = Form(240), save_video: bool = Form(True)):
    client = get_client()
    
    # Read file data for both analysis and potential storage
    file_data = await file.read()
    
    # save to temp file for analysis
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp_path = Path(tmp.name)
        tmp.write(file_data)

    try:
        initial_resp = client.begin_analyze(analyzer_id, str(tmp_path))
    except Exception as e:
        # cleanup
        try:
            tmp_path.unlink()
        except Exception:
            pass
        raise HTTPException(status_code=500, detail=f"Failed to start analysis: {e}")

    # Generate unique analysis ID for video storage
    import uuid
    analysis_id = str(uuid.uuid4())

    # poll for result
    try:
        result_json = client.poll_result(initial_resp, timeout_seconds=timeout_seconds)
        
        # If analysis succeeded and save_video is True, store the video
        video_info = None
        if save_video and result_json.get("result"):
            try:
                video_info = video_storage.save_video(file_data, file.filename or "video", analysis_id)
                LOG.info(f"Video saved for analysis {analysis_id}: {video_info}")
            except Exception as video_error:
                LOG.warning(f"Failed to save video for analysis {analysis_id}: {video_error}")
                # Don't fail the analysis if video saving fails
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed or timed out: {e}")
    finally:
        try:
            tmp_path.unlink()
        except Exception:
            pass

    # return result and operation_location so frontend can fetch images
    operation_location = initial_resp.headers.get("operation-location")
    response = {
        "result": result_json.get("result", {}), 
        "operation_location": operation_location,
        "analysis_id": analysis_id,
        "video_stored": video_info is not None,
        "video_info": video_info
    }
    return JSONResponse(content=response)


@app.post("/api/analyze/start")
async def analyze_start(analyzer_id: str = Form(...), file: UploadFile = File(...), save_video: bool = Form(True)):
    """Start an analysis operation and return immediately with operation_location.

    This avoids long-held HTTP connections (which caused frontend proxy ECONNRESET) by letting the
    frontend poll the status separately via /api/analyze/status.
    """
    client = get_client()
    
    # Read file data for both analysis and potential storage
    file_data = await file.read()
    
    # Generate unique analysis ID for video storage
    import uuid
    analysis_id = str(uuid.uuid4())
    
    suffix = Path(file.filename).suffix
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp_path = Path(tmp.name)
        tmp.write(file_data)
    
    # Save video immediately if requested
    video_info = None
    if save_video:
        try:
            video_info = video_storage.save_video(file_data, file.filename or "video", analysis_id)
            LOG.info(f"Video saved for analysis {analysis_id}: {video_info}")
        except Exception as video_error:
            LOG.warning(f"Failed to save video for analysis {analysis_id}: {video_error}")
            # Don't fail the analysis if video saving fails
            
    try:
        initial_resp = client.begin_analyze(analyzer_id, str(tmp_path))
        operation_location = initial_resp.headers.get("operation-location")
        if not operation_location:
            raise HTTPException(status_code=500, detail="operation-location header missing in response")
        
        return {
            "operation_location": operation_location, 
            "status": "started",
            "analysis_id": analysis_id,
            "video_stored": video_info is not None,
            "video_info": video_info
        }
    except HTTPException:
        try:
            tmp_path.unlink()
        except Exception:
            pass
        raise
    except Exception as e:
        try:
            tmp_path.unlink()
        except Exception:
            pass
        
        # Check if this is an HTTPError from requests with response data
        if hasattr(e, 'response') and e.response is not None:
            # Debug: Log the raw response to understand Azure's error format
            LOG.error("Raw Azure response status: %s", e.response.status_code)
            LOG.error("Raw Azure response text: %s", e.response.text)
            
            # Extract Azure API error message for user
            error_msg = str(e)
            try:
                azure_error = e.response.json()
                LOG.error("Parsed Azure error JSON: %s", azure_error)
                
                # Try multiple possible Azure error formats
                error_msg = None
                
                # Format 1: {"error": {"code": "...", "message": "..."}}
                if 'error' in azure_error:
                    if isinstance(azure_error['error'], dict):
                        error_msg = azure_error['error'].get('message', azure_error['error'].get('code'))
                    else:
                        error_msg = str(azure_error['error'])
                
                # Format 2: {"message": "..."}
                elif 'message' in azure_error:
                    error_msg = azure_error['message']
                
                # Format 3: {"detail": "..."}
                elif 'detail' in azure_error:
                    error_msg = azure_error['detail']
                
                # Format 4: Check for nested error structures
                elif 'errors' in azure_error and isinstance(azure_error['errors'], list) and len(azure_error['errors']) > 0:
                    first_error = azure_error['errors'][0]
                    if isinstance(first_error, dict):
                        error_msg = first_error.get('message', first_error.get('detail', str(first_error)))
                    else:
                        error_msg = str(first_error)
                
                # Format 5: Direct string response or other formats
                else:
                    error_msg = str(azure_error)
                
                # If we still don't have a good error message, fall back to raw text
                if not error_msg or error_msg == azure_error or error_msg.strip() in ["Invalid request", "Invalid request."]:
                    # Try to extract more detail from the raw response text
                    raw_text = e.response.text
                    LOG.error("Generic error message received, trying raw text: %s", raw_text)
                    
                    # Check if raw text has more detail than the JSON
                    if raw_text and raw_text != error_msg and len(raw_text) > len(str(error_msg)):
                        error_msg = raw_text
                    else:
                        error_msg = f"Azure API Error {e.response.status_code}: {raw_text}"
                
                LOG.error("Extracted error message: %s", error_msg)
                
                # Clean up the error message for better user experience
                if error_msg and "Invalid content source:" in error_msg:
                    error_msg = f"Video format error: {error_msg.split('Invalid content source:')[1].strip()}"
                elif error_msg and "Invalid request" in error_msg and len(error_msg) > 20:
                    # If there's more detail after "Invalid request", use it
                    error_msg = error_msg
                elif not error_msg or error_msg.strip() in ["Invalid request", "Invalid request."]:
                    # If we only got a generic message, try to get more detail from raw response
                    error_msg = f"Azure API Error {e.response.status_code}: {e.response.text}"
                    
            except Exception as parse_err:
                # Fallback to raw response text if JSON parsing fails
                error_msg = e.response.text if e.response.text else f"Azure API Error {e.response.status_code}"
                LOG.warning("Failed to parse Azure error response: %s, using raw text: %s", parse_err, error_msg)
            
            LOG.error("Azure API error during analysis: %s", error_msg)
            raise HTTPException(status_code=400, detail=error_msg)
        else:
            # Generic error handling for non-HTTP errors
            LOG.error("General error during analysis: %s", e)
            raise HTTPException(status_code=500, detail=f"Failed to start analysis: {e}")
    finally:
        # temp file removed in exception paths above; if success we can also remove now
        try:
            tmp_path.unlink()
        except Exception:
            pass


@app.get("/api/analyze/status")
async def analyze_status(operation_location: str):
    """Return the current status payload for an existing operation.

    The frontend polls this endpoint until status == succeeded (or failed). No internal loop here.
    """
    client = get_client()
    import requests
    try:
        r = requests.get(operation_location, headers=client._headers, timeout=30)
        if not r.ok:
            return JSONResponse(status_code=r.status_code, content={"error": r.text[:500]})
        payload = r.json()
        return payload
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/fetch_image")
async def fetch_image(operation_location: str, image_id: str):
    """Proxy endpoint: fetch an image (keyframe / face) from the operation base URL.

    The client needs the initial response headers to build the file URL. We accept
    the full operation_location (as returned by POST /api/analyze) and the image_id
    such as "keyFrame.0" or "face.<id>".
    """
    client = get_client()
    # Build a tiny fake response object with headers for the helper, or simply call requests directly
    try:
        # operation_location may include querystring; get base
        base = operation_location.split("?api-version")[0].rstrip("/")
        api_version = os.getenv("AZURE_AI_API_VERSION", "2025-05-01-preview")
        url = f"{base}/files/{image_id}?api-version={api_version}"
        import requests

        resp = requests.get(url, headers=client._headers, timeout=30)
        if not resp.ok:
            detail = {
                "url": url,
                "status_code": resp.status_code,
                "response_snippet": resp.text[:300],
            }
            raise HTTPException(status_code=resp.status_code, detail=detail)
        content_type = resp.headers.get("Content-Type", "application/octet-stream")
        if not content_type.startswith("image/"):
            raise HTTPException(status_code=415, detail={"error": "Not an image payload", "content_type": content_type})
        return StreamingResponse(iter([resp.content]), media_type=content_type)
    except HTTPException:
        raise
    except Exception as e:
        LOG.exception("Failed to fetch image %s from operation %s", image_id, operation_location)
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/debug/list_files")
async def debug_list_files(operation_location: str):
    """Debug endpoint: try to list what files are available from Azure."""
    client = get_client()
    try:
        base = operation_location.split("?api-version")[0].rstrip("/")
        api_version = os.getenv("AZURE_AI_API_VERSION", "2025-05-01-preview")
        
        # Try to get the result again to see what files are referenced
        result_url = f"{base}?api-version={api_version}"
        import requests
        
        result_resp = requests.get(result_url, headers=client._headers, timeout=30)
        if result_resp.ok:
            result_data = result_resp.json()
            
            # Extract image references from markdown
            contents = result_data.get('contents', [])
            markdown_refs = []
            keyframe_times = []
            
            for content in contents:
                if 'markdown' in content:
                    import re
                    # Find all image references in markdown
                    img_refs = re.findall(r'!\[\]\(([^)]+)\)', content['markdown'])
                    markdown_refs.extend(img_refs)
                
                if 'KeyFrameTimesMs' in content:
                    keyframe_times = content['KeyFrameTimesMs']
            
            return {
                "operation_location": operation_location,
                "base_url": base,
                "markdown_image_refs": markdown_refs,
                "keyframe_times_ms": keyframe_times,
                "suggested_image_ids": [f"keyFrame.{t}.jpg" for t in keyframe_times],
                "result_data_keys": list(result_data.keys()) if isinstance(result_data, dict) else None
            }
        else:
            return {
                "error": "Could not fetch result data",
                "status_code": result_resp.status_code,
                "response": result_resp.text[:500]
            }
            
    except Exception as e:
        LOG.exception("Failed to debug list files for operation %s", operation_location)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/checkcompliance-gpt5")
async def check_compliance_gpt5(request: ComplianceRequest):
    """Check script compliance using GPT-5 (for speed comparison)"""
    import time
    start_time = time.time()
    
    try:
        LOG.info(f"Checking compliance with GPT-5 for script with length: {len(request.script)} characters")
        
        # Call the GPT-5 function
        result = call_gpt5(request.script)
        
        elapsed = time.time() - start_time
        
        if result is None:
            LOG.error(f"call_gpt5 returned None after {elapsed:.2f}s")
            # Return a fallback JSON response instead of raising an exception
            fallback_response = {
                "IssuesList": [],
                "QatarPlaces": [],
                "model": "gpt-5",
                "processingTime": elapsed
            }
            return JSONResponse(content=fallback_response)
        
        # Parse the JSON result and return it
        import json
        try:
            compliance_data = json.loads(result)
        except json.JSONDecodeError as json_error:
            LOG.error(f"Failed to parse JSON from call_gpt5: {json_error}, result was: {result}")
            # Return a fallback JSON response
            fallback_response = {
                "IssuesList": [],
                "QatarPlaces": [],
                "model": "gpt-5",
                "processingTime": elapsed
            }
            return JSONResponse(content=fallback_response)
        
        # Add metadata to the response
        compliance_data["model"] = "gpt-5"
        compliance_data["processingTime"] = elapsed
        
        LOG.info(f"GPT-5 compliance check completed in {elapsed:.2f}s. Found {len(compliance_data.get('IssuesList', []))} issues and {len(compliance_data.get('QatarPlaces', []))} Qatar places")
        
        return JSONResponse(content=compliance_data)
        
    except Exception as e:
        elapsed = time.time() - start_time
        LOG.error(f"Error during GPT-5 compliance check after {elapsed:.2f}s: {e}")
        # Return a JSON error response instead of raising HTTPException
        error_response = {
            "IssuesList": [],
            "QatarPlaces": [],
            "model": "gpt-5",
            "processingTime": elapsed,
            "error": f"GPT-5 compliance check failed: {str(e)}"
        }
        return JSONResponse(content=error_response, status_code=500)


@app.post("/api/analyzers/create")
async def create_analyzer(analyzer_id: str = Form(...), schema_file: UploadFile = File(...)):
    """Create or update a custom analyzer from an uploaded JSON schema file.

    Automatically converts fieldSchema.fields to fieldSchema.properties if needed
    for compatibility with Azure Content Understanding service.
    
    Returns the created analyzer detail so the UI can immediately refresh list.
    """
    client = get_client()
    import json
    import copy
    try:
        if analyzer_id.startswith("prebuilt-"):
            raise HTTPException(status_code=400, detail="Cannot overwrite a prebuilt analyzer. Choose a custom analyzer_id.")
        raw = await schema_file.read()
        try:
            template = json.loads(raw.decode("utf-8"))
        except Exception as je:
            raise HTTPException(status_code=400, detail=f"Invalid JSON: {je}")
        if not isinstance(template, dict):
            raise HTTPException(status_code=400, detail="Schema root must be a JSON object")
        
     
        import requests
        # Debug logging of template shape (size + top-level keys) to help diagnose 400s
        try:
            field_keys = []
            if "fieldSchema" in template and "fields" in template["fieldSchema"]:
                field_keys = list(template["fieldSchema"]["fields"].keys())
            LOG.info("Analyzer create (multipart) id=%s keys=%s field_keys=%s bytes=%d", analyzer_id, list(template.keys()), field_keys, len(raw))
        except Exception:
            pass
        try:
            client.begin_create_analyzer(analyzer_id, template)
        except requests.exceptions.HTTPError as he:  # type: ignore
            resp = he.response  # type: ignore
            resp_text = (resp.text[:2000] if getattr(resp, "text", None) else str(he))
            LOG.error("Analyzer creation HTTPError (%s): %s", getattr(resp, 'status_code', '?'), resp_text)
            detail_payload = {
                "status_code": getattr(resp, "status_code", None),
                "response_text": resp_text,
                "message": "Analyzer creation rejected by service",
                "analyzer_id": analyzer_id,
                "sent_template_keys": list(template.keys()),
                "sent_field_names": field_keys,
            }
            raise HTTPException(status_code=getattr(resp, "status_code", 400), detail=detail_payload)
        detail = client.get_analyzer_detail_by_id(analyzer_id)
        return {"status": "created", "analyzer_id": analyzer_id, "detail": detail}
    except HTTPException:
        raise
    except Exception as e:
        LOG.exception("Analyzer creation failed")
        raise HTTPException(status_code=500, detail=str(e))


class AnalyzerCreatePayload(BaseModel):
    analyzer_id: str
    template: dict


@app.post("/api/analyzers/create_json")
async def create_analyzer_json(payload: AnalyzerCreatePayload):
    """Alternative JSON body endpoint to create/update analyzer without multipart upload.

    Automatically converts fieldSchema.fields to fieldSchema.properties if needed
    for compatibility with Azure Content Understanding service.

    Body shape: { "analyzer_id": "foo", "template": { ...schema... } }
    """
    analyzer_id = payload.analyzer_id
    template = payload.template
    client = get_client()
    if analyzer_id.startswith("prebuilt-"):
        raise HTTPException(status_code=400, detail="Cannot overwrite a prebuilt analyzer.")
    if not isinstance(template, dict):
        raise HTTPException(status_code=400, detail="template must be an object")
    
    # Remove auto-conversion logic - Azure expects "fields" format directly
    
    import requests
    # Debug logging of template shape (size + top-level keys) to help diagnose 400s
    try:
        import json as _json
        serialized = _json.dumps(template)
        field_keys = []
        if "fieldSchema" in template and "fields" in template["fieldSchema"]:
            field_keys = list(template["fieldSchema"]["fields"].keys())
        LOG.info("Analyzer create (json) id=%s keys=%s field_keys=%s bytes=%d", analyzer_id, list(template.keys()), field_keys, len(serialized))
    except Exception:
        pass
    try:
        client.begin_create_analyzer(analyzer_id, template)
        detail = client.get_analyzer_detail_by_id(analyzer_id)
        return {"status": "created", "analyzer_id": analyzer_id, "detail": detail}
    except requests.exceptions.HTTPError as he:  # type: ignore
        resp = he.response  # type: ignore
        resp_text = (resp.text[:2000] if getattr(resp, "text", None) else str(he))
        raise HTTPException(status_code=getattr(resp, "status_code", 400), detail={
            "status_code": getattr(resp, "status_code", None),
            "response_text": resp_text,
            "message": "Analyzer creation rejected by service (json endpoint)",
        })
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


class AnalyzerProbePayload(BaseModel):
    analyzer_id: str
    base_template: dict
    max_variations: int | None = 10


@app.post("/api/analyzers/auto_probe_json")
async def auto_probe_analyzer_json(payload: AnalyzerProbePayload):
    """Automatically probe multiple schema variations to find one that works.
    
    Tries several transformations of the base template:
    1. As-is (current format)
    2. fields -> properties transformation
    3. Classification wrapper approach
    4. Tasks array structure
    5. Remove fieldSchema entirely
    6. Minimal base-only structure
    """
    analyzer_id = payload.analyzer_id
    base_template = payload.base_template
    max_variations = payload.max_variations or 10
    client = get_client()
    
    if analyzer_id.startswith("prebuilt-"):
        raise HTTPException(status_code=400, detail="Cannot overwrite a prebuilt analyzer.")
    
    import requests
    import copy
    
    results = []
    
    # Variation 1: As-is
    if len(results) < max_variations:
        try:
            client.begin_create_analyzer(analyzer_id + "-v1", base_template)
            results.append({"variation": "as_is", "status": "success", "template": base_template})
        except requests.exceptions.HTTPError as he:
            resp = he.response
            resp_text = (resp.text[:500] if getattr(resp, "text", None) else str(he))
            results.append({
                "variation": "as_is", 
                "status": "failed",
                "status_code": getattr(resp, "status_code", None),
                "error": resp_text
            })
        except Exception as e:
            results.append({"variation": "as_is", "status": "failed", "error": str(e)})
    
    # Variation 2: fields -> properties
    if len(results) < max_variations:
        try:
            v2_template = copy.deepcopy(base_template)
            if "fieldSchema" in v2_template and "fields" in v2_template["fieldSchema"]:
                v2_template["fieldSchema"]["properties"] = v2_template["fieldSchema"].pop("fields")
            client.begin_create_analyzer(analyzer_id + "-v2", v2_template)
            results.append({"variation": "fields_to_properties", "status": "success", "template": v2_template})
        except requests.exceptions.HTTPError as he:
            resp = he.response
            resp_text = (resp.text[:500] if getattr(resp, "text", None) else str(he))
            results.append({
                "variation": "fields_to_properties", 
                "status": "failed",
                "status_code": getattr(resp, "status_code", None),
                "error": resp_text
            })
        except Exception as e:
            results.append({"variation": "fields_to_properties", "status": "failed", "error": str(e)})
    
    # Variation 3: Remove fieldSchema entirely 
    if len(results) < max_variations:
        try:
            v3_template = copy.deepcopy(base_template)
            v3_template.pop("fieldSchema", None)
            client.begin_create_analyzer(analyzer_id + "-v3", v3_template)
            results.append({"variation": "no_fieldSchema", "status": "success", "template": v3_template})
        except requests.exceptions.HTTPError as he:
            resp = he.response
            resp_text = (resp.text[:500] if getattr(resp, "text", None) else str(he))
            results.append({
                "variation": "no_fieldSchema", 
                "status": "failed",
                "status_code": getattr(resp, "status_code", None),
                "error": resp_text
            })
        except Exception as e:
            results.append({"variation": "no_fieldSchema", "status": "failed", "error": str(e)})
    
    # Variation 4: Minimal base only
    if len(results) < max_variations:
        try:
            v4_template = {
                "description": base_template.get("description", "Test analyzer"),
                "baseAnalyzerId": base_template.get("baseAnalyzerId", "prebuilt-videoAnalyzer")
            }
            client.begin_create_analyzer(analyzer_id + "-v4", v4_template)
            results.append({"variation": "minimal_base_only", "status": "success", "template": v4_template})
        except requests.exceptions.HTTPError as he:
            resp = he.response
            resp_text = (resp.text[:500] if getattr(resp, "text", None) else str(he))
            results.append({
                "variation": "minimal_base_only", 
                "status": "failed",
                "status_code": getattr(resp, "status_code", None),
                "error": resp_text
            })
        except Exception as e:
            results.append({"variation": "minimal_base_only", "status": "failed", "error": str(e)})
    
    return {"analyzer_id": analyzer_id, "variations_tested": results}


@app.post("/api/analyzers/create_segmented")
async def create_segmented_analyzer(analyzer_id: str = Form("mcq-segmented")):
    """Create a segmented analyzer using the schemas_segmented.json file"""
    client = get_client()
    
    # Load the segmented schema
    schema_path = REPO_ROOT / "schemas_segmented.json"
    if not schema_path.exists():
        raise HTTPException(status_code=404, detail="Segmented schema file not found")
    
    try:
        with open(schema_path, 'r', encoding='utf-8') as f:
            template = json.load(f)
        
        # Create the analyzer
        client.begin_create_analyzer(analyzer_id, template)
        
        return {
            "analyzer_id": analyzer_id,
            "status": "created",
            "template": template,
            "message": f"Segmented analyzer '{analyzer_id}' created successfully"
        }
    except Exception as e:
        LOG.error("Failed to create segmented analyzer: %s", e)
        raise HTTPException(status_code=500, detail=f"Failed to create segmented analyzer: {e}")


# Video Storage Endpoints

@app.get("/api/videos/{analysis_id}")
async def get_video(analysis_id: str):
    """Serve a stored video file with streaming support"""
    try:
        video_path = video_storage.get_video_path(analysis_id)
        if not video_path or not video_path.exists():
            raise HTTPException(status_code=404, detail="Video not found")
        
        # Get file info for headers
        file_size = video_path.stat().st_size
        
        def iterfile(file_path: Path, chunk_size: int = 8192):
            with open(file_path, 'rb') as f:
                while True:
                    chunk = f.read(chunk_size)
                    if not chunk:
                        break
                    yield chunk
        
        # Determine MIME type based on file extension
        mime_types = {
            '.mp4': 'video/mp4',
            '.avi': 'video/x-msvideo', 
            '.mov': 'video/quicktime',
            '.wmv': 'video/x-ms-wmv',
            '.flv': 'video/x-flv',
            '.webm': 'video/webm',
            '.mkv': 'video/x-matroska'
        }
        mime_type = mime_types.get(video_path.suffix.lower(), 'video/mp4')
        
        return StreamingResponse(
            iterfile(video_path),
            media_type=mime_type,
            headers={
                "Content-Length": str(file_size),
                "Accept-Ranges": "bytes",
                "Content-Disposition": f"inline; filename=\"{video_path.name}\""
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        LOG.error(f"Failed to serve video {analysis_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to serve video")


@app.get("/api/videos/{analysis_id}/info")
async def get_video_info(analysis_id: str):
    """Get metadata for a stored video"""
    try:
        video_info = video_storage.get_video_info(analysis_id)
        if not video_info:
            raise HTTPException(status_code=404, detail="Video not found")
        return video_info
    except HTTPException:
        raise
    except Exception as e:
        LOG.error(f"Failed to get video info for {analysis_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to get video info")


@app.delete("/api/videos/{analysis_id}")
async def delete_video(analysis_id: str):
    """Delete a stored video"""
    try:
        success = video_storage.delete_video(analysis_id)
        if not success:
            raise HTTPException(status_code=404, detail="Video not found")
        return {"success": True, "message": f"Video for analysis {analysis_id} deleted"}
    except HTTPException:
        raise
    except Exception as e:
        LOG.error(f"Failed to delete video {analysis_id}: {e}")
        raise HTTPException(status_code=500, detail="Failed to delete video")


@app.get("/api/videos/storage/stats")
async def get_storage_stats():
    """Get storage usage statistics"""
    try:
        return video_storage.get_storage_stats()
    except Exception as e:
        LOG.error(f"Failed to get storage stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to get storage stats")


@app.post("/api/videos/storage/cleanup")
async def cleanup_old_videos(days_old: int = Form(30)):
    """Clean up videos older than specified days"""
    try:
        deleted_count = video_storage.cleanup_old_videos(days_old)
        return {"deleted_count": deleted_count, "message": f"Cleaned up {deleted_count} old videos"}
    except Exception as e:
        LOG.error(f"Failed to cleanup old videos: {e}")
        raise HTTPException(status_code=500, detail="Failed to cleanup old videos")


@app.get("/api/videos/storage/duplicates")
async def find_duplicate_videos():
    """Find duplicate videos based on file hash"""
    try:
        duplicates = video_storage.find_duplicates()
        return {"duplicates": duplicates, "count": len(duplicates)}
    except Exception as e:
        LOG.error(f"Failed to find duplicates: {e}")
        raise HTTPException(status_code=500, detail="Failed to find duplicates")


# Simple health
@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=int(os.getenv("PORT", 8000)), reload=True)
