import { StudentMemoryStore } from './memory-store.js';
import { GeniffyMemorySync } from './memory-sync.js';
import { ProgressSync } from './progress-sync.js';
import { demoClass } from './demo-class.js';
import { CLASS_LEVELS, subjectsFor, lessonFor } from './curriculum.js';

const app = document.querySelector('#app');
const profileButton = document.querySelector('#profile-button');
const navButtons = [...document.querySelectorAll('.nav-link')];
const STORE_KEY = 'lockin.v1';


let state = readState();
let lesson = lessonFor(state.profile);
const memoryStore = new StudentMemoryStore(state);
const progressSync = new ProgressSync(state, persistLocal, updateProgressStatus);
const memorySync = new GeniffyMemorySync(memoryStore, saveState, updateMemoryStatus);
let activeView = new URLSearchParams(location.search).get('view') === 'insights' ? 'teacher' : 'today';
let focusTimer = null;
let secondsLeft = 15 * 60;
let paused = false;
let questionIndex = 0;
let correctCount = 0;
let checkKind = 'topic';
let questionQueue = lesson.questions.map((_, index) => index);
let editingProfile = false;
let creatingProfile = false;
let editingLesson = false;
let profileLoading = false;
let editingMemoryId = null;
let focusInProgress = false;

function readState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE_KEY)) || {};
    const next = { profile: null, otherProfiles: [], days: {}, checks: [], memorySpaces: {}, ...stored };
    if (next.profile && !next.profile.id) next.profile.id = `student-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (next.profile) {
      next.profile.days ||= next.days;
      next.profile.checks ||= next.checks;
      Object.values(next.profile.days).forEach(day => {
        if (day.seconds == null) day.seconds = (day.minutes || 0) * 60;
      });
    }
    return next;
  } catch { return { profile: null, otherProfiles: [], days: {}, checks: [], memorySpaces: {} }; }
}
function persistLocal() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function saveState() { persistLocal(); progressSync.capture(); }
function updateProgressStatus(mode) {
  const messages = {
    loading: 'Loading saved progress…',
    saved: 'Progress saved to the database.',
    pending: 'Progress is saved in this browser and waiting to sync.',
    conflict: 'Progress has changed elsewhere. Choose which copy to keep.',
  };
  document.querySelector('#progress-storage-status').textContent = messages[mode];
  document.querySelector('#retry-progress').hidden = mode !== 'pending';
  document.querySelector('#progress-conflict').hidden = mode !== 'conflict';
}
function updateMemoryStatus(mode) {
  const messages = {
    loading: 'Loading learning memory…',
    local: 'Demo memory stays in this browser.',
    geniffy: 'Learning memory is connected to Geniffy.',
    error: 'Geniffy is unavailable. Changes are kept in this browser until sync succeeds.',
  };
  document.querySelector('#memory-status').textContent = messages[mode];
  document.querySelector('#retry-memory').hidden = mode !== 'error';
}
async function openProfileMemory() {
  profileLoading = true;
  app.innerHTML = '<p class="muted">Loading your learning memory…</p>';
  await progressSync.load(activeStudentId());
  await progressSync.migrateProfiles();
  await memorySync.load(activeStudentId());
  focusInProgress = Boolean(state.profile?.focusDraft);
  secondsLeft = focusInProgress ? Math.max(1, Math.min(900, state.profile.focusDraft.secondsLeft || 900)) : 900;
  paused = focusInProgress;
  profileLoading = false;
  render();
}
function todayKey() { return new Date().toLocaleDateString('en-CA'); }
function activeStudentId() { return state.profile?.id || null; }
function todayData() {
  const key = todayKey();
  state.profile.days ||= {};
  state.profile.days[key] ||= { seconds: 0, minutes: 0, sessions: 0 };
  const day = state.profile.days[key];
  day.seconds ??= (day.minutes || 0) * 60;
  day.minutes = Math.floor(day.seconds / 60);
  return day;
}
function goalPercent() { return Math.min(100, Math.round((todayData().minutes / state.profile.goal) * 100)); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function setNav(view) {
  if (activeView === 'focus' && view !== 'focus') {
    clearInterval(focusTimer);
    paused = true;
    saveFocusDraft();
  }
  activeView = view;
  navButtons.forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
    if (button.dataset.view === view) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    button.disabled = view === 'focus';
  });
}
function render() {
  lesson = lessonFor(state.profile);
  if (!state.profile || editingProfile || creatingProfile) return renderSetup();
  if (editingLesson) return renderLessonEditor();
  if (activeView === 'focus') return renderFocus();
  if (activeView === 'check') return renderCheck();
  if (activeView === 'result') return renderResult();
  if (activeView === 'progress') return renderProgress();
  if (activeView === 'tests') return renderTests();
  if (activeView === 'teacher') return renderTeacher();
  setNav('today');
  renderToday();
}

function renderSetup() {
  const previous = state.profile;
  const isAdding = creatingProfile && Boolean(previous);
  const isEditing = editingProfile && Boolean(previous) && !isAdding;
  const selectedLevel = isEditing && CLASS_LEVELS.includes(previous.level) ? previous.level : 'Class 10';
  const available = subjectsFor(selectedLevel);
  const selectedSubject = isEditing ? previous.subject : 'Mathematics';
  const isCustom = !available.includes(selectedSubject);
  const subjectOptions = (level, selected) => subjectsFor(level).map(subject =>
    `<option value="${escapeHtml(subject)}" ${subject === selected ? 'selected' : ''}>${escapeHtml(subject)}</option>`
  ).join('') + `<option value="__other__" ${selected === '__other__' ? 'selected' : ''}>Other subject</option>`;
  setNav('today');
  app.innerHTML = `<section class="setup-wrap">
    <p class="eyebrow">A little space to focus</p><h1>${isAdding ? 'Set up another learner.' : 'Let’s make studying feel manageable.'}</h1>
    <p class="muted">A few quick details help shape your daily plan. You can change these any time.</p>
    <form id="setup-form" class="card setup-form">
      <label>Your name<input name="name" autocomplete="given-name" placeholder="e.g. Aarav" required maxlength="40" value="${isEditing ? escapeHtml(previous.name) : ''}" /></label>
      <label>Class<select name="level">${CLASS_LEVELS.map(level => `<option ${level === selectedLevel ? 'selected' : ''}>${level}</option>`).join('')}</select></label>
      <label>Subject<select name="subject">${subjectOptions(selectedLevel, isCustom ? '__other__' : selectedSubject)}</select></label>
      <label id="custom-subject-label" ${isCustom ? '' : 'hidden'}>Subject name<input name="customSubject" maxlength="60" value="${isCustom ? escapeHtml(selectedSubject) : ''}" ${isCustom ? 'required' : 'disabled'} /></label>
      <div class="scope-note"><strong>Classes 5–12</strong><p>Choose a starter subject or add your own. You can change these settings later.</p></div>
      <fieldset style="border:0;padding:0;margin:0"><legend style="font-size:13px;font-weight:700;margin-bottom:9px">Daily study goal</legend>
        <div class="choice-row">${[15, 30, 45].map((n, i) => `<label class="choice"><input type="radio" name="goal" value="${n}" ${isEditing ? (previous.goal === n ? 'checked' : '') : (i === 1 ? 'checked' : '')}><span>${n} min</span></label>`).join('')}</div>
      </fieldset>
      <button class="primary" type="submit">${isEditing ? 'Save my plan' : 'Set up my plan'} <span aria-hidden="true">→</span></button>
      ${isEditing || isAdding ? '<button class="text-button" type="button" id="cancel-profile">Cancel</button>' : ''}
    </form>
    ${isEditing ? `<section class="card learner-switch"><h2>Profiles on this browser</h2><p class="muted">Each learner has a separate study plan and memory.</p>
      <div class="button-row"><button class="soft-button" id="add-learner">Add another learner</button>
      ${(state.otherProfiles || []).map(profile => `<button class="soft-button switch-learner" data-id="${escapeHtml(profile.id)}">Switch to ${escapeHtml(profile.name)}</button>`).join('')}</div></section>` : ''}
  </section>`;
  const setupForm = document.querySelector('#setup-form');
  const levelSelect = setupForm.elements.level;
  const subjectSelect = setupForm.elements.subject;
  const customInput = setupForm.elements.customSubject;
  const updateCustom = () => {
    const custom = subjectSelect.value === '__other__';
    document.querySelector('#custom-subject-label').hidden = !custom;
    customInput.disabled = !custom;
    customInput.required = custom;
  };
  levelSelect.onchange = () => {
    const old = subjectSelect.value;
    const next = subjectsFor(levelSelect.value).includes(old) || old === '__other__' ? old : 'Mathematics';
    subjectSelect.innerHTML = subjectOptions(levelSelect.value, next);
    updateCustom();
  };
  subjectSelect.onchange = updateCustom;
  updateCustom();
  if (isEditing || isAdding) document.querySelector('#cancel-profile').onclick = () => {
    editingProfile = isAdding; creatingProfile = false; render();
  };
  if (isEditing) {
    document.querySelector('#add-learner').onclick = () => { creatingProfile = true; editingProfile = false; render(); };
    document.querySelectorAll('.switch-learner').forEach(button => button.onclick = () => switchLearner(button.dataset.id));
  }
  document.querySelector('#setup-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const level = form.get('level');
    const subject = (form.get('subject') === '__other__' ? form.get('customSubject') : form.get('subject')).trim();
    if (!subject) return;
    if (isAdding) {
      profileLoading = true;
      app.innerHTML = '<p class="muted">Setting up the learner…</p>';
      await memorySync.work;
      saveOpenFocus();
      state.otherProfiles ||= [];
      state.otherProfiles.push(previous);
    }
    if (isEditing && (previous.level !== level || previous.subject !== subject)) saveOpenFocus();
    state.profile = { ...(isEditing ? previous : {}), id: isEditing ? previous.id : `student-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: form.get('name').trim(), level, subject, goal: Number(form.get('goal')), days: isEditing ? previous.days : {}, checks: isEditing ? previous.checks : [] };
    editingProfile = false; creatingProfile = false; saveState();
    if (isEditing) render();
    else await openProfileMemory();
  });
}

async function switchLearner(id) {
  const next = (state.otherProfiles || []).find(profile => profile.id === id);
  if (!next) return;
  profileLoading = true;
  app.innerHTML = '<p class="muted">Switching learner…</p>';
  await memorySync.work;
  saveOpenFocus();
  state.otherProfiles = state.otherProfiles.filter(profile => profile.id !== id);
  state.otherProfiles.push(state.profile);
  state.profile = next;
  editingProfile = false; creatingProfile = false;
  setNav('today'); saveState();
  await openProfileMemory();
}

function renderToday() {
  const data = todayData();
  const activeMemories = currentMemories().active;
  const hasLesson = lesson.questions.length > 0;
  const custom = !subjectsFor(lesson.level).includes(lesson.subject);
  const firstName = escapeHtml(state.profile.name.split(/\s+/)[0]);
  app.innerHTML = `<section class="intro"><p class="eyebrow">${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
      <h1>Good to see you, ${firstName} <span aria-hidden="true">✦</span></h1><p>Your plan is here when you’re ready. One focused session is a good start.</p></section>
    <div class="home-grid"><div>
      <section class="card goal-card"><div class="goal-top"><div><p class="eyebrow">Today’s goal</p><strong>${data.minutes} <span style="font-size:16px;font-weight:600">/ ${state.profile.goal} min</span></strong></div><span class="tag mint">${goalPercent()}% done</span></div>
        <div class="progress-track" role="progressbar" aria-label="Daily goal progress" aria-valuenow="${data.minutes}" aria-valuemin="0" aria-valuemax="${state.profile.goal}"><div class="progress-fill" style="width:${goalPercent()}%"></div></div><p class="muted" style="margin:0">${data.minutes >= state.profile.goal ? 'You reached your goal today. Nice work.' : `${state.profile.goal - data.minutes} minutes left in your flexible daily goal.`}</p></section>
      ${hasLesson ? `<section class="card session-card"><div class="session-head"><div><p class="eyebrow">${escapeHtml(lesson.subject)} · ${escapeHtml(lesson.level)}</p><h2>${escapeHtml(lesson.title)}</h2><p>${escapeHtml(lesson.topic)}</p></div><span class="tag">15 min focus</span></div>
        <button class="primary" id="start-focus">${focusInProgress ? 'Resume focus session' : 'Start a focus session'} <span aria-hidden="true">→</span></button></section>
      <section class="card session-card"><div class="session-head"><div><p class="eyebrow">Quick check</p><h3>See what’s sticking</h3><p>Three short questions on today’s topic. Mistakes are useful clues.</p></div><span class="tag mint">3 questions</span></div>
        <button class="secondary" id="start-check">Take a quick check <span aria-hidden="true">→</span></button></section>` : `<section class="card session-card"><h2>Add your first topic</h2><p>Create notes and three questions for this subject to start practising.</p><button class="primary" id="edit-lesson">Add a lesson</button></section>`}
      ${custom && hasLesson ? '<button class="text-button" id="edit-lesson">Edit your lesson</button>' : ''}
      ${activeMemories.map(memory => `<section class="card session-card memory-reminder"><div class="session-head"><div><p class="eyebrow">Gentle review · remembered for you</p><h3>${escapeHtml(memory.topic)}</h3><p>${escapeHtml(memory.prompt)}</p><p class="muted">From your earlier answer: ${escapeHtml(memory.reasoning)}</p></div><span class="tag">Ready to revisit</span></div><button class="secondary review-memory" data-memory-id="${escapeHtml(memory.id)}">Review this topic</button></section>`).join('')}
    </div><aside class="side-stack">
      <section class="card tip-card"><p class="eyebrow">A gentle reminder</p><h3>Small steps count.</h3><p>You’ve studied ${data.minutes} ${data.minutes === 1 ? 'minute' : 'minutes'} today. Ready for one more small step?</p></section>
      <section class="card side-card"><p class="eyebrow">Your setup</p><h3>${escapeHtml(lesson.level)} · ${escapeHtml(lesson.subject)}</h3><p>Daily goal: ${state.profile.goal} minutes</p><button id="edit-profile" class="text-button">Edit my plan</button></section>
    </aside></div>`;
  if (hasLesson) {
    document.querySelector('#start-focus').onclick = focusInProgress ? resumeFocus : startFocus;
    document.querySelector('#start-check').onclick = () => startQuickCheck();
  }
  document.querySelector('#edit-lesson')?.addEventListener('click', () => { editingLesson = true; render(); });
  document.querySelectorAll('.review-memory').forEach(button => button.onclick = () => startQuickCheck(button.dataset.memoryId));
  document.querySelector('#edit-profile').onclick = () => { editingProfile = true; render(); };
}

function currentMemories() {
  const all = memoryStore.list(activeStudentId());
  const ids = new Set(lesson.questions.map(question => question.id));
  return {
    active: all.active.filter(memory => ids.has(memory.questionId)),
    mastered: all.mastered.filter(memory => ids.has(memory.questionId)),
  };
}
function renderTests() {
  const gaps = currentMemories().active;
  const count = lesson.questions.length;
  const last = [...(state.profile.checks || [])].reverse().find(check =>
    check.level === lesson.level && check.subject === lesson.subject
  );
  app.innerHTML = `<section class="intro"><p class="eyebrow">Practice tests</p><h1>Choose what to practise.</h1>
    <p>Suggestions for ${escapeHtml(lesson.level)} · ${escapeHtml(lesson.subject)}.</p></section>
    <div class="progress-list">
      ${count ? `<section class="card session-card"><p class="eyebrow">${gaps.length ? 'Topic practice' : 'Recommended starting point'}</p>
        <h2>${escapeHtml(lesson.title)} practice test</h2><p>Check the starter topic with ${count} questions. Allow about ${count * 2} minutes.</p>
        <button class="primary" id="topic-test">Start practice test</button></section>` :
        `<section class="card"><h2>Add a lesson first</h2><p>Create a starter topic and questions to get test suggestions.</p><button class="primary" id="edit-lesson">Add a lesson</button></section>`}
      ${gaps.length ? `<section class="card session-card"><p class="eyebrow">Recommended next</p><h2>Review your missed questions</h2>
        <p>Practise ${gaps.length} saved ${gaps.length === 1 ? 'question' : 'questions'} before the next topic test.</p>
        <button class="secondary" id="review-test">Start focused review</button></section>` : ''}
      ${count && last && !gaps.length ? `<section class="card session-card"><p class="eyebrow">Suggested follow up</p><h2>Recall retake</h2>
        <p>Last check was ${last.correct} of ${last.total}. Return after a break to try the same questions in reverse order.</p>
        <button class="secondary" id="retake-test">Start recall retake</button></section>` : ''}
    </div>`;
  document.querySelector('#topic-test')?.addEventListener('click', () => startQuickCheck());
  document.querySelector('#review-test')?.addEventListener('click', () => startQuickCheck(null, true));
  document.querySelector('#retake-test')?.addEventListener('click', () => startQuickCheck(null, false, true));
  document.querySelector('#edit-lesson')?.addEventListener('click', () => { editingLesson = true; render(); });
}

function renderLessonEditor() {
  setNav('today');
  const saved = state.profile.customLessons?.[lesson.level + '|' + lesson.subject];
  const field = (name, label, value = '') => `<label>${label}<input name="${name}" value="${escapeHtml(value)}" maxlength="250" required /></label>`;
  app.innerHTML = `<section class="setup-wrap"><p class="eyebrow">Your lesson</p><h1>${saved ? 'Edit' : 'Add'} a starter topic</h1>
    <p class="muted">Create a lesson and three multiple choice questions for ${escapeHtml(lesson.subject)}.</p>
    <form id="lesson-form" class="card setup-form">
      ${field('title', 'Topic name', saved?.title)}
      <label>Study notes<textarea name="notes" rows="4" maxlength="1500" required placeholder="Write one note per line">${escapeHtml(saved?.notes?.join('\n') || '')}</textarea></label>
      ${[0, 1, 2].map(index => {
        const row = saved?.questions?.[index] || [];
        return `<fieldset class="lesson-question"><legend>Question ${index + 1}</legend>
          ${field('prompt' + index, 'Question', row[0])}
          ${field('correct' + index, 'Correct answer', row[1])}
          ${field('wrongA' + index, 'Alternative answer 1', row[2])}
          ${field('wrongB' + index, 'Alternative answer 2', row[3])}
          ${field('explain' + index, 'Explanation', row[4])}
        </fieldset>`;
      }).join('')}
      <p id="lesson-error" role="alert"></p>
      <button class="primary" type="submit">Save lesson</button>
      <button class="text-button" type="button" id="cancel-lesson">Cancel</button>
    </form></section>`;
  document.querySelector('#cancel-lesson').onclick = () => { editingLesson = false; render(); };
  document.querySelector('#lesson-form').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const questions = [0, 1, 2].map(index => ['prompt', 'correct', 'wrongA', 'wrongB', 'explain'].map(key => form.get(key + index).trim()));
    if (questions.some(row => row.some(value => !value) || new Set(row.slice(1, 4).map(value => value.toLowerCase())).size !== 3)) {
      document.querySelector('#lesson-error').textContent = 'Fill every field and use three different answers for each question.';
      return;
    }
    const title = form.get('title').trim();
    const notes = form.get('notes').split('\n').map(note => note.trim()).filter(Boolean);
    if (!title || !notes.length) {
      document.querySelector('#lesson-error').textContent = 'Add a topic name and at least one study note.';
      return;
    }
    state.profile.customLessons ||= {};
    state.profile.customLessons[lesson.level + '|' + lesson.subject] = { title, notes, questions };
    editingLesson = false; saveState(); setNav('today'); render();
  };
}
function startQuickCheck(memoryId = null, reviewOnly = false, retake = false) {
  if (!lesson.questions.length) return;
  const active = currentMemories().active;
  const priorityIds = memoryId ? [memoryId] : [];
  priorityIds.push(...active.map(memory => memory.id));
  const prioritized = [...new Set(priorityIds)].map(id => active.find(memory => memory.id === id)?.questionId).filter(Boolean);
  checkKind = reviewOnly ? 'review' : retake ? 'retake' : 'topic';
  const allIds = retake ? lesson.questions.map(question => question.id).reverse()
    : reviewOnly ? prioritized : [...prioritized, ...lesson.questions.map(question => question.id)];
  questionQueue = [...new Set(allIds)].map(id => lesson.questions.findIndex(question => question.id === id)).filter(index => index >= 0);
  if (!questionQueue.length) return;
  questionIndex = 0; correctCount = 0; setNav('check'); render();
}
function saveFocusDraft() {
  if (!focusInProgress) return;
  state.profile.focusDraft = { secondsLeft };
  saveState();
}
function startFocus() {
  if (focusInProgress) return resumeFocus();
  secondsLeft = 15 * 60; focusInProgress = true; paused = false;
  setNav('focus'); saveFocusDraft(); render();
}
function resumeFocus() { paused = false; setNav('focus'); render(); }
function renderFocus() {
  clearInterval(focusTimer);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  app.innerHTML = `<section class="focus-layout"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag">Focus session</span></div>
    <div class="card timer-card"><p class="eyebrow">${escapeHtml(lesson.title)}</p><h1 style="font-size:30px">${escapeHtml(lesson.topic)}</h1><div class="timer" role="timer" aria-live="off" aria-label="Time remaining">${mins}:${secs}</div><p class="timer-caption">${paused ? 'Paused. Take a breath.' : 'One thing at a time.'}</p>
    <div class="focus-notes"><h3>A quick refresher</h3><ul>${lesson.notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul></div>
    <div class="button-row"><button class="soft-button" id="pause-focus">${paused ? 'Resume timer' : 'Pause'}</button><button class="primary" id="finish-focus">Finish session</button></div></div></section>`;
  document.querySelector('#back-today').onclick = () => { clearInterval(focusTimer); paused = true; setNav('today'); render(); };
  document.querySelector('#pause-focus').onclick = () => { paused = !paused; saveFocusDraft(); render(); };
  document.querySelector('#finish-focus').onclick = finishFocus;
  focusTimer = setInterval(() => {
    if (paused) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
    if (secondsLeft && secondsLeft % 30 === 0) saveFocusDraft();
    if (secondsLeft === 0) { clearInterval(focusTimer); finishFocus(); }
    else { const timer = document.querySelector('.timer'); if (timer) timer.textContent = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`; }
  }, 1000);
}
function saveOpenFocus(completed = false) {
  if (!focusInProgress) return;
  clearInterval(focusTimer);
  const elapsedSeconds = 15 * 60 - secondsLeft;
  const day = todayData();
  day.seconds += elapsedSeconds;
  day.minutes = Math.floor(day.seconds / 60);
  if (elapsedSeconds || completed) day.sessions += 1;
  delete state.profile.focusDraft;
  focusInProgress = false; secondsLeft = 15 * 60; paused = false;
}
function finishFocus() {
  saveOpenFocus(true); saveState(); startQuickCheck();
}

function renderCheck() {
  const q = lesson.questions[questionQueue[questionIndex]];
  const remembered = memoryStore.activeFor(activeStudentId(), q.id);
  app.innerHTML = `<section class="check-wrap"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag mint">${remembered ? 'A remembered topic · ' : ''}Question ${questionIndex + 1} of ${questionQueue.length}</span></div>
    <div class="intro"><p class="eyebrow">Quick check · ${escapeHtml(lesson.title)}</p><h1>What do you remember?</h1><p>Take your time. This is just a chance to see what’s clear and what needs another look.</p></div>
    <form id="question-form" class="card question"><p class="question-prompt">${escapeHtml(q.prompt)}</p><div class="answers">${q.options.map((option, i) => `<label class="answer-option"><input type="radio" name="answer" value="${i}" required><span>${escapeHtml(option)}</span></label>`).join('')}</div>
      <label style="margin-top:18px">Explain how you worked it out <span class="muted" style="font-weight:400">(optional)</span><textarea name="reasoning" rows="3" placeholder="A few words are enough"></textarea></label>
      <div id="answer-feedback" aria-live="polite"></div><button class="secondary question-submit" type="submit">Check answer</button></form></section>`;
  document.querySelector('#back-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#question-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    const answer = Number(new FormData(form).get('answer'));
    const feedback = document.querySelector('#answer-feedback');
    const reasoning = new FormData(form).get('reasoning').trim();
    const saveResponse = explanation => {
      const correct = answer === q.answer;
      let mastery = null;
      if (correct) {
        correctCount += 1;
        mastery = memoryStore.recordCorrect(activeStudentId(), q.id);
        if (mastery) memorySync.changed(activeStudentId());
      } else {
        memoryStore.recordMistake(activeStudentId(), q, q.options[answer], explanation);
        memorySync.changed(activeStudentId());
      }
      saveState();
      feedback.innerHTML = `<div class="feedback ${correct ? 'good' : 'try'}">${correct ? 'That’s right.' : 'Good catch—now we know what to practise.'} ${escapeHtml(q.explain)}${mastery?.mastered ? ' You’ve answered this remembered question correctly twice, so it is cleared from your review list.' : ''}</div>`;
      form.querySelectorAll('input, textarea').forEach(input => { input.disabled = true; });
      const submit = form.querySelector('.question-submit');
      submit.textContent = questionIndex + 1 === questionQueue.length ? 'Finish check-in' : 'Next question';
      submit.type = 'button';
      submit.disabled = false;
      submit.onclick = advanceQuestion;
    };
    if (answer !== q.answer && !reasoning) {
      const submit = form.querySelector('.question-submit');
      submit.type = 'button';
      submit.disabled = true;
      feedback.innerHTML = `<div class="feedback try"><strong>What made that answer feel right?</strong><p style="margin:6px 0 12px">A short note helps us remember the gap. If you’re unsure, you can say so.</p><label for="follow-up-reason">Your reasoning</label><textarea id="follow-up-reason" rows="2" placeholder="I chose it because…"></textarea><div class="button-row" style="justify-content:flex-start;margin-top:10px"><button class="soft-button" type="button" id="not-sure">I’m not sure yet</button><button class="secondary" type="button" id="save-follow-up">Continue</button></div></div>`;
      document.querySelector('#not-sure').onclick = () => saveResponse('I’m not sure yet.');
      document.querySelector('#save-follow-up').onclick = () => {
        const followup = document.querySelector('#follow-up-reason').value.trim();
        if (!followup) { document.querySelector('#follow-up-reason').focus(); return; }
        saveResponse(followup);
      };
      return;
    }
    saveResponse(reasoning);
  });
}

function advanceQuestion() {
  if (questionIndex + 1 < questionQueue.length) { questionIndex += 1; render(); }
  else {
    state.profile.checks ||= [];
    state.profile.checks.push({ date: todayKey(), level: lesson.level, subject: lesson.subject, kind: checkKind, correct: correctCount, total: questionQueue.length });
    saveState(); setNav('result'); render();
  }
}

function renderResult() {
  app.innerHTML = `<section class="setup-wrap"><div class="card empty-state"><div class="result-icon">${correctCount === questionQueue.length ? '🌿' : '✨'}</div><p class="eyebrow">Check-in complete</p><h1>${correctCount === questionQueue.length ? 'You’ve got this topic.' : 'You showed up and practised.'}</h1><p class="muted">You answered ${correctCount} of ${questionQueue.length} correctly. Every check-in helps you notice what to practise next.</p><div class="button-row"><button class="primary" id="go-today">Back to today</button><button class="soft-button" id="see-progress">View progress</button></div></div></section>`;
  document.querySelector('#go-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#see-progress').onclick = () => { setNav('progress'); render(); };
}

function renderProgress() {
  const sessions = Object.values(state.profile.days || {}).reduce((sum, day) => sum + day.sessions, 0);
  const minutes = Object.values(state.profile.days || {}).reduce((sum, day) => sum + day.minutes, 0);
  const checks = (state.profile.checks || []).length;
  const memories = currentMemories();
  const memoryMarkup = memory => `<article class="memory-item"><div><span class="tag ${memory.masteredAt ? 'mint' : ''}">${memory.masteredAt ? 'Improving' : 'To review'}</span><h3 style="margin:12px 0 6px">${escapeHtml(memory.topic)}</h3><p>${escapeHtml(memory.prompt)}</p><p class="muted">Your answer: ${escapeHtml(memory.lastAnswer || '—')} · Your note: ${escapeHtml(memory.reasoning || 'No note yet.')}</p>${editingMemoryId === memory.id ? `<textarea class="memory-edit" data-memory-note="${escapeHtml(memory.id)}" rows="3">${escapeHtml(memory.reasoning || '')}</textarea><button class="soft-button save-memory" data-memory-id="${escapeHtml(memory.id)}">Save note</button>` : ''}</div><div class="memory-actions">${!memory.masteredAt ? `<button class="text-button review-saved-memory" data-memory-id="${escapeHtml(memory.id)}">Review</button>` : ''}<button class="text-button correct-memory" data-memory-id="${escapeHtml(memory.id)}">Correct</button><button class="text-button forget-memory" data-memory-id="${escapeHtml(memory.id)}">Forget</button></div></article>`;
  app.innerHTML = `<section class="intro"><p class="eyebrow">Your progress</p><h1>Look how far you’ve come.</h1><p>This space is just for you. Progress is personal, and every session counts.</p></section>
    <div class="home-grid"><section class="card"><p class="eyebrow">Your learning so far</p><div class="progress-list">
      <div class="progress-item"><div><strong>Focus sessions</strong><p>Time you’ve made for learning</p></div><span class="tag mint">${sessions}</span></div>
      <div class="progress-item"><div><strong>Study time</strong><p>A little adds up</p></div><span class="tag">${minutes} min</span></div>
      <div class="progress-item"><div><strong>Quick check-ins</strong><p>Practice makes learning stick</p></div><span class="tag mint">${checks}</span></div>
    </div></section><aside class="card tip-card"><p class="eyebrow">One topic at a time</p><h3>${escapeHtml(lesson.title)}</h3><p>${escapeHtml(lesson.topic)}. Keep practising at your own pace.</p>${lesson.questions.length ? '<button class="secondary" id="review-topic" style="margin-top:17px">Review this topic</button>' : ''}</aside></div>
    <section class="card memory-panel"><div class="session-head"><div><p class="eyebrow">Your learning memory</p><h2>Remembered topics</h2><p class="muted">These notes belong to this learner profile. Check the storage status below.</p></div><span class="tag">${memories.active.length} active</span></div>
      ${memories.active.length ? `<div class="progress-list">${memories.active.map(memoryMarkup).join('')}</div>` : '<div class="empty-memory">No active learning gaps. If a question trips you up, it will appear here for a gentle review.</div>'}
      ${memories.mastered.length ? `<h3 style="margin-top:24px">Topics improving</h3><div class="progress-list">${memories.mastered.map(memoryMarkup).join('')}</div>` : ''}
    </section>`;
  document.querySelector('#review-topic')?.addEventListener('click', () => startFocus());
  document.querySelectorAll('.review-saved-memory').forEach(button => button.onclick = () => startQuickCheck(button.dataset.memoryId));
  document.querySelectorAll('.correct-memory').forEach(button => button.onclick = () => { editingMemoryId = button.dataset.memoryId; render(); });
  document.querySelectorAll('.save-memory').forEach(button => button.onclick = () => {
    const note = document.querySelector(`[data-memory-note="${CSS.escape(button.dataset.memoryId)}"]`).value;
    memoryStore.correct(activeStudentId(), button.dataset.memoryId, note);
    editingMemoryId = null; memorySync.changed(activeStudentId()); render();
  });
  document.querySelectorAll('.forget-memory').forEach(button => button.onclick = () => {
    memoryStore.forget(activeStudentId(), button.dataset.memoryId);
    memorySync.changed(activeStudentId()); render();
  });
}

function renderTeacher() {
  const legacy = lesson.level === 'Class 10' && lesson.subject === 'Mathematics';
  const labels = legacy ? {
    'factor-signs': { title: 'Sign errors with mixed factor pairs', questionIds: ['factor-signs'], nextStep: 'Practise checking that the pair has the right sum and product.' },
    'zero-product': { title: 'Applying the zero product rule', questionIds: ['zero-product'], nextStep: 'Practise setting each bracket to zero, one at a time.' },
    'negative-sum': { title: 'Keeping signs straight with two negative factors', questionIds: ['negative-sum'], nextStep: 'Practise how two negative factors multiply to a positive constant.' },
  } : lesson.questions.length ? {
    topic: { title: lesson.title, questionIds: lesson.questions.map(question => question.id), nextStep: lesson.notes[0] },
  } : {};
  const learners = [state.profile, ...(state.otherProfiles || [])].filter(profile =>
    profile.level === lesson.level && profile.subject === lesson.subject
  );
  const samples = legacy ? demoClass : [];
  const activeIds = learners.map(profile => new Set(memoryStore.list(profile.id).active.map(memory => memory.questionId)));
  const classSize = samples.length + learners.length;
  const totals = Object.entries(labels).map(([id, label]) => {
    const sampleCount = samples.filter(student => student.gaps.includes(id)).length;
    const learnerCount = activeIds.filter(ids => label.questionIds.some(questionId => ids.has(questionId))).length;
    return { id, ...label, count: sampleCount + learnerCount };
  }).sort((a, b) => b.count - a.count);
  const suggested = totals[0];
  app.innerHTML = `<section class="intro"><p class="eyebrow">Teacher view · ${escapeHtml(lesson.level)} · ${escapeHtml(lesson.subject)}</p><h1>See what the class could practise together.</h1><p>Recurring learning gaps, shared without student names or rankings.</p></section>
    ${suggested?.count ? `<section class="card teacher-recommendation"><p class="eyebrow">Suggested next group review</p><h2>${escapeHtml(suggested.title)}</h2><p>${suggested.count} of ${classSize} learners show this active gap.</p><p class="muted">${escapeHtml(suggested.nextStep)}</p><span class="tag">Good topic for a group warm-up</span></section>` : '<section class="card"><h2>No active gaps yet</h2><p>Learning gaps will appear after learners complete checks in this class and subject.</p></section>'}
    <section class="card teacher-list"><div class="session-head"><div><p class="eyebrow">Class patterns</p><h2>Common misconceptions</h2><p class="muted">Matching learner profiles and any demo samples (${classSize} total).</p></div><span class="tag mint">No names shown</span></div>
      <div class="teacher-rows">${totals.map(item => `<article class="teacher-row"><div class="teacher-row-top"><strong>${escapeHtml(item.title)}</strong><span>${item.count} / ${classSize} students</span></div><div class="progress-track"><div class="progress-fill teacher-bar" style="width:${Math.round(item.count / classSize * 100)}%"></div></div></article>`).join('')}</div>
      <p class="muted teacher-note">${legacy ? 'Includes 9 fictional test profiles. ' : ''}Counts use active learning memories for this class and subject on this browser.</p></section>`;
}

navButtons.forEach(button => button.addEventListener('click', () => {
  if (!state.profile || profileLoading) return;
  editingProfile = false; creatingProfile = false; editingLesson = false;
  setNav(button.dataset.view); render();
}));
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  if (!state.profile || profileLoading) return;
  editingProfile = false; creatingProfile = false; editingLesson = false; setNav('today'); render();
});
profileButton.addEventListener('click', () => {
  if (!state.profile || profileLoading) return;
  if (activeView === 'focus') setNav('today');
  creatingProfile = false; editingLesson = false; editingProfile = true; render();
});
document.querySelector('#retry-memory').addEventListener('click', async () => {
  if (profileLoading) return;
  profileLoading = true;
  await memorySync.load(activeStudentId());
  profileLoading = false;
  if (!editingProfile && !editingLesson && ['today', 'progress', 'tests', 'teacher'].includes(activeView)) render();
});
document.querySelector('#retry-progress').addEventListener('click', () => progressSync.retry());
for (const [selector, keepLocal] of [['#progress-keep-local', true], ['#progress-use-server', false]]) {
  document.querySelector(selector).addEventListener('click', async () => {
    const message = keepLocal ? 'Replace the database copy with this browser’s progress?'
      : 'Replace this browser’s progress with the database copy?';
    if (!window.confirm(message)) return;
    const resolved = await progressSync.resolve(activeStudentId(), keepLocal);
    if (resolved && !editingProfile && !editingLesson) render();
  });
}
window.addEventListener('online', () => progressSync.retry());
window.addEventListener('pagehide', () => {
  if (focusInProgress) saveFocusDraft();
});
if (activeView === 'teacher') setNav('teacher');
if (state.profile) openProfileMemory();
else render();
