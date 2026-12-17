const app = document.querySelector('#app');
const profileButton = document.querySelector('#profile-button');
const navButtons = [...document.querySelectorAll('.nav-link')];
const STORE_KEY = 'lockin.v1';

const lesson = {
  title: 'Quadratic Equations',
  topic: 'Factoring with care: signs and zero products',
  notes: [
    'A quadratic equation can often be solved by factoring it into two brackets.',
    'For x² + bx + c, look for two numbers that multiply to c and add to b.',
    'If (x − 3)(x + 2) = 0, then x − 3 = 0 or x + 2 = 0, so x = 3 or x = −2.',
  ],
  questions: [
    { prompt: 'Which pair of numbers factors x² + x − 6?', options: ['2 and 3', '−2 and 3', '−2 and −3'], answer: 1, explain: '−2 × 3 = −6 and −2 + 3 = 1.' },
    { prompt: 'Solve (x − 4)(x + 1) = 0.', options: ['x = 4 or x = −1', 'x = −4 or x = 1', 'x = 4 or x = 1'], answer: 0, explain: 'Set each bracket to zero: x − 4 = 0 or x + 1 = 0.' },
    { prompt: 'Which factorisation matches x² − 5x + 6?', options: ['(x − 2)(x − 3)', '(x + 2)(x + 3)', '(x − 6)(x + 1)'], answer: 0, explain: '−2 and −3 multiply to 6 and add to −5.' },
  ],
};

let state = readState();
let activeView = 'today';
let focusTimer = null;
let secondsLeft = 15 * 60;
let paused = false;
let questionIndex = 0;
let correctCount = 0;

function readState() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { profile: null, days: {}, checks: [] }; }
  catch { return { profile: null, days: {}, checks: [] }; }
}
function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function todayKey() { return new Date().toLocaleDateString('en-CA'); }
function todayData() {
  const key = todayKey();
  state.days[key] ||= { minutes: 0, sessions: 0 };
  return state.days[key];
}
function goalPercent() { return Math.min(100, Math.round((todayData().minutes / state.profile.goal) * 100)); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function setNav(view) {
  activeView = view;
  navButtons.forEach(button => {
    button.classList.toggle('active', button.dataset.view === view);
    button.disabled = view === 'focus';
  });
}
function render() {
  if (!state.profile) return renderSetup();
  if (activeView === 'focus') return renderFocus();
  if (activeView === 'check') return renderCheck();
  if (activeView === 'result') return renderResult();
  if (activeView === 'progress') return renderProgress();
  setNav('today');
  renderToday();
}

function renderSetup() {
  setNav('today');
  app.innerHTML = `<section class="setup-wrap">
    <p class="eyebrow">A little space to focus</p><h1>Let’s make studying feel manageable.</h1>
    <p class="muted">A few quick details help shape your daily plan. You can change these any time.</p>
    <form id="setup-form" class="card setup-form">
      <label>Your name<input name="name" autocomplete="given-name" placeholder="e.g. Aarav" required maxlength="40" /></label>
      <label>Class or exam level<select name="level"><option>Class 10</option><option>Class 9</option><option>Class 11</option><option>Class 12</option><option>Other</option></select></label>
      <label>Subject<select name="subject"><option>Mathematics</option><option>Science</option><option>English</option></select></label>
      <fieldset style="border:0;padding:0;margin:0"><legend style="font-size:13px;font-weight:700;margin-bottom:9px">Daily study goal</legend>
        <div class="choice-row">${[15, 30, 45].map((n, i) => `<label class="choice"><input type="radio" name="goal" value="${n}" ${i === 1 ? 'checked' : ''}><span>${n} min</span></label>`).join('')}</div>
      </fieldset>
      <button class="primary" type="submit">Set up my plan <span aria-hidden="true">→</span></button>
    </form>
  </section>`;
  document.querySelector('#setup-form').addEventListener('submit', event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    state.profile = { name: form.get('name').trim(), level: form.get('level'), subject: form.get('subject'), goal: Number(form.get('goal')) };
    saveState(); render();
  });
}

function renderToday() {
  const data = todayData();
  const firstName = escapeHtml(state.profile.name.split(/\s+/)[0]);
  app.innerHTML = `<section class="intro"><p class="eyebrow">${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
      <h1>Good to see you, ${firstName} <span aria-hidden="true">✦</span></h1><p>Your plan is here when you’re ready. One focused session is a good start.</p></section>
    <div class="home-grid"><div>
      <section class="card goal-card"><div class="goal-top"><div><p class="eyebrow">Today’s goal</p><strong>${data.minutes} <span style="font-size:16px;font-weight:600">/ ${state.profile.goal} min</span></strong></div><span class="tag mint">${goalPercent()}% done</span></div>
        <div class="progress-track" role="progressbar" aria-label="Daily goal progress" aria-valuenow="${data.minutes}" aria-valuemin="0" aria-valuemax="${state.profile.goal}"><div class="progress-fill" style="width:${goalPercent()}%"></div></div><p class="muted" style="margin:0">${data.minutes >= state.profile.goal ? 'You reached your goal today. Nice work.' : `${state.profile.goal - data.minutes} minutes left in your flexible daily goal.`}</p></section>
      <section class="card session-card"><div class="session-head"><div><p class="eyebrow">${escapeHtml(state.profile.subject)} · ${escapeHtml(state.profile.level)}</p><h2>${lesson.title}</h2><p>${lesson.topic}</p></div><span class="tag">15 min focus</span></div>
        <button class="primary" id="start-focus">Start a focus session <span aria-hidden="true">→</span></button></section>
      <section class="card session-card"><div class="session-head"><div><p class="eyebrow">Quick check</p><h3>See what’s sticking</h3><p>Three short questions on today’s topic. Mistakes are useful clues.</p></div><span class="tag mint">3 questions</span></div>
        <button class="secondary" id="start-check">Take a quick check <span aria-hidden="true">→</span></button></section>
    </div><aside class="side-stack">
      <section class="card tip-card"><p class="eyebrow">A gentle reminder</p><h3>Small steps count.</h3><p>You’ve studied ${data.minutes} ${data.minutes === 1 ? 'minute' : 'minutes'} today. Ready for one more small step?</p></section>
      <section class="card side-card"><p class="eyebrow">Your setup</p><h3>${escapeHtml(state.profile.level)} · ${escapeHtml(state.profile.subject)}</h3><p>Daily goal: ${state.profile.goal} minutes</p><button id="edit-profile" class="text-button">Edit my plan</button></section>
    </aside></div>`;
  document.querySelector('#start-focus').onclick = startFocus;
  document.querySelector('#start-check').onclick = () => { questionIndex = 0; correctCount = 0; setNav('check'); render(); };
  document.querySelector('#edit-profile').onclick = () => { state.profile = null; saveState(); render(); };
}

function startFocus() { secondsLeft = 15 * 60; paused = false; setNav('focus'); render(); }
function renderFocus() {
  clearInterval(focusTimer);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  app.innerHTML = `<section class="focus-layout"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag">Focus session</span></div>
    <div class="card timer-card"><p class="eyebrow">${lesson.title}</p><h1 style="font-size:30px">${lesson.topic}</h1><div class="timer" aria-live="polite">${mins}:${secs}</div><p class="timer-caption">${paused ? 'Paused. Take a breath.' : 'One thing at a time.'}</p>
    <div class="focus-notes"><h3>A quick refresher</h3><ul>${lesson.notes.map(note => `<li>${note}</li>`).join('')}</ul></div>
    <div class="button-row"><button class="soft-button" id="pause-focus">${paused ? 'Resume timer' : 'Pause'}</button><button class="primary" id="finish-focus">Finish session</button></div></div></section>`;
  document.querySelector('#back-today').onclick = () => { clearInterval(focusTimer); setNav('today'); render(); };
  document.querySelector('#pause-focus').onclick = () => { paused = !paused; render(); };
  document.querySelector('#finish-focus').onclick = finishFocus;
  focusTimer = setInterval(() => {
    if (paused) return;
    secondsLeft = Math.max(0, secondsLeft - 1);
    if (secondsLeft === 0) { clearInterval(focusTimer); finishFocus(); }
    else { const timer = document.querySelector('.timer'); if (timer) timer.textContent = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`; }
  }, 1000);
}
function finishFocus() {
  clearInterval(focusTimer);
  const elapsed = Math.max(1, Math.round((15 * 60 - secondsLeft) / 60));
  todayData().minutes += elapsed;
  todayData().sessions += 1;
  saveState(); questionIndex = 0; correctCount = 0; setNav('check'); render();
}

function renderCheck() {
  const q = lesson.questions[questionIndex];
  app.innerHTML = `<section class="check-wrap"><div class="focus-top"><button class="text-button" id="back-today">← Today</button><span class="tag mint">Question ${questionIndex + 1} of ${lesson.questions.length}</span></div>
    <div class="intro"><p class="eyebrow">Quick check · ${lesson.title}</p><h1>What do you remember?</h1><p>Take your time. This is just a chance to see what’s clear and what needs another look.</p></div>
    <form id="question-form" class="card question"><p class="question-prompt">${q.prompt}</p><div class="answers">${q.options.map((option, i) => `<label class="answer-option"><input type="radio" name="answer" value="${i}" required><span>${option}</span></label>`).join('')}</div>
      <label style="margin-top:18px">Explain how you worked it out <span class="muted" style="font-weight:400">(optional)</span><textarea name="reasoning" rows="3" placeholder="A few words are enough"></textarea></label>
      <div id="answer-feedback" aria-live="polite"></div><button class="secondary" type="submit">${questionIndex + 1 === lesson.questions.length ? 'See my check-in' : 'Check answer'}</button></form></section>`;
  document.querySelector('#back-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#question-form').addEventListener('submit', event => {
    event.preventDefault();
    const answer = Number(new FormData(event.currentTarget).get('answer'));
    const correct = answer === q.answer;
    if (correct) correctCount += 1;
    const feedback = document.querySelector('#answer-feedback');
    feedback.innerHTML = `<div class="feedback ${correct ? 'good' : 'try'}">${correct ? 'That’s right.' : 'Good catch—now we know what to practise.'} ${q.explain}</div>`;
    const submit = event.currentTarget.querySelector('button[type="submit"]');
    submit.textContent = questionIndex + 1 === lesson.questions.length ? 'Finish check-in' : 'Next question';
    submit.onclick = () => {
      if (questionIndex + 1 < lesson.questions.length) { questionIndex += 1; render(); }
      else { state.checks.push({ date: todayKey(), correct: correctCount, total: lesson.questions.length }); saveState(); setNav('result'); render(); }
    };
    submit.type = 'button';
  });
}

function renderResult() {
  app.innerHTML = `<section class="setup-wrap"><div class="card empty-state"><div class="result-icon">${correctCount === lesson.questions.length ? '🌿' : '✨'}</div><p class="eyebrow">Check-in complete</p><h1>${correctCount === lesson.questions.length ? 'You’ve got this topic.' : 'You showed up and practised.'}</h1><p class="muted">You answered ${correctCount} of ${lesson.questions.length} correctly. Every check-in helps you notice what to practise next.</p><div class="button-row"><button class="primary" id="go-today">Back to today</button><button class="soft-button" id="see-progress">View progress</button></div></div></section>`;
  document.querySelector('#go-today').onclick = () => { setNav('today'); render(); };
  document.querySelector('#see-progress').onclick = () => { setNav('progress'); render(); };
}

function renderProgress() {
  const sessions = Object.values(state.days).reduce((sum, day) => sum + day.sessions, 0);
  const minutes = Object.values(state.days).reduce((sum, day) => sum + day.minutes, 0);
  const checks = state.checks.length;
  app.innerHTML = `<section class="intro"><p class="eyebrow">Your progress</p><h1>Look how far you’ve come.</h1><p>This space is just for you. Progress is personal, and every session counts.</p></section>
    <div class="home-grid"><section class="card"><p class="eyebrow">Your learning so far</p><div class="progress-list">
      <div class="progress-item"><div><strong>Focus sessions</strong><p>Time you’ve made for learning</p></div><span class="tag mint">${sessions}</span></div>
      <div class="progress-item"><div><strong>Study time</strong><p>A little adds up</p></div><span class="tag">${minutes} min</span></div>
      <div class="progress-item"><div><strong>Quick check-ins</strong><p>Practice makes learning stick</p></div><span class="tag mint">${checks}</span></div>
    </div></section><aside class="card tip-card"><p class="eyebrow">One topic at a time</p><h3>${lesson.title}</h3><p>${lesson.topic}. Keep practising at your own pace.</p><button class="secondary" id="review-topic" style="margin-top:17px">Review this topic</button></aside></div>`;
  document.querySelector('#review-topic').onclick = () => startFocus();
}

navButtons.forEach(button => button.addEventListener('click', () => {
  if (!state.profile) return;
  setNav(button.dataset.view); render();
}));
profileButton.addEventListener('click', () => { if (!state.profile) return; state.profile = null; saveState(); render(); });
render();
