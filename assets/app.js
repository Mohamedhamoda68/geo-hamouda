(function () {
  "use strict";

  var DATA = window.GEO_DATA || { app: "جيو حموده", dedication: "", source: "", sections: [] };
  var appEl = document.getElementById("app");
  var backEl = document.getElementById("back");
  var backLabel = document.getElementById("back-label");
  var SOURCE = DATA.source || "من منصة جيو ماجد";

  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18.5 14.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h4.5"/></svg>';
  var ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>';
  var ICON_PDF = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7z"/><path d="M14 3v4h4"/><path d="M9 13h6"/><path d="M9 17h4"/></svg>';
  var ICON_DOWNLOAD = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>';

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
    return '<span class="chip">' + esc(SOURCE) + '</span>';
  }

  function itemHref(it) {
    return it.type === "video" ? "#/v/" + encodeURIComponent(it.id) : "#/p/" + encodeURIComponent(it.slug);
  }

  function itemTitle(it) { return it.type === "video" ? it.title : it.name; }

  function kindLabel(it) {
    if (it.type === "video") return "";
    return it.kind === "essay" ? "ورقة أسئلة مقالية" : "ملاحظات المحاضرة";
  }

  /* ---------- views ---------- */

  function viewHome() {
    var totalV = 0, totalP = 0;
    DATA.sections.forEach(function (s) {
      var c = counts(s);
      totalV += c.videos; totalP += c.pdfs;
    });

    var cards = DATA.sections.map(function (s, i) {
      return '' +
        '<a class="section-card" href="#/s/' + i + '">' +
          '<span class="section-card__num">' + (i + 1) + '</span>' +
          '<span class="section-card__body">' +
            '<span class="section-card__title">' + esc(s.name) + '</span>' +
            '<span class="section-card__meta">' + esc(metaLine(s)) + '</span>' +
          '</span>' +
          '<span class="section-card__chevron">' + ICON_CHEVRON + '</span>' +
        '</a>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">مرحبًا بك</p>' +
          '<h1 class="page-title">' + esc(DATA.app) + '</h1>' +
          '<p class="page-sub">كل المحاضرات وأوراق الأسئلة في مكان واحد، بنفس ترتيب الأقسام.</p>' +
        '</div>' +
        '<section class="dedication" aria-label="الإهداء">' +
          '<span class="dedication__label">إهداء</span>' +
          '<p class="dedication__text">' + esc(DATA.dedication) + '</p>' +
          '<div class="dedication__rule" aria-hidden="true"></div>' +
        '</section>' +
        '<div class="stats stats--3">' +
          '<div class="stat"><span class="stat__num">' + DATA.sections.length + '</span><span class="stat__label">أقسام</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalV + '</span><span class="stat__label">فيديو</span></div>' +
          '<div class="stat"><span class="stat__num">' + totalP + '</span><span class="stat__label">ورقة PDF</span></div>' +
        '</div>' +
        '<a class="bank-cta" href="#/bank">' +
          '<span class="bank-cta__icon">' + ICON_PDF + '</span>' +
          '<span class="bank-cta__body">' +
            '<span class="bank-cta__title">بنك الأسئلة</span>' +
            '<span class="bank-cta__meta">كل سؤال في صفحة · الإجابة وشرح المنصة</span>' +
          '</span>' +
          '<span class="section-card__chevron">' + ICON_CHEVRON + '</span>' +
        '</a>' +
        '<div class="section-label"><h2>الأقسام</h2><span>' + DATA.sections.length + ' أقسام</span></div>' +
        '<div class="section-list">' + cards + '</div>' +
        '<p class="credit">' + esc(SOURCE) + '</p>' +
      '</div>';
  }

  function viewSection(idx) {
    var s = findSection(idx);
    if (!s) return viewNotFound();

    var rows = s.items.map(function (it) {
      if (it.type === "video") {
        return '' +
          '<article class="video-card">' +
            '<h3 class="video-card__title">' + esc(it.title) + '</h3>' +
            '<div class="video-card__meta">' + ICON_CLOCK + '<span>' + esc(fmtDur(it.sec)) + '</span>' + sourceChip() + '</div>' +
            '<div class="video-card__actions">' +
              '<a class="btn btn--primary" href="' + itemHref(it) + '">' + ICON_PLAY + '<span>العرض في التطبيق</span></a>' +
              '<a class="btn btn--ghost" href="' + watchUrl(it.id) + '" target="_blank" rel="noopener noreferrer">' + ICON_LINK + '<span>العرض في يوتيوب</span></a>' +
            '</div>' +
          '</article>';
      }
      return '' +
        '<article class="video-card video-card--pdf">' +
          '<h3 class="video-card__title">' + esc(it.name) + '</h3>' +
          '<p class="video-card__file">' + esc(it.file) + '</p>' +
          '<div class="video-card__meta">' + ICON_PDF + '<span>' + esc(kindLabel(it)) + '</span><span>·</span><span>' + it.pages + ' صفحة</span>' + sourceChip() + '</div>' +
          '<div class="video-card__actions">' +
            '<a class="btn btn--primary" href="' + itemHref(it) + '">' + ICON_PDF + '<span>العرض في التطبيق</span></a>' +
          '</div>' +
        '</article>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">قسم ' + (idx + 1) + ' من ' + DATA.sections.length + '</p>' +
          '<h1 class="page-title">' + esc(s.name) + '</h1>' +
          '<p class="page-sub">' + esc(metaLine(s)) + '</p>' +
        '</div>' +
        '<div class="video-list">' + rows + '</div>' +
      '</div>';
  }

  function viewVideo(id) {
    var hit = findItem("video", id);
    if (!hit) return viewNotFound();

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
    var hit = findItem("pdf", slug);
    if (!hit) return viewNotFound();

    var it = hit.item;
    var isEssay = it.kind === "essay";
    
    var pages = [];
    for (var n = 1; n <= it.pages; n++) {
      pages.push('' +
        '<figure class="sheet" data-pdfpage="' + n + '">' +
          '<div class="sheet__loading">بيتم تحميل الصفحة…</div>' +
          '<div class="ink">' +
            '<img alt="صفحة ' + n + ' من ' + esc(it.name) + '" hidden>' +
            '<canvas class="ink__canvas"></canvas>' +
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
          '<p><strong>' + esc(SOURCE) + '</strong></p>' +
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
        return '' +
          '<a class="bank-exam" href="#/bank/' + e.id + '/1">' +
            '<span class="bank-exam__num">' + (i + 1) + '</span>' +
            '<span class="bank-exam__body">' +
              '<span class="bank-exam__title">' + esc(e.name) + '</span>' +
              '<span class="bank-exam__meta">' + e.count + ' سؤال</span>' +
            '</span>' +
            '<span class="section-card__chevron">' + ICON_CHEVRON + '</span>' +
          '</a>';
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
        '<p class="credit">' + esc(SOURCE) + '</p>' +
      '</div>';
  }

  var OPT_LETTERS = ["أ", "ب", "ج", "د"];

  function viewExam(id, nStr) {
    if (!window.GEO_BANK) return bankLoading();
    var hit = bankFindExam(id);
    if (!hit) return viewNotFound();
    var secData = window.GEO_BANK_SEC && window.GEO_BANK_SEC[hit.sec.index];
    if (!secData) return bankLoading("أسئلة " + hit.exam.name);
    var ex = null;
    for (var i = 0; i < secData.length; i++) { if (String(secData[i].id) === String(id)) { ex = secData[i]; break; } }
    if (!ex || !ex.qs.length) return viewNotFound();

    var total = ex.qs.length;
    var n = parseInt(nStr || "1", 10);
    if (!n || n < 1) n = 1;
    if (n > total) n = total;
    var q = ex.qs[n - 1];

    var opts = q.opts.map(function (o, k) {
      var isRight = String(o) === String(q.correct);
      return '' +
        '<tr class="bank-opt" data-right="' + (isRight ? "1" : "0") + '">' +
          '<td class="bank-opt__letter">' + (OPT_LETTERS[k] || (k + 1)) + '</td>' +
          '<td class="bank-opt__text">' + esc(o) + '</td>' +
        '</tr>';
    }).join("");

    var fig = q.img
      ? '<figure class="bank-fig"><img src="' + esc(q.img) + '" alt="رسمة السؤال ' + n + '" loading="lazy" decoding="async"></figure>'
      : '';

    var prev = n > 1 ? '<a class="bank-nav__btn" href="#/bank/' + id + '/' + (n - 1) + '">السؤال السابق</a>' : '<span class="bank-nav__btn is-off">السؤال السابق</span>';
    var next = n < total ? '<a class="bank-nav__btn" href="#/bank/' + id + '/' + (n + 1) + '">السؤال التالي</a>' : '<span class="bank-nav__btn is-off">السؤال التالي</span>';

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">' + esc(hit.sec.name) + '</p>' +
          '<h1 class="page-title">' + esc(ex.name) + '</h1>' +
          '<p class="page-sub">سؤال ' + n + ' من ' + total + sourceChip() + '</p>' +
        '</div>' +
        '<article class="bank-q" aria-label="سؤال ' + n + '">' +
          '<div class="bank-q__head"><span class="bank-q__num">' + n + '</span><span class="bank-q__of">من ' + total + '</span></div>' +
          '<p class="bank-q__text">' + esc(q.text) + '</p>' +
          fig +
          '<table class="bank-opts"><tbody>' + opts + '</tbody></table>' +
          '<button type="button" class="bank-reveal" data-reveal="1">إظهار الإجابة الصحيحة</button>' +
          '<div class="bank-answer" hidden>' +
            '<p class="bank-answer__label">الإجابة الصحيحة</p>' +
            '<p class="bank-answer__value">' + esc(q.correct) + '</p>' +
            (q.note ? '<p class="bank-answer__label">شرح المنصة</p><p class="bank-answer__note">' + esc(q.note) + '</p>' : '') +
          '</div>' +
        '</article>' +
        '<nav class="bank-nav">' + prev + '<span class="bank-nav__pos">' + n + ' / ' + total + '</span>' + next + '</nav>' +
        '<p class="credit">' + esc(SOURCE) + '</p>' +
      '</div>';
  }

  function wireBank() {
    var btn = appEl.querySelector('[data-reveal]');
    if (!btn) return;
    btn.addEventListener("click", function () {
      var card = appEl.querySelector(".bank-q");
      var ans = card && card.querySelector(".bank-answer");
      if (!ans) return;
      var show = ans.hasAttribute("hidden");
      if (show) { ans.removeAttribute("hidden"); btn.textContent = "إخفاء الإجابة"; }
      else { ans.setAttribute("hidden", ""); btn.textContent = "إظهار الإجابة الصحيحة"; }
    });
  }

  function route() {
    var hash = (location.hash || "").replace(/^#\/?/, "");
    var parts = hash.split("/").filter(Boolean);
    var html, title, backHref = null, backText = "رجوع";

    if (parts[0] === "s" && parts[1] != null) {
      var idx = parseInt(parts[1], 10);
      var sec = findSection(idx);
      html = viewSection(idx);
      title = sec ? sec.name + " — " + DATA.app : DATA.app;
      backHref = "#/";
      backText = "الأقسام";
    } else if (parts[0] === "v" && parts[1]) {
      var hit = findItem("video", decodeURIComponent(parts[1]));
      html = viewVideo(decodeURIComponent(parts[1]));
      title = hit ? hit.item.title + " — " + DATA.app : DATA.app;
      backHref = hit ? "#/s/" + hit.index : "#/";
      backText = "القائمة";
    } else if (parts[0] === "bank") {
      if (parts[1]) {
        var bh = bankFindExam(parts[1]);
        html = viewExam(parts[1], parts[2]);
        title = bh ? bh.exam.name + " — " + DATA.app : DATA.app;
        backHref = "#/bank";
        backText = "بنك الأسئلة";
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
      backHref = ph ? "#/s/" + ph.index : "#/";
      backText = "القائمة";
    } else {
      html = viewHome();
      title = DATA.app;
    }

    if (window.INK && !(parts[0] === "p" && parts[1])) window.INK.unmount();
    appEl.innerHTML = html;
    restoreAnswers();
    if (parts[0] === "p" && parts[1]) {
      var ph2 = findItem("pdf", decodeURIComponent(parts[1]));
      if (ph2) { hydratePdf(ph2.item); if (window.INK) window.INK.mount(ph2.item.slug, appEl); }
    }
    appEl.classList.remove("route-enter");
    void appEl.offsetWidth;
    appEl.classList.add("route-enter");

    document.title = title;
    setBack(backHref, backText);
    window.scrollTo(0, 0);

    if (parts[0] === "bank") {
      var needIndex = !window.GEO_BANK;
      var bh2 = parts[1] ? bankFindExam(parts[1]) : null;
      var needSec = parts[1] && bh2 && !(window.GEO_BANK_SEC && window.GEO_BANK_SEC[bh2.sec.index]);
      if (needIndex || needSec) {
        var after = function () { route(); };
        if (needIndex) bankLoad("assets/bank.js?v=15", function () { if (needSec || parts[1]) { var h3 = bankFindExam(parts[1]); if (h3) bankLoad("assets/bank-" + h3.sec.index + ".js?v=15", after); else after(); } else after(); });
        else bankLoad("assets/bank-" + bh2.sec.index + ".js?v=15", after);
      } else {
        wireBank();
      }
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
