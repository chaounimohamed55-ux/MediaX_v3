const request = require("request");
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

function sendText(psid, text) {
  const body = { recipient: { id: psid }, message: { text } };
  request({
    uri: "https://graph.facebook.com/v20.0/me/messages",
    qs: { access_token: PAGE_ACCESS_TOKEN },
    method: "POST",
    json: body
  }, (err, _res, _b) => {
    if (err) console.error("❌ send error:", err);
  });
}

module.exports = { sendText };
