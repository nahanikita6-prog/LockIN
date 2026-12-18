import { apiJson, escapeHtml } from './api.js';

async function loadSessionCards() {
  try {
    const session = await apiJson('/api/session');
    if (session.student) {
      const box = document.querySelector('#student-home-actions');
      box.innerHTML = `
        <span class="home-status">Signed in as ${escapeHtml(session.student.name)}</span>
        <a class="primary" href="study.html">Open Study Workspace</a>
        <a class="soft-button" href="student.html">Open Student Classroom</a>
        <a class="workspace-return" href="study.html?mode=register">Create another student profile</a>
      `;
    }
    if (session.teacher) {
      const box = document.querySelector('#teacher-home-actions');
      box.innerHTML = `
        <span class="home-status">Signed in as ${escapeHtml(session.teacher.name)}</span>
        <a class="primary" href="teacher.html">Open Teacher Workspace</a>
        <a class="soft-button" href="teacher.html?view=insights">View Class Insights</a>
        <a class="workspace-return" href="teacher.html?mode=register">Create another teacher profile</a>
      `;
    }
  } catch {
    // Keep default sign-in / create-profile links when offline.
  }
}

loadSessionCards();
