# LockIN

LockIN is a calm study planner that turns missed questions into future review.

## Run locally

From this folder, install the backend dependencies and start the website.

```text
python -m pip install -r requirements.txt
python server.py
```

Open `http://127.0.0.1:8000`. Use `python server.py --port 8001` to choose another port.

## Study progress database

FastAPI saves learner profiles, study time, focus drafts, test results, custom lessons and learning gaps through SQLAlchemy. The default database is the local `lockin.db` file. Set `DATABASE_URL` in the server environment to use a PostgreSQL database such as Neon.

The browser keeps a copy and retries pending changes. If two copies change, the website asks which version to keep. Existing browser profiles are copied to the database when opened.

Records currently use the browser's learner ID. Email verification and account lookup are not connected, so another device cannot yet find a profile by email.

## Geniffy

Set `GENIFFY_API_KEY` in the server process environment to connect learning memory to Geniffy. Without it, LockIN runs in browser demo mode. The footer shows the current storage mode and offers a retry if sync fails. Keep the key outside the repository.

Each learner gets a separate Geniffy space. LockIN keeps a browser copy for the study flow and retries pending changes when that learner next connects. Learner profiles and their IDs are stored in the browser; this prototype has no account sign-in or cross-device profile discovery. See the [Geniffy spaces documentation](https://docs.geniffy.com/keys-and-spaces).

## Current build

- Select or change Classes 5–12 and subjects in profile setup. The catalog includes common school subjects, languages and senior secondary electives.
- Each listed combination has a starter topic, study notes and a three-question check. Choose Other subject to create a lesson and questions for a subject outside the catalog.
- Tests suggests a topic check, focused review of missed questions, and a recall retake after a completed check.
- Missed answers and reasoning return in later checks and clear from active review after two correct reviews. A later mistake returns the topic to review.
- Add and switch learner profiles on this browser. Teacher View combines their active gaps with nine fictional test profiles and shows counts without names or rankings.
- The homepage offers **Create Student Profile** and **Create Teacher Profile**, with links to return to each workspace. Students use the study and classroom pages. Teachers create classrooms, publish work, and review or grade submissions.
- The classroom uses shared database records for fictional examples. Students can explicitly share only their current browser’s study minutes and check count with the selected demo profile. Use fictional names and sample work only. Real account access and private classrooms are still unfinished.
- Focus sessions can pause and resume. Switching learners saves time from an open session.
- Geniffy has also been used to record this project's plan and coding checkpoints.

Subject offerings and syllabuses vary by school and board. The catalog provides starter topics and can be extended in `curriculum.js` and `subjects.js`. A live Geniffy sync requires an account API key. The local demo works without one.

See [ROADMAP.md](ROADMAP.md) for sequence status and next steps.

## Classroom workflow

Open `http://127.0.0.1:8000/` and choose a profile type. Teachers can create a classroom after creating a demo profile. Students select a classroom and create a demo profile. Publish work in the teacher workspace, submit it in the student workspace, and refresh the teacher workspace to review the result. Separate navigation does not provide private account access.

Run the classroom workflow tests with `python -m unittest discover -s tests -v` from the project environment. The tests use a temporary SQLite database.
