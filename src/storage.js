const fs = require('fs');
const path = require('path');

/**
 * append-only log storage backed by data.db
 * every write is stored as a single JSON line so it can be replayed on startup
 */
class Storage {
  constructor(filePath = path.join(process.cwd(), 'data.db')) {
    this.filePath = filePath;
    this.ensureFile();
  }

  // make sure data.db exists on disk
  ensureFile() {
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '', 'utf8');
    }
  }

  // append a single operation to data.db
  append(record) {
    const line = `${JSON.stringify(record)}\n`;
    fs.appendFileSync(this.filePath, line, 'utf8');
  }

  // append multiple operations
  appendBatch(records) {
    if (!records || records.length === 0) return;
    const chunk = `${records.map((r) => JSON.stringify(r)).join('\n')}\n`;
    fs.appendFileSync(this.filePath, chunk, 'utf8');
  }

  // read and parse all log entries from data.db for startup replay
  readAll() {
    if (!fs.existsSync(this.filePath)) {
      return [];
    }

    const content = fs.readFileSync(this.filePath, 'utf8');
    const lines = content.split('\n');
    const records = [];

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) continue;
      try {
        records.push(JSON.parse(trimmed));
      } catch {
        // ignore partial/corrupted trailing line
      }
    }

    return records;
  }
}

module.exports = Storage;