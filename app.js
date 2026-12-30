/* خطة النجاح — app logic (WebView + optional browser preview) */
(function () {
  var DATA = window.DATA || { subjects: [] };
  var SUBJECTS = DATA.subjects || [];
  var NATIVE = window.Android || null;

  /* ---------- storage (native SharedPreferences, localStorage in a browser) ---------- */
  var KEY = 'khotat.state.v1';
  var state = { read: {}, mcqDone: {}, examBest: {}, examLast: {}, open: {} };

  function loadState() {
    var raw = '';
    try { raw = NATIVE ? NATIVE.storeGet(KEY) : (localStorage.getItem(KEY) || ''); } catch (e) { raw = ''; }
    if (raw) { try { state = JSON.parse(raw); } catch (e) { } }
    if (!state.read) state.read = {};
    if (!state.mcqDone) state.mcqDone = {};
    if (!state.examBest) state.examBest = {};
    if (!state.examLast) state.examLast = {};
  }
  function saveState() {
    var raw = JSON.stringify(state);
    try { if (NATIVE) NATIVE.storeSet(KEY, raw); else localStorage.setItem(KEY, raw); } catch (e) { }
  }

  /* ---------- helpers ---------- */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function ar(n) { return String(n); }
  function subj(id) { for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i]; return null; }
  function plain(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.parentNode && t.parentNode.removeChild(t); }, 2200);
  }
  function pct(a, b) { return b > 0 ? Math.round(a * 100 / b) : 0; }

  /* ---------- progress helpers ---------- */
  function lessonCount(s) { return (s.lessons || []).length; }
  function readCount(s) { var n = 0; (s.lessons || []).forEach(function (l) { if (state.read[l.id]) n++; }); return n; }
  function mcqCount(s) { return (s.mcq || []).length; }
  function essayCount(s) { return (s.essay || []).length; }
  function examCount(s) { return (s.exams || []).length; }

  /* ---------- screens ---------- */
  var view = { name: 'home' };
  var stack = [];

  function go(next) { stack.push(view); view = next; render(); window.scrollTo(0, 0); }
  function replace(next) { view = next; render(); }
  window.__back = function () {
    if (sheetOpen) { closeSheet(); return 'handled'; }
    if (stack.length) { view = stack.pop(); render(); window.scrollTo(0, 0); return 'handled'; }
    if (view.name !== 'home') { view = { name: 'home' }; render(); return 'handled'; }
    return 'exit';
  };

  function render() {
    var app = el('app');
    var v = view;
    if (v.name === 'home') app.innerHTML = viewHome();
    else if (v.name === 'subject') app.innerHTML = viewSubject(v.id, v.tab || 'learn');
    else if (v.name === 'lesson') app.innerHTML = viewLesson(v.id, v.li);
    else if (v.name === 'mcq') app.innerHTML = viewMCQ(v.id);
    else if (v.name === 'essay') app.innerHTML = viewEssay(v.id);
    else if (v.name === 'exams') app.innerHTML = viewExams(v.id);
    else if (v.name === 'exam') app.innerHTML = viewExam(v.id, v.ei);
    else if (v.name === 'result') app.innerHTML = viewResult(v.id, v.ei, v.correct, v.total);
    bindScreen();
    if (location.hash !== hashOf(v)) { try { history.replaceState(null, '', hashOf(v)); } catch (e) { } }
  }

  function hashOf(v) {
    if (v.name === 'home') return '#/home';
    if (v.name === 'subject') return '#/s/' + v.id + '/' + (v.tab || 'learn');
    if (v.name === 'lesson') return '#/s/' + v.id + '/lesson/' + v.li;
    if (v.name === 'mcq') return '#/s/' + v.id + '/mcq';
    if (v.name === 'essay') return '#/s/' + v.id + '/essay';
    if (v.name === 'exams') return '#/s/' + v.id + '/exams';
    if (v.name === 'exam') return '#/s/' + v.id + '/exam/' + v.ei;
    return '#/home';
  }

  function header(title, sub, showBack) {
    return '<div class="top">' +
      (showBack ? '<button class="back" data-act="back">‹</button>' : '') +
      '<div><h1>' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' +
      '<div class="spacer"></div>' +
      (showBack ? '' : '<button class="iconbtn" data-act="settings">⚙</button>') +
      '</div>';
  }

  /* ---------- home ---------- */
  function viewHome() {
    var totalL = 0, totalR = 0, totalEx = 0, bestSum = 0, bestN = 0;
    SUBJECTS.forEach(function (s) {
      totalL += lessonCount(s); totalR += readCount(s); totalEx += examCount(s);
      (s.exams || []).forEach(function (e) { var b = state.examBest[s.id + ':' + e.id]; if (b != null) { bestSum += b; bestN++; } });
    });
    var cards = SUBJECTS.map(function (s) {
      var p = pct(readCount(s), lessonCount(s));
      return '<div class="card" data-act="subject" data-id="' + s.id + '">' +
        '<div class="emoji" style="background:' + (s.bg || '#14261F') + ';color:' + (s.color || '#2EBD85') + '">' + esc((s.title || '').charAt(0)) + '</div>' +
        '<h3>' + esc(s.title) + '</h3>' +
        '<div class="en">' + esc(s.titleEn || '') + '</div>' +
        '<div class="meta"><span>' + ar(lessonCount(s)) + ' دروس</span><span>·</span><span>' + ar(examCount(s)) + ' امتحانات</span></div>' +
        '<div class="mini"><i style="width:' + p + '%;background:' + (s.color || '#2EBD85') + '"></i></div>' +
        '</div>';
    }).join('');

    return header('خطة النجاح', 'منهجك كامل، في جيبك') +
      '<div class="hero">' +
        '<div class="lbl">تقدّمك في المنهج</div>' +
        '<div class="big">' + ar(totalR) + ' <small>من ' + ar(totalL) + ' درس</small></div>' +
        '<div class="bar"><i style="width:' + pct(totalR, totalL) + '%"></i></div>' +
        '<div class="meta" style="font-size:11.5px;color:#8FA3B8;margin-top:10px">' +
          (bestN ? 'أفضل نتيجة امتحان: ' + ar(Math.round(bestSum / bestN)) + '٪' : 'لسه مفيش امتحانات متسجلة') +
        '</div>' +
      '</div>' +
      '<div class="section-title">المواد <span style="color:#5D7288">(' + ar(SUBJECTS.length) + ')</span></div>' +
      '<div class="grid">' + cards + '</div>' +
      '<div style="text-align:center;color:#5D7288;font-size:11.5px;margin-top:26px">كل المحتوى متجمّع من ملفات المنهج</div>';
  }

  /* ---------- subject ---------- */
  function viewSubject(id, tab) {
    var s = subj(id); if (!s) return viewHome();
    var tabs = '<div class="tabs">' +
      tabBtn(tab, 'learn', 'الشرح') + tabBtn(tab, 'q', 'أسئلة') + tabBtn(tab, 'exams', 'امتحانات') + '</div>';
    var body = '';
    if (tab === 'learn') {
      var lastUnit = null;
      body = (s.lessons || []).map(function (l, i) {
        var done = !!state.read[l.id];
        var head = '';
        if (l.unit && l.unit !== lastUnit) { lastUnit = l.unit; head = '<div class="section-title">' + esc(l.unit) + '</div>'; }
        return head + '<div class="row" data-act="lesson" data-id="' + id + '" data-li="' + i + '">' +
          '<div class="num ' + (done ? 'done' : '') + '">' + (done ? '✓' : ar(i + 1)) + '</div>' +
          '<div class="txt"><b>' + esc(l.title) + '</b><span dir="auto">' + esc(l.en || '') + (l.pages ? ' · ' + esc(l.pages) : '') + '</span></div>' +
          '<div class="chev">‹</div></div>';
      }).join('');
    } else if (tab === 'q') {
      body = '<div class="row" data-act="mcq" data-id="' + id + '">' +
          '<div class="num">؟</div><div class="txt"><b>أسئلة اختيار من متعدد</b><span>' + ar(mcqCount(s)) + ' سؤال</span></div><div class="chev">‹</div></div>' +
        '<div class="row" data-act="essay" data-id="' + id + '">' +
          '<div class="num">✎</div><div class="txt"><b>أسئلة مقالية</b><span>' + ar(essayCount(s)) + ' سؤال</span></div><div class="chev">‹</div></div>';
    } else {
      body = '<div class="section-title">ثلاثة امتحانات على المادة كلها</div>' +
        (s.exams || []).map(function (e, i) {
          var best = state.examBest[id + ':' + e.id];
          return '<div class="row" data-act="exam" data-id="' + id + '" data-ei="' + i + '">' +
            '<div class="num">' + ar(i + 1) + '</div>' +
            '<div class="txt"><b>' + esc(e.title) + '</b><span>' + ar((e.mcq || []).length) + ' اختيار · ' + ar((e.essay || []).length) + ' مقالي · ' + ar(e.min || 20) + ' دقيقة</span></div>' +
            (best != null ? '<span class="pill gold">' + ar(best) + '٪</span>' : '<div class="chev">‹</div>') + '</div>';
        }).join('');
    }
    return header(s.title, s.titleEn, true) + tabs + body;
  }
  function tabBtn(cur, key, label) {
    return '<button class="' + (cur === key ? 'on' : '') + '" data-act="tab" data-tab="' + key + '">' + label + '</button>';
  }

  /* ---------- lesson ---------- */
  function viewLesson(id, li) {
    var s = subj(id); if (!s) return viewHome();
    var l = s.lessons[li]; if (!l) return viewSubject(id, 'learn');
    var done = !!state.read[l.id];
    var n = s.lessons.length;
    var st = tts.state;
    return header(l.title, s.title, true) +
      '<div class="player" id="player">' +
        '<div class="ptop">' +
          '<button class="play ' + (st === 'playing' ? '' : 'paused') + '" data-act="tts">' + (st === 'playing' ? '❚❚' : '▶') + '</button>' +
          '<div class="ptxt"><b>اسمع الدرس</b><span id="tts-status">' + ttsLabel() + '</span></div>' +
          '<button class="stop" data-act="ttsstop">■</button>' +
        '</div>' +
        (tts.status === 'missing' || tts.status === 'unsupported' ? voiceWarn() : '') +
      '</div>' +
      '<div class="lesson">' +
        '<div class="src" dir="auto">' + esc(l.en || '') + (l.pages ? ' · ' + esc(l.pages) : '') + '</div>' +
        '<div class="body">' + (l.html || '') + '</div>' +
      '</div>' +
      '<div class="btnrow">' +
        '<button class="btn ' + (done ? 'done' : 'primary') + '" data-act="mark" data-id="' + id + '" data-li="' + li + '">' +
          (done ? '✓ تمت القراءة' : 'علّم كمقروء') + '</button>' +
        (li < n - 1 ? '<button class="btn ghost" data-act="lesson" data-id="' + id + '" data-li="' + (li + 1) + '">‹ الدرس التالي</button>' : '') +
      '</div>';
  }
  function voiceWarn() {
    return '<div class="warn">صوت العربية مش متسطب على الموبايل، فمش هقدر أقرأ الدرس بصوت.' +
      '<br><button data-act="voice">تثبيت صوت العربية</button></div>';
  }
  function ttsLabel() {
    if (tts.status === 'missing' || tts.status === 'unsupported') return 'محتاج تثبيت صوت العربية';
    if (tts.state === 'playing') return 'بيقرأ دلوقتي · ' + ar(tts.chunk + 1) + ' من ' + ar(Math.max(tts.total, 1));
    if (tts.state === 'paused') return 'متوقف مؤقتًا · اضغط لتكملة القراءة';
    return 'اقرأ الدرس كامل بصوت عربي';
  }

  /* ---------- mcq ---------- */
  var mc = { id: null, idx: 0, answered: {}, correct: 0, order: [] };
  function viewMCQ(id) {
    var s = subj(id); if (!s) return viewHome();
    var list = s.mcq || [];
    if (!list.length) return header('أسئلة', s.title, true) + '<div class="row">مفيش أسئلة هنا.</div>';
    if (mc.id !== id) { mc = { id: id, idx: 0, answered: {}, correct: 0, order: list.map(function (_, i) { return i; }) }; }
    var q = list[mc.idx];
    var opts = q.o.map(function (o, i) {
      var cls = 'opt';
      if (mc.answered[mc.idx] != null) {
        if (i === q.a) cls += ' correct';
        else if (i === mc.answered[mc.idx]) cls += ' wrong';
      }
      return '<div class="' + cls + '" data-act="ans" data-i="' + i + '"><div class="k">' + ar(i + 1) + '</div><div>' + esc(o) + '</div></div>';
    }).join('');
    var showEx = mc.answered[mc.idx] != null && q.e;
    return header('أسئلة اختيار من متعدد', s.title, true) +
      '<div class="qhead"><span>سؤال ' + ar(mc.idx + 1) + ' من ' + ar(list.length) + '</span><span>' + ar(mc.correct) + ' صح</span></div>' +
      '<div class="qbox"><div class="q">' + esc(q.q) + '</div>' + opts +
      (showEx ? '<div class="explain">' + esc(q.e) + '</div>' : '') +
      '</div>' +
      (mc.answered[mc.idx] != null ? '<div class="btnrow"><button class="btn primary" data-act="nextq">' + (mc.idx < list.length - 1 ? '‹ السؤال التالي' : 'خلصت · شوف النتيجة') + '</button></div>' : '');
  }

  /* ---------- essay ---------- */
  function viewEssay(id) {
    var s = subj(id); if (!s) return viewHome();
    var list = s.essay || [];
    return header('أسئلة مقالية', s.title, true) +
      list.map(function (q, i) {
        return '<div class="essay"><div class="q">' + ar(i + 1) + '. ' + esc(q.q) + '</div>' +
          '<button class="btn ghost" style="margin-top:12px" data-act="showans" data-i="' + i + '">اعرض الإجابة النموذجية</button>' +
          '<div class="ans hidden" id="ans-' + i + '">' + esc(q.a) + '</div></div>';
      }).join('');
  }

  /* ---------- exams ---------- */
  function viewExams(id) {
    var s = subj(id); if (!s) return viewHome();
    return header('امتحانات ' + s.title, 'ثلاثة امتحانات شاملة', true) +
      (s.exams || []).map(function (e, i) {
        var best = state.examBest[id + ':' + e.id];
        var last = state.examLast[id + ':' + e.id];
        return '<div class="row" data-act="exam" data-id="' + id + '" data-ei="' + i + '">' +
          '<div class="num">' + ar(i + 1) + '</div>' +
          '<div class="txt"><b>' + esc(e.title) + '</b><span>' + ar((e.mcq || []).length) + ' اختيار من متعدد · ' + ar((e.essay || []).length) + ' مقالي · ' + ar(e.min || 20) + ' دقيقة</span></div>' +
          (best != null ? '<span class="pill gold">' + ar(best) + '٪</span>' : '<div class="chev">‹</div>') + '</div>' +
          (last != null ? '<div style="font-size:11px;color:#5D7288;margin:-6px 6px 12px">آخر نتيجة: ' + ar(last) + '٪</div>' : '');
      }).join('');
  }

  var exam = { id: null, ei: 0, answers: {}, left: 0, timer: null };
  function viewExam(id, ei) {
    var s = subj(id); if (!s) return viewHome();
    var e = (s.exams || [])[ei]; if (!e) return viewExams(id);
    if (exam.id !== id || exam.ei !== ei) {
      exam = { id: id, ei: ei, answers: {}, left: (e.min || 20) * 60, timer: null };
    }
    var qs = (e.mcq || []).map(function (q, qi) {
      return '<div class="qbox" style="margin-bottom:12px"><div class="q">' + ar(qi + 1) + '. ' + esc(q.q) + '</div>' +
        q.o.map(function (o, oi) {
          var sel = exam.answers['m' + qi] === oi;
          return '<div class="opt' + (sel ? ' correct' : '') + '" data-act="examans" data-q="m' + qi + '" data-o="' + oi + '">' +
            '<div class="k">' + ar(oi + 1) + '</div><div>' + esc(o) + '</div></div>';
        }).join('') + '</div>';
    }).join('');
    var es = (e.essay || []).map(function (q, qi) {
      return '<div class="essay"><div class="q">' + ar((e.mcq || []).length + qi + 1) + '. ' + esc(q.q) + '</div>' +
        '<textarea id="ta-' + qi + '" placeholder="اكتب إجابتك هنا (اختياري)"></textarea></div>';
    }).join('');
    return header(e.title, s.title, true) +
      '<div class="qhead"><span>' + ar((e.mcq || []).length) + ' اختيار · ' + ar((e.essay || []).length) + ' مقالي</span>' +
      '<span class="timer" id="timer">' + clock(exam.left) + '</span></div>' +
      qs + (es ? '<div class="section-title">أسئلة مقالية</div>' + es : '') +
      '<div class="btnrow"><button class="btn primary" data-act="submit">سلّم الامتحان</button></div>';
  }
  function clock(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return ar(m) + ':' + ar(('0' + s).slice(-2));
  }
  function startTimer() {
    stopTimer();
    exam.timer = setInterval(function () {
      exam.left--;
      var t = el('timer');
      if (t) { t.textContent = clock(exam.left); if (exam.left <= 60) t.className = 'timer low'; }
      if (exam.left <= 0) { stopTimer(); submitExam(); }
    }, 1000);
  }
  function stopTimer() { if (exam.timer) { clearInterval(exam.timer); exam.timer = null; } }

  function submitExam() {
    var s = subj(exam.id); if (!s) return;
    var e = s.exams[exam.ei];
    var correct = 0;
    (e.mcq || []).forEach(function (q, qi) { if (exam.answers['m' + qi] === q.a) correct++; });
    var total = (e.mcq || []).length;
    var score = pct(correct, total);
    var key = exam.id + ':' + e.id;
    var best = state.examBest[key];
    state.examBest[key] = best == null ? score : Math.max(best, score);
    state.examLast[key] = score;
    saveState();
    stopTimer();
    go({ name: 'result', id: exam.id, ei: exam.ei, correct: correct, total: total });
  }

  function viewResult(id, ei, correct, total) {
    var s = subj(id); var e = s.exams[ei];
    var score = pct(correct, total);
    var msg = score >= 85 ? 'ممتاز! المادة دي في جيبك.' : score >= 60 ? 'كويس، محتاج مراجعة بسيطة.' : 'راجع الدرس تاني وجرّب من جديد.';
    return header('نتيجة ' + e.title, s.title, true) +
      '<div class="score"><div class="n" style="color:' + (score >= 60 ? '#5FE0AA' : '#F0AFA9') + '">' + ar(score) + '٪</div>' +
      '<div class="of">' + ar(correct) + ' صح من ' + ar(total) + '</div>' +
      '<div style="margin-top:10px;color:#BFD3E4;font-size:13.5px">' + msg + '</div></div>' +
      '<div class="btnrow"><button class="btn ghost" data-act="back">رجوع</button>' +
      '<button class="btn primary" data-act="exam" data-id="' + id + '" data-ei="' + ei + '">أعد الامتحان</button></div>';
  }

  /* ---------- settings sheet ---------- */
  var sheetOpen = false;
  function openSheet(html) {
    var d = document.createElement('div');
    d.className = 'sheet'; d.id = 'sheet';
    d.innerHTML = '<div class="in">' + html + '</div>';
    d.addEventListener('click', function (ev) { if (ev.target === d) closeSheet(); });
    document.body.appendChild(d);
    sheetOpen = true;
  }
  function closeSheet() {
    var d = el('sheet'); if (d) d.parentNode.removeChild(d);
    sheetOpen = false;
  }
  function settingsSheet() {
    var info = { versionName: '1.0', versionCode: 1 };
    try { if (NATIVE) info = JSON.parse(NATIVE.appInfo()); } catch (e) { }
    openSheet('<h3>الإعدادات</h3>' +
      '<div class="v">الإصدار ' + esc(info.versionName) + ' (' + ar(info.versionCode) + ')</div>' +
      '<button class="btn ghost" data-act="checkupd">تحقق من التحديث</button>' +
      '<div id="upd" style="margin-top:12px;font-size:12.5px;color:#8FA3B8"></div>' +
      '<div class="btnrow"><button class="btn" data-act="closesheet">تمام</button></div>');
  }

  /* ---------- TTS ---------- */
  var tts = { status: 'init', state: 'idle', chunk: 0, total: 0, text: '' };
  window.__tts = function (o) {
    if (!o) return;
    tts.status = o.status || tts.status;
    tts.state = o.state || tts.state;
    tts.chunk = o.chunk || 0; tts.total = o.total || tts.total;
    var p = el('player');
    if (p) {
      var btn = p.querySelector('.play');
      if (btn) { btn.textContent = tts.state === 'playing' ? '❚❚' : '▶'; btn.className = 'play ' + (tts.state === 'playing' ? '' : 'paused'); }
      var st = el('tts-status'); if (st) st.textContent = ttsLabel();
    }
  };
  window.__updateCheck = function (o) {
    var box = el('upd'); if (!box) return;
    if (!o || o.ok === false) { box.innerHTML = 'مش قادر أوصل للـ GitHub دلوقتي.'; return; }
    if (!o.available) { box.innerHTML = 'انت على آخر إصدار (' + esc(o.currentName) + ').'; return; }
    box.innerHTML = 'في إصدار جديد ' + esc(o.remoteName) + '.<br>' +
      '<button class="btn primary" style="margin-top:10px" data-act="doupd" data-url="' + esc(o.apkUrl) + '">نزّل وثبّت</button>';
  };
  window.__updateProgress = function (stage, pctVal, msg) {
    var box = el('upd'); if (!box) return;
    if (stage === 'download') box.innerHTML = 'بنزّل التحديث… ' + ar(pctVal) + '٪';
    else if (stage === 'install') box.innerHTML = 'بنثبّت… وافق على التثبيت من الشاشة اللي هتظهر.';
    else if (stage === 'error') box.innerHTML = 'حصلت مشكلة في التحديث (' + esc(msg) + ').';
  };
  window.__installResult = function (status, msg) {
    var box = el('upd');
    if (box) box.innerHTML = status === 0 ? 'تم التثبيت. افتح التطبيق تاني.' : 'التثبيت ماكملش (' + esc(msg || '') + ')';
  };

  function speakLesson() {
    var s = subj(view.id); if (!s) return;
    var l = s.lessons[view.li];
    var text = l.title + '. ' + plain(l.html);
    tts.text = text;
    if (NATIVE) NATIVE.ttsSpeak(text);
    else { tts.state = 'playing'; window.__tts({ state: 'playing', total: 6 }); }
  }

  /* ---------- events ---------- */
  function bindScreen() {
    if (view.name === 'exam') { if (exam.left > 0 && !exam.timer) startTimer(); }
    if (view.name !== 'exam') stopTimer();
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    while (t && t !== document.body && !t.getAttribute('data-act')) t = t.parentNode;
    if (!t || t === document.body) return;
    var act = t.getAttribute('data-act');
    var id = t.getAttribute('data-id');

    if (act === 'back') { window.__back(); return; }
    if (act === 'settings') { settingsSheet(); return; }
    if (act === 'closesheet') { closeSheet(); return; }
    if (act === 'subject') { go({ name: 'subject', id: id, tab: 'learn' }); return; }
    if (act === 'tab') { replace({ name: 'subject', id: view.id, tab: t.getAttribute('data-tab') }); return; }
    if (act === 'lesson') { go({ name: 'lesson', id: id, li: parseInt(t.getAttribute('data-li'), 10) }); return; }
    if (act === 'mcq') { mc.id = null; go({ name: 'mcq', id: id }); return; }
    if (act === 'essay') { go({ name: 'essay', id: id }); return; }
    if (act === 'exams') { go({ name: 'exams', id: id }); return; }
    if (act === 'exam') { exam.id = null; go({ name: 'exam', id: id, ei: parseInt(t.getAttribute('data-ei'), 10) }); return; }
    if (act === 'mark') {
      var s = subj(id); var l = s.lessons[parseInt(t.getAttribute('data-li'), 10)];
      if (state.read[l.id]) delete state.read[l.id]; else state.read[l.id] = true;
      saveState(); replace({ name: 'lesson', id: id, li: parseInt(t.getAttribute('data-li'), 10) }); return;
    }
    if (act === 'tts') {
      if (tts.state === 'playing') { if (NATIVE) NATIVE.ttsPause(); tts.state = 'paused'; window.__tts({ state: 'paused' }); }
      else if (tts.state === 'paused') { if (NATIVE) NATIVE.ttsResume(); tts.state = 'playing'; window.__tts({ state: 'playing' }); }
      else speakLesson();
      return;
    }
    if (act === 'ttsstop') { if (NATIVE) NATIVE.ttsStop(); tts.state = 'idle'; window.__tts({ state: 'idle' }); return; }
    if (act === 'voice') { if (NATIVE) NATIVE.installVoice(); else toast('افتح إعدادات النطق وثبّت صوت العربية'); return; }
    if (act === 'ans') {
      if (mc.answered[mc.idx] != null) return;
      var i = parseInt(t.getAttribute('data-i'), 10);
      var q = subj(mc.id).mcq[mc.idx];
      mc.answered[mc.idx] = i;
      if (i === q.a) mc.correct++;
      replace({ name: 'mcq', id: mc.id });
      return;
    }
    if (act === 'nextq') {
      var list = subj(mc.id).mcq;
      if (mc.idx < list.length - 1) { mc.idx++; replace({ name: 'mcq', id: mc.id }); }
      else { toast('خلّصت ' + ar(mc.correct) + ' من ' + ar(list.length)); mc.idx = 0; mc.answered = {}; mc.correct = 0; replace({ name: 'mcq', id: mc.id }); }
      return;
    }
    if (act === 'showans') {
      var a = el('ans-' + t.getAttribute('data-i'));
      if (a) a.classList.toggle('hidden');
      return;
    }
    if (act === 'examans') {
      var k = t.getAttribute('data-q');
      var oi = parseInt(t.getAttribute('data-o'), 10);
      if (exam.answers[k] === oi) delete exam.answers[k]; else exam.answers[k] = oi;
      replace({ name: 'exam', id: exam.id, ei: exam.ei });
      return;
    }
    if (act === 'submit') { submitExam(); return; }
    if (act === 'checkupd') {
      var box = el('upd'); if (box) box.innerHTML = 'بندوّر على تحديث…';
      if (NATIVE) NATIVE.checkUpdate(); else if (box) box.innerHTML = 'التحديث بيشتغل جوه التطبيق بس.';
      return;
    }
    if (act === 'doupd') { if (NATIVE) NATIVE.installUpdate(t.getAttribute('data-url')); return; }
  });

  /* ---------- boot ---------- */
  loadState();
  if (NATIVE) {
    try { tts.status = NATIVE.ttsStatus(); tts.state = NATIVE.ttsState(); } catch (e) { }
  } else {
    tts.status = 'ready';
  }
  var h = (location.hash || '').replace('#/', '').split('/');
  if (h[0] === 's' && h[1]) {
    if (h[2] === 'lesson') view = { name: 'lesson', id: h[1], li: parseInt(h[3] || '0', 10) };
    else if (h[2] === 'mcq') view = { name: 'mcq', id: h[1] };
    else if (h[2] === 'essay') view = { name: 'essay', id: h[1] };
    else if (h[2] === 'exams') view = { name: 'exams', id: h[1] };
    else if (h[2] === 'exam') view = { name: 'exam', id: h[1], ei: parseInt(h[3] || '0', 10) };
    else view = { name: 'subject', id: h[1], tab: h[2] || 'learn' };
  }
  if (view.name === 'lesson') { var s0 = subj(view.id); if (s0 && !s0.lessons[view.li]) view = { name: 'subject', id: view.id, tab: 'learn' }; }
  render();
})();
