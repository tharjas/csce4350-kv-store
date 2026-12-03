# Simple Persistent Key-Value Store (CSCE 4350)

- **Name:** Eden Kutch
- **EUID:** eck0047
- **Student ID:** 11686771

## Overview
persistent command-line key-value store built with Node.js using an append-only log (`data.db`) and a custom linear-scan in-memory index (no built-in dictionary/map structures).

## Supported Commands
- **Basic:** `SET <key> <value>`, `GET <key>`, `EXIT`
- **Deletion & Existence:** `DEL <key>`, `EXISTS <key>`
- **Multi-ops:** `MSET <k1> <v1> ...`, `MGET <k1> <k2> ...`
- **Expiration:** `EXPIRE <key> <seconds>`, `TTL <key>`
- **Range Queries:** `RANGE <start> <end>`
- **Transactions:** `BEGIN`, `COMMIT`, `ABORT`
- **Hashes:** `HSET <hash> <key> <value>`, `HGET <hash> <key>`, `HGETALL <hash>`
- **Lists:** `LPUSH <key> <value>`, `RPUSH <key> <value>`, `LPOP <key>`, `RPOP <key>`, `LRANGE <key> <start> <stop>`
- **Counters & Management:** `INCR <key>`, `DECR <key>`, `FLUSHDB`

## Running & Testing
```bash
# Run the CLI
node index.js

# Run unit tests
npm test

# Run linter
npm run lint
```

## Gradebot Results
![Gradebot Results](gradebot_screenshot.png)
