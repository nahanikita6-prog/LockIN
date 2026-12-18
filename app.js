import { StudentMemoryStore } from './memory-store.js';
import { GeniffyMemorySync } from './memory-sync.js';
import { demoClass } from './demo-class.js';

const app = document.querySelector('#app');
const profileButton = document.querySelector('#profile-button');
const navButtons = [...document.querySelectorAll('.nav-link')];
const STORE_KEY = 'lockin.v1';

const lesson = {
  level: 'Class 10',
  subject: 'Mathematics',
  title: 'Quadratic Equations',
  topic: 'Factoring with care: signs and zero products',
  notes: [
    'A quadratic equation can often be solved by factoring it into two brackets.',
    'For x² + bx + c, look for two numbers that multiply to c and add to b.',
    'If (x − 3)(x + 2) = 0, then x − 3 = 0 or x + 2 = 0, so x = 3 or x = −2.',
  ],
  questions: [
    { id: 'factor-signs', topic: 'Factoring and sign pairs', prompt: 'Which pair of numbers factors x² + x − 6?', options: ['2 and 3', '−2 and 3', '−2 and −3'], answer: 1, explain: '−2 × 3 = −6 and −2 + 3 = 1.' },
    { id: 'zero-product', topic: 'The zero product rule', prompt: 'Solve (x − 4)(x + 1) = 0.', options: ['x = 4 or x = −1', 'x = −4 or x = 1', 'x = 4 or x = 1'], answer: 0, explain: 'Set each bracket to zero: x − 4 = 0 or x + 1 = 0.' },
    { id: 'negative-sum', topic: 'Negative signs in factorisation', prompt: 'Which factorisation matches x² − 5x + 6?', options: ['(x − 2)(x − 3)', '(x + 2)(x + 3)', '(x − 6)(x + 1)'], answer: 0, explain: '−2 and −3 multiply to 6 and add to −5.' },
  ],
};

let state = readState();
const memoryStore = new StudentMemoryStore(state);
const memorySync = new GeniffyMemorySync(memoryStore, saveState, updateMemoryStatus);
let activeView = 'today';
let focusTimer = null;
let secondsLeft = 15 * 60;
let paused = false;
let questionIndex = 0;
let correctCount = 0;
let questionQueue = lesson.questions.map((_, index) => index);
let editingProfile = false;
let creatingProfile = false;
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
function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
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
  await memorySync.load(activeStudentId());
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
  if (!state.profile || editingProfile || creatingProfile) return renderSetup();
  if (activeView === 'focus') return renderFocus();
  if (activeView === 'check') return renderCheck();
  if (activeView === 'result') return renderResult();
  if (activeView === 'progress') return renderProgress();
  if (activeView === 'teacher') return renderTeacher();
  setNav('today');
  renderToday();
}

function renderSetup() {
  const previous = state.profile;
  const isAdding = creatingProfile && Boolean(previous);
  const isEditing = editingProfile && Boolean(previous) && !isAdding;
  setNav('today');
  app.innerHTML = `<section class="setup-wrap">
    <p class="eyebrow">A little space to focus</p><h1>${isAdding ? 'Set up another learner.' : 'Let’s make studying feel manageable.'}</h1>
    <p class="muted">A few quick details help shape your daily plan. You can change these any time.</p>
    <form id="setup-form" class="card setup-form">
      <label>Your name<input name="name" autocomplete="given-name" placeholder="e.g. Aarav" required maxlength="40" value="${isEditing ? escapeHtml(previous.name) : ''}" /></label>
      <div class="scope-note"><strong>${lesson.level} · ${lesson.subject}</strong><p>This first version covers quadratic equations for this class.</p></div>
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
    if (isAdding) {
      profileLoading = true;
      app.innerHTML = '<p class="muted">Setting up the learner…</p>';
      await memorySync.work;
      saveOpenFocus();
      state.otherProfiles ||= [];
      state.otherProfiles.push(previous);
    }
    state.profile = { ...(isEditing ? previous : {}), id: isEditing ? previous.id : `student-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: form.get('name').trim(), level: lesson.level, subject: lesson.subject, goal: Number(form.get('goal')), days: isEditing ? previous.days : {}, checks: isEditing ? previous.checks : [] };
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
  const activeMemories = memoryStore.list(activeStudentId()).active;
  const firstName = escapeHtml(state.profile.name.split(/\s+/)[0]);
  app.innerHTML = `<section class="intro"><p class="eyebrow">${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
      <h1>Good to see you, ${firstName} <span aria-hidden="true">✦</span></h1><p>Your plan is here when you’re ready. One focused session is a good start.</p></section>
    <div class="home-grid"><div>
      <section class="card goal-card"><div class="goal-top"><div><p class="eyebrow">Today’s goal</p><strong>${data.minutes} <span style="font-size:16px;font-weight:600">/ ${state.profile.goal} min</span></strong></div><span class="tag mint">${goalPercent()}% done</span></div>
        <div class="progress-track" role="progressbar" aria-label="Daily goal progress" aria-valuenow="${data.minutes}" aria-valuemin="0" aria-valuemax="${state.profile.goal}"><div class="progress-fill" style="width:${goalPercent()}%"></div></div><p class="muted" style="margin:0">${data.minutes >= state.profile.goal ? 'You reached your goal today. Nice work.' : `${state.profile.goal - data.minutes} minutes left in your flexible daily goal.`}</p></section>
      <section class="card session-card"><div class="session-head"><div><p class="eyebrow">${lesson.subject} · ${lesson.level}</p><h2>${lesson.title}</h2><p>${lesson.topic}</p></div><span class="tag">15 min focus</span></div>
        <button class="primary" id="start-focus">${focusInProgress ? 'Resume focus session' : 'Start a focus session'} <span aria-hidden="true">→</span></button></section>
      <section class="card session-card"><div class="session-head"><div><p class="eyebrow">Quick check</p><h3>See what’s sticking</h3><p>Three short questions on today’s topic. Mistakes are useful clues.</p></div><span class="tag mint">3 questions</span></div>
        <button class="secondary" id="start-check">Take a quick check <span aria-hidden="true">→</span></button></section>
      ${activeMemories.map(memory => `<section class="card session-card memory-reminder"><div class="session-head"><div><p class="eyebrow">Gentle review · remembered for you</p><h3>${escapeHtml(memory.topic)}</h3><p>${escapeHtml(memory.prompt)}</p><p class="muted">From your earlier answer: ${escapeHtml(memory.reasoning)}</p></div><span class="tag">Ready to revisit</span></div><button class="secondary review-memory" data-memory-id="${escapeHtml(memory.id)}">Review this topic</button></section>`).join('')}
    </div><aside class="side-stack">
      <section class="card tip-card"><p class="eyebrow">A gentle reminder</p><h3>Small steps count.</h3><p>You’ve studied ${data.minutes} ${data.minutes === 1 ? 'minute' : 'minutes'} today. Ready for one more small step?</p></section>
      <section class="card side-card"><p class="eyebrow">Your setup</p><h3>${lesson.level} · ${lesson.subject}</h3><p>Daily goal: ${state.profile.goal} minutes</p><button id="edit-profile" class="text-button">Edit my plan</button></section>
    </aside></div>`;
  document.querySelector('#start-focus').onclick = focusInProgress ? resumeFocus : startFocus;
  document.querySelector('#start-check').onclick = () => startQuickCheck();
  document.querySelectorAll('.review-memory').forEach(button => button.onclick = () => startQuickCheck(button.dataset.memoryId));
  document.querySelector('#edit-profile').onclick = () => { editingProfile = true; render(); };
}

function startQuickCheck(memoryId = null) {
  const active = memoryStore.list(activeStudentId()).active;
  const priorityIds = memoryId ? [memoryId] : [];
  priorityIds.push(...active.map(memory => memory.id));
  const prioritized = [...new Set(priorityIds)].map(id => active.find(memory => memory.id === id)?.questionId).filter(Boolean);
  questionQueue = [...new Set([...prioritized, ...lesson.questions.map((_, index) => lesson.questions[index].id)])].map(id => lesson.questions.findIndex(question => question.id === id));
  questionIndex = 0; correctCount = 0; setNav('check'); render();
}
function startFocus() { if (focusInProgress) return resumeFocus(); secondsLeft = 15 * 60; focusInProgress = true; paused = false; setNav('focus'); render(); }
function resumeFocus() { paused = false; setNav('focus'); render(); }
function renderFocus() {
  clearInterval(focusTimer);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  app.innerHTML = `<section class="focus-layout"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag">Focus session</span></div>
    <div class="card timer-card"><p class="eyebrow">${lesson.title}</p><h1 style="font-size:30px">${lesson.topic}</h1><div class="timer" role="timer" aria-live="off" aria-label="Time remaining">${mins}:${secs}</div><p class="timer-caption">${paused ? 'Paused. Take a breath.' : 'One thing at a time.'}</p>
    <div class="focus-notes"><h3>A quick refresher</h3><ul>${lesson.notes.map(note => `<li>${note}</li>`).join('')}</ul></div>
    <div class="button-row"><button class="soft-button" id="pause-focus">${paused ? 'Resume timer' : 'Pause'}</button><button class="primary" id="finish-focus">Finish session</button></div></div></section>`;
  document.querySelector('#back-today').onclick = () => { clearInterval(focusTimer); paused = true; setNav('today'); render(); };
  document.querySelector('#pause-focus').onclick = () => { paused = !paused; render(); };
  document.querySelector('#finish-focus').onclick = finishFocus;
  focusTimer = setInterval(() => {
    if (paused) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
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
  focusInProgress = false; secondsLeft = 15 * 60; paused = false;
}
function finishFocus() {
  saveOpenFocus(true); saveState(); startQuickCheck();
}

function renderCheck() {
  const q = lesson.questions[questionQueue[questionIndex]];
  const remembered = memoryStore.activeFor(activeStudentId(), q.id);
  app.innerHTML = `<section class="check-wrap"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag mint">${remembered ? 'A remembered topic · ' : ''}Question ${questionIndex + 1} of ${questionQueue.length}</span></div>
    <div class="intro"><p class="eyebrow">Quick check · ${lesson.title}</p><h1>What do you remember?</h1><p>Take your time. This is just a chance to see what’s clear and what needs another look.</p></div>
    <form id="question-form" class="card question"><p class="question-prompt">${q.prompt}</p><div class="answers">${q.options.map((option, i) => `<label class="answer-option"><input type="radio" name="answer" value="${i}" required><span>${option}</span></label>`).join('')}</div>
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
      feedback.innerHTML = `<div class="feedback ${correct ? 'good' : 'try'}">${correct ? 'That’s right.' : 'Good catch—now we know what to practise.'} ${q.explain}${mastery?.mastered ? ' You’ve answered this remembered question correctly twice, so it is cleared from your review list.' : ''}</div>`;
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
    state.profile.checks.push({ date: todayKey(), correct: correctCount, total: questionQueue.length });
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
  const memories = memoryStore.list(activeStudentId());
  const memoryMarkup = memory => `<article class="memory-item"><div><span class="tag ${memory.masteredAt ? 'mint' : ''}">${memory.masteredAt ? 'Improving' : 'To review'}</span><h3 style="margin:12px 0 6px">${escapeHtml(memory.topic)}</h3><p>${escapeHtml(memory.prompt)}</p><p class="muted">Your answer: ${escapeHtml(memory.lastAnswer || '—')} · Your note: ${escapeHtml(memory.reasoning || 'No note yet.')}</p>${editingMemoryId === memory.id ? `<textarea class="memory-edit" data-memory-note="${escapeHtml(memory.id)}" rows="3">${escapeHtml(memory.reasoning || '')}</textarea><button class="soft-button save-memory" data-memory-id="${escapeHtml(memory.id)}">Save note</button>` : ''}</div><div class="memory-actions">${!memory.masteredAt ? `<button class="text-button review-saved-memory" data-memory-id="${escapeHtml(memory.id)}">Review</button>` : ''}<button class="text-button correct-memory" data-memory-id="${escapeHtml(memory.id)}">Correct</button><button class="text-button forget-memory" data-memory-id="${escapeHtml(memory.id)}">Forget</button></div></article>`;
  app.innerHTML = `<section class="intro"><p class="eyebrow">Your progress</p><h1>Look how far you’ve come.</h1><p>This space is just for you. Progress is personal, and every session counts.</p></section>
    <div class="home-grid"><section class="card"><p class="eyebrow">Your learning so far</p><div class="progress-list">
      <div class="progress-item"><div><strong>Focus sessions</strong><p>Time you’ve made for learning</p></div><span class="tag mint">${sessions}</span></div>
      <div class="progress-item"><div><strong>Study time</strong><p>A little adds up</p></div><span class="tag">${minutes} min</span></div>
      <div class="progress-item"><div><strong>Quick check-ins</strong><p>Practice makes learning stick</p></div><span class="tag mint">${checks}</span></div>
    </div></section><aside class="card tip-card"><p class="eyebrow">One topic at a time</p><h3>${lesson.title}</h3><p>${lesson.topic}. Keep practising at your own pace.</p><button class="secondary" id="review-topic" style="margin-top:17px">Review this topic</button></aside></div>
    <section class="card memory-panel"><div class="session-head"><div><p class="eyebrow">Your learning memory</p><h2>Remembered topics</h2><p class="muted">These notes belong to this learner profile. Check the storage status below.</p></div><span class="tag">${memories.active.length} active</span></div>
      ${memories.active.length ? `<div class="progress-list">${memories.active.map(memoryMarkup).join('')}</div>` : '<div class="empty-memory">No active learning gaps. If a question trips you up, it will appear here for a gentle review.</div>'}
      ${memories.mastered.length ? `<h3 style="margin-top:24px">Topics improving</h3><div class="progress-list">${memories.mastered.map(memoryMarkup).join('')}</div>` : ''}
    </section>`;
  document.querySelector('#review-topic').onclick = () => startFocus();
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
  const labels = {
    'factor-signs': { title: 'Sign errors with mixed factor pairs', questionIds: ['factor-signs'], nextStep: 'Practise checking that the pair has the right sum and product.' },
    'zero-product': { title: 'Applying the zero product rule', questionIds: ['zero-product'], nextStep: 'Practise setting each bracket to zero, one at a time.' },
    'negative-sum': { title: 'Keeping signs straight with two negative factors', questionIds: ['negative-sum'], nextStep: 'Practise how two negative factors multiply to a positive constant.' },
  };
  const learners = [state.profile, ...(state.otherProfiles || [])];
  const activeIds = learners.map(profile => new Set(memoryStore.list(profile.id).active.map(memory => memory.questionId)));
  const classSize = demoClass.length + learners.length;
  const totals = Object.entries(labels).map(([id, label]) => {
    const sampleCount = demoClass.filter(student => student.gaps.includes(id)).length;
    const learnerCount = activeIds.filter(ids => label.questionIds.some(questionId => ids.has(questionId))).length;
    return { id, ...label, count: sampleCount + learnerCount };
  }).sort((a, b) => b.count - a.count);
  const suggested = totals[0];
  app.innerHTML = `<section class="intro"><p class="eyebrow">Teacher view · demo class</p><h1>See what the class could practise together.</h1><p>Recurring learning gaps, shared without student names or rankings.</p></section>
    <section class="card teacher-recommendation"><p class="eyebrow">Suggested next group review</p><h2>${escapeHtml(suggested.title)}</h2><p>${suggested.count} of ${classSize} students in this demo class show this active gap.</p><p class="muted">${escapeHtml(suggested.nextStep)}</p><span class="tag">Good topic for a group warm-up</span></section>
    <section class="card teacher-list"><div class="session-head"><div><p class="eyebrow">Class patterns</p><h2>Common misconceptions</h2><p class="muted">Fictional test profiles plus learners on this browser (${classSize} total).</p></div><span class="tag mint">No names shown</span></div>
      <div class="teacher-rows">${totals.map(item => `<article class="teacher-row"><div class="teacher-row-top"><strong>${escapeHtml(item.title)}</strong><span>${item.count} / ${classSize} students</span></div><div class="progress-track"><div class="progress-fill teacher-bar" style="width:${Math.round(item.count / classSize * 100)}%"></div></div></article>`).join('')}</div>
      <p class="muted teacher-note">Demo data: 9 fictional test profiles and the active learning memories of learners on this browser. Counts update as gaps are captured or resolved.</p></section>`;
}

navButtons.forEach(button => button.addEventListener('click', () => {
  if (!state.profile || profileLoading) return;
  editingProfile = false; creatingProfile = false;
  setNav(button.dataset.view); render();
}));
document.querySelector('.brand').addEventListener('click', event => {
  event.preventDefault();
  if (!state.profile || profileLoading) return;
  editingProfile = false; creatingProfile = false; setNav('today'); render();
});
profileButton.addEventListener('click', () => {
  if (!state.profile || profileLoading) return;
  if (activeView === 'focus') setNav('today');
  creatingProfile = false; editingProfile = true; render();
});
document.querySelector('#retry-memory').addEventListener('click', async () => {
  if (profileLoading) return;
  profileLoading = true;
  await memorySync.load(activeStudentId());
  profileLoading = false;
  if (!editingProfile && ['today', 'progress', 'teacher'].includes(activeView)) render();
});
if (state.profile) openProfileMemory();
else render();
