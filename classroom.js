import { apiJson, escapeHtml, formatDueDate } from './api.js';

const root = document.querySelector('#classroom-app');
const signOutBtn = document.querySelector('#student-signout-btn');
const storageKey = 'lockin.student.classroom.selected';

let classrooms = [];
let classId = localStorage.getItem(storageKey) || '';
let view = null;
let signedIn = false;
let notice = '';
let noticeIsError = false;
let busy = false;
let savingReviewKey = null;

function setNotice(message, isError = false) {
  notice = message;
  noticeIsError = isError;
  const el = document.querySelector('#classroom-notice');
  if (el) {
    el.textContent = message;
    el.classList.toggle('error', isError);
  }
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

async function loadAll() {
  const session = await apiJson('/api/session').catch(() => ({ student: null }));
  if (!session.student) {
    signedIn = false;
    signOutBtn.hidden = true;
    classrooms = [];
    view = null;
    render();
    return;
  }
  try {
    classrooms = await apiJson('/api/student/classrooms');
    signedIn = true;
    signOutBtn.hidden = false;
    if (!classrooms.some(c => c.id === classId)) {
      classId = classrooms[0]?.id || '';
    }
    if (classId) {
      localStorage.setItem(storageKey, classId);
      view = await apiJson(`/api/student/classrooms/${encodeURIComponent(classId)}`);
    } else {
      localStorage.removeItem(storageKey);
      view = null;
    }
  } catch (err) {
    if (err.status === 401) {
      signedIn = false;
      signOutBtn.hidden = true;
      classrooms = [];
      view = null;
    } else {
      throw err;
    }
  }
  render();
}

function renderSignInGate() {
  root.innerHTML = `
    <section class="setup-wrap">
      <p class="eyebrow">Student classroom</p>
      <h1>Sign in to view your classrooms.</h1>
      <p class="muted">Use your student account to join classrooms with a code, submit assignments and tests, and view grades.</p>
      <form id="classroom-student-login" class="card setup-form">
        <label>Student email<input name="email" type="email" required maxlength="160" placeholder="you@example.com" autocomplete="email" /></label>
        <label>Password<input name="password" type="password" required maxlength="128" placeholder="Enter your password" autocomplete="current-password" /></label>
        <p id="classroom-login-error" class="form-error" role="alert"></p>
        <div class="button-row" style="justify-content:flex-start">
          <button class="primary" type="submit">Sign in</button>
          <a class="soft-button" href="study.html?mode=register">Create Student Profile</a>
        </div>
      </form>
    </section>
  `;
  document.querySelector('#classroom-student-login').onsubmit = async event => {
    event.preventDefault();
    const errEl = document.querySelector('#classroom-login-error');
    errEl.textContent = '';
    const fd = new FormData(event.currentTarget);
    try {
      await apiJson('/api/student/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: fd.get('email'), password: fd.get('password') }),
      });
      setNotice('');
      await loadAll();
    } catch (err) {
      errEl.textContent = err.message;
    }
  };
}

function submissionFor(activityId) {
  return (view?.submissions || []).find(item => item.activityId === activityId);
}

function scoreLabel(sub, activity) {
  return sub.score == null ? 'Awaiting review' : `${sub.score} / ${activity.points} points`;
}

function renderActivity(activity) {
  if (activity.kind === 'lesson') {
    return `
      <article class="card student-activity">
        <div class="session-head">
          <div>
            <span class="tag mint">Study lesson</span>
            <h2>${escapeHtml(activity.title)}</h2>
          </div>
          <span class="tag lavender">${escapeHtml(view.classroom.subject)}</span>
        </div>
        ${activity.instructions ? `<p class="preserve-lines">${escapeHtml(activity.instructions)}</p>` : ''}
        <ul class="lesson-notes-list">${activity.notes.map(note => `<li>${escapeHtml(note)}</li>`).join('')}</ul>
      </article>
    `;
  }

  const sub = submissionFor(activity.id);
  let body = '';
  if (sub) {
    const testReview = activity.kind === 'test' ? `
      <ol class="answer-review">
        ${activity.questions.map((q, i) => {
          const chosen = sub.answers[i];
          const isRight = chosen === q.correct;
          const key = `${activity.id}:${i}`;
          const promptBtn = !isRight ? `
            <button type="button" class="text-button open-review-save" data-activity="${escapeHtml(activity.id)}" data-qindex="${i}">
              Add to study review
            </button>
            ${savingReviewKey === key ? `
              <form class="classroom-form save-to-memory-form" data-activity="${escapeHtml(activity.id)}" data-qindex="${i}" style="margin-top:8px">
                <label>Why did that option seem right?
                  <input name="reasoning" maxlength="400" required placeholder="Your reasoning (or type: not sure yet)" />
                </label>
                <div class="button-row" style="justify-content:flex-start">
                  <button class="peach-button" type="submit">Save to study review</button>
                  <button class="text-button cancel-review-save" type="button">Cancel</button>
                </div>
              </form>
            ` : ''}
          ` : '';
          return `<li>
            <strong>${escapeHtml(q.prompt)}</strong><br />
            Your answer: ${escapeHtml(q.options[chosen] ?? '—')} (${isRight ? 'Correct' : `Correct answer: ${escapeHtml(q.options[q.correct])}`})
            ${q.explain ? `<br /><span class="muted">${escapeHtml(q.explain)}</span>` : ''}
            ${promptBtn ? `<br />${promptBtn}` : ''}
          </li>`;
        }).join('')}
      </ol>
    ` : `<p class="preserve-lines">${escapeHtml(sub.response)}</p>`;

    body = `
      <div class="feedback good">
        <strong>Submitted · ${escapeHtml(scoreLabel(sub, activity))}</strong>
        ${sub.feedback ? `<p class="preserve-lines">${escapeHtml(sub.feedback)}</p>` : ''}
      </div>
      ${testReview}
    `;
  } else {
    body = `
      <form class="submit-activity classroom-form" data-activity="${escapeHtml(activity.id)}">
        ${activity.kind === 'assignment' ? `
          <label>Your response
            <textarea name="response" rows="5" required maxlength="12000" placeholder="Write your answer here"></textarea>
          </label>
        ` : activity.questions.map((q, i) => `
          <fieldset class="lesson-question">
            <legend>${i + 1}. ${escapeHtml(q.prompt)}</legend>
            <div class="answers">
              ${q.options.map((opt, j) => `
                <label class="answer-option"><input type="radio" name="answer-${i}" value="${j}" required /> ${escapeHtml(opt)}</label>
              `).join('')}
            </div>
          </fieldset>
        `).join('')}
        <button class="primary" type="submit">Submit ${escapeHtml(activity.kind)}</button>
        <p class="muted small-note">You can submit once per ${escapeHtml(activity.kind)}.</p>
      </form>
    `;
  }

  return `
    <article class="card student-activity">
      <div class="session-head">
        <div>
          <span class="tag ${activity.kind === 'test' ? 'mint' : ''}">${activity.kind === 'test' ? 'Test' : 'Assignment'}</span>
          <h2>${escapeHtml(activity.title)}</h2>
        </div>
        <span class="tag ${sub ? 'mint' : 'peach'}">${sub ? 'Submitted' : 'To do'}</span>
      </div>
      <p class="muted">${escapeHtml(formatDueDate(activity.due))} · ${activity.points} ${activity.points === 1 ? 'point' : 'points'}</p>
      ${activity.instructions ? `<p class="preserve-lines">${escapeHtml(activity.instructions)}</p>` : ''}
      ${body}
    </article>
  `;
}

function render() {
  if (!signedIn) return renderSignInGate();

  const metricsHtml = view ? (() => {
    const assignable = view.activities.filter(a => a.kind !== 'lesson');
    return `
      <div class="classroom-metrics">
        <div class="card metric"><span>Work completed</span><strong>${view.submissions.length} / ${assignable.length}</strong></div>
        <div class="card metric"><span>Your study time</span><strong>${view.student.minutes} min</strong></div>
        <div class="card metric"><span>Your study checks</span><strong>${view.student.checks}</strong></div>
      </div>
    `;
  })() : '';

  root.innerHTML = `
    <section class="intro">
      <p class="eyebrow">Student classroom</p>
      <h1>Your classroom work.</h1>
      <p>Join your teacher’s classroom with a code, complete assignments and tests, and track feedback.</p>
    </section>

    <p id="classroom-notice" class="classroom-notice ${noticeIsError ? 'error' : ''}" role="status">${escapeHtml(notice)}</p>

    <section class="card classroom-controls">
      <label>Classroom
        <select id="class-select" ${classrooms.length ? '' : 'disabled'}>
          ${classrooms.length
            ? classrooms.map(c => `<option value="${escapeHtml(c.id)}" ${c.id === classId ? 'selected' : ''}>${escapeHtml(c.name)} · ${escapeHtml(c.level)} · ${escapeHtml(c.subject)} (${escapeHtml(c.teacher)})</option>`).join('')
            : '<option>No classrooms joined yet</option>'}
        </select>
      </label>
      <button class="soft-button" type="button" data-action="refresh">Refresh</button>
      ${classId ? '<button class="text-button" type="button" data-action="leave-class">Leave classroom</button>' : ''}

      <div class="profile-create">
        <form id="join-class-form" class="inline-form">
          <label>Join a classroom with code
            <input name="joinCode" required minlength="4" maxlength="16" placeholder="Enter 6-character join code" style="text-transform:uppercase" />
          </label>
          <button class="primary" type="submit">Join classroom</button>
        </form>
      </div>
    </section>

    ${metricsHtml}

    ${view ? `
      <section class="classroom-section">
        <p class="eyebrow">${escapeHtml(view.classroom.name)} · ${escapeHtml(view.classroom.subject)}</p>
        <h2>Lessons, assignments, and tests</h2>
        <div class="activity-grid">
          ${view.activities.length
            ? view.activities.map(renderActivity).join('')
            : '<div class="card"><p class="muted" style="margin:0">Your teacher has not published any work yet.</p></div>'}
        </div>
      </section>
    ` : `
      <section class="card empty-state classroom-section">
        <h2>No classroom selected</h2>
        <p class="muted">Enter a join code from your teacher above to access classroom lessons, assignments, and tests.</p>
        <a class="soft-button" href="study.html">Return to Study</a>
      </section>
    `}
  `;
}

root.addEventListener('change', event => {
  if (event.target.id === 'class-select') {
    const selected = event.target.value;
    run(async () => {
      classId = selected;
      localStorage.setItem(storageKey, classId);
      setNotice('');
      await loadAll();
    });
  }
});

root.addEventListener('click', event => {
  const openBtn = event.target.closest('.open-review-save');
  if (openBtn) {
    savingReviewKey = `${openBtn.dataset.activity}:${openBtn.dataset.qindex}`;
    render();
    return;
  }
  if (event.target.closest('.cancel-review-save')) {
    savingReviewKey = null;
    render();
    return;
  }
  const btn = event.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'refresh') {
    run(async () => {
      await loadAll();
      setNotice('Classroom refreshed.');
    });
  } else if (btn.dataset.action === 'leave-class' && classId) {
    if (!window.confirm('Leave this classroom? You can rejoin later with its join code.')) return;
    run(async () => {
      await apiJson(`/api/student/classrooms/${encodeURIComponent(classId)}/leave`, { method: 'DELETE' });
      classId = '';
      localStorage.removeItem(storageKey);
      await loadAll();
      setNotice('Left classroom.');
    });
  }
});

root.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const fd = new FormData(form);

  if (form.id === 'join-class-form') {
    run(async () => {
      const joined = await apiJson('/api/student/classrooms/join', {
        method: 'POST',
        body: JSON.stringify({ joinCode: fd.get('joinCode') }),
      });
      classId = joined.id;
      localStorage.setItem(storageKey, classId);
      await loadAll();
      setNotice(`Joined ${joined.name}.`);
    });
  } else if (form.classList.contains('submit-activity')) {
    run(async () => {
      const activity = view.activities.find(a => a.id === form.dataset.activity);
      const answers = activity.kind === 'test'
        ? activity.questions.map((_, i) => Number(fd.get(`answer-${i}`)))
        : [];
      await apiJson(
        `/api/student/classrooms/${encodeURIComponent(classId)}/activities/${encodeURIComponent(activity.id)}/submissions`,
        { method: 'POST', body: JSON.stringify({ response: fd.get('response') || '', answers }) }
      );
      await loadAll();
      setNotice('Your work was submitted.');
    });
  } else if (form.classList.contains('save-to-memory-form')) {
    run(async () => {
      const activity = view.activities.find(a => a.id === form.dataset.activity);
      const idx = Number(form.dataset.qindex);
      const q = activity.questions[idx];
      const sub = submissionFor(activity.id);
      await apiJson('/api/student/check-answer', {
        method: 'POST',
        body: JSON.stringify({
          questionId: `${activity.id}-q${idx}`,
          level: view.classroom.level,
          subject: view.classroom.subject,
          topic: activity.title,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correct,
          selectedIndex: sub.answers[idx],
          explain: q.explain || '',
          reasoning: fd.get('reasoning'),
        }),
      });
      savingReviewKey = null;
      setNotice('Saved to your personal Study review list.');
      render();
    });
  }
});

signOutBtn.addEventListener('click', async () => {
  await apiJson('/api/student/auth/logout', { method: 'POST' });
  classId = '';
  localStorage.removeItem(storageKey);
  setNotice('');
  await loadAll();
});

run(loadAll);
