import { apiJson, escapeHtml, formatDueDate } from './api.js';

const params = new URLSearchParams(location.search);
const root = document.querySelector('#teacher-app');
const profileBtn = document.querySelector('#teacher-profile-button');
const navTabs = [...document.querySelectorAll('button.nav-link[data-tab]')];
const storageKey = 'lockin.teacher.classroom.selected';

const blankQuestion = () => ({ prompt: '', options: ['', '', ''], correct: 0, explain: '' });
const blankDraft = () => ({
  kind: 'assignment',
  title: '',
  instructions: '',
  notesText: '',
  due: '',
  points: 10,
  questions: [blankQuestion()],
});

let curriculum = { levels: ['Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'], languages: ['English', 'Bengali', 'Hindi', 'Other'], subjectsByLevel: {} };
let teacher = null;
let classrooms = [];
let classId = localStorage.getItem(storageKey) || '';
let classView = null;
let insightsView = null;
let activeTab = params.get('view') === 'insights' ? 'insights' : 'classrooms';
let authMode = params.get('mode') === 'register' || params.get('setup') === '1' ? 'register' : 'login';
let editingProfile = false;
let openCreateClass = false;
const openActivityIds = new Set();
let draft = blankDraft();
let notice = '';
let noticeIsError = false;
let busy = false;

function setNotice(message, isError = false) {
  notice = message;
  noticeIsError = isError;
  const el = document.querySelector('#teacher-notice');
  if (el) {
    el.textContent = message;
    el.classList.toggle('error', isError);
  }
}

function syncNav() {
  const signedIn = Boolean(teacher);
  profileBtn.hidden = !signedIn;
  navTabs.forEach(btn => {
    const active = btn.dataset.tab === activeTab && !editingProfile;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
    btn.disabled = !signedIn;
  });
}

async function run(action) {
  if (busy) return;
  busy = true;
  try {
    await action();
  } catch (err) {
    setNotice(err.message || 'Could not complete the request.', true);
  } finally {
    busy = false;
  }
}

async function loadTeacherState() {
  const session = await apiJson('/api/session').catch(() => ({ teacher: null }));
  if (!session.teacher) {
    teacher = null;
    classrooms = [];
    classView = null;
    insightsView = null;
    syncNav();
    render();
    return;
  }
  try {
    const data = await apiJson('/api/teacher/profile');
    teacher = data.teacher;
    classrooms = data.classrooms;
    if (!classrooms.some(c => c.id === classId)) {
      classId = classrooms[0]?.id || '';
    }
    if (classId) {
      localStorage.setItem(storageKey, classId);
      const [cv, iv] = await Promise.all([
        apiJson(`/api/teacher/classrooms/${encodeURIComponent(classId)}`),
        apiJson(`/api/teacher/classrooms/${encodeURIComponent(classId)}/insights`),
      ]);
      classView = cv;
      insightsView = iv;
    } else {
      localStorage.removeItem(storageKey);
      classView = null;
      insightsView = null;
      openCreateClass = true;
    }
  } catch (err) {
    if (err.status === 401) {
      teacher = null;
      classrooms = [];
      classView = null;
      insightsView = null;
    } else {
      throw err;
    }
  }
  syncNav();
  render();
}

function renderAuth() {
  syncNav();
  root.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Teacher workspace</p>
      <h1>${authMode === 'register' ? 'Create your teacher profile.' : 'Sign in as a teacher.'}</h1>
      <p class="muted">Create private classrooms with join codes, publish assignments and tests, and inspect anonymized class gaps.</p>

      <div class="auth-tabs" role="tablist" aria-label="Teacher authentication mode">
        <button type="button" class="auth-tab ${authMode === 'login' ? 'active' : ''}" data-auth-tab="login">Sign In</button>
        <button type="button" class="auth-tab ${authMode === 'register' ? 'active' : ''}" data-auth-tab="register">Create Teacher Profile</button>
      </div>

      ${authMode === 'login' ? `
        <form id="teacher-login-form" class="card setup-form">
          <label>Email address<input name="email" type="email" required maxlength="160" placeholder="teacher@example.com" autocomplete="email" /></label>
          <label>Password<input name="password" type="password" required maxlength="128" placeholder="Enter your password" autocomplete="current-password" /></label>
          <p id="teacher-auth-error" class="form-error" role="alert"></p>
          <button class="primary" type="submit">Sign in <span aria-hidden="true">→</span></button>
        </form>
      ` : `
        <form id="teacher-register-form" class="card setup-form">
          <label>Your name<input name="name" required maxlength="80" placeholder="Enter your full name" autocomplete="name" /></label>
          <div class="form-columns">
            <label>Email address<input name="email" type="email" required maxlength="160" placeholder="teacher@example.com" autocomplete="email" /></label>
            <label>Password (min 6 characters)<input name="password" type="password" required minlength="6" maxlength="128" placeholder="Choose a password" autocomplete="new-password" /></label>
          </div>
          <div class="form-columns">
            <label>Subject focus (optional)<input name="subjectFocus" maxlength="80" placeholder="e.g. Mathematics" /></label>
            <label>Preferred language
              <select name="preferredLanguage">
                ${curriculum.languages.map(lang => `<option value="${escapeHtml(lang)}">${escapeHtml(lang)}</option>`).join('')}
              </select>
            </label>
          </div>
          <p id="teacher-auth-error" class="form-error" role="alert"></p>
          <button class="primary" type="submit">Create teacher profile <span aria-hidden="true">→</span></button>
        </form>
      `}
    </section>
  `;

  root.querySelectorAll('[data-auth-tab]').forEach(tab => {
    tab.onclick = () => {
      authMode = tab.dataset.authTab;
      renderAuth();
    };
  });

  if (authMode === 'login') {
    document.querySelector('#teacher-login-form').onsubmit = async event => {
      event.preventDefault();
      const errEl = document.querySelector('#teacher-auth-error');
      errEl.textContent = '';
      const fd = new FormData(event.currentTarget);
      try {
        await apiJson('/api/teacher/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') }),
        });
        if (location.search) history.replaceState(null, '', location.pathname);
        await loadTeacherState();
      } catch (err) {
        errEl.textContent = err.message;
      }
    };
  } else {
    document.querySelector('#teacher-register-form').onsubmit = async event => {
      event.preventDefault();
      const errEl = document.querySelector('#teacher-auth-error');
      errEl.textContent = '';
      const fd = new FormData(event.currentTarget);
      try {
        await apiJson('/api/teacher/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: fd.get('name'),
            email: fd.get('email'),
            password: fd.get('password'),
            subjectFocus: fd.get('subjectFocus') || '',
            preferredLanguage: fd.get('preferredLanguage') || 'English',
          }),
        });
        if (location.search) history.replaceState(null, '', location.pathname);
        openCreateClass = true;
        await loadTeacherState();
      } catch (err) {
        errEl.textContent = err.message;
      }
    };
  }
}

function renderProfileEditor() {
  syncNav();
  root.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Teacher account</p>
      <h1>Profile &amp; settings</h1>
      <p class="muted">Signed in as ${escapeHtml(teacher.email)}.</p>
      <form id="teacher-profile-form" class="card setup-form">
        <label>Your name<input name="name" required maxlength="80" value="${escapeHtml(teacher.name)}" /></label>
        <div class="form-columns">
          <label>Subject focus<input name="subjectFocus" maxlength="80" value="${escapeHtml(teacher.subjectFocus || '')}" /></label>
          <label>Preferred language
            <select name="preferredLanguage">
              ${curriculum.languages.map(lang => `<option value="${escapeHtml(lang)}" ${lang === teacher.preferredLanguage ? 'selected' : ''}>${escapeHtml(lang)}</option>`).join('')}
            </select>
          </label>
        </div>
        <p id="teacher-profile-error" class="form-error" role="alert"></p>
        <div class="button-row" style="justify-content:flex-start">
          <button class="primary" type="submit">Save profile</button>
          <button class="soft-button" type="button" id="cancel-teacher-profile">Cancel</button>
          <button class="text-button" type="button" id="teacher-logout-btn" style="margin-left:auto">Sign out</button>
        </div>
      </form>
    </section>
  `;

  document.querySelector('#cancel-teacher-profile').onclick = () => { editingProfile = false; syncNav(); render(); };
  document.querySelector('#teacher-logout-btn').onclick = async () => {
    await apiJson('/api/teacher/auth/logout', { method: 'POST' });
    teacher = null;
    editingProfile = false;
    authMode = 'login';
    classId = '';
    localStorage.removeItem(storageKey);
    syncNav();
    render();
  };
  document.querySelector('#teacher-profile-form').onsubmit = async event => {
    event.preventDefault();
    const errEl = document.querySelector('#teacher-profile-error');
    errEl.textContent = '';
    const fd = new FormData(event.currentTarget);
    try {
      const updated = await apiJson('/api/teacher/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: fd.get('name'),
          subjectFocus: fd.get('subjectFocus') || '',
          preferredLanguage: fd.get('preferredLanguage') || 'English',
        }),
      });
      teacher = updated.teacher;
      classrooms = updated.classrooms;
      editingProfile = false;
      setNotice('Teacher profile saved.');
      syncNav();
      render();
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}

function classroomSelectorSection() {
  const defaultLevel = 'Class 10';
  const defaultSubjects = curriculum.subjectsByLevel[defaultLevel] || ['Mathematics', 'Science', 'English'];
  return `
    <section class="card classroom-controls">
      <label>Classroom
        <select id="teacher-class-select" ${classrooms.length ? '' : 'disabled'}>
          ${classrooms.length
            ? classrooms.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === classId ? 'selected' : ''}>${escapeHtml(c.name)} · ${escapeHtml(c.level)} · ${escapeHtml(c.subject)}</option>`).join('')
            : '<option>No classrooms created yet</option>'}
        </select>
      </label>
      <button class="soft-button" type="button" data-action="refresh">Refresh</button>

      <details class="profile-create" ${openCreateClass ? 'open' : ''}>
        <summary>Create a new classroom</summary>
        <form id="create-classroom-form" class="classroom-form">
          <label>Classroom name<input name="name" required maxlength="80" placeholder="e.g. Grade 10 Algebra — Morning Batch" /></label>
          <div class="form-columns">
            <label>Class level
              <select name="level" id="new-class-level">
                ${curriculum.levels.map(lvl => `<option value="${escapeHtml(lvl)}" ${lvl === defaultLevel ? 'selected' : ''}>${escapeHtml(lvl)}</option>`).join('')}
              </select>
            </label>
            <label>Subject
              <input name="subject" id="new-class-subject" list="subject-suggestions" required maxlength="80" value="${escapeHtml(teacher.subjectFocus || defaultSubjects[0] || 'Mathematics')}" />
              <datalist id="subject-suggestions">
                ${defaultSubjects.map(s => `<option value="${escapeHtml(s)}"></option>`).join('')}
              </datalist>
            </label>
          </div>
          <button class="primary" type="submit">Create classroom</button>
        </form>
      </details>
    </section>
  `;
}

function questionEditor(q, i) {
  return `
    <fieldset class="lesson-question question-editor">
      <legend>Question ${i + 1}</legend>
      <label>Question prompt<input name="qPrompt-${i}" value="${escapeHtml(q.prompt)}" required maxlength="500" /></label>
      ${q.options.map((opt, j) => `
        <label>Option ${j + 1}<input name="qOption-${i}-${j}" value="${escapeHtml(opt)}" required maxlength="300" /></label>
      `).join('')}
      <div class="form-columns">
        <label>Correct option
          <select name="qCorrect-${i}">
            ${q.options.map((_, j) => `<option value="${j}" ${q.correct === j ? 'selected' : ''}>Option ${j + 1}</option>`).join('')}
          </select>
        </label>
        <label>Explanation (optional)<input name="qExplain-${i}" value="${escapeHtml(q.explain || '')}" maxlength="1000" placeholder="Shown after submission" /></label>
      </div>
      ${draft.questions.length > 1 ? `<button class="text-button" type="button" data-action="remove-question" data-index="${i}">Remove question</button>` : ''}
    </fieldset>
  `;
}

function captureDraft() {
  const form = document.querySelector('#create-activity-form');
  if (!form) return;
  const fd = new FormData(form);
  draft.title = fd.get('title') || '';
  draft.instructions = fd.get('instructions') || '';
  draft.due = fd.get('due') || '';
  if (fd.has('notesText')) draft.notesText = fd.get('notesText') || '';
  if (fd.has('points')) {
    const rawPts = Number(fd.get('points'));
    if (Number.isFinite(rawPts) && rawPts >= 1) draft.points = rawPts;
  }
  if (form.querySelector('.question-editor')) {
    draft.questions = draft.questions.map((q, i) => ({
      prompt: fd.get(`qPrompt-${i}`) || '',
      options: q.options.map((_, j) => fd.get(`qOption-${i}-${j}`) || ''),
      correct: Number(fd.get(`qCorrect-${i}`)),
      explain: fd.get(`qExplain-${i}`) || '',
    }));
  }
  draft.kind = fd.get('kind') || 'assignment';
}

function composerSection() {
  return `
    <section class="card classroom-section">
      <p class="eyebrow">Publish work</p>
      <h2>Create an assignment, test, or study lesson</h2>
      <form id="create-activity-form" class="classroom-form">
        <div class="form-columns">
          <label>Activity type
            <select name="kind">
              <option value="assignment" ${draft.kind === 'assignment' ? 'selected' : ''}>Assignment</option>
              <option value="test" ${draft.kind === 'test' ? 'selected' : ''}>Test</option>
              <option value="lesson" ${draft.kind === 'lesson' ? 'selected' : ''}>Study lesson</option>
            </select>
          </label>
          ${draft.kind !== 'lesson'
            ? `<label>Due date (optional)<input type="date" name="due" value="${escapeHtml(draft.due)}" /></label>`
            : '<div></div>'}
        </div>

        <label>Title<input name="title" required maxlength="120" value="${escapeHtml(draft.title)}" placeholder="e.g. Chapter 4 Concept Check" /></label>
        <label>${draft.kind === 'lesson' ? 'Lesson summary (optional)' : 'Instructions'}
          <textarea name="instructions" maxlength="4000" rows="3" ${draft.kind === 'assignment' ? 'required' : ''} placeholder="Describe the activity for students">${escapeHtml(draft.instructions)}</textarea>
        </label>

        ${draft.kind === 'assignment' ? `
          <label>Maximum points<input name="points" type="number" min="1" max="100" required value="${escapeHtml(draft.points)}" /></label>
        ` : draft.kind === 'lesson' ? `
          <label>Study notes (one note per line)
            <textarea name="notesText" rows="4" required maxlength="4000" placeholder="Write clear key points, one per line">${escapeHtml(draft.notesText)}</textarea>
          </label>
        ` : `
          <div class="question-editors">${draft.questions.map(questionEditor).join('')}</div>
          ${draft.questions.length < 10 ? '<button class="soft-button" type="button" data-action="add-question">Add question</button>' : ''}
          <p class="muted small-note">Each question is worth 1 point. Tests are marked automatically upon submission.</p>
        `}

        <button class="primary" type="submit">Publish ${draft.kind === 'lesson' ? 'study lesson' : draft.kind}</button>
      </form>
    </section>
  `;
}

function rosterSection() {
  const students = classView.students;
  const assignableCount = classView.activities.filter(a => a.kind !== 'lesson').length;
  return `
    <section class="card classroom-section">
      <p class="eyebrow">Class roster</p>
      <h2>Enrolled students</h2>
      ${students.length ? `
        <div class="table-wrap">
          <table class="classroom-table">
            <thead><tr><th>Student</th><th>Work done</th><th>Study time</th><th>Study checks</th></tr></thead>
            <tbody>
              ${students.map(s => {
                const done = classView.submissions.filter(sub => sub.studentId === s.id).length;
                return `<tr><th scope="row">${escapeHtml(s.name)}</th><td>${done} / ${assignableCount}</td><td>${s.minutes} min</td><td>${s.checks}</td></tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p class="muted">No students have joined yet. Share join code <strong>${escapeHtml(classView.classroom.joinCode)}</strong> so students can join.</p>`}
    </section>
  `;
}

function submissionCard(sub, activity) {
  const student = classView.students.find(s => s.id === sub.studentId);
  const scoreText = sub.score == null ? 'Awaiting review' : `${sub.score} / ${activity.points} points`;
  const answerDetail = activity.kind === 'test'
    ? `<ol class="answer-review">${sub.answers.map((ans, i) => `<li>${escapeHtml(activity.questions[i]?.prompt)} — ${escapeHtml(activity.questions[i]?.options[ans] ?? 'No answer')}</li>`).join('')}</ol>`
    : `<p class="preserve-lines">${escapeHtml(sub.response)}</p>`;

  return `
    <article class="submission-card">
      <div class="session-head">
        <strong>${escapeHtml(student?.name || 'Student')}</strong>
        <span class="tag ${sub.score != null ? 'mint' : 'peach'}">${escapeHtml(scoreText)}</span>
      </div>
      ${answerDetail}
      ${activity.kind === 'assignment' ? `
        <form class="grade-form classroom-form" data-activity="${escapeHtml(activity.id)}" data-student="${escapeHtml(sub.studentId)}">
          <div class="form-columns">
            <label>Score out of ${activity.points}<input name="score" type="number" min="0" max="${activity.points}" step="0.5" required value="${sub.score == null ? '' : escapeHtml(sub.score)}" /></label>
            <label>Feedback<input name="feedback" maxlength="2000" value="${escapeHtml(sub.feedback)}" placeholder="Add encouraging feedback" /></label>
          </div>
          <button class="soft-button" type="submit">Save grade</button>
        </form>
      ` : ''}
    </article>
  `;
}

function activitiesSection() {
  const activities = classView.activities;
  const studentCount = classView.students.length;
  return `
    <section class="card classroom-section">
      <p class="eyebrow">Published work</p>
      <h2>Lessons, assignments, and submissions</h2>
      ${activities.length ? activities.map(act => {
        const subs = classView.submissions.filter(s => s.activityId === act.id);
        const tagClass = act.kind === 'test' ? 'mint' : act.kind === 'lesson' ? 'lavender' : '';
        const tagLabel = act.kind === 'test' ? 'Test' : act.kind === 'lesson' ? 'Lesson' : 'Assignment';
        return `
          <details class="activity-detail" data-activity-id="${escapeHtml(act.id)}" ${openActivityIds.has(act.id) ? 'open' : ''}>
            <summary>
              <span class="tag ${tagClass}">${tagLabel}</span>
              <strong>${escapeHtml(act.title)}</strong>
              <span class="muted">${act.kind === 'lesson' ? `${act.notes.length} notes` : `${subs.length} / ${studentCount} submitted`}</span>
            </summary>
            ${act.instructions ? `<p class="preserve-lines muted">${escapeHtml(act.instructions)}</p>` : ''}
            ${act.kind === 'lesson'
              ? `<ul class="lesson-notes-list">${act.notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`
              : `<p class="muted">${escapeHtml(formatDueDate(act.due))} · ${act.points} ${act.points === 1 ? 'point' : 'points'}</p>
                 ${subs.length ? subs.map(s => submissionCard(s, act)).join('') : '<p class="muted">No submissions yet.</p>'}`}
          </details>
        `;
      }).join('') : '<p class="muted">Publish your first assignment, test, or study lesson above.</p>'}
    </section>
  `;
}

function renderInsightsTab() {
  if (!classView || !insightsView) {
    return '<section class="card classroom-section"><h2>Create a classroom first</h2><p class="muted">Once you create a classroom and students join, recurring misconceptions will appear here without student names or rankings.</p></section>';
  }
  const { classroom, classSize, suggestedReview, misconceptions } = insightsView;
  return `
    <section class="classroom-section">
      <div class="intro" style="margin-bottom:20px">
        <p class="eyebrow">Teacher view · ${escapeHtml(classroom.name)} · ${escapeHtml(classroom.level)} · ${escapeHtml(classroom.subject)}</p>
        <h1>See what the class could practise together.</h1>
        <p>Recurring learning gaps aggregated across enrolled students, without individual names or rankings.</p>
      </div>

      ${suggestedReview ? `
        <section class="card teacher-recommendation">
          <p class="eyebrow">Suggested next group review</p>
          <h2>${escapeHtml(suggestedReview.topic)}</h2>
          <p>${suggestedReview.count} of ${classSize} enrolled ${classSize === 1 ? 'student' : 'students'} recently missed this concept.</p>
          <p class="muted" style="color:var(--plum);opacity:.8">${escapeHtml(suggestedReview.prompt)}</p>
          <p>${escapeHtml(suggestedReview.nextStep)}</p>
          <span class="tag peach">Good topic for next group warm-up</span>
        </section>
      ` : `
        <section class="card teacher-recommendation">
          <p class="eyebrow">Suggested next group review</p>
          <h2>No active learning gaps yet</h2>
          <p>${classSize ? `All ${classSize} enrolled ${classSize === 1 ? 'student' : 'students'} currently have no active unresolved gaps in ${escapeHtml(classroom.subject)}.` : `Share join code ${escapeHtml(classroom.joinCode)} with your students. Insights appear here as they complete study checks.`}</p>
        </section>
      `}

      <section class="card teacher-list">
        <div class="session-head">
          <div>
            <p class="eyebrow">Class patterns</p>
            <h2>Common misconceptions</h2>
            <p class="muted">Aggregated across ${classSize} enrolled ${classSize === 1 ? 'student' : 'students'} in this classroom.</p>
          </div>
          <span class="tag mint">No names shown</span>
        </div>
        ${misconceptions.length ? `
          <div class="teacher-rows">
            ${misconceptions.map(item => `
              <article class="teacher-row">
                <div class="teacher-row-top">
                  <strong>${escapeHtml(item.topic)}</strong>
                  <span>${item.count} / ${classSize} ${item.count === 1 ? 'student' : 'students'}</span>
                </div>
                <div class="progress-track">
                  <div class="progress-fill teacher-bar" style="width:${classSize ? Math.round((item.count / classSize) * 100) : 0}%"></div>
                </div>
              </article>
            `).join('')}
          </div>
        ` : '<p class="muted" style="margin-top:16px">No recurring misconceptions recorded for this classroom yet.</p>'}
      </section>
    </section>
  `;
}

function render() {
  if (!teacher) return renderAuth();
  if (editingProfile) return renderProfileEditor();

  const headerIntro = activeTab === 'classrooms' ? `
    <section class="intro">
      <p class="eyebrow">Teacher workspace · ${escapeHtml(teacher.name)}</p>
      <h1>Manage your classrooms.</h1>
      <p>Create classrooms, share join codes with students, publish lessons and assessments, and review submissions.</p>
    </section>
  ` : '';

  const classroomBody = activeTab === 'insights'
    ? renderInsightsTab()
    : classView ? `
      <div class="join-code-banner">
        <div>
          <strong>Classroom Join Code</strong>
          <p class="muted" style="margin:2px 0 0;font-size:13px">Share this code so students can join ${escapeHtml(classView.classroom.name)}.</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <span class="join-code-value" id="join-code-display">${escapeHtml(classView.classroom.joinCode)}</span>
          <button class="soft-button" type="button" data-action="copy-code">Copy code</button>
        </div>
      </div>

      <div class="classroom-metrics">
        <div class="card metric"><span>Enrolled students</span><strong>${classView.students.length}</strong></div>
        <div class="card metric"><span>Published activities</span><strong>${classView.activities.length}</strong></div>
        <div class="card metric"><span>Submissions</span><strong>${classView.submissions.length}</strong></div>
      </div>

      ${composerSection()}
      ${rosterSection()}
      ${activitiesSection()}
    ` : `
      <section class="card classroom-section empty-state">
        <h2>No classroom yet</h2>
        <p class="muted">Create your first classroom above to generate a join code and publish work.</p>
      </section>
    `;

  root.innerHTML = `
    ${headerIntro}
    <p id="teacher-notice" class="classroom-notice ${noticeIsError ? 'error' : ''}" role="status">${escapeHtml(notice)}</p>
    ${classroomSelectorSection()}
    ${classroomBody}
  `;
}

navTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    if (!teacher) return;
    if (activeTab === 'classrooms' && !editingProfile) captureDraft();
    editingProfile = false;
    activeTab = tab.dataset.tab;
    notice = '';
    noticeIsError = false;
    syncNav();
    render();
  });
});

profileBtn.addEventListener('click', () => {
  if (!teacher) return;
  if (activeTab === 'classrooms' && !editingProfile) captureDraft();
  editingProfile = true;
  render();
});

root.addEventListener('change', event => {
  if (event.target.id === 'teacher-class-select') {
    const selected = event.target.value;
    run(async () => {
      classId = selected;
      localStorage.setItem(storageKey, classId);
      draft = blankDraft();
      setNotice('');
      await loadTeacherState();
    });
  } else if (event.target.id === 'new-class-level') {
    const list = document.querySelector('#subject-suggestions');
    const options = curriculum.subjectsByLevel[event.target.value] || ['Mathematics', 'Science', 'English'];
    if (list) list.innerHTML = options.map(s => `<option value="${escapeHtml(s)}"></option>`).join('');
  } else if (event.target.name === 'kind' && event.target.closest('#create-activity-form')) {
    captureDraft();
    render();
  }
});

root.addEventListener('click', event => {
  const summary = event.target.closest('.activity-detail > summary');
  if (summary) {
    const details = summary.parentElement;
    const id = details.dataset.activityId;
    if (details.open) openActivityIds.delete(id);
    else openActivityIds.add(id);
    return;
  }
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;
  if (action === 'add-question' || action === 'remove-question') {
    captureDraft();
    if (action === 'add-question' && draft.questions.length < 10) draft.questions.push(blankQuestion());
    if (action === 'remove-question' && draft.questions.length > 1) draft.questions.splice(Number(btn.dataset.index), 1);
    render();
  } else if (action === 'refresh') {
    run(async () => {
      if (activeTab === 'classrooms') captureDraft();
      await loadTeacherState();
      setNotice('Workspace refreshed.');
    });
  } else if (action === 'copy-code' && classView) {
    const code = classView.classroom.joinCode;
    navigator.clipboard?.writeText(code).then(
      () => setNotice(`Copied join code ${code}.`),
      () => setNotice(`Join code: ${code}`)
    );
  }
});

root.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);

  if (form.id === 'create-classroom-form') {
    run(async () => {
      const created = await apiJson('/api/teacher/classrooms', {
        method: 'POST',
        body: JSON.stringify({
          name: fd.get('name'),
          level: fd.get('level'),
          subject: fd.get('subject'),
        }),
      });
      classId = created.id;
      localStorage.setItem(storageKey, classId);
      openCreateClass = false;
      draft = blankDraft();
      await loadTeacherState();
      setNotice(`Classroom "${created.name}" created with join code ${created.joinCode}.`);
    });
  } else if (form.id === 'create-activity-form') {
    run(async () => {
      captureDraft();
      const notes = draft.kind === 'lesson'
        ? draft.notesText.split('\n').map(l => l.trim()).filter(Boolean)
        : [];
      await apiJson(`/api/teacher/classrooms/${encodeURIComponent(classId)}/activities`, {
        method: 'POST',
        body: JSON.stringify({
          kind: draft.kind,
          title: draft.title,
          instructions: draft.instructions,
          notes,
          due: draft.kind === 'lesson' ? null : (draft.due || null),
          points: draft.kind === 'assignment' ? draft.points : 1,
          questions: draft.kind === 'test' ? draft.questions : [],
        }),
      });
      const publishedKind = draft.kind;
      draft = blankDraft();
      await loadTeacherState();
      setNotice(`${publishedKind === 'test' ? 'Test' : publishedKind === 'lesson' ? 'Study lesson' : 'Assignment'} published.`);
    });
  } else if (form.classList.contains('grade-form')) {
    run(async () => {
      await apiJson(
        `/api/teacher/classrooms/${encodeURIComponent(classId)}/activities/${encodeURIComponent(form.dataset.activity)}/submissions/${encodeURIComponent(form.dataset.student)}`,
        { method: 'PUT', body: JSON.stringify({ score: Number(fd.get('score')), feedback: fd.get('feedback') || '' }) }
      );
      await loadTeacherState();
      setNotice('Grade and feedback saved.');
    });
  }
});

async function init() {
  try {
    curriculum = await apiJson('/api/curriculum');
  } catch {
    // Keep default fallback levels/languages.
  }
  await run(loadTeacherState);
}

init();
