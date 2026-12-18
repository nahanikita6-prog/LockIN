// Keep browser progress and the database in sync for each learner profile.
const META_KEY = 'lockin.progress-sync.v1';

export class ProgressSync {
  constructor(state, persistLocal, onStatus) {
    this.state = state;
    this.persistLocal = persistLocal;
    this.onStatus = onStatus;
    this.work = Promise.resolve();
    try { this.meta = JSON.parse(localStorage.getItem(META_KEY)) || {}; }
    catch { this.meta = {}; }
    this.snapshots = new Map(this.profiles().map(profile => [profile.id, this.snapshot(profile.id)]));
  }

  profiles() {
    return [this.state.profile, ...(this.state.otherProfiles || [])].filter(Boolean);
  }

  snapshot(id) {
    const profile = this.profiles().find(item => item.id === id);
    if (!profile) return null;
    return JSON.stringify({
      profile,
      memory: this.state.memorySpaces?.[id] || { active: [], mastered: [] },
    });
  }

  metadata(id) {
    return this.meta[id] ||= { version: 0, dirty: false, conflict: false };
  }

  saveMeta() {
    localStorage.setItem(META_KEY, JSON.stringify(this.meta));
    this.refreshStatus();
  }

  refreshStatus() {
    const id = this.state.profile?.id;
    const meta = id && this.meta[id];
    this.onStatus(meta?.conflict ? 'conflict' : meta?.dirty ? 'pending' : meta?.version ? 'saved' : 'loading');
  }

  capture() {
    for (const profile of this.profiles()) {
      const snapshot = this.snapshot(profile.id);
      if (this.snapshots.get(profile.id) === snapshot) continue;
      this.snapshots.set(profile.id, snapshot);
      this.metadata(profile.id).dirty = true;
      this.saveMeta();
      this.queue(profile.id);
    }
  }

  queue(id) {
    this.work = this.work.then(async () => {
      const meta = this.metadata(id);
      const snapshot = this.snapshot(id);
      if (!meta.dirty || meta.conflict || !snapshot) return;
      try {
        const response = await fetch('/api/progress/' + encodeURIComponent(id), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...JSON.parse(snapshot), version: meta.version }),
        });
        if (response.status === 409) {
          meta.conflict = true;
        } else {
          if (!response.ok) throw new Error('Progress could not be saved.');
          const record = await response.json();
          meta.version = record.version;
          if (this.snapshot(id) === snapshot) meta.dirty = false;
        }
      } catch {
        // Keep the browser copy marked for retry.
      }
      this.saveMeta();
    });
    return this.work;
  }

  applyRecord(id, record) {
    if (this.state.profile?.id === id) this.state.profile = record.profile;
    else this.state.otherProfiles = (this.state.otherProfiles || []).map(profile => profile.id === id ? record.profile : profile);
    this.state.memorySpaces ||= {};
    this.state.memorySpaces[id] = record.memory;
    this.snapshots.set(id, this.snapshot(id));
    this.meta[id] = { version: record.version, dirty: false, conflict: false };
    this.persistLocal();
    this.saveMeta();
  }

  async load(id) {
    if (!id) return;
    await this.work;
    const meta = this.metadata(id);
    if (meta.dirty) {
      await this.queue(id);
      this.refreshStatus();
      return;
    }
    try {
      const response = await fetch('/api/progress/' + encodeURIComponent(id), { cache: 'no-store' });
      if (response.status === 404) {
        meta.version = 0;
        meta.dirty = true;
        this.saveMeta();
        await this.queue(id);
      } else {
        if (!response.ok) throw new Error('Progress could not be loaded.');
        this.applyRecord(id, await response.json());
      }
    } catch {
      meta.dirty = true;
      this.saveMeta();
    }
  }

  async retry() {
    for (const profile of this.profiles()) {
      if (this.metadata(profile.id).dirty) this.queue(profile.id);
    }
    await this.work;
    this.refreshStatus();
  }

  async migrateProfiles() {
    for (const profile of this.profiles()) {
      if (!this.meta[profile.id]?.version) await this.load(profile.id);
    }
  }

  async resolve(id, keepLocal) {
    try {
      const response = await fetch('/api/progress/' + encodeURIComponent(id), { cache: 'no-store' });
      if (!response.ok) return false;
      const record = await response.json();
      if (!keepLocal) this.applyRecord(id, record);
      else {
        this.meta[id] = { version: record.version, dirty: true, conflict: false };
        this.saveMeta();
        await this.queue(id);
      }
      return true;
    } catch { return false; }
  }
}
