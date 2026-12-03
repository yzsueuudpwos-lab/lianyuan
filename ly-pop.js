/* 20261203 按鈕出發彈窗（共用：客人頁許願抽屜、接單頁所有彈窗）
 * 三要素：transform-origin 對齊觸發按鈕中心｜開啟 0.3s 先快後慢｜收合 0.15s 乾脆不回彈；尊重「減少動態」。
 * 用法：lyPop.watch(遮罩元素, 面板選擇器, 'pop'|'sheet')；之後照舊用 style.display 開關，動畫自動套上。 */
(function (W, D) {
  if (W.lyPop) return;
  var EASE = 'cubic-bezier(.22,1,.36,1)', last = null;
  var P = W.lyPop = { log: [], OPEN: 300, CLOSE: 150, EASE: EASE };
  function rm(e) {
    var t = e.target && e.target.closest ? e.target.closest('button,a,[onclick],[role="button"],.lyp-trigger') : null;
    var x = e.clientX, y = e.clientY;
    if (t) { var r = t.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    last = { x: x, y: y, t: Date.now() };
  }
  D.addEventListener('pointerdown', rm, true); D.addEventListener('click', rm, true);
  function reduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function shown(el) { var d = el.style.display; return !!d && d !== 'none'; }
  P.reduced = reduced;
  P.origin = function (p) {
    var r = p.getBoundingClientRect(), s = last && Date.now() - last.t < 2500 ? last : null;
    return { x: Math.round(s ? s.x - r.left : r.width / 2), y: Math.round(s ? s.y - r.top : r.height / 2), from: s ? 'button' : 'center' };
  };
  function open(el, p, kind) {
    el.classList.remove('lyp-closing'); clearTimeout(el.__lypT);
    [el, p].forEach(function (x) { (x.getAnimations ? x.getAnimations() : []).forEach(function (a) { a.cancel(); }); });
    var o = P.origin(p); p.style.transformOrigin = o.x + 'px ' + o.y + 'px';
    P.log.push({ ev: 'open', id: el.id, kind: kind, origin: p.style.transformOrigin, from: o.from, dur: reduced() ? 150 : P.OPEN, at: Date.now() });
    if (!p.animate) return;
    if (reduced()) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'linear', id: 'lyp-open' }); return; }
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', id: 'lyp-bg' });
    p.animate(kind === 'sheet'
      ? [{ transform: 'translateY(28px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }]
      : [{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: P.OPEN, easing: EASE, id: 'lyp-open' });
  }
  function close(el, p, kind) {
    if (!p.animate) return;
    el.classList.add('lyp-closing');
    var dur = reduced() ? 120 : P.CLOSE;
    P.log.push({ ev: 'close', id: el.id, dur: dur, at: Date.now() });
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-out', fill: 'forwards', id: 'lyp-close-bg' });
    p.animate([{ transform: 'none', opacity: 1 }, { transform: kind === 'sheet' ? 'translateY(22px) scale(.97)' : 'scale(.94)', opacity: 0 }],
      { duration: dur, easing: 'ease-out', fill: 'forwards', id: 'lyp-close' });
    clearTimeout(el.__lypT);
    el.__lypT = setTimeout(function () {
      el.classList.remove('lyp-closing');
      [el, p].forEach(function (x) { x.getAnimations().forEach(function (a) { a.cancel(); }); });
    }, dur + 20);
  }
  P.watch = function (el, sel, kind) {
    if (!el || el.__lyp) return; el.__lyp = 1; var was = shown(el);
    new MutationObserver(function () {
      var now = shown(el); if (now === was) return; was = now;
      var p = el.querySelector(sel); if (!p) return;
      if (now) open(el, p, kind || 'pop'); else close(el, p, kind || 'pop');
    }).observe(el, { attributes: true, attributeFilter: ['style'] });
  };
  // 畫勾（SVG 路徑繪製）
  P.check = function (cls) { return '<svg class="lyp-chk ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>'; };
})(window, document);
