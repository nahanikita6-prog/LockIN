// Shared client utilities for LockIN frontend pages.

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

export function formatErrorDetail(data, fallback = 'Could not complete the request. Please check your input.') {
  if (!data) return fallback;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail)) {
    const messages = data.detail.map(item => item?.msg).filter(Boolean);
    if (messages.length) return messages.join(' ');
  }
  return fallback;
}

export async function apiJson(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(formatErrorDetail(data));
    err.status = response.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function todayKey() {
  return new Date().toLocaleDateString('en-CA');
}

export function greetingForNow(name) {
  const first = String(name || '').trim().split(/\s+/)[0] || 'there';
  const hour = new Date().getHours();
  const timeWord = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return `${timeWord}, ${first}`;
}

export function formatDueDate(due) {
  if (!due) return 'No due date';
  const date = new Date(`${due}T12:00:00`);
  if (Number.isNaN(date.getTime())) return String(due);
  return `Due ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export function formatShortDate(iso) {
  if (!iso) return 'recently';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'recently';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
