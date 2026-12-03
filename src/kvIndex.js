/**
 * memory key-value index backed by a plain array
 * avoids built-in Map/Set/object dictionary lookups
 */
class KVIndex {
  constructor() {
    // { key: string, type: 'string' | 'hash' | 'list', value: any, expiresAt: number | null }
    this.entries = [];
  }

  _findIndex(key) {
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].key === key) {
        return i;
      }
    }
    return -1;
  }

  _isExpired(entry) {
    return entry.expiresAt !== null && Date.now() >= entry.expiresAt;
  }

  getEntry(key) {
    const idx = this._findIndex(key);
    if (idx === -1) return null;

    if (this._isExpired(this.entries[idx])) {
      this.entries.splice(idx, 1);
      return null;
    }
    return this.entries[idx];
  }

  setEntry(key, type, value, expiresAt = null) {
    const idx = this._findIndex(key);
    const entry = { key, type, value, expiresAt };

    if (idx !== -1) {
      // replace existing entry
      this.entries[idx] = entry;
    } else {
      this.entries.push(entry);
    }
  }

  delete(key) {
    const idx = this._findIndex(key);
    if (idx === -1) return false;

    const expired = this._isExpired(this.entries[idx]);
    this.entries.splice(idx, 1);
    return !expired;
  }

  exists(key) {
    return this.getEntry(key) !== null;
  }

  keys() {
    const activeKeys = [];
    for (let i = this.entries.length - 1; i >= 0; i--) {
      if (this._isExpired(this.entries[i])) {
        this.entries.splice(i, 1);
      } else {
        activeKeys.push(this.entries[i].key);
      }
    }
    return activeKeys;
  }

  clear() {
    this.entries = [];
  }

  // used for BEGIN / COMMIT / ABORT transaction rollbacks
  clone() {
    const copy = new KVIndex();
    copy.entries = this.entries.map((entry) => ({
      key: entry.key,
      type: entry.type,
      value: Array.isArray(entry.value)
        ? entry.value.map((item) => (typeof item === 'object' ? { ...item } : item))
        : entry.value,
      expiresAt: entry.expiresAt,
    }));
    return copy;
  }
}

module.exports = KVIndex;