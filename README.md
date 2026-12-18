# LockIN

LockIN is a calm, personalized study planner for turning missed questions into useful future review.

## Run the prototype

From this folder, run `python -m http.server 8000`, then open `http://localhost:8000` in a browser. The current prototype stores profile, study, and review data in that browser's local storage.

## Current build

- Profile setup, daily goal, focus timer, quadratic factoring lesson, and three-question check-in.
- Missed answers are saved to a profile-specific demo memory space. If reasoning is missing, LockIN asks before saving. Active gaps return in later checks and clear after two correct reviews.
- Teacher view aggregates active gaps across nine fictional test profiles and the active learner, suggests a group review, and hides names and rankings.
- Focus sessions can be paused by returning to Today and resumed with their remaining time; timer updates avoid repeated screen-reader announcements.
- The Geniffy personal-memory tools are being used to track this project's plan and coding history. They do not expose a student-memory API, so this prototype is not yet connected to Geniffy's student services.

The core loop was walked through in a desktop browser: setup, focus pause and resume, check-in, reasoning capture, targeted review, mastery, and teacher counts. A repeated mistake returns a mastered topic to active review. The current prototype covers Class 10 Mathematics only.

See [ROADMAP.md](ROADMAP.md) for the sequence status and next steps.
