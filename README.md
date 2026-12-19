# LockIN

**Live website:** [https://www.thelockin.in](https://www.thelockin.in)

LockIN is a calm study planner that turns missed questions into future review, paired with separate student and teacher classroom accounts.

## Run locally

From this folder, install the backend dependencies and start the server:

```text
python -m pip install -r requirements.txt
python server.py
```

Open `http://127.0.0.1:8000`. Use `python server.py --port 8003` to choose another port.

## Database & storage

FastAPI persists all student accounts, teacher accounts, sessions, daily study logs, focus drafts, check results, custom lessons, learning memories, classrooms, enrollments, published work, and grades through SQLAlchemy.

- **Local default:** SQLite (`lockin.db`).
- **PostgreSQL / Neon:** Set `DATABASE_URL` in the server environment before running `server.py`:

```powershell
$env:DATABASE_URL = Read-Host "Paste Neon connection string"
$env:GENIFFY_API_KEY = Read-Host "Paste Geniffy API key"
.\.venv\Scripts\python.exe server.py --port 8003
```

## Geniffy integration

Set `GENIFFY_API_KEY` in the server environment to sync each student's active and mastered learning memories to their isolated Geniffy space (`lockin-{student_id}`). Without `GENIFFY_API_KEY`, learning memories remain stored in the LockIN database (SQLite or PostgreSQL), and the footer reflects the active storage state with a retry option if Geniffy sync fails. Keep API keys outside the repository.

## Implemented features

- **Separate Student & Teacher accounts:** Independent email/password authentication (`PBKDF2-HMAC-SHA256`) and role-scoped HTTP-only session cookies so student and teacher profiles stay completely separate.
- **Student onboarding & profile setup:** Choose class level (`Class 5`–`Class 12`), study subjects (plus custom subjects), preferred language, and daily study goal (`15`, `20`, `30`, or `45` minutes).
- **Study & memory loop (`Plan → Study → Check → Remember → Return → Improve`):**
  - **Today:** Daily goal progress bar, subject switcher, focus session starter, quick check, gentle review cards for remembered gaps, and classroom lessons.
  - **Focus session:** Study timer with pause/resume, persistent draft saving, and concise refresher notes.
  - **Quick check:** Focused questions with reasoning capture; wrong answers without reasoning ask a gentle follow-up instead of guessing, and remembered gaps resolve after two consecutive correct reviews.
  - **Progress & Memory transparency:** View active and improving topics, and review, correct, or forget any stored learning memory.
- **Private classrooms & Teacher View:**
  - **Teachers:** Create classrooms with unique 6-character join codes, publish study lessons, written assignments, and auto-graded multiple-choice tests, review student rosters and submissions, and grade assignments with feedback.
  - **Teacher insights:** Aggregates anonymized recurring misconceptions across enrolled students in the classroom without exposing individual names or rankings, and recommends the top group review topic.
  - **Students:** Join classrooms by code, view published lessons, complete assignments and tests, review explanations, and optionally save missed test questions to their personal study review list.

See [ROADMAP.md](ROADMAP.md) for sequence status and roadmap details.

## Tests

Run the automated test suite from the repository root:

```text
python -m unittest discover -s tests -v
```
