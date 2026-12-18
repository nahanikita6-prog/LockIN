"""Geniffy learning memory integration for LockIN."""

import json
import os
from urllib.parse import quote, urlencode
from urllib.request import Request, urlopen

GENIFFY_API = "https://api.geniffy.com/v1"
SOURCE_ID = "lockin-learning-gaps-v1"
STATE_MARKER = "\nLOCKIN_STATE_V1\n"


def is_geniffy_enabled() -> bool:
    return bool(os.environ.get("GENIFFY_API_KEY", "").strip())


def geniffy_request(student: str, path: str, payload=None):
    api_key = os.environ.get("GENIFFY_API_KEY", "").strip()
    headers = {
        "Authorization": f"Bearer {api_key}",
        "X-Geniffy-Space": f"lockin-{student}",
        "Accept": "application/json",
    }
    data = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = Request(f"{GENIFFY_API}{path}", data=data, headers=headers)
    with urlopen(request, timeout=15) as response:
        return json.load(response)


def read_space(student: str):
    query = urlencode({"external_id": SOURCE_ID})
    sources = geniffy_request(student, f"/sources?{query}")["sources"]
    if not sources:
        return None
    source_id = quote(str(sources[0]["id"]), safe="")
    result = geniffy_request(student, f"/sources/{source_id}/text?limit=100000")
    _, separator, saved = result["text"].rpartition(STATE_MARKER)
    if not separator:
        raise ValueError("The saved LockIN state could not be read.")
    return json.loads(saved)


def write_space(student: str, space: dict):
    lines = ["LockIN learning gaps for this learner."]
    for status in ("active", "mastered"):
        for memory in space.get(status, []):
            lines.append(
                f"{status.capitalize()}: {memory['topic']}. "
                f"Question: {memory['prompt']} Answer chosen: {memory['lastAnswer']}. "
                f"Reasoning: {memory['reasoning']} "
                f"Correct review streak: {memory['correctStreak']}."
            )
    text = "\n".join(lines) + STATE_MARKER + json.dumps(space, ensure_ascii=False)
    geniffy_request(
        student,
        "/memories",
        {
            "title": "LockIN learning gaps",
            "text": text,
            "external_id": SOURCE_ID,
            "labels": {"app": "lockin", "kind": "learning-gaps"},
        },
    )
