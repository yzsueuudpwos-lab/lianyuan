/* 20261203 造訪人次＋轉換漏斗（進站 → 加入購物車 → 送出訂單）
 * 端點與 site key 都在 shop-config.js 的 visitApi。非同步送出，失敗一律安靜，不影響點餐。
 * lyTrack('visit'|'cart'|'order')；lyTrack.summary() → Promise({visit:{today,total,daily},cart:…,order:…}) */
(function (W) {
  function cfg() { var c = (W.LY_SHOP && W.LY_SHOP.visitApi) || null; return c && c.enabled !== false && c.endpoint ? c : null; }
  var sent = {}, log = [];
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function post(step) {
    var c = cfg(); if (!c) return Promise.resolve(null);
    var site = (c.sites || {})[step]; if (!site) return Promise.resolve(null);
    var body = {}; body[c.siteField || 'site'] = site;
    var ac = W.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, c.timeoutMs || 4000);
    log.push({ step: step, site: site, at: Date.now() });
    try {
      return fetch(c.endpoint, { method: 'POST', mode: 'cors', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ac && ac.signal })
        .then(function (r) { return r.json(); }).then(function (d) { log.push({ step: step, ok: !!(d && d.ok), at: Date.now() }); return d; })
        .catch(function () { return null; }).then(function (d) { clearTimeout(tm); return d; });
    } catch (e) { clearTimeout(tm); return Promise.resolve(null); }
  }
  // visit：每次載入送一次（伺服器 10 分鐘同 IP 去重）；cart：這次瀏覽第一次加購才算；order：每張單一次
  function lyTrack(step, key) {
    if (step === 'cart') { if (sent.cart || ss('ly_trk_cart') === '1') return Promise.resolve(null); sent.cart = 1; ss('ly_trk_cart', '1'); }
    if (step === 'order') { var k = 'ly_trk_order_' + (key || ''); if (key && (sent[k] || ss(k) === '1')) return Promise.resolve(null); sent[k] = 1; if (key) ss(k, '1'); ss('ly_trk_cart', ''); sent.cart = 0; }
    if (step === 'visit') { if (sent.visit) return Promise.resolve(null); sent.visit = 1; }
    return post(step);
  }
  lyTrack.log = log;
  lyTrack.summary = function () {
    var c = cfg(); if (!c || !c.summary) return Promise.reject('off');
    var S = c.sites || {}, names = [S.visit, S.cart, S.order].filter(Boolean);
    var ac = W.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, c.timeoutMs || 4000);
    return fetch(c.summary + '?sites=' + encodeURIComponent(names.join(',')) + '&days=' + (c.days || 7), { mode: 'cors', signal: ac && ac.signal })
      .then(function (r) { return r.json(); }).then(function (d) {
        clearTimeout(tm); if (!d || !d.ok || !d.sites) throw 'bad';
        function pick(n) { var x = d.sites[n] || {}; return { today: +x.today || 0, total: +x.total || 0, daily: Array.isArray(x.daily) ? x.daily : [] }; }
        return { visit: pick(S.visit), cart: pick(S.cart), order: pick(S.order) };
      }, function (e) { clearTimeout(tm); throw e; });
  };
  W.lyTrack = lyTrack;
})(window);
