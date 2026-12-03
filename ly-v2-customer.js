/* 20261203 蓮緣前後台六大升級（客人頁）
 * ① 造訪／漏斗追蹤（ly-track.js）② 今日售完鎖定＋爆單延後提醒 ④ 熟客「再點一次上次的」
 * ⑤ shop-config.js 換皮＋宇智速導流 ⑥ 許願新菜／給店家悄悄話（按鈕出發＋分段底部抽屜）
 * 這支檔案拿掉，頁面回到原本樣子照常可用。 */
(function (W, D) {
  var C = W.LY_SHOP || {}, KEY = 'ly_reorder_v1';
  function $(id) { return D.getElementById(id); }
  function e2(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p || 8); } catch (e) {} }
  var V2 = W.lyV2 = { log: [] };
  function toast(msg, ms) {
    var t = $('lyV2Toast'); if (!t) { t = D.createElement('div'); t.id = 'lyV2Toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); D.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(t.__t); t.__t = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }
  V2.toast = toast;
  function sold(name) { try { return !!(S && S.soldOut && S.soldOut[name]); } catch (e) { return false; } }
  function rush() { try { return Math.max(0, +S.rushDelay || 0); } catch (e) { return 0; } }

  // ===== ⑤ 店家設定套用到畫面 =====
  function applyShop() {
    if (!C.shopName) return;
    var hb = D.querySelector('header .top b'); if (hb) hb.textContent = '🪷 ' + C.shopName;
    var h1 = D.querySelector('.hero h1'); if (h1) h1.textContent = C.shopName;
    var hp = D.querySelector('.hero p'); if (hp && C.subtitle) hp.textContent = C.subtitle;
    var tel = String(C.phone || '').replace(/[^\d]/g, '');
    D.querySelectorAll('header a[href^="tel:"]').forEach(function (a) { a.href = 'tel:' + tel; a.textContent = '📞 ' + C.phone; });
    var info = D.querySelector('#info .info');
    if (info) info.innerHTML = '📍 <a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(C.address + ' ' + C.shopName) + '" target="_blank" rel="noopener">' + e2(C.address) + '（開地圖）</a><br>' +
      '📞 <a href="tel:' + tel + '">' + e2(C.phone) + '</a><br>' + (C.hours || []).map(function (h) { return '🕙 ' + e2(h); }).join('<br>') + '<br>' +
      (C.facebook ? '👍 <a href="' + e2(C.facebook) + '" target="_blank" rel="noopener">Facebook 粉絲專頁</a><br>' : '') +
      (C.lineOA ? '💬 LINE 官方帳號：' + e2(C.lineOA) + '　<a href="' + e2(C.lineAddUrl) + '" target="_blank" rel="noopener">➕ 加入好友</a>' : '');
    var ft = D.querySelector('footer'); if (ft && ft.firstChild && ft.firstChild.nodeType === 3) ft.firstChild.textContent = C.shopName + (C.taxId ? '・統一編號 ' + C.taxId : '');
    if (C.announcement) { var a = D.createElement('div'); a.id = 'lyAnn'; a.textContent = '📣 ' + C.announcement; var pb = $('pauseBan'); pb.parentNode.insertBefore(a, pb); }
  }

  // ===== ⑤ 宇智速導流卡片 =====
  function promoHtml() {
    var p = C.promo || {}; if (p.enabled === false || !p.url) return '';
    return '<a class="ly-promo" href="' + e2(p.url) + '" target="_blank" rel="noopener" data-promo="1"><span class="ly-prm-i">⚡</span><span class="ly-prm-t"><b>' + e2(p.text || '想要這套點餐系統？') + '</b><small>' + e2(p.cta || '免費試用') + '</small></span><span class="ly-prm-a">›</span></a>';
  }
  function wishBtnHtml(where) { return '<button type="button" class="ly-wishbtn" data-wish="' + where + '">💌 許願新菜／給店家悄悄話</button>'; }
  V2.okExtra = function () { return '<div class="ly-okx">' + wishBtnHtml('ok') + promoHtml() + '</div>'; };
  function foot() {
    var ft = D.querySelector('footer'); if (!ft || $('lyV2Foot')) return;
    var d = D.createElement('div'); d.id = 'lyV2Foot'; d.innerHTML = wishBtnHtml('foot') + promoHtml(); ft.parentNode.insertBefore(d, ft);
  }

  // ===== ② 今日售完鎖定 + 爆單延後提醒 =====
  V2.soldMsg = function (name) { vib([30, 40, 30]); toast('「' + name + '」今天已售完，明天再來吃 🙏'); };
  D.addEventListener('click', function (e) {   // 餐點詳情彈窗的「＋／加入購物車」也要擋
    var b = e.target.closest && e.target.closest('#lyDetail .ly-dadd, #lyDetail [data-d="1"]'); if (!b) return;
    var d = $('lyDetail'), i = d && d.__i; try { if (M[i] && sold(M[i][1])) { e.stopPropagation(); e.preventDefault(); V2.soldMsg(M[i][1]); } } catch (er) {}
  }, true);
  function paintRush() {
    var r = rush(), b = $('lyRushBan');
    if (!r) { if (b) b.remove(); return; }
    if (!b) { b = D.createElement('div'); b.id = 'lyRushBan'; b.setAttribute('role', 'status'); var pb = $('pauseBan'); pb.parentNode.insertBefore(b, pb); }
    b.innerHTML = '⏱ 店裡現在訂單比較多，今天最早取餐時間<b>延後 ' + r + ' 分鐘</b>，謝謝耐心等候 🙏';
  }

  // ===== ④ 熟客「再點一次上次的」=====
  function getLast() { try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); return o && Array.isArray(o.items) && o.items.length ? o : null; } catch (e) { return null; } }
  V2.onSent = function () {
    try {
      var v = function (id) { var x = $(id); return x ? x.value.trim() : ''; };
      var items = M.map(function (m, i) { return q[i] ? { n: m[1], q: q[i], p: m[2] } : null; }).filter(Boolean);
      if (!items.length) return;
      var o = { at: Date.now(), name: v('nm'), phone: v('ph'), method: W.isDelivery && isDelivery() ? 'delivery' : 'pickup', items: items, total: tot() };
      localStorage.setItem(KEY, JSON.stringify(o));
      if (W.lyTrack) lyTrack('order', W.SID || W.OID || String(o.at));
    } catch (e) {}
  };
  function paintReorder() {
    var o = getLast(), box = $('lyReorder');
    if (!o || V2.hideReorder) { if (box) box.remove(); return; }
    if (!box) { box = D.createElement('section'); box.id = 'lyReorder'; box.setAttribute('aria-label', '再點一次上次的'); var ref = $('lyRushBan') || $('pauseBan'); ref.parentNode.insertBefore(box, ref); }
    var d = new Date(o.at), soldN = o.items.filter(function (it) { return sold(it.n); }).length;
    box.innerHTML = '<div class="ly-ro-h"><b>🔁 再點一次上次的</b><button type="button" class="ly-ro-x" aria-label="先不要">×</button></div>' +
      '<div class="ly-ro-items">' + o.items.map(function (it) { return '<span class="ly-ro-chip' + (sold(it.n) ? ' so' : '') + '">' + e2(it.n) + ' ×' + it.q + (sold(it.n) ? '・今日售完' : '') + '</span>'; }).join('') + '</div>' +
      '<div class="ly-ro-f"><span>上次 <small>NT$</small><b>' + fmt(o.total) + '</b><small>（' + (d.getMonth() + 1) + '/' + d.getDate() + '）' + (o.name ? '・' + e2(o.name) : '') + '</small></span>' +
      '<button type="button" class="ly-ro-go" id="lyReorderGo">一鍵帶入購物車</button></div>' + (soldN ? '<p class="ly-ro-n">有 ' + soldN + ' 樣今天售完，帶入時會自動略過</p>' : '');
  }
  V2.reorder = function () {
    var o = getLast(); if (!o) return { ok: false };
    var got = [], skip = [];
    o.items.forEach(function (it) {
      var i = M.findIndex(function (m) { return m[1] === it.n; });
      if (i < 0) skip.push(it.n + '（今天沒賣）'); else if (sold(it.n)) skip.push(it.n + '（今日售完）');
      else { q[i] = Math.min(999, it.q); got.push(it.n); }
    });
    W.OID = null; W.SID = null;
    try { render(); } catch (e) {}
    upd();
    var nm = $('nm'), ph = $('ph');
    if (nm && o.name) { nm.value = o.name; nm.dispatchEvent(new Event('input', { bubbles: true })); }
    if (ph && o.phone) { ph.value = o.phone; ph.dispatchEvent(new Event('input', { bubbles: true })); }
    try { if (o.method && W.setMethod) setMethod(o.method); } catch (e) {}
    var r = { ok: true, got: got, skip: skip }; V2.log.push({ ev: 'reorder', got: got.length, skip: skip.length });
    if (!got.length) { toast('上次的餐點今天都賣完了 🙏 換點別的吧'); return r; }
    var b = $('lyReorderGo'); if (b && W.lyUx && lyUx.burst) { var rr = b.getBoundingClientRect(); lyUx.burst(rr.left + rr.width / 2, rr.top + rr.height / 2); }
    vib([10, 60, 16]);
    toast(skip.length ? '已帶入 ' + got.length + ' 樣，略過：' + skip.join('、') : '已帶入上次的 ' + got.length + ' 樣餐點 ✅', skip.length ? 4200 : 2400);
    setTimeout(function () { try { openSheet(); } catch (e) {} }, 380);
    return r;
  };
  D.addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest && t.closest('#lyReorderGo')) { V2.reorder(); return; }
    if (t.closest && t.closest('.ly-ro-x')) { V2.hideReorder = true; paintReorder(); return; }
    var w = t.closest && t.closest('.ly-wishbtn'); if (w) { openWish(w.getAttribute('data-wish')); return; }
  });

  // ===== ⑥ 許願新菜／給店家悄悄話：分段式底部抽屜 =====
  var WK = 'wish';
  function buildWish() {
    var el = $('lyWish'); if (el) return el;
    el = D.createElement('div'); el.id = 'lyWish'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '許願新菜／給店家悄悄話');
    el.innerHTML = '<div class="in ly-half"><div class="ly-w-hd"><button type="button" class="ly-w-grab" aria-label="展開／收合"><i></i></button>' +
      '<div class="ly-w-hr"><h2>💌 跟店家說說話</h2><button type="button" class="ly-w-x" aria-label="關閉">×</button></div>' +
      '<div class="ly-w-seg" role="tablist"><span class="ly-w-ind"></span><button type="button" role="tab" data-k="wish" class="on">🍲 許願新菜</button><button type="button" role="tab" data-k="note">💬 悄悄話</button></div></div>' +
      '<div class="ly-w-bd"><p class="ly-w-tip" id="lyWTip">想吃什麼素食新菜？寫下來，店家會看到（不會公開）。</p>' +
      '<textarea id="lyWText" rows="4" maxlength="300" placeholder="例如：希望有麻油猴頭菇便當"></textarea><div class="ly-w-cnt"><span id="lyWCnt">0</span>/300</div>' +
      '<label class="ly-w-l">稱呼（可不填）</label><input id="lyWName" maxlength="20" autocomplete="name" placeholder="例如：王小姐">' +
      '<label class="ly-w-l">想要店家回覆的話，留電話或 LINE（可不填）</label><input id="lyWContact" maxlength="40" autocomplete="tel" placeholder="可不填">' +
      '<div class="ly-w-st" id="lyWSt" role="status" aria-live="polite"></div></div>' +
      '<div class="ly-w-ft"><button type="button" class="ly-w-send" id="lyWSend">送出給店家</button></div></div>';
    D.body.appendChild(el);
    if (W.lyPop) lyPop.watch(el, '.in', 'sheet');
    el.addEventListener('click', function (e) { if (e.target === el) closeWish(); });
    var inn = el.querySelector('.in');
    el.querySelector('.ly-w-x').onclick = closeWish;
    el.querySelector('.ly-w-grab').onclick = function () { snap(!inn.classList.contains('ly-full')); };
    el.querySelectorAll('.ly-w-seg button').forEach(function (b) { b.onclick = function () { setKind(b.getAttribute('data-k')); }; });
    var ta = $('lyWText');
    ta.addEventListener('input', function () { $('lyWCnt').textContent = ta.value.length; });
    ta.addEventListener('focus', function () { snap(true); });
    ta.addEventListener('keydown', function (e) {   // 注音選字中的 Enter 不送出；選完字後 Ctrl/⌘+Enter 才送
      if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) { V2.log.push({ ev: 'ime-enter-blocked' }); return; }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); sendWish(); }
    });
    $('lyWSend').onclick = sendWish;
    // 拖把手：往上拉全屏、往下拉半屏／關閉
    var hd = el.querySelector('.ly-w-hd'), y0 = null, dy = 0;
    hd.addEventListener('pointerdown', function (e) { if (e.target.closest('.ly-w-seg button,.ly-w-x')) return; y0 = e.clientY; dy = 0; });
    hd.addEventListener('pointermove', function (e) { if (y0 === null) return; dy = e.clientY - y0; });
    function end() { if (y0 === null) return; y0 = null; if (dy < -40) snap(true); else if (dy > 60) { if (inn.classList.contains('ly-full')) snap(false); else closeWish(); } }
    hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
    return el;
  }
  function snap(full) { var inn = $('lyWish').querySelector('.in'); inn.classList.toggle('ly-full', full); inn.classList.toggle('ly-half', !full); V2.log.push({ ev: 'snap', full: full }); }
  V2.snapWish = snap;
  function setKind(k) {
    WK = k; var el = $('lyWish');
    el.querySelectorAll('.ly-w-seg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-k') === k); b.setAttribute('aria-selected', b.getAttribute('data-k') === k); });
    el.querySelector('.ly-w-seg').classList.toggle('r', k === 'note');
    $('lyWTip').textContent = k === 'wish' ? '想吃什麼素食新菜？寫下來，店家會看到（不會公開）。' : '有什麼想跟店家說的？讚美、建議都可以，只有店家看得到。';
    $('lyWText').placeholder = k === 'wish' ? '例如：希望有麻油猴頭菇便當' : '例如：今天的炒米粉很好吃！';
  }
  function openWish(from) {
    var el = buildWish(); $('lyWSt').textContent = ''; $('lyWSt').className = 'ly-w-st'; snap(false);
    if (!$('lyWName').value && $('nm')) $('lyWName').value = $('nm').value.trim();
    el.style.display = 'flex'; D.documentElement.classList.add('ly-wish-open'); V2.log.push({ ev: 'wish-open', from: from });
  }
  function closeWish() { var el = $('lyWish'); if (el) el.style.display = 'none'; D.documentElement.classList.remove('ly-wish-open'); }
  V2.openWish = openWish; V2.closeWish = closeWish;
  var wSending = false;
  function sendWish() {
    var text = $('lyWText').value.trim(), st = $('lyWSt'), b = $('lyWSend');
    if (wSending) return;
    if (text.length < 2) { st.className = 'ly-w-st bad'; st.textContent = '請先寫一點內容再送出喔'; vib([30, 40, 30]); return; }
    var body = { action: 'wish', kind: WK, text: text.slice(0, 300), name: $('lyWName').value.trim().slice(0, 20), contact: $('lyWContact').value.trim().slice(0, 40), page: 'index' };
    wSending = true; b.disabled = true; b.innerHTML = '<span class="ly-w-spin"></span> 送出中…';
    var url = typeof GAS_URL !== 'undefined' ? GAS_URL : '';
    var ac = W.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ac) ac.abort(); }, 8000);
    (url ? fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ac && ac.signal }).then(function (r) { return r.json(); }) : Promise.reject('no'))
      .then(function (d) {
        if (!d || !d.ok) throw (d && d.error) || 'err';
        st.className = 'ly-w-st ok'; st.innerHTML = (W.lyPop ? lyPop.check('lyp-big') : '✅') + '<span>收到了，謝謝你！店家會看到 🙏</span>';
        $('lyWText').value = ''; $('lyWCnt').textContent = '0'; vib([10, 60, 16]); V2.log.push({ ev: 'wish-sent', kind: WK });
        setTimeout(closeWish, 1600);
      })
      .catch(function () { st.className = 'ly-w-st bad'; st.textContent = '現在送不出去，內容還在，等一下再按一次；或直接用 LINE 告訴店家 🙏'; vib([30, 40, 30]); })
      .then(function () { clearTimeout(tm); wSending = false; b.disabled = false; b.textContent = '送出給店家'; });
  }

  // ===== 接上原本流程 =====
  function afterMenu() { paintRush(); paintReorder(); }
  if (typeof W.lyMenuDone === 'function' && !W.lyMenuDone.__v2) {
    var o = W.lyMenuDone; W.lyMenuDone = function () { var r = o.apply(this, arguments); try { afterMenu(); } catch (e) {} return r; }; W.lyMenuDone.__v2 = 1;
  }
  function init() {
    applyShop(); foot();
    try { if (!lyMenuFirst) afterMenu(); } catch (e) {}
    if (W.lyTrack) setTimeout(function () { lyTrack('visit'); }, 0);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})(window, document);
