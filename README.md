# LockIN

LockIN is a calm study planner that turns missed questions into future review.

## Run locally

From this folder, run `python server.py`, then open `http://127.0.0.1:8000`.
Use `python server.py --port 8001` to choose another port. No extra packages are required.

## Geniffy

Set `GENIFFY_API_KEY` in the server process environment to connect learning memory to Geniffy. Without it, LockIN runs in browser demo mode. The footer shows the current storage mode and offers a retry if sync fails. Keep the key outside the repository.

Each learner gets a separate Geniffy space. LockIN keeps a browser copy for the study flow and retries pending changes when that learner next connects. Learner profiles and their IDs are stored in the browser; this prototype has no account sign-in or cross-device profile discovery. See the [Geniffy spaces documentation](https://docs.geniffy.com/keys-and-spaces).

## Current build

- Class 10 Mathematics profile setup, daily goals, focus timer, quadratic factoring lesson, and three-question check-in.
- Missed answers and reasoning return in later checks and clear from active review after two correct reviews. A later mistake returns the topic to review.
- Add and switch learner profiles on this browser. Teacher View combines their active gaps with nine fictional test profiles and shows counts without names or rankings.
- Focus sessions can pause and resume. Switching learners saves time from an open session.
- Geniffy has also been used to record this project's plan and coding checkpoints.

The core study loop was walked through in a desktop browser. A live Geniffy sync requires an account API key; the local demo works without one.

See [ROADMAP.md](ROADMAP.md) for sequence status and next steps.
