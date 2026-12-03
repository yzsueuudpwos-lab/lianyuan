/** 20261203 蓮緣前後台六大升級：GAS 後端補丁（已核准上線；照下列步驟貼到 Apps Script，不要整份覆蓋線上 Code.gs）
 * 部署方式：把本檔整個貼成 Apps Script 專案裡的新檔「V2.gs」，再照下面【改 Code.gs 的 5 個地方】改，最後「部署 → 管理部署 → 編輯 → 新版本」。
 *
 * 新增的指令碼屬性（專案設定 → 指令碼屬性；都是公開資訊，不是密碼）：
 *   GOOGLE_CLIENT_ID  = 630835338806-ovovimf38a3gmpqetio80sb6i2jiqdfd.apps.googleusercontent.com
 *   GOOGLE_WHITELIST  = yzsueuudpwos@gmail.com
 *
 * 【改 Code.gs 的 5 個地方】
 * 1. doGet：把
 *      const pin = PropertiesService.getScriptProperties().getProperty('STAFF_PIN');
 *      if (!pin || String(p.pin) !== String(pin)) return out_({ ok: false, error: 'pin' }, cb);
 *    換成
 *      if (!authOk_(p)) return out_({ ok: false, error: 'pin' }, cb);
 *    並把  if (p.action === 'list') return out_(list_(), cb);  換成  if (p.action === 'list') return out_(listV2_(), cb);
 *    再在下面加三行：
 *      if (p.action === 'delay') return out_(delay_(p), cb);
 *      if (p.action === 'wishes') return out_(wishes_(), cb);
 *      if (p.action === 'kpi') return out_({ ok: true, kpi: kpi_() }, cb);
 * 2. doPost：在 if (o && o.action === 'photo') 那一行「上面」加：
 *      if (o && o.action === 'wish') return out_(wish_(o));
 * 3. publicSettings_ 的 return 物件最後加：  rushDelay: rush_(s)
 * 4. menuSave_ 與 photoDo_ 裡的
 *      if (!pin || String(o.pin) !== String(pin)) return { ok: false, error: 'pin' };
 *    換成
 *      if (!authOk_(o)) return { ok: false, error: 'pin' };
 * 5. 存檔後在編輯器執行一次 setupV2（建立「客人悄悄話」工作表）。
 */
const SH_WISH = '客人悄悄話', WISH_HEAD = ['time', 'kind', 'text', 'name', 'contact', 'page'];

/** PIN（原本的密碼）或 Google 白名單 id_token 其中一個對就放行 */
function authOk_(p) {
  const pin = PropertiesService.getScriptProperties().getProperty('STAFF_PIN');
  if (pin && p && p.pin && String(p.pin) === String(pin)) return true;
  return !!(p && p.id_token && googleEmail_(p.id_token));
}
/** 用 Google tokeninfo 驗 id_token：aud＝我們的 Client ID、email_verified、Email 在白名單；結果快取 10 分鐘 */
function googleEmail_(idToken) {
  const props = PropertiesService.getScriptProperties();
  const cid = props.getProperty('GOOGLE_CLIENT_ID');
  const wl = String(props.getProperty('GOOGLE_WHITELIST') || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!cid || !wl.length || !idToken || String(idToken).length > 4096) return '';
  const key = 'gid_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken))).slice(0, 40);
  const cache = CacheService.getScriptCache(), hit = cache.get(key);
  if (hit) return hit === '-' ? '' : hit;
  let email = '';
  try {
    const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) {
      const t = JSON.parse(r.getContentText());
      const okIss = t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com';
      const okExp = +t.exp * 1000 > Date.now();
      const em = String(t.email || '').toLowerCase();
      if (t.aud === cid && okIss && okExp && String(t.email_verified) === 'true' && wl.indexOf(em) >= 0) email = em;
    }
  } catch (err) { console.error(err); }
  cache.put(key, email || '-', email ? 600 : 60);
  return email;
}

/** 爆單延後：s.rush = {date, min}；只算今天，隔天自動歸零 */
function rush_(s) { const r = (s && s.rush) || {}; return r.date === today_() ? Math.max(0, Math.min(180, +r.min || 0)) : 0; }
function delay_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const s = settings_(); let m = rush_(s);
    if (p.set != null && p.set !== '') m = +p.set || 0; else m += +p.add || 0;
    m = Math.max(0, Math.min(180, Math.round(m / 5) * 5));
    s.rush = { date: today_(), min: m, at: fmt_(new Date()) };
    writeSettings_(s);
    return { ok: true, rushDelay: m };
  } finally { lock.releaseLock(); }
}

/** 今日 KPI：已接單張數、營收、份數、熱賣前 3 名（全部今天處理的單，不受 list 的 30 筆限制） */
function kpi_() {
  const t = today_(), m = {}; let orders = 0, revenue = 0, boxes = 0;
  rows_().v.forEach(x => {
    if (x[8] !== '已接單' || fmt_(x[9]).slice(0, 10) !== t) return;
    orders++; revenue += +x[6] || 0; boxes += boxes_(x[5]);
    String(x[5]).split('\n').forEach(l => { const k = l.match(/^(.+?)\s*x(\d+)\s*$/); if (k) m[k[1].trim()] = (m[k[1].trim()] || 0) + +k[2]; });
  });
  const top = Object.keys(m).map(n => ({ n: n, q: m[n] })).sort((a, b) => b.q - a.q).slice(0, 3);
  return { orders: orders, revenue: revenue, boxes: boxes, top: top };
}
function listV2_() { const r = list_(); r.kpi = kpi_(); r.rushDelay = rush_(settings_()); return r; }

/** 客人許願／悄悄話（公開 POST，不需要密碼）：長度上限、每分鐘全店最多 30 則、去掉公式開頭 */
function wish_(o) {
  const text = clean_(o.text, 300);
  if (text.length < 2) return { ok: false, error: 'empty' };
  const cache = CacheService.getScriptCache(), k = 'wish_rate_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMddHHmm');
  const n = +(cache.get(k) || 0); if (n >= 30) return { ok: false, error: 'busy' }; cache.put(k, String(n + 1), 120);
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    sheet_(SH_WISH, WISH_HEAD).appendRow([new Date(), o.kind === 'note' ? 'note' : 'wish', text, clean_(o.name, 20), clean_(o.contact, 40), clean_(o.page, 20)]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}
function clean_(v, n) { return clip_(String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim(), n).replace(/^[=+\-@]/, "'$&"); }
/** 店員看悄悄話（要 PIN 或 Google）：最新 100 則 */
function wishes_() {
  const sh = sheet_(SH_WISH, WISH_HEAD), n = sh.getLastRow() - 1;
  const v = n > 0 ? sh.getRange(Math.max(2, sh.getLastRow() - 99), 1, Math.min(n, 100), WISH_HEAD.length).getValues() : [];
  return { ok: true, wishes: v.reverse().map(x => ({ time: fmt_(x[0]), kind: String(x[1]), text: String(x[2]), name: String(x[3]), contact: String(x[4]) })) };
}
function setupV2() {
  sheet_(SH_WISH, WISH_HEAD);
  const props = PropertiesService.getScriptProperties();
  // 只寫公開 Client ID 與白名單；已有值就不動。絕不要把 client secret 寫進來。
  if (!props.getProperty('GOOGLE_CLIENT_ID')) props.setProperty('GOOGLE_CLIENT_ID', '630835338806-ovovimf38a3gmpqetio80sb6i2jiqdfd.apps.googleusercontent.com');
  if (!props.getProperty('GOOGLE_WHITELIST')) props.setProperty('GOOGLE_WHITELIST', 'yzsueuudpwos@gmail.com');
}
