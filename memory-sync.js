// Keep the browser copy usable while syncing each profile to Geniffy when available.
export class GeniffyMemorySync {
  constructor(store, persist, onStatus) {
    this.store = store;
    this.persist = persist;
    this.onStatus = onStatus;
    this.mode = 'local';
    this.work = Promise.resolve();
  }

  status(mode) {
    this.mode = mode;
    this.onStatus(mode);
  }

  async request(student, options = {}) {
    const response = await fetch(`/api/learning-memory?student=${encodeURIComponent(student)}`, {
      cache: 'no-store', ...options,
    });
    if (response.status === 404) return { mode: 'local' };
    if (!response.ok) throw new Error('Learning memory is unavailable.');
    return response.json();
  }

  async load(student) {
    if (!student) return;
    this.status('loading');
    try {
      const result = await this.request(student);
      if (result.mode === 'local') return this.status('local');
      if (result.mode !== 'geniffy') throw new Error('Unknown memory mode.');
      this.status('geniffy');
      const state = this.store.state;
      const local = this.store.spaceFor(student);
      state.memoryPending ||= {};
      if (state.memoryPending[student] || (!result.space && (local.active.length || local.mastered.length))) {
        state.memoryPending[student] ||= 1;
        this.persist();
        await this.flush(student);
      } else if (result.space) {
        state.memorySpaces[student] = result.space;
        this.persist();
      }
    } catch {
      this.status('error');
    }
  }

  changed(student) {
    const state = this.store.state;
    state.memoryPending ||= {};
    state.memoryPending[student] = (state.memoryPending[student] || 0) + 1;
    this.persist();
    if (this.mode === 'geniffy') this.flush(student);
  }

  flush(student) {
    this.work = this.work.then(async () => {
      const state = this.store.state;
      const revision = state.memoryPending?.[student];
      if (this.mode !== 'geniffy' || !revision) return;
      const response = await this.request(student, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.store.spaceFor(student)),
      });
      if (response.mode !== 'geniffy') throw new Error('Geniffy is unavailable.');
      if (state.memoryPending[student] === revision) delete state.memoryPending[student];
      this.persist();
    }).catch(() => this.status('error'));
    return this.work;
  }
}
