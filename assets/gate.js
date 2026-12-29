/* جيو حموده — قفل الأقسام بأكواد كوبون (GEO-) */
(function () {
  "use strict";

  /* الأقسام المجانية: 0 = المحاضرة التأسيسية، 1 = فيديو طلب الكتاب */
  var FREE = [0, 1];

  /* الكود ← رقم القسم */
  var CODES = {
    "GEO-D8RM-E4ME": 2,
    "GEO-JPM4-HMHL": 2,
    "GEO-KHHL-YLP4": 2,
    "GEO-RVU9-EPFP": 2,
    "GEO-U7XF-6U93": 2,
    "GEO-27KD-7G9Z": 3,
    "GEO-VZ45-658B": 3,
    "GEO-WWTP-PL2D": 3,
    "GEO-4PF9-VW7Y": 4,
    "GEO-QDSH-2ZHP": 4,
    "GEO-S75K-TX3D": 4,
    "GEO-2PM5-JUX6": 5,
    "GEO-6USS-HBHL": 5,
    "GEO-E2WX-B87J": 5,
    "GEO-YTDZ-BA6X": 5,
    "GEO-6HEJ-JYD9": 6,
    "GEO-8JV5-L4JL": 6,
    "GEO-JP9L-GYKP": 6,
    "GEO-LKD8-22CX": 6,
    "GEO-VUVT-D4L7": 6,
    "GEO-ZCYL-QZDS": 6,
    "GEO-HGWY-PBRQ": 7,
    "GEO-PZKG-UB73": 7,
    "GEO-4XPY-T4TV": 8,
    "GEO-RWAV-BA9M": 8
  };

  var KEY = "geo.unlock.v1";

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
  function isOpen(i) {
    if (typeof i !== "number" || i < 0) return true;
    if (FREE.indexOf(i) >= 0) return true;
    return state().open.indexOf(i) >= 0;
  }
  function codeFor(i) {
    var c = state().codes;
    for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k) && c[k] && c[k].sec === i) return k;
    return null;
  }
  function norm(c) {
    return String(c == null ? "" : c).toUpperCase().replace(/\s+/g, "").replace(/[\u2013\u2014\u2212]/g, "-");
  }
  function redeem(raw, who) {
    var c = norm(raw);
    var n = String(who == null ? "" : who).replace(/\s+/g, " ").trim();
    if (!n) return { ok: false, msg: "اكتب اسمك الأول" };
    if (!c) return { ok: false, msg: "اكتب الكود" };
    if (!Object.prototype.hasOwnProperty.call(CODES, c)) return { ok: false, msg: "كود غلط — راجع الكود اللي معاك" };
    var i = CODES[c], s = state();
    if (s.open.indexOf(i) < 0) s.open.push(i);
    s.name = n;
    s.codes[c] = { sec: i, at: new Date().toISOString(), name: n };
    save(s);
    greet();
    return { ok: true, sec: i, code: c };
  }
  function greet() {
    var el = document.getElementById("hello");
    if (!el) return;
    var n = state().name;
    if (n) { el.textContent = "أهلاً يا " + n; el.hidden = false; }
    else { el.textContent = ""; el.hidden = true; }
  }
  function progress(i) {
    var d = (window.GEO_DATA && window.GEO_DATA.sections) || [];
    var sec = d[i];
    if (!sec) return { done: 0, total: 0, pct: 0 };
    var done = 0;
    sec.items.forEach(function (it) {
      var k = "geo.seen." + i + "." + (it.type === "video" ? it.id : it.slug);
      try { if (localStorage.getItem(k) === "1") done++; } catch (e) {}
    });
    return { done: done, total: sec.items.length, pct: sec.items.length ? Math.round(done * 100 / sec.items.length) : 0 };
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m];
    });
  }
  function nameOf(i) {
    var d = (window.GEO_DATA && window.GEO_DATA.sections) || [];
    return d[i] ? d[i].name : "";
  }
  function lockHtml(i, name) {
    var p = progress(i);
    return '' +
      '<section class="gate">' +
        '<div class="gate__hero">' +
          '<span class="gate__ic" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
              '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>' +
            '</svg>' +
          '</span>' +
          '<h1 class="gate__title">' + esc(name || "قسم مقفول") + '</h1>' +
          '<p class="gate__sub">القسم ده مقفول. اكتب كود الكورس وهيتفتح على طول.</p>' +
        '</div>' +
        '<div class="gate__card">' +
          '<label class="gate__label" for="gateName">اسمك</label>' +
          '<input id="gateName" class="gate__input gate__input--name" type="text" autocomplete="name" spellcheck="false" placeholder="اكتب اسمك الأول" value="' + esc(state().name) + '">' +
          '<label class="gate__label" for="gateCode">أدخل الكود هنا</label>' +
          '<input id="gateCode" class="gate__input" type="text" inputmode="text" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="GEO-XXXX-XXXX" dir="ltr">' +
          '<button id="gateGo" class="gate__btn" type="button">افتح القسم</button>' +
          '<div id="gateMsg" class="gate__msg" role="status" aria-live="polite"></div>' +
          '<div class="gate__prog">' +
            '<span class="gate__prog-lbl">تقدّمك في القسم</span>' +
            '<span class="gate__prog-val">' + p.done + ' من ' + p.total + ' · ' + p.pct + '%</span>' +
            '<span class="gate__bar"><i style="width:' + p.pct + '%"></i></span>' +
          '</div>' +
        '</div>' +
      '</section>';
  }
  function wire(root, i) {
    var inp = root.querySelector("#gateCode");
    var nm = root.querySelector("#gateName");
    var btn = root.querySelector("#gateGo");
    var msg = root.querySelector("#gateMsg");
    if (!inp || !btn || !msg) return;
    function go() {
      var r = redeem(inp.value, nm ? nm.value : "");
      if (!r.ok) {
        msg.className = "gate__msg gate__msg--err";
        msg.textContent = r.msg;
        if (r.msg.indexOf("اسمك") >= 0 && nm) { nm.focus(); nm.select(); }
        else { inp.focus(); inp.select(); }
        return;
      }
      if (r.sec !== i) {
        msg.className = "gate__msg gate__msg--ok";
        msg.textContent = "تمام — الكود ده بيفتح قسم «" + nameOf(r.sec) + "» ورجعناك للرئيسية";
        setTimeout(function () { location.hash = "#/"; }, 900);
        return;
      }
      msg.className = "gate__msg gate__msg--ok";
      msg.textContent = "تمام — القسم اتفتح ✅";
      setTimeout(function () { location.reload(); }, 600);
    }
    btn.addEventListener("click", go);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    if (nm) nm.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.focus(); } });
    try { (nm && !nm.value ? nm : inp).focus(); } catch (e) {}
  }

  window.GEO_GATE = { isOpen: isOpen, redeem: redeem, lockHtml: lockHtml, wire: wire, progress: progress, codeFor: codeFor, state: state, greet: greet, free: FREE };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", greet); else greet();
})();
