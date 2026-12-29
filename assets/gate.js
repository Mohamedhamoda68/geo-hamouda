/* جيو حموده — قفل الأقسام بأكواد كوبون (GEO-) — نسخة السيرفر */
(function () {
  "use strict";

  /* الأقسام المجانية: 0 = المحاضرة التأسيسية، 1 = فيديو طلب الكتاب */
  var FREE = [0, 1];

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
  /* الكورسات الأربعة ← أرقام الأقسام في GEO_DATA.sections */
  var COURSE_SECTIONS = {
    bio1: [0, 1, 2],     /* أحياء: الدعامة والحركة (مع التأسيسية وطلب الكتاب) */
    bio2: [5],           /* أحياء: الهرمونات */
    bio3: [6],           /* أحياء: التكاثر */
    bio4: [3, 4, 7, 8]   /* جيولوجيا كاملة */
  };
  /* بيرجع "all" أو مصفوفة أرقام أقسام أو null */
  function scopeSecs() {
    var g = grant();
    if (!g) return null;
    var id = String(g.scope_id || "");
    if (id === "geo:all") return "all";
    var m = /^geo:course:([a-z0-9]+)$/.exec(id);
    if (m && COURSE_SECTIONS[m[1]]) return COURSE_SECTIONS[m[1]].slice();
    var s = /^geo:section:(\d+)$/.exec(id);   /* الأكواد القديمة */
    return s ? [Number(s[1])] : null;
  }
  function isArray(v) { return Object.prototype.toString.call(v) === "[object Array]"; }
  function isOpen(i) {
    if (typeof i !== "number" || i < 0) return true;
    if (FREE.indexOf(i) >= 0) return true;
    var sc = scopeSecs();
    if (sc === "all") return true;
    if (isArray(sc)) return sc.indexOf(i) >= 0;
    return state().open.indexOf(i) >= 0;   /* فتح قديم على الجهاز — بيفضل شغال */
  }
  function norm(c) {
    return String(c == null ? "" : c).toUpperCase().replace(/\s+/g, "").replace(/[\u2013\u2014\u2212]/g, "-");
  }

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
        return { ok: false, msg: ERR[(o.j && o.j.error) || ""] || "حصلت مشكلة — جرّب تاني بعد شوية" };
      }
      set(GKEY, { token: o.j.token, scope_id: o.j.scope_id, exp: o.j.exp || null });
      var s = state();
      s.name = n;
      save(s);
      greet();
      var sc = scopeSecs();
      return { ok: true, secs: isArray(sc) ? sc : null, code: c, all: sc === "all" };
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
          msg.textContent = "تمام — اتفتح التطبيق كله ✅";
          setTimeout(function () { location.reload(); }, 600);
          return;
        }
        if (!r.secs || r.secs.indexOf(i) < 0) {
          msg.className = "gate__msg gate__msg--ok";
          msg.textContent = "تمام — الكود اتقبل، بس بيفتح كورس تاني. جاري الرجوع للرئيسية";
          setTimeout(function () { location.hash = "#/"; }, 1200);
          return;
        }
        msg.className = "gate__msg gate__msg--ok";
        msg.textContent = "تمام — القسم اتفتح ✅";
        setTimeout(function () { location.reload(); }, 600);
      });
    }
    btn.addEventListener("click", go);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); go(); } });
    if (nm) nm.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); inp.focus(); } });
    try { (nm && !nm.value ? nm : inp).focus(); } catch (e) {}
  }

  window.GEO_GATE = { isOpen: isOpen, courseSections: COURSE_SECTIONS, redeem: redeem, lockHtml: lockHtml, wire: wire, progress: progress, state: state, greet: greet, refresh: refresh, free: FREE };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", greet); else greet();

  /* لو المدة خلصت، نقفل ونعيد التحميل مرة واحدة */
  refresh().then(function (changed) { if (changed) location.reload(); });
})();
