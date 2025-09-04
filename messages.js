const { sendText } = require("./sender");
const { generateWeeklyCodes, claimCode } = require("./codes");
const { addGroup, listGroups, postToGroup } = require("./groups");
const { getDB } = require("./db");

const ADMIN_ID = process.env.ADMIN_ID || "";
const BOT_NAME = process.env.BOT_NAME || "AnimeBot";
const PUBLISHER_NAME = process.env.PUBLISHER_NAME || "ميديا اكس";
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || "";

const sessions = new Map();

function help(psid){
  sendText(psid, [
    "الأوامر:",
    "• مساعدة — عرض هذه القائمة",
    "• كود — استلام كود (إن وجد)",
    "• نشر — نشر حلقة/فصل في مجموعة",
    "• أرشيف — رابط كل الحلقات المنشورة",
    "",
    "للمدراء:",
    "• /addgroup <id> [name] — إضافة مجموعة",
    "• /listgroups — عرض المجموعات",
    "• /gencodes [count uses days] — توليد أكواد"
  ].join("\n"));
}

function startPublishFlow(psid){
  sessions.set(psid, { step: 1, data: {} });
  sendText(psid, "أدخل اسم الأنمي:");
}

function handleText(psid, text){
  const low = text.trim().toLowerCase();

  // Admin commands
  if (psid === ADMIN_ID && low.startsWith("/addgroup")) {
    const parts = text.split(/\s+/);
    const id = parts[1];
    const name = parts.slice(2).join(" ") || "";
    if (!id) return sendText(psid, "استخدم: /addgroup <groupId> [name]");
    addGroup(id, name, (err)=>{
      if (err) sendText(psid, "فشل إضافة المجموعة.");
      else sendText(psid, `تمت إضافة المجموعة: ${id} ${name?'- '+name:''}`);
    });
    return;
  }
  if (psid === ADMIN_ID && low.startsWith("/listgroups")) {
    listGroups((err, rows)=>{
      if (err) return sendText(psid, "تعذر جلب المجموعات.");
      if (!rows.length) return sendText(psid, "لا توجد مجموعات مسجلة.");
      const msg = rows.map(r=> `• ${r.name||'-'} — ${r.id}`).join("\n");
      sendText(psid, "المجموعات:\n" + msg);
    });
    return;
  }
  if (psid === ADMIN_ID && low.startsWith("/gencodes")) {
    const nums = text.split(/\s+/).slice(1).map(x=>parseInt(x)).filter(x=>!isNaN(x));
    const [count=20, uses=150, days=7] = nums;
    generateWeeklyCodes(count, uses, days);
    sendText(psid, `تم توليد ${count} كود (استخدام=${uses}, أيام=${days}).`);
    return;
  }

  // User commands
  if (["help", "مساعدة"].includes(low)) return help(psid);

  if (low.includes("كود")) {
    return claimCode(code => {
      if (!code) sendText(psid, "لا توجد أكواد متاحة الآن.");
      else sendText(psid, `🎟️ كودك: ${code}`);
    });
  }

  if (low.includes("أرشيف") || low.includes("ارشيف") ) {
    if (!PUBLIC_BASE_URL) return sendText(psid, "ضع PUBLIC_BASE_URL في .env لعرض رابط الأرشيف.");
    return sendText(psid, `أرشيف الحلقات: ${PUBLIC_BASE_URL.replace(/\/$/, '')}/archive`);
  }

  if (low === "نشر") return startPublishFlow(psid);

  // Publish flow state machine
  if (sessions.has(psid)) {
    const s = sessions.get(psid);
    if (s.step === 1) {
      s.data.anime = text.trim();
      s.step = 2;
      sendText(psid, "رقم الحلقة أو الفصل؟");
      return;
    }
    if (s.step === 2) {
      s.data.ep = text.trim();
      s.step = 3;
      listGroups((err, rows)=>{
        if (err || !rows.length) {
          sessions.delete(psid);
          return sendText(psid, "لا توجد مجموعات مسجلة. اطلب من الأدمن إضافة مجموعة.");
        }
        const choices = rows.map((r, i)=> `${i+1}) ${r.name||'-'} — ${r.id}`).join("\n");
        s.data.groups = rows;
        sendText(psid, "اختر رقم المجموعة:\n" + choices);
      });
      return;
    }
    if (s.step === 3) {
      const idx = parseInt(text.trim(), 10);
      const rows = s.data.groups || [];
      const row = rows[idx-1];
      if (!row) { sendText(psid, "رقم غير صحيح. أعد المحاولة."); return; }
      s.data.groupId = row.id;
      s.step = 4;
      // Build message
      const msg = [
        `📺 الانمي: ${s.data.anime}`,
        `🔹 الحلقة: ${s.data.ep}`,
        `🖊️ الناشر: ${PUBLISHER_NAME}`,
        "",
        `👨‍💻 المطور: https://www.facebook.com/profile.php?id=61555323903116`,
        `🤖 البوت: ${BOT_NAME}`
      ].join("\n");

      postToGroup(s.data.groupId, msg, (err, result)=>{
        if (err) {
          sessions.delete(psid);
          return sendText(psid, "تعذر النشر في المجموعة. تحقق من الصلاحيات والتوكن.");
        }
        const db = getDB();
        const createdAt = Date.now();
        const postId = result && result.id ? result.id : null;
        db.run("INSERT INTO episodes(anime, ep, groupId, postId, createdAt) VALUES (?,?,?,?,?)",
          [s.data.anime, s.data.ep, s.data.groupId, postId, createdAt]);
        s.step = 5;
        sendText(psid, "تم النشر ✅ هل تريد رابط تجميعي لكل الحلقات؟ (نعم/لا)");
      });
      return;
    }
    if (s.step === 5) {
      const yes = ["نعم","اي","yes","y"].includes(text.trim().toLowerCase());
      sessions.delete(psid);
      if (yes) {
        if (!PUBLIC_BASE_URL) return sendText(psid, "ضع PUBLIC_BASE_URL في .env لتفعيل رابط الأرشيف.");
        return sendText(psid, `تفضل الرابط: ${PUBLIC_BASE_URL.replace(/\/$/, '')}/archive`);
      } else {
        return sendText(psid, "تم. استعمل أمر "نشر" في أي وقت 🙂");
      }
    }
  }

  // Fallback
  sendText(psid, "اكتب "مساعدة" للاطلاع على الأوامر.");
}

module.exports = { handleText };
