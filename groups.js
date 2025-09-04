const request = require("request");
const { getDB } = require("./db");

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;

function addGroup(groupId, name='', cb=()=>{}){
  const db = getDB();
  db.run("INSERT OR REPLACE INTO groups(id, name) VALUES (?,?)", [groupId, name], err => cb(err));
}

function listGroups(cb){
  const db = getDB();
  db.all("SELECT id, name FROM groups ORDER BY name", [], (err, rows) => cb(err, rows || []));
}

// نشر في المجموعة عبر Graph API: /{group-id}/feed
function postToGroup(groupId, message, cb){
  request({
    uri: `https://graph.facebook.com/v20.0/${groupId}/feed`,
    qs: { access_token: PAGE_ACCESS_TOKEN },
    method: "POST",
    form: { message }
  }, (err, res, body) => {
    if (err) return cb(err);
    try {
      const data = JSON.parse(body);
      return cb(null, data); // {id: 'groupId_postId'}
    } catch(e) {
      return cb(new Error(body));
    }
  });
}

module.exports = { addGroup, listGroups, postToGroup };
