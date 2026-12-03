const readline = require('readline');
const Database = require('./src/database');

const db = new Database();

function handleCommand(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(/\s+/);
  const cmd = parts[0].toUpperCase();

  switch (cmd) {
    case 'SET': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      return db.set(parts[1], parts.slice(2).join(' '));
    }
    case 'GET': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      const val = db.get(parts[1]);
      return val === null ? '' : val;
    }
    case 'DEL': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      return String(db.del(parts[1]));
    }
    case 'EXISTS': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      return String(db.exists(parts[1]));
    }
    case 'MSET': {
      if (parts.length < 3 || (parts.length - 1) % 2 !== 0) {
        return 'ERR wrong number of arguments';
      }
      return db.mset(parts.slice(1));
    }
    case 'MGET': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      const vals = db.mget(parts.slice(1));
      return vals.map((v) => (v === null ? 'nil' : v)).join('\n');
    }
    case 'EXPIRE': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      const seconds = Number(parts[2]);
      if (Number.isNaN(seconds)) return 'ERR value is not a number';
      return String(db.expire(parts[1], seconds));
    }
    case 'TTL': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      return String(db.ttl(parts[1]));
    }
    case 'RANGE': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      const stripQuotes = (s) => (s === '""' || s === "''" ? '' : s.replace(/^["']|["']$/g, ''));
      const start = stripQuotes(parts[1]);
      const end = stripQuotes(parts[2]);
      const keys = db.range(start, end);
      return keys.length > 0 ? `${keys.join('\n')}\nEND` : 'END';
    }
    case 'BEGIN':
      return db.begin();
    case 'COMMIT':
      return db.commit();
    case 'ABORT':
      return db.abort();
    case 'HSET': {
      if (parts.length < 4) return 'ERR wrong number of arguments';
      return String(db.hset(parts[1], parts[2], parts.slice(3).join(' ')));
    }
    case 'HGET': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      const val = db.hget(parts[1], parts[2]);
      return val === null ? 'nil' : val;
    }
    case 'HGETALL': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      const pairs = db.hgetall(parts[1]);
      if (pairs.length === 0) return '';
      return pairs.map((p) => `${p.field}\n${p.value}`).join('\n');
    }
    case 'LPUSH': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      return String(db.lpush(parts[1], parts.slice(2).join(' ')));
    }
    case 'RPUSH': {
      if (parts.length < 3) return 'ERR wrong number of arguments';
      return String(db.rpush(parts[1], parts.slice(2).join(' ')));
    }
    case 'LPOP': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      const val = db.lpop(parts[1]);
      return val === null ? '' : val;
    }
    case 'RPOP': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      const val = db.rpop(parts[1]);
      return val === null ? '' : val;
    }
    case 'LRANGE': {
      if (parts.length < 4) return 'ERR wrong number of arguments';
      const start = Number(parts[2]);
      const stop = Number(parts[3]);
      if (Number.isNaN(start) || Number.isNaN(stop)) {
        return 'ERR value is not an integer';
      }
      const items = db.lrange(parts[1], start, stop);
      return items.length > 0 ? items.join('\n') : '';
    }
    case 'INCR': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      return String(db.incr(parts[1]));
    }
    case 'DECR': {
      if (parts.length < 2) return 'ERR wrong number of arguments';
      return String(db.decr(parts[1]));
    }
    case 'FLUSHDB':
      return db.flushdb();
    case 'EXIT':
      return '__EXIT__';
    default:
      return `ERR unknown command '${cmd}'`;
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false,
});

rl.on('line', (line) => {
  const result = handleCommand(line);
  if (result === '__EXIT__') {
    rl.close();
    process.exit(0);
  }
  if (result !== null) {
    process.stdout.write(`${result}\n`);
  }
});

module.exports = { handleCommand, db };