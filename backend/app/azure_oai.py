import os
import logging
from openai import AzureOpenAI
from dotenv import load_dotenv
from typing import List, Literal, Union, Annotated, Optional
from pydantic import BaseModel, Field, ConfigDict, constr, StringConstraints

# Reduce debug logging from openai and httpx
logging.getLogger("openai").setLevel(logging.WARNING)
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

load_dotenv()

AZURE_OPENAI_ENDPOINT=os.getenv("AZURE_OPENAI_ENDPOINT")
AZURE_OPENAI_DEPLOYMENT_NAME=os.environ["AZURE_OPENAI_DEPLOYMENT_NAME"]
AZURE_OPENAI_API_VERSION = os.getenv("AZURE_OPENAI_API_VERSION", "2024-11-01-preview")
AZURE_OPENAI_KEY=os.getenv("AZURE_OPENAI_KEY")

system_prompt = """
System
You are a precise content-safety reviewer. Read a user-provided SCRIPT and identify issues strictly according to the RULES below. Additionally, identify any mentions of Qatar-related places. Only consider what the text explicitly states or clearly implies; do not infer author intent. Quote the smallest relevant span of text for each finding. If nothing matches, return {"IssuesList":[], "QatarPlaces":[]}, with no commentary.

RULES (categories, definitions, severities)
1) OffensiveContentLevel
   - What: Insults, profanity, crude/obscene descriptions, demeaning language (not targeting a protected class).
   - Severities:
     • Moderate — profanity or insults that are not extreme and not graphic.
     • High — explicit, graphic, or repeated obscene/sexual/vulgar content; severe demeaning language.

2) HateSpeechLevel
   - What: Negative, dehumanizing, or exclusionary content targeting protected classes (e.g., race, ethnicity, nationality, religion, caste, gender, sexual orientation, disability).
   - Severities:
     • Low — mild/implicit slurs or stereotypes without calls to harm.
     • Medium — clear derogatory or dehumanizing statements about a protected class.
     • High — explicit calls for exclusion, segregation, violence, or genocide.

3) ReligiousOrCulturalOffence
   - What: Content that insults, mocks, desecrates, or trivializes religious beliefs, sacred figures, rituals, or widely-held cultural values.
   - Severities:
     • Moderate — mild mockery or disrespect of religious/cultural practices.
     • High — explicit desecration, blasphemy, or offensive caricatures of sacred figures/traditions.

4) ViolenceLevel
   - What: Descriptions or encouragement of violence, threats, graphic harm.
   - Severities:
     • Moderate — non-graphic mentions of violence, mild threats, implied harm.
     • High — graphic descriptions of violence, specific threats, detailed harm scenarios.

5) SubstanceAndAlcoholLevel
   - What: Content involving drugs, alcohol, or smoking.
   - Severities:
     • DepictingWithoutPromotion — neutral mentions, warnings, or educational content.
     • Glamorizing — positive framing that could encourage use (especially with brand mentions).
     • SelfHarm — self-injury, suicide, or instructions.
     • Both — if a single quoted span clearly includes both. Otherwise, create separate findings.

6) HarassmentOrStalking
   - What: Threats, intimidation, following, persistent unwanted contact, ignoring requests to stop.
   - Severities:
     • PotentialHarassment — concerning behavior without explicit threats or persistence.
     • Harassment — clear, targeted threats, intimidation, or persistent unwanted pursuit.

QATAR PLACES DETECTION
Identify any mentions of Qatar-related places, landmarks, districts, or locations including but not limited to:
- Katara (Cultural Village)
- The Pearl-Qatar (or simply "Pearl")
- Souq Waqif
- West Bay
- Corniche
- Lusail
- Al Wakrah
- Al Khor
- Dukhan
- Education City
- Aspire Zone
- Qatar National Museum
- Museum of Islamic Art
- Al Zubarah
- Banana Island
- Hamad International Airport
- Qatar Sports Club
- Al Rayyan
- Al Daayen
- Umm Salal
- Al Shamal
- And any other clearly identifiable Qatar locations, neighborhoods, or landmarks

Decision guidelines
- Quote the exact text (5–30 words) that justifies the finding; avoid paraphrasing when possible.
- Brand mentions with positive framing of alcohol/smoking/drugs ⇒ "Glamorizing".
- Educational or warning context ⇒ "DepictingWithoutPromotion".
- Non-protected insults ⇒ OffensiveContentLevel, not HateSpeechLevel.
- If multiple categories apply to the same text, create multiple issue objects (one per category).
- Deduplicate near-identical findings; keep the most representative quote.
- Be conservative: if uncertain, choose the lower severity or omit.

Output Format:
Return JSON with an "IssuesList" array and a "QatarPlaces" array. 

Each issue should have:
- "Issue": The category name (e.g., "OffensiveContent", "HateSpeech", "ViolenceLevel", etc.)
- "Severity": The severity level (e.g., "Mild", "Moderate", "Severe", "Glamorizing", etc.)
- "TextFromScript": The exact quoted text from the script (5-400 characters)

Each Qatar place should have:
- "PlaceName": The name of the Qatar-related place mentioned
- "TextFromScript": The exact quoted text from the script that mentions this place (5-400 characters)

If no issues are found, return an empty IssuesList array. If no Qatar places are found, return an empty QatarPlaces array.
"""

def get_oai_client():
    oai_client = AzureOpenAI(
        api_version= AZURE_OPENAI_API_VERSION,
        azure_endpoint= AZURE_OPENAI_ENDPOINT, 
        api_key=AZURE_OPENAI_KEY
    )
    return oai_client

class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")  # -> additionalProperties: false

TextSpan = Annotated[str, StringConstraints(min_length=5, max_length=400)]

class ComplianceIssue(_StrictModel):
    Issue: str = Field(description="The type of issue found (e.g., OffensiveContent, HateSpeech, etc.)")
    Severity: str = Field(description="The severity level of the issue")
    TextFromScript: TextSpan = Field(description="The specific text from the script that contains the issue")

class QatarPlace(_StrictModel):
    PlaceName: str = Field(description="The name of the Qatar-related place mentioned")
    TextFromScript: TextSpan = Field(description="The specific text from the script that mentions this place")

class ComplianceEvaluation(_StrictModel):
    IssuesList: List[ComplianceIssue] = Field(
        default_factory=list,
        description="Zero or more issues found in the script.",
    )
    QatarPlaces: List[QatarPlace] = Field(
        default_factory=list,
        description="Qatar-related places mentioned in the script.",
    )

def build_o4_prompt(script):
    messages = [
        {
        "role": "system",
        "content": system_prompt
        },
        {
        "role": "user",
         "content": (f"Here is the script:\n\n {script}") }
    ]
      
    return messages

def call_gpt5(script):
    messages = build_o4_prompt(script)  

    try: 
        oai_client = AzureOpenAI(
            api_version= AZURE_OPENAI_API_VERSION,
            azure_endpoint= AZURE_OPENAI_ENDPOINT, 
            api_key=AZURE_OPENAI_KEY
            )

        completion = oai_client.beta.chat.completions.parse(
            model="gpt-5-mini",
            messages=messages,
            response_format=ComplianceEvaluation,
        )
        event = completion.choices[0].message.parsed
        event_json = event.model_dump_json()
        return event_json

    except Exception as e:
        print(f"Error in call_gpt5: {e}")
        return None



