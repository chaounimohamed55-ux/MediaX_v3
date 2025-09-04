const crypto = require("crypto");
const { getDB } = require("./db");

function gen(length = 12) {
  return crypto.randomBytes(length).toString("hex").slice(0, length).toUpperCase();
}

function generateWeeklyCodes(count=20, uses=150, days=7) {
  const db = getDB();
  const now = Date.now();
  const expiresAt = now + days*24*60*60*1000;
  const stmt = db.prepare("INSERT INTO codes (code, maxUses, uses, expiresAt) VALUES (?,?,0,?)");
  for (let i=0;i<count;i++) stmt.run(gen(12), uses, expiresAt);
  stmt.finalize();
  console.log(`✅ Generated ${count} codes (uses=${uses}, days=${days})`);
}

function claimCode(callback) {
  const db = getDB();
  const now = Date.now();
  db.get("SELECT * FROM codes WHERE uses < maxUses AND expiresAt > ? LIMIT 1", [now], (err, row) => {
    if (err || !row) return callback(null);
    db.run("UPDATE codes SET uses = uses + 1 WHERE id = ?", [row.id], () => callback(row.code));
  });
}

module.exports = { generateWeeklyCodes, claimCode };
