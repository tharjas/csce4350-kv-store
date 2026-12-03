const KVIndex = require('./kvIndex');
const Storage = require('./storage');

/*
 * key-value database engine with append-only persistence and transactions
 */
class Database {
  constructor(dbPath) {
    this.index = new KVIndex();
    this.storage = new Storage(dbPath);
    this.inTransaction = false;
    this.txSnapshot = null;
    this.txBuffer = [];
    this._replayLog();
  }

  _replayLog() {
    const records = this.storage.readAll();
    for (let i = 0; i < records.length; i++) {
      this._applyRecord(records[i]);
    }
  }

  _persist(record) {
    if (this.inTransaction) {
      this.txBuffer.push(record);
    } else {
      this.storage.append(record);
    }
  }

  _applyRecord(rec) {
    switch (rec.op) {
      case 'SET':
        this.index.setEntry(rec.key, 'string', rec.value, null);
        break;
      case 'DEL':
        this.index.delete(rec.key);
        break;
      case 'EXPIRE': {
        const entry = this.index.getEntry(rec.key);
        if (entry) {
          entry.expiresAt = rec.expiresAt;
        }
        break;
      }
      case 'HSET':
        this._applyHSet(rec.key, rec.field, rec.value);
        break;
      case 'LPUSH':
        this._applyListPush(rec.key, rec.value, true);
        break;
      case 'RPUSH':
        this._applyListPush(rec.key, rec.value, false);
        break;
        case 'LPOP':
        this._applyListPop(rec.key, true);
        break;
      case 'RPOP':
        this._applyListPop(rec.key, false);
        break;
      case 'FLUSHDB':
        this.index.clear();
        break;
      default:
        break;
    }
  }

  // basic and multi-ops 

  set(key, value) {
    this.index.setEntry(key, 'string', value, null);
    this._persist({ op: 'SET', key, value });
    return 'OK';
  }

  get(key) {
    const entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'string') return null;
    return entry.value;
  }

  del(key) {
    const deleted = this.index.delete(key);
    if (deleted) {
      this._persist({ op: 'DEL', key });
      return 1;
    }
    return 0;
  }

  exists(key) {
    return this.index.exists(key) ? 1 : 0;
  }

  mset(pairs) {
    for (let i = 0; i < pairs.length; i += 2) {
      this.set(pairs[i], pairs[i + 1]);
    }
    return 'OK';
  }

  mget(keys) {
    return keys.map((k) => this.get(k));
  }

  // expiration

  expire(key, seconds) {
    const entry = this.index.getEntry(key);
    if (!entry) return 0;
    const expiresAt = Date.now() + seconds * 1000;
    entry.expiresAt = expiresAt;
    this._persist({ op: 'EXPIRE', key, expiresAt });
    return 1;
  }

  ttl(key) {
    const entry = this.index.getEntry(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    const remaining = Math.ceil((entry.expiresAt - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  }

  // range Queries

  range(start, end) {
    const allKeys = this.index.keys();
    return allKeys
      .filter((k) => (!start || k >= start) && (!end || k <= end))
      .sort();
  }

  // transactions

  begin() {
    if (this.inTransaction) return 'ERR already in transaction';
    this.inTransaction = true;
    this.txSnapshot = this.index.clone();
    this.txBuffer = [];
    return 'OK';
  }

  commit() {
    if (!this.inTransaction) return 'ERR no active transaction';
    this.storage.appendBatch(this.txBuffer);
    this.inTransaction = false;
    this.txSnapshot = null;
    this.txBuffer = [];
    return 'OK';
  }

  abort() {
    if (!this.inTransaction) return 'ERR no active transaction';
    this.index = this.txSnapshot;
    this.inTransaction = false;
    this.txSnapshot = null;
    this.txBuffer = [];
    return 'OK';
  }

  // hashes (array of { field, value } pairs, no built-in map/dict) 

  _applyHSet(key, field, value) {
    let entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'hash') {
      entry = { key, type: 'hash', value: [], expiresAt: null };
      this.index.setEntry(key, 'hash', entry.value, null);
    }
    for (let i = 0; i < entry.value.length; i++) {
      if (entry.value[i].field === field) {
        entry.value[i].value = value;
        return 0;
      }
    }
    entry.value.push({ field, value });
    return 1;
  }

  hset(key, field, value) {
    const isNew = this._applyHSet(key, field, value);
    this._persist({ op: 'HSET', key, field, value });
    return isNew;
  }

  hget(key, field) {
    const entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'hash') return null;
    for (let i = 0; i < entry.value.length; i++) {
      if (entry.value[i].field === field) {
        return entry.value[i].value;
      }
    }
    return null;
  }

  hgetall(key) {
    const entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'hash') return [];
    return entry.value;
  }

  // lists

  _applyListPush(key, value, prepend) {
    let entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'list') {
      entry = { key, type: 'list', value: [], expiresAt: null };
      this.index.setEntry(key, 'list', entry.value, null);
    }
    if (prepend) {
      entry.value.unshift(value);
    } else {
      entry.value.push(value);
    }
    return entry.value.length;
  }

  lpush(key, value) {
    const len = this._applyListPush(key, value, true);
    this._persist({ op: 'LPUSH', key, value });
    return len;
  }

  rpush(key, value) {
    const len = this._applyListPush(key, value, false);
    this._persist({ op: 'RPUSH', key, value });
    return len;
  }

  _applyListPop(key, fromLeft) {
    const entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'list' || entry.value.length === 0) {
      return null;
    }
    return fromLeft ? entry.value.shift() : entry.value.pop();
  }

  lpop(key) {
    const val = this._applyListPop(key, true);
    if (val !== null) {
      this._persist({ op: 'LPOP', key });
    }
    return val;
  }

  rpop(key) {
    const val = this._applyListPop(key, false);
    if (val !== null) {
      this._persist({ op: 'RPOP', key });
    }
    return val;
  }

  lrange(key, start, stop) {
    const entry = this.index.getEntry(key);
    if (!entry || entry.type !== 'list') return [];
    const list = entry.value;
    const len = list.length;
    let s = start < 0 ? len + start : start;
    let e = stop < 0 ? len + stop : stop;
    if (s < 0) s = 0;
    if (e >= len) e = len - 1;
    if (s > e || s >= len) return [];
    return list.slice(s, e + 1);
  }

  // counters & Management

  incr(key) {
    return this._changeCounter(key, 1);
  }

  decr(key) {
    return this._changeCounter(key, -1);
  }

  _changeCounter(key, delta) {
    const current = this.get(key);
    let num = 0;
    if (current !== null) {
      num = Number(current);
      if (!Number.isInteger(num)) {
        return 'ERR value is not an integer';
      }
    }
    const next = num + delta;
    this.set(key, String(next));
    return next;
  }

  flushdb() {
    this.index.clear();
    this._persist({ op: 'FLUSHDB' });
    return 'OK';
  }
}

module.exports = Database;