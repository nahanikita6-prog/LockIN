# LockIN — Product Roadmap & Visual Blueprint

> **Tagline:** *Lock in. Learn from what you missed.*

## Implementation Progress

| Sequence | Status | Notes |
| --- | --- | --- |
| Phase 1 — Lock the First Learning Scope | Complete | Class 10 Mathematics; quadratic equations, with sign errors in factoring as the first learning gap. |
| Phase 2 — Build the Student Study Flow | Complete | Profile, daily plan, focus timer, quick check, and progress screen. Pushed in commit `4198f78`. |
| Phase 3 — Add the Memory Loop | Implemented; live verification needs an API key | Separate learner spaces sync to Geniffy when configured. Browser demo mode remains available; gaps return in later checks and clear after two correct reviews. |
| Phase 4 — Add the Teacher View | Complete in prototype | Aggregate active gaps across nine fictional test profiles and browser learner profiles; suggest a group review without names or rankings. |
| Phase 5 — End-to-End Polish & Validation | Complete in prototype | Browser walkthrough verified setup, focus pause and resume, check-in, reasoning capture, targeted review, repeated mastery, and teacher counts. Polished scope labels, navigation, and returning gaps. |
| Class and subject expansion | Implemented | Classes 5–12 have a catalog of starter topics, editable profile settings, custom subjects and lessons, and suggested practice tests. School syllabuses vary by board. |
| Study progress backend | Implemented locally | FastAPI and SQLAlchemy persist profiles and progress in SQLite or configured PostgreSQL. Browser sync supports retries and version conflicts. Email account lookup remains unconnected. |
| Classroom workspaces | Implemented in prototype | Separate teacher and student pages support fictional profiles, classrooms, published assignments and tests, submissions, grading, and shared study summaries. Real account access remains open. |
| Role selection homepage | Implemented in prototype | The homepage offers separate student and teacher profile setup and workspace navigation. Private account access remains open. |

**Geniffy note:** Geniffy tracks this project's plan and coding history. The website can sync learning gaps to separate Geniffy spaces through its local server when `GENIFFY_API_KEY` is configured. Live service verification remains open until a key is available.

## 1. Product Vision & Core Philosophy

**LockIN** is a relaxed, personalized study planner designed to turn everyday study mistakes into lasting understanding. Instead of overwhelming students with rigid schedules, leaderboards, or guilt-inducing streaks, LockIN creates a calm space where students set a manageable daily goal, study in short focused blocks, and take quick checks on what they learned.

What makes LockIN different is its **memory-driven learning loop**. When a student misses a question, LockIN remembers *what* they missed and *why*—and uses that memory to gently guide future study sessions until the concept clicks.

### Buildathon MVP Scope

To deliver a polished, end-to-end working product, the first version focuses tightly on:

* **One** student group

* **One** class or exam level

* **One** subject topic

> **Buildathon Priority:** Make one complete learning loop work seamlessly for one topic: **Plan → Study → Check → Remember → Return → Improve.**

## 2. Who It Helps

| Audience | Core Need | How LockIN Helps |
| ----- | ----- | ----- |
| **Students (Daily Planning)** | Want a manageable, low-stress plan for the day | Breaks studying into bite-sized focus sessions with flexible daily time goals and clear progress. |
| **Students (Fixing Gaps)** | Struggle to recognize and fix repeated mistakes | Tracks specific misconceptions without judgment and brings them back at the right time with targeted hints. |
| **Teachers** | Need to follow student progress and set classroom work. | Create classrooms, publish assignments and tests, review submissions and grades, and use study insights to plan lessons. |

*Note: For the Buildathon version, fictional/test student profiles are used to demonstrate individual memory spaces and the class-wide Teacher View.*

## 3. The Core Study & Memory Loop

LockIN connects daily study habits with an isolated **Geniffy memory space** for each student. Here is how a single concept moves from a mistake to mastery:

```
[1. Profile Setup] ──▶ [2. Today's Plan] ──▶ [3. Focus Session] ──▶ [4. Quick Check]
                                                                           │
                                            ┌──────────────────────────────┴──────────────────────────────┐
                                            ▼                                                             ▼
                                   (Answer is Wrong)                                             (Repeatedly Correct)
                                            │                                                             │
                              [5. Capture Learning Gap]                                        [7. Recognize Mastery]
                          Log topic, answer, date & reason.                                 Update/clear active misconception
                          (Ask if unclear—never guess!)                                     so it no longer drives review.
                                            │                                                             │
                                            ▼                                                             │
                              [6. Return to It Later]                                                     │
                          Recall Geniffy memory in a future                                               │
                          session with a targeted hint/question.                                          │
                                            │                                                             │
                                            └───────────────────▶ [8. Teacher View] ◀─────────────────────┘
                                                             Surface class-wide misconceptions
                                                             & suggest next group review topic.

```

### Step-by-Step Breakdown

1. **Set up a profile:** Choose class or exam level, subjects, preferred language, and a daily study goal.

2. **See today’s plan:** View planned study sessions, time completed, and what remains for the day.

3. **Start a focus session:** Study one topic for a chosen amount of time using short learning notes and a calm timer.

4. **Take a short check:** Answer a few quick questions about the topic and explain reasoning in their own words.

5. **Capture the learning gap:** If an answer is wrong, LockIN records the topic, answer, date, and the student’s reasoning. If the reason is unclear, LockIN asks a gentle follow-up question instead of guessing.

6. **Return to it later:** In a later session, LockIN recalls the relevant Geniffy memory and offers a targeted hint or tailored review question.

7. **Recognize mastery:** After repeated correct answers on that concept, LockIN updates and resolves the active misconception memory so it no longer triggers future review.

8. **Support the teacher:** The Teacher View summarizes common misconceptions across the class and suggests a topic to revisit together.

## 4. Visual Direction & Design System

LockIN is designed to feel **fun, calm, and encouraging**—like a friendly study notebook rather than a strict exam portal.

### Aesthetic Principles

* **Soft & Rounded:** Generous border radii (`16px–24px`) on cards and pill-shaped buttons (`999px`) with subtle, soft elevation.

* **Warm & Friendly:** Light, airy layouts with plenty of breathing room, simple everyday language, and gentle illustrations.

* **Zero Peer Pressure:** Classmates’ scores, rankings, and leaderboards are strictly kept out of the student experience. Progress is 100% personal.

### Color Palette

| Swatch | Color Name | Hex Code | Primary Usage |
| ----- | ----- | ----- | ----- |
| 🟨 | **Warm Cream** | `#FFF9F0` | Main page background |
| 🟪 | **Soft Lavender** | `#B9A7F5` | Main action buttons and active focus areas |
| 🟩 | **Soft Mint** | `#BFE8D1` | Completed sessions and positive progress |
| 🟨 | **Butter Yellow** | `#FFE39A` | Highlights, helpful tips, and small wins |
| 🟧 | **Soft Peach** | `#FFC5AC` | Gentle review reminders and revisit prompts |
| ⬜ | **Card White** | `#FFFFFF` | Question cards, notes, and content panels |
| 🟫 | **Deep Plum** | `#3D3449` | Main body text, headings, and text on pastel buttons |

### Button & Action Styling

All primary buttons use **Deep Plum (`#3D3449`)** text for high contrast and readability against soft pastel fills:

* **`[ Start a focus session ]`** — Soft Lavender (`#B9A7F5`) background

* **`[ Take a quick check ]`** — Soft Mint (`#BFE8D1`) background

* **`[ Review this topic ]`** — Soft Peach (`#FFC5AC`) background

### Voice & Microcopy Guidelines

* **Treat mistakes as useful data:** *"Good catch—now we know what to practise."*

* **Keep goals flexible:** *"You've studied 15 minutes today. Ready for a quick 10-minute session?"*

* **Celebrate small wins:** *"Nice work! You cleared a tricky concept from last week."*

## 5. Screen-by-Screen Blueprint (Version 1)

Below is the visual and functional layout of the six core screens in the first version.

### A. Profile Setup

* **Purpose:** Quick, welcoming onboarding to personalize the study loop.

* **Key Elements:**

  * Class or exam level selector (rounded chips)

  * Subjects being studied

  * Preferred language selector

  * Daily study goal slider/picker (e.g., 20 min, 30 min, 45 min)

### B. Today (Student Home)

* **Purpose:** A calm dashboard showing today’s manageable plan.

* **Key Elements:**

  * Personal greeting and gentle daily progress bar (Soft Mint fill) showing **time studied vs. time remaining**.

  * Card list of today's planned topics (with Soft Peach badges for topics that have a remembered review item).

  * Prominent Soft Lavender **`[ Start a focus session ]`** button.

```
+-------------------------------------------------------+
|  Good afternoon, Aarav! ✨                            |
|  Daily Goal: 15 / 30 mins completed   [█████░░░░░]    |
+-------------------------------------------------------+
|  TODAY'S PLAN                                         |
|  +-------------------------------------------------+  |
|  | 🟣 Focus: Quadratic Equations (15 min)          |  |
|  |    [ Start a focus session ]                    |  |
|  +-------------------------------------------------+  |
|  | 🟠 Gentle Review: Sign errors in factoring      |  |
|  |    "Remembered from yesterday"                  |  |
|  |    [ Review this topic ]                        |  |
|  +-------------------------------------------------+  |
+-------------------------------------------------------+

```

### C. Focus Session

* **Purpose:** Distraction-free study space for a single topic.

* **Key Elements:**

  * Current subject and topic header

  * Calm, visual study timer (Soft Lavender accent)

  * Clean Card White panel with short learning material or study notes

  * Simple **Pause** and **Finish Session** controls (finishing leads smoothly into the Quick Check)

### D. Quick Check

* **Purpose:** Short, low-stakes check to surface understanding and capture learning gaps.

* **Key Elements:**

  * 2–4 focused questions in clean Card White panels

  * Optional/prompted text box: *"Explain your answer in your own words"*

  * Immediate, supportive feedback (Butter Yellow tip or Soft Mint confirmation)

  * If an answer is wrong and reasoning is unclear, a gentle follow-up prompt asks why they chose it before saving to Geniffy.

### E. Progress & Remembered Topics

* **Purpose:** Full transparency into what the student is mastering and what LockIN remembers.

* **Key Elements:**

  * **Topics Improving** (Soft Mint cards celebrating mastery)

  * **Topics to Review** (Soft Peach cards showing active misconceptions)

  * **Memory Transparency Panel:** Shows what LockIN currently remembers about the student’s learning, with clear controls to **Correct** or **Forget** any memory.

### F. Teacher View

* **Purpose:** High-level class insights without exposing individual student embarrassment.

* **Key Elements:**

  * **Most Common Misconceptions:** Ranked list of recurring learning gaps across the class

  * **Impact Count:** Number of students affected by each misconception

  * **Suggested Group Review:** Highlighted Butter Yellow card recommending the best topic to revisit in the next class

```
+-------------------------------------------------------+
|  Teacher View — Class Overview                        |
+-------------------------------------------------------+
|  💡 SUGGESTED NEXT GROUP REVIEW (Butter Yellow Card)  |
|  "Sign errors when factoring negative constants"      |
|  6 of 10 test students recently missed this.          |
+-------------------------------------------------------+
|  COMMON MISCONCEPTIONS                                |
|  • Sign errors in factoring .......... 6 students     |
|  • Applying the quadratic formula .... 3 students     |
|  • Identifying roots from graphs ..... 2 students     |
+-------------------------------------------------------+

```

### G. Student Classroom

Students choose a classroom and create a demo student profile. The classroom lists published assignments and tests, due dates, submission status, scores, and feedback. Students write assignment responses and answer test questions online. Tests receive an automatic score. Students can explicitly share study time and completed check counts from the Study page.

### H. Teacher Workspace

Teachers create a demo profile and classrooms, publish written assignments or multiple-choice tests, review student progress, and grade written work with feedback. The existing local Study insights view remains available for reviewing common learning gaps.

The current classroom is a shared demonstration. Use fictional profiles and sample work only. Real student accounts and private classroom access remain future work.

## 6. Build Roadmap

### Phase 1 — Lock the First Learning Scope

* Define the initial class/exam level, subject, and single topic.

* Prepare a concise set of study notes, quick-check questions, and expected common misconceptions for that topic.

### Phase 2 — Build the Student Study Flow

* Implement **Profile Setup**, **Today**, **Focus Session** (with timer & time tracking), and **Quick Check**.

* Apply the Warm Cream / pastel card visual system and supportive microcopy.

### Phase 3 — Add the Memory Loop (Geniffy)

* Give each student profile an isolated Geniffy memory space.

* Save wrong attempts and student reasoning (prompting for clarification if unclear).

* Recall relevant memories in a later session to surface targeted hints and review questions.

* Update and resolve a misconception memory once the student demonstrates repeated mastery.

### Phase 4 — Add the Teacher View

* Aggregate recurring misconceptions across the test class.

* Display affected student counts and highlight a recommended topic for group review.

### Phase 5 — End-to-End Polish & Validation

* Verify the complete core loop (`Plan → Study → Check → Remember → Return → Improve`).

* Refine UI spacing, microcopy, and visual consistency across all screens.

### Phase 6 — Separate Classroom Workspaces

* Build separate student and teacher pages with demo profile creation.
* Let teachers create classrooms and publish written assignments and multiple-choice tests.
* Let students submit work online, see scores and feedback, and share study summaries explicitly.
* Save classroom records in the database and verify the teacher review and student submission flows.

### Phase 7 — Real Classroom Accounts and Access

* Connect real student and teacher accounts to their own classrooms.
* Provide private classroom membership and appropriate access to student records.
* Verify cross-device progress and classroom workflows before using real student data.

### Phase 8 — Classroom Improvements

* Add assignment revisions, additional question types, and richer feedback.
* Add class-level trends and board-specific curriculum planning.

## 7. Future Vision (Post-Buildathon)

Once the core loop is proven for one topic, LockIN is designed to expand smoothly into:

* **Broader Curriculum:** More class levels, exam boards, subjects, and exam tracks.

* **Multilingual Support:** Full **Bengali** and **English** language options.

* **Syllabus-Based Planning:** More detailed, adaptive multi-week study plans.

* **Richer Practice:** Additional question types and spoken explanation practice.

* **Long-Term Insights:** Optional gentle reminders and deeper progress trends over time.
