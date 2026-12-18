"""End-to-end tests for separate student/teacher accounts, study memory loop, classrooms, and insights."""

import asyncio
import json
import os
import re
import tempfile
import unittest
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import urlsplit


async def asgi_request(app, method, url, body=None, cookies=None):
    parts = urlsplit(url)
    content = json.dumps(body).encode("utf-8") if body is not None else b""
    headers = [(b"content-type", b"application/json")]
    if cookies:
        cookie_header = "; ".join(f"{k}={v}" for k, v in cookies.items()).encode("latin-1")
        headers.append((b"cookie", cookie_header))

    messages = []
    delivered = False

    async def receive():
        nonlocal delivered
        if not delivered:
            delivered = True
            return {"type": "http.request", "body": content, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1",
        "method": method,
        "scheme": "http",
        "path": parts.path,
        "raw_path": parts.path.encode(),
        "query_string": parts.query.encode(),
        "headers": headers,
        "client": ("127.0.0.1", 12345),
        "server": ("127.0.0.1", 8000),
    }
    await app(scope, receive, send)
    start = next(m for m in messages if m["type"] == "http.response.start")
    raw_body = b"".join(m.get("body", b"") for m in messages if m["type"] == "http.response.body")
    out_cookies = dict(cookies or {})
    for name, value in start.get("headers", []):
        if name.lower() == b"set-cookie":
            parsed = SimpleCookie()
            parsed.load(value.decode("latin-1"))
            for k, morsel in parsed.items():
                if morsel.value == "" or morsel["max-age"] == "0":
                    out_cookies.pop(k, None)
                else:
                    out_cookies[k] = morsel.value
    return start["status"], raw_body, out_cookies


class ClientSession:
    def __init__(self, app):
        self.app = app
        self.cookies = {}

    def call(self, method, url, body=None, expected=200):
        status, raw, next_cookies = asyncio.run(asgi_request(self.app, method, url, body, self.cookies))
        self.cookies = next_cookies
        assert status == expected, f"{method} {url} returned {status} (expected {expected}): {raw.decode(errors='replace')}"
        return json.loads(raw) if raw else None


class LockINBackendWorkflowTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.old_url = os.environ.get("DATABASE_URL")
        os.environ["DATABASE_URL"] = "sqlite:///" + (Path(cls.temp.name) / "test.db").as_posix()
        import backend
        from progress_storage import initialize_storage

        cls.app = backend.app
        initialize_storage()

    @classmethod
    def tearDownClass(cls):
        from progress_storage import engine
        engine.dispose()
        if cls.old_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = cls.old_url
        cls.temp.cleanup()

    def test_no_demo_data_and_all_pages_served(self):
        pages = [
            "/", "/index.html", "/study.html", "/student.html", "/teacher.html",
            "/api.js", "/app.js", "/classroom.js", "/teacher.js", "/home.js",
            "/styles.css", "/home.css", "/classroom.css", "/favicon.svg",
        ]
        forbidden = re.compile(r"Ms\. Sen|Aarav|demo-class|demo-teacher|Shared demo workspace|fictional", re.I)
        for path in pages:
            status, body, _ = asyncio.run(asgi_request(self.app, "GET", path))
            self.assertEqual(status, 200, path)
            self.assertTrue(body, path)
            text = body.decode("utf-8", errors="replace")
            self.assertIsNone(forbidden.search(text), f"Found demo text in {path}")

        curr_status, curr_raw, _ = asyncio.run(asgi_request(self.app, "GET", "/api/curriculum"))
        self.assertEqual(curr_status, 200)
        curriculum = json.loads(curr_raw)
        self.assertIn("Class 10", curriculum["levels"])
        self.assertIn("Bengali", curriculum["languages"])

    def test_separate_student_and_teacher_auth_study_loop_and_classroom(self):
        # Dual session in one browser/client remains cleanly isolated by role cookies
        browser = ClientSession(self.app)
        teacher_other = ClientSession(self.app)
        student_other = ClientSession(self.app)

        # Unauthenticated requests rejected
        browser.call("GET", "/api/student/workspace", expected=401)
        browser.call("GET", "/api/teacher/profile", expected=401)

        # Register student
        ws = browser.call("POST", "/api/student/auth/register", {
            "name": "Student One",
            "email": "student1@example.com",
            "password": "password123",
            "level": "Class 10",
            "subjects": ["Mathematics", "Science"],
            "subject": "Mathematics",
            "language": "English",
            "goal": 30,
        }, expected=201)
        self.assertEqual(ws["profile"]["name"], "Student One")
        self.assertEqual(ws["lesson"]["subject"], "Mathematics")

        # Student cookie alone cannot access teacher API
        browser.call("GET", "/api/teacher/profile", expected=401)

        # Duplicate email rejected
        student_other.call("POST", "/api/student/auth/register", {
            "name": "Dup Student",
            "email": "student1@example.com",
            "password": "password123",
        }, expected=409)

        # Register teacher in the same dual-cookie client
        t_res = browser.call("POST", "/api/teacher/auth/register", {
            "name": "Instructor Alpha",
            "email": "teacher1@example.com",
            "password": "password123",
            "subjectFocus": "Mathematics",
            "preferredLanguage": "English",
        }, expected=201)
        self.assertEqual(t_res["teacher"]["name"], "Instructor Alpha")
        self.assertEqual(t_res["classrooms"], [])

        # Teacher-only client cannot access student workspace
        teacher_other.call("POST", "/api/teacher/auth/register", {
            "name": "Instructor Beta",
            "email": "teacher2@example.com",
            "password": "password123",
        }, expected=201)
        teacher_other.call("GET", "/api/student/workspace", expected=401)

        # Focus session persistence + completion
        browser.call("PUT", "/api/student/focus-draft", {
            "level": "Class 10", "subject": "Mathematics", "dateKey": "2026-12-18",
            "secondsLeft": 600, "durationSeconds": 900,
        })
        ws = browser.call("POST", "/api/student/focus-complete", {
            "dateKey": "2026-12-18", "elapsedSeconds": 900, "completed": True,
        })
        self.assertEqual(ws["profile"]["totalMinutes"], 15)
        self.assertIsNone(ws["profile"]["focusDraft"])

        # Study Quick Check & Memory Loop
        q = ws["lesson"]["questions"][0]
        wrong_idx = (q["answer"] + 1) % len(q["options"])

        # Wrong without reasoning rejected (never guesses)
        browser.call("POST", "/api/student/check-answer", {
            "questionId": q["id"], "level": "Class 10", "subject": "Mathematics",
            "topic": q["topic"], "prompt": q["prompt"], "options": q["options"],
            "correctIndex": q["answer"], "selectedIndex": wrong_idx,
            "explain": q["explain"], "reasoning": "",
        }, expected=422)

        # Wrong with reasoning saves active memory
        res = browser.call("POST", "/api/student/check-answer", {
            "questionId": q["id"], "level": "Class 10", "subject": "Mathematics",
            "topic": q["topic"], "prompt": q["prompt"], "options": q["options"],
            "correctIndex": q["answer"], "selectedIndex": wrong_idx,
            "explain": q["explain"], "reasoning": "Mixed up the signs.",
        })
        self.assertFalse(res["correct"])
        self.assertEqual(len(res["memories"]["active"]), 1)
        mem_id = res["memories"]["active"][0]["id"]

        # Correct memory reasoning note
        upd = browser.call("PUT", f"/api/student/memories/{mem_id}", {"reasoning": "Forgot negative product rule."})
        self.assertEqual(upd["memories"]["active"][0]["reasoning"], "Forgot negative product rule.")

        # 1st correct review -> still active, streak=1
        rev1 = browser.call("POST", "/api/student/check-answer", {
            "questionId": q["id"], "level": "Class 10", "subject": "Mathematics",
            "topic": q["topic"], "prompt": q["prompt"], "options": q["options"],
            "correctIndex": q["answer"], "selectedIndex": q["answer"],
            "explain": q["explain"], "reasoning": "",
        })
        self.assertTrue(rev1["correct"])
        self.assertFalse(rev1["mastery"]["mastered"])
        self.assertEqual(len(rev1["memories"]["active"]), 1)

        # 2nd correct review -> resolved to mastered!
        rev2 = browser.call("POST", "/api/student/check-answer", {
            "questionId": q["id"], "level": "Class 10", "subject": "Mathematics",
            "topic": q["topic"], "prompt": q["prompt"], "options": q["options"],
            "correctIndex": q["answer"], "selectedIndex": q["answer"],
            "explain": q["explain"], "reasoning": "",
        })
        self.assertTrue(rev2["mastery"]["mastered"])
        self.assertEqual(len(rev2["memories"]["active"]), 0)
        self.assertEqual(len(rev2["memories"]["mastered"]), 1)

        # Later mistake returns mastered concept to active review
        relapse = browser.call("POST", "/api/student/check-answer", {
            "questionId": q["id"], "level": "Class 10", "subject": "Mathematics",
            "topic": q["topic"], "prompt": q["prompt"], "options": q["options"],
            "correctIndex": q["answer"], "selectedIndex": wrong_idx,
            "explain": q["explain"], "reasoning": "Slipped on sign again.",
        })
        self.assertEqual(len(relapse["memories"]["active"]), 1)
        self.assertEqual(len(relapse["memories"]["mastered"]), 0)

        # Record completed check summary
        browser.call("POST", "/api/student/checks", {
            "date": "2026-12-18", "level": "Class 10", "subject": "Mathematics",
            "kind": "topic", "correct": 2, "total": 3,
        })

        # Custom lesson save
        ws = browser.call("PUT", "/api/student/custom-lesson", {
            "level": "Class 10",
            "subject": "Robotics",
            "title": "Sensors",
            "notes": ["Ultrasonic sensors measure distance."],
            "questions": [
                ["Q1", "Sound", "Light", "Heat", "Uses ultrasonic waves."],
                ["Q2", "Distance", "Mass", "Color", "Measures distance."],
                ["Q3", "Echo", "Paint", "Magnet", "Reads echo timing."],
            ],
        })
        self.assertIn("Class 10|Robotics", ws["profile"]["customLessons"])

        # Teacher creates classroom with join code
        classroom = browser.call("POST", "/api/teacher/classrooms", {
            "name": "Grade 10 Math Section A",
            "level": "Class 10",
            "subject": "Mathematics",
        }, expected=201)
        cid = classroom["id"]
        join_code = classroom["joinCode"]
        self.assertEqual(len(join_code), 6)

        # Non-enrolled student cannot access classroom
        browser.call("GET", f"/api/student/classrooms/{cid}", expected=403)
        browser.call("POST", "/api/student/classrooms/join", {"joinCode": "ZZZZZZ"}, expected=404)

        # Student joins using join code
        browser.call("POST", "/api/student/classrooms/join", {"joinCode": join_code.lower()}, expected=201)

        # Other teacher cannot view or publish to this classroom
        teacher_other.call("GET", f"/api/teacher/classrooms/{cid}", expected=403)

        # Teacher publishes lesson, assignment, and test (even with points=0 passed in payload!)
        browser.call("POST", f"/api/teacher/classrooms/{cid}/activities", {
            "kind": "lesson",
            "title": "Factoring Guide",
            "instructions": "Read before the check.",
            "notes": ["Check factor signs carefully."],
        }, expected=201)
        assignment = browser.call("POST", f"/api/teacher/classrooms/{cid}/activities", {
            "kind": "assignment",
            "title": "Show your factoring steps",
            "instructions": "Factor x^2 + 7x + 10 step by step.",
            "points": 5,
        }, expected=201)
        test_act = browser.call("POST", f"/api/teacher/classrooms/{cid}/activities", {
            "kind": "test",
            "title": "Factoring Checkpoint",
            "instructions": "",
            "points": 0,
            "questions": [
                {"prompt": "Factor x^2 + 5x + 6", "options": ["(x+2)(x+3)", "(x-2)(x-3)", "(x+1)(x+6)"], "correct": 0, "explain": "2+3=5 and 2*3=6."},
            ],
        }, expected=201)
        self.assertEqual(test_act["points"], 1)

        # Before submission, student view hides test correct answers
        s_view = browser.call("GET", f"/api/student/classrooms/{cid}")
        test_for_student = next(a for a in s_view["activities"] if a["id"] == test_act["id"])
        self.assertNotIn("correct", test_for_student["questions"][0])
        self.assertEqual(s_view["student"]["minutes"], 15)
        self.assertEqual(s_view["student"]["checks"], 1)

        # Student submits assignment and test
        browser.call(
            "POST",
            f"/api/student/classrooms/{cid}/activities/{assignment['id']}/submissions",
            {"response": "(x + 2)(x + 5)"},
            expected=201,
        )
        browser.call(
            "POST",
            f"/api/student/classrooms/{cid}/activities/{assignment['id']}/submissions",
            {"response": "Duplicate"},
            expected=409,
        )
        test_sub = browser.call(
            "POST",
            f"/api/student/classrooms/{cid}/activities/{test_act['id']}/submissions",
            {"answers": [0]},
            expected=201,
        )
        self.assertEqual(test_sub["score"], 1.0)

        # Teacher grades assignment
        student_id = ws["profile"]["id"]
        graded = browser.call(
            "PUT",
            f"/api/teacher/classrooms/{cid}/activities/{assignment['id']}/submissions/{student_id}",
            {"score": 5, "feedback": "Well explained!"},
        )
        self.assertEqual(graded["score"], 5.0)
        self.assertEqual(graded["feedback"], "Well explained!")

        # Teacher insights aggregate real anonymized gaps without student names
        insights = browser.call("GET", f"/api/teacher/classrooms/{cid}/insights")
        self.assertEqual(insights["classSize"], 1)
        self.assertEqual(insights["suggestedReview"]["count"], 1)
        self.assertEqual(insights["suggestedReview"]["topic"], q["topic"])
        self.assertNotIn("Student One", json.dumps(insights))

        # Forget memory & verify cleared in insights too
        browser.call("DELETE", f"/api/student/memories/{mem_id}")
        insights_after = browser.call("GET", f"/api/teacher/classrooms/{cid}/insights")
        self.assertIsNone(insights_after["suggestedReview"])

        # Student leaves classroom -> access denied afterwards
        browser.call("DELETE", f"/api/student/classrooms/{cid}/leave")
        browser.call("GET", f"/api/student/classrooms/{cid}", expected=403)


if __name__ == "__main__":
    unittest.main()
