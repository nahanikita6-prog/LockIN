# LockIN — Product Roadmap & Visual Blueprint

> **Tagline:** *Lock in. Learn from what you missed.*

## Implementation Progress

| Sequence | Status | Notes |
| --- | --- | --- |
| Phase 1 — Lock the First Learning Scope | Complete | Class 10 Mathematics; quadratic equations, with sign errors in factoring as the first learning gap. |
| Phase 2 — Build the Student Study Flow | Complete | Profile setup, daily plan, focus timer, quick check, and progress screen. |
| Phase 3 — Add the Memory Loop | Implemented | Separate learner spaces persist in SQLite/PostgreSQL and sync to Geniffy when `GENIFFY_API_KEY` is configured. Gaps return in later checks and clear after two consecutive correct reviews. |
| Phase 4 — Add the Teacher View | Complete | Aggregates anonymized active gaps across enrolled students in a classroom and suggests the highest-impact group review topic without names or rankings. |
| Phase 5 — End-to-End Polish & Validation | Complete | Verified setup, focus pause/resume, quick checks, reasoning capture, targeted review, repeated mastery, and teacher insights. |
| Class and subject expansion | Implemented | Classes 5–12 backend curriculum catalog, multi-subject selection, preferred language, custom lessons, and suggested practice checks. |
| Real accounts & backend storage | Implemented | Separate student and teacher accounts with PBKDF2 password hashing, isolated HTTP-only sessions, SQLite/PostgreSQL persistence, and private classroom join codes. |
| Classroom workspaces | Implemented | Teachers create classrooms, share join codes, publish lessons, assignments, and auto-graded tests, grade submissions, and view anonymized class insights. |
| Role selection homepage | Implemented | Separate student and teacher onboarding and sign-in flows with active session awareness. |

**Geniffy note:** LockIN stores all learning memories in its SQL database and syncs each student's space (`lockin-{student_id}`) to Geniffy when `GENIFFY_API_KEY` is set.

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

*Note: LockIN now uses real, separate student and teacher accounts stored in SQLite or PostgreSQL, with private classrooms joined via teacher-generated join codes.*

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
|  Good afternoon, <Student Name>! ✨                   |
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
|  6 of 10 students recently missed this.               |
+-------------------------------------------------------+
|  COMMON MISCONCEPTIONS                                |
|  • Sign errors in factoring .......... 6 students     |
|  • Applying the quadratic formula .... 3 students     |
|  • Identifying roots from graphs ..... 2 students     |
+-------------------------------------------------------+

```

### G. Student Classroom

Students sign into their separate student account, join a classroom with a teacher's 6-character join code, view published study lessons, assignments, and tests, submit answers online, see automatic test scores and explanations, review assignment grades and feedback, and optionally save missed test questions to their personal study review list.

### H. Teacher Workspace

Teachers sign into their separate teacher account, create classrooms with shareable join codes, publish study lessons, written assignments, or multiple-choice tests, review real enrolled student progress, grade written assignments with feedback, and inspect anonymized class misconception insights in the Insights tab.

## 6. Build Roadmap

### Phase 1 — Lock the First Learning Scope

* Define the initial class/exam level, subject, and single topic.

* Prepare a concise set of study notes, quick-check questions, and expected common misconceptions for that topic.

### Phase 2 — Build the Student Study Flow

* Implement **Profile Setup**, **Today**, **Focus Session** (with timer & time tracking), and **Quick Check**.

* Apply the Warm Cream / pastel card visual system and supportive microcopy.

### Phase 3 — Add the Memory Loop (Geniffy)

* Give each student profile an isolated database & Geniffy memory space.

* Save wrong attempts and student reasoning (prompting for clarification if unclear).

* Recall relevant memories in a later session to surface targeted hints and review questions.

* Update and resolve a misconception memory once the student demonstrates repeated mastery.

### Phase 4 — Add the Teacher View

* Aggregate recurring misconceptions across enrolled students in a classroom.

* Display affected student counts and highlight a recommended topic for group review.

### Phase 5 — End-to-End Polish & Validation

* Verify the complete core loop (`Plan → Study → Check → Remember → Return → Improve`).

* Refine UI spacing, microcopy, and visual consistency across all screens.

### Phase 6 — Separate Classroom Workspaces

* Build separate student and teacher workspaces backed by real database tables.
* Let teachers create classrooms and publish study lessons, written assignments, and multiple-choice tests.
* Let students join classrooms by code, submit work online, and see scores and feedback.
* Save all classroom records in SQLite or PostgreSQL and verify end-to-end flows.

### Phase 7 — Real Classroom Accounts and Access

* Connect separate student and teacher accounts (`student_accounts` and `teacher_accounts`) with isolated session cookies.
* Enforce private classroom membership via join codes and teacher ownership checks.
* Persist cross-device progress, focus drafts, learning memories, and classroom records in the database.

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
