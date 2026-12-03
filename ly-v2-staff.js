/* 20261203 蓮緣前後台六大升級（接單頁 staff.html）
 * ① 每日營運 KPI 看板（訂單數、營收、造訪＋轉換率、熱賣 Top 3；等高骨架屏＋緩動數字滾動）
 * ② 現場救火：一鍵今日售完（彈性開關）＋全場取餐延後 +10 分鐘
 * ③ 接單防連點＋打勾回饋、所有彈窗按鈕出發、Google 白名單一鍵登入（保留 PIN）
 * ⑥ 客人悄悄話分頁
 * 只加東西、不改出單流程；這支檔案拿掉，接單頁回到原本樣子。 */
(function (W, D) {
  var C = W.LY_SHOP || {};
  function $(id) { return D.getElementById(id); }
  function e2(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function reduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function hap(k) { try { if (W.lyHaptic) lyHaptic(k); } catch (e) {} }
  function gST() { try { return ST; } catch (e) { return null; } }
  function sST(v) { try { ST = v; } catch (e) {} }
  function gLock(id) { try { return !!LOCK[id]; } catch (e) { return false; } }
  var X = W.lyV2s = { log: [], kpi: null, visits: null, rush: 0, wishes: [], lockBlocked: 0 };
  D.body.classList.add('lyv2');

  // ---------- 共用：記住按下的按鈕（防連點／打勾特效用）----------
  var pressed = null;
  D.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('button'); if (b) pressed = { el: b, r: b.getBoundingClientRect(), t: Date.now() }; }, true);
  D.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (b) pressed = { el: b, r: b.getBoundingClientRect(), t: Date.now() }; }, true);
  X.pressed = function () { return pressed && Date.now() - pressed.t < 1500 ? pressed : null; };
  // 成功：在按鈕位置冒出 SVG 畫勾＋文字（按鈕會被重畫，所以用浮起來的小卡）
  X.doneFx = function (p, ok, label) {
    X.log.push({ ev: 'doneFx', ok: !!ok, label: label, at: Date.now() });
    if (!p || !ok) return;
    var r = p.r, f = D.createElement('div'); f.className = 'lyv2-okfx';
    f.innerHTML = (W.lyPop ? lyPop.check('lyp-big') : '✓') + '<span>' + e2(label === '已接單' ? '已接單・出單' : label) + '</span>';
    f.style.left = Math.round(r.left + r.width / 2) + 'px'; f.style.top = Math.round(r.top + r.height / 2) + 'px';
    D.body.appendChild(f); setTimeout(function () { f.classList.add('out'); }, 1100); setTimeout(function () { f.remove(); }, 1500);
  };

  // ---------- ③ 彈窗：按鈕出發 ----------
  if (W.lyPop) { lyPop.watch($('ask'), '.bx', 'pop'); lyPop.watch($('ed'), '.sheet', 'sheet'); }

  // ---------- ① KPI 看板 ----------
  var kpi = D.createElement('section'); kpi.id = 'lyKpi'; kpi.setAttribute('aria-label', '今日營運看板'); kpi.setAttribute('aria-busy', 'true');
  kpi.innerHTML = '<div class="lk-h"><b>📊 今日營運</b><span class="lk-hr"><span id="lkUpd">讀取中…</span><button type="button" class="lk-min" id="lkMin" aria-expanded="true">收合 ▴</button></span></div><div class="lk-mini" id="lkMini"></div><div class="lk-g">' +
    '<div class="lk-c" data-k="orders"><small>今日訂單</small><div class="lk-v"><b id="lkOrders">0</b><i>張</i></div><span class="lk-s" id="lkBoxes">　</span><span class="lk-sk"></span></div>' +
    '<div class="lk-c" data-k="rev"><small>今日營收</small><div class="lk-v"><i>NT$</i><b id="lkRev">0</b></div><span class="lk-s" id="lkAvg">　</span><span class="lk-sk"></span></div>' +
    '<div class="lk-c" data-k="visit"><small>今日造訪</small><div class="lk-v"><b id="lkVisit">0</b><i>人次</i></div><span class="lk-s" id="lkConv">轉換率 —</span><div class="lk-fun" id="lkFun"></div><span class="lk-sk"></span></div>' +
    '<div class="lk-c lk-top" data-k="top"><small>熱賣 Top 3</small><ol id="lkTop"><li>　</li><li>　</li><li>　</li></ol><span class="lk-sk"></span></div></div>';
  var anchor = $('onTip'); if (anchor) anchor.parentNode.insertBefore(kpi, anchor.nextSibling);
  var rolls = {};
  function roll(id, to, money) {
    var el = $(id); if (!el) return; var from = rolls[id] != null ? rolls[id] : 0; rolls[id] = to;
    if (el.__raf) cancelAnimationFrame(el.__raf);
    var t0 = performance.now(), dur = reduced() || from === to ? 0 : 650;
    (function step(now) {
      var k = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3), v = from + (to - from) * e;
      el.textContent = fmt(v); el.setAttribute('data-v', String(to));
      if (k < 1) el.__raf = requestAnimationFrame(step); else { el.textContent = fmt(to); X.log.push({ ev: 'roll', id: id, to: to, dur: dur }); }
    })(t0);
  }
  function parseItems2(s) { return String(s || '').split('\n').map(function (l) { var m = l.match(/^(.+?)\s*x(\d+)\s*$/); return m ? { n: m[1].trim(), q: +m[2] } : null; }).filter(Boolean); }
  function calcKpi(d) {
    if (d && d.kpi && typeof d.kpi.orders === 'number') return { orders: d.kpi.orders, revenue: d.kpi.revenue, boxes: d.kpi.boxes || d.count || 0, top: d.kpi.top || [], src: 'gas' };
    var acc = (d && d.done || []).filter(function (o) { return o.status === '已接單'; }), m = {};
    acc.forEach(function (o) { parseItems2(o.items).forEach(function (i) { m[i.n] = (m[i.n] || 0) + i.q; }); });
    var top = Object.keys(m).map(function (n) { return { n: n, q: m[n] }; }).sort(function (a, b) { return b.q - a.q; }).slice(0, 3);
    return { orders: acc.length, revenue: +d.total || acc.reduce(function (t, o) { return t + (+o.total || 0); }, 0), boxes: +d.count || 0, top: top, src: 'list' };
  }
  function paintKpi() {
    var k = X.kpi; if (!k) return;
    kpi.classList.add('ready'); kpi.setAttribute('aria-busy', 'false');
    roll('lkOrders', k.orders); roll('lkRev', k.revenue, true);
    $('lkBoxes').textContent = k.boxes ? '共 ' + fmt(k.boxes) + ' 份' : '還沒有接單';
    $('lkAvg').textContent = k.orders ? '平均每張 NT$ ' + fmt(k.revenue / k.orders) : '　';
    $('lkTop').innerHTML = [0, 1, 2].map(function (i) { var t = k.top[i]; return t ? '<li><span>' + e2(t.n) + '</span><b>' + fmt(t.q) + ' 份</b></li>' : '<li class="no"><span>—</span></li>'; }).join('');
    var v = X.visits;
    if (v) {
      roll('lkVisit', v.visit.today);
      var conv = v.visit.today ? Math.min(100, v.order.today / v.visit.today * 100) : 0;
      $('lkConv').textContent = '轉換率 ' + (v.visit.today ? conv.toFixed(conv < 10 ? 1 : 0) + '%' : '—');
      var mx = Math.max(1, v.visit.today);
      $('lkFun').innerHTML = [['進站', v.visit.today], ['加購', v.cart.today], ['送單', v.order.today]].map(function (x) {
        return '<div class="lf"><span>' + x[0] + '</span><i style="--w:' + Math.max(4, Math.round(x[1] / mx * 100)) + '%"></i><b>' + fmt(x[1]) + '</b></div>'; }).join('');
    } else { $('lkConv').textContent = X.visitErr ? '訪客統計暫時讀不到' : '轉換率 —'; }
    $('lkMini').innerHTML = '<b>' + fmt(k.orders) + '</b> 張｜<b>NT$ ' + fmt(k.revenue) + '</b>' + (v ? '｜造訪 <b>' + fmt(v.visit.today) + '</b>（' + $('lkConv').textContent.replace('轉換率 ', '') + '）' : '') + (k.top[0] ? '｜🔥 ' + e2(k.top[0].n) : '');
    $('lkUpd').textContent = '更新 ' + new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
  }
  function kpiMin(on, save) { kpi.classList.toggle('min', on); $('lkMin').textContent = on ? '展開 ▾' : '收合 ▴'; $('lkMin').setAttribute('aria-expanded', on ? 'false' : 'true'); if (save) try { localStorage.setItem('ly_kpi_min', on ? '1' : ''); } catch (e) {} }
  $('lkMin').onclick = function () { kpiMin(!kpi.classList.contains('min'), true); };
  kpiMin(localStorage.getItem('ly_kpi_min') === '1');
  function loadVisits() {
    if (!W.lyTrack) return;
    lyTrack.summary().then(function (v) { X.visits = v; X.visitErr = 0; paintKpi(); }, function () { X.visitErr = 1; paintKpi(); });
  }
  X.paintKpi = paintKpi;

  // ---------- ② 現場救火 ----------
  var rs = D.createElement('section'); rs.id = 'lyRescue'; rs.setAttribute('aria-label', '現場救火');
  rs.innerHTML = '<div class="lr-h"><b>🚒 現場救火</b><button type="button" class="lr-wish" id="lrWish">💌 客人悄悄話<span class="lr-badge" id="lrBadge" hidden>0</span></button></div>' +
    '<div class="lr-rush"><div class="lr-rt"><small>全場取餐時間</small><b id="lrRushTxt">準時</b></div>' +
    '<button type="button" class="lr-plus" id="lrPlus">⏱ 延後 +10 分鐘</button><button type="button" class="lr-zero" id="lrZero" hidden>歸零</button></div>' +
    '<div class="lr-sold"><button type="button" class="lr-st" id="lrSoldBtn" aria-expanded="false" aria-controls="lrSold"><small>⛔ 一鍵今日售完</small><span id="lrSoldN"></span><i class="lr-chev">▾</i></button><div class="lr-list" id="lrSold" hidden><div class="lr-empty">讀取菜單中…</div></div></div>';
  kpi.parentNode.insertBefore(rs, kpi.nextSibling);
  function soldOpen(on, save) { var l = $('lrSold'), b = $('lrSoldBtn'); l.hidden = !on; b.setAttribute('aria-expanded', on ? 'true' : 'false'); rs.classList.toggle('soldopen', on); if (save) try { localStorage.setItem('ly_sold_open', on ? '1' : ''); } catch (e) {} }
  $('lrSoldBtn').onclick = function () { soldOpen($('lrSold').hidden, true); };
  soldOpen(localStorage.getItem('ly_sold_open') === '1');
  function paintRush() {
    var r = X.rush; $('lrRushTxt').textContent = r ? '延後 ' + r + ' 分鐘' : '準時';
    $('lrRushTxt').classList.toggle('on', !!r); $('lrZero').hidden = !r; rs.classList.toggle('rushing', !!r);
  }
  function needPatch(e) { return e === 'action' || e === '錯誤'; }
  function rushDo(p, label) {
    var b = label === 'zero' ? $('lrZero') : $('lrPlus'); if (b.disabled) return; b.disabled = true;
    api(Object.assign({ action: 'delay' }, p)).then(function (r) {
      X.rush = Math.max(0, +r.rushDelay || 0); paintRush(); hap('success');
      toast(X.rush ? '已延後，客人最早取餐時間＋' + X.rush + ' 分鐘 ✅' : '已恢復準時取餐 ✅');
      X.log.push({ ev: 'rush', value: X.rush });
    }).catch(function (e) { say(needPatch(e) ? '後台還不認得「取餐延後」\n（要先把 gas_patch_20261203.gs 貼進 Apps Script 再部署）' : '請再按一次：' + e, '沒有存到'); })
      .then(function () { b.disabled = false; });
  }
  $('lrPlus').onclick = function () { rushDo({ add: 10 }); };
  $('lrZero').onclick = function () { rushDo({ set: 0 }, 'zero'); };
  // 彈性開關（Elastic Toggle）
  function etHtml(name, on, i) {
    return '<button type="button" class="et' + (on ? ' on' : '') + '" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" data-i="' + i + '" aria-label="' + e2(name) + ' 今日售完"><span class="et-k"></span></button>';
  }
  function soldItems() { return ((gST() || {}).menu || []).filter(function (x) { return x.on && x.cat !== '年菜預購' && x.kind !== 'yearmeal'; }); }
  function soldOn(n) { return !!(gST() && gST().soldOut && gST().soldOut[n]); }
  function paintSold() {
    var L = soldItems(), box = $('lrSold'); if (!box) return;
    if (!gST()) return;
    if (!L.length) { box.innerHTML = '<div class="lr-empty">菜單是空的</div>'; return; }
    box.innerHTML = L.map(function (x, i) { var s = soldOn(x.name); return '<div class="lr-it' + (s ? ' so' : '') + '"><span>' + e2(x.name) + '</span><em>' + (s ? '今日售完' : '有賣') + '</em>' + etHtml(x.name, s, i) + '</div>'; }).join('');
    var so = L.filter(function (x) { return soldOn(x.name); }).map(function (x) { return x.name; }); $('lrSoldN').textContent = so.length ? so.join('、') + ' 售完' : '全部有賣'; $('lrSoldN').classList.toggle('on', !!so.length);
  }
  X.paintSold = paintSold;
  function flipSold(name, to, btn) {
    if (btn) { btn.classList.toggle('on', to); btn.setAttribute('aria-checked', to ? 'true' : 'false'); btn.classList.add('pulse'); btn.disabled = true; }
    hap('light');
    var d = {}; d[name] = to;
    return api({ action: 'save', data: JSON.stringify({ soldOut: d }) }).then(function (r) {
      sST(Object.assign(gST() || {}, r));
      hap('success'); toast(to ? '⛔ ' + name + ' 今日售完（客人端已鎖住）' : '✅ ' + name + ' 恢復有賣');
      X.log.push({ ev: 'sold', name: name, to: to });
      paintSold(); if (typeof curTab !== 'undefined' && curTab === 'sold' && D.body.classList.contains('setmode')) soldTab();
    }).catch(function (e) {
      if (btn) { btn.classList.toggle('on', !to); btn.setAttribute('aria-checked', !to ? 'true' : 'false'); }
      say('請再按一次：' + e);
    }).then(function () { if (btn) { btn.disabled = false; setTimeout(function () { btn.classList.remove('pulse'); }, 400); } });
  }
  rs.addEventListener('click', function (e) {
    var b = e.target.closest('.et'); if (!b) return; var x = soldItems()[+b.dataset.i]; if (x) flipSold(x.name, !soldOn(x.name), b);
  });
  function loadSettings() {
    return api({ action: 'settings' }).then(function (d) {
      if (!gST() || !D.body.classList.contains('setmode')) sST(d);
      if (d.rushDelay != null) { X.rush = +d.rushDelay || 0; paintRush(); }
      paintSold();
    }).catch(function () {});
  }
  // 「⛔ 今天賣完」分頁也換成彈性開關
  function soldTab() {
    var B = $('setBody'), L = soldItems();
    B.innerHTML = '<div class="tip">按右邊<b>彈性開關</b>切換。紅色＝<b>今日售完</b>：客人頁會變灰、鎖住不能加購；<b>明天自動恢復</b>。</div><div class="grp">' +
      L.map(function (x, i) { var s = soldOn(x.name); return '<div class="row srow lyv2-srow' + (s ? ' so' : '') + '"><div class="tx"><div class="nm wrap">' + e2(x.name) + '</div><div class="sub">' + (s ? '<b style="color:#c0392b">⛔ 今日售完</b>' : '✅ 有賣') + '</div></div><div class="swwrap">' + etHtml(x.name, s, i) + '</div></div>'; }).join('') + '</div>';
    B.querySelectorAll('.et').forEach(function (b) { b.onclick = function () { var x = L[+b.dataset.i]; flipSold(x.name, !soldOn(x.name), b); }; });
  }

  // ---------- ⑥ 客人悄悄話 ----------
  var tabs = D.querySelector('#setv .tabs');
  if (tabs && !tabs.querySelector('[data-t="wish"]')) { var tb = D.createElement('button'); tb.setAttribute('data-t', 'wish'); tb.setAttribute('onclick', "tab('wish')"); tb.textContent = '💌 悄悄話'; tabs.appendChild(tb); }
  function seenAt() { return +(localStorage.getItem('ly_wish_seen') || 0); }
  function paintBadge() {
    var n = X.wishes.filter(function (w) { return Date.parse(String(w.time).replace(' ', 'T')) > seenAt(); }).length;
    var b = $('lrBadge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
  }
  function loadWishes() {
    return api({ action: 'wishes' }).then(function (d) { X.wishes = Array.isArray(d.wishes) ? d.wishes : []; X.wishErr = ''; paintBadge(); if (curTabIs('wish')) wishTab(); })
      .catch(function (e) { X.wishErr = needPatch(e) ? 'patch' : String(e); if (curTabIs('wish')) wishTab(); });
  }
  function curTabIs(t) { try { return curTab === t && D.body.classList.contains('setmode'); } catch (e) { return false; } }
  function wishTab() {
    var B = $('setBody');
    if (X.wishErr === 'patch') { B.innerHTML = '<div class="tip">⚠ 後台還不認得「客人悄悄話」。請先把 <b>gas_patch_20261203.gs</b> 貼進 Apps Script 再部署。</div>'; return; }
    if (X.wishErr) { B.innerHTML = '<div class="tip">⚠ 讀不到悄悄話：' + e2(X.wishErr) + '</div>'; return; }
    var L = X.wishes;
    B.innerHTML = '<div class="tip">客人在點餐頁留的<b>許願新菜</b>和<b>悄悄話</b>，只有店家看得到。</div>' +
      (L.length ? '<div class="lw-list">' + L.map(function (w) {
        var nw = Date.parse(String(w.time).replace(' ', 'T')) > seenAt();
        return '<div class="lw-it' + (nw ? ' new' : '') + '"><div class="lw-h"><span class="lw-k ' + (w.kind === 'note' ? 'n' : 'w') + '">' + (w.kind === 'note' ? '💬 悄悄話' : '🍲 許願新菜') + '</span>' + (nw ? '<span class="lw-new">新</span>' : '') + '<time>' + e2(String(w.time).slice(5, 16)) + '</time></div>' +
          '<p>' + e2(w.text) + '</p><div class="lw-f">' + (w.name ? '👤 ' + e2(w.name) : '👤 匿名') + (w.contact ? '　📱 ' + e2(w.contact) : '') + '</div></div>'; }).join('') + '</div>'
        : '<div class="empty" style="font-size:20px">還沒有客人留言</div>');
    setTimeout(function () { try { localStorage.setItem('ly_wish_seen', String(Date.now())); } catch (e) {} paintBadge(); }, 1500);
  }
  $('lrWish').onclick = function () { showSet(true); setTimeout(function () { W.tab('wish'); }, 30); };
  if (typeof W.tab === 'function' && !W.tab.__v2) {
    var _tab = W.tab;
    W.tab = function (t) {
      var r = _tab.apply(this, arguments);
      try {
        if (t === 'wish') { curTab = 'wish'; D.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === 'wish'); }); $('navR').style.visibility = 'hidden'; wishTab(); loadWishes(); }
        else if (t === 'sold' && gST()) soldTab();
      } catch (e) {}
      return r;
    };
    W.tab.__v2 = 1;
  }

  // ---------- 訂單明細彈窗（按鈕出發）----------
  var od = D.createElement('div'); od.className = 'mdl'; od.id = 'lyOrd'; od.setAttribute('role', 'dialog'); od.setAttribute('aria-modal', 'true');
  od.innerHTML = '<div class="bx"></div>'; D.body.appendChild(od);
  if (W.lyPop) lyPop.watch(od, '.bx', 'pop');
  od.addEventListener('click', function (e) { if (e.target === od) od.style.display = 'none'; });
  X.openOrder = function (id) {
    var o = find(id); if (!o) return;
    var accepted = o.status === '已接單', pend = o.status === '待確認' || o.status === '申請取消';
    od.querySelector('.bx').innerHTML = '<div class="ic">📋</div><h3 class="g">訂單明細</h3>' +
      '<div class="lo-g"><div><small>編號</small><b>' + e2(o.id) + '</b></div><div><small>狀態</small><b>' + e2(o.status) + '</b></div>' +
      '<div><small>客人</small><b>' + e2(o.name) + '</b></div><div><small>電話</small><b><a href="tel:' + e2(String(o.phone).replace(/\D/g, '')) + '">' + e2(o.phone) + '</a></b></div>' +
      '<div class="w"><small>' + (isDl(o) ? '希望送達' : '取餐') + '</small><b>' + e2(o.pickup) + '</b></div></div>' +
      '<pre class="lo-it">' + e2(o.items) + '</pre>' + (o.note ? '<div class="lo-nt">備註：' + e2(o.note) + '</div>' : '') +
      '<div class="lo-tot">' + e2(totLine(o)) + '</div>' +
      '<div class="bb">' + (accepted ? '<button class="or" data-a="reprint">🖨 補印</button><button class="rd" data-a="cancel">🚫 退單</button>' : '') +
      (pend ? '<button class="gr" data-a="accept">✅ 接單並列印</button>' : '') + '<button class="cn" data-a="close">關閉</button></div>';
    od.__id = id; od.style.display = 'flex'; X.log.push({ ev: 'order-open', id: id });
  };
  od.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return; var id = od.__id, a = b.dataset.a;
    if (a === 'close') { od.style.display = 'none'; return; }
    od.style.display = 'none';
    if (a === 'reprint') reprint(id); else if (a === 'cancel') act(id, '取消'); else if (a === 'accept') act(id, '已接單');
  });

  // ---------- 接上 render：KPI、明細按鈕、處理中鎖定 ----------
  function decorate(d) {
    X.kpi = calcKpi(d || data);
    if (d && d.rushDelay != null) { X.rush = +d.rushDelay || 0; paintRush(); }
    paintKpi();
    // 待處理卡片：加「明細」鈕；處理中的卡片顯示鎖定
    [].forEach.call(D.querySelectorAll('#list .card'), function (c) {
      var m = String(c.getAttribute('onclick') || '').match(/ack\('([^']+)'\)/); if (!m) return; var id = m[1];
      var w = c.querySelector('.who'); if (w && !w.querySelector('.lyv2-det')) w.insertAdjacentHTML('beforeend', '<button type="button" class="lyv2-det" data-id="' + e2(id) + '">📋 明細</button>');
      c.classList.toggle('lyv2-locked', gLock(id) || !!busy[id]);
    });
    var rows = D.querySelectorAll('#done > .done'), L = (d || data).done || [];
    [].forEach.call(rows, function (r, i) { var o = L[i]; if (!o) return; var s = r.lastElementChild; if (s && !r.querySelector('.lyv2-det')) s.insertAdjacentHTML('afterbegin', '<button type="button" class="lyv2-det" data-id="' + e2(o.id) + '">📋 明細</button> '); });
  }
  D.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.lyv2-det'); if (!b) return; e.stopPropagation(); X.openOrder(b.dataset.id); }, true);
  if (typeof W.render === 'function' && !W.render.__v2) {
    var _render = W.render;
    W.render = function (d) { var r = _render.apply(this, arguments); try { decorate(d); } catch (e) { console.warn(e); } return r; };
    W.render.__v2 = 1;
  }

  // ---------- ③ Google 一鍵登入（白名單；保留 PIN 密碼）----------
  var pin = $('pin');
  if (pin) {
    var g = D.createElement('div'); g.id = 'lyGLogin';
    var wl = (C.googleWhitelist || []);
    g.innerHTML = '<div class="lg-or"><span>或</span></div><div id="lyGBtn" class="lg-btn-wrap"></div>' +
      '<div class="lg-tip" id="lyGTip"></div>';
    var btn = pin.querySelector('button'); btn.insertAdjacentElement('afterend', g);
    pin.classList.add('lyv2-pin');
    var pinTitle = pin.querySelector('div'); if (pinTitle && C.shortName) pinTitle.textContent = C.shortName + ' 接單';
    var hint = D.createElement('div'); hint.className = 'lg-pinlab'; hint.textContent = '🔢 店員密碼登入（備用）'; pinTitle.insertAdjacentElement('afterend', hint);
    if (!C.googleClientId) {
      $('lyGBtn').innerHTML = '<button type="button" class="lg-fake" disabled aria-disabled="true"><span class="lg-g">G</span>Google 一鍵登入（尚未啟用）</button>';
      $('lyGTip').textContent = '老闆設定好 Google 登入後，這裡就能一鍵登入；現在請先用上面的密碼。';
      X.google = 'off';
    } else {
      $('lyGTip').textContent = '只限白名單 Google 帳號（' + wl.length + ' 個）';
      var s = D.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
      s.onload = initG; s.onerror = function () { X.google = 'loadfail'; $('lyGTip').textContent = 'Google 登入載入失敗，請先用密碼登入'; };
      D.head.appendChild(s);
    }
  }
  function b64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  X.jwt = function (t) { try { return JSON.parse(b64u(String(t).split('.')[1])); } catch (e) { return null; } };
  function initG() {
    try {
      google.accounts.id.initialize({ client_id: C.googleClientId, callback: onCred, auto_select: false, ux_mode: 'popup' });
      google.accounts.id.renderButton($('lyGBtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'zh-TW', width: 300 });
      X.google = 'ready';
    } catch (e) { X.google = 'initfail'; $('lyGTip').textContent = 'Google 登入暫時不能用，請先用密碼登入'; }
  }
  function onCred(resp) {
    var t = resp && resp.credential, p = X.jwt(t), tip = $('lyGTip');
    var wl = (C.googleWhitelist || []).map(function (x) { return String(x).toLowerCase(); });
    if (!p || !p.email) { tip.textContent = 'Google 登入失敗，請再試一次'; return; }
    if (!(p.email_verified === true || p.email_verified === 'true') || wl.indexOf(String(p.email).toLowerCase()) < 0) {
      tip.className = 'lg-tip bad'; tip.textContent = '❌ ' + p.email + ' 不在店家白名單，請改用密碼登入'; hap('error'); X.log.push({ ev: 'g-deny', email: p.email }); return;
    }
    try { sessionStorage.setItem('ly_gid', JSON.stringify({ t: t, exp: +p.exp || 0, email: p.email })); } catch (e) {}
    tip.className = 'lg-tip'; tip.textContent = '驗證中…（' + p.email + '）';
    unlockAudio();
    api({ action: 'list' }).then(function (d) {
      X.log.push({ ev: 'g-ok', email: p.email }); pin.style.display = 'none'; render(d); start(); boot();
      toast('👋 ' + p.email + ' 已登入');
    }).catch(function (e) {
      try { sessionStorage.removeItem('ly_gid'); } catch (x) {}
      tip.className = 'lg-tip bad'; tip.textContent = e === 'pin' ? '❌ 後台沒有認可這個 Google 帳號（後台尚未更新或不在白名單），請改用密碼' : '錯誤：' + e;
    });
  }
  X.onCred = onCred;

  // ---------- 啟動 ----------
  var booted = false;
  function boot() {
    if (booted) return; if (W.YM_PREVIEW || !(PIN || (W.gTok && gTok()))) return; booted = true;
    loadSettings(); loadVisits(); loadWishes();
    setInterval(loadSettings, 120000); setInterval(loadVisits, 60000); setInterval(loadWishes, 120000);
  }
  X.boot = boot;
  var _sp = W.savePin;
  if (typeof _sp === 'function') W.savePin = function () { var r = _sp.apply(this, arguments); setTimeout(function () { if (localStorage.ly_pin) boot(); }, 1500); return r; };
  try { if (data.pending.length || data.done.length) decorate(data); } catch (e) {}
  boot();
  setInterval(function () { if (localStorage.ly_pin && !booted) boot(); }, 2000);
})(window, document);
