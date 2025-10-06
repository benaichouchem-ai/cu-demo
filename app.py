"""Streamlit app to analyze local video files using Azure Content Understanding.

Features:
- select local video file
- list available analyzers and choose one (default: prebuilt-videoAnalyzer)
- analyze video and poll for results
- show result JSON and extracted keyframes / face thumbnails
- simple toggles for segmentation / number of thumbnails

Read .env for AZURE_AI_ENDPOINT and AZURE_AI_API_KEY (or use Azure AD auth).
"""

import json
import os
import re
import tempfile
from io import BytesIO
from pathlib import Path
from typing import List

import streamlit as st
from dotenv import load_dotenv
from PIL import Image

from python.content_understanding_client import AzureContentUnderstandingClient


# Load environment variables
load_dotenv()

DEFAULT_API_VERSION = os.getenv("AZURE_AI_API_VERSION", "2025-05-01-preview")

st.set_page_config(page_title="Azure Content Understanding - Video Analyzer", layout="wide")

st.title("Azure Content Understanding — Video Analyzer")

# Sidebar configuration
st.sidebar.header("Azure Configuration")
endpoint = st.sidebar.text_input("AZURE_AI_ENDPOINT", os.getenv("AZURE_AI_ENDPOINT", ""))
api_version = st.sidebar.text_input("AZURE_AI_API_VERSION", DEFAULT_API_VERSION)
use_aad = st.sidebar.checkbox("Use Azure AD (DefaultAzureCredential)", value=False)
subscription_key = st.sidebar.text_input("AZURE_AI_API_KEY", value=os.getenv("AZURE_AI_API_KEY", ""))
st.sidebar.markdown("---")
st.sidebar.markdown("Hints:\n- If you use subscription key leave Azure AD unchecked.\n- For Azure AD, ensure you have a valid DefaultAzureCredential environment.")

# Analyzer controls
st.sidebar.header("Analyzer")
refresh = st.sidebar.button("Refresh analyzer list")

# Analysis options
st.sidebar.header("Analysis options")
show_segmentation = st.sidebar.checkbox("Show segmentation / shots", value=True)
save_keyframes = st.sidebar.checkbox("Save keyframes to .cache folder", value=True)
max_thumbnails = st.sidebar.slider("Max thumbnails to show", 1, 20, 8)
poll_timeout = st.sidebar.number_input("Polling timeout (sec)", min_value=30, max_value=600, value=240)

# Instantiate client (deferred until we have endpoint)
client = None
if endpoint:
    try:
        client = AzureContentUnderstandingClient(
            endpoint=endpoint,
            api_version=api_version,
            subscription_key=subscription_key if subscription_key else None,
            use_azure_ad=use_aad,
        )
    except Exception as e:
        st.sidebar.error(f"Failed to create client: {e}")


def list_analyzers() -> List[dict]:
    if client is None:
        return []
    try:
        data = client.get_all_analyzers()
        analyzers = data.get("analyzers") or data.get("value") or []
        # normalize into list of dicts with id and displayName
        out = []
        for a in analyzers:
            analyzer_id = a.get("id") or a.get("analyzerId") or a.get("name")
            name = a.get("displayName") or a.get("name") or analyzer_id
            out.append({"id": analyzer_id, "name": name, "raw": a})
        return out
    except Exception as e:
        st.sidebar.error(f"Unable to fetch analyzers: {e}")
        return []


# Fetch analyzer list
analyzers = []
if client:
    analyzers = list_analyzers() if (refresh or True) else list_analyzers()

analyzer_options = [a["id"] for a in analyzers] if analyzers else ["prebuilt-videoAnalyzer"]
selected_analyzer = st.sidebar.selectbox("Choose analyzer ID", analyzer_options, index=0 if analyzer_options else 0)

st.markdown("### Select a local video to analyze")
uploaded_file = st.file_uploader("Upload video (mp4, mov, mkv, avi, webm)", type=["mp4", "mov", "mkv", "avi", "webm"])

result_holder = st.empty()

if uploaded_file and client:
    # Save uploaded file to a temporary path
    tmp_dir = Path("uploads")
    tmp_dir.mkdir(exist_ok=True)
    tmp_path = tmp_dir / uploaded_file.name
    with open(tmp_path, "wb") as f:
        f.write(uploaded_file.getbuffer())

    st.info(f"Saved file to {tmp_path}")

    if st.button("Analyze"):
        with st.spinner("Starting analysis..."):
            try:
                initial_resp = client.begin_analyze(selected_analyzer, str(tmp_path))
            except Exception as e:
                st.error(f"Failed to start analysis: {e}")
                raise

        # Poll for result
        with st.spinner("Polling for results..."):
            try:
                result_json = client.poll_result(initial_resp, timeout_seconds=int(poll_timeout))
            except Exception as e:
                st.error(f"Analysis failed or timed out: {e}")
                raise

        st.success("Analysis complete")

        # Display JSON
        st.subheader("Raw result JSON")
        st.json(result_json)

        # Offer download
        st.download_button("Download result JSON", data=json.dumps(result_json, indent=2), file_name="analysis_result.json", mime="application/json")

        # Extract and show keyframes
        contents = result_json.get("result", {}).get("contents", [])
        markdown_text = "\n".join([c.get("markdown", "") for c in contents if isinstance(c.get("markdown", ""), str)])
        keyframe_ids = list(set(re.findall(r"(keyFrame\\.\\d+)\\.jpg", markdown_text)))
        face_ids = set()
        for c in contents:
            faces = c.get("faces") or []
            if isinstance(faces, list):
                for face in faces:
                    fid = face.get("faceId")
                    if fid:
                        face_ids.add(f"face.{fid}")

        # Show segmentation / shots if present
        if show_segmentation:
            st.subheader("Segments / Shots")
            found = False
            for c in contents:
                shots = c.get("shots") or c.get("videoShots") or []
                if shots:
                    found = True
                    for i, s in enumerate(shots):
                        with st.expander(f"Shot {i}: {s.get('startTimeMs')} - {s.get('endTimeMs')}"):
                            st.write(s)
            if not found:
                st.write("No explicit 'shots' data found in analysis result. The prebuilt video analyzer may produce shots either under other nodes or in the markdown output.")

        # Thumbnails display
        thumbs_to_show = int(min(max_thumbnails, max(0, len(keyframe_ids) + len(face_ids))))
        st.subheader(f"Extracted thumbnails (keyframes: {len(keyframe_ids)} | faces: {len(face_ids)})")

        display_ids: List[str] = []
        # prefer keyframes first
        display_ids.extend(keyframe_ids)
        display_ids.extend(list(face_ids))
        display_ids = display_ids[:thumbs_to_show]

        if display_ids:
            cols = st.columns(3)
            for idx, img_id in enumerate(display_ids):
                col = cols[idx % 3]
                try:
                    img_bytes = client.get_image_from_analyze_operation(initial_resp, img_id)
                    if img_bytes:
                        image = Image.open(BytesIO(img_bytes))
                        col.image(image, caption=img_id, use_column_width=True)
                        if save_keyframes:
                            cache_dir = Path(".cache")
                            cache_dir.mkdir(exist_ok=True)
                            out_path = cache_dir / f"{img_id}.jpg"
                            with open(out_path, "wb") as fh:
                                fh.write(img_bytes)
                    else:
                        col.write(f"No image bytes for {img_id}")
                except Exception as e:
                    col.write(f"Failed to fetch {img_id}: {e}")
        else:
            st.write("No keyframes or face thumbnails extracted by the analyzer.")

else:
    if not client:
        st.warning("Enter Azure endpoint and credentials in the sidebar to create a client.")
    else:
        st.info("Upload a local video file to enable analysis.")

# Footer
st.markdown("---")
st.caption("This demo uses the Azure Content Understanding REST endpoints. Make sure your Azure service is configured and the endpoint + credentials are valid.")
