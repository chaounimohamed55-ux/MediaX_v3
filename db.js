const sqlite3 = require("sqlite3").verbose();
let db;

function initDB() {
  db = new sqlite3.Database("./bot.db", (err) => {
    if (err) console.error("❌ DB error:", err);
    else {
      console.log("✅ DB connected");
      db.run(`CREATE TABLE IF NOT EXISTS codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT,
        maxUses INTEGER,
        uses INTEGER,
        expiresAt INTEGER
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        name TEXT
      )`);

      db.run(`CREATE TABLE IF NOT EXISTS episodes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        anime TEXT,
        ep TEXT,
        groupId TEXT,
        postId TEXT,
        createdAt INTEGER
      )`);
    }
  });
}

function getDB(){ return db; }

module.exports = { initDB, getDB };
