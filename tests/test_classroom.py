"""Exercise the classroom workflow against a temporary database."""

import asyncio
import json
import os
import tempfile
import unittest
from pathlib import Path
from urllib.parse import urlsplit


async def request(app, method, url, body=None):
    parts = urlsplit(url)
    content = json.dumps(body).encode() if body is not None else b""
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
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1", "method": method, "scheme": "http", "path": parts.path,
        "raw_path": parts.path.encode(), "query_string": parts.query.encode(),
        "headers": [(b"content-type", b"application/json")],
        "client": ("test", 1234), "server": ("test", 80),
    }
    await app(scope, receive, send)
    status = next(message["status"] for message in messages if message["type"] == "http.response.start")
    content = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
    return status, content


class ClassroomWorkflow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.old_url = os.environ.get("DATABASE_URL")
        os.environ["DATABASE_URL"] = "sqlite:///" + (Path(cls.temp.name) / "test.db").as_posix()
        import backend
        from classroom import initialize_classrooms
        from progress_storage import initialize_storage

        cls.app = backend.app
        initialize_storage()
        initialize_classrooms()
        initialize_classrooms()

    @classmethod
    def tearDownClass(cls):
        from progress_storage import engine
        engine.dispose()
        if cls.old_url is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = cls.old_url
        cls.temp.cleanup()

    def call(self, method, url, body=None, expected=200):
        status, content = asyncio.run(request(self.app, method, url, body))
        self.assertEqual(status, expected, content)
        return json.loads(content)

    def test_teacher_and_student_workflow(self):
        base = "/api/classroom"
        teacher = self.call("POST", base + "/teachers", {"name": "Teacher A"}, 201)
        classroom = self.call("POST", base + "/classes", {"name": "Science 8", "teacher_id": teacher["id"]}, 201)
        self.assertEqual(classroom["teacherId"], teacher["id"])
        path = base + "/classes/" + classroom["id"]
        student = self.call("POST", path + "/students", {"name": "Student A"}, 201)
        assignment = self.call("POST", path + "/activities", {
            "kind": "assignment", "title": "Explain cells", "instructions": "Describe a cell.", "points": 5,
        }, 201)
        test = self.call("POST", path + "/activities", {
            "kind": "test", "title": "Cell quiz", "questions": [
                {"prompt": "What contains DNA?", "options": ["Nucleus", "Wall", "Water"], "correct": 0},
            ],
        }, 201)
        student_view = self.call("GET", path + "/student/" + student["id"])
        self.assertEqual(len(student_view["activities"]), 2)
        self.assertEqual(student_view["submissions"], [])
        submit = path + "/activities/" + assignment["id"] + "/submissions?student_id=" + student["id"]
        self.call("POST", submit, {"response": "A cell is a unit of life."}, 201)
        self.call("POST", submit, {"response": "Duplicate"}, 409)
        test_submit = path + "/activities/" + test["id"] + "/submissions?student_id=" + student["id"]
        result = self.call("POST", test_submit, {"answers": [0]}, 201)
        self.assertEqual(result["score"], 1)
        self.call("PUT", path + "/activities/" + assignment["id"] + "/submissions/" + student["id"],
                  {"score": 4, "feedback": "Good explanation."})
        self.call("PUT", path + "/students/" + student["id"] + "/study", {"minutes": 30, "checks": 2})
        teacher_view = self.call("GET", path + "/teacher")
        self.assertEqual(len(teacher_view["submissions"]), 2)
        self.assertEqual(teacher_view["students"][0]["minutes"], 30)
        refreshed = self.call("GET", path + "/student/" + student["id"])
        self.assertIn("Good explanation.", [sub["feedback"] for sub in refreshed["submissions"]])

    def test_workspace_pages(self):
        for page in ("/", "/study.html", "/student.html", "/teacher.html", "/classroom.js", "/classroom.css", "/home.css"):
            status, content = asyncio.run(request(self.app, "GET", page))
            self.assertEqual(status, 200)
            self.assertTrue(content)

    def test_homepage_profile_choices(self):
        status, content = asyncio.run(request(self.app, "GET", "/"))
        self.assertEqual(status, 200)
        self.assertIn(b'href="student.html?setup=1"', content)
        self.assertIn(b'href="teacher.html?setup=1"', content)


if __name__ == "__main__":
    unittest.main()
