const express = require("express");
const bodyParser = require("body-parser");
const cron = require("node-cron");
require("dotenv").config();
const { initDB, getDB } = require("./services/db");
const { handleText } = require("./services/messages");
const { generateWeeklyCodes } = require("./services/codes");

const app = express();
app.use(bodyParser.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "verify";

// Verify webhook
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode && token) {
    if (mode === "subscribe" && token === VERIFY_TOKEN) {
      console.log("Webhook verified");
      return res.status(200).send(challenge);
    } else {
      return res.sendStatus(403);
    }
  }
  res.sendStatus(400);
});

// Receive webhook
app.post("/webhook", (req, res) => {
  const body = req.body;
  if (body.object === "page") {
    (body.entry || []).forEach(entry => {
      const event = entry.messaging && entry.messaging[0];
      if (!event) return;
      const psid = event.sender && event.sender.id;
      if (event.message && event.message.text) {
        handleText(psid, event.message.text);
      }
    });
    return res.status(200).send("EVENT_RECEIVED");
  }
  res.sendStatus(404);
});

// Archive page
app.get("/archive", (req, res) => {
  const db = getDB();
  db.all("SELECT anime, ep, groupId, postId, createdAt FROM episodes ORDER BY createdAt DESC", [], (err, rows)=>{
    if (err) return res.status(500).send("DB error");
    const items = rows.map(r => {
      const dt = new Date(r.createdAt).toISOString().slice(0,19).replace('T',' ');
      const link = r.postId ? `https://facebook.com/${r.postId}` : "#";
      return `<li><b>${r.anime}</b> — حلقة ${r.ep} — مجموعة ${r.groupId} — <a href="${link}">رابط المنشور</a> — <small>${dt}</small></li>`;
    }).join("\n");
    res.send(`<!doctype html><meta charset="utf-8"><title>أرشيف الحلقات</title>
    <h1>أرشيف الحلقات المنشورة</h1>
    <ul>${items}</ul>
    <hr><p>🤖 البوت: ${process.env.BOT_NAME||'AnimeBot'} — 👨‍💻 المطور: <a href="https://www.facebook.com/profile.php?id=61555323903116">هذا الحساب</a></p>
    `);
  });
});

// Cron weekly codes: كل اثنين 09:00 UTC
cron.schedule("0 9 * * 1", () => {
  try { generateWeeklyCodes(); } catch(e) { console.error("codes cron:", e.message); }
});

initDB();
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("🚀 Bot running on port " + PORT));
