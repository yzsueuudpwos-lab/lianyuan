// 20261129 選單動效（預覽版）。只動：客人頁分類列、接單頁「⚙ 店家設定」。
// 原則：全部是「加在原本功能外面」；這支檔案壞掉或被拿掉，頁面照原樣可用。
// 不碰：接單主畫面、結帳、出單（RawBT）、外送費流程。排序在按「調整順序」前不會動，按「儲存順序」才寫入（走原本的 saveMenu）。
(function () {
  'use strict';
  var D = document, W = window;
  function $(id) { return D.getElementById(id); }
  function reduced() { try { return W.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function buzz(k) { try { if (W.lyHaptic) W.lyHaptic(k || 'light'); } catch (e) {} }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; }
  function ct() { try { return curTab; } catch (e) { return 'menu'; } }
  function getST() { try { return typeof ST !== 'undefined' ? ST : null; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ===== 1. 滑動選中底色 =====
  // slider(容器, 選中項目的選擇器)：選中的項目換了（class 變化）→ 底色滑過去。
  function slider(box, activeSel) {
    if (!box || box.__lySl) return box && box.__lySl;
    var ind = D.createElement('span');
    ind.className = 'ly-ind'; ind.setAttribute('aria-hidden', 'true');
    box.classList.add('ly-sl');
    box.insertBefore(ind, box.firstChild);
    var first = true, raf = 0, track = 0;
    function sync(noAnim) {
      var a = box.querySelector(activeSel);
      if (!a || !a.offsetWidth) { ind.style.opacity = '0'; return; }
      var br = box.getBoundingClientRect(), r = a.getBoundingClientRect();
      var x = r.left - br.left + box.scrollLeft - box.clientLeft, y = r.top - br.top + box.scrollTop - box.clientTop;
      if (noAnim || first || reduced()) ind.classList.add('ly-nt');
      ind.style.width = r.width + 'px'; ind.style.height = r.height + 'px';
      ind.style.transform = 'translate(' + x + 'px,' + y + 'px)'; ind.style.opacity = '1';
      if (noAnim || first || reduced()) { void ind.offsetWidth; ind.classList.remove('ly-nt'); }
      first = false;
    }
    function later() { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { sync(); }); }
    var api = {
      sync: sync,
      // 手風琴展開期間，位置會一直變，連續跟 400ms
      follow: function (ms) { var t0 = Date.now(); cancelAnimationFrame(track); (function f() { sync(true); if (Date.now() - t0 < (ms || 400)) track = requestAnimationFrame(f); })(); }
    };
    box.__lySl = api;
    try { new MutationObserver(function (m) { if (m.some(function (x) { return x.target !== ind; })) later(); }).observe(box, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true }); } catch (e) {}
    try { new ResizeObserver(function () { sync(true); }).observe(box); } catch (e) { W.addEventListener('resize', function () { sync(true); }); }
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { sync(true); });
    sync(true);
    return api;
  }
  W.lyMenu = { slider: slider };

  // ===== 客人頁：分類列（滑動底色＋跟著捲動換）=====
  function initCustomer() {
    var nav = D.querySelector('header nav'); if (!nav) return;
    var hdr = D.querySelector('header'), lock = 0;
    var sl = slider(nav, 'a.on');
    function links() { return [].slice.call(nav.querySelectorAll('a[href^="#"]')); }
    function target(a) { try { return D.querySelector(a.getAttribute('href')); } catch (e) { return null; } }
    function padTop() { if (hdr) D.documentElement.style.scrollPaddingTop = (hdr.offsetHeight + 6) + 'px'; }
    function setOn(a) {
      links().forEach(function (x) { if (x !== a) x.classList.remove('on'); });
      if (a && !a.classList.contains('on')) {
        a.classList.add('on');
        var l = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;   // 只橫向捲分類列，不動整頁
        try { nav.scrollTo({ left: l, behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { nav.scrollLeft = l; }
      }
    }
    function spy() {
      if (Date.now() < lock) return;
      var h = (hdr ? hdr.offsetHeight : 0) + 24, cur = null, L = links();
      var best = -1e9;   // 取「頁面上已經捲過、離頂端最近」的那一段（分類列順序和頁面順序不同）
      L.forEach(function (a) { var t = target(a); if (!t) return; var tp = t.getBoundingClientRect().top; if (tp <= h && tp > best) { best = tp; cur = a; } });
      if (W.innerHeight + W.scrollY >= D.documentElement.scrollHeight - 4 && L.length) cur = L[L.length - 1];
      setOn(cur || L[0]);
    }
    var tick = 0;
    W.addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; spy(); }); }, { passive: true });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      buzz('light'); setOn(a); lock = Date.now() + (reduced() ? 150 : 800);   // 點了以後先讓底色滑過去，捲動途中不要被卷動偵測拉回
    });
    new MutationObserver(function () { padTop(); spy(); }).observe(nav, { childList: true, subtree: true });  // 分類是讀到菜單後才長出來
    W.addEventListener('resize', padTop); padTop(); spy();
    if (W.lyScan) { /* 分類連結本來就沒有觸覺，這裡不加；點擊時用 Android vibrate 即可 */ }
  }

  // ===== 客人頁（手機）：底部懸浮玻璃導覽列＋場景感知收合 =====
  // 只在 <700px 啟用；沒有 #catNav、或是寬螢幕時完全不動。收合時 a.on（選中項）原封不動。
  function initFloatNav() {
    var nav = D.querySelector('header nav.ly-sl'); if (!nav) return;
    var mq = W.matchMedia('(max-width:699px)'), body = D.body, bar = $('bar'), yb = $('ybar');
    var lastY = W.scrollY || 0, acc = 0, hidden = false, hold = 0, raf = 0;
    function vib() { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} }
    // 導覽列要浮在購物車列（與年菜預購列）上方：量實際高度，不寫死
    function stack() {
      if (!mq.matches) return;
      var top = W.innerHeight, els = [bar, yb];
      els.forEach(function (e) { if (!e) return; var r = e.getBoundingClientRect(); if (r.height && getComputedStyle(e).display !== 'none') top = Math.min(top, r.top); });
      D.documentElement.style.setProperty('--ly-stack', Math.max(0, Math.round(W.innerHeight - top)) + 'px');
    }
    function show(v) {
      if (v === !hidden) return; hidden = !v; body.classList.toggle('ly-fhide', hidden);
      if (hidden) { try { if (nav.contains(D.activeElement)) D.activeElement.blur(); } catch (e) {} }
    }
    function onScroll() {
      raf = 0; if (!mq.matches) { show(true); return; }
      var y = Math.max(0, W.scrollY), d = y - lastY; lastY = y;
      var max = D.documentElement.scrollHeight - W.innerHeight;
      if (y <= 48 || y >= max - 48) { acc = 0; show(true); return; }      // 頁頂／頁底保持顯示
      if (Date.now() < hold) { acc = 0; return; }                          // 點分類後的程式捲動不收合
      if ((d > 0) !== (acc > 0)) acc = 0;                                  // 換方向就重算累積
      acc += d;
      if (acc > 16 && y > 120) show(false);                                // 往下累積 16px 才收
      else if (acc < -8) show(true);                                       // 往上 8px 就回來
    }
    W.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(onScroll); }, { passive: true });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      hold = Date.now() + (reduced() ? 300 : 1000); show(true); vib();
      var ind = nav.querySelector('.ly-ind');
      if (ind && !reduced()) { ind.classList.remove('ly-pop'); void ind.offsetWidth; ind.classList.add('ly-pop'); setTimeout(function () { ind.classList.remove('ly-pop'); }, 520); }
    });
    nav.addEventListener('focusin', function () { show(true); });
    function apply() { body.classList.toggle('ly-fnav', mq.matches); if (!mq.matches) show(true); stack(); var s = nav.__lySl; if (s) s.sync(true); }
    try { mq.addEventListener('change', apply); } catch (e) { try { mq.addListener(apply); } catch (e2) {} }
    W.addEventListener('resize', stack);
    try { var ro = new ResizeObserver(stack); if (bar) ro.observe(bar); if (yb) ro.observe(yb); } catch (e) {}
    try { var mo = new MutationObserver(stack); if (yb) mo.observe(yb, { attributes: true, attributeFilter: ['class', 'style'] }); } catch (e) {}
    apply();
  }

  // ===== 接單頁：店家設定 =====
  function initStaff() {
    var setv = $('setv'), tabs = D.querySelector('#setv .tabs'); if (!setv || !tabs) return;
    var body = D.body, S = { menuOpen: true, sorting: false, dirty: false, cats: {} };
    try { S.cats = JSON.parse(store('ly_cat_shut') || '{}') || {}; } catch (e) {}
    var wide = W.matchMedia('(min-width:900px)');

    // 分頁按鈕的「圖示＋文字」拆成兩段（手機底部分頁列要上下排）；按鈕本身、data-t、onclick 都不變
    [].forEach.call(tabs.querySelectorAll('button[data-t]'), function (b) {
      var m = b.textContent.trim().match(/^(\S+)\s+(.*)$/); if (!m) return;
      b.innerHTML = '<span class="ly-ti">' + esc(m[1]) + '</span><span class="ly-tl">' + esc(m[2]) + '</span>';
    });
    // --- 平板側欄 ---
    // --- 上方分頁／手機底部分頁：滑塊 ---
    slider(tabs, 'button.on');
    if (W.lyScan) W.lyScan('#setv .tabs button');   // iPhone 觸覺（照 app 技能）

    var TABS = [].slice.call(tabs.querySelectorAll('button[data-t]')).map(function (b) {
      var ti = b.querySelector('.ly-ti'), tl = b.querySelector('.ly-tl');
      return { t: b.dataset.t, ic: ti ? ti.textContent : '•', lb: tl ? tl.textContent : b.textContent.trim() };
    });
    var side = D.createElement('aside'); side.id = 'lySide'; side.setAttribute('aria-label', '店家設定選單');
    side.innerHTML = '<div class="ly-sb-top"><span class="ly-logo">🪷</span><b>蓮緣設定</b></div><nav class="ly-sb-nav" id="lySbNav">' +
      TABS.map(function (x) {
        var head = '<button type="button" class="ly-b" data-t="' + x.t + '" title="' + esc(x.lb) + '" aria-label="' + esc(x.lb) + '"' + (x.t === 'menu' ? ' aria-expanded="true" aria-haspopup="true"' : '') + '><span class="ly-ic">' + esc(x.ic) + '</span><span class="ly-lbl">' + esc(x.lb) + '</span>' + (x.t === 'menu' ? '<span class="ly-chev" aria-hidden="true">›</span>' : '') + '</button>';
        return x.t === 'menu' ? head + '<div class="ly-acc-b" id="lySubWrap"><div class="ly-acc-in"><div class="ly-subs" id="lySubs"></div></div></div>' : head;
      }).join('') + '</nav><div class="ly-sb-bot"><button type="button" class="ly-b ly-tg" id="lyTg" title="收合側欄" aria-label="收合側欄"><span class="ly-ic"><i>«</i></span><span class="ly-lbl">收合側欄</span></button>' +
      '<button type="button" class="ly-b" id="lyBack" title="回接單" aria-label="回接單"><span class="ly-ic">‹</span><span class="ly-lbl">回接單</span></button></div>' +
      '<div class="ly-grip" id="lyGrip" role="separator" aria-orientation="vertical" aria-label="拖曳調整側欄寬度" tabindex="0"></div>';
    D.body.appendChild(side);
    var nav = $('lySbNav'), sbSl = slider(nav, '.ly-b.on');
    var fly = D.createElement('div'); fly.className = 'ly-fly'; fly.setAttribute('role', 'menu'); D.body.appendChild(fly);

    function setW(px) { D.documentElement.style.setProperty('--ly-sbw', px + 'px'); }
    var W0 = 248, WMIN = 200, WMAX = 380, COLL = 76;
    function collapsed(on, save) {
      body.classList.toggle('ly-collapsed', on); var tgT = on ? '展開側欄' : '收合側欄'; $('lyTg').title = tgT; $('lyTg').setAttribute('aria-label', tgT);
      $('lyTg').querySelector('.ly-lbl').textContent = on ? '展開側欄' : '收合側欄';
      if (on) setW(COLL); else setW(parseInt(store('ly_sb_w'), 10) || W0);
      if (save !== false) store('ly_sb_c', on ? '1' : '0');
      closeFly(); sbSl.follow(380);
    }
    // 還原上次的收合／寬度
    var sw = parseInt(store('ly_sb_w'), 10); if (sw >= WMIN && sw <= WMAX) setW(sw);
    if (store('ly_sb_c') === '1') { body.classList.add('ly-collapsed'); setW(COLL); $('lyTg').querySelector('.ly-lbl').textContent = '展開側欄'; }
    body.classList.add('ly-nt'); setTimeout(function () { body.classList.remove('ly-nt'); }, 60);

    $('lyTg').addEventListener('click', function () { buzz('light'); collapsed(!body.classList.contains('ly-collapsed')); });
    $('lyBack').addEventListener('click', function () { buzz('light'); guard(function () { W.showSet(false); }); });

    // --- 5. 拖邊緣調寬 ---
    var grip = $('lyGrip');
    grip.addEventListener('pointerdown', function (e) {
      e.preventDefault(); grip.setPointerCapture(e.pointerId); grip.classList.add('drag'); body.classList.add('ly-resizing'); closeFly();
      function mv(ev) {
        var x = Math.round(ev.clientX);
        if (x < 130) { if (!body.classList.contains('ly-collapsed')) collapsed(true, false); setW(COLL); }          // 拖得很窄 → 收合
        else { if (body.classList.contains('ly-collapsed')) { body.classList.remove('ly-collapsed'); $('lyTg').querySelector('.ly-lbl').textContent = '收合側欄'; } setW(Math.max(WMIN, Math.min(WMAX, x))); }
        sbSl.sync(true);
      }
      function up() {
        grip.classList.remove('drag'); body.classList.remove('ly-resizing'); grip.removeEventListener('pointermove', mv); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
        var c = body.classList.contains('ly-collapsed'); store('ly_sb_c', c ? '1' : '0');
        if (!c) store('ly_sb_w', String(parseInt(getComputedStyle(D.documentElement).getPropertyValue('--ly-sbw'), 10) || W0));
        sbSl.sync(true);
      }
      grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
    grip.addEventListener('dblclick', function () { store('ly_sb_w', String(W0)); collapsed(false); setW(W0); });
    grip.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
      var cur = parseInt(getComputedStyle(D.documentElement).getPropertyValue('--ly-sbw'), 10) || W0, n = cur + (e.key === 'ArrowRight' ? 16 : -16);
      if (n < 130) { collapsed(true); return; } if (body.classList.contains('ly-collapsed')) collapsed(false);
      n = Math.max(WMIN, Math.min(WMAX, n)); setW(n); store('ly_sb_w', String(n)); sbSl.sync(true);
    });

    // --- 3/4. 手風琴子選單＋浮出選單 ---
    function cats() { return [].slice.call(D.querySelectorAll('#setBody .ly-acc-h')); }
    function subsHtml(cls) {
      var c = cats(); if (!c.length) return '<div class="ly-tip">還沒有餐點</div>';
      return c.map(function (h) { return '<button type="button" class="ly-sub" role="menuitem" data-cat="' + esc(h.dataset.cat) + '"><span>' + esc(h.dataset.cat) + '</span><span class="ly-cnt">' + esc(h.dataset.n) + '</span></button>'; }).join('');
    }
    function paintSubs() { $('lySubs').innerHTML = subsHtml(); }
    function openMenuAcc(on) {
      S.menuOpen = on; var b = nav.querySelector('.ly-b[data-t="menu"]'); b.setAttribute('aria-expanded', on ? 'true' : 'false');
      $('lySubWrap').classList.toggle('shut', !on); sbSl.follow(420);
    }
    function goCat(name) {
      var h = cats().filter(function (x) { return x.dataset.cat === name; })[0]; if (!h) return;
      if (h.getAttribute('aria-expanded') === 'false') toggleCat(h, true);
      try { h.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); } catch (e) { h.scrollIntoView(); }
      h.classList.remove('ly-flash'); void h.offsetWidth; h.classList.add('ly-flash');
    }
    function closeFly() { fly.classList.remove('open'); }
    function openFly(btn) {
      var r = btn.getBoundingClientRect(), sr = side.getBoundingClientRect();
      fly.innerHTML = '<h4>🍱 菜單（點分類直接跳過去）</h4>' + subsHtml();
      fly.style.left = (sr.right + 8) + 'px'; fly.style.top = Math.max(8, Math.min(r.top, W.innerHeight - 40 - (cats().length * 48 + 70))) + 'px';
      requestAnimationFrame(function () { fly.classList.add('open'); });
    }
    function onSub(e) {
      var b = e.target.closest && e.target.closest('.ly-sub'); if (!b) return;
      buzz('light'); closeFly(); guard(function () { if (ct() !== 'menu') W.tab('menu'); setTimeout(function () { goCat(b.dataset.cat); }, 30); });
    }
    $('lySubs').addEventListener('click', onSub); fly.addEventListener('click', onSub);
    D.addEventListener('pointerdown', function (e) { if (fly.classList.contains('open') && !fly.contains(e.target) && !e.target.closest('.ly-b[data-t="menu"]')) closeFly(); }, true);
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFly(); });
    W.addEventListener('resize', closeFly);

    nav.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.ly-b[data-t]'); if (!b) return; buzz('light');
      var t = b.dataset.t, isCol = body.classList.contains('ly-collapsed');
      if (t === 'menu') {
        if (isCol) { guard(function () { if (ct() !== 'menu') W.tab('menu'); }); if (fly.classList.contains('open')) closeFly(); else setTimeout(function () { openFly(b); }, 40); return; }   // 收合時：直接彈出二級選單
        if (ct() !== 'menu') guard(function () { W.tab('menu'); openMenuAcc(true); }); else openMenuAcc(!S.menuOpen);
      } else { closeFly(); guard(function () { W.tab(t); }); }
    });

    // --- 離開排序前確認（有改還沒存） ---
    function guard(fn) {
      if (!S.sorting) return fn();
      if (S.dirty && typeof W.ask === 'function') {
        W.ask({ ic: '↕', t: '順序還沒儲存，要離開嗎？', m: '離開就不會儲存剛剛拖的順序', ok: '離開（不存）', okc: 'rd', no: '留在這裡' }).then(function (ok) { if (ok) { endSort(true); fn(); } });
      } else { endSort(true); fn(); }
    }

    // --- 同步：每次切分頁後更新側欄選中 ---
    function syncSide() {
      var cur = ct() || 'menu';
      [].forEach.call(nav.querySelectorAll('.ly-b[data-t]'), function (b) { b.classList.toggle('on', b.dataset.t === cur); });
      var shut = cur !== 'menu' || !S.menuOpen;
      $('lySubWrap').classList.toggle('shut', shut); nav.querySelector('.ly-b[data-t="menu"]').setAttribute('aria-expanded', shut ? 'false' : 'true');
      sbSl.follow(420);
    }

    // ===== 2. 菜單頁：分類手風琴＋調整順序 =====
    function toggleCat(h, open) {
      var wrap = h.nextElementSibling; if (!wrap || !wrap.classList.contains('ly-acc-b')) return;
      var on = open === undefined ? h.getAttribute('aria-expanded') === 'false' : open;
      h.setAttribute('aria-expanded', on ? 'true' : 'false'); wrap.classList.toggle('shut', !on);
      if (on) delete S.cats[h.dataset.cat]; else S.cats[h.dataset.cat] = 1;
      store('ly_cat_shut', JSON.stringify(S.cats));
    }
    function decorateMenu() {
      var B = $('setBody'); if (!B || ct() !== 'menu' || B.querySelector('.ly-acc-h')) return;
      var ghs = [].slice.call(B.querySelectorAll(':scope > .gh')).filter(function (g) { return g.nextElementSibling && g.nextElementSibling.classList.contains('grp') && g.nextElementSibling.querySelector('.mrow'); });
      ghs.forEach(function (g) {
        var grp = g.nextElementSibling, name = g.textContent.trim(), n = grp.querySelectorAll('.mrow').length;
        g.classList.add('ly-acc-h'); g.dataset.cat = name; g.dataset.n = n; g.setAttribute('role', 'button'); g.tabIndex = 0;
        var shut = !!S.cats[name] && !S.sorting;
        g.setAttribute('aria-expanded', shut ? 'false' : 'true');
        g.innerHTML = '<span>' + esc(name) + '</span><span class="ly-cnt">' + n + '</span><span class="ly-chev" aria-hidden="true">›</span>';
        var wrap = D.createElement('div'); wrap.className = 'ly-acc-b' + (shut ? ' shut' : ''); var inn = D.createElement('div'); inn.className = 'ly-acc-in';
        grp.parentNode.insertBefore(wrap, grp); inn.appendChild(grp); wrap.appendChild(inn);
        grp.classList.add('ly-grid');
        // 每列加上原本的序號、排序把手
        [].forEach.call(grp.querySelectorAll('.mrow'), function (r) {
          var m = ((r.querySelector('.th') || {}).getAttribute && r.querySelector('.th').getAttribute('onclick') || '').match(/edOpen\((\d+)\)/); r.dataset.i = m ? m[1] : '';
          var hd = D.createElement('button'); hd.type = 'button'; hd.className = 'ly-hd'; hd.textContent = '⠿'; hd.setAttribute('aria-label', '移動 ' + ((r.querySelector('.nm') || {}).textContent || '') + '（拖曳，或按 ↑ ↓ 鍵）');
          r.insertBefore(hd, r.firstChild);
        });
      });
      if (ghs.length) {
        var tip = B.querySelector('.tip');
        var bar = D.createElement('div'); bar.className = 'grp ly-sortwrap';
        bar.innerHTML = '<button type="button" class="row act ly-sortbtn" id="lySortBtn">↕ 調整順序（先按這裡才能拖）</button>';
        var addGrp = B.querySelector(':scope > .grp'); if (addGrp) B.insertBefore(bar, addGrp.nextSibling); else B.insertBefore(bar, tip ? tip.nextSibling : B.firstChild);
        $('lySortBtn').addEventListener('click', beginSort);
      }
      paintSubs();
    }
    B_delegate();
    function B_delegate() {
      $('setBody').addEventListener('click', function (e) { var h = e.target.closest && e.target.closest('.ly-acc-h'); if (h) { buzz('light'); toggleCat(h); } });
      $('setBody').addEventListener('keydown', function (e) {
        var h = e.target.closest && e.target.closest('.ly-acc-h'); if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleCat(h); }
        var hd = e.target.closest && e.target.closest('.ly-hd'); if (hd && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); stepRow(hd.closest('.mrow'), e.key === 'ArrowUp' ? -1 : 1); hd.focus(); }
      });
    }

    // --- 6. 拖曳排序（同分類內；按儲存才寫入） ---
    var bar = D.createElement('div'); bar.className = 'ly-sortbar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', '調整順序');
    bar.innerHTML = '<p id="lySortMsg">拖左邊的 ⠿（手機也可以長按餐點）上下移動，只能在同一個分類裡換。<b>按「儲存順序」才會生效。</b></p><button type="button" class="ly-cn" id="lySortCancel">取消</button><button type="button" class="ly-sv" id="lySortSave" disabled>儲存順序</button>';
    D.body.appendChild(bar); if (W.lyScan) W.lyScan('#lySortSave');
    function setDirty() {
      var d = false; [].forEach.call(D.querySelectorAll('#setBody .ly-acc-b .grp'), function (g) { var o = (g.__orig || []).join(), n = [].map.call(g.querySelectorAll('.mrow'), function (r) { return r.dataset.i; }).join(); if (o !== n) d = true; });
      S.dirty = d; $('lySortSave').disabled = !d;
      $('lySortMsg').innerHTML = d ? '順序有改，<b>還沒儲存</b>。按「儲存順序」才會讓客人看到新順序。' : '拖左邊的 ⠿（手機也可以長按餐點）上下移動，只能在同一個分類裡換。<b>按「儲存順序」才會生效。</b>';
    }
    function beginSort() {
      S.sorting = true; S.dirty = false; S.cats0 = JSON.stringify(S.cats); body.classList.add('ly-sorting', 'ly-sorting-on');
      [].forEach.call(cats(), function (h) { toggleCat(h, true); h.__keep = 1; });   // 排序時全部展開
      [].forEach.call(D.querySelectorAll('#setBody .ly-acc-b .grp'), function (g) { g.__orig = [].map.call(g.querySelectorAll('.mrow'), function (r) { return r.dataset.i; }); });
      buzz('light'); setDirty();
    }
    function endSort(skipRender) { if (S.cats0 != null) { try { S.cats = JSON.parse(S.cats0); store('ly_cat_shut', S.cats0); } catch (e) {} S.cats0 = null; } S.sorting = false; S.dirty = false; body.classList.remove('ly-sorting', 'ly-sorting-on'); if (!skipRender && ct() === 'menu') W.tab('menu'); }
    $('lySortCancel').addEventListener('click', function () { buzz('light'); endSort(); });
    $('lySortSave').addEventListener('click', function () {
      if (!S.dirty || !getST() || !Array.isArray(getST().menu)) return;
      var L = getST().menu.map(function (x) { return Object.assign({}, x); }), out = L.slice();
      [].forEach.call(D.querySelectorAll('#setBody .ly-acc-b .grp'), function (g) {
        var orig = (g.__orig || []).map(Number).sort(function (a, b) { return a - b; }), now = [].map.call(g.querySelectorAll('.mrow'), function (r) { return +r.dataset.i; });
        now.forEach(function (idx, k) { out[orig[k]] = L[idx]; });
      });
      endSort(true); body.classList.remove('ly-sorting');
      W.saveMenu(out, '順序已儲存 ✅').then(function (ok) { if (ok === false) buzz('error'); });
    });
    function stepRow(row, d) {
      var sib = d < 0 ? row.previousElementSibling : row.nextElementSibling; if (!sib || !sib.classList.contains('mrow')) return;
      if (d < 0) row.parentNode.insertBefore(row, sib); else row.parentNode.insertBefore(sib, row); setDirty(); buzz('light');
    }
    // 指標拖曳：把手立刻拖；手機在餐點上長按 350ms 也能拖
    D.addEventListener('pointerdown', function (e) {
      if (!S.sorting) return;
      var hd = e.target.closest && e.target.closest('.ly-hd'), row = e.target.closest && e.target.closest('#setBody .mrow'); if (!row) return;
      if (hd) { e.preventDefault(); drag(row, e, hd); return; }
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        var sx = e.clientX, sy = e.clientY, fired = false;
        var t = setTimeout(function () { fired = true; row.classList.remove('ly-lp'); buzz('light'); drag(row, { clientY: sy, pointerId: e.pointerId }, row); }, 350);
        row.classList.add('ly-lp');
        function cancel(ev) { if (ev && ev.type === 'pointermove' && Math.abs(ev.clientY - sy) < 8 && Math.abs(ev.clientX - sx) < 8) return; clearTimeout(t); row.classList.remove('ly-lp'); cleanup(); }
        function cleanup() { D.removeEventListener('pointermove', cancel, true); D.removeEventListener('pointerup', cancel, true); D.removeEventListener('pointercancel', cancel, true); }
        D.addEventListener('pointermove', function mv(ev) { if (fired) { D.removeEventListener('pointermove', mv, true); return; } cancel(ev); }, true);
        D.addEventListener('pointerup', cancel, true); D.addEventListener('pointercancel', cancel, true);
      }
    }, true);
    var dragging = false;
    D.addEventListener('touchmove', function (e) { if (dragging && e.cancelable) e.preventDefault(); }, { passive: false });
    D.addEventListener('contextmenu', function (e) { if (S.sorting && e.target.closest && e.target.closest('#setBody .mrow')) e.preventDefault(); });
    function drag(row, e0, cap) {
      dragging = true;
      var grp = row.parentNode, off = e0.clientY - row.getBoundingClientRect().top, py = e0.clientY, scrollRAF = 0;
      row.classList.add('ly-drag'); try { cap.setPointerCapture(e0.pointerId); } catch (x) {} body.style.touchAction = 'none';
      function place() {
        row.style.transform = 'none'; var nat = row.getBoundingClientRect();
        var sibs = [].filter.call(grp.children, function (c) { return c !== row && c.classList.contains('mrow'); });
        var before = null; for (var i = 0; i < sibs.length; i++) { var r = sibs[i].getBoundingClientRect(); if (py < r.top + r.height / 2) { before = sibs[i]; break; } }
        var cur = row.nextElementSibling; while (cur && !cur.classList.contains('mrow')) cur = cur.nextElementSibling;
        if (before !== cur && !(before === null && cur === null)) {
          var first = sibs.map(function (s) { return s.getBoundingClientRect().top; });
          grp.insertBefore(row, before); buzz('light'); setDirty();
          if (!reduced()) sibs.forEach(function (s, k) { var dy = first[k] - s.getBoundingClientRect().top; if (!dy) return; s.style.transition = 'none'; s.style.transform = 'translateY(' + dy + 'px)'; void s.offsetWidth; s.style.transition = 'transform .2s ' + 'cubic-bezier(.3,.7,.2,1)'; s.style.transform = ''; });
          row.style.transform = 'none'; nat = row.getBoundingClientRect();
        }
        row.style.transform = 'translateY(' + (py - off - nat.top) + 'px)';
      }
      function mv(ev) { py = ev.clientY; place(); }
      function edge() { var d = py < 90 ? -14 : py > W.innerHeight - 140 ? 14 : 0; if (d) { W.scrollBy(0, d); place(); } scrollRAF = requestAnimationFrame(edge); }
      function up() {
        D.removeEventListener('pointermove', mv, true); D.removeEventListener('pointerup', up, true); D.removeEventListener('pointercancel', up, true); cancelAnimationFrame(scrollRAF); dragging = false;
        row.style.transition = 'transform .18s cubic-bezier(.3,.7,.2,1)'; row.style.transform = 'none';
        setTimeout(function () { row.classList.remove('ly-drag'); row.style.transition = ''; row.style.transform = ''; body.style.touchAction = ''; [].forEach.call(grp.children, function (c) { c.style.transition = ''; c.style.transform = ''; }); }, 190);
        setDirty();
      }
      D.addEventListener('pointermove', mv, true); D.addEventListener('pointerup', up, true); D.addEventListener('pointercancel', up, true);
      scrollRAF = requestAnimationFrame(edge); place();
    }

    // --- 掛進原本的 tab()／menuTab()：原函式照跑，跑完再加動效 ---
    var _tab = W.tab, _menuTab = W.menuTab;
    if (typeof _menuTab === 'function') W.menuTab = function () { var r = _menuTab.apply(this, arguments); try { decorateMenu(); } catch (e) { console.warn('ly-menu', e); } return r; };
    if (typeof _tab === 'function') W.tab = function () {
      var args = arguments, self = this;
      if (S.sorting) { guard(function () { W.tab.apply(self, args); }); return; }   // 排序中換分頁：有改的話先問
      var r = _tab.apply(this, args);
      try { syncSide(); if (ct() !== 'menu') paintSubs(); } catch (e) { console.warn('ly-menu', e); }
      return r;
    };
    // 頁面最前面的 .tabs 按鈕是 inline onclick="tab(..)"，會走上面包過的 W.tab（排序中換分頁也會先確認）
    tabs.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-t]'); if (b) buzz('light'); }, true);
    syncSide();
  }

  function boot() {
    try { if ($('catNav')) { initCustomer(); initFloatNav(); } } catch (e) { console.warn('ly-menu customer', e); }
    try { if ($('setv')) initStaff(); } catch (e) { console.warn('ly-menu staff', e); }
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
