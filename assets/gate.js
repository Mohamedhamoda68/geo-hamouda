/* جيو حموده — قفل الأقسام بأكواد كوبون (GEO-) — نسخة السيرفر */
(function () {
  "use strict";

  /* الأقسام المجانية كمعاينة: 0 = التأسيسية، 1 = فيديو طلب الكتاب */
  var FREE = [0, 1];

  /* خريطة الأقسام القديمة → الكورسات الأربعة */
  var SECTION_TO_COURSE = { 0: 0, 1: 0, 2: 0, 5: 1, 6: 2, 3: 3, 4: 3, 7: 3, 8: 3 };
  var COURSE_IDS = { bio1: 0, bio2: 1, bio3: 2, bio4: 3 };
  /* أقسام كل كورس (نفس خريطة السيرفر) */
  var courseSections = { bio1: [0, 1, 2], bio2: [5], bio3: [6], bio4: [3, 4, 7, 8] };
  var COURSE_ORDER = ["bio1", "bio2", "bio3", "bio4"];
  function sectionsOf(ci) { return courseSections[COURSE_ORDER[ci]] || []; }

  var API = "https://abuh-codes.alkynjmhmd617.workers.dev";   /* ← يتغير بعد النشر */

  var KEY = "geo.unlock.v1";      /* القديم — بيفضل شغال */
  var GKEY = "geo.grant.v1";
  var DKEY = "geo.device.v1";

  function state() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { s = null; }
    if (Object.prototype.toString.call(s) === "[object Array]") s = { open: s, codes: {} };
    if (!s || typeof s !== "object") s = { open: [], codes: {} };
    if (Object.prototype.toString.call(s.open) !== "[object Array]") s.open = [];
    if (!s.codes || typeof s.codes !== "object") s.codes = {};
    if (typeof s.name !== "string") s.name = "";
    return s;
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }
  function get(k, d) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
  }
  function set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function deviceId() {
    var d = get(DKEY, "");
    if (!d) { d = "d" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); set(DKEY, d); }
    return d;
  }
  function grant() {
    var g = get(GKEY, null);
    if (!g || !g.token) return null;
    if (g.exp && Date.now() > Number(g.exp)) return null;
    return g;
  }
  function scopeCourse() {
    var g = grant();
    if (!g) return null;
    var id = String(g.scope_id || "");
    if (id === "geo:all") return "all";
    var c = /^geo:course:(bio\d)$/.exec(id);
    if (c && COURSE_IDS[c[1]] !== undefined) return COURSE_IDS[c[1]];
    var m = /^geo:section:(\d+)$/.exec(id);
    if (m) {
      var k = SECTION_TO_COURSE[Number(m[1])];
      return k === undefined ? null : k;
    }
    return null;
  }
  function daysLeft() {
    var g = grant();
    if (!g || !g.exp) return null;
    var ms = Number(g.exp) - Date.now();
    return ms <= 0 ? 0 : Math.ceil(ms / 86400000);
  }
  function isOpen(si) {
    if (typeof si !== "number" || si < 0) return true;
    if (FREE.indexOf(si) >= 0) return true;
    var sc = scopeCourse();
    if (sc === "all") return true;
    if (typeof sc === "number") return sectionsOf(sc).indexOf(si) >= 0;
    var legacy = state().open || [];   /* فتح قديم على الجهاز — بيفضل شغال */
    for (var k = 0; k < legacy.length; k++) {
      var c = SECTION_TO_COURSE[legacy[k]];
      if (legacy[k] === si) return true;
      if (c !== undefined && sectionsOf(c).indexOf(si) >= 0) return true;
    }
    return false;
  }
  /* عنوان قصير ولون غلاف لكل كورس (بالترتيب زي GEO_DATA.sections) */
  var META = [
    { label: "الدعامة والحركة", theme: "bio1" },
    { label: "الهرمونات", theme: "bio2" },
    { label: "التكاثر", theme: "bio3" },
    { label: "جيولوجيا كاملة", theme: "geo" }
  ];
  function courseMeta(i) { return META[i] || { label: "", theme: "bio" }; }
  function allOpen() { return scopeCourse() === "all"; }

  function norm(c) {
    return String(c == null ? "" : c).toUpperCase().replace(/\s+/g, "").replace(/[\u2013\u2014\u2212]/g, "-");
  }

  /* أكواد المرحلة الانتقالية القديمة (محلية) — بتشتغل لو السيرفر رفض الكود */
  var LEGACY = {
    "GEO-D8RM-E4ME": 0,
    "GEO-JPM4-HMHL": 0,
    "GEO-KHHL-YLP4": 0,
    "GEO-RVU9-EPFP": 0,
    "GEO-U7XF-6U93": 0,
    "GEO-27KD-7G9Z": 3,
    "GEO-VZ45-658B": 3,
    "GEO-WWTP-PL2D": 3,
    "GEO-4PF9-VW7Y": 3,
    "GEO-QDSH-2ZHP": 3,
    "GEO-S75K-TX3D": 3,
    "GEO-2PM5-JUX6": 1,
    "GEO-6USS-HBHL": 1,
    "GEO-E2WX-B87J": 1,
    "GEO-YTDZ-BA6X": 1,
    "GEO-6HEJ-JYD9": 2,
    "GEO-8JV5-L4JL": 2,
    "GEO-JP9L-GYKP": 2,
    "GEO-LKD8-22CX": 2,
    "GEO-VUVT-D4L7": 2,
    "GEO-ZCYL-QZDS": 2,
    "GEO-HGWY-PBRQ": 3,
    "GEO-PZKG-UB73": 3,
    "GEO-4XPY-T4TV": 3,
    "GEO-RWAV-BA9M": 3
  };

  var ERR = {
    invalid_code: "كود غلط — راجع الكود اللي معاك",
    code_used: "الكود ده اتستخدم قبل كده",
    wrong_app: "الكود ده مش بتاع تطبيق جيو",
    expired: "الكود ده خلصت مدته",
    name_required: "اكتب اسمك الأول",
    code_required: "اكتب الكود"
  };

  function redeem(raw, who) {
    var c = norm(raw);
    var n = String(who == null ? "" : who).replace(/\s+/g, " ").trim();
    if (!n) return Promise.resolve({ ok: false, msg: ERR.name_required });
    if (!c) return Promise.resolve({ ok: false, msg: ERR.code_required });

    return fetch(API + "/redeem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, name: n, device: deviceId(), app: "geo" })
    }).then(function (r) {
      return r.json().then(function (j) { return { r: r, j: j }; });
    }).then(function (o) {
      if (!o.r.ok || !o.j || !o.j.ok) {
        var e = (o.j && o.j.error) || "";
        if (e === "invalid_code" && Object.prototype.hasOwnProperty.call(LEGACY, c)) {
          var st = state();
          var li = LEGACY[c];
          if (st.open.indexOf(li) < 0) st.open.push(li);
          st.name = n;
          st.codes[c] = { scope: "course", sec: li, at: new Date().toISOString(), name: n, legacy: true };
          save(st);
          greet();
          return { ok: true, sec: li, code: c, all: false };
        }
        return { ok: false, msg: ERR[e] || "حصلت مشكلة — جرّب تاني بعد شوية" };
      }
      set(GKEY, { token: o.j.token, scope_id: o.j.scope_id, exp: o.j.exp || null });
      var s = state();
      s.name = n;
      save(s);
      greet();
      var sc = scopeCourse();
      return { ok: true, sec: sc === "all" ? -1 : sc, code: c, all: sc === "all" };
    }).catch(function () {
      return { ok: false, msg: "مش قادر أوصل للسيرفر — اتأكد من النت وجرّب تاني" };
    });
  }

  /* كل مرة الصفحة تفتح: نسأل السيرفر إذا كان التفعيل لسه ساري */
  function refresh() {
    var g = get(GKEY, null);
    if (!g || !g.token) return Promise.resolve(false);
    return fetch(API + "/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: g.token })
    }).then(function (r) {
      if (r.status === 410) { try { localStorage.removeItem(GKEY); } catch (e) {} return true; }
      if (!r.ok) return false;
      return r.json().then(function (j) {
        if (j && j.ok) set(GKEY, { token: g.token, scope_id: j.scope_id, exp: j.exp || null });
        return false;
      });
    }).catch(function () { return false; });
  }

  function plan() {
    var g = grant();
    if (!g) return { state: "none", exp: null };
    if (!g.exp) return { state: "life", exp: null };
    return { state: "timed", exp: Number(g.exp) };
  }
  /* صيغة عربية سليمة: 1 ساعة · 2 ساعتين · 3-10 ساعات · 11+ ساعة */
  function ar(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + " " + few;
    return n + " " + many;
  }
  function fmtLeft(ms) {
    if (ms <= 0) return "انتهى الاشتراك";
    var m = Math.floor(ms / 60000);
    var d = Math.floor(m / 1440);
    var h = Math.floor((m % 1440) / 60);
    var mi = m % 60;
    var dTxt = ar(d, "يوم", "يومين", "أيام", "يوم");
    var hTxt = ar(h, "ساعة", "ساعتين", "ساعات", "ساعة");
    var mTxt = ar(mi, "دقيقة", "دقيقتين", "دقايق", "دقيقة");
    if (d > 0) return "متبقي " + dTxt + (h > 0 ? " · " + hTxt : "");
    if (h > 0) return "متبقي " + hTxt + (mi > 0 ? " · " + mTxt : "");
    return "متبقي " + mTxt;
  }
  function startTicker() {
    function tick() {
      var els = document.querySelectorAll("[data-exp]");
      for (var i = 0; i < els.length; i++) {
        var exp = Number(els[i].getAttribute("data-exp"));
        var left = exp - Date.now();
        els[i].textContent = fmtLeft(left);
        if (left <= 0 && !els[i].getAttribute("data-done")) {
          els[i].setAttribute("data-done", "1");
          try { localStorage.removeItem(GKEY); } catch (e) {}
          setTimeout(function () { location.reload(); }, 900);
        }
      }
    }
    tick();
    setInterval(tick, 60000);
  }

  function greet() {
    var el = document.getElementById("hello");
    if (!el) return;
    var n = state().name;
    if (n) { el.textContent = "أهلاً يا " + n; el.hidden = false; }
    else { el.textContent = ""; el.hidden = true; }
  }
  function progress(ci) {
    var d = (window.GEO_DATA && window.GEO_DATA.sections) || [];
    var done = 0, total = 0;
    sectionsOf(ci).forEach(function (si) {
      var sec = d[si];
      if (!sec) return;
      sec.items.forEach(function (it) {
        total++;
        var k = "geo.seen." + si + "." + (it.type === "video" ? it.id : it.slug);
        try { if (localStorage.getItem(k) === "1") done++; } catch (e) {}
      });
    });
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0 };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
    });
  }
  function nameOf(ci) {
    var m = (window.GEO_GATE_COURSES || [])[ci];
    return m ? m : "";
  }
  function lockHtml(i, name) {
    var p = i < 0 ? { done: 0, total: 0, pct: 0 } : progress(i);
    var progBlock = i < 0 ? "" :
          '<div class="gate__prog">' +
            '<span class="gate__prog-lbl">تقدّمك في الكورس</span>' +
            '<span class="gate__prog-val">' + p.done + ' من ' + p.total + ' · ' + p.pct + '%</span>' +
            '<span class="gate__bar"><i style="width:' + p.pct + '%"></i></span>' +
          '</div>';
    return '' +
      '<section class="gate">' +
        '<div class="gate__hero">' +
          '<span class="gate__ic" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
              '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>' +
            '</svg>' +
          '</span>' +
          '<h1 class="gate__title">' + esc(name || "قسم مقفول") + '</h1>' +
          '<p class="gate__sub">' + (i < 0
            ? "التطبيق كله مقفول. اكتب كود الاشتراك السنوي وهيتفتح على طول."
            : "الكورس ده مقفول. اكتب كود الكورس وهيتفتح على طول.") + '</p>' +
        '</div>' +
        '<div class="gate__card">' +
          '<label class="gate__label" for="gateName">اسمك</label>' +
          '<input id="gateName" class="gate__input gate__input--name" type="text" autocomplete="name" spellcheck="false" placeholder="اكتب اسمك الأول" value="' + esc(state().name) + '">' +
          '<label class="gate__label" for="gateCode">أدخل الكود هنا</label>' +
          '<input id="gateCode" class="gate__input" type="text" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="GEO-XXXX-XXXX" dir="ltr">' +
          '<button id="gateGo" class="gate__btn" type="button">' + (i < 0 ? "افتح كل الكورسات" : "افتح الكورس") + '</button>' +
          '<div id="gateMsg" class="gate__msg" role="status" aria-live="polite"></div>' +
          progBlock +
        '</div>' +
      '</section>';
  }
  function wire(root, i) {
    var inp = root.querySelector("#gateCode");
    var nm = root.querySelector("#gateName");
    var btn = root.querySelector("#gateGo");
    var msg = root.querySelector("#gateMsg");
    if (!inp || !btn || !msg) return;
    var busy = false;
    function go() {
      if (busy) return;
      busy = true;
      btn.disabled = true;
      var old = btn.textContent;
      btn.textContent = "بيفتح…";
      redeem(inp.value, nm ? nm.value : "").then(function (r) {
        busy = false;
        btn.disabled = false;
        btn.textContent = old;
        if (!r.ok) {
          msg.className = "gate__msg gate__msg--err";
          msg.textContent = r.msg;
          if (r.msg.indexOf("اسمك") >= 0 && nm) { nm.focus(); nm.select(); }
          else { inp.focus(); inp.select(); }
          return;
        }
        if (r.all) {
          msg.className = "gate__msg gate__msg--ok";
          msg.textContent = "تمام — كل الكورسات اتفتحت ✅";
          setTimeout(function () { location.hash = "#/"; location.reload(); }, 700);
          return;
        }
        if (r.sec !== i) {
          msg.className = "gate__msg gate__msg--ok";
          msg.textContent = "تمام — الكود ده بيفتح «" + nameOf(r.sec) + "» ورجعناك للرئيسية";
          setTimeout(function () { location.hash = "#/"; }, 900);
          return;
        }
        msg.className = "gate__msg gate__msg--ok";
        msg.textContent = "تمام — الكورس اتفتح ✅";
        setTimeout(function () { location.hash = "#/c/" + i; location.reload(); }, 700);
      });
    }
    btn.addEventListener("click", go);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    if (nm) nm.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.focus(); } });
    try { (nm && !nm.value ? nm : inp).focus(); } catch (e) {}
  }

  window.GEO_GATE = { isOpen: isOpen, allOpen: allOpen, redeem: redeem, lockHtml: lockHtml, wire: wire, progress: progress, state: state, greet: greet, refresh: refresh, courseMeta: courseMeta, daysLeft: daysLeft, plan: plan, fmtLeft: fmtLeft, startTicker: startTicker, courseSections: courseSections, sectionsOf: sectionsOf, free: FREE };
  function boot() { greet(); startTicker(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();

  /* لو المدة خلصت، نقفل ونعيد التحميل مرة واحدة */
  refresh().then(function (changed) { if (changed) location.reload(); });
})();
