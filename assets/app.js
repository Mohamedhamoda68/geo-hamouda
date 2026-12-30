/* ---------- عارض الصفحات: ملاءمة العرض + تكبير بإصبعين + سحب ---------- */
(function () {
  var MAX = 4;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function Viewer(port) {
    var stage = port.querySelector(".ink") || port.firstElementChild;
    if (!stage) return null;

    var s = 1, tx = 0, ty = 0;

    function apply() {
      stage.style.transform = "translate3d(" + tx + "px," + ty + "px,0) scale(" + s + ")";
      port.classList.toggle("is-zoomed", s > 1.01);
    }
    function limits() {
      var pw = port.clientWidth, ph = port.clientHeight;
      var w = stage.offsetWidth, h = stage.offsetHeight;
      return { minX: Math.min(0, pw - w * s), minY: Math.min(0, ph - h * s) };
    }
    function settle() {
      var l = limits();
      tx = clamp(tx, l.minX, 0);
      ty = clamp(ty, l.minY, 0);
    }
    function scaleTo(ns, ax, ay) {
      ns = clamp(ns, 1, MAX);
      if (typeof ax === "number") {
        var k = ns / s;
        tx = ax - k * (ax - tx);
        ty = ay - k * (ay - ty);
      }
      s = ns;
      if (s <= 1.001) { s = 1; tx = 0; ty = 0; }
      settle();
      apply();
    }
    function local(x, y) {
      var r = port.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    }
    function toFit() {
      s = 1; tx = 0; ty = 0;
      apply();
    }

    var t0 = null, lastTap = 0;

    function editing() {
      var cv = port.querySelector(".ink__canvas");
      return !!cv && getComputedStyle(cv).pointerEvents !== "none";
    }

    port.addEventListener("touchstart", function (e) {
      if (editing()) return;
      if (e.touches.length === 2) {
        var a = e.touches[0], b = e.touches[1];
        t0 = {
          d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
          s: s,
          m: local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
        };
        port.classList.add("is-dragging");
      } else if (e.touches.length === 1 && s > 1.01) {
        t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: tx, ty: ty };
        port.classList.add("is-dragging");
      } else if (e.touches.length === 1) {
        var now = Date.now();
        if (now - lastTap < 320) {
          var p = local(e.touches[0].clientX, e.touches[0].clientY);
          scaleTo(s > 1.01 ? 1 : 2.2, p.x, p.y);
          lastTap = 0;
        } else {
          lastTap = now;
        }
      }
    }, { passive: true });

    port.addEventListener("touchmove", function (e) {
      if (editing() || !t0) return;
      if (e.touches.length === 2 && t0.d) {
        e.preventDefault();
        var a = e.touches[0], b = e.touches[1];
        var d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
        var m = local((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        tx += m.x - t0.m.x;
        ty += m.y - t0.m.y;
        t0.m = m;
        scaleTo(t0.s * (d / t0.d), m.x, m.y);
      } else if (e.touches.length === 1 && typeof t0.tx === "number") {
        e.preventDefault();
        tx = t0.tx + (e.touches[0].clientX - t0.x);
        ty = t0.ty + (e.touches[0].clientY - t0.y);
        settle();
        apply();
      }
    }, { passive: false });

    function end(e) {
      if (e && e.touches && e.touches.length) return;
      if (s < 1.08) toFit();
      t0 = null;
      port.classList.remove("is-dragging");
    }
    port.addEventListener("touchend", end);
    port.addEventListener("touchcancel", end);

    /* سفاري على iOS */
    port.addEventListener("gesturestart", function (e) {
      e.preventDefault();
      t0 = { d: 1, s: s, m: { x: port.clientWidth / 2, y: port.clientHeight / 2 } };
      port.classList.add("is-dragging");
    }, { passive: false });
    port.addEventListener("gesturechange", function (e) {
      e.preventDefault();
      if (!t0) return;
      scaleTo(t0.s * e.scale, t0.m.x, t0.m.y);
    }, { passive: false });
    port.addEventListener("gestureend", function (e) {
      e.preventDefault();
      end();
    }, { passive: false });

    port.addEventListener("dblclick", function (e) {
      var p = local(e.clientX, e.clientY);
      scaleTo(s > 1.01 ? 1 : 2.2, p.x, p.y);
    });

    return {
      reset: toFit,
      toggle: function () { scaleTo(s > 1.01 ? 1 : 2.2); },
      set: function (n) { scaleTo(n); },
      scale: function () { return s; }
    };
  }

  function find(sheet) {
    var p = sheet && sheet.querySelector ? sheet.querySelector(".zoomport") : null;
    return p && p.__zoom ? p.__zoom : null;
  }

  window.ZOOM = {
    mount: function (root) {
      Array.prototype.forEach.call(root.querySelectorAll(".zoomport"), function (p) {
        if (!p.__zoom) p.__zoom = Viewer(p);
      });
    },
    toggle: function (sheet) {
      var v = find(sheet);
      if (v) v.toggle();
    },
    set: function (sheet, n) {
      var v = find(sheet);
      if (v) v.set(n);
    },
    resetAll: function () {
      Array.prototype.forEach.call(document.querySelectorAll(".zoomport"), function (p) {
        if (p.__zoom) p.__zoom.reset();
      });
    }
  };
})();

  function viewBank() {
    if (!window.GEO_BANK) return bankLoading();
    var secs = window.GEO_BANK.sections;
    var totals = courseTotals();
    var totalExams = 0, totalQ = 0;

    var blocks = secs.map(function (s) {
      var appIdx = bankAppSectionByName(s.name);
      var pos = appIdx >= 0 ? totals.starts[appIdx] : 1;
      var rows = s.exams.map(function (e) {
        totalQ += e.count;
        totalExams += 1;
        var hw = bankExamKind(e) === "hw";
        return pfRow({
          kind: hw ? "hw" : "exam",
          href: "#/bank/" + e.id + "/1",
          title: e.name,
          btn: hw ? "فتح الواجب" : "أمتحن",
          icon: hw ? ICON_PEN : ICON_ASK,
          pct: bankPct(e)
        });
      }).join("");
      return '' +
        '<section class="pf-group">' +
          '<div class="pf-group__head">' +
            '<span class="pf-group__pos">(' + pos + '/' + totals.total + ')</span>' +
            '<span class="pf-group__name">' + esc(s.name) + '</span>' +
          '</div>' +
          '<div class="pf-list">' + rows + '</div>' +
        '</section>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">بنك الأسئلة</p>' +
          '<h1 class="page-title">كل سؤال في صفحة</h1>' +
          '<p class="page-sub">' + totalQ + ' سؤال في ' + totalExams + ' امتحان وواجب، بنفس ترتيب المنصة. اضغط على أي امتحان تبدأ منه.</p>' +
        '</div>' +
        '<div class="stats stats--3">' +
          '<div class="stat"><span class="stat__num">' + secs.length + '</span><span class="stat__label">أقسام</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalExams + '</span><span class="stat__label">امتحان</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalQ + '</span><span class="stat__label">سؤال</span></div>' +
        '</div>' +
        blocks +
        creditLine() +
      '</div>';
  }

(function () {
  "use strict";

  var DATA = window.GEO_DATA || { app: "جيو حموده", dedication: "", source: "", sections: [] };
  var appEl = document.getElementById("app");
  var backEl = document.getElementById("back");
  var backLabel = document.getElementById("back-label");
  var SOURCE = DATA.source || "";

  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18.5 14.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h4.5"/></svg>';
  var ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>';
  var ICON_PDF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z"/><path d="M14 3v4h4"/><path d="M9 13h6"/><path d="M9 17h4"/></svg>';
  var ICON_PEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4.5-1 9-9a2.1 2.1 0 0 0-3-3l-9 9z"/><path d="M13.5 5.5l3 3"/></svg>';
  var ICON_ASK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.3"/><path d="M12 17h.01"/></svg>';
  var ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>';

  var ICON_UP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  var ICON_CHECK = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDur(sec) {
    var s = parseInt(sec, 10);
    if (!isFinite(s) || s <= 0) return "";
    if (s < 60) return "أقل من دقيقة";
    var m = Math.round(s / 60);
    if (m === 1) return "دقيقة واحدة";
    if (m === 2) return "دقيقتين";
    if (m < 60) return m + " دقيقة";
    var h = Math.floor(m / 60);
    var r = m % 60;
    var hours = h === 1 ? "ساعة" : (h === 2 ? "ساعتين" : h + " ساعات");
    return r ? hours + " و" + r + " دقيقة" : hours;
  }

  function counts(section) {
    var v = 0, p = 0, sec = 0;
    section.items.forEach(function (it) {
      if (it.type === "video") { v++; sec += (parseInt(it.sec, 10) || 0); }
      else if (it.type === "pdf") p++;
    });
    return { videos: v, pdfs: p, sec: sec };
  }

  function fmtTotal(sec) {
    var s = parseInt(sec, 10) || 0;
    if (!s) return "";
    if (s < 3600) return fmtDur(s);
    return Math.round(s / 3600) + " ساعة";
  }

  function metaLine(section) {
    var c = counts(section);
    var parts = [];
    if (c.videos) parts.push(c.videos + (c.videos === 1 ? " فيديو" : " فيديو"));
    if (c.pdfs) parts.push(c.pdfs + (c.pdfs === 1 ? " ورقة PDF" : " أوراق PDF"));
    if (c.sec) parts.push(fmtTotal(c.sec));
    return parts.join(" · ");
  }

  function findSection(idx) { return DATA.sections[idx] || null; }

  function findItem(kind, key) {
    for (var i = 0; i < DATA.sections.length; i++) {
      var s = DATA.sections[i];
      for (var j = 0; j < s.items.length; j++) {
        var it = s.items[j];
        if (kind === "video" && it.type === "video" && it.id === key) return { section: s, index: i, item: it };
        if (kind === "pdf" && it.type === "pdf" && it.slug === key) return { section: s, index: i, item: it };
      }
    }
    return null;
  }

  function watchUrl(id) { return "https://www.youtube.com/watch?v=" + encodeURIComponent(id); }
  function embedUrl(id) {
    return "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) +
      "?rel=0&modestbranding=1&playsinline=1&color=white";
  }
  function pageScript(it, n) { return "assets/pdfs/" + it.slug + "-p-" + n + ".js"; }

  var scriptCache = {};

  function loadScript(src, cb) {
    if (scriptCache[src]) { cb(true); return; }
    var s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = function () { scriptCache[src] = true; cb(true); };
    s.onerror = function () { cb(false); };
    document.head.appendChild(s);
  }

  function pageData(slug, n) {
    var g = window.GEO_PAGES || {};
    return g[slug + "|" + n] || g[slug + "|-" + n] || null;
  }

  function hydratePdf(it) {
    var holders = appEl.querySelectorAll("[data-pdfpage]");
    Array.prototype.forEach.call(holders, function (h) {
      var n = h.getAttribute("data-pdfpage");
      var img = h.querySelector("img");
      var data = pageData(it.slug, n);
      function show() {
        data = pageData(it.slug, n);
        if (data && img) { img.src = data; img.hidden = false; h.classList.add("is-ready"); }
        else { h.classList.add("is-failed"); var l = h.querySelector(".sheet__loading"); if (l) l.textContent = "الصفحة مش بتحمّل — جرّب تحديث الصفحة"; }
      }
      if (data) { show(); return; }
      loadScript(pageScript(it, n), show);
    });
  }

  function sourceChip() {
    return SOURCE ? '<span class="chip">' + esc(SOURCE) + '</span>' : "";
  }

  function creditLine() {
    return SOURCE ? '<p class="credit">' + esc(SOURCE) + '</p>' : "";
  }

  function itemHref(it) {
    if (it.type === "video") return "#/v/" + encodeURIComponent(it.id);
    if (it.url) return it.url;                       /* ملف مرفوع مع التطبيق — يفتح في تاب جديد */
    return "#/p/" + encodeURIComponent(it.slug);
  }
  function isExternal(href) { return /^(pdf\/|https?:\/\/)/.test(String(href || "")); }

  function itemTitle(it) { return it.type === "video" ? it.title : it.name; }

  function kindLabel(it) {
    if (it.type === "video") return "";
    return it.kind === "essay" ? "ورقة أسئلة مقالية" : "ملاحظات المحاضرة";
  }

  /* ---------- views ---------- */

  var COURSES = [
    { id: "bio1", name: "أحياء — الدعامة والحركة", theme: "bio1", sections: [0, 1, 2], free: 2, note: "أول درسين مجانًا" },
    { id: "bio2", name: "أحياء — الهرمونات", theme: "bio2", sections: [5, 9] },
    { id: "bio3", name: "أحياء — التكاثر", theme: "bio3", sections: [6, 10] },
    { id: "bio4", name: "جيولوجيا كاملة", theme: "geo", sections: [3, 4, 7, 8] }
  ];

  window.GEO_GATE_COURSES = COURSES.map(function (c) { return c.name; });

  function courseOfSection(si) {
    for (var i = 0; i < COURSES.length; i++) if (COURSES[i].sections.indexOf(si) >= 0) return i;
    return -1;
  }
  function courseOpen(ci) {
    var c = COURSES[ci];
    if (!c) return true;
    if (!window.GEO_GATE) return true;
    return c.sections.every(function (si) { return window.GEO_GATE.isOpen(si); });
  }
  function courseItems(ci) {
    var out = [];
    (COURSES[ci] ? COURSES[ci].sections : []).forEach(function (si) {
      var sec = DATA.sections[si];
      if (!sec) return;
      sec.items.forEach(function (it) { out.push({ si: si, it: it }); });
    });
    return out;
  }
  function courseStats(ci) {
    var c = COURSES[ci] || { sections: [] };
    var st = { videos: 0, pdfs: 0, hours: 0, exams: 0, lessons: 0 };
    c.sections.forEach(function (si) {
      var sec = DATA.sections[si];
      if (!sec) return;
      var k = counts(sec);
      st.videos += k.videos;
      st.pdfs += k.pdfs;
      st.hours += Math.round((k.sec || 0) / 3600);
      st.lessons += sec.items.length;
      var b = bankSectionByName(sec.name);
      if (b) st.exams += b.exams.length;
    });
    return st;
  }

  function planInfo() {
    return (window.GEO_GATE && window.GEO_GATE.plan) ? window.GEO_GATE.plan() : { state: "none", exp: null };
  }

  function badgeHtml(open) {
    if (!open) return "🔒 مقفول";
    var pl = planInfo();
    if (pl.state === "timed") return '<span data-exp="' + pl.exp + '">متبقي…</span>';
    if (pl.state === "life") return "مدى الحياة";
    return "مفتوح";
  }

  function viewCourses() {
    var hero = '' +
      '<section class="home-hero">' +
        '<div class="home-cover">' +
          (window.GEO_COVER
            ? '<img src="' + window.GEO_COVER + '" alt="' + esc(DATA.app) + '" decoding="async">'
            : '<span class="home-cover__ph"><span class="home-cover__ph-name">' + esc(DATA.app) + '</span></span>') +
        '</div>' +
      '</section>';

    var subs = '' +
      '<div class="subs">' +
        '<a class="sub sub--course" href="#/subscribe/course">' +
          '<span class="sub__ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5 12 4l9 4.5-9 4.5z"/><path d="M7 11v4.5c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V11"/></svg></span>' +
          '<span class="sub__t">اشتراك بكورس</span>' +
          '<span class="sub__d">اختار كورس واحد واكتب كوده — يفتح لك هو بس</span>' +
        '</a>' +
        '<a class="sub sub--year" href="#/lock/all">' +
          '<span class="sub__ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l4 3 5-6 5 6 4-3-2 12H5z"/></svg></span>' +
          '<span class="sub__t">اشتراك السنة — كل الكورسات</span>' +
          '<span class="sub__d">كود واحد يفتح الأربعة كورسات كلها</span>' +
        '</a>' +
      '</div>';

    var cards = COURSES.map(function (c, k) {
      var st = courseStats(k);
      var open = courseOpen(k);
      var done = 0, total = 0;
      courseItems(k).forEach(function (x) { total++; if (isSeen(x.si, x.it)) done++; });
      var pct = total ? Math.round(done * 100 / total) : 0;
      var bcls = open ? "cc__badge--open" : "cc__badge--locked";

      return '' +
        '<a class="cc cc--' + esc(c.theme) + '" href="#/c/' + k + '">' +
          '<span class="cc__cover">' +
            '<span class="cc__glow" aria-hidden="true"></span>' +
            '<span class="cc__badge ' + bcls + '">' + badgeHtml(open) + '</span>' +
            '<span class="cc__title">' + esc(c.name) + '</span>' +
            '<span class="cc__sub">' + esc(c.note || (st.videos + " فيديو · " + st.hours + " ساعة")) + '</span>' +
          '</span>' +
          '<span class="cc__body">' +
            '<span class="cc__row">' +
              '<span class="cc__chip">' + st.videos + ' فيديو</span>' +
              (st.pdfs ? '<span class="cc__chip">' + st.pdfs + ' ملف</span>' : '') +
              (st.exams ? '<span class="cc__chip">' + st.exams + ' امتحان</span>' : '') +
              '<span class="cc__chip cc__chip--hrs">' + st.hours + ' ساعة</span>' +
            '</span>' +
            '<span class="cc__bar"><i style="width:' + pct + '%"></i></span>' +
            '<span class="cc__pct">' + (pct ? pct + "% خلصت" : "لسه مبدأتش") + '</span>' +
          '</span>' +
        '</a>';
    }).join("");

    return '' +
      '<div class="stack">' +
        hero +
        subs +
        '<div class="courses__head">' +
          '<h1 class="courses__title">كورساتي</h1>' +
          '<span class="courses__count">' + COURSES.length + ' كورسات</span>' +
        '</div>' +
        '<div class="courses courses--big">' + cards + '</div>' +
        creditLine() +
      '</div>';
  }

  function viewSubscribe() {
    var cards = COURSES.map(function (c, k) {
      var open = courseOpen(k);
      var st = courseStats(k);
      return '' +
        '<a class="pick pick--' + esc(c.theme) + '" href="' + (open ? ("#/c/" + k) : ("#/lock/" + k)) + '">' +
          '<span class="pick__cover">' +
            '<span class="pick__badge">' + (open ? "مفتوح" : "🔒 مقفول") + '</span>' +
            '<b class="pick__name">' + esc(c.name) + '</b>' +
          '</span>' +
          '<span class="pick__body">' +
            '<span class="pick__meta">' + st.lessons + ' درس · ' + st.hours + ' ساعة</span>' +
          '</span>' +
        '</a>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="courses__head">' +
          '<h1 class="courses__title">اختار الكورس</h1>' +
          '<a class="courses__back" href="#/">رجوع</a>' +
        '</div>' +
        '<p class="courses__note">الكود بيفتح الكورس اللي تختاره بس.</p>' +
        '<div class="picks">' + cards + '</div>' +
        creditLine() +
      '</div>';
  }
  function bankSectionByName(name) {
    var secs = (window.GEO_BANK && window.GEO_BANK.sections) || [];
    var n = String(name || "").trim();
    for (var i = 0; i < secs.length; i++) {
      if (String(secs[i].name).trim() === n) return secs[i];
    }
    return null;
  }

  function bankSectionsFor(sec) {
    var out = [];
    var names = (sec && sec.bank) || [];
    names.forEach(function (n) { var b = bankSectionByName(n); if (b) out.push(b); });
    if (!out.length) { var b0 = bankSectionByName(sec && sec.name); if (b0) out.push(b0); }
    return out;
  }

  function bankAppSectionByName(name) {
    var q = String(name || "").trim();
    for (var k = 0; k < DATA.sections.length; k++) {
      var bn = DATA.sections[k].bank || [];
      for (var j = 0; j < bn.length; j++) if (String(bn[j]).trim() === q) return k;
    }
    for (var i = 0; i < DATA.sections.length; i++) {
      if (String(DATA.sections[i].name).trim() === q) return i;
    }
    return -1;
  }

  function seenKey(i, it) {
    return "geo.seen." + i + "." + (it.type === "video" ? it.id : it.slug);
  }
  function isSeen(i, it) {
    try { return localStorage.getItem(seenKey(i, it)) === "1"; } catch (e) { return false; }
  }
  function markSeen(i, it) {
    if (!it) return;
    try { localStorage.setItem(seenKey(i, it), "1"); } catch (e) {}
  }
  function itemPct(i, it) { return isSeen(i, it) ? 100 : 0; }

  function courseTotals() {
    var total = 0, starts = [];
    for (var i = 0; i < DATA.sections.length; i++) {
      starts.push(total + 1);
      var n = DATA.sections[i].items.length;
      var b = bankSectionByName(DATA.sections[i].name);
      if (b) n += b.exams.length;
      total += n;
    }
    return { total: total, starts: starts };
  }

  function bankPct(e) {
    var st = {};
    try { st = JSON.parse(localStorage.getItem("geo.bank." + e.id) || "null") || {}; } catch (err) {}
    if (st.done) return 100;
    var total = e.count || 0, answered = 0;
    if (st.a) { for (var k in st.a) { if (st.a[k] != null) answered++; } }
    return total ? Math.round(answered / total * 100) : 0;
  }

  function pfRow(o) {
    var pct = o.pct || 0;
    return '' +
      '<div class="pf-item pf-item--' + o.kind + '">' +
        '<a class="pf-row" href="' + o.href + '"' + (isExternal(o.href) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' +
          '<span class="pf-row__icon">' + o.icon + '</span>' +
          '<span class="pf-row__title">' + esc(o.title) +
            (o.chip ? '<span class="pf-chip">' + esc(o.chip) + '</span>' : '') +
          '</span>' +
          '<span class="pf-row__btn">' + o.btn + '</span>' +
        '</a>' +
        '<span class="pf-bar"><span class="pf-bar__fill" style="width:' + pct + '%"></span></span>' +
      '</div>';
  }

  function bankExamKind(e) {
    return /^\s*واجب/.test(e.name || "") ? "hw" : "exam";
  }

  function bankExamRow(e, i) {
    var st = {};
    try { st = JSON.parse(localStorage.getItem("geo.bank." + e.id) || "null") || {}; } catch (err) {}
    var kind = bankExamKind(e);
    var badge = st.done ? '<span class="bank-exam__done">تمت المحاولة</span>' : '';
    return '' +
      '<a class="bank-exam bank-exam--' + kind + '" href="#/bank/' + e.id + '/1">' +
        '<span class="bank-exam__icon">' + (kind === "hw" ? ICON_PEN : ICON_ASK) + '</span>' +
        '<span class="bank-exam__body">' +
          '<span class="bank-exam__title">' + esc(e.name) + '</span>' +
          '<span class="bank-exam__meta"><span class="bank-exam__kind">' + (kind === "hw" ? "واجب" : "امتحان") + '</span>' + e.count + ' سؤال' + badge + '</span>' +
        '</span>' +
        '<span class="bank-exam__go">' + (kind === "hw" ? "فتح الواجب" : "أمتحن") + '</span>' +
      '</a>';
  }

  function viewCourse(ci) {
    var c = COURSES[ci];
    if (!c) return viewNotFound();

    var open = courseOpen(ci);
    var st = courseStats(ci);
    var entries = [];

    var lastSec = -1;
    courseItems(ci).forEach(function (x, k) {
      var it = x.it, isVideo = it.type === "video";
      var sec = DATA.sections[x.si] || {};
      var itemOpen = window.GEO_GATE ? window.GEO_GATE.isOpen(x.si) : true;
      /* أقسام المدرّس المستقل (السنتر) بتتجمّع في آخر الكورس بعد كل دروس وامتحانات المنصة */
      var obase = sec.teacher ? 200000 : 0;
      if (x.si !== lastSec && sec.teacher) {
        entries.push({ o: obase + k + 0.5, html:
          '<div class="pf-divider">' +
            '<span class="pf-divider__badge">' + esc(sec.teacher) + '</span>' +
            '<span class="pf-divider__txt">' + esc(sec.center || "") + (sec.center ? " · " : "") + 'محاضرات مستقلة' + '</span>' +
          '</div>' });
      }
      lastSec = x.si;
      entries.push({
        o: obase + k + 1,
        html: pfRow({
          kind: isVideo ? "video" : "pdf",
          href: itemOpen ? itemHref(it) : ("#/lock/" + ci),
          title: (itemOpen ? "" : "🔒 ") + (isVideo ? it.title : it.name),
          btn: itemOpen ? (isVideo ? "مشاهدة" : "فتح") : "مقفول",
          icon: isVideo ? ICON_PLAY : ICON_PDF,
          pct: itemPct(x.si, it),
          chip: (sec.teacher && itemOpen) ? sec.teacher : ""
        })
      });
    });

    var examTotal = 0, bi = 0;
    c.sections.forEach(function (si) {
      var sec = DATA.sections[si];
      var b = sec ? bankSectionByName(sec.name) : null;
      if (!b) return;
      examTotal += b.exams.length;
      b.exams.forEach(function (e, n) {
        var hw = bankExamKind(e) === "hw";
        entries.push({
          o: 100000 + (bi++) * 1000 + (typeof e.o === "number" ? e.o : n),
          html: pfRow({
            kind: hw ? "hw" : "exam",
            href: open ? ("#/bank/" + e.id + "/1") : ("#/lock/" + ci),
            title: (open ? "" : "🔒 ") + e.name,
            btn: open ? (hw ? "فتح الواجب" : "أمتحن") : "مقفول",
            icon: hw ? ICON_PEN : ICON_ASK,
            pct: bankPct(e)
          })
        });
      });
    });

    entries.sort(function (a, b) { return a.o - b.o; });
    var rows = entries.map(function (en) { return en.html; }).join("");

    var bits = [st.lessons + " درس"];
    if (st.hours) bits.push(st.hours + " ساعة");
    if (examTotal) bits.push(examTotal + " امتحان");

    return '' +
      '<div class="stack">' +
        '<section class="course-hero course-hero--' + esc(c.theme) + '">' +
          '<b class="course-hero__label">' + esc(c.name) + '</b>' +
          '<span class="course-hero__name">' + esc(bits.join(" · ")) + '</span>' +
          (c.note ? '<span class="course-hero__meta">' + esc(c.note) + '</span>' : '') +
          (planInfo().state === "timed" ? '<span class="course-hero__timer" data-exp="' + planInfo().exp + '">…</span>' : '') +
          (planInfo().state === "life" ? '<span class="course-hero__timer">مدى الحياة</span>' : '') +
        '</section>' +
        '<p class="pf-listhead">الدروس</p>' +
        '<div class="pf-list">' + rows + '</div>' +
        creditLine() +
      '</div>';
  }

  function viewSection(idx) {
    var ci = courseOfSection(idx);
    return viewCourse(ci < 0 ? 0 : ci);
  }

  function viewVideo(id) {
    var hit = findItem("video", id);
    if (!hit) return viewNotFound();
    markSeen(hit.index, hit.item);

    var v = hit.item;
    var back = "#/s/" + hit.index;
    var rest = hit.section.items.filter(function (x) { return !(x.type === "video" && x.id === v.id); });
    var restRows = rest.map(function (x) {
      return '' +
        '<a class="mini-row" href="' + itemHref(x) + '">' +
          '<span class="mini-row__icon">' + (x.type === "video" ? ICON_PLAY : ICON_PDF) + '</span>' +
          '<span class="mini-row__title">' + esc(itemTitle(x)) + '</span>' +
          '<span class="mini-row__dur">' + esc(x.type === "video" ? fmtDur(x.sec) : "PDF") + '</span>' +
        '</a>';
    }).join("");

    var isFile = location.protocol === "file:";
    var playerBox = isFile
      ? '<div class="player">' +
          '<div class="player__fallback">' +
            '<p>يوتيوب مش بيسمح بالتشغيل جوه صفحة مفتوحة من ملف على الجهاز. اتفرج على الفيديو من هنا.</p>' +
            '<a class="btn btn--onDark" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener noreferrer">' + ICON_LINK + '<span>المشاهدة على يوتيوب</span></a>' +
          '</div>' +
        '</div>'
      : '<div class="player">' +
          '<iframe src="' + embedUrl(v.id) + '" title="' + esc(v.title) + '" loading="eager" ' +
            'allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
            'referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>' +
        '</div>';

    return '' +
      '<div class="stack">' +
        playerBox +
        '<div class="player-meta">' +
          '<h1 class="player-meta__title">' + esc(v.title) + '</h1>' +
          '<div class="video-card__meta">' + ICON_CLOCK + '<span>' + esc(fmtDur(v.sec)) + '</span>' +
            '<span>·</span><span>' + esc(hit.section.name) + '</span>' + sourceChip() + '</div>' +
          '<div class="player-meta__actions">' +
            '<a class="btn btn--primary" href="' + back + '">' + ICON_CHEVRON + '<span>رجوع للقائمة</span></a>' +
            '<a class="btn btn--ghost" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener noreferrer">' + ICON_LINK + '<span>العرض في يوتيوب</span></a>' +
          '</div>' +
        '</div>' +
        (rest.length ? '<section class="mini"><div class="mini__head"><h2>باقي القسم</h2><span>' + rest.length + ' عنصر</span></div><div class="mini-list">' + restRows + '</div></section>' : '') +
      '</div>';
  }

  function viewPdf(slug) {
    var seenHit = findItem("pdf", slug);
    if (seenHit) markSeen(seenHit.index, seenHit.item);
    var hit = findItem("pdf", slug);
    if (!hit) return viewNotFound();

    var it = hit.item;
    var isEssay = it.kind === "essay";
    
    var pages = [];
    for (var n = 1; n <= it.pages; n++) {
      pages.push('' +
        '<figure class="sheet" data-pdfpage="' + n + '">' +
          '<div class="sheet__loading">بيتم تحميل الصفحة…</div>' +
          '<div class="zoomport">' +
            '<div class="ink">' +
              '<img alt="صفحة ' + n + ' من ' + esc(it.name) + '" hidden>' +
              '<canvas class="ink__canvas"></canvas>' +
            '</div>' +
          '</div>' +
          '<figcaption><span>صفحة ' + n + ' من ' + it.pages + '</span></figcaption>' +
        '</figure>');
    }

    var rest = hit.section.items.filter(function (x) { return !(x.type === "pdf" && x.slug === it.slug); });
    var restRows = rest.map(function (x) {
      return '' +
        '<a class="mini-row" href="' + itemHref(x) + '">' +
          '<span class="mini-row__icon">' + (x.type === "video" ? ICON_PLAY : ICON_PDF) + '</span>' +
          '<span class="mini-row__title">' + esc(itemTitle(x)) + '</span>' +
          '<span class="mini-row__dur">' + esc(x.type === "video" ? fmtDur(x.sec) : "PDF") + '</span>' +
        '</a>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">' + esc(kindLabel(it)) + '</p>' +
          '<h1 class="page-title">' + esc(it.name) + '</h1>' +
          '<p class="page-sub">' + esc(it.file) + '</p>' +
          '<div class="video-card__meta">' + ICON_PDF + '<span>' + it.pages + ' صفحة</span>' +
            '<span>·</span><span>' + esc(hit.section.name) + '</span>' + sourceChip() + '</div>' +
        '</div>' +
        '<div class="credit-card">' +
          (SOURCE ? '<p><strong>' + esc(SOURCE) + '</strong></p>' : '') +
          (isEssay
            ? '<p>دي ورقة أسئلة مقالية. اكتب أو ارسم على الصفحة نفسها بالقلم أو بإيدك، والشغل بيتحفظ لوحده.</p>' +
              '<p class="credit-card__note">بدون مفتاح إجابة — الملف نسخة طلبة.</p>'
            : '<p>ملاحظات المحاضرة زي ما هي على المنصة.</p>') +
        '</div>' +
        '<div class="sheets">' + pages.join("") + '</div>' +
        (rest.length ? '<section class="mini"><div class="mini__head"><h2>باقي القسم</h2><span>' + rest.length + ' عنصر</span></div><div class="mini-list">' + restRows + '</div></section>' : '') +
      '</div>';
  }

  function viewNotFound() {
    return '' +
      '<div class="stack">' +
        '<div class="empty">' +
          '<p>الصفحة دي مش موجودة.</p>' +
          '<p><a class="btn btn--primary" href="#/">الرجوع للرئيسية</a></p>' +
        '</div>' +
      '</div>';
  }

  /* ---------- answers ---------- */

  function store() {
    try { return window.localStorage; } catch (e) { return null; }
  }

  function restoreAnswers() {
    var st = store();
    if (!st) return;
    var boxes = appEl.querySelectorAll("textarea[data-key]");
    for (var i = 0; i < boxes.length; i++) {
      var v = st.getItem(boxes[i].getAttribute("data-key"));
      if (v != null) boxes[i].value = v;
    }
  }

  appEl.addEventListener("input", function (e) {
    var t = e.target;
    if (!t || t.tagName !== "TEXTAREA" || !t.getAttribute("data-key")) return;
    var st = store();
    if (st) st.setItem(t.getAttribute("data-key"), t.value);
  });

  appEl.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.getAttribute || !t.getAttribute("data-clear")) return;
    var key = t.getAttribute("data-clear");
    var st = store();
    if (st) st.removeItem(key);
    var box = appEl.querySelector('textarea[data-key="' + key.replace(/"/g, '\\"') + '"]');
    if (box) { box.value = ""; box.focus(); }
  });

  /* ---------- router ---------- */

  function setBack(href, label) {
    if (!backEl) return;
    if (href) {
      backEl.hidden = false;
      backEl.setAttribute("href", href);
      if (backLabel) backLabel.textContent = label;
    } else {
      backEl.hidden = true;
    }
  }


  /* ---------- بنك الأسئلة ---------- */

  function bankLoading(label) {
    return '<div class="stack"><div class="bank-loading"><span class="bank-spin" aria-hidden="true"></span><span>بيتم تحميل ' + esc(label || 'بنك الأسئلة') + '…</span></div></div>';
  }

  function bankLoad(src, cb) {
    var el = document.createElement("script");
    el.src = src;
    el.onload = function () { cb(null); };
    el.onerror = function () { cb(new Error("load")); };
    document.head.appendChild(el);
  }

  function bankFindExam(id) {
    var secs = (window.GEO_BANK && window.GEO_BANK.sections) || [];
    for (var i = 0; i < secs.length; i++) {
      for (var j = 0; j < secs[i].exams.length; j++) {
        if (String(secs[i].exams[j].id) === String(id)) return { sec: secs[i], exam: secs[i].exams[j], pos: j };
      }
    }
    return null;
  }

  function viewBank() {
    if (!window.GEO_BANK) return bankLoading();
    var secs = window.GEO_BANK.sections;
    var totalExams = 0, totalQ = 0;
    var blocks = secs.map(function (s) {
      totalExams += s.exams.length;
      var rows = s.exams.map(function (e, i) {
        totalQ += e.count;
        return bankExamRow(e, i);
      }).join("");
      return '' +
        '<section class="bank-sec">' +
          '<div class="section-label"><h2>' + esc(s.name) + '</h2><span>' + s.exams.length + ' امتحان</span></div>' +
          '<div class="bank-list">' + rows + '</div>' +
        '</section>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">بنك الأسئلة</p>' +
          '<h1 class="page-title">كل سؤال في صفحة</h1>' +
          '<p class="page-sub">' + totalQ + ' سؤال في ' + totalExams + ' امتحان وواجب، بنفس ترتيب المنصة. اضغط على أي امتحان تبدأ منه.</p>' +
        '</div>' +
        '<div class="stats stats--3">' +
          '<div class="stat"><span class="stat__num">' + secs.length + '</span><span class="stat__label">أقسام</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalExams + '</span><span class="stat__label">امتحان</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalQ + '</span><span class="stat__label">سؤال</span></div>' +
        '</div>' +
        blocks +
        creditLine() +
      '</div>';
  }

  var OPT_LETTERS = ["أ", "ب", "ج", "د"];

  function bankKey(id) { return "geo.bank." + id; }

  function bankState(id) {
    try {
      var v = JSON.parse(localStorage.getItem(bankKey(id)) || "null");
      return v && typeof v === "object" ? v : {};
    } catch (e) { return {}; }
  }

  function bankSave(id, st) {
    try { localStorage.setItem(bankKey(id), JSON.stringify(st)); } catch (e) {}
  }

  function bankExamData(id) {
    if (!window.GEO_BANK) return null;
    var hit = bankFindExam(id);
    if (!hit) return null;
    var secData = window.GEO_BANK_SEC && window.GEO_BANK_SEC[hit.sec.index];
    if (!secData) return null;
    for (var i = 0; i < secData.length; i++) {
      if (String(secData[i].id) === String(id)) return { hit: hit, ex: secData[i] };
    }
    return null;
  }

  function bankAnswered(st, total) {
    var c = 0;
    for (var i = 0; i < total; i++) { if (st.a && st.a[i] != null) c++; }
    return c;
  }

  function bankTally(ex, st) {
    var right = 0, wrong = 0, skipped = 0;
    for (var i = 0; i < ex.qs.length; i++) {
      var a = st.a ? st.a[i] : null;
      if (a == null) { skipped++; continue; }
      if (String(ex.qs[i].opts[a]) === String(ex.qs[i].correct)) right++; else wrong++;
    }
    return { right: right, wrong: wrong, skipped: skipped, total: ex.qs.length };
  }

  function bankFig(q, n) {
    if (!q.img) return "";
    return '<figure class="bank-fig"><img src="' + esc(q.img) + '" alt="رسمة السؤال ' + n + '" loading="lazy" decoding="async"></figure>';
  }

  function bankOpts(q, picked, reveal) {
    var rows = q.opts.map(function (o, k) {
      var cls = "bank-opt";
      var mark = "";
      if (reveal) {
        var isRight = String(o) === String(q.correct);
        var isPicked = picked === k;
        if (isRight) { cls += " is-correct"; mark = '<span class="bank-opt__mark">الإجابة الصحيحة</span>'; }
        else if (isPicked) { cls += " is-wrong"; mark = '<span class="bank-opt__mark">اختيارك</span>'; }
      } else if (picked === k) {
        cls += " is-picked";
      }
      return '' +
        '<tr class="' + cls + '" data-opt="' + k + '">' +
          '<td class="bank-opt__letter">' + (OPT_LETTERS[k] || (k + 1)) + '</td>' +
          '<td class="bank-opt__text">' + esc(o) + mark + '</td>' +
        '</tr>';
    }).join("");
    return '<table class="bank-opts"><tbody>' + rows + '</tbody></table>';
  }

  function bankNav(id, n, total) {
    var prev = n > 1 ? '<a class="bank-nav__btn" href="#/bank/' + id + '/' + (n - 1) + '">السؤال السابق</a>' : '<span class="bank-nav__btn is-off">السؤال السابق</span>';
    var next = n < total ? '<a class="bank-nav__btn" href="#/bank/' + id + '/' + (n + 1) + '">السؤال التالي</a>' : '<span class="bank-nav__btn is-off">السؤال التالي</span>';
    return '<nav class="bank-nav">' + prev + '<span class="bank-nav__pos">' + n + ' / ' + total + '</span>' + next + '</nav>';
  }

  function viewQuiz(id, nStr) {
    if (!window.GEO_BANK) return bankLoading();
    var d = bankExamData(id);
    if (!d) return viewNotFound();
    var ex = d.ex, total = ex.qs.length;
    var st = bankState(id);
    if (st.done) { location.hash = "#/bank/" + id + "/result"; return bankLoading("النتيجة"); }

    var n = parseInt(nStr || "1", 10);
    if (!n || n < 1) n = 1;
    if (n > total) n = total;
    var q = ex.qs[n - 1];
    var picked = st.a && st.a[n - 1] != null ? st.a[n - 1] : null;
    var answered = bankAnswered(st, total);
    var pct = Math.round(answered / total * 100);

    var submitLabel = answered === total
      ? 'تسليم الاختبار · ' + answered + ' / ' + total
      : 'لسه فاضل ' + (total - answered) + ' سؤال';
    var submitCls = answered === total ? 'bank-submit' : 'bank-submit is-off';

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">' + esc(d.hit.sec.name) + '</p>' +
          '<h1 class="page-title">' + esc(ex.name) + '</h1>' +
          '<p class="page-sub">' + total + ' سؤال' + sourceChip() + '</p>' +
        '</div>' +
        '<div class="bank-progress" aria-label="التقدم">' +
          '<div class="bank-progress__bar"><span style="width:' + pct + '%"></span></div>' +
          '<span class="bank-progress__text">' + answered + ' / ' + total + ' اتجاوب</span>' +
        '</div>' +
        '<article class="bank-q">' +
          '<div class="bank-q__head"><span class="bank-q__num">' + n + '</span><span class="bank-q__of">من ' + total + '</span></div>' +
          '<p class="bank-q__text">' + esc(q.text) + '</p>' +
          bankFig(q, n) +
          bankOpts(q, picked, false) +
        '</article>' +
        bankNav(id, n, total) +
        '<button type="button" class="' + submitCls + '" data-submit="1">' + submitLabel + '</button>' +
        creditLine() +
      '</div>';
  }

  function viewQuestionReview(id, nStr) {
    var d = bankExamData(id);
    if (!d) return viewNotFound();
    var ex = d.ex, total = ex.qs.length;
    var st = bankState(id);
    var n = parseInt(nStr || "1", 10);
    if (!n || n < 1) n = 1;
    if (n > total) n = total;
    var q = ex.qs[n - 1];
    var picked = st.a && st.a[n - 1] != null ? st.a[n - 1] : null;
    var ok = picked != null && String(q.opts[picked]) === String(q.correct);

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">' + esc(d.hit.sec.name) + '</p>' +
          '<h1 class="page-title">' + esc(ex.name) + '</h1>' +
          '<p class="page-sub">مراجعة سؤال ' + n + ' من ' + total + sourceChip() + '</p>' +
        '</div>' +
        '<article class="bank-q">' +
          '<div class="bank-q__head"><span class="bank-q__num">' + n + '</span>' +
            '<span class="bank-q__of ' + (picked == null ? 'bank-q__of--none' : (ok ? 'bank-q__of--ok' : 'bank-q__of--bad')) + '">' + (picked == null ? 'بدون إجابة' : (ok ? 'إجابة صحيحة' : 'إجابة غلط')) + '</span></div>' +
          '<p class="bank-q__text">' + esc(q.text) + '</p>' +
          bankFig(q, n) +
          bankOpts(q, picked, true) +
          (q.note ? '<div class="bank-answer"><p class="bank-answer__label">شرح المنصة</p><p class="bank-answer__note">' + esc(q.note) + '</p></div>' : '') +
        '</article>' +
        bankNav(id, n, total) +
        '<a class="bank-btn" href="#/bank/' + id + '/review">كل المراجعة</a>' +
        creditLine() +
      '</div>';
  }

  function viewResult(id) {
    if (!window.GEO_BANK) return bankLoading();
    var d = bankExamData(id);
    if (!d) return viewNotFound();
    var ex = d.ex, st = bankState(id);
    if (!st.done) { location.hash = "#/bank/" + id + "/1"; return bankLoading("الاختبار"); }
    var t = bankTally(ex, st);
    var pct = Math.round(t.right / t.total * 100);

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">النتيجة</p>' +
          '<h1 class="page-title">' + esc(ex.name) + '</h1>' +
          '<p class="page-sub">' + esc(d.hit.sec.name) + '</p>' +
          (SOURCE ? '<p class="page-sub page-sub--chip">' + sourceChip() + '</p>' : '') +
        '</div>' +
        '<div class="bank-result">' +
          '<div class="bank-score"><span class="bank-score__num">' + t.right + '</span><span class="bank-score__of">/ ' + t.total + '</span></div>' +
          '<p class="bank-score__pct">' + pct + '%</p>' +
        '</div>' +
        '<div class="stats stats--3">' +
          '<div class="stat"><span class="stat__num">' + t.right + '</span><span class="stat__label">صح</span></div>' +
          '<div class="stat"><span class="stat__num">' + t.wrong + '</span><span class="stat__label">غلط</span></div>' +
          '<div class="stat"><span class="stat__num">' + t.skipped + '</span><span class="stat__label">بدون إجابة</span></div>' +
        '</div>' +
        '<a class="bank-btn bank-btn--primary" href="#/bank/' + id + '/review">مراجعة الإجابات</a>' +
        '<button type="button" class="bank-btn" data-retry="1">إعادة الاختبار</button>' +
        creditLine() +
      '</div>';
  }

  function viewReview(id) {
    if (!window.GEO_BANK) return bankLoading();
    var d = bankExamData(id);
    if (!d) return viewNotFound();
    var ex = d.ex, st = bankState(id);
    if (!st.done) { location.hash = "#/bank/" + id + "/1"; return bankLoading("الاختبار"); }
    var t = bankTally(ex, st);

    var cards = ex.qs.map(function (q, i) {
      var picked = st.a && st.a[i] != null ? st.a[i] : null;
      var ok = picked != null && String(q.opts[picked]) === String(q.correct);
      return '' +
        '<article class="bank-q bank-q--review">' +
          '<div class="bank-q__head"><span class="bank-q__num">' + (i + 1) + '</span>' +
            '<span class="bank-q__of ' + (picked == null ? 'bank-q__of--none' : (ok ? 'bank-q__of--ok' : 'bank-q__of--bad')) + '">' + (picked == null ? 'بدون إجابة' : (ok ? 'صح' : 'غلط')) + '</span></div>' +
          '<p class="bank-q__text">' + esc(q.text) + '</p>' +
          bankFig(q, i + 1) +
          bankOpts(q, picked, true) +
          (q.note ? '<div class="bank-answer"><p class="bank-answer__label">شرح المنصة</p><p class="bank-answer__note">' + esc(q.note) + '</p></div>' : '') +
        '</article>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">مراجعة</p>' +
          '<h1 class="page-title">' + esc(ex.name) + '</h1>' +
          '<p class="page-sub">' + t.right + ' صح · ' + t.wrong + ' غلط · ' + t.skipped + ' بدون إجابة</p>' +
          (SOURCE ? '<p class="page-sub page-sub--chip">' + sourceChip() + '</p>' : '') +
        '</div>' +
        '<a class="bank-btn" href="#/bank/' + id + '/result">النتيجة</a>' +
        cards +
        creditLine() +
      '</div>';
  }

  function viewExam(id, sub) {
    if (!window.GEO_BANK) return bankLoading();
    if (sub === "result") return viewResult(id);
    if (sub === "review") return viewReview(id);
    var st = bankState(id);
    if (st.done) return viewQuestionReview(id, sub);
    return viewQuiz(id, sub);
  }

  function wireBank() {
    var id = (location.hash || "").replace(/^#\/?/, "").split("/")[1];

    var retry = appEl.querySelector("[data-retry]");
    if (retry) {
      retry.addEventListener("click", function () {
        try { localStorage.removeItem(bankKey(id)); } catch (e) {}
        location.hash = "#/bank/" + id + "/1";
        route();
      });
      return;
    }

    var submit = appEl.querySelector("[data-submit]");
    if (submit) {
      submit.addEventListener("click", function () {
        var d = bankExamData(id);
        if (!d) return;
        var st = bankState(id);
        if (bankAnswered(st, d.ex.qs.length) < d.ex.qs.length) return;
        st.done = new Date().toISOString();
        bankSave(id, st);
        location.hash = "#/bank/" + id + "/result";
      });
    }

    var rows = appEl.querySelectorAll(".bank-opt[data-opt]");
    Array.prototype.forEach.call(rows, function (row) {
      row.addEventListener("click", function () {
        var d = bankExamData(id);
        if (!d) return;
        var st = bankState(id);
        if (st.done) return;
        var parts = (location.hash || "").replace(/^#\/?/, "").split("/");
        var n = parseInt(parts[2] || "1", 10) || 1;
        if (!st.a) st.a = {};
        st.a[n - 1] = parseInt(row.getAttribute("data-opt"), 10);
        bankSave(id, st);

        var all = appEl.querySelectorAll(".bank-opt");
        Array.prototype.forEach.call(all, function (r) { r.classList.remove("is-picked"); });
        row.classList.add("is-picked");

        var total = d.ex.qs.length;
        var answered = bankAnswered(st, total);
        var bar = appEl.querySelector(".bank-progress__bar span");
        if (bar) bar.style.width = Math.round(answered / total * 100) + "%";
        var txt = appEl.querySelector(".bank-progress__text");
        if (txt) txt.textContent = answered + " / " + total + " اتجاوب";
        var sb = appEl.querySelector("[data-submit]");
        if (sb) {
          var full = answered === total;
          sb.className = "bank-submit" + (full ? "" : " is-off");
          sb.textContent = full ? "تسليم الاختبار · " + answered + " / " + total : "لسه فاضل " + (total - answered) + " سؤال";
        }
      });
    });
  }

  function route() {
    var hash = (location.hash || "").replace(/^#\/?/, "");
    var parts = hash.split("/").filter(Boolean);
    var html, title, backHref = null, backText = "رجوع";

    /* الكورس المطلوب: من #/c/<ci> أو #/s/<si> القديم */
    var ci = null;
    if ((parts[0] === "c" || parts[0] === "lock") && parts[1] != null) {
      ci = parseInt(parts[1], 10);
    } else if (parts[0] === "s" && parts[1] != null) {
      ci = courseOfSection(parseInt(parts[1], 10));
    } else if (parts[0] === "v" && parts[1]) {
      var hv = findItem("video", decodeURIComponent(parts[1]));
      ci = hv ? courseOfSection(hv.index) : null;
    } else if (parts[0] === "p" && parts[1]) {
      var hp = findItem("pdf", decodeURIComponent(parts[1]));
      ci = hp ? courseOfSection(hp.index) : null;
    } else if (parts[0] === "bank" && parts[1]) {
      var hb = bankFindExam(parts[1]);
      var bi2 = hb ? bankAppSectionByName(hb.sec.name) : -1;
      ci = bi2 >= 0 ? courseOfSection(bi2) : null;
    }

    var lockAll = (parts[0] === "lock" && parts[1] === "all");
    var needLock = lockAll || (parts[0] === "lock" && ci != null) ||
      (ci != null && !courseOpen(ci) && !(COURSES[ci] && COURSES[ci].free > 0));

    if (needLock && window.GEO_GATE) {
      var lc = lockAll ? { name: "اشتراك السنة — كل الكورسات" } : COURSES[ci];
      if (lockAll) ci = -1;
      appEl.innerHTML = window.GEO_GATE.lockHtml(ci, lc ? lc.name : "");
      document.title = (lc ? lc.name + " — " : "") + DATA.app;
      setBack("#/", "الرجوع للكورسات");
      document.body.classList.add("route-plain");
      window.scrollTo(0, 0);
      window.GEO_GATE.wire(appEl, ci);
      return;
    }

    if (parts[0] === "subscribe") {
      html = viewSubscribe();
      title = "اختار الكورس — " + DATA.app;
      backHref = "#/";
      backText = "الرجوع للكورسات";
    } else if (parts[0] === "c" && parts[1] != null) {
      var csec = COURSES[ci];
      html = viewCourse(ci);
      title = csec ? csec.name + " — " + DATA.app : DATA.app;
      backHref = "#/";
      backText = "الرجوع للكورسات";
    } else if (parts[0] === "s" && parts[1] != null) {
      var ssec = COURSES[ci];
      html = viewCourse(ci);
      title = ssec ? ssec.name + " — " + DATA.app : DATA.app;
      backHref = "#/";
      backText = "الرجوع للكورسات";
    } else if (parts[0] === "v" && parts[1]) {
      var hit = findItem("video", decodeURIComponent(parts[1]));
      html = viewVideo(decodeURIComponent(parts[1]));
      title = hit ? hit.item.title + " — " + DATA.app : DATA.app;
      backHref = ci != null ? "#/c/" + ci : "#/";
      backText = "القائمة";
    } else if (parts[0] === "bank") {
      if (parts[1]) {
        var bh = bankFindExam(parts[1]);
        html = viewExam(parts[1], parts[2]);
        title = bh ? bh.exam.name + " — " + DATA.app : DATA.app;
        backHref = ci != null ? "#/c/" + ci : "#/";
        backText = bh ? bh.sec.name : "الأقسام";
      } else {
        html = viewBank();
        title = "بنك الأسئلة — " + DATA.app;
        backHref = "#/";
        backText = "الرئيسية";
      }
    } else if (parts[0] === "p" && parts[1]) {
      var ph = findItem("pdf", decodeURIComponent(parts[1]));
      html = viewPdf(decodeURIComponent(parts[1]));
      title = ph ? ph.item.name + " — " + DATA.app : DATA.app;
      backHref = ci != null ? "#/c/" + ci : "#/";
      backText = "القائمة";
    } else {
      html = viewCourses();
      title = "كورساتي — " + DATA.app;
    }

    if (window.INK && !(parts[0] === "p" && parts[1])) window.INK.unmount();
    if (window.ZOOM) window.ZOOM.resetAll();
    appEl.innerHTML = html;
    restoreAnswers();
    if (parts[0] === "p" && parts[1]) {
      var ph2 = findItem("pdf", decodeURIComponent(parts[1]));
      if (ph2) { hydratePdf(ph2.item); if (window.INK) window.INK.mount(ph2.item.slug, appEl); if (window.ZOOM) window.ZOOM.mount(appEl); }
    }
    appEl.classList.remove("route-enter");
    void appEl.offsetWidth;
    appEl.classList.add("route-enter");

    document.body.classList.toggle("route-plain", !parts[0] || parts[0] === "s" || parts[0] === "c" || parts[0] === "lock" || parts[0] === "subscribe" || (parts[0] === "bank" && !parts[1]));
    document.title = title;
    setBack(backHref, backText);
    window.scrollTo(0, 0);
    if (window.GEO_GATE && window.GEO_GATE.startTicker) window.GEO_GATE.startTicker();

    if (!parts[0]) {
      if (!window.GEO_BANK) bankLoad("assets/bank.js?v=29", function () { route(); });
      else { /* الرئيسية مش محتاجة تهيئة */ }
    } else if (parts[0] === "c" || parts[0] === "s" || parts[0] === "lock" || parts[0] === "subscribe") {
      if (!window.GEO_BANK) bankLoad("assets/bank.js?v=29", function () { route(); });
    } else if (parts[0] === "bank") {
      var bh2 = parts[1] ? bankFindExam(parts[1]) : null;
      var needIndex = !window.GEO_BANK;
      var needSec = parts[1] && bh2 && !(window.GEO_BANK_SEC && window.GEO_BANK_SEC[bh2.sec.index]);
      if (needIndex || needSec) {
        var after = function () { route(); };
        if (needIndex) {
          bankLoad("assets/bank.js?v=29", function () {
            var h3 = parts[1] ? bankFindExam(parts[1]) : null;
            if (h3) bankLoad("assets/bank-" + h3.sec.index + ".js?v=29", after); else after();
          });
        } else {
          bankLoad("assets/bank-" + bh2.sec.index + ".js?v=29", after);
        }
      } else {
        wireBank();
      }
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
