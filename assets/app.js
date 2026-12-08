(function () {
  "use strict";

  var DATA = window.GEO_DATA || { app: "جيو حموده", dedication: "", sections: [] };
  var appEl = document.getElementById("app");
  var backEl = document.getElementById("back");
  var backLabel = document.getElementById("back-label");

  var ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-8.5 8.5"/><path d="M18.5 14.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h4.5"/></svg>';
  var ICON_CHEVRON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  var ICON_CLOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.8"/></svg>';

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function minutes(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function fmtDur(v) {
    var m = minutes(v);
    if (!m) return "";
    if (m < 60) return m + " دقيقة";
    var h = Math.floor(m / 60);
    var r = m % 60;
    var hours = h === 1 ? "ساعة" : (h === 2 ? "ساعتين" : h + " ساعات");
    return r ? hours + " و" + r + " دقيقة" : hours;
  }

  function totalMinutes(section) {
    return section.videos.reduce(function (sum, v) { return sum + minutes(v.minutes); }, 0);
  }

  function findSection(idx) {
    return DATA.sections[idx] || null;
  }

  function findVideo(id) {
    for (var i = 0; i < DATA.sections.length; i++) {
      var s = DATA.sections[i];
      for (var j = 0; j < s.videos.length; j++) {
        if (s.videos[j].id === id) return { section: s, index: i, video: s.videos[j] };
      }
    }
    return null;
  }

  function watchUrl(id) {
    return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
  }

  function embedUrl(id) {
    return "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(id) +
      "?rel=0&modestbranding=1&playsinline=1&color=white";
  }

  /* ---------- views ---------- */

  function viewHome() {
    var total = DATA.sections.reduce(function (n, s) { return n + s.videos.length; }, 0);

    var cards = DATA.sections.map(function (s, i) {
      var count = s.videos.length;
      var meta = count + (count === 1 ? " محاضرة" : " محاضرة") + " · " + fmtDur(totalMinutes(s));
      return '' +
        '<a class="section-card" href="#/s/' + i + '">' +
          '<span class="section-card__num">' + (i + 1) + '</span>' +
          '<span class="section-card__body">' +
            '<span class="section-card__title">' + esc(s.name) + '</span>' +
            '<span class="section-card__meta">' + esc(meta) + '</span>' +
          '</span>' +
          '<span class="section-card__chevron">' + ICON_CHEVRON + '</span>' +
        '</a>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">مرحبًا بك</p>' +
          '<h1 class="page-title">' + esc(DATA.app) + '</h1>' +
          '<p class="page-sub">كل المحاضرات في مكان واحد، اتفرج عليها من هنا أو من يوتيوب.</p>' +
        '</div>' +
        '<section class="dedication" aria-label="الإهداء">' +
          '<span class="dedication__label">إهداء</span>' +
          '<p class="dedication__text">' + esc(DATA.dedication) + '</p>' +
          '<div class="dedication__rule" aria-hidden="true"></div>' +
        '</section>' +
        '<div class="stats">' +
          '<div class="stat"><span class="stat__num">' + DATA.sections.length + '</span><span class="stat__label">أقسام</span></div>' +
          '<div class="stat"><span class="stat__num">' + total + '</span><span class="stat__label">فيديو</span></div>' +
        '</div>' +
        '<div class="section-label"><h2>الأقسام</h2><span>' + DATA.sections.length + ' أقسام</span></div>' +
        '<div class="section-list">' + cards + '</div>' +
      '</div>';
  }

  function viewSection(idx) {
    var s = findSection(idx);
    if (!s) return viewNotFound();

    var rows = s.videos.map(function (v) {
      return '' +
        '<article class="video-card">' +
          '<h3 class="video-card__title">' + esc(v.title) + '</h3>' +
          '<div class="video-card__meta">' + ICON_CLOCK + '<span>' + esc(fmtDur(v.minutes)) + '</span></div>' +
          '<div class="video-card__actions">' +
            '<a class="btn btn--primary" href="#/v/' + encodeURIComponent(v.id) + '">' + ICON_PLAY + '<span>العرض في التطبيق</span></a>' +
            '<a class="btn btn--ghost" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener noreferrer">' + ICON_LINK + '<span>العرض في يوتيوب</span></a>' +
          '</div>' +
        '</article>';
    }).join("");

    return '' +
      '<div class="stack">' +
        '<div class="page-head">' +
          '<p class="eyebrow">قسم ' + (idx + 1) + ' من ' + DATA.sections.length + '</p>' +
          '<h1 class="page-title">' + esc(s.name) + '</h1>' +
          '<p class="page-sub">' + s.videos.length + ' فيديو · ' + esc(fmtDur(totalMinutes(s))) + '</p>' +
        '</div>' +
        '<div class="video-list">' + rows + '</div>' +
      '</div>';
  }

  function viewVideo(id) {
    var hit = findVideo(id);
    if (!hit) return viewNotFound();

    var v = hit.video;
    var back = "#/s/" + hit.index;
    var rest = hit.section.videos.filter(function (x) { return x.id !== v.id; });
    var restRows = rest.map(function (x) {
      return '' +
        '<a class="mini-row" href="#/v/' + encodeURIComponent(x.id) + '">' +
          '<span class="mini-row__icon">' + ICON_PLAY + '</span>' +
          '<span class="mini-row__title">' + esc(x.title) + '</span>' +
          '<span class="mini-row__dur">' + esc(fmtDur(x.minutes)) + '</span>' +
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
          '<div class="video-card__meta">' + ICON_CLOCK + '<span>' + esc(fmtDur(v.minutes)) + '</span>' +
            '<span>·</span><span>' + esc(hit.section.name) + '</span></div>' +
          '<div class="player-meta__actions">' +
            '<a class="btn btn--primary" href="' + back + '">' + ICON_CHEVRON + '<span>رجوع للقائمة</span></a>' +
            '<a class="btn btn--ghost" href="' + watchUrl(v.id) + '" target="_blank" rel="noopener noreferrer">' + ICON_LINK + '<span>العرض في يوتيوب</span></a>' +
          '</div>' +
        '</div>' +
        (rest.length ? '<section class="mini"><div class="mini__head"><h2>باقي القسم</h2><span>' + rest.length + ' فيديو</span></div><div class="mini-list">' + restRows + '</div></section>' : '') +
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
      var hit = findVideo(decodeURIComponent(parts[1]));
      html = viewVideo(decodeURIComponent(parts[1]));
      title = hit ? hit.video.title + " — " + DATA.app : DATA.app;
      backHref = hit ? "#/s/" + hit.index : "#/";
      backText = "القائمة";
    } else {
      html = viewHome();
      title = DATA.app;
    }

    appEl.innerHTML = html;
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
