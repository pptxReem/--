/* ============================================================
   على الهواء — منطق العرض والتفاعل (يعمل دون اتصال بالإنترنت)
   لا توجد حقول إدخال ولا تسجيل بيانات ولا انتقال تلقائي بين الشرائح.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- إعدادات يمكن للمعلمة تعديلها ---------- */
  var CONFIG = {
    showArticleAudio: true,            // زر صوت المادة 34 في الشريحة 19 (ملف audio/Article_34.wav)
    anthemSrc: 'videos/Royal_Anthem_Flag.mp4',
    newsroomVideos: [                  // مقاطع غرفة الأخبار (تعمل الأوضاع بالكامل أو لا تعمل)
      'videos/King_Salman_Interview.mp4',
      'videos/Education_Interview.mp4',
      'videos/Writer_Interview.mp4',
      'videos/Engineer_Interview.mp4',
      'videos/Medical_Interview.mp4'
    ],
    newsroomVideoNames: ['الملك سلمان', 'وزير التعليم', 'كاتب', 'مهندس', 'الدكتور عبدالله الربيعة']
  };

  var TOTAL = 29;
  var PHASES = [
    { t: 'افتتاح الحصة', r: [1, 4] },
    { t: 'استرجاع المهارات السابقة', r: [5, 9] },
    { t: 'الفهم القرائي والتمهيد', r: [10, 14] },
    { t: 'اكتشاف المهارة والتطبيق الحي', r: [15, 21] },
    { t: 'التطبيق والإثراء', r: [22, 25] },
    { t: 'التقويم والإغلاق', r: [26, 29] }
  ];
  var NAMES = ['افتتاح البث', 'السلام الملكي', 'كلمة ترحيبية', 'القوانين الصفية', 'ذاكرة الإعلامية', 'دقيقة الإملاء', 'المصححة الصغيرة',
    'تحدي النحو', 'تحدي الإعراب', 'التقنية تصنع المستقبل', 'تحدي الفهم القرائي', 'لقاء من الواقع', 'لو كنتِ مكان المذيعة', 'عنوان الدرس',
    'ما المقابلة الشفهية؟', 'أسرار الإعلامية', 'حسن القول', 'سؤال يفتح الحوار', 'عناصر المقابلة', 'المقابلة الحية', 'عدسة التقييم',
    'من الاستوديو إلى الكتاب', 'لنكمل المقابلة', 'نموذج المقابلة', 'غرفة الأخبار', 'محترفة أم مبتدئة؟', 'سؤال إعلامية المستقبل',
    'مهمتك الإعلامية', 'بطاقة الخروج'];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var AR = function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };

  var stage = $('#stage');
  var slides = $$('.slide');
  var cur = 0;
  var state = {};            // حالة كل شريحة (الخطوات...)
  var resetters = {};        // دوال إعادة النشاط الخاصة
  var enterHooks = {};

  /* ---------- ملاءمة الشاشة ---------- */
  function fit() {
    var s = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    stage.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- الصوت والفيديو: لا يعمل إلا بأمر المعلمة ---------- */
  function stopMedia() {
    $$('video,audio').forEach(function (m) { try { m.pause(); } catch (e) {} });
    if (window._sndBtn) window._sndBtn.classList.remove('playing');
  }
  function playSfx(src) {
    try { var a = new Audio(src); a.volume = .9; a.play().catch(function () {}); } catch (e) {}
  }

  /* ---------- شريط الاستراتيجيات ---------- */
  function renderBar(s) {
    var d = s.dataset, h = '';
    if (d.strat) h += '<span class="seg main"><b>' + (d.label || 'الاستراتيجية') + ':</b><strong>' + d.strat + '</strong></span>';
    if (d.skill) h += '<span class="seg"><b>المهارة:</b><strong>' + d.skill + '</strong></span>';
    if (d.page) h += '<span class="seg"><strong>' + d.page.replace(/(\d+(?:-\d+)*)/g, '<bdi dir="ltr">$1</bdi>') + '</strong></span>';
    $('#strat').innerHTML = h;
    $('#stratbar').classList.toggle('none', !h);
    fitBar();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBar);
  }
  function fitBar() {
    var el = $('#strat'); el.style.transform = 'translateX(-50%)';
    var w = el.offsetWidth;
    if (w > 960) el.style.transform = 'translateX(-50%) scale(' + (960 / w).toFixed(3) + ')';
  }

  /* ---------- الانتقال ---------- */
  function go(n) {
    n = Math.max(1, Math.min(TOTAL, n));
    stopMedia();
    closeOverlays();
    slides[cur].classList.remove('active');
    cur = n - 1;
    var s = slides[cur];
    s.classList.add('active');
    renderBar(s);
    motion(s);
    predecode(s);
    if (FS !== 1) applyFont();
    $('#counter').innerHTML = AR(n) + ' <small>/ ' + AR(TOTAL) + '</small>';
    $('#btnPrev').disabled = n === 1;
    $('#btnNext').disabled = n === TOTAL;
    $('#btnReset').classList.toggle('hide', !s.hasAttribute('data-reset'));
    document.body.classList.toggle('quiet', s.hasAttribute('data-quiet'));
    $$('#menu .it').forEach(function (b) { b.classList.toggle('cur', +b.dataset.n === n); });
    try { history.replaceState(null, '', '#' + n); } catch (e) {}
    if (enterHooks[n]) enterHooks[n](s);
  }
  /* فك ترميز صور الشريحة مسبقًا حتى لا يتقطع الإظهار */
  function predecode(s) {
    var im = s.querySelectorAll('img');
    for (var i = 0; i < im.length; i++) { if (im[i].decode) im[i].decode().catch(function () {}); }
  }
  /* موشن: تظهر عناصر الشريحة بالتتالي */
  function motion(s) {
    var i = 0, mid = 800;
    function put(el, kind) {
      var c = el.classList;
      c.remove('mo', 'mo-r', 'mo-l', 'mo-p'); c.add('mo'); if (kind) c.add(kind);
      el.style.setProperty('--md', Math.min(i * 0.13, 1.5).toFixed(2) + 's'); i++;
    }
    Array.prototype.forEach.call(s.children, function (el) {
      var c = el.classList;
      if (c.contains('bg') || c.contains('shade') || c.contains('stp') || el.tagName === 'SCRIPT') return;
      var kids = Array.prototype.filter.call(el.children, function (k) { return !k.classList.contains('stp') && k.tagName !== 'SCRIPT'; });
      var wrap = el.tagName === 'DIV' && !c.contains('panel') && !c.contains('ribbon') && !c.contains('btn') && kids.length >= 3 && kids.every(function (k) { return k.tagName === 'DIV' || k.tagName === 'BUTTON'; });
      if (wrap) { kids.forEach(function (k) { put(k, 'mo-p'); }); return; }
      var kind = '';
      if (c.contains('ribbon')) kind = 'mo-r';
      else if (el.tagName === 'IMG' && /bayan/.test(el.getAttribute('src') || '')) kind = (el.offsetLeft + el.offsetWidth / 2 < mid) ? 'mo-l' : 'mo-r';
      else if (c.contains('btn') || c.contains('hotspot')) kind = 'mo-p';
      put(el, kind);
    });
  }
  function next() { go(cur + 2); }
  function prev() { go(cur); }

  /* ---------- القائمة ---------- */
  (function buildMenu() {
    var h = '';
    PHASES.forEach(function (p) {
      h += '<div class="ph">' + p.t + '</div><div class="items">';
      for (var i = p.r[0]; i <= p.r[1]; i++) h += '<button class="it" data-n="' + i + '"><i>' + AR(i) + '</i>' + NAMES[i - 1] + '</button>';
      h += '</div>';
    });
    $('#menuBody').innerHTML = h;
  })();
  function openMenu() { $('#menu').classList.add('open'); $('#scrim').classList.add('on'); }
  function closeMenu() { $('#menu').classList.remove('open'); $('#scrim').classList.remove('on'); }
  $('#btnMenu').addEventListener('click', openMenu);
  $('#menuClose').addEventListener('click', closeMenu);
  $('#scrim').addEventListener('click', closeMenu);
  $('#menuBody').addEventListener('click', function (e) {
    var b = e.target.closest('.it'); if (b) { closeMenu(); go(+b.dataset.n); }
  });
  $('#btnHome').addEventListener('click', function () { go(1); });
  $('#btnNext').addEventListener('click', next);
  $('#btnPrev').addEventListener('click', prev);
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(+b.dataset.go); }); });

  /* ---------- ملء الشاشة ---------- */
  function toggleFull() {
    var d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
    else { var f = el.requestFullscreen || el.webkitRequestFullscreen; if (f) f.call(el); }
  }
  $('#btnFull').addEventListener('click', toggleFull);

  /* ---------- تكبير وتصغير الخط ---------- */
  var FS = 1;
  function applyFont() {
    var root = slides[cur];
    var all = root.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], has = false;
      for (var j = 0; j < el.childNodes.length; j++) { var nd = el.childNodes[j]; if (nd.nodeType === 3 && nd.nodeValue.trim()) { has = true; break; } }
      if (!has) continue;
      if (!el._bf) { el.style.fontSize = ''; el._bf = parseFloat(getComputedStyle(el).fontSize); }
      el.style.fontSize = FS === 1 ? '' : (el._bf * FS).toFixed(1) + 'px';
    }
    $('#btnFontUp').disabled = FS >= 1.2; $('#btnFontDown').disabled = FS <= 0.8;
  }
  function setFont(d) { FS = Math.max(0.8, Math.min(1.2, Math.round((FS + d) * 10) / 10)); applyFont(); }
  $('#btnFontUp').addEventListener('click', function () { setFont(0.1); });
  $('#btnFontDown').addEventListener('click', function () { setFont(-0.1); });

  /* ---------- الكشف بالضغط ---------- */
  document.addEventListener('click', function (e) {
    var r = e.target.closest('.rv');
    if (r && !e.target.closest('button')) r.classList.toggle('open');
    var t = e.target.closest('.trait');
    if (t) t.classList.toggle('open');
  });

  /* ---------- الخطوات (الإظهار التدريجي) ---------- */
  function applyStep(s) {
    var n = state[s.dataset.n].step, max = +s.dataset.steps || 0;
    var gap = parseFloat(s.dataset.stagger) || 0, k = 0;
    $$('[data-s]', s).forEach(function (el) {
      var want = +el.dataset.s <= n, was = el.classList.contains('on');
      el.style.transitionDelay = (want && !was && gap) ? (k++ * gap).toFixed(2) + 's' : '0s';
      el.classList.toggle('on', want);
    });
    $$('[data-h]', s).forEach(function (el) { el.classList.toggle('gone', n >= +el.dataset.h); });
    var b = $('.stepbtn', s); if (b) b.classList.toggle('done', n >= max);
  }
  slides.forEach(function (s) {
    state[s.dataset.n] = { step: 0 };
    if (s.dataset.steps) {
      applyStep(s);
      var b = $('.stepbtn', s);
      if (b) b.addEventListener('click', function () {
        var st = state[s.dataset.n]; if (st.step < +s.dataset.steps) st.step++; applyStep(s);
      });
    }
  });

  /* ---------- إعادة النشاط ---------- */
  function resetSlide(s) {
    var n = +s.dataset.n;
    $$('.rv', s).forEach(function (r) { r.classList.remove('open'); });
    $$('.trait', s).forEach(function (r) { r.classList.remove('open'); });
    state[n].step = 0;
    if (s.dataset.steps) applyStep(s);
    if (resetters[n]) resetters[n](s);
  }
  $('#btnReset').addEventListener('click', function () { resetSlide(slides[cur]); });

  /* ---------- لوحة المفاتيح ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeOverlays(); closeMenu(); return; }
    if (overlayOpen()) return;
    if (e.key === 'ArrowLeft' || e.key === 'PageDown') { next(); e.preventDefault(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageUp') { prev(); e.preventDefault(); }
    else if (e.key === 'f' || e.key === 'F') toggleFull();
    else if (e.key === 'Home') go(1);
  });
  function overlayOpen() { return $('#book').classList.contains('on') || $('#nmodal').classList.contains('on') || $('#zoombox').classList.contains('on'); }
  function closeOverlays() { closeBook(); closeNews(); $('#zoombox').classList.remove('on'); }

  /* ============================================================
     الشريحة 2 — السلام الملكي
     ============================================================ */
  var anthem = $('#anthem');
  $('#anthemPlay').addEventListener('click', function () { anthem.play().catch(function () {}); });
  $('#anthemStop').addEventListener('click', function () { anthem.pause(); anthem.currentTime = 0; anthem.load(); });
  resetters[2] = function () { anthem.pause(); anthem.currentTime = 0; };

  /* ============================================================
     الشريحتان 8 و 9 — منصات المجموعات والجرس
     ============================================================ */
  var G = { 8: { turn: null, out: {} }, 9: { turn: null, out: {} } };
  function gName(g) { return 'المجموعة ' + AR(g); }
  function bellsOf(n) { return $$('.hotspot.bell', slides[n - 1]); }
  function clearBells(n, keepOut) {
    bellsOf(n).forEach(function (b) { b.classList.remove('on'); if (!keepOut) b.classList.remove('out'); });
    G[n].turn = null; if (!keepOut) G[n].out = {};
  }
  bellsOf(8).concat(bellsOf(9)).forEach(function (b) {
    b.addEventListener('click', function () {
      var n = +b.closest('.slide').dataset.n, g = +b.dataset.g;
      if (G[n].turn || G[n].out[g]) return;
      playSfx('audio/Buzzer.mp3');
      G[n].turn = g; b.classList.add('on');
      var st = $('#g' + n + 'state'); st.textContent = 'تجيب ' + gName(g); st.classList.remove('ok');
    });
  });
  /* الشريحة 8 */
  var ch8 = [
    { c: 'التحدي الأول', q: 'ما عمل كان وأخواتها؟', a: 'ترفع المبتدأ ويسمى اسمها، وتنصب الخبر ويسمى خبرها.' },
    { c: 'التحدي الثاني', q: 'ما عمل إن وأخواتها؟', a: 'تنصب المبتدأ ويسمى اسمها، وترفع الخبر ويسمى خبرها.' }
  ];
  var i8 = 0;
  function show8() {
    $('#g8chip').textContent = ch8[i8].c; $('#g8q').textContent = ch8[i8].q; $('#g8a').textContent = ch8[i8].a;
    $('#g8a').classList.remove('on'); $('#g8next').textContent = i8 === 0 ? 'التحدي الثاني' : 'التحدي الأول';
    clearBells(8); $('#g8state').innerHTML = '';
  }
  $('#g8reveal').addEventListener('click', function () { $('#g8a').classList.toggle('on'); });
  $('#g8next').addEventListener('click', function () { i8 = 1 - i8; show8(); });
  $('#g8reset').addEventListener('click', function () { clearBells(8); $('#g8state').innerHTML = ''; });
  resetters[8] = function () { i8 = 0; show8(); };
  /* الشريحة 9 */
  var g9lines = [];
  function reset9() {
    clearBells(9); var st = $('#g9state'); st.innerHTML = ''; st.classList.remove('ok');
    g9lines = $$('#g9lines .ir'); g9lines.forEach(function (l) { l.classList.remove('on'); });
  }
  $('#g9reveal').addEventListener('click', function () {
    var l = g9lines.filter(function (x) { return !x.classList.contains('on'); })[0]; if (l) l.classList.add('on');
  });
  $('#g9ok').addEventListener('click', function () {
    if (!G[9].turn) return;
    var st = $('#g9state'); st.textContent = 'إجابة صحيحة - ' + gName(G[9].turn); st.classList.add('ok');
  });
  $('#g9other').addEventListener('click', function () {
    if (!G[9].turn) return;
    var g = G[9].turn; G[9].out[g] = true;
    bellsOf(9).forEach(function (b) { b.classList.remove('on'); if (+b.dataset.g === g) b.classList.add('out'); });
    G[9].turn = null; var st = $('#g9state'); st.innerHTML = ''; st.classList.remove('ok');
  });
  resetters[9] = reset9; reset9();

  /* ============================================================
     الشريحة 10 — تكبير النص القرائي
     ============================================================ */
  $('#zoomOpen').addEventListener('click', function () {
    var c = $('#article').cloneNode(true);
    $$('.stp,.gone', c).forEach(function (el) { el.classList.remove('stp', 'gone', 'on'); });
    $('#zoomsheet').innerHTML = c.innerHTML;
    $('#zoombox').classList.add('on');
  });
  $('#zoomClose').addEventListener('click', function () { $('#zoombox').classList.remove('on'); });

  /* ============================================================
     الشريحة 12 — لقاء من الواقع
     ============================================================ */
  var crown = $('#crown'), vw = $('#vwrap'), q3 = $('#q3');
  function after12(on) { vw.classList.toggle('after', on); q3.classList.toggle('on', on); }
  crown.addEventListener('ended', function () { after12(true); });
  $('#crPlay').addEventListener('click', function () { crown.play().catch(function () {}); });
  $('#crStop').addEventListener('click', function () { crown.pause(); });
  $('#crReplay').addEventListener('click', function () { after12(false); crown.currentTime = 0; crown.play().catch(function () {}); });
  resetters[12] = function () { crown.pause(); crown.currentTime = 0; after12(false); };

  /* ============================================================
     الشريحة 17 — تصنيف الأسئلة
     ============================================================ */
  var okSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#1F7A5A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><use href="#i-check"/></svg>';
  var retrySvg = '<svg viewBox="0 0 24 24" fill="none" stroke="#78364D" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><use href="#i-replay"/></svg>';
  $$('#clsBox .clsrow').forEach(function (row) {
    $$('.opt', row).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.classList.contains('c') ? 'c' : 'o';
        var good = v === row.dataset.ans;
        row.classList.toggle('good', good); row.classList.toggle('bad', !good);
        $('.fb', row).innerHTML = good ? okSvg : retrySvg;
      });
    });
  });
  resetters[18] = function () {
    $$('#clsBox .clsrow').forEach(function (r) { r.classList.remove('good', 'bad'); $('.fb', r).innerHTML = ''; });
  };

  /* ============================================================
     الشريحة 18 — ترتيب عناصر المقابلة بالضغط
     ============================================================ */
  var seq = $('#seq'), seqNext = 1, seqMsg = $('#seqmsg');
  $$('.sq', seq).forEach(function (c) {
    c.addEventListener('click', function () {
      if (c.classList.contains('picked')) return;
      if (+c.dataset.ord === seqNext) {
        c.classList.add('picked'); $('.num', c).textContent = AR(seqNext); c.style.order = seqNext;
        seqNext++; seqMsg.innerHTML = '';
        if (seqNext > 4) { $$('.sq', seq).forEach(function (x) { x.style.order = x.dataset.ord; }); seqMsg.innerHTML = '<span>ترتيب صحيح - تسلسل المقابلة في الصفحة 154</span>'; }
      } else {
        c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
        seqMsg.innerHTML = '<span>أعيدي التفكير</span>';
      }
    });
  });
  resetters[19] = function () {
    seqNext = 1; seqMsg.innerHTML = '';
    $$('.sq', seq).forEach(function (c) { c.classList.remove('picked', 'shake'); c.style.order = ''; });
  };

  /* ============================================================
     الشريحة 19 — صوت اختياري (المادة 34)
     ============================================================ */
  var snd = $('#sndbtn'), art34 = null;
  window._sndBtn = snd;
  if (!CONFIG.showArticleAudio) snd.style.display = 'none';
  snd.addEventListener('click', function () {
    if (!art34) { art34 = new Audio('audio/Article_34.wav'); art34.addEventListener('ended', function () { snd.classList.remove('playing'); }); }
    if (art34.paused) { art34.play().catch(function () {}); snd.classList.add('playing'); } else { art34.pause(); snd.classList.remove('playing'); }
  });
  resetters[20] = function () { if (art34) { art34.pause(); art34.currentTime = 0; } };
  var _stop = stopMedia; stopMedia = function () { _stop(); if (art34) art34.pause(); };

  /* ============================================================
     الشريحة 20 — عدسة التقييم (علامات بصرية فقط بلا درجات)
     ============================================================ */
  $$('.erow', slides[20]).forEach(function (r) {
    r.addEventListener('click', function () {
      var v = r.dataset.v; r.dataset.v = !v ? 'y' : (v === 'y' ? 'n' : '');
      if (!r.dataset.v) r.removeAttribute('data-v');
    });
  });
  resetters[21] = function () { $$('.erow', slides[20]).forEach(function (r) { r.removeAttribute('data-v'); }); };

  /* ============================================================
     الشريحة 24 — غرفة الأخبار
     ============================================================ */
  var NEWS = [
    { n: 1, t: 'الوطن', x: 59, y: 252, w: 312, h: 204, px: 113, py: 461, pw: 212, role: 'شخصية قيادية وطنية',
      open: 'ما الدور الذي يمكن أن يؤديه أبناء الوطن وبناته في بناء المستقبل؟',
      topic: 'خدمة الوطن وبناء المستقبل', goal: 'إبراز أهمية العمل من أجل الوطن', skill: 'طرح أسئلة هادفة ترتبط بقضية وطنية', extra: 'كيف يمكن للطالبة أن تسهم في خدمة وطنها؟' },
    { n: 2, t: 'التعليم', x: 372, y: 262, w: 285, h: 196, px: 419, py: 461, pw: 195, role: 'مسؤول في قطاع التعليم',
      open: 'ما أبرز ما يحتاج إليه المتعلم لينجح في عصر المعرفة؟',
      topic: 'تطوير التعليم', goal: 'التعرف على جهود تطوير التعليم', skill: 'بناء سؤال المتابعة على إجابة الضيف', extra: 'كيف تسهم المدرسة في بناء شخصية الطالبة؟' },
    { n: 3, t: 'الثقافة والأدب', x: 663, y: 266, w: 283, h: 192, px: 708, py: 461, pw: 187, role: 'كاتب',
      open: 'ما أثر القراءة في تكوين فكر الكاتب؟',
      topic: 'القراءة والكتابة', goal: 'التعرف على تجربة كاتب مع القراءة والإبداع', skill: 'صياغة الأسئلة المفتوحة', extra: 'ما الكتاب الذي ترك أثرًا في حياتك؟' },
    { n: 4, t: 'الابتكار', x: 950, y: 262, w: 285, h: 192, px: 990, py: 461, pw: 195, role: 'مهندس',
      open: 'كيف تتحول الفكرة إلى مشروع ابتكاري؟',
      topic: 'الابتكار والتقنية', goal: 'التعرف على مراحل تنفيذ فكرة ابتكارية', skill: 'حسن الاستماع وبناء السؤال التالي', extra: 'ما التحدي الذي واجهته في أحد مشروعاتك؟' },
    { n: 5, t: 'فصل التوائم', tc: 'الطب والإنسانية', x: 1242, y: 244, w: 300, h: 206, px: 1282, py: 461, pw: 209, role: 'طبيب استشاري',
      open: 'ما القيم التي يحتاج إليها الطبيب في عمله الإنساني؟',
      topic: 'الطب والعمل الإنساني', goal: 'التعرف على أهمية العمل الإنساني', skill: 'احترام الضيف والاهتمام بقصته', extra: 'ما الموقف الذي بقي في ذاكرتك من عملك؟' }
  ];
  var newsMode = null, newsProbing = false;
  function probeNews(cb) {
    if (newsMode) { cb(); return; }
    var ok = 0, done = 0, total = CONFIG.newsroomVideos.length, fin = false;
    function end() { if (fin) return; fin = true; newsMode = ok === total ? 'video' : 'cards'; cb(); }
    CONFIG.newsroomVideos.forEach(function (src) {
      var v = document.createElement('video'); v.preload = 'metadata';
      v.onloadedmetadata = function () { ok++; if (++done === total) end(); };
      v.onerror = function () { if (++done === total) end(); };
      v.src = src;
    });
    setTimeout(end, 1800);
  }
  function buildNews() {
    var h = '';
    NEWS.forEach(function (it, i) {
      var label = newsMode === 'video' ? CONFIG.newsroomVideoNames[i] : it.t;
      h += '<div class="nscr" data-i="' + i + '" style="left:' + it.x + 'px;top:' + it.y + 'px;width:' + it.w + 'px;height:' + it.h + 'px"><div class="inner">' +
        '<div class="gn">' + AR(it.n) + '</div>' + (newsMode === 'video' ? '<div class="play"><svg viewBox="0 0 24 24"><use href="#i-play"/></svg></div>' : '<img class="mic" src="assets/icons/two_mics.png" alt="">') + '</div></div>' +
        '<div class="nplate" style="left:' + it.px + 'px;top:' + it.py + 'px;width:' + it.pw + 'px;height:50px">' + (newsMode === 'video' ? it.t : (it.tc || it.t)) + '</div>';
    });
    $('#nscreens').innerHTML = h;
    $$('.nscr').forEach(function (el) { el.addEventListener('click', function () { openNews(+el.dataset.i); }); });
  }
  function analysis(it) {
    return '<div class="an"><h3><img src="assets/icons/target.png" alt="">بطاقة التحليل</h3>' +
      '<div class="ai"><b>موضوع المقابلة</b><span>' + it.topic + '</span></div>' +
      '<div class="ai"><b>الهدف منها</b><span>' + it.goal + '</span></div>' +
      '<div class="ai"><b>مهارة من مهارات المحاور</b><span>' + it.skill + '</span></div>' +
      '<div class="ai"><b>سؤال إضافي مناسب للضيف</b><span>' + it.extra + '</span></div></div>';
  }
  var newsVideo = null;
  function openNews(i) {
    var it = NEWS[i], media = '';
    if (newsMode === 'video') {
      media = '<div class="media"><video id="nvid" src="' + CONFIG.newsroomVideos[i] + '" playsinline></video><div class="vc">' +
        '<button class="mini" id="nvPlay"><svg viewBox="0 0 24 24"><use href="#i-play"/></svg>تشغيل</button>' +
        '<button class="mini dk" id="nvStop"><svg viewBox="0 0 24 24"><use href="#i-pause"/></svg>إيقاف</button>' +
        '<button class="mini dk" id="nvRe"><svg viewBox="0 0 24 24"><use href="#i-replay"/></svg>إعادة</button></div></div>';
    } else {
      media = '<div class="media"><div class="card-d"><div class="who">بطاقة حوارية تعليمية - ' + it.t + '</div>' +
        '<h3>ضيف اللقاء: ' + it.role + '</h3>' +
        '<div class="dlg"><small>سؤال المحاور الافتتاحي</small>' + it.open + '</div>' +
        '<div class="dlg"><small>إجابة الضيف</small>تناقشها المجموعة شفهيًا.</div></div></div>';
    }
    $('#nbox').innerHTML = '<button class="ibtn nclose" id="nclose"><svg viewBox="0 0 24 24"><use href="#i-x"/></svg></button>' + media + analysis(it);
    $('#nmodal').classList.add('on');
    $('#nclose').addEventListener('click', closeNews);
    if (newsMode === 'video') {
      newsVideo = $('#nvid');
      $('#nvPlay').addEventListener('click', function () { newsVideo.play().catch(function () {}); });
      $('#nvStop').addEventListener('click', function () { newsVideo.pause(); });
      $('#nvRe').addEventListener('click', function () { newsVideo.currentTime = 0; newsVideo.play().catch(function () {}); });
    }
  }
  function closeNews() { var m = $('#nmodal'); if (m.classList.contains('on')) { if (newsVideo) newsVideo.pause(); newsVideo = null; m.classList.remove('on'); $('#nbox').innerHTML = ''; } }
  enterHooks[25] = function () { if (!$('#nscreens').children.length) probeNews(buildNews); };
  resetters[25] = closeNews;

  /* ============================================================
     الشريحة 25 — إعلامية محترفة أم مبتدئة؟
     ============================================================ */
  var GAME = [
    { c: 'تقاطع الضيف أثناء حديثه', a: 'nov', img: 'assets/scenes/s_interrupt.png', why: 'المقاطعة تضعف الحوار وتُشعر الضيف بعدم الاحترام.' },
    { c: 'تستمع جيدًا إلى الإجابة', a: 'pro', img: 'assets/scenes/s_listen.png', why: 'حسن الاستماع يساعد على بناء السؤال التالي.' },
    { c: 'تطرح أسئلة واضحة ومناسبة', a: 'pro', img: 'assets/scenes/s_ask.png', why: 'الأسئلة الواضحة تمنح الضيف فرصة الإجابة بدقة.' },
    { c: 'تسخر من إجابة الضيف', a: 'nov', img: 'assets/scenes/s_mock.png', why: 'السخرية تخالف آداب الحوار واحترام الآراء.' },
    { c: 'تشكر الضيف في نهاية اللقاء', a: 'pro', img: 'assets/scenes/s_thanks.png', why: 'شكر الضيف ختام راقٍ للمقابلة.' },
    { c: 'تنشغل بهاتفها أثناء الحوار', a: 'nov', img: 'assets/scenes/s_phone.png', why: 'الانشغال بالهاتف يدل على ضعف الاهتمام بالضيف.' },
    { c: 'تعد الأسئلة مسبقًا', a: 'pro', img: 'assets/scenes/s_prepare.png', why: 'إعداد الأسئلة مسبقًا يجعل الحوار منظمًا.' },
    { c: 'تبدأ المقابلة دون استعداد', a: 'nov', img: 'assets/scenes/s_unprepared.png', why: 'المقابلة تحتاج إلى إعداد مسبق للأسئلة والمعلومات.' }
  ];
  var gi = 0, gdone = false;
  function buildDots() {
    var h = ''; for (var i = 0; i < GAME.length; i++) h += '<i class="' + (i >= 5 ? 'opt ' : '') + (i === gi ? 'cur' : (i < gi ? 'dn' : '')) + '"></i>';
    $('#gdots').innerHTML = h;
  }
  function showGame() {
    var g = GAME[gi]; gdone = false;
    $('#gimg').src = g.img; $('#gcap').textContent = g.c;
    $('#gfb').classList.remove('on'); $('#gcheer').classList.remove('on');
    $$('.choice').forEach(function (c) { c.classList.remove('dis'); });
    $('#gnext').style.visibility = gi === GAME.length - 1 ? 'hidden' : 'visible';
    buildDots();
  }
  $$('.choice').forEach(function (c) {
    c.addEventListener('click', function () {
      var g = GAME[gi], good = c.dataset.v === g.a, fb = $('#gfb');
      fb.classList.add('on'); fb.classList.toggle('good', good); fb.classList.toggle('bad', !good);
      $('#gfbi').src = good ? 'assets/ui/ok.png' : 'assets/ui/retry.png';
      $('#gfbt').textContent = good ? 'إجابة صحيحة' : 'أعيدي التفكير';
      $('#gfbs').textContent = good ? g.why : 'تأملي سلوك المذيعة في الصورة، ثم اختاري التصنيف المناسب.';
      $('#gcheer').classList.toggle('on', good);
      if (good) { gdone = true; $$('.choice').forEach(function (x) { x.classList.add('dis'); }); }
    });
  });
  $('#gnext').addEventListener('click', function () { if (gi < GAME.length - 1) { gi++; showGame(); } });
  $('#gretry').addEventListener('click', showGame);
  resetters[26] = function () { gi = 0; showGame(); };
  showGame();

  /* ============================================================
     الشريحة 28 — بطاقة الخروج الأصلية (إن وُجدت)
     ============================================================ */
  (function () {
    var im = new Image();
    im.onload = function () { $('#exitimg').src = 'assets/Exit_Ticket.png'; };
    im.src = 'assets/Exit_Ticket.png';
  })();

  /* ============================================================
     نافذة الكتاب المدرسي (تعرض الجزء المرتبط بالنشاط فقط)
     ============================================================ */
  var BOOK = {
    p154: {
      title: 'الكتاب المدرسي - ص154', img: 'textbook/p154_activity.png',
      fb: '<div class="fall"><h4>إجراء مقابلة شفهية</h4><p>أجرى أحمد (ممثل فريق الصحافة) مقابلة صحفية مع (مسؤول النادي التقني في المدرسة).</p><p>أكمل المقابلة بالتعاون مع من بجواري، ثم نمثلها أمام صفنا.</p></div>'
    },
    p152: {
      title: 'الكتاب المدرسي - ص<bdi dir="ltr">152-153</bdi>', img: 'textbook/p152_153_review.png',
      fb: '<div class="fall"><h4>تقديم عرض شفهي عن كتاب أو قصة</h4><ol><li>مرحلة الإعداد والجمع والتنظيم في المنزل.</li><li>مرحلة التقديم في الصف.</li><li>مرحلة التقويم وأخذ الآراء.</li></ol></div>'
    }
  };
  var bookZoom = 1, bookImg = null;
  function openBook(key) {
    var b = BOOK[key], body = $('#bookBody'); bookZoom = 1; bookImg = null;
    $('#bookTitle').innerHTML = b.title; body.innerHTML = ''; body.scrollTop = 0;
    var im = new Image();
    im.onload = function () { bookImg = im; im.style.width = '1000px'; body.innerHTML = ''; body.appendChild(im); };
    im.onerror = function () { body.innerHTML = b.fb; };
    im.src = b.img;
    body.innerHTML = b.fb;
    $('#book').classList.add('on');
  }
  function closeBook() { $('#book').classList.remove('on'); }
  function zoomBook(d) { if (!bookImg) return; bookZoom = Math.max(.6, Math.min(2.4, bookZoom + d)); bookImg.style.width = (1000 * bookZoom) + 'px'; }
  $$('[data-book]').forEach(function (b) { b.addEventListener('click', function () { openBook(b.dataset.book); }); });
  $('#bkX').addEventListener('click', closeBook);
  $('#bkIn').addEventListener('click', function () { zoomBook(.25); });
  $('#bkOut').addEventListener('click', function () { zoomBook(-.25); });

  /* ---------- البداية ---------- */
  var start = parseInt((location.hash || '').replace('#', ''), 10);
  slides[0].classList.add('active');
  go(start >= 1 && start <= TOTAL ? start : 1);
})();
