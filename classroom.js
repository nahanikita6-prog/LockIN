const role = document.body.dataset.role;
const root = document.querySelector('#classroom-app');
const storageKey = `lockin.classroom.${role}.v1`;
const apiRoot = '/api/classroom';
const blankQuestion = () => ({ prompt: '', options: ['', '', ''], correct: 0 });
const blankDraft = () => ({ kind: 'assignment', title: '', instructions: '', due: '', points: 10, questions: [blankQuestion()] });
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { /* Start with the demo class. */ }
let classId = saved.classId || 'demo-class';
let studentId = saved.studentId || '';
let teacherId = saved.teacherId || 'demo-teacher';
let classes = [];
let teachers = [];
let students = [];
let view = null;
let draft = blankDraft();
let notice = '';
let busy = false;
let openSetup = new URLSearchParams(location.search).get('setup') === '1';
let openClassSetup = false;

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function rememberSelection() { localStorage.setItem(storageKey, JSON.stringify({ classId, studentId, teacherId })); }
function finishSetup() {
  openSetup = false;
  if (location.search) history.replaceState(null, '', location.pathname);
}
async function api(path, options = {}) {
  const response = await fetch(apiRoot + path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : 'Could not complete the request. Please check the form.');
  return data;
}
function post(path, data, method = 'POST') { return api(path, { method, body: JSON.stringify(data) }); }
function classPath() { return `/classes/${encodeURIComponent(classId)}`; }
function flash(message) {
  notice = message;
  const el = document.querySelector('#classroom-notice');
  if (el) el.textContent = message;
  else root.innerHTML = `<p class="classroom-notice" role="alert">${escape(message)}</p><button class="soft-button" data-action="refresh">Try again</button>`;
}
async function run(action) {
  if (busy) return;
  busy = true;
  try { await action(); } catch (error) { flash(error.message || 'The classroom could not be loaded.'); }
  finally { busy = false; }
}
async function loadClasses() {
  classes = await api('/classes');
  if (role === 'teacher') {
    teachers = await api('/teachers');
    if (!teachers.some(item => item.id === teacherId)) teacherId = teachers[0]?.id || '';
  }
  const available = visibleClasses();
  if (!available.some(item => item.id === classId)) classId = available[0]?.id || '';
}
function visibleClasses() { return role === 'teacher' ? classes.filter(item => item.teacherId === teacherId) : classes; }
async function loadView() {
  view = null;
  students = [];
  if (!classId) { rememberSelection(); render(); return; }
  if (role === 'teacher') {
    view = await api(classPath() + '/teacher');
    students = view.students;
  } else {
    students = await api(classPath() + '/students');
    if (!students.some(item => item.id === studentId)) studentId = students[0]?.id || '';
    if (studentId) view = await api(classPath() + '/student/' + encodeURIComponent(studentId));
  }
  rememberSelection();
  render();
}
function classPicker() {
  const available = visibleClasses();
  return `<label>Classroom<select id="class-select" ${available.length ? '' : 'disabled'}>
    ${available.length ? available.map(item => `<option value="${escape(item.id)}" ${item.id === classId ? 'selected' : ''}>${escape(item.name)} · ${escape(item.teacher)}</option>`).join('') : '<option>No classrooms yet</option>'}
  </select></label>`;
}
function intro() {
  const teacher = role === 'teacher';
  return `<section class="intro"><p class="eyebrow">${teacher ? 'Teacher workspace' : 'Student classroom'}</p>
    <h1>${teacher ? 'Manage your classroom.' : 'Your classroom work.'}</h1>
    <p>${teacher ? 'Create assignments and tests, review submissions, and follow class progress.' : 'Find assigned work, complete tests, and see your results.'}</p></section>
    <div class="demo-notice">Shared demo workspace. Use fictional names and sample work only. Profiles and results are visible to everyone using this demo.</div>
    <p id="classroom-notice" class="classroom-notice" role="status">${escape(notice)}</p>`;
}
function controls() {
  if (role === 'teacher') return `<section class="card classroom-controls">
    <label>Teacher profile<select id="teacher-select" ${teachers.length ? '' : 'disabled'}>
      ${teachers.map(item => `<option value="${escape(item.id)}" ${item.id === teacherId ? 'selected' : ''}>${escape(item.name)}</option>`).join('')}
    </select></label>
    ${classPicker()}<button class="soft-button" type="button" data-action="refresh">Refresh</button>
    <details class="profile-create" ${openSetup ? 'open' : ''}><summary>Create a teacher profile</summary>
      <form id="create-teacher" class="classroom-form"><label>Teacher display name<input name="name" required maxlength="60" placeholder="e.g. Ms. Sen"></label>
        <button class="primary" type="submit">Create teacher profile</button></form></details>
    <details class="profile-create" ${openClassSetup ? 'open' : ''}><summary>Create a classroom for this teacher</summary>
      <form id="create-class" class="classroom-form">
        <label>Classroom name<input name="name" required maxlength="80" placeholder="e.g. Class 8 Science"></label>
        <button class="primary" type="submit" ${teacherId ? '' : 'disabled'}>Create classroom</button>
      </form></details>
    </section>`;
  return `<section class="card classroom-controls">${classPicker()}
    <label>Student profile<select id="student-select" ${students.length ? '' : 'disabled'}>
      ${students.length ? students.map(item => `<option value="${escape(item.id)}" ${item.id === studentId ? 'selected' : ''}>${escape(item.name)}</option>`).join('') : '<option>No students yet</option>'}
    </select></label><button class="soft-button" type="button" data-action="refresh">Refresh</button>
    <details class="profile-create" ${openSetup ? 'open' : ''}><summary>Create a student profile</summary>
      <form id="create-student" class="classroom-form"><label>Student display name<input name="name" required maxlength="60" placeholder="Fictional name"></label>
        <button class="primary" type="submit">Add student to classroom</button></form></details></section>`;
}
function dueLabel(due) {
  if (!due) return 'No due date';
  const date = new Date(`${due}T12:00:00`);
  return `Due ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}
function tag(activity) { return `<span class="tag ${activity.kind === 'test' ? 'mint' : ''}">${activity.kind === 'test' ? 'Test' : 'Assignment'}</span>`; }
function scoreLabel(sub, activity) { return sub.score == null ? 'Awaiting review' : `${sub.score} / ${activity.points} points`; }
function submissionFor(activityId, studentId) {
  return (view?.submissions || []).find(item => item.activityId === activityId && item.studentId === studentId);
}
function metrics(items) {
  return `<div class="classroom-metrics">${items.map(([label, value]) => `<div class="card metric"><span>${escape(label)}</span><strong>${escape(value)}</strong></div>`).join('')}</div>`;
}
function questionEditor(q, i) {
  return `<fieldset class="lesson-question question-editor"><legend>Question ${i + 1}</legend>
    <label>Question text<input name="qPrompt-${i}" value="${escape(q.prompt)}" required maxlength="500"></label>
    ${q.options.map((option, j) => `<label>Option ${j + 1}<input name="qOption-${i}-${j}" value="${escape(option)}" required maxlength="300"></label>`).join('')}
    <label>Correct option<select name="qCorrect-${i}">${q.options.map((_, j) => `<option value="${j}" ${q.correct === j ? 'selected' : ''}>Option ${j + 1}</option>`).join('')}</select></label>
    ${draft.questions.length > 1 ? `<button class="text-button" type="button" data-action="remove-question" data-index="${i}">Remove question</button>` : ''}
  </fieldset>`;
}
function composer() {
  return `<section class="card classroom-section"><p class="eyebrow">Publish work</p><h2>Create an assignment or test</h2>
    <form id="create-activity" class="classroom-form">
      <div class="form-columns"><label>Activity type<select name="kind"><option value="assignment" ${draft.kind === 'assignment' ? 'selected' : ''}>Assignment</option><option value="test" ${draft.kind === 'test' ? 'selected' : ''}>Test</option></select></label>
      <label>Due date (optional)<input type="date" name="due" value="${escape(draft.due)}"></label></div>
      <label>Title<input name="title" required maxlength="100" value="${escape(draft.title)}" placeholder="e.g. Fractions practice"></label>
      <label>Instructions<textarea name="instructions" maxlength="4000" rows="3" ${draft.kind === 'assignment' ? 'required' : ''} placeholder="Describe the work for students">${escape(draft.instructions)}</textarea></label>
      ${draft.kind === 'assignment' ? `<label>Maximum points<input name="points" type="number" min="1" max="100" required value="${escape(draft.points)}"></label>` : `
        <div class="question-editors">${draft.questions.map(questionEditor).join('')}</div>
        ${draft.questions.length < 10 ? '<button class="soft-button" type="button" data-action="add-question">Add question</button>' : ''}
        <p class="muted small-note">Each question is worth one point. Tests are marked automatically.</p>`}
      <button class="primary" type="submit">Publish ${draft.kind}</button>
    </form></section>`;
}
function captureDraft() {
  const form = document.querySelector('#create-activity');
  if (!form) return;
  const data = new FormData(form);
  draft.title = data.get('title') || '';
  draft.instructions = data.get('instructions') || '';
  draft.due = data.get('due') || '';
  if (data.has('points')) draft.points = Number(data.get('points'));
  if (form.querySelector('.question-editor')) {
    draft.questions = draft.questions.map((q, i) => ({
      prompt: data.get(`qPrompt-${i}`) || '',
      options: q.options.map((_, j) => data.get(`qOption-${i}-${j}`) || ''),
      correct: Number(data.get(`qCorrect-${i}`)),
    }));
  }
  draft.kind = data.get('kind') || 'assignment';
}
function teacherRoster() {
  const activities = view.activities;
  const total = activities.length;
  return `<section class="card classroom-section"><p class="eyebrow">Class progress</p><h2>Student roster</h2>
    ${students.length ? `<div class="table-wrap"><table class="classroom-table"><thead><tr><th>Student</th><th>Work done</th><th>Study time</th><th>Study checks</th></tr></thead><tbody>
      ${students.map(student => {
        const completed = view.submissions.filter(sub => sub.studentId === student.id).length;
        return `<tr><th scope="row">${escape(student.name)}</th><td>${completed} / ${total}</td><td>${student.minutes} min</td><td>${student.checks}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="muted">Students can create a profile from the Classroom page.</p>'}
  </section>`;
}
function teacherSubmission(sub, activity) {
  const student = students.find(item => item.id === sub.studentId);
  const answerList = activity.kind === 'test' ? `<ol class="answer-review">${sub.answers.map((answer, i) =>
    `<li>${escape(activity.questions[i]?.prompt)} — ${escape(activity.questions[i]?.options[answer] ?? 'No answer')}</li>`).join('')}</ol>` :
    `<p class="preserve-lines">${escape(sub.response)}</p>`;
  return `<article class="submission-card"><div class="session-head"><strong>${escape(student?.name || 'Student')}</strong><span class="tag ${sub.score != null ? 'mint' : ''}">${escape(scoreLabel(sub, activity))}</span></div>
    ${answerList}${activity.kind === 'assignment' ? `<form class="grade-form classroom-form" data-activity="${escape(activity.id)}" data-student="${escape(sub.studentId)}">
      <div class="form-columns"><label>Score out of ${activity.points}<input name="score" type="number" min="0" max="${activity.points}" step="0.5" required value="${sub.score == null ? '' : escape(sub.score)}"></label>
      <label>Feedback<input name="feedback" maxlength="2000" value="${escape(sub.feedback)}" placeholder="Add feedback"></label></div>
      <button class="soft-button" type="submit">Save grade</button></form>` : ''}</article>`;
}
function teacherActivities() {
  return `<section class="card classroom-section"><p class="eyebrow">Published work</p><h2>Submissions and results</h2>
    ${view.activities.length ? view.activities.map(activity => {
      const subs = view.submissions.filter(sub => sub.activityId === activity.id);
      return `<details class="activity-detail"><summary>${tag(activity)} <strong>${escape(activity.title)}</strong><span class="muted">${subs.length} / ${students.length} submitted</span></summary>
        <p class="preserve-lines muted">${escape(activity.instructions)}</p><p class="muted">${escape(dueLabel(activity.due))} · ${activity.points} points</p>
        ${subs.length ? subs.map(sub => teacherSubmission(sub, activity)).join('') : '<p class="muted">No submissions yet.</p>'}</details>`;
    }).join('') : '<p class="muted">Publish your first assignment or test to get started.</p>'}
  </section>`;
}
function studyTotals() {
  try {
    const profile = JSON.parse(localStorage.getItem('lockin.v1'))?.profile;
    if (!profile) return null;
    const seconds = Object.values(profile.days || {}).reduce((sum, day) => sum + Number(day.seconds ?? (day.minutes || 0) * 60), 0);
    return { minutes: Math.floor(seconds / 60), checks: (profile.checks || []).length };
  } catch { return null; }
}
function studentActivity(activity) {
  const sub = submissionFor(activity.id, studentId);
  const body = sub ? `<div class="feedback good"><strong>Submitted · ${escape(scoreLabel(sub, activity))}</strong>
    ${sub.feedback ? `<p class="preserve-lines">${escape(sub.feedback)}</p>` : ''}</div>
    ${activity.kind === 'assignment' ? `<p class="preserve-lines">${escape(sub.response)}</p>` : ''}` :
    `<form class="submit-activity classroom-form" data-activity="${escape(activity.id)}">
      ${activity.kind === 'assignment' ? '<label>Your response<textarea name="response" rows="5" required maxlength="12000" placeholder="Write your answer here"></textarea></label>' :
        activity.questions.map((q, i) => `<fieldset class="lesson-question"><legend>${i + 1}. ${escape(q.prompt)}</legend><div class="answers">
          ${q.options.map((option, j) => `<label class="answer-option"><input type="radio" name="answer-${i}" value="${j}" required> ${escape(option)}</label>`).join('')}
        </div></fieldset>`).join('')}
      <button class="primary" type="submit">Submit ${activity.kind}</button><p class="muted small-note">You can submit once per activity.</p></form>`;
  return `<article class="card student-activity"><div class="session-head"><div>${tag(activity)}<h2>${escape(activity.title)}</h2></div>
    <span class="tag ${sub ? 'mint' : ''}">${sub ? 'Submitted' : 'To do'}</span></div>
    <p class="muted">${escape(dueLabel(activity.due))} · ${activity.points} points</p>
    <p class="preserve-lines">${escape(activity.instructions)}</p>${body}</article>`;
}
function studentContent() {
  if (!view) return '<section class="card empty-state"><h2>No student profile yet</h2><p class="muted">Create a fictional student profile in this classroom.</p></section>';
  const completed = view.submissions.length;
  const totals = studyTotals();
  return `${metrics([['Work completed', `${completed} / ${view.activities.length}`], ['Shared study time', `${view.student.minutes} min`], ['Shared study checks', view.student.checks]])}
    <section class="card classroom-section"><p class="eyebrow">Study progress</p><h2>Share a study summary</h2>
      <p class="muted">${totals ? `This browser has ${totals.minutes} study minutes and ${totals.checks} checks. Sharing updates the selected demo profile with these totals.` : 'Set up a study profile on the Study page to share its totals.'} No study notes or names are included.</p>
      ${totals ? '<button class="soft-button" type="button" data-action="share-study">Share this browser’s totals</button>' : '<a class="soft-button" href="study.html">Open Study</a>'}</section>
    <section class="classroom-section"><p class="eyebrow">Assigned work</p><h2>Assignments and tests</h2>
      <div class="activity-grid">${view.activities.length ? view.activities.map(studentActivity).join('') : '<p class="muted">Your teacher has not published any work yet.</p>'}</div></section>`;
}
function render() {
  root.innerHTML = intro() + controls() + (role === 'teacher' ? view ?
    `${metrics([['Students', students.length], ['Published activities', view.activities.length], ['Submissions', view.submissions.length]])}
     ${composer()}${teacherRoster()}${teacherActivities()}` : '<p class="muted">Create a classroom to begin.</p>' : studentContent());
}

root.addEventListener('change', event => {
  if (event.target.id === 'teacher-select') {
    const selected = event.target.value;
    run(async () => { teacherId = selected; classId = ''; draft = blankDraft(); notice = ''; await loadClasses(); await loadView(); });
  } else if (event.target.id === 'class-select') {
    const selected = event.target.value;
    run(async () => { classId = selected; studentId = ''; notice = ''; draft = blankDraft(); await loadView(); });
  } else if (event.target.id === 'student-select') {
    const selected = event.target.value;
    run(async () => { studentId = selected; notice = ''; await loadView(); });
  } else if (event.target.name === 'kind' && event.target.closest('#create-activity')) {
    captureDraft(); render();
  }
});
root.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'add-question' || action === 'remove-question') {
    captureDraft();
    if (action === 'add-question' && draft.questions.length < 10) draft.questions.push(blankQuestion());
    if (action === 'remove-question' && draft.questions.length > 1) draft.questions.splice(Number(button.dataset.index), 1);
    render();
  } else if (action === 'refresh') run(async () => {
    if (role === 'teacher') captureDraft();
    await loadClasses(); await loadView(); flash('Classroom refreshed.');
  });
  else if (action === 'share-study') run(async () => {
    const totals = studyTotals();
    if (!totals) throw new Error('No study profile found in this browser.');
    await post(classPath() + `/students/${encodeURIComponent(studentId)}/study`, totals, 'PUT');
    await loadView(); flash('Study totals shared with the demo classroom.');
  });
});
root.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  run(async () => {
    if (form.id === 'create-teacher') {
      const item = await post('/teachers', { name: data.get('name') });
      teacherId = item.id; classId = ''; draft = blankDraft(); finishSetup(); openClassSetup = true;
      await loadClasses(); await loadView(); flash('Teacher profile created. Add a classroom to publish work.');
    } else if (form.id === 'create-class') {
      const item = await post('/classes', { name: data.get('name'), teacher_id: teacherId });
      classId = item.id; studentId = ''; draft = blankDraft(); openClassSetup = false;
      await loadClasses(); await loadView(); flash('Teacher profile and classroom created.');
    } else if (form.id === 'create-student') {
      const item = await post(classPath() + '/students', { name: data.get('name') });
      studentId = item.id; finishSetup(); await loadView(); flash('Student profile created.');
    } else if (form.id === 'create-activity') {
      captureDraft();
      await post(classPath() + '/activities', { ...draft, due: draft.due || null,
        points: draft.points, questions: draft.kind === 'test' ? draft.questions : [] });
      const kind = draft.kind; draft = blankDraft(); await loadView(); flash(`${kind === 'test' ? 'Test' : 'Assignment'} published.`);
    } else if (form.classList.contains('submit-activity')) {
      const activity = view.activities.find(item => item.id === form.dataset.activity);
      const answers = activity.kind === 'test' ? activity.questions.map((_, i) => Number(data.get(`answer-${i}`))) : [];
      await post(classPath() + `/activities/${encodeURIComponent(activity.id)}/submissions?student_id=${encodeURIComponent(studentId)}`,
        { response: data.get('response') || '', answers });
      await loadView(); flash('Your work was submitted.');
    } else if (form.classList.contains('grade-form')) {
      await post(classPath() + `/activities/${encodeURIComponent(form.dataset.activity)}/submissions/${encodeURIComponent(form.dataset.student)}`,
        { score: Number(data.get('score')), feedback: data.get('feedback') || '' }, 'PUT');
      await loadView(); flash('Grade and feedback saved.');
    }
  });
});

run(async () => { await loadClasses(); await loadView(); });
