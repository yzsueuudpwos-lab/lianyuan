// 20261203 蓮緣客人點餐頁大翻新（預覽）：按鈕出發彈窗＋12 項微互動。只在 index.html 載入。
// 原則：全部「加在原本功能外面」。不改 GAS、不改訂單內容與送出流程；這支檔案壞掉或拿掉，頁面照原樣能點餐。
(function () {
  'use strict';
  var D = document, W = window;
  function $(id) { return D.getElementById(id); }
  function reduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function vib(p) { try { if (typeof navigator.vibrate === 'function') navigator.vibrate(p || 8); } catch (e) {} }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  var EASE_SMOOTH = 'cubic-bezier(0.22, 1, 0.36, 1)', EASE_SPRING1 = 'cubic-bezier(0.22, 1, 0.36, 1)';
  var UX = W.lyUx = { sheetDrag: true, log: [] };

  // ===== 3. 繪製勾選（SVG stroke-dashoffset 一筆畫出）=====
  function check(big) { return '<svg class="ly-chk' + (big ? ' ly-big' : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>'; }
  W.lyCheck = UX.check = check;

  // ===== 6. 等高骨架屏：外型與餐點卡片同尺寸（照片 188px＋標題＋兩行說明＋價錢列）=====
  function skCard() {
    return '<div class="card ly-skc"><div class="skeleton ly-sk-img"></div><div class="ci"><div class="skeleton ly-sk-t"></div><div class="skeleton ly-sk-p"></div>' +
      '<div class="row"><div class="skeleton ly-sk-pr"></div><div class="skeleton ly-sk-q"></div></div></div></div>';
  }
  if (W.lySkeleton && !W.lySkeleton.__ux) {
    var sf = W.lySkeleton.showFirst, hf = W.lySkeleton.hideFirst;
    W.lySkeleton.showFirst = function (el) {
      sf(el);
      var w = el && el.querySelector && el.querySelector('.skeleton-wrap');
      if (w && el.id === 'menuSecs') w.innerHTML = '<div class="ly-sk-sec"><div class="skeleton ly-sk-h2"></div><div class="skeleton ly-sk-note"></div><div class="ly-sk-grid">' +
        skCard() + skCard() + skCard() + '</div></div><p class="skeleton-msg">菜單載入中…</p>';
    };
    W.lySkeleton.hideFirst = function (el) {
      hf(el);
      if (el && el.id === 'menuSecs' && !reduced()) { el.classList.add('ly-fresh'); setTimeout(function () { el.classList.remove('ly-fresh'); }, 700); }
    };
    W.lySkeleton.__ux = 1;
  }

  // ===== 記住觸發點（按鈕出發彈窗用）=====
  var last = null;
  function remember(e) {
    var t = e.target && e.target.closest ? e.target.closest('button,a,[onclick],.card img,.card .noimg,.card h3') : null;
    var x = e.clientX, y = e.clientY;
    if (t) { var rr = t.getBoundingClientRect(); x = rr.left + rr.width / 2; y = rr.top + rr.height / 2; }  // 對齊觸發按鈕中心（鍵盤觸發也一樣）
    last = { x: x, y: y, t: Date.now(), el: t };
  }
  D.addEventListener('pointerdown', remember, true);
  D.addEventListener('click', remember, true);

  // ===== 按鈕出發彈窗：開 0.3s 絲滑／0.35s 彈一次；關 0.15s 乾脆 =====
  function panelOf(el) { return el.querySelector(':scope > .bx, :scope > .in'); }
  function kind(el) { return el.classList.contains('mdl') ? 'spring' : 'smooth'; }
  function shown(el) { var d = el.style.display; return d === 'flex' || d === 'block'; }
  function originFor(el, p) {
    var r = p.getBoundingClientRect(), src = last && Date.now() - last.t < 2500 ? last : null;
    var ox = src ? src.x - r.left : r.width / 2, oy = src ? src.y - r.top : r.height / 2;
    return { x: Math.round(ox), y: Math.round(oy), from: src ? 'button' : 'center' };
  }
  function openAnim(el) {
    var p = panelOf(el); if (!p) return;
    el.classList.remove('ly-closing'); clearTimeout(el.__lyT);
    (el.getAnimations ? el.getAnimations() : []).forEach(function (a) { a.cancel(); });
    (p.getAnimations ? p.getAnimations() : []).forEach(function (a) { a.cancel(); });
    if (el.id === 'sheet') { sheet.classList.add('ly-drag'); sheetOpened(); void p.offsetHeight; sheet.classList.remove('ly-drag'); }  // 直接停在半屏，不要從全屏縮下來
    var o = originFor(el, p), k = kind(el);
    p.style.transformOrigin = o.x + 'px ' + o.y + 'px';
    UX.log.push({ ev: 'open', id: el.id, kind: k, origin: p.style.transformOrigin, from: o.from, at: Date.now() });
    if (!p.animate) return;
    if (reduced()) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'linear' }); return; }
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: k === 'spring' ? 220 : 240, easing: 'ease-out' });
    if (k === 'spring') {
      p.animate([{ transform: 'scale(0.88)', opacity: 0, easing: EASE_SPRING1 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.6, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 350, fill: 'none', id: 'ly-open' });
    } else {
      p.animate([{ transform: 'translateY(18px) scale(0.88)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 300, easing: EASE_SMOOTH, id: 'ly-open' });
    }
  }
  function closeAnim(el) {
    var p = panelOf(el); if (!p || !p.animate) return;
    if (el.classList.contains('mdl')) { var bx = p; if (!bx.innerHTML && el.__lyHtml) { bx.innerHTML = el.__lyHtml; el.__lyRestored = 1; } }
    el.classList.add('ly-closing');
    UX.log.push({ ev: 'close', id: el.id, at: Date.now() });
    var dur = 150;
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-out', fill: 'forwards', id: 'ly-close-bg' });
    p.animate([{ transform: 'none', opacity: 1 }, { transform: el.id === 'sheet' || el.id === 'ysheet' ? 'translateY(24px) scale(0.98)' : 'scale(0.94)', opacity: 0 }],
      { duration: reduced() ? 120 : dur, easing: 'ease-out', fill: 'forwards', id: 'ly-close' });
    clearTimeout(el.__lyT);
    el.__lyT = setTimeout(function () {
      el.classList.remove('ly-closing');
      el.getAnimations().forEach(function (a) { a.cancel(); }); p.getAnimations().forEach(function (a) { a.cancel(); });
      if (el.__lyRestored && !shown(el)) { p.innerHTML = ''; } el.__lyRestored = 0;
    }, dur + 10);
  }
  function watchPop(el) {
    if (!el || el.__lyW) return; el.__lyW = 1; var was = shown(el);
    new MutationObserver(function () {
      var now = shown(el);
      var p = panelOf(el); if (now && p && p.innerHTML) el.__lyHtml = p.innerHTML;
      if (now === was) return; was = now;
      if (now) openAnim(el); else closeAnim(el);
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
    var p = panelOf(el);
    if (p && el.classList.contains('mdl')) new MutationObserver(function () { if (shown(el) && p.innerHTML) el.__lyHtml = p.innerHTML; }).observe(p, { childList: true });
  }

  // ===== 7. 分段式底部抽屜：先停半屏，拖把手／點把手切全屏；「送出訂單」黏在底部 =====
  var sheet, inn, snap, cta;
  function setSnap(full) {
    if (!sheet) return; sheet.classList.toggle('ly-half', !full); sheet.setAttribute('data-snap', full ? 'full' : 'half');
    if (snap) { snap.setAttribute('aria-expanded', full ? 'true' : 'false'); snap.querySelector('span').textContent = full ? '⌄ 半屏' : '⌃ 展開'; }
  }
  UX.snap = function (s) { setSnap(s === 'full'); };
  function sheetOpened() { setSnap(false); paintCta(); }
  function paintCta() {
    var b = $('lyCta'); if (!b) return;
    var t = 0; try { t = tot(); } catch (e) {}
    b.innerHTML = '<span>✅ 送出訂單</span><span>便當小計 <b>NT$' + fmt(t) + '</b></span>';
  }
  function toast(msg) {
    var t = $('lyToast'); if (!t) { t = D.createElement('div'); t.id = 'lyToast'; t.setAttribute('role', 'status'); D.body.appendChild(t); }
    t.innerHTML = check() + '<span>' + msg + '</span>'; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
    clearTimeout(t.__t); t.__t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  UX.toast = toast;
  function initSheet() {
    sheet = $('sheet'); if (!sheet) return; inn = sheet.querySelector('.in'); var hd = $('sheetHd'), g = hd && hd.querySelector('.grab');
    snap = D.createElement('button'); snap.type = 'button'; snap.id = 'lySnap'; snap.setAttribute('aria-label', '展開或收合結帳面板');
    snap.innerHTML = '<i></i><span>⌃ 展開</span>';
    if (g) g.replaceWith(snap); else if (hd) hd.insertBefore(snap, hd.firstChild);
    // 黏在底部的主按鈕
    cta = D.createElement('div'); cta.className = 'ly-cta'; cta.innerHTML = '<button type="button" id="lyCta"></button>';
    inn.appendChild(cta);
    $('lyCta').addEventListener('click', function () {
      if (UX.composing) return;
      if (sheet.classList.contains('ly-half')) { setSnap(true); }
      var nm = $('nm'), ph = $('ph');
      if (nm && !nm.value.trim()) { nm.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); setTimeout(function () { try { nm.focus({ preventScroll: true }); } catch (e) {} }, 320); toast('先填姓名和電話'); return; }
      if (ph && !ph.value.trim()) { ph.scrollIntoView({ block: 'center' }); try { ph.focus({ preventScroll: true }); } catch (e) {} toast('先填電話'); return; }
      if (typeof lineShare === 'function') lineShare();
    });
    var lb = $('lineBtn');
    if (lb && W.IntersectionObserver) new IntersectionObserver(function (es) { es.forEach(function (e) { cta.classList.toggle('ly-off', e.isIntersecting); }); }, { root: inn, threshold: 0.6 }).observe(lb);
    snap.addEventListener('click', function () { if (snap.__drag) { snap.__drag = 0; return; } setSnap(sheet.classList.contains('ly-half')); vib(8); });
    inn.addEventListener('scroll', function () { if (sheet.classList.contains('ly-half') && inn.scrollTop > 40) setSnap(true); }, { passive: true });
    inn.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input,select,textarea')) setSnap(true); });
    // 拖曳把手（手指或滑鼠）：放開時靠近哪段就停哪段；從半屏再往下拉超過 90px 就關掉
    var y0 = null, h0 = 0, moved = 0;
    hd.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button') && e.target.closest('button') !== snap) return;
      y0 = e.clientY; h0 = inn.getBoundingClientRect().height; moved = 0; sheet.classList.add('ly-drag');
      try { hd.setPointerCapture(e.pointerId); } catch (er) {}
    });
    hd.addEventListener('pointermove', function (e) {
      if (y0 === null) return; var dy = e.clientY - y0; moved = Math.max(moved, Math.abs(dy));
      if (moved < 6) return;
      var h = Math.max(120, Math.min(innerHeight * 0.92, h0 - dy)); inn.style.height = h + 'px';
    });
    function end(e) {
      if (y0 === null) return; var dy = e.clientY - y0; y0 = null; sheet.classList.remove('ly-drag');
      if (moved < 6) { inn.style.height = ''; return; }
      snap.__drag = 1; setTimeout(function () { snap.__drag = 0; }, 50);
      var h = h0 - dy, half = innerHeight * 0.6, full = innerHeight * 0.92; inn.style.height = '';
      if (h < half - 90) { closeSheet(); return; }
      setSnap(Math.abs(h - full) < Math.abs(h - half)); vib(8);
    }
    hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
  }

  // ===== 5. 緩動數字滾動（件數、總金額）=====
  var shownN = 0, shownT = 0, raf = 0;
  function roll(toN, toT) {
    cancelAnimationFrame(raf);
    var fN = shownN, fT = shownT, t0 = performance.now(), dur = reduced() ? 0 : 650;
    function paint(n, t) {
      var s = $('sum'); if (!s) return;
      if (!toN && !n) { s.textContent = '尚未選餐'; return; }
      var a = s.querySelector('.ly-n b'), b = s.querySelector('.ly-t b');
      if (!a || !b) { s.innerHTML = '<span class="ly-n">共 <b></b> 份</span><span class="ly-t"><small>NT$</small><b></b></span>'; a = s.querySelector('.ly-n b'); b = s.querySelector('.ly-t b'); }
      a.textContent = fmt(n); b.textContent = fmt(t); s.setAttribute('data-total', String(Math.round(t)));
    }
    function step(now) {
      var k = dur ? Math.min(1, Math.max(0, (now - t0) / dur)) : 1, e = 1 - Math.pow(1 - k, 3);   // 先快後慢（easeOutCubic）
      shownN = fN + (toN - fN) * e; shownT = fT + (toT - fT) * e;
      paint(Math.max(0, toN >= fN ? Math.ceil(shownN - 1e-6) : Math.floor(shownN + 1e-6)) || 0, shownT);   // 件數往目標方向取整，不會出現「共 0 份」卻有金額
      if (k < 1) raf = requestAnimationFrame(step); else { shownN = toN; shownT = toT; paint(toN, toT); }
    }
    step(t0);   // 同一個畫面就先換成新格式，不閃舊文字
  }
  function wrapUpd() {
    if (typeof W.upd !== 'function' || W.upd.__ux) return;
    var o = W.upd;
    W.upd = function () {
      var r = o.apply(this, arguments);
      try { var n = cnt(), t = tot(); roll(n, t); paintCta(); } catch (e) {}
      return r;
    };
    W.upd.__ux = 1;
    try { var s = $('sum'); if (s && cnt()) { shownN = cnt(); shownT = tot(); } } catch (e) {}
  }

  // ===== 2. 跟手波紋 + 4. +1 粒子 =====
  var COLORS = ['#e0691f', '#2f7d3b', '#f5b82e', '#141413', '#e04f5f'];
  function particles(x, y) {
    if (reduced()) return 0;
    var n = 8;
    for (var i = 0; i < n; i++) {
      var p = D.createElement('i'); p.className = 'ly-pt'; p.style.background = COLORS[i % COLORS.length];
      D.body.appendChild(p);
      var a = (Math.PI * 2 * i) / n + Math.random() * 0.5, d = 26 + Math.random() * 18;
      var an = p.animate([{ transform: 'translate(' + x + 'px,' + y + 'px) scale(1)', opacity: 1 },
        { transform: 'translate(' + (x + Math.cos(a) * d) + 'px,' + (y + Math.sin(a) * d) + 'px) scale(.3)', opacity: 0 }], { duration: 520 + Math.random() * 120, easing: 'cubic-bezier(.2,.8,.3,1)' });
      an.onfinish = (function (el) { return function () { el.remove(); }; })(p);
    }
    var pl = D.createElement('b'); pl.className = 'ly-plus'; pl.textContent = '+1'; D.body.appendChild(pl);
    pl.animate([{ transform: 'translate(' + (x - 10) + 'px,' + (y - 18) + 'px)', opacity: 1 }, { transform: 'translate(' + (x - 10) + 'px,' + (y - 54) + 'px)', opacity: 0 }], { duration: 700, easing: 'ease-out' }).onfinish = function () { pl.remove(); };
    UX.particles = (UX.particles || 0) + n;
    return n;
  }
  UX.burst = particles;
  D.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('button,.btn,.bb,nav a');
    if (!b || b.disabled || b.id === 'fab' || b.classList.contains('theme-btn') || reduced()) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, k = D.createElement('span');
    k.className = 'ly-rip'; k.style.width = k.style.height = s + 'px';
    k.style.left = (e.clientX - r.left - s / 2) + 'px'; k.style.top = (e.clientY - r.top - s / 2) + 'px';
    b.appendChild(k); setTimeout(function () { k.remove(); }, 600);
  }, { passive: true });
  D.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.qty button:not(.m), .ly-dadd');
    if (!b) return;
    var r = b.getBoundingClientRect(); particles(r.left + r.width / 2, r.top + r.height / 2); vib(10);
  });

  // ===== 餐點詳情彈窗（點照片或品名；從被點的地方長出來）=====
  function idxOf(card) { var q = card && card.querySelector('input.qin[id^="q"]'); return q ? +q.id.slice(1) : -1; }
  function detail(i) {
    var m; try { m = M[i]; } catch (e) { return; } if (!m) return;
    var el = $('lyDetail');
    if (!el) { el = D.createElement('div'); el.className = 'mdl'; el.id = 'lyDetail'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
      el.innerHTML = '<div class="bx"></div>'; D.body.appendChild(el); watchPop(el);
      el.addEventListener('click', function (e) { if (e.target === el) el.style.display = 'none'; }); }
    var img = ''; try { img = imgOf(m); } catch (e) {}
    var e2 = typeof esc === 'function' ? esc : function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, ''); };
    var qn = 0; try { qn = q[i]; } catch (er) {}
    el.querySelector('.bx').innerHTML = '<button type="button" class="ly-dx" aria-label="關閉">×</button>' +
      (img ? '<img class="ly-dimg" src="' + e2(img) + '" alt="' + e2(m[1]) + '">' : '<div class="ly-dimg noimg">🍱</div>') +
      '<div class="ly-db"><h3>' + e2(m[1]) + '</h3><p class="ly-dd">' + (e2(m[3]) || '純素料理') + '</p>' +
      '<div class="row"><span class="price"><small>NT$</small>' + m[2] + '</span><div class="qty"><button type="button" class="m" data-d="-1" aria-label="減一份">−</button><span class="ly-dq" style="min-width:34px;text-align:center;font-size:22px;font-weight:900">' + qn + '</span><button type="button" data-d="1" aria-label="加一份">＋</button></div></div>' +
      '<button type="button" class="bb ly-dadd">' + (qn ? '好，回菜單' : '加入購物車') + '</button></div>';
    el.__i = i; el.style.display = 'flex';
  }
  UX.detail = detail;
  D.addEventListener('click', function (e) {
    var t = e.target;
    var d = t.closest && t.closest('#lyDetail');
    if (d) {
      var i = d.__i, b = t.closest('button'); if (!b) return;
      if (b.classList.contains('ly-dx')) { d.style.display = 'none'; return; }
      if (b.dataset.d) { chg(i, +b.dataset.d); d.querySelector('.ly-dq').textContent = q[i]; d.querySelector('.ly-dadd').textContent = q[i] ? '好，回菜單' : '加入購物車'; return; }
      if (b.classList.contains('ly-dadd')) { var add = !q[i]; if (add) chg(i, 1); d.style.display = 'none'; if (add) toast('已加入購物車'); return; }
      return;
    }
    var c = t.closest && t.closest('#menuSecs .card');
    if (c && t.closest('img, .noimg, h3')) { var i2 = idxOf(c); if (i2 >= 0) detail(i2); }
  });

  // ===== 3. 選中項目畫勾（自取／外送、今天／預訂）=====
  function paintSegChecks() {
    D.querySelectorAll('.seg button').forEach(function (b) {
      var has = b.querySelector('.ly-chk');
      if (b.classList.contains('on') && !has) b.insertAdjacentHTML('afterbegin', check());
      else if (!b.classList.contains('on') && has) has.remove();
    });
  }
  function initSeg() {
    D.querySelectorAll('.seg').forEach(function (s) {
      if (W.lyMenu && W.lyMenu.slider) W.lyMenu.slider(s, 'button.on');   // 8. 彈性滑動選中
      new MutationObserver(function () { paintSegChecks(); }).observe(s, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    });
    paintSegChecks();
  }

  // ===== 8. 彈性開關：深色模式切換時把手先拉長再回彈 =====
  function initTheme() {
    var b = $('theme-btn'); if (!b) return;
    b.addEventListener('click', function () { b.classList.add('ly-stretch'); setTimeout(function () { b.classList.remove('ly-stretch'); }, 220); paintMeta(); });
    paintMeta();
  }
  function paintMeta() { var m = D.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', D.documentElement.getAttribute('data-theme') === 'dark' ? '#141413' : '#FAF9F5'); }

  // ===== 注音／中文選字：組字中按 Enter 不要觸發「打完就離開」或送出 =====
  UX.composing = false;
  D.addEventListener('compositionstart', function () { UX.composing = true; }, true);
  D.addEventListener('compositionend', function () { setTimeout(function () { UX.composing = false; }, 30); }, true);
  D.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229 || UX.composing)) { e.stopPropagation(); }
  }, true);

  function init() {
    D.body.classList.add('ly-ux');
    wrapUpd();
    ['sheet', 'ysheet', 'pauseMdl', 'okMdl', 'cMdl'].forEach(function (id) { watchPop($(id)); });
    initSheet(); initSeg(); initTheme();
    try { if (cnt()) upd(); } catch (e) {}
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})();
