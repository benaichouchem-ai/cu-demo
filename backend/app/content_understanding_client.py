"""Minimal Azure Content Understanding client wrapper used by the Streamlit demo.
This is a compact, focused implementation of the subset of features needed by
this sample app: listing analyzers, starting an analyze job, polling results,
and fetching extracted image files (keyframes / faces) from the operation.

Adapted for the demo from the Azure Samples repository examples.
"""

import logging
import time
from pathlib import Path
from typing import Any, Dict, Optional

import requests

try:
    from azure.identity import DefaultAzureCredential
except Exception:  # pragma: no cover - dependency may be missing in some envs
    DefaultAzureCredential = None


_LOGGER = logging.getLogger(__name__)


class AzureContentUnderstandingClient:
    def __init__(
        self,
        endpoint: str,
        api_version: str = "2025-05-01-preview",
        subscription_key: Optional[str] = None,
        use_azure_ad: bool = False,
        x_ms_useragent: str = "cu-streamlit-sample",
    ) -> None:
        if not endpoint:
            raise ValueError("endpoint is required")
        self._endpoint = endpoint.rstrip("/")
        self._api_version = api_version
        self._subscription_key = subscription_key
        self._use_azure_ad = use_azure_ad
        self._x_ms_useragent = x_ms_useragent
        self._headers: Dict[str, str] = {}
        self._refresh_auth_headers()

    # --------------------- helpers / URL builders ---------------------
    def _get_analyzer_list_url(self) -> str:
        return f"{self._endpoint}/contentunderstanding/analyzers?api-version={self._api_version}"

    def _get_analyzer_url(self, analyzer_id: str) -> str:
        return f"{self._endpoint}/contentunderstanding/analyzers/{analyzer_id}?api-version={self._api_version}"

    def _get_analyze_url(self, analyzer_id: str) -> str:
        return f"{self._endpoint}/contentunderstanding/analyzers/{analyzer_id}:analyze?api-version={self._api_version}"

    def _get_create_analyzer_url(self, analyzer_id: str) -> str:
        return f"{self._endpoint}/contentunderstanding/analyzers/{analyzer_id}?api-version={self._api_version}"

    def _refresh_auth_headers(self) -> None:
        """Populate self._headers using subscription key or Azure AD.

        If Azure AD credentials are chosen, this will attempt to acquire a token
        using DefaultAzureCredential.
        """
        if self._subscription_key and not self._use_azure_ad:
            self._headers = {"Ocp-Apim-Subscription-Key": self._subscription_key}
        else:
            if DefaultAzureCredential is None:
                raise RuntimeError(
                    "azure-identity is required for Azure AD auth. Install azure-identity"
                )
            cred = DefaultAzureCredential()
            token = cred.get_token("https://cognitiveservices.azure.com/.default").token
            self._headers = {"Authorization": f"Bearer {token}"}
        self._headers["x-ms-useragent"] = self._x_ms_useragent

    # --------------------- public API ---------------------
    def get_all_analyzers(self) -> Dict[str, Any]:
        """Return JSON response from the analyzers list endpoint."""
        resp = requests.get(self._get_analyzer_list_url(), headers=self._headers)
        resp.raise_for_status()
        return resp.json()

    def get_analyzer_detail_by_id(self, analyzer_id: str) -> Dict[str, Any]:
        resp = requests.get(self._get_analyzer_url(analyzer_id), headers=self._headers)
        resp.raise_for_status()
        return resp.json()

    def begin_create_analyzer(self, analyzer_id: str, analyzer_definition: Dict[str, Any]) -> requests.Response:
        """Create a new custom analyzer with the given definition.
        
        Args:
            analyzer_id: Unique identifier for the analyzer
            analyzer_definition: The analyzer schema/definition as a dictionary
            
        Returns:
            requests.Response: The response from the create analyzer API
        """
        headers = {"Content-Type": "application/json"}
        headers.update(self._headers)

        resp = requests.put(
            self._get_create_analyzer_url(analyzer_id), 
            headers=headers, 
            json=analyzer_definition
        )
        
        if not resp.ok:
            try:
                error_detail = resp.json()
                _LOGGER.error("Azure API Error %s for analyzer %s: %s", resp.status_code, analyzer_id, error_detail)
            except:
                error_detail = resp.text
                _LOGGER.error("Azure API Error %s for analyzer %s: %s", resp.status_code, analyzer_id, error_detail)
            
            # Create a detailed HTTPError with the response attached
            error = requests.exceptions.HTTPError(f"Azure API returned {resp.status_code}: {error_detail}")
            error.response = resp
            raise error
        
        _LOGGER.info("Analyzer %s created successfully", analyzer_id)
        return resp

    def begin_analyze(self, analyzer_id: str, file_location: str) -> requests.Response:
        """Begin analysis for a local file. Returns the initial response which
        contains an operation-location header used for polling and file retrieval.
        """
        path = Path(file_location)
        if not path.exists() or not path.is_file():
            raise ValueError(f"file not found: {file_location}")

        with open(file_location, "rb") as fh:
            body = fh.read()

        headers = {"Content-Type": "application/octet-stream"}
        headers.update(self._headers)

        resp = requests.post(self._get_analyze_url(analyzer_id), headers=headers, data=body)
        if not resp.ok:
            try:
                error_detail = resp.json()
                _LOGGER.error("Azure API Error %s for %s with analyzer %s: %s", resp.status_code, file_location, analyzer_id, error_detail)
            except:
                error_detail = resp.text
                _LOGGER.error("Azure API Error %s for %s with analyzer %s: %s", resp.status_code, file_location, analyzer_id, error_detail)
            
            # Create a detailed HTTPError with the response attached
            error = requests.exceptions.HTTPError(f"Azure API returned {resp.status_code}: {error_detail}")
            error.response = resp
            raise error
        
        _LOGGER.info("Analysis started for %s with analyzer %s", file_location, analyzer_id)
        return resp

    def delete_analyzer(self, analyzer_id: str) -> bool:
        """Delete a custom analyzer by ID.
        
        Args:
            analyzer_id: The ID of the analyzer to delete
            
        Returns:
            bool: True if successfully deleted, False if analyzer not found
            
        Raises:
            requests.HTTPError: If the delete request fails for reasons other than 404
        """
        try:
            resp = requests.delete(self._get_analyzer_url(analyzer_id), headers=self._headers)
            if resp.status_code == 204:  # No Content - successful deletion
                _LOGGER.info("Successfully deleted analyzer %s", analyzer_id)
                return True
            elif resp.status_code == 404:  # Not Found
                _LOGGER.warning("Analyzer %s not found", analyzer_id)
                return False
            else:
                resp.raise_for_status()
                return True
        except requests.HTTPError as e:
            _LOGGER.error("HTTP error deleting analyzer %s: %s", analyzer_id, e)
            raise
        except Exception as e:
            _LOGGER.error("Unexpected error deleting analyzer %s: %s", analyzer_id, e)
            raise

    def poll_result(self, response: requests.Response, timeout_seconds: int = 120, polling_interval_seconds: int = 2) -> Dict[str, Any]:
        """Poll operation-location until status is succeeded or failed. Returns JSON."""
        operation_location = response.headers.get("operation-location")
        if not operation_location:
            raise ValueError("operation-location header not found in initial response")

        start = time.time()
        while True:
            elapsed = time.time() - start
            if elapsed > timeout_seconds:
                raise TimeoutError(f"Operation timed out after {timeout_seconds} seconds")

            poll_resp = requests.get(operation_location, headers=self._headers)
            poll_resp.raise_for_status()
            data = poll_resp.json()
            status = str(data.get("status", "")).lower()
            if status == "succeeded":
                _LOGGER.info("Analysis finished after %.2f seconds", elapsed)
                return data
            if status == "failed":
                _LOGGER.error("Analysis failed: %s", data)
                raise RuntimeError("Analysis failed: %s" % data)

            _LOGGER.debug("Analysis status=%s - waiting %s seconds...", status, polling_interval_seconds)
            time.sleep(polling_interval_seconds)

    def get_image_from_analyze_operation(self, analyze_response: requests.Response, image_id: str) -> Optional[bytes]:
        """Retrieve an extracted image (keyframe or face thumbnail) referenced by image_id.

        image_id usually looks like "keyFrame.0" or "face.<id>"; the service
        exposes it under the operation base URL at /files/{image_id}?api-version=...
        """
        operation_location = analyze_response.headers.get("operation-location")
        if not operation_location:
            raise ValueError("operation-location header not found in initial response")

        base = operation_location.split("?api-version")[0]
        url = f"{base}/files/{image_id}?api-version={self._api_version}"
        resp = requests.get(url, headers=self._headers)
        resp.raise_for_status()
        return resp.content


# End of module
