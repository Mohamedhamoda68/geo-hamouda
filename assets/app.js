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
      var key = "geo.ans." + it.slug + ".p" + n;
      pages.push('' +
        '<figure class="sheet" data-pdfpage="' + n + '">' +
          '<div class="sheet__loading">بيتم تحميل الصفحة…</div>' +
          '<img alt="صفحة ' + n + ' من ' + esc(it.name) + '" hidden>' +
          '<figcaption><span>صفحة ' + n + ' من ' + it.pages + '</span></figcaption>' +
        '</figure>' +
        (isEssay ? '<div class="answer">' +
            '<label class="answer__label" for="' + esc(key) + '">مساحة الإجابة — أسئلة صفحة ' + n + '</label>' +
            '<textarea id="' + esc(key) + '" class="answer__box" data-key="' + esc(key) + '" rows="6" placeholder="اكتب إجابتك هنا…"></textarea>' +
            '<div class="answer__foot"><span>إجابتك بتتحفظ على الجهاز</span><button type="button" class="linkish" data-clear="' + esc(key) + '">مسح</button></div>' +
          '</div>' : ''));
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
            ? '<p>دي ورقة أسئلة مقالية، بتتحل كتابةً. اكتب إجابتك في المساحة اللي تحت كل صفحة.</p>' +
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

    appEl.innerHTML = html;
    restoreAnswers();
    if (parts[0] === "p" && parts[1]) {
      var ph2 = findItem("pdf", decodeURIComponent(parts[1]));
      if (ph2) hydratePdf(ph2.item);
    }
    appEl.classList.remove("route-enter");
    void appEl.offsetWidth;
    appEl.classList.add("route-enter");

    document.title = title;
    setBack(backHref, backText);
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", route);
  route();
})();
