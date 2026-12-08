/* جيو حموده — محرر التعليقات فوق صفحات الـPDF */
(function () {
  "use strict";

  var PREFS_KEY = "geo.ink.prefs.v2";
  var prefs = { tool: "select", color: "#c62828", width: 4, penOnly: false, zoom: 1, editing: false, size: 34 };
  var COLORS = ["#c62828", "#1565c0", "#2e7d32", "#f9a825", "#6a1b9a", "#111111"];
  var WIDTHS = [2, 4, 7];
  var HIT = 12;               // hit tolerance in 1000-wide units
  var HANDLE = 11;            // handle radius in canvas px
  var state = null;

  function loadPrefs() {
    try {
      var p = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
      if (p) { for (var k in prefs) { if (p[k] !== undefined) prefs[k] = p[k]; } }
    } catch (e) {}
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) {}
  }
  loadPrefs();
  prefs.editing = false;
  if (!prefs.tool || prefs.tool === "off") prefs.tool = "select";

  function ikey(slug, n) { return "geo.ink." + slug + ".p" + n; }

  function migrate(it) {
    if (!it || typeof it !== "object") return null;
    if (it.t === "s") return { k: it.h ? "hi" : "pen", c: it.c || "#c62828", w: it.w || 4, p: it.p || [] };
    if (it.t === "x") return { k: "text", x: it.x, y: it.y, w: 0.5, c: it.c || "#c62828", s: it.s || 34, v: it.v || "" };
    if (it.k) return it;
    return null;
  }
  function loadItems(slug, n) {
    try {
      var v = JSON.parse(localStorage.getItem(ikey(slug, n)) || "[]");
      if (!Array.isArray(v)) return [];
      var out = [];
      for (var i = 0; i < v.length; i++) { var m = migrate(v[i]); if (m) out.push(m); }
      return out;
    } catch (e) { return []; }
  }
  function saveItems(pg) {
    try { localStorage.setItem(ikey(state.slug, pg.n), JSON.stringify(pg.items)); } catch (e) {}
  }

  /* ---------- geometry helpers ---------- */

  function bbox(it, W, H) {
    var x1, y1, x2, y2, i;
    if (it.k === "pen" || it.k === "hi") {
      if (!it.p.length) return { x: 0, y: 0, w: 0, h: 0 };
      x1 = x2 = it.p[0][0]; y1 = y2 = it.p[0][1];
      for (i = 1; i < it.p.length; i++) {
        x1 = Math.min(x1, it.p[i][0]); x2 = Math.max(x2, it.p[i][0]);
        y1 = Math.min(y1, it.p[i][1]); y2 = Math.max(y2, it.p[i][1]);
      }
      return { x: x1 * W, y: y1 * H, w: (x2 - x1) * W, h: (y2 - y1) * H };
    }
    if (it.k === "text") {
      var fs = Math.max(10, it.s * H / 1000);
      var lines = String(it.v || "").split("\n");
      var wmax = 0;
      for (i = 0; i < lines.length; i++) wmax = Math.max(wmax, lines[i].length * fs * 0.56);
      return { x: it.x * W - wmax, y: it.y * H - fs, w: wmax, h: lines.length * fs * 1.55 + fs * 0.25 };
    }
    if (it.k === "img") return { x: it.x * W, y: it.y * H, w: it.w * W, h: it.h * H };
    if (it.k === "wm") return { x: 0, y: 0, w: W, h: H };
    if (it.k === "bg") return { x: 0, y: 0, w: W, h: H };
    x1 = Math.min(it.x1, it.x2) * W; x2 = Math.max(it.x1, it.x2) * W;
    y1 = Math.min(it.y1, it.y2) * H; y2 = Math.max(it.y1, it.y2) * H;
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }

  function handlesOf(b) {
    return [
      { n: "nw", x: b.x, y: b.y },
      { n: "ne", x: b.x + b.w, y: b.y },
      { n: "sw", x: b.x, y: b.y + b.h },
      { n: "se", x: b.x + b.w, y: b.y + b.h }
    ];
  }

  function translate(it, dx, dy) {
    var i;
    if (it.k === "pen" || it.k === "hi") { for (i = 0; i < it.p.length; i++) { it.p[i][0] += dx; it.p[i][1] += dy; } return; }
    if (it.k === "text") { it.x += dx; it.y += dy; return; }
    if (it.k === "img") { it.x += dx; it.y += dy; return; }
    if (it.k === "wm") { it.x = (it.x || 0) + dx; it.y = (it.y || 0) + dy; return; }
    if (it.k === "bg") return;
    it.x1 += dx; it.x2 += dx; it.y1 += dy; it.y2 += dy;
  }

  function scaleTo(it, oldB, newB, W, H) {
    var sx = oldB.w ? newB.w / oldB.w : 1;
    var sy = oldB.h ? newB.h / oldB.h : 1;
    var mapX = function (v) { return (v - oldB.x) * sx + newB.x; };
    var mapY = function (v) { return (v - oldB.y) * sy + newB.y; };
    var i;
    if (it.k === "pen" || it.k === "hi") {
      for (i = 0; i < it.p.length; i++) {
        it.p[i][0] = mapX(it.p[i][0] * W) / W;
        it.p[i][1] = mapY(it.p[i][1] * H) / H;
      }
      return;
    }
    if (it.k === "text") {
      var fsOld = Math.max(10, it.s * H / 1000);
      var b = bbox(it, W, H);
      it.x = mapX(b.x + b.w) / W;
      it.y = mapY(b.y) / H + (fsOld * sy) / H;
      it.s = Math.max(10, (it.s * sy)) * 1;
      return;
    }
    if (it.k === "img") {
      it.x = mapX(it.x * W) / W; it.y = mapY(it.y * H) / H;
      it.w = (it.w * W * sx) / W; it.h = (it.h * H * sy) / H;
      return;
    }
    if (it.k === "wm" || it.k === "bg") return;
    it.x1 = mapX(it.x1 * W) / W; it.x2 = mapX(it.x2 * W) / W;
    it.y1 = mapY(it.y1 * H) / H; it.y2 = mapY(it.y2 * H) / H;
  }

  function segDist(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
    var t = ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy);
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function inBox(x, y, b, pad) {
    pad = pad || 0;
    return x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad;
  }

  function hitItem(pg, x, y) {
    var W = pg.W, H = pg.H;
    for (var i = pg.items.length - 1; i >= 0; i--) {
      var it = pg.items[i];
      if (it.k === "bg") continue;
      if (it.k === "pen" || it.k === "hi") {
        var tol = Math.max(HIT * W / 1000, it.w * W / 1600) + 4;
        if (it.p.length === 1) {
          if (Math.hypot(x - it.p[0][0] * W, y - it.p[0][1] * H) <= tol) return i;
        }
        for (var j = 1; j < it.p.length; j++) {
          if (segDist(x, y, it.p[j - 1][0] * W, it.p[j - 1][1] * H, it.p[j][0] * W, it.p[j][1] * H) <= tol) return i;
        }
        continue;
      }
      if (it.k === "wm") continue;
      if (inBox(x, y, bbox(it, W, H), 4)) return i;
    }
    return -1;
  }

  /* ---------- drawing ---------- */

  function fontOf(sizePx) { return "600 " + sizePx + "px Cairo, system-ui, Tahoma, sans-serif"; }

  function drawItem(ctx, it, W, H, pg) {
    if (!it) return;
    if (it.k === "bg") {
      ctx.save();
      ctx.globalAlpha = it.alpha == null ? 0.18 : it.alpha;
      ctx.fillStyle = it.c;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    }
    if (it.k === "pen" || it.k === "hi") {
      ctx.save();
      ctx.globalAlpha = it.k === "hi" ? HI_ALPHA : 1;
      ctx.strokeStyle = it.c;
      ctx.lineWidth = Math.max(1.2, it.w * W / 1000);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (var i = 0; i < it.p.length; i++) {
        var x = it.p[i][0] * W, y = it.p[i][1] * H;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      if (it.p.length === 1) ctx.lineTo(it.p[0][0] * W + 0.6, it.p[0][1] * H + 0.6);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (it.k === "text") {
      ctx.save();
      ctx.fillStyle = it.c;
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      var fs = Math.max(10, it.s * H / 1000);
      ctx.font = fontOf(fs);
      var lines = String(it.v || "").split("\n");
      for (var k = 0; k < lines.length; k++) ctx.fillText(lines[k], it.x * W, it.y * H + k * fs * 1.55);
      ctx.restore();
      return;
    }
    if (it.k === "img") {
      var im = pg.imgs && pg.imgs[it.src];
      if (!im || !im.complete || !im.naturalWidth) {
        if (pg.imgs && !pg.imgs[it.src]) {
          var el = new Image();
          el.onload = function () { if (state) drawAll(pg); };
          el.src = it.src;
          pg.imgs[it.src] = el;
        }
        return;
      }
      var sw = (it.sw == null ? 1 : it.sw) * im.naturalWidth;
      var sh = (it.sh == null ? 1 : it.sh) * im.naturalHeight;
      var sx = (it.sx || 0) * im.naturalWidth;
      var sy = (it.sy || 0) * im.naturalHeight;
      try { ctx.drawImage(im, sx, sy, sw, sh, it.x * W, it.y * H, it.w * W, it.h * H); } catch (e) {}
      return;
    }
    if (it.k === "wm") {
      ctx.save();
      ctx.globalAlpha = it.alpha == null ? 0.13 : it.alpha;
      ctx.fillStyle = it.c;
      ctx.translate(W / 2 + (it.x || 0) * W, H / 2 + (it.y || 0) * H);
      ctx.rotate((it.angle == null ? -30 : it.angle) * Math.PI / 180);
      var fw = Math.max(12, (it.size || 60) * W / 1000);
      ctx.font = "700 " + fw + "px Cairo, system-ui, Tahoma, sans-serif";
      ctx.textAlign = "center";
      ctx.direction = "rtl";
      ctx.fillText(it.v || "", 0, 0);
      ctx.restore();
      return;
    }
    // shapes
    var X1 = it.x1 * W, Y1 = it.y1 * H, X2 = it.x2 * W, Y2 = it.y2 * H;
    ctx.save();
    ctx.strokeStyle = it.c;
    ctx.fillStyle = it.c;
    ctx.lineWidth = Math.max(1.2, it.w * W / 1000);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (it.k === "line" || it.k === "strike") {
      ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke();
    } else if (it.k === "arrow") {
      ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke();
      var ang = Math.atan2(Y2 - Y1, X2 - X1);
      var hl = Math.max(10, it.w * W / 1000 * 3.4);
      ctx.beginPath();
      ctx.moveTo(X2, Y2);
      ctx.lineTo(X2 - hl * Math.cos(ang - 0.42), Y2 - hl * Math.sin(ang - 0.42));
      ctx.moveTo(X2, Y2);
      ctx.lineTo(X2 - hl * Math.cos(ang + 0.42), Y2 - hl * Math.sin(ang + 0.42));
      ctx.stroke();
    } else if (it.k === "rect") {
      ctx.beginPath(); ctx.rect(Math.min(X1, X2), Math.min(Y1, Y2), Math.abs(X2 - X1), Math.abs(Y2 - Y1));
      if (it.f) { ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.stroke();
    } else if (it.k === "circle") {
      ctx.beginPath();
      ctx.ellipse((X1 + X2) / 2, (Y1 + Y2) / 2, Math.abs(X2 - X1) / 2, Math.abs(Y2 - Y1) / 2, 0, 0, Math.PI * 2);
      if (it.f) { ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.stroke();
    } else if (it.k === "tri") {
      ctx.beginPath();
      ctx.moveTo((X1 + X2) / 2, Math.min(Y1, Y2));
      ctx.lineTo(Math.max(X1, X2), Math.max(Y1, Y2));
      ctx.lineTo(Math.min(X1, X2), Math.max(Y1, Y2));
      ctx.closePath();
      if (it.f) { ctx.globalAlpha = 0.18; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.stroke();
    }
    ctx.restore();
  }

  function sel(pg) {
    if (!pg || pg.sel == null) return null;
    return pg.items[pg.sel] || null;
  }

  function drawAll(pg) {
    var ctx = pg.ctx, W = pg.W, H = pg.H;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < pg.items.length; i++) drawItem(ctx, pg.items[i], W, H, pg);
    if (pg.temp) drawItem(ctx, pg.temp, W, H, pg);
    var it = sel(pg);
    if (it && prefs.editing && prefs.tool === "select") {
      var b = bbox(it, W, H);
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = Math.max(1.5, W / 700);
      ctx.strokeStyle = "#0e5a4e";
      ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.setLineDash([]);
      var hs = handlesOf(b);
      for (var j = 0; j < hs.length; j++) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#0e5a4e";
        ctx.beginPath();
        ctx.arc(hs[j].x, hs[j].y, HANDLE * W / 1000, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function snapshot(pg) {
    pg.undo.push(JSON.stringify(pg.items));
    if (pg.undo.length > 40) pg.undo.shift();
    pg.redo.length = 0;
    syncButtons();
  }

  function pos(pg, e) {
    var r = pg.canvas.getBoundingClientRect();
    var x = (e.clientX - r.left) / Math.max(1, r.width);
    var y = (e.clientY - r.top) / Math.max(1, r.height);
    return [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))];
  }

  /* ---------- toolbar ---------- */

  var bar = null, shell = null, toggle = null, menu = null, shapeMenu = null, itemBar = null, fileInput = null;

  function row(cls) {
    var d = document.createElement("div");
    d.className = "ink-bar__row" + (cls ? " " + cls : "");
    return d;
  }

  function btn(label, title, on, handler) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ink-btn" + (on ? " is-on" : "");
    b.title = title || label;
    b.innerHTML = label;
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      handler();
    });
    return b;
  }

  function menuItem(label, handler, on) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ink-menu__item" + (on ? " is-on" : "");
    b.textContent = label;
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (menu) menu.hidden = true;
      if (shapeMenu) shapeMenu.hidden = true;
      handler();
    });
    return b;
  }

  var TOOLS = [
    ["select", "تحديد"],
    ["pen", "قلم"],
    ["hi", "هايلايتر"],
    ["text", "نص"],
    ["eraser", "ممحاة"]
  ];
  var SHAPES = [
    ["arrow", "سهم"],
    ["line", "خط"],
    ["rect", "مستطيل"],
    ["circle", "دايرة"],
    ["tri", "مثلث"],
    ["strike", "شطب"]
  ];

  function setTool(t) {
    prefs.tool = t;
    prefs.editing = true;
    savePrefs();
    if (state) { for (var i = 0; i < state.pages.length; i++) state.pages[i].sel = null; }
    refresh();
  }

  function buildBar(root) {
    shell = document.createElement("div");
    shell.className = "ink-shell";

    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "ink-toggle";
    toggle.setAttribute("data-act", "toggle-edit");
    toggle.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L20 8l-4-4L4 16z"/></svg><span>تحرير الصفحة</span>';
    toggle.addEventListener("click", function (ev) {
      ev.preventDefault();
      prefs.editing = !prefs.editing;
      if (state) { for (var i = 0; i < state.pages.length; i++) state.pages[i].sel = null; }
      savePrefs();
      refresh();
    });

    bar = document.createElement("div");
    bar.className = "ink-bar";

    var r1 = row();
    TOOLS.forEach(function (d) {
      var b = btn(d[1], d[1], prefs.tool === d[0], function () { setTool(d[0]); });
      b.setAttribute("data-tool", d[0]);
      r1.appendChild(b);
    });

    var shapeB = btn("أشكال", "أسهم وأشكال وصور", SHAPES.some(function (s) { return s[0] === prefs.tool; }), function () {
      shapeMenu.hidden = !shapeMenu.hidden;
      if (menu) menu.hidden = true;
    });
    shapeB.setAttribute("data-act", "shapes");
    shapeB.setAttribute("aria-haspopup", "true");
    r1.appendChild(shapeB);

    var po = btn("قلم فقط", "يتجاهل لمسة الإصبع تمامًا", prefs.penOnly, function () {
      prefs.penOnly = !prefs.penOnly;
      savePrefs();
      refresh();
    });
    po.setAttribute("data-act", "penonly");
    r1.appendChild(po);

    var moreB = btn("⋯", "أدوات تانية", false, function () {
      if (menu) menu.hidden = !menu.hidden;
      if (shapeMenu) shapeMenu.hidden = true;
    });
    moreB.setAttribute("data-act", "more");
    moreB.setAttribute("aria-haspopup", "true");
    r1.appendChild(moreB);

    var r2 = row("ink-bar__row--colors");
    COLORS.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ink-swatch" + (prefs.color === c ? " is-on" : "");
      b.style.background = c;
      b.title = "لون";
      b.setAttribute("data-color", c);
      b.addEventListener("click", function (ev) {
        ev.preventDefault();
        prefs.color = c;
        var pg = state && state.pages[state.active];
        var it = sel(pg);
        if (it && it.k !== "img" && it.k !== "bg") { snapshot(pg); it.c = c; saveItems(pg); drawAll(pg); }
        savePrefs();
        refresh();
      });
      r2.appendChild(b);
    });
    var sep = document.createElement("span");
    sep.className = "ink-sep";
    r2.appendChild(sep);
    WIDTHS.forEach(function (w) {
      var b = btn('<span class="ink-dot" style="width:' + (w + 3) + 'px;height:' + (w + 3) + 'px"></span>', "سُمك الخط", prefs.width === w, function () {
        prefs.width = w;
        var pg = state && state.pages[state.active];
        var it = sel(pg);
        if (it && it.w != null) { snapshot(pg); it.w = w; saveItems(pg); drawAll(pg); }
        savePrefs();
        refresh();
      });
      b.setAttribute("data-width", String(w));
      r2.appendChild(b);
    });

    shapeMenu = document.createElement("div");
    shapeMenu.className = "ink-menu ink-menu--shapes";
    shapeMenu.hidden = true;
    SHAPES.forEach(function (s) { shapeMenu.appendChild(menuItem(s[1], function () { setTool(s[0]); })); });
    shapeMenu.appendChild(menuItem("صورة", addImage));
    shapeMenu.appendChild(menuItem("علامة مائية", addWatermark));
    shapeMenu.appendChild(menuItem("خلفية ملوّنة", addBackground));
    shapeMenu.appendChild(menuItem("إزالة الخلفية", removeBackground));

    menu = document.createElement("div");
    menu.className = "ink-menu";
    menu.hidden = true;
    menu.appendChild(menuItem("تراجع", undo));
    menu.appendChild(menuItem("إعادة", redo));
    menu.appendChild(menuItem("تكبير الصفحة", function () {
      prefs.zoom = prefs.zoom >= 2 ? 1 : (prefs.zoom >= 1.5 ? 2 : 1.5);
      savePrefs();
      refresh();
    }));
    menu.appendChild(menuItem("تنزيل الصفحة PNG", exportPng));
    menu.appendChild(menuItem("طباعة / حفظ PDF", function () { window.print(); }));
    menu.appendChild(menuItem("مسح كل التعديلات", function () {
      var pg = state && state.pages[state.active];
      if (!pg || !pg.items.length) return;
      snapshot(pg);
      pg.items = [];
      pg.sel = null;
      saveItems(pg);
      drawAll(pg);
      refresh();
    }));
    menu.appendChild(menuItem("إيقاف التحرير", function () {
      prefs.editing = false;
      savePrefs();
      refresh();
    }));

    itemBar = document.createElement("div");
    itemBar.className = "ink-itembar";
    itemBar.hidden = true;

    bar.appendChild(r1);
    bar.appendChild(r2);
    bar.appendChild(shapeMenu);
    bar.appendChild(menu);
    bar.appendChild(itemBar);
    shell.appendChild(toggle);
    shell.appendChild(bar);
    root.insertBefore(shell, root.firstChild);

    fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.style.display = "none";
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var pg = state && state.pages[state.active];
        if (!pg) return;
        snapshot(pg);
        var it = { k: "img", x: 0.1, y: 0.1, w: 0.8, h: 0.3, src: fr.result, sx: 0, sy: 0, sw: 1, sh: 1 };
        var el = new Image();
        el.onload = function () {
          var ar = el.naturalHeight / Math.max(1, el.naturalWidth);
          it.h = Math.min(0.9, 0.8 * ar * (pg.W / pg.H));
          it.y = Math.max(0.02, (0.5 - it.h / 2));
          pg.imgs[it.src] = el;
          drawAll(pg);
        };
        el.src = fr.result;
        pg.items.push(it);
        pg.sel = pg.items.length - 1;
        prefs.tool = "select";
        saveItems(pg);
        drawAll(pg);
        refresh();
      };
      fr.readAsDataURL(f);
      fileInput.value = "";
    });
    document.body.appendChild(fileInput);

    document.addEventListener("click", function (ev) {
      if (menu && !menu.hidden && !(bar && bar.contains(ev.target))) menu.hidden = true;
      if (shapeMenu && !shapeMenu.hidden && !(bar && bar.contains(ev.target))) shapeMenu.hidden = true;
    });
  }

  function buildItemBar() {
    if (!itemBar || !state) return;
    var pg = state.pages[state.active];
    var it = sel(pg);
    while (itemBar.firstChild) itemBar.removeChild(itemBar.firstChild);
    itemBar.hidden = !it;
    if (!it) return;
    var label = document.createElement("span");
    label.className = "ink-itembar__label";
    label.textContent = it.k === "text" ? "نص" : it.k === "img" ? "صورة" : it.k === "wm" ? "علامة مائية" : it.k === "bg" ? "خلفية" : "عنصر";
    itemBar.appendChild(label);
    itemBar.appendChild(btn("قدّام", "رفع العنصر للأمام", false, function () { reorder(1); }));
    itemBar.appendChild(btn("ورا", "إنزال العنصر للخلف", false, function () { reorder(-1); }));
    if (it.k === "text" || it.k === "wm") {
      itemBar.appendChild(btn("تعديل", "تعديل النص", false, function () { editText(pg, it); }));
    }
    if (it.k === "img") {
      itemBar.appendChild(btn("قص", "قص الصورة", false, function () { startCrop(pg, it); }));
    }
    itemBar.appendChild(btn("حذف", "حذف العنصر", false, function () {
      snapshot(pg);
      pg.items.splice(pg.sel, 1);
      pg.sel = null;
      saveItems(pg);
      drawAll(pg);
      refresh();
    }));
  }

  function reorder(dir) {
    var pg = state.pages[state.active];
    if (!pg || pg.sel == null) return;
    var i = pg.sel, j = i + dir;
    if (j < 0 || j >= pg.items.length) return;
    if (pg.items[j] && pg.items[j].k === "bg") return;
    snapshot(pg);
    var t = pg.items[i];
    pg.items[i] = pg.items[j];
    pg.items[j] = t;
    pg.sel = j;
    saveItems(pg);
    drawAll(pg);
  }

  function refresh() {
    if (!bar) return;
    if (shell) shell.classList.toggle("is-editing", !!prefs.editing);
    bar.hidden = !prefs.editing;
    if (toggle) {
      toggle.classList.toggle("is-on", !!prefs.editing);
      var lab = toggle.querySelector("span");
      if (lab) lab.textContent = prefs.editing ? "إيقاف التحرير" : "تحرير الصفحة";
    }
    Array.prototype.forEach.call(bar.querySelectorAll("[data-tool]"), function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-tool") === prefs.tool);
    });
    Array.prototype.forEach.call(bar.querySelectorAll("[data-color]"), function (b) {
      b.classList.toggle("is-on", b.getAttribute("data-color") === prefs.color);
    });
    Array.prototype.forEach.call(bar.querySelectorAll("[data-width]"), function (b) {
      b.classList.toggle("is-on", parseInt(b.getAttribute("data-width"), 10) === prefs.width);
    });
    var po = bar.querySelector('[data-act="penonly"]');
    if (po) po.classList.toggle("is-on", prefs.penOnly);
    var sb = bar.querySelector('[data-act="shapes"]');
    if (sb) sb.classList.toggle("is-on", SHAPES.some(function (s) { return s[0] === prefs.tool; }));
    if (state) {
      state.pages.forEach(function (pg) {
        var draw = prefs.editing;
        pg.canvas.style.pointerEvents = draw ? "auto" : "none";
        pg.canvas.style.touchAction = draw ? "none" : "auto";
        pg.canvas.style.cursor = draw ? (prefs.tool === "select" ? "default" : prefs.tool === "eraser" ? "cell" : "crosshair") : "auto";
        pg.wrap.style.width = (prefs.zoom * 100) + "%";
        drawAll(pg);
      });
    }
    buildItemBar();
    syncButtons();
  }

  function syncButtons() {
    if (!bar || !state) return;
    var pg = state.pages[state.active];
    var u = bar.querySelector('[data-act="undo"]');
    var r = bar.querySelector('[data-act="redo"]');
    if (u) u.classList.toggle("is-on", !!(pg && pg.undo.length));
    if (r) r.classList.toggle("is-on", !!(pg && pg.redo.length));
  }

  function undo() {
    var pg = state && state.pages[state.active];
    if (!pg || !pg.undo.length) return;
    pg.redo.push(JSON.stringify(pg.items));
    pg.items = JSON.parse(pg.undo.pop());
    pg.sel = null;
    saveItems(pg); drawAll(pg); refresh();
  }

  function redo() {
    var pg = state && state.pages[state.active];
    if (!pg || !pg.redo.length) return;
    pg.undo.push(JSON.stringify(pg.items));
    pg.items = JSON.parse(pg.redo.pop());
    pg.sel = null;
    saveItems(pg); drawAll(pg); refresh();
  }

  /* ---------- item actions ---------- */

  function addImage() {
    prefs.editing = true;
    if (fileInput) fileInput.click();
  }

  function addWatermark() {
    var pg = state && state.pages[state.active];
    if (!pg) return;
    snapshot(pg);
    pg.items.push({ k: "wm", v: "جيو حموده", c: "#0e5a4e", size: 70, angle: -30, alpha: 0.13, x: 0, y: 0 });
    pg.sel = pg.items.length - 1;
    prefs.tool = "select";
    saveItems(pg); drawAll(pg); refresh();
  }

  var BG_COLORS = ["#fff8e1", "#e3f2fd", "#e8f5e9", "#f3e5f5", "#eeeeee"];
  var bgIdx = 0;
  function addBackground() {
    var pg = state && state.pages[state.active];
    if (!pg) return;
    snapshot(pg);
    var c = BG_COLORS[bgIdx % BG_COLORS.length];
    bgIdx++;
    for (var i = 0; i < pg.items.length; i++) {
      if (pg.items[i].k === "bg") { pg.items[i].c = c; saveItems(pg); drawAll(pg); refresh(); return; }
    }
    pg.items.unshift({ k: "bg", c: c, alpha: 0.18 });
    saveItems(pg); drawAll(pg); refresh();
  }

  function removeBackground() {
    var pg = state && state.pages[state.active];
    if (!pg) return;
    for (var i = 0; i < pg.items.length; i++) {
      if (pg.items[i].k === "bg") {
        snapshot(pg);
        pg.items.splice(i, 1);
        pg.sel = null;
        saveItems(pg); drawAll(pg); refresh();
        return;
      }
    }
  }

  /* ---------- text editing ---------- */

  var editor = null;

  function editText(pg, it) {
    closeEditor();
    var wrap = pg.wrap;
    var ta = document.createElement("textarea");
    ta.className = "ink-text";
    ta.dir = "rtl";
    ta.value = it.v || "";
    var W = pg.W, H = pg.H;
    var fs = Math.max(10, (it.s || 34) * H / 1000);
    var rect = wrap.getBoundingClientRect();
    var left = it.x * W, top = it.y * H - fs;
    ta.style.left = (left / W * 100) + "%";
    ta.style.top = (top / H * 100) + "%";
    ta.style.width = Math.max(120, rect.width * 0.6) + "px";
    ta.style.fontSize = Math.max(13, fs / W * rect.width) + "px";
    ta.style.color = it.c || "#c62828";
    wrap.appendChild(ta);
    ta.focus();
    try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {}

    var done = false;
    function commit() {
      if (done) return;
      done = true;
      var v = ta.value.trim();
      if (v) {
        it.v = v;
        saveItems(pg);
      } else if (it.v) {
        // keep old text when cleared
      }
      closeEditor();
      drawAll(pg);
      refresh();
    }
    function cancel() {
      if (done) return;
      done = true;
      closeEditor();
      drawAll(pg);
      refresh();
    }
    ta.addEventListener("blur", commit);
    ta.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); commit(); }
    });
    editor = ta;
  }

  function closeEditor() {
    if (editor && editor.parentNode) editor.parentNode.removeChild(editor);
    editor = null;
  }

  function newTextAt(pg, pt) {
    snapshot(pg);
    var it = { k: "text", x: pt[0], y: pt[1] + 0.02, w: 0.5, c: prefs.color, s: prefs.size || 34, v: "" };
    pg.items.push(it);
    pg.sel = pg.items.length - 1;
    drawAll(pg);
    editText(pg, it);
  }

  /* ---------- cropping ---------- */

  function startCrop(pg, it) {
    pg.crop = { active: true, it: it, orig: { sx: it.sx || 0, sy: it.sy || 0, sw: it.sw == null ? 1 : it.sw, sh: it.sh == null ? 1 : it.sh } };
    snapshot(pg);
    prefs.tool = "select";
    drawAll(pg);
    var msg = document.createElement("div");
    msg.className = "ink-toast";
    msg.textContent = "قص الصورة: اسحب أركان الصورة";
    shell.appendChild(msg);
    setTimeout(function () { if (msg.parentNode) msg.parentNode.removeChild(msg); }, 2600);
  }

  /* ---------- export ---------- */

  function exportPng() {
    var pg = state && state.pages[state.active];
    if (!pg) return;
    var c = document.createElement("canvas");
    c.width = pg.W; c.height = pg.H;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(pg.img, 0, 0, c.width, c.height);
    for (var i = 0; i < pg.items.length; i++) drawItem(ctx, pg.items[i], c.width, c.height, pg);
    var a = document.createElement("a");
    a.download = state.slug + "-p" + pg.n + ".png";
    a.href = c.toDataURL("image/png");
    a.click();
  }

  /* ---------- wiring ---------- */

  function attach(pg) {
    var cv = pg.canvas;
    var drag = null;

    function beginMove(e, idx) {
      pg.sel = idx;
      var pt = pos(pg, e);
      snapshot(pg);
      drag = { mode: "move", idx: idx, startPt: pt, base: JSON.stringify(pg.items), moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      drawAll(pg);
      refresh();
    }

    cv.addEventListener("pointerdown", function (e) {
      if (!prefs.editing) return;
      if (prefs.penOnly && e.pointerType !== "pen") return;
      e.preventDefault();
      state.active = pg.n - 1;
      var pt = pos(pg, e);
      var x = pt[0] * pg.W, y = pt[1] * pg.H;

      // text tool
      if (prefs.tool === "text") { newTextAt(pg, pt); return; }

      // eraser
      if (prefs.tool === "eraser") {
        var i = hitItem(pg, x, y);
        if (i >= 0) { snapshot(pg); pg.items.splice(i, 1); pg.sel = null; saveItems(pg); drawAll(pg); refresh(); }
        drag = { mode: "erase" };
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        return;
      }

      // select
      if (prefs.tool === "select") {
        var cur = sel(pg);
        if (cur) {
          var b = bbox(cur, pg.W, pg.H);
          if (pg.crop && pg.crop.active) {
            var hs = handlesOf(b);
            for (var h = 0; h < hs.length; h++) {
              if (Math.hypot(x - hs[h].x, y - hs[h].y) <= HANDLE * pg.W / 500) {
                snapshot(pg);
                drag = { mode: "crop", idx: pg.sel, corner: hs[h].n, start: pt, base: JSON.stringify(pg.items), orig: { sx: cur.sx || 0, sy: cur.sy || 0, sw: cur.sw == null ? 1 : cur.sw, sh: cur.sh == null ? 1 : cur.sh } };
                try { cv.setPointerCapture(e.pointerId); } catch (err) {}
                return;
              }
            }
          }
          var hs2 = handlesOf(b);
          for (var h2 = 0; h2 < hs2.length; h2++) {
            if (Math.hypot(x - hs2[h2].x, y - hs2[h2].y) <= HANDLE * pg.W / 500) {
              snapshot(pg);
              drag = { mode: "resize", idx: pg.sel, corner: hs2[h2].n, box: b, start: pt, base: JSON.stringify(pg.items) };
              try { cv.setPointerCapture(e.pointerId); } catch (err) {}
              return;
            }
          }
        }
        var idx = hitItem(pg, x, y);
        if (idx >= 0) { beginMove(e, idx); return; }
        pg.sel = null;
        pg.crop = null;
        drawAll(pg);
        refresh();
        return;
      }

      // freehand
      if (prefs.tool === "pen" || prefs.tool === "hi") {
        snapshot(pg);
        drag = { mode: "draw" };
        pg.temp = { k: prefs.tool, c: prefs.color, w: prefs.width, p: [pt] };
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        drawAll(pg);
        return;
      }

      // shapes
      if (SHAPES.some(function (s) { return s[0] === prefs.tool; })) {
        snapshot(pg);
        drag = { mode: "shape" };
        pg.temp = { k: prefs.tool, c: prefs.color, w: prefs.tool === "strike" ? Math.max(3, prefs.width) : prefs.width, x1: pt[0], y1: pt[1], x2: pt[0], y2: pt[1] };
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        drawAll(pg);
        return;
      }
    }, { passive: false });

    cv.addEventListener("pointermove", function (e) {
      if (!drag) return;
      if (prefs.penOnly && e.pointerType !== "pen") return;
      var pt = pos(pg, e);
      if (drag.mode === "erase") {
        var i = hitItem(pg, pt[0] * pg.W, pt[1] * pg.H);
        if (i >= 0) { pg.items.splice(i, 1); pg.sel = null; saveItems(pg); drawAll(pg); }
        return;
      }
      if (drag.mode === "draw") {
        var events = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
        if (!events || !events.length) events = [e];
        for (var j = 0; j < events.length; j++) pg.temp.p.push(pos(pg, events[j]));
        drawAll(pg);
        return;
      }
      if (drag.mode === "shape") {
        pg.temp.x2 = pt[0]; pg.temp.y2 = pt[1];
        drawAll(pg);
        return;
      }
      if (drag.mode === "move") {
        pg.items = JSON.parse(drag.base);
        var it = pg.items[drag.idx];
        if (!it) return;
        translate(it, pt[0] - drag.startPt[0], pt[1] - drag.startPt[1]);
        drag.moved = true;
        drawAll(pg);
        return;
      }
      if (drag.mode === "resize") {
        var b = drag.box;
        var nb = { x: b.x, y: b.y, w: b.w, h: b.h };
        var x = pt[0] * pg.W, y = pt[1] * pg.H;
        if (drag.corner.indexOf("w") >= 0) { nb.w = Math.max(8, b.x + b.w - x); nb.x = x; }
        if (drag.corner.indexOf("e") >= 0) { nb.w = Math.max(8, x - b.x); }
        if (drag.corner.indexOf("n") >= 0) { nb.h = Math.max(8, b.y + b.h - y); nb.y = y; }
        if (drag.corner.indexOf("s") >= 0) { nb.h = Math.max(8, y - b.y); }
        pg.items = JSON.parse(drag.base);
        var orig = pg.items[drag.idx];
        if (orig) scaleTo(orig, b, nb, pg.W, pg.H);
        drawAll(pg);
        return;
      }
      if (drag.mode === "crop") {
        pg.items = JSON.parse(drag.base);
        var im = pg.items[drag.idx];
        if (!im) return;
        var dx = pt[0] - drag.start[0], dy = pt[1] - drag.start[1];
        var o = drag.orig;
        var sw = o.sw, sh = o.sh, sx = o.sx, sy = o.sy;
        var fx = Math.max(-0.9, Math.min(0.9, dx));
        var fy = Math.max(-0.9, Math.min(0.9, dy));
        if (drag.corner.indexOf("w") >= 0) { sx = Math.min(o.sx + o.sw - 0.05, Math.max(0, o.sx + fx)); sw = o.sw - (sx - o.sx); }
        if (drag.corner.indexOf("e") >= 0) { sw = Math.max(0.05, o.sw - fx); }
        if (drag.corner.indexOf("n") >= 0) { sy = Math.min(o.sy + o.sh - 0.05, Math.max(0, o.sy + fy)); sh = o.sh - (sy - o.sy); }
        if (drag.corner.indexOf("s") >= 0) { sh = Math.max(0.05, o.sh - fy); }
        im.sx = sx; im.sy = sy; im.sw = sw; im.sh = sh;
        drawAll(pg);
        return;
      }
    }, { passive: false });

    function end() {
      if (!drag) return;
      var pgx = pg;
      if (drag.mode === "draw" && pgx.temp) {
        if (pgx.temp.p.length) pgx.items.push(pgx.temp);
        pgx.temp = null;
        saveItems(pgx);
      } else if (drag.mode === "shape" && pgx.temp) {
        var t = pgx.temp;
        if (Math.abs(t.x2 - t.x1) > 0.004 || Math.abs(t.y2 - t.y1) > 0.004) {
          pgx.items.push(t);
          pgx.sel = pgx.items.length - 1;
        }
        pgx.temp = null;
        saveItems(pgx);
        prefs.tool = "select";
        savePrefs();
      } else if (drag.mode === "move") {
        if (!drag.moved) pgx.undo.pop();
        saveItems(pgx);
      } else if (drag.mode === "resize" || drag.mode === "crop") {
        saveItems(pgx);
      } else if (drag.mode === "erase") {
        saveItems(pgx);
      }
      drag = null;
      drawAll(pgx);
      refresh();
    }
    cv.addEventListener("pointerup", end);
    cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", function (e) {
      if (cv.hasPointerCapture && cv.hasPointerCapture(e.pointerId)) return;
      end();
    });
  }

  function setupPage(sheet, slug, n) {
    var img = sheet.querySelector("img");
    var canvas = sheet.querySelector(".ink__canvas");
    var wrap = sheet.querySelector(".ink");
    if (!img || !canvas || !wrap) return null;
    var pg = {
      n: n, sheet: sheet, img: img, canvas: canvas, wrap: wrap,
      ctx: canvas.getContext("2d"), items: loadItems(slug, n),
      undo: [], redo: [], W: 1000, H: 1400, sel: null, temp: null, crop: null, imgs: {}
    };
    function size() {
      var w = img.naturalWidth || 1000, h = img.naturalHeight || 1400;
      pg.W = w; pg.H = h;
      canvas.width = w; canvas.height = h;
      drawAll(pg);
    }
    if (img.complete && img.naturalWidth) size();
    else img.addEventListener("load", size);
    attach(pg);
    return pg;
  }

  window.INK = {
    mount: function (slug, root) {
      var sheets = root.querySelectorAll("[data-pdfpage]");
      if (!sheets.length) return;
      var pages = [];
      Array.prototype.forEach.call(sheets, function (sh, idx) {
        var pg = setupPage(sh, slug, parseInt(sh.getAttribute("data-pdfpage"), 10) || (idx + 1));
        if (pg) pages.push(pg);
      });
      state = { slug: slug, pages: pages, active: 0 };
      buildBar(root);
      refresh();
    },
    unmount: function () { closeEditor(); state = null; bar = null; shell = null; itemBar = null; }
  };
})();
