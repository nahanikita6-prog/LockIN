import { apiJson, escapeHtml, formatShortDate, greetingForNow, todayKey } from './api.js';

const params = new URLSearchParams(location.search);
if (params.get('view') === 'insights') {
  location.replace('teacher.html?view=insights');
}

const app = document.querySelector('#app');
const profileButton = document.querySelector('#profile-button');
const navButtons = [...document.querySelectorAll('button.nav-link[data-view]')];
const pageLinks = [...document.querySelectorAll('a.page-link, a.brand')];

let curriculum = {
  levels: ['Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'],
  languages: ['English', 'Bengali', 'Hindi', 'Other'],
  subjectsByLevel: {},
};
let workspace = null;
let authMode = params.get('mode') === 'register' || params.get('setup') === '1' ? 'register' : 'login';
let activeView = 'today';
let focusTimer = null;
let focusInProgress = false;
let focusDuration = 15 * 60;
let secondsLeft = 15 * 60;
let paused = false;
let questionQueue = [];
let questionIndex = 0;
let correctCount = 0;
let checkKind = 'topic';
let editingProfile = false;
let editingLesson = false;
let editingMemoryId = null;

function todayData() {
  const key = todayKey();
  const days = workspace?.profile?.days || {};
  const day = days[key] || { seconds: 0, minutes: 0, sessions: 0 };
  const seconds = Number(day.seconds ?? (day.minutes || 0) * 60);
  return { seconds, minutes: Math.floor(seconds / 60), sessions: Number(day.sessions || 0) };
}

function goalPercent() {
  const goal = Math.max(1, Number(workspace?.profile?.goal || 30));
  return Math.min(100, Math.round((todayData().minutes / goal) * 100));
}

function currentMemories() {
  const lesson = workspace?.lesson || { questions: [] };
  const ids = new Set(lesson.questions.map(q => q.id));
  const mem = workspace?.memories || { active: [], mastered: [] };
  return {
    active: mem.active.filter(m => ids.has(m.questionId)),
    mastered: mem.mastered.filter(m => ids.has(m.questionId)),
    allActive: mem.active,
    allMastered: mem.mastered,
  };
}

function updateStorageFooter() {
  const progEl = document.querySelector('#progress-storage-status');
  const memEl = document.querySelector('#memory-status');
  const retryBtn = document.querySelector('#retry-memory');
  if (!workspace) {
    progEl.textContent = 'Sign in to save your study progress.';
    memEl.textContent = 'Learning memory connects after sign-in.';
    retryBtn.hidden = true;
    return;
  }
  const dbName = workspace.storage?.database === 'postgresql' ? 'PostgreSQL database' : 'LockIN database';
  progEl.textContent = `Study plan and progress saved in ${dbName}.`;
  const gen = workspace.storage?.geniffy || {};
  if (!gen.enabled) {
    memEl.textContent = `Learning memory is saved in ${dbName}.`;
    retryBtn.hidden = true;
  } else if (gen.synced) {
    memEl.textContent = `Learning memory is saved in ${dbName} and synced to Geniffy.`;
    retryBtn.hidden = true;
  } else {
    memEl.textContent = gen.error || `Geniffy sync pending; saved safely in ${dbName}.`;
    retryBtn.hidden = false;
  }
}

function setNav(view) {
  if (activeView === 'focus' && view !== 'focus') {
    clearInterval(focusTimer);
    paused = true;
  }
  activeView = view;
  const signedIn = Boolean(workspace);
  profileButton.hidden = !signedIn;
  navButtons.forEach(button => {
    const isMatch = button.dataset.view === view;
    button.classList.toggle('active', isMatch);
    if (isMatch) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    button.disabled = !signedIn || view === 'focus';
  });
}

async function saveFocusDraft() {
  if (!workspace || !focusInProgress) return;
  const draft = {
    level: workspace.profile.level,
    subject: workspace.profile.subject,
    dateKey: todayKey(),
    secondsLeft,
    durationSeconds: focusDuration,
  };
  workspace.profile.focusDraft = draft;
  try {
    await apiJson('/api/student/focus-draft', { method: 'PUT', body: JSON.stringify(draft) });
  } catch {
    // Best-effort draft save.
  }
}

function hydrateFocusFromWorkspace() {
  const draft = workspace?.profile?.focusDraft;
  if (draft && draft.secondsLeft > 0) {
    focusInProgress = true;
    focusDuration = Number(draft.durationSeconds || 15 * 60);
    secondsLeft = Math.max(1, Math.min(focusDuration, Number(draft.secondsLeft)));
    paused = true;
  } else {
    focusInProgress = false;
    focusDuration = 15 * 60;
    secondsLeft = 15 * 60;
    paused = false;
  }
}

async function init() {
  try {
    const [curr, session] = await Promise.all([
      apiJson('/api/curriculum'),
      apiJson('/api/session'),
    ]);
    curriculum = curr;
    if (session.student) {
      workspace = await apiJson('/api/student/workspace');
      hydrateFocusFromWorkspace();
    } else {
      workspace = null;
    }
  } catch {
    workspace = null;
  }
  updateStorageFooter();
  render();
}

function renderSubjectPicker(containerId, selectedLevel, selectedSubjects, customSubjects = []) {
  const catalog = curriculum.subjectsByLevel[selectedLevel] || ['Mathematics', 'Science', 'English'];
  const allOptions = [...new Set([...catalog, ...selectedSubjects, ...customSubjects])];
  return `
    <div class="chip-group" id="${containerId}">
      ${allOptions.map(subj => `
        <label class="chip-choice">
          <input type="checkbox" name="subjects" value="${escapeHtml(subj)}" ${selectedSubjects.includes(subj) ? 'checked' : ''} />
          <span>${escapeHtml(subj)}</span>
        </label>
      `).join('')}
    </div>
  `;
}

function bindProfileFormSelectors(form, initialLevel, initialSubjects) {
  let currentLevel = initialLevel;
  let customSubjects = initialSubjects.filter(s => !(curriculum.subjectsByLevel[currentLevel] || []).includes(s));

  const getCheckedSubjects = () => [...form.querySelectorAll('input[name="subjects"]:checked')].map(el => el.value);

  const refreshSubjects = (checked) => {
    const holder = form.querySelector('#subject-chips-holder');
    holder.innerHTML = renderSubjectPicker('subject-chips', currentLevel, checked, customSubjects);
  };

  form.querySelectorAll('.level-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const checkedBefore = getCheckedSubjects();
      currentLevel = btn.dataset.level;
      form.elements.level.value = currentLevel;
      form.querySelectorAll('.level-chip').forEach(c => c.classList.toggle('active', c === btn));
      const available = curriculum.subjectsByLevel[currentLevel] || ['Mathematics', 'Science', 'English'];
      const kept = checkedBefore.filter(s => available.includes(s) || customSubjects.includes(s));
      refreshSubjects(kept.length ? kept : [available[0]]);
    });
  });

  form.querySelector('#add-custom-subject')?.addEventListener('click', () => {
    const input = form.querySelector('#custom-subject-input');
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    if (!customSubjects.includes(name)) customSubjects.push(name);
    const checked = getCheckedSubjects();
    if (!checked.includes(name)) checked.push(name);
    input.value = '';
    refreshSubjects(checked);
  });
}

function renderAuth() {
  setNav('today');
  const defaultLevel = 'Class 10';
  const defaultSubjects = ['Mathematics'];
  app.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Student workspace</p>
      <h1>${authMode === 'register' ? 'Create your student profile.' : 'Sign in to LockIN.'}</h1>
      <p class="muted">Keep your daily study plan, focus sessions, and learning memories in your own private account.</p>

      <div class="auth-tabs" role="tablist" aria-label="Student authentication mode">
        <button type="button" class="auth-tab ${authMode === 'login' ? 'active' : ''}" data-auth-tab="login">Sign In</button>
        <button type="button" class="auth-tab ${authMode === 'register' ? 'active' : ''}" data-auth-tab="register">Create Student Profile</button>
      </div>

      ${authMode === 'login' ? `
        <form id="student-login-form" class="card setup-form">
          <label>Email address<input name="email" type="email" required maxlength="160" placeholder="you@example.com" autocomplete="email" /></label>
          <label>Password<input name="password" type="password" required minlength="1" maxlength="128" placeholder="Enter your password" autocomplete="current-password" /></label>
          <p id="auth-error" class="form-error" role="alert"></p>
          <button class="primary" type="submit">Sign in <span aria-hidden="true">→</span></button>
        </form>
      ` : `
        <form id="student-register-form" class="card setup-form">
          <label>Your name<input name="name" required maxlength="80" placeholder="Enter your full name" autocomplete="name" /></label>
          <div class="form-columns" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px">
            <label>Email address<input name="email" type="email" required maxlength="160" placeholder="you@example.com" autocomplete="email" /></label>
            <label>Password (min 6 characters)<input name="password" type="password" required minlength="6" maxlength="128" placeholder="Choose a password" autocomplete="new-password" /></label>
          </div>

          <div>
            <p style="font-size:13px;font-weight:700;margin:0 0 8px">Class or exam level</p>
            <input type="hidden" name="level" value="${defaultLevel}" />
            <div class="chip-group">
              ${curriculum.levels.map(lvl => `<button type="button" class="chip level-chip ${lvl === defaultLevel ? 'active' : ''}" data-level="${escapeHtml(lvl)}">${escapeHtml(lvl)}</button>`).join('')}
            </div>
          </div>

          <div>
            <p style="font-size:13px;font-weight:700;margin:0 0 8px">Subjects being studied</p>
            <div id="subject-chips-holder">${renderSubjectPicker('subject-chips', defaultLevel, defaultSubjects)}</div>
            <div style="display:flex;gap:8px;margin-top:10px">
              <input id="custom-subject-input" type="text" maxlength="80" placeholder="Add another subject (optional)" />
              <button type="button" class="soft-button" id="add-custom-subject" style="flex-shrink:0">Add</button>
            </div>
          </div>

          <label>Preferred language
            <select name="language">
              ${curriculum.languages.map(lang => `<option value="${escapeHtml(lang)}">${escapeHtml(lang)}</option>`).join('')}
            </select>
          </label>

          <fieldset style="border:0;padding:0;margin:0">
            <legend style="font-size:13px;font-weight:700;margin-bottom:9px">Daily study goal</legend>
            <div class="choice-row">
              ${[15, 20, 30, 45].map(n => `<label class="choice"><input type="radio" name="goal" value="${n}" ${n === 30 ? 'checked' : ''} /><span>${n} min</span></label>`).join('')}
            </div>
          </fieldset>

          <p id="auth-error" class="form-error" role="alert"></p>
          <button class="primary" type="submit">Create student profile <span aria-hidden="true">→</span></button>
        </form>
      `}
    </section>
  `;

  app.querySelectorAll('[data-auth-tab]').forEach(tab => {
    tab.onclick = () => {
      authMode = tab.dataset.authTab;
      renderAuth();
    };
  });

  if (authMode === 'login') {
    document.querySelector('#student-login-form').onsubmit = async event => {
      event.preventDefault();
      const errEl = document.querySelector('#auth-error');
      errEl.textContent = '';
      const fd = new FormData(event.currentTarget);
      try {
        workspace = await apiJson('/api/student/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') }),
        });
        if (location.search) history.replaceState(null, '', location.pathname);
        hydrateFocusFromWorkspace();
        updateStorageFooter();
        setNav('today');
        render();
      } catch (err) {
        errEl.textContent = err.message;
      }
    };
  } else {
    const regForm = document.querySelector('#student-register-form');
    bindProfileFormSelectors(regForm, defaultLevel, defaultSubjects);
    regForm.onsubmit = async event => {
      event.preventDefault();
      const errEl = document.querySelector('#auth-error');
      errEl.textContent = '';
      const fd = new FormData(regForm);
      const selectedSubjects = [...regForm.querySelectorAll('input[name="subjects"]:checked')].map(el => el.value);
      if (!selectedSubjects.length) {
        errEl.textContent = 'Select at least one subject to study.';
        return;
      }
      try {
        workspace = await apiJson('/api/student/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: fd.get('name'),
            email: fd.get('email'),
            password: fd.get('password'),
            level: fd.get('level'),
            subjects: selectedSubjects,
            subject: selectedSubjects[0],
            language: fd.get('language'),
            goal: Number(fd.get('goal') || 30),
          }),
        });
        if (location.search) history.replaceState(null, '', location.pathname);
        hydrateFocusFromWorkspace();
        updateStorageFooter();
        setNav('today');
        render();
      } catch (err) {
        errEl.textContent = err.message;
      }
    };
  }
}

function renderProfileEdit() {
  const p = workspace.profile;
  const selectedSubjects = p.subjects?.length ? p.subjects : [p.subject];
  app.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Profile &amp; settings</p>
      <h1>Update your study plan.</h1>
      <p class="muted">Signed in as ${escapeHtml(p.email)}. Changes save to your account.</p>

      <form id="profile-edit-form" class="card setup-form">
        <label>Your name<input name="name" required maxlength="80" value="${escapeHtml(p.name)}" /></label>

        <div>
          <p style="font-size:13px;font-weight:700;margin:0 0 8px">Class or exam level</p>
          <input type="hidden" name="level" value="${escapeHtml(p.level)}" />
          <div class="chip-group">
            ${curriculum.levels.map(lvl => `<button type="button" class="chip level-chip ${lvl === p.level ? 'active' : ''}" data-level="${escapeHtml(lvl)}">${escapeHtml(lvl)}</button>`).join('')}
          </div>
        </div>

        <div>
          <p style="font-size:13px;font-weight:700;margin:0 0 8px">Subjects being studied</p>
          <div id="subject-chips-holder">${renderSubjectPicker('subject-chips', p.level, selectedSubjects)}</div>
          <div style="display:flex;gap:8px;margin-top:10px">
            <input id="custom-subject-input" type="text" maxlength="80" placeholder="Add another subject (optional)" />
            <button type="button" class="soft-button" id="add-custom-subject" style="flex-shrink:0">Add</button>
          </div>
        </div>

        <label>Preferred language
          <select name="language">
            ${curriculum.languages.map(lang => `<option value="${escapeHtml(lang)}" ${lang === p.language ? 'selected' : ''}>${escapeHtml(lang)}</option>`).join('')}
          </select>
        </label>

        <fieldset style="border:0;padding:0;margin:0">
          <legend style="font-size:13px;font-weight:700;margin-bottom:9px">Daily study goal</legend>
          <div class="choice-row">
            ${[15, 20, 30, 45].map(n => `<label class="choice"><input type="radio" name="goal" value="${n}" ${p.goal === n ? 'checked' : ''} /><span>${n} min</span></label>`).join('')}
          </div>
        </fieldset>

        <p id="profile-error" class="form-error" role="alert"></p>
        <div class="button-row" style="justify-content:flex-start">
          <button class="primary" type="submit">Save my plan</button>
          <button class="soft-button" type="button" id="cancel-profile">Cancel</button>
          <button class="text-button" type="button" id="student-logout" style="margin-left:auto">Sign out</button>
        </div>
      </form>
    </section>
  `;

  const form = document.querySelector('#profile-edit-form');
  bindProfileFormSelectors(form, p.level, selectedSubjects);

  document.querySelector('#cancel-profile').onclick = () => {
    editingProfile = false;
    render();
  };

  document.querySelector('#student-logout').onclick = async () => {
    await apiJson('/api/student/auth/logout', { method: 'POST' });
    workspace = null;
    editingProfile = false;
    authMode = 'login';
    updateStorageFooter();
    render();
  };

  form.onsubmit = async event => {
    event.preventDefault();
    const errEl = document.querySelector('#profile-error');
    errEl.textContent = '';
    const fd = new FormData(form);
    const chosen = [...form.querySelectorAll('input[name="subjects"]:checked')].map(el => el.value);
    if (!chosen.length) {
      errEl.textContent = 'Select at least one subject.';
      return;
    }
    const active = chosen.includes(p.subject) ? p.subject : chosen[0];
    try {
      workspace = await apiJson('/api/student/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: fd.get('name'),
          level: fd.get('level'),
          subjects: chosen,
          subject: active,
          language: fd.get('language'),
          goal: Number(fd.get('goal') || 30),
        }),
      });
      editingProfile = false;
      hydrateFocusFromWorkspace();
      updateStorageFooter();
      render();
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}

function renderToday() {
  const p = workspace.profile;
  const lesson = workspace.lesson;
  const data = todayData();
  const activeMemories = currentMemories().active;
  const hasLesson = lesson.questions.length > 0;
  const subjects = p.subjects?.length ? p.subjects : [p.subject];
  const classroomSummary = workspace.classroomSummary || { enrolledCount: 0, pendingCount: 0, lessons: [] };
  const matchingLessons = classroomSummary.lessons.filter(item => item.subject === lesson.subject);

  app.innerHTML = `
    <section class="intro">
      <p class="eyebrow">${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
      <h1>${escapeHtml(greetingForNow(p.name))}! <span aria-hidden="true">✦</span></h1>
      <p>Your plan is here when you’re ready. One focused block at a time.</p>
    </section>

    <div class="subject-bar" aria-label="Your subjects">
      ${subjects.map(subj => `
        <button type="button" class="chip switch-subject ${subj === lesson.subject ? 'active' : ''}" data-subject="${escapeHtml(subj)}">
          ${escapeHtml(subj)}
        </button>
      `).join('')}
      <button type="button" class="text-button" id="manage-subjects">+ Manage subjects</button>
    </div>

    <div class="home-grid">
      <div>
        <section class="card goal-card">
          <div class="goal-top">
            <div>
              <p class="eyebrow">Today’s goal</p>
              <strong>${data.minutes} <span style="font-size:16px;font-weight:600">/ ${p.goal} min</span></strong>
            </div>
            <span class="tag mint">${goalPercent()}% done</span>
          </div>
          <div class="progress-track" role="progressbar" aria-label="Daily goal progress" aria-valuenow="${data.minutes}" aria-valuemin="0" aria-valuemax="${p.goal}">
            <div class="progress-fill" style="width:${goalPercent()}%"></div>
          </div>
          <p class="muted" style="margin:0">
            ${data.minutes >= p.goal
              ? 'You reached your goal today. Nice work.'
              : `${p.goal - data.minutes} minutes left in your flexible daily goal.`}
          </p>
        </section>

        ${hasLesson ? `
          <section class="card session-card">
            <div class="session-head">
              <div>
                <p class="eyebrow">${escapeHtml(lesson.subject)} · ${escapeHtml(lesson.level)}</p>
                <h2>${escapeHtml(lesson.title)}</h2>
                <p>${escapeHtml(lesson.topic)}</p>
              </div>
              <span class="tag lavender">15 min focus</span>
            </div>
            <div class="button-row" style="justify-content:flex-start">
              <button class="primary" type="button" id="start-focus">${focusInProgress ? 'Resume focus session' : 'Start a focus session'} <span aria-hidden="true">→</span></button>
              <button class="text-button" type="button" id="edit-lesson">${lesson.isCustom ? 'Edit custom lesson' : 'Customize lesson'}</button>
            </div>
          </section>

          <section class="card session-card">
            <div class="session-head">
              <div>
                <p class="eyebrow">Quick check</p>
                <h3>See what’s sticking</h3>
                <p>Three short questions on today’s topic. Mistakes are useful clues.</p>
              </div>
              <span class="tag mint">${lesson.questions.length} questions</span>
            </div>
            <button class="secondary" type="button" id="start-check">Take a quick check <span aria-hidden="true">→</span></button>
          </section>
        ` : `
          <section class="card session-card">
            <p class="eyebrow">${escapeHtml(lesson.subject)} · ${escapeHtml(lesson.level)}</p>
            <h2>Add your first topic</h2>
            <p>Create study notes and three check questions for ${escapeHtml(lesson.subject)} to start practising.</p>
            <button class="primary" type="button" id="edit-lesson">Add a lesson</button>
          </section>
        `}

        ${activeMemories.map(memory => `
          <section class="card session-card memory-reminder">
            <div class="session-head">
              <div>
                <p class="eyebrow">Gentle review · remembered from ${escapeHtml(formatShortDate(memory.lastSeenAt))}</p>
                <h3>${escapeHtml(memory.topic)}</h3>
                <p>${escapeHtml(memory.prompt)}</p>
                <p class="muted">Your earlier reasoning: ${escapeHtml(memory.reasoning)}</p>
              </div>
              <span class="tag peach">Ready to revisit</span>
            </div>
            <button class="peach-button review-memory" type="button" data-memory-id="${escapeHtml(memory.id)}">Review this topic</button>
          </section>
        `).join('')}

        ${matchingLessons.map(cl => `
          <section class="card session-card">
            <div class="session-head">
              <div>
                <p class="eyebrow">Classroom note · ${escapeHtml(cl.classroomName)}</p>
                <h3>${escapeHtml(cl.title)}</h3>
                ${cl.instructions ? `<p>${escapeHtml(cl.instructions)}</p>` : ''}
                <ul>${cl.notes.map(n => `<li>${escapeHtml(n)}</li>`).join('')}</ul>
              </div>
              <span class="tag mint">Teacher lesson</span>
            </div>
          </section>
        `).join('')}
      </div>

      <aside class="side-stack">
        <section class="card tip-card">
          <p class="eyebrow">A gentle reminder</p>
          <h3>Small steps count.</h3>
          <p>You’ve studied ${data.minutes} ${data.minutes === 1 ? 'minute' : 'minutes'} today. Ready for one more small step?</p>
        </section>

        <section class="card side-card">
          <p class="eyebrow">Your setup</p>
          <h3>${escapeHtml(p.level)} · ${escapeHtml(p.subject)}</h3>
          <p>Daily goal: ${p.goal} min · Language: ${escapeHtml(p.language)}</p>
          <button id="edit-profile" class="text-button" type="button" style="margin-top:8px">Edit my plan</button>
        </section>

        <section class="card side-card">
          <p class="eyebrow">Classroom</p>
          <h3>${classroomSummary.enrolledCount ? `${classroomSummary.enrolledCount} joined ${classroomSummary.enrolledCount === 1 ? 'classroom' : 'classrooms'}` : 'Join a classroom'}</h3>
          <p>${classroomSummary.pendingCount ? `${classroomSummary.pendingCount} pending ${classroomSummary.pendingCount === 1 ? 'activity' : 'activities'} waiting.` : 'Use a teacher join code to see classroom assignments and tests.'}</p>
          <a class="soft-button" href="student.html" style="margin-top:14px">Open classroom</a>
        </section>
      </aside>
    </div>
  `;

  document.querySelectorAll('.switch-subject').forEach(btn => {
    btn.onclick = async () => {
      if (btn.dataset.subject === lesson.subject) return;
      workspace = await apiJson('/api/student/active-subject', {
        method: 'PUT',
        body: JSON.stringify({ subject: btn.dataset.subject }),
      });
      hydrateFocusFromWorkspace();
      render();
    };
  });
  document.querySelector('#manage-subjects').onclick = () => { editingProfile = true; render(); };
  document.querySelector('#edit-profile').onclick = () => { editingProfile = true; render(); };
  document.querySelector('#edit-lesson')?.addEventListener('click', () => { editingLesson = true; render(); });
  if (hasLesson) {
    document.querySelector('#start-focus').onclick = focusInProgress ? resumeFocus : startFocus;
    document.querySelector('#start-check').onclick = () => startQuickCheck();
  }
  document.querySelectorAll('.review-memory').forEach(btn => {
    btn.onclick = () => startQuickCheck(btn.dataset.memoryId);
  });
}

function renderLessonEditor() {
  setNav('today');
  const lesson = workspace.lesson;
  const saved = workspace.profile.customLessons?.[`${lesson.level}|${lesson.subject}`];
  const field = (name, label, value = '') => `<label>${label}<input name="${name}" value="${escapeHtml(value)}" maxlength="250" required /></label>`;
  app.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Your lesson · ${escapeHtml(lesson.level)} · ${escapeHtml(lesson.subject)}</p>
      <h1>${saved ? 'Edit' : 'Create'} a study topic</h1>
      <p class="muted">Save your own study notes and three check questions to your account.</p>
      <form id="lesson-form" class="card setup-form">
        ${field('title', 'Topic name', saved?.title || '')}
        <label>Study notes (one per line)<textarea name="notes" rows="4" maxlength="1500" required placeholder="Write one note per line">${escapeHtml(saved?.notes?.join('\n') || '')}</textarea></label>
        ${[0, 1, 2].map(index => {
          const row = saved?.questions?.[index] || [];
          return `
            <fieldset class="lesson-question"><legend>Question ${index + 1}</legend>
              ${field('prompt' + index, 'Question', row[0] || '')}
              ${field('correct' + index, 'Correct answer', row[1] || '')}
              ${field('wrongA' + index, 'Alternative answer 1', row[2] || '')}
              ${field('wrongB' + index, 'Alternative answer 2', row[3] || '')}
              ${field('explain' + index, 'Explanation', row[4] || '')}
            </fieldset>
          `;
        }).join('')}
        <p id="lesson-error" class="form-error" role="alert"></p>
        <div class="button-row" style="justify-content:flex-start">
          <button class="primary" type="submit">Save lesson</button>
          <button class="soft-button" type="button" id="cancel-lesson">Cancel</button>
        </div>
      </form>
    </section>
  `;
  document.querySelector('#cancel-lesson').onclick = () => { editingLesson = false; render(); };
  document.querySelector('#lesson-form').onsubmit = async event => {
    event.preventDefault();
    const errEl = document.querySelector('#lesson-error');
    errEl.textContent = '';
    const fd = new FormData(event.currentTarget);
    const questions = [0, 1, 2].map(i => ['prompt', 'correct', 'wrongA', 'wrongB', 'explain'].map(k => fd.get(k + i).trim()));
    const title = fd.get('title').trim();
    const notes = fd.get('notes').split('\n').map(line => line.trim()).filter(Boolean);
    try {
      workspace = await apiJson('/api/student/custom-lesson', {
        method: 'PUT',
        body: JSON.stringify({ level: lesson.level, subject: lesson.subject, title, notes, questions }),
      });
      editingLesson = false;
      setNav('today');
      render();
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}

function startFocus() {
  if (focusInProgress) return resumeFocus();
  focusDuration = 15 * 60;
  secondsLeft = 15 * 60;
  focusInProgress = true;
  paused = false;
  setNav('focus');
  saveFocusDraft();
  render();
}

function resumeFocus() {
  paused = false;
  setNav('focus');
  render();
}

async function finishFocus() {
  clearInterval(focusTimer);
  const elapsedSeconds = Math.max(0, focusDuration - secondsLeft);
  focusInProgress = false;
  paused = false;
  secondsLeft = 15 * 60;
  try {
    workspace = await apiJson('/api/student/focus-complete', {
      method: 'POST',
      body: JSON.stringify({ dateKey: todayKey(), elapsedSeconds, completed: true }),
    });
  } catch {
    // Keep flowing into Quick Check even if transient save fails.
  }
  startQuickCheck();
}

function renderFocus() {
  clearInterval(focusTimer);
  const lesson = workspace.lesson;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  app.innerHTML = `
    <section class="focus-layout">
      <div class="focus-top">
        <button class="text-button" type="button" id="back-today">← Today</button>
        <span class="tag lavender">${escapeHtml(lesson.subject)} · Focus session</span>
      </div>
      <div class="card timer-card">
        <p class="eyebrow">${escapeHtml(lesson.title)}</p>
        <h1 style="font-size:30px">${escapeHtml(lesson.topic)}</h1>
        <div class="timer" role="timer" aria-live="off" aria-label="Time remaining">${mins}:${secs}</div>
        <p class="timer-caption">${paused ? 'Paused. Take a breath.' : 'One thing at a time.'}</p>
        <div class="focus-notes">
          <h3>A quick refresher</h3>
          <ul>${lesson.notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul>
        </div>
        <div class="button-row">
          <button class="soft-button" type="button" id="pause-focus">${paused ? 'Resume timer' : 'Pause'}</button>
          <button class="primary" type="button" id="finish-focus">Finish session</button>
        </div>
      </div>
    </section>
  `;
  document.querySelector('#back-today').onclick = async () => {
    clearInterval(focusTimer);
    paused = true;
    await saveFocusDraft();
    setNav('today');
    render();
  };
  document.querySelector('#pause-focus').onclick = () => {
    paused = !paused;
    saveFocusDraft();
    renderFocus();
  };
  document.querySelector('#finish-focus').onclick = finishFocus;
  focusTimer = setInterval(() => {
    if (paused) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
    if (secondsLeft && secondsLeft % 30 === 0) saveFocusDraft();
    if (secondsLeft === 0) {
      clearInterval(focusTimer);
      finishFocus();
    } else {
      const timerEl = document.querySelector('.timer');
      if (timerEl) {
        timerEl.textContent = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
      }
    }
  }, 1000);
}

function startQuickCheck(memoryId = null, reviewOnly = false, retake = false) {
  const lesson = workspace.lesson;
  if (!lesson.questions.length) return;
  const active = currentMemories().active;
  const priorityIds = memoryId ? [memoryId] : [];
  priorityIds.push(...active.map(m => m.id));
  const prioritizedQIds = [...new Set(priorityIds)]
    .map(id => active.find(m => m.id === id)?.questionId)
    .filter(Boolean);
  checkKind = reviewOnly ? 'review' : retake ? 'retake' : 'topic';
  const allIds = retake
    ? lesson.questions.map(q => q.id).reverse()
    : reviewOnly
      ? prioritizedQIds
      : [...prioritizedQIds, ...lesson.questions.map(q => q.id)];
  questionQueue = [...new Set(allIds)]
    .map(id => lesson.questions.findIndex(q => q.id === id))
    .filter(idx => idx >= 0);
  if (!questionQueue.length) return;
  questionIndex = 0;
  correctCount = 0;
  setNav('check');
  render();
}

function renderCheck() {
  const lesson = workspace.lesson;
  const q = lesson.questions[questionQueue[questionIndex]];
  const remembered = currentMemories().active.find(m => m.questionId === q.id);
  app.innerHTML = `
    <section class="check-wrap">
      <div class="focus-top">
        <button class="text-button" type="button" id="back-today">← Today</button>
        <span class="tag mint">${remembered ? 'A remembered topic · ' : ''}Question ${questionIndex + 1} of ${questionQueue.length}</span>
      </div>
      <div class="intro">
        <p class="eyebrow">Quick check · ${escapeHtml(lesson.title)}</p>
        <h1>What do you remember?</h1>
        <p>Take your time. This is just a chance to see what’s clear and what needs another look.</p>
      </div>
      <form id="question-form" class="card question">
        <p class="question-prompt">${escapeHtml(q.prompt)}</p>
        <div class="answers">
          ${q.options.map((opt, i) => `
            <label class="answer-option">
              <input type="radio" name="answer" value="${i}" required />
              <span>${escapeHtml(opt)}</span>
            </label>
          `).join('')}
        </div>
        <label style="margin-top:18px">Explain your answer in your own words <span class="muted" style="font-weight:400">(optional)</span>
          <textarea name="reasoning" rows="3" placeholder="A few words are enough"></textarea>
        </label>
        <div id="answer-feedback" aria-live="polite"></div>
        <button class="secondary question-submit" type="submit">Check answer</button>
      </form>
    </section>
  `;
  document.querySelector('#back-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#question-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const answer = Number(new FormData(form).get('answer'));
    const feedback = document.querySelector('#answer-feedback');
    const reasoning = String(new FormData(form).get('reasoning') || '').trim();

    const submitToBackend = async explanation => {
      const submitBtn = form.querySelector('.question-submit');
      submitBtn.disabled = true;
      try {
        const res = await apiJson('/api/student/check-answer', {
          method: 'POST',
          body: JSON.stringify({
            questionId: q.id,
            level: lesson.level,
            subject: lesson.subject,
            topic: q.topic,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.answer,
            selectedIndex: answer,
            explain: q.explain || '',
            reasoning: explanation,
          }),
        });
        workspace.memories = res.memories;
        if (workspace.storage) workspace.storage.geniffy = res.geniffy;
        updateStorageFooter();
        if (res.correct) correctCount += 1;

        const masteryNote = res.mastery?.mastered
          ? ' Nice work! You cleared a tricky concept after two steady reviews.'
          : '';
        feedback.innerHTML = `<div class="feedback ${res.correct ? 'good' : 'try'}">
          ${res.correct ? 'That’s right.' : 'Good catch—now we know what to practise.'} ${escapeHtml(q.explain)}${escapeHtml(masteryNote)}
        </div>`;
        form.querySelectorAll('input, textarea').forEach(el => { el.disabled = true; });
        submitBtn.textContent = questionIndex + 1 === questionQueue.length ? 'Finish check-in' : 'Next question';
        submitBtn.type = 'button';
        submitBtn.disabled = false;
        submitBtn.onclick = advanceQuestion;
      } catch (err) {
        feedback.innerHTML = `<div class="feedback try">${escapeHtml(err.message)}</div>`;
        submitBtn.disabled = false;
      }
    };

    if (answer !== q.answer && !reasoning) {
      const submitBtn = form.querySelector('.question-submit');
      submitBtn.type = 'button';
      submitBtn.disabled = true;
      feedback.innerHTML = `
        <div class="feedback try">
          <strong>What made that answer feel right?</strong>
          <p style="margin:6px 0 12px">A short note helps us remember the gap without guessing. If you’re unsure, you can say so.</p>
          <label for="follow-up-reason">Your reasoning</label>
          <textarea id="follow-up-reason" rows="2" placeholder="I chose it because…"></textarea>
          <div class="button-row" style="justify-content:flex-start;margin-top:10px">
            <button class="soft-button" type="button" id="not-sure">I’m not sure yet</button>
            <button class="secondary" type="button" id="save-follow-up">Continue</button>
          </div>
        </div>
      `;
      document.querySelector('#not-sure').onclick = () => submitToBackend('I’m not sure yet.');
      document.querySelector('#save-follow-up').onclick = () => {
        const followup = document.querySelector('#follow-up-reason').value.trim();
        if (!followup) {
          document.querySelector('#follow-up-reason').focus();
          return;
        }
        submitToBackend(followup);
      };
      return;
    }

    submitToBackend(reasoning);
  });
}

async function advanceQuestion() {
  if (questionIndex + 1 < questionQueue.length) {
    questionIndex += 1;
    render();
    return;
  }
  const lesson = workspace.lesson;
  try {
    workspace = await apiJson('/api/student/checks', {
      method: 'POST',
      body: JSON.stringify({
        date: todayKey(),
        level: lesson.level,
        subject: lesson.subject,
        kind: checkKind,
        correct: correctCount,
        total: questionQueue.length,
      }),
    });
  } catch {
    // Still show result view.
  }
  setNav('result');
  render();
}

function renderResult() {
  app.innerHTML = `
    <section class="setup-wrap">
      <div class="card empty-state">
        <div class="result-icon">${correctCount === questionQueue.length ? '🌿' : '✨'}</div>
        <p class="eyebrow">Check-in complete</p>
        <h1>${correctCount === questionQueue.length ? 'You’ve got this topic.' : 'You showed up and practised.'}</h1>
        <p class="muted">You answered ${correctCount} of ${questionQueue.length} correctly. Every check-in helps you notice what to practise next.</p>
        <div class="button-row">
          <button class="primary" type="button" id="go-today">Back to today</button>
          <button class="soft-button" type="button" id="see-progress">View progress</button>
        </div>
      </div>
    </section>
  `;
  document.querySelector('#go-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#see-progress').onclick = () => { setNav('progress'); render(); };
}

function renderProgress() {
  const p = workspace.profile;
  const lesson = workspace.lesson;
  const sessions = Object.values(p.days || {}).reduce((sum, d) => sum + Number(d.sessions || 0), 0);
  const minutes = Number(p.totalMinutes || 0);
  const checks = (p.checks || []).length;
  const mem = currentMemories();

  const memoryCard = memory => `
    <article class="memory-item">
      <div style="flex:1">
        <span class="tag ${memory.masteredAt ? 'mint' : 'peach'}">${memory.masteredAt ? 'Improving' : 'To review'}</span>
        <span class="muted" style="font-size:12px;margin-left:8px">${escapeHtml(memory.subject)} · ${escapeHtml(memory.level)}</span>
        <h3 style="margin:12px 0 6px">${escapeHtml(memory.topic)}</h3>
        <p>${escapeHtml(memory.prompt)}</p>
        <p class="muted">Your answer: ${escapeHtml(memory.lastAnswer || '—')} · Your note: ${escapeHtml(memory.reasoning || 'No note yet.')}</p>
        ${editingMemoryId === memory.id ? `
          <textarea class="memory-edit" data-memory-note="${escapeHtml(memory.id)}" rows="3">${escapeHtml(memory.reasoning || '')}</textarea>
          <div class="button-row" style="justify-content:flex-start;margin-top:8px">
            <button class="soft-button save-memory" type="button" data-memory-id="${escapeHtml(memory.id)}">Save note</button>
            <button class="text-button cancel-memory" type="button">Cancel</button>
          </div>
        ` : ''}
      </div>
      <div class="memory-actions">
        ${!memory.masteredAt && memory.subject === lesson.subject ? `<button class="text-button review-saved-memory" type="button" data-memory-id="${escapeHtml(memory.id)}">Review</button>` : ''}
        <button class="text-button correct-memory" type="button" data-memory-id="${escapeHtml(memory.id)}">Correct</button>
        <button class="text-button forget-memory" type="button" data-memory-id="${escapeHtml(memory.id)}">Forget</button>
      </div>
    </article>
  `;

  app.innerHTML = `
    <section class="intro">
      <p class="eyebrow">Your progress</p>
      <h1>Look how far you’ve come.</h1>
      <p>This space is just for you. Progress is personal, and every session counts.</p>
    </section>

    <div class="home-grid">
      <section class="card">
        <p class="eyebrow">Your learning so far</p>
        <div class="progress-list">
          <div class="progress-item"><div><strong>Focus sessions</strong><p>Time you’ve made for learning</p></div><span class="tag mint">${sessions}</span></div>
          <div class="progress-item"><div><strong>Study time</strong><p>A little adds up</p></div><span class="tag lavender">${minutes} min</span></div>
          <div class="progress-item"><div><strong>Quick check-ins</strong><p>Practice makes learning stick</p></div><span class="tag mint">${checks}</span></div>
        </div>
      </section>
      <aside class="card tip-card">
        <p class="eyebrow">Current focus topic</p>
        <h3>${escapeHtml(lesson.title)}</h3>
        <p>${escapeHtml(lesson.topic)}. Keep practising at your own pace.</p>
        ${lesson.questions.length ? '<button class="peach-button" type="button" id="review-topic" style="margin-top:17px">Start a focus session</button>' : ''}
      </aside>
    </div>

    <section class="card memory-panel">
      <div class="session-head">
        <div>
          <p class="eyebrow">Memory transparency</p>
          <h2>Remembered topics</h2>
          <p class="muted">You can review, correct, or forget anything LockIN remembers about your learning.</p>
        </div>
        <span class="tag peach">${mem.allActive.length} active</span>
      </div>
      ${mem.allActive.length
        ? `<div class="progress-list">${mem.allActive.map(memoryCard).join('')}</div>`
        : '<div class="empty-memory">No active learning gaps. When a question trips you up, it appears here for gentle review.</div>'}
      ${mem.allMastered.length ? `<h3 style="margin-top:26px">Topics improving</h3><div class="progress-list">${mem.allMastered.map(memoryCard).join('')}</div>` : ''}
    </section>
  `;

  document.querySelector('#review-topic')?.addEventListener('click', () => startFocus());
  document.querySelectorAll('.review-saved-memory').forEach(btn => {
    btn.onclick = () => startQuickCheck(btn.dataset.memoryId);
  });
  document.querySelectorAll('.correct-memory').forEach(btn => {
    btn.onclick = () => { editingMemoryId = btn.dataset.memoryId; render(); };
  });
  document.querySelectorAll('.cancel-memory').forEach(btn => {
    btn.onclick = () => { editingMemoryId = null; render(); };
  });
  document.querySelectorAll('.save-memory').forEach(btn => {
    btn.onclick = async () => {
      const note = document.querySelector(`[data-memory-note="${CSS.escape(btn.dataset.memoryId)}"]`).value;
      const res = await apiJson(`/api/student/memories/${encodeURIComponent(btn.dataset.memoryId)}`, {
        method: 'PUT',
        body: JSON.stringify({ reasoning: note }),
      });
      workspace.memories = res.memories;
      if (workspace.storage) workspace.storage.geniffy = res.geniffy;
      editingMemoryId = null;
      updateStorageFooter();
      render();
    };
  });
  document.querySelectorAll('.forget-memory').forEach(btn => {
    btn.onclick = async () => {
      const res = await apiJson(`/api/student/memories/${encodeURIComponent(btn.dataset.memoryId)}`, {
        method: 'DELETE',
      });
      workspace.memories = res.memories;
      if (workspace.storage) workspace.storage.geniffy = res.geniffy;
      updateStorageFooter();
      render();
    };
  });
}

function renderTests() {
  const lesson = workspace.lesson;
  const gaps = currentMemories().active;
  const count = lesson.questions.length;
  const last = [...(workspace.profile.checks || [])].reverse().find(
    c => c.level === lesson.level && c.subject === lesson.subject
  );
  const classroomSummary = workspace.classroomSummary || { enrolledCount: 0, pendingCount: 0 };

  app.innerHTML = `
    <section class="intro">
      <p class="eyebrow">Practice tests</p>
      <h1>Choose what to practise.</h1>
      <p>Suggestions for ${escapeHtml(lesson.level)} · ${escapeHtml(lesson.subject)}.</p>
    </section>
    <div class="progress-list">
      ${count ? `
        <section class="card session-card">
          <p class="eyebrow">${gaps.length ? 'Topic practice' : 'Recommended starting point'}</p>
          <h2>${escapeHtml(lesson.title)} practice check</h2>
          <p>Practise ${count} questions on this topic. Allow about ${count * 2} minutes.</p>
          <button class="primary" type="button" id="topic-test">Start practice check</button>
        </section>
      ` : `
        <section class="card">
          <h2>Add a lesson first</h2>
          <p>Create a topic and questions in Today to unlock practice checks for ${escapeHtml(lesson.subject)}.</p>
          <button class="primary" type="button" id="edit-lesson">Add a lesson</button>
        </section>
      `}

      ${gaps.length ? `
        <section class="card session-card memory-reminder">
          <p class="eyebrow">Recommended next</p>
          <h2>Review your missed questions</h2>
          <p>Practise ${gaps.length} remembered ${gaps.length === 1 ? 'question' : 'questions'} before your next full check.</p>
          <button class="peach-button" type="button" id="review-test">Start focused review</button>
        </section>
      ` : ''}

      ${count && last && !gaps.length ? `
        <section class="card session-card">
          <p class="eyebrow">Suggested follow up</p>
          <h2>Recall retake</h2>
          <p>Last check was ${last.correct} of ${last.total}. Try the questions in reverse order to strengthen recall.</p>
          <button class="secondary" type="button" id="retake-test">Start recall retake</button>
        </section>
      ` : ''}

      <section class="card session-card">
        <p class="eyebrow">Teacher-assigned tests</p>
        <h2>Classroom tests and assignments</h2>
        <p>${classroomSummary.enrolledCount ? `You are enrolled in ${classroomSummary.enrolledCount} ${classroomSummary.enrolledCount === 1 ? 'classroom' : 'classrooms'} (${classroomSummary.pendingCount} pending).` : 'Join a classroom with your teacher’s code to view assigned tests.'}</p>
        <a class="soft-button" href="student.html">Open classroom</a>
      </section>
    </div>
  `;

  document.querySelector('#topic-test')?.addEventListener('click', () => startQuickCheck());
  document.querySelector('#review-test')?.addEventListener('click', () => startQuickCheck(null, true));
  document.querySelector('#retake-test')?.addEventListener('click', () => startQuickCheck(null, false, true));
  document.querySelector('#edit-lesson')?.addEventListener('click', () => { editingLesson = true; render(); });
}

function render() {
  if (!workspace) return renderAuth();
  profileButton.hidden = false;
  if (editingProfile) return renderProfileEdit();
  if (editingLesson) return renderLessonEditor();
  if (activeView === 'focus') return renderFocus();
  if (activeView === 'check') return renderCheck();
  if (activeView === 'result') return renderResult();
  if (activeView === 'progress') return renderProgress();
  if (activeView === 'tests') return renderTests();
  setNav('today');
  renderToday();
}

navButtons.forEach(button => {
  button.addEventListener('click', () => {
    if (!workspace) return;
    editingProfile = false;
    editingLesson = false;
    setNav(button.dataset.view);
    render();
  });
});

pageLinks.forEach(link => {
  link.addEventListener('click', async event => {
    if (activeView === 'focus' && focusInProgress) {
      event.preventDefault();
      clearInterval(focusTimer);
      paused = true;
      await saveFocusDraft();
      location.href = link.href;
    }
  });
});

profileButton.addEventListener('click', () => {
  if (!workspace) return;
  if (activeView === 'focus') {
    clearInterval(focusTimer);
    paused = true;
    saveFocusDraft();
    setNav('today');
  }
  editingLesson = false;
  editingProfile = true;
  render();
});

document.querySelector('#retry-memory').addEventListener('click', async () => {
  if (!workspace) return;
  const res = await apiJson('/api/student/memories/sync-geniffy', { method: 'POST' });
  workspace.memories = res.memories;
  if (workspace.storage) workspace.storage.geniffy = res.geniffy;
  updateStorageFooter();
});

window.addEventListener('pagehide', () => {
  if (focusInProgress) saveFocusDraft();
});

init();
