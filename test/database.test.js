const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const Database = require('../src/database');

describe('KV Store Database', () => {
  let tmpDir;
  let dbPath;
  let db;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-test-'));
    dbPath = path.join(tmpDir, 'data.db');
    db = new Database(dbPath);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('sets, gets, overwrites, and deletes keys', () => {
    assert.equal(db.set('a', '1'), 'OK');
    assert.equal(db.get('a'), '1');
    assert.equal(db.set('a', '2'), 'OK');
    assert.equal(db.get('a'), '2');
    assert.equal(db.exists('a'), 1);
    assert.equal(db.del('a'), 1);
    assert.equal(db.exists('a'), 0);
    assert.equal(db.get('missing'), null);
  });

  it('persists data across restarts', () => {
    db.set('persist', 'hello');
    const reopened = new Database(dbPath);
    assert.equal(reopened.get('persist'), 'hello');
  });

  it('supports MSET, MGET, and RANGE', () => {
    db.mset(['b', '2', 'a', '1', 'c', '3']);
    assert.deepEqual(db.mget(['a', 'c', 'z']), ['1', '3', null]);
    assert.deepEqual(db.range('a', 'b'), ['a', 'b']);
    assert.deepEqual(db.range('b', ''), ['b', 'c']);
  });

  it('supports transactions (BEGIN, COMMIT, ABORT)', () => {
    db.set('x', '1');
    db.begin();
    db.set('x', '2');
    assert.equal(db.get('x'), '2');
    db.abort();
    assert.equal(db.get('x'), '1');

    db.begin();
    db.set('x', '3');
    db.commit();
    const reopened = new Database(dbPath);
    assert.equal(reopened.get('x'), '3');
  });

  it('supports hashes, lists, counters, and FLUSHDB', () => {
    db.hset('user', 'name', 'eden');
    assert.equal(db.hget('user', 'name'), 'eden');

    db.rpush('nums', '1');
    db.lpush('nums', '0');
    assert.deepEqual(db.lrange('nums', 0, -1), ['0', '1']);
    assert.equal(db.lpop('nums'), '0');

    assert.equal(db.incr('count'), 1);
    assert.equal(db.decr('count'), 0);

    db.flushdb();
    assert.equal(db.exists('count'), 0);
  });
});