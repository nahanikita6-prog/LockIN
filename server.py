"""Serve LockIN locally and connect learning gaps to Geniffy when configured."""

import argparse
import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, quote, urlencode, urlsplit
from urllib.request import Request, urlopen


GENIFFY_API = "https://api.geniffy.com/v1"
SOURCE_ID = "lockin-learning-gaps-v1"
STATE_MARKER = "\nLOCKIN_STATE_V1\n"


def geniffy_request(student, path, payload=None):
    headers = {
        "Authorization": f"Bearer {os.environ['GENIFFY_API_KEY']}",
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


def read_space(student):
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


def write_space(student, space):
    lines = ["LockIN learning gaps for this learner."]
    for status in ("active", "mastered"):
        for memory in space[status]:
            lines.append(
                f"{status.capitalize()}: {memory['topic']}. "
                f"Question: {memory['prompt']} Answer chosen: {memory['lastAnswer']}. "
                f"Reasoning: {memory['reasoning']} "
                f"Correct review streak: {memory['correctStreak']}."
            )
    text = "\n".join(lines) + STATE_MARKER + json.dumps(space, ensure_ascii=False)
    geniffy_request(student, "/memories", {
        "title": "LockIN learning gaps",
        "text": text,
        "external_id": SOURCE_ID,
        "labels": {"app": "lockin", "kind": "learning-gaps"},
    })


class LockINHandler(SimpleHTTPRequestHandler):
    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def student_id(self):
        student = parse_qs(urlsplit(self.path).query).get("student", [""])[0]
        return student if re.fullmatch(r"student-[0-9]+-[a-z0-9]+", student) else None

    def memory_request(self, write=False):
        student = self.student_id()
        if not student:
            return self.send_json(400, {"error": "A learner profile is required."})
        if not os.environ.get("GENIFFY_API_KEY"):
            return self.send_json(200, {"mode": "local"})
        try:
            if write:
                length = int(self.headers.get("Content-Length", "0"))
                if length < 1 or length > 100000:
                    return self.send_json(400, {"error": "Invalid learning data."})
                space = json.loads(self.rfile.read(length))
                write_space(student, space)
                return self.send_json(200, {"mode": "geniffy"})
            return self.send_json(200, {"mode": "geniffy", "space": read_space(student)})
        except (OSError, ValueError, KeyError, TypeError):
            return self.send_json(502, {"error": "Geniffy could not be reached or its data could not be read."})

    def do_GET(self):
        if urlsplit(self.path).path == "/api/learning-memory":
            return self.memory_request()
        return super().do_GET()

    def do_PUT(self):
        if urlsplit(self.path).path == "/api/learning-memory":
            return self.memory_request(write=True)
        return self.send_json(404, {"error": "Not found."})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), LockINHandler)
    print(f"LockIN is available at http://127.0.0.1:{args.port}", flush=True)
    server.serve_forever()
