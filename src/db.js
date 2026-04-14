const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const DEFAULT_DB_PATH = path.join(process.cwd(), "tasks.sqlite");

function openDb(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  const db = new sqlite3.Database(dbPath);
  db.exec("PRAGMA foreign_keys = ON;");
  return db;
}

function run(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row ?? null);
    });
  });
}

function all(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows ?? []);
    });
  });
}

async function initDb(db) {
  await run(
    db,
    `
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('todo', 'done')),
      createdAt TEXT NOT NULL
    );
  `.trim()
  );
}

module.exports = {
  openDb,
  initDb,
  run,
  get,
  all
};

