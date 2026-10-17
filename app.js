(function () {
  "use strict";
  var A = window.ARCHIVE;
  var mqMobile = window.matchMedia("(max-width:800px)");
  var reduce = window.matchMedia("(prefers-reduced-motion:reduce)").matches;

  /* ---------- data prep ---------- */
  function eraOf(y) { return y < 1890 ? "roots" : y < 2000 ? "archive" : "now"; }
  var ERA_NAME = { roots: "Roots", archive: "Modern", now: "Now" };
  var items = [];
  A.drawers.forEach(function (d) {
    A.items.filter(function (i) { return i.d === d.id && !i.hold; })
      .sort(function (a, b) { return a.y - b.y; })
      .forEach(function (i) { items.push(i); });
  });
  items.forEach(function (it, n) {
    it.no = "No. " + String(n + 1).padStart(4, "0");
    it.era = eraOf(it.y);
    it.src = it.kind === "text" ? null : "public/images/" + it.d + "/" + it.id + ".jpg";
  });
  var byId = {};
  items.forEach(function (i) { byId[i.id] = i; });

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* typographic fallback (also used for text objects) */
  function fallback(it) {
    var f = el("div", "fb" + (it.kind === "text" ? " text" : ""));
    var big = it.kind === "text" ? esc(it.title) : esc(it.year || "—");
    f.innerHTML = "<b>" + big + "</b><span>" + esc(it.no) + (it.place ? " / " + esc(it.place) : "") + (it.kind === "text" ? "" : "<br>" + esc(it.title)) + "</span>";
    return f;
  }
  function media(it, eager) {
    if (!it.src) return fallback(it);
    var img = new Image();
    img.alt = it.title + (it.year ? ", " + it.year : "");
    img.decoding = "async";
    if (!eager) img.loading = "lazy";
    img.onerror = function () { if (img.parentNode) img.parentNode.replaceChild(fallback(it), img); };
    img.src = it.src;
    return img;
  }

  /* ---------- era counts ---------- */
  ["roots", "archive", "now"].forEach(function (e) {
    var n = items.filter(function (i) { return i.era === e; }).length;
    document.getElementById("n" + e[0].toUpperCase() + e.slice(1)).textContent = n;
  });

  /* ---------- drawers: each one is an album spread ---------- */
  var drawersEl = document.getElementById("drawers");
  var albums = [];
  A.drawers.forEach(function (d, di) {
    var list = items.filter(function (i) { return i.d === d.id; });
    var yrs = list.map(function (i) { return Math.floor(i.y); });
    var span = list.length ? (Math.min.apply(null, yrs) >= 1000 && Math.min.apply(null, yrs) < 1500 ? "Ancient" : Math.min.apply(null, yrs)) + " – " + Math.max.apply(null, yrs) : "";
    var sec = el("section", "drawer");
    sec.id = d.id;
    sec.setAttribute("aria-labelledby", d.id + "H");
    sec.innerHTML =
      '<span class="ghost" aria-hidden="true">0' + (di + 1) + '</span>' +
      '<div class="d-head"><span class="d-num" aria-hidden="true">0' + (di + 1) + '</span>' +
      '<h2 id="' + d.id + 'H">' + d.name + "</h2><p>" + esc(d.line) + '</p>' +
      '<span class="mono d-meta">' + list.length + " objects<br>" + span + "</span></div>";
    var album = el("div", "album");
    list.forEach(function (it) {
      var b = el("button", "card");
      b.type = "button";
      b.dataset.id = it.id;
      b.dataset.era = it.era;
      b.dataset.ar = (it.w && it.h) ? (it.w / it.h).toFixed(4) : "0.8";
      b.setAttribute("aria-label", "Open " + it.title);
      var m = el("div", "c-media");
      m.appendChild(media(it, false));
      b.appendChild(m);
      var cap = el("div", "c-cap");
      cap.innerHTML = '<span class="mono c-no">' + it.no + " · " + esc(it.year) + '</span><span class="c-title">' + esc(it.title) + '</span>' + (it.place ? '<span class="mono c-pl">' + esc(it.place) + "</span>" : "");
      b.appendChild(cap);
      b.addEventListener("click", function () { openLabel(it.id); });
      album.appendChild(b);
    });
    var empty = el("p", "empty", "Nothing filed in this drawer for that era.");
    empty.hidden = true;
    sec.appendChild(album);
    sec.appendChild(empty);
    drawersEl.appendChild(sec);
    albums.push({ sec: sec, album: album });
  });

  /* balanced justified rows: rows fill the width, heights stay moderate so the page does not stretch */
  function layoutAlbum(o) {
    var all = Array.prototype.slice.call(o.album.querySelectorAll(".card"));
    all.forEach(function (c) { o.album.appendChild(c); });   // keep filtered-out cards alive before old rows are dropped
    o.album.querySelectorAll(".row").forEach(function (r) { r.remove(); });
    var cards = all.filter(function (c) { return !c.hidden; });
    var cs = getComputedStyle(o.album), Wc = Math.floor(o.album.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)), mob = Wc < 600, gap = mob ? 8 : 14;
    if (!Wc || !cards.length) return;
    var base = mob ? 150 : Wc < 1000 ? 210 : 235;
    var ars = cards.map(function (c) { return parseFloat(c.dataset.ar); });
    var total = ars.reduce(function (a, b) { return a + b; }, 0);
    var cap = mob ? window.innerHeight * 0.46 : 360;
    var R = Math.max(1, Math.min(cards.length, Math.round(base * 1.3 * total / Wc)));
    if (mob) R = Math.max(R, Math.ceil(cards.length / 2));
    var row = [], rs = 0, cum = 0, r = 0;
    function flush() {
      if (!row.length) return;
      var h = Math.min(cap, (Wc - gap * (row.length - 1)) / rs);
      if (mob && row.length === 1) h = Math.min(h, 230);
      var rowEl = el("div", "row");
      rowEl.style.gap = gap + "px";
      rowEl.style.justifyContent = "center";
      row.forEach(function (c) { c.style.width = (parseFloat(c.dataset.ar) * h).toFixed(1) + "px"; c.style.height = h.toFixed(1) + "px"; rowEl.appendChild(c); });
      o.album.appendChild(rowEl); row = []; rs = 0; r++;
    }
    cards.forEach(function (c, i) {
      row.push(c); rs += ars[i]; cum += ars[i];
      if (mob ? row.length >= 2 : (r < R - 1 && cum >= (r + 1) * total / R)) flush();
    });
    flush();
  }
  function layoutAll() { albums.forEach(layoutAlbum); if (window.ScrollTrigger) ScrollTrigger.refresh(); }
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(layoutAll, 120); });
  layoutAll();

  function visibleIds() {
    return items.map(function (i) { return i.id; });
  }

  /* ---------- timeline of every object ---------- */
  var tl = document.getElementById("timeline");
  if (tl) {
    items.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (it) {
      var li = el("li", "tl-" + it.era);
      var yr = String(it.year), m4 = yr.match(/\d{4}/), mc = yr.match(/(\d+)(st|nd|rd|th) century/i);
      var lab = m4 ? m4[0] : mc ? mc[1] + mc[2] + " c." : yr.split(",")[0];
      var b = el("button", "", '<i></i><span class="mono">' + esc(lab) + "</span>");
      b.type = "button";
      b.setAttribute("aria-label", it.year + ": " + it.title);
      b.title = it.title;
      b.addEventListener("click", function () { openLabel(it.id); });
      li.appendChild(b); tl.appendChild(li);
    });
  }

  /* ---------- credits ---------- */
  function creditHTML(it) {
    var L = A.lic[it.lic];
    var s = (it.lic === "own" ? "Text: written for ARCHIVE." : "Credit: " + esc(it.by) + ". ");
    if (it.lic !== "own") {
      s += L.u ? '<a href="' + L.u + '" target="_blank" rel="noopener">' + L.n + "</a>" : L.n;
      s += ". Resized for the web.";
    }
    if (it.link) s += ' <a href="' + it.link.href + '" target="_blank" rel="noopener">' + it.link.label + "</a>";
    return s;
  }
  var cl = document.getElementById("creditList");
  var stackEl = document.getElementById("stack"), pop = document.getElementById("pop");
  var credited = items.filter(function (i) { return i.lic !== "own"; });
  var rowBtns = {}, pages = {}, pageList = [], idxOf = {}, activeId = null;
  credited.forEach(function (it, n) {
    var L = A.lic[it.lic];
    var li = el("li");
    var rb = el("button", "cr-row", '<span class="mono">' + it.no.replace("No. ", "No.") + "</span><div>" + esc(it.title) +
      "<small>" + esc(it.by) + " · " + L.n + " · resized</small></div>");
    rb.type = "button";
    rb.addEventListener("click", function () { activate(it.id); });
    rb.addEventListener("mouseenter", function () { if (pages[it.id]) { pages[it.id].classList.add("hot"); spread(idxOf[it.id]); } });
    rb.addEventListener("mouseleave", function () { if (pages[it.id]) { pages[it.id].classList.remove("hot"); spread(activeId ? idxOf[activeId] : null); } });
    li.appendChild(rb); cl.appendChild(li); rowBtns[it.id] = rb;
    if (it.src) {
      var pg = el("button", "pg");
      pg.type = "button"; pg.style.setProperty("--i", n); pg.style.setProperty("--d", (n / Math.max(1, credited.length - 1)).toFixed(3));
      pg.setAttribute("aria-label", "Pull out " + it.title);
      pg.appendChild(media(it, false));
      pg.addEventListener("click", function () { activate(it.id); });
      pg.addEventListener("mouseenter", function () { spread(idxOf[it.id]); });
      pg.addEventListener("mouseleave", function () { spread(activeId ? idxOf[activeId] : null); });
      pg.addEventListener("focus", function () { spread(idxOf[it.id]); });
      stackEl.appendChild(pg); pages[it.id] = pg; idxOf[it.id] = pageList.length; pageList.push(pg);
    }
  });
  stackEl.style.setProperty("--n", credited.length);
  /* the front pages slide down so the one you point at shows half of itself */
  function spread(h) {
    var rev = (stackEl.clientWidth / 1.6) * 0.5;
    pageList.forEach(function (p, i) { p.style.setProperty("--shift", (h != null && i > h ? rev : 0).toFixed(0) + "px"); });
  }
  function sizeStack() {
    var colH = stackEl.parentNode.parentNode.clientHeight, cardH = stackEl.clientWidth / 1.6;
    var peek = Math.max(8, Math.min(26, (colH * 0.94 - cardH * 1.5) / Math.max(1, pageList.length - 1)));
    stackEl.style.setProperty("--peek", peek.toFixed(1) + "px");
  }
  sizeStack(); window.addEventListener("resize", sizeStack);
  function activate(id) {
    var it = byId[id];
    activeId = id; spread(idxOf[id]);
    Object.keys(pages).forEach(function (k) { pages[k].classList.toggle("on", k === id); });
    Object.keys(rowBtns).forEach(function (k) { rowBtns[k].classList.toggle("on", k === id); });
    stackEl.parentNode.classList.add("has-active");
    var L = A.lic[it.lic];
    pop.innerHTML = '<div class="pop-img"></div><figcaption><span class="mono">' + it.no + " · " + esc(it.year) + "</span><b>" + esc(it.title) +
      "</b><small>" + esc(it.by) + " · " + L.n + '</small><span class="pop-btns"><button type="button" class="pop-open">Open the label</button><button type="button" class="pop-x">Put back</button></span></figcaption>';
    pop.querySelector(".pop-img").appendChild(media(it, true));
    pop.hidden = false;
    if (window.innerWidth <= 900) stackEl.parentNode.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    pop.classList.remove("in"); void pop.offsetWidth; pop.classList.add("in");
    pop.querySelector(".pop-open").addEventListener("click", function () { openLabel(id); });
    pop.querySelector(".pop-x").addEventListener("click", deactivate);
  }
  function deactivate() {
    activeId = null; pop.hidden = true; spread(null);
    stackEl.parentNode.classList.remove("has-active");
    Object.keys(pages).forEach(function (k) { pages[k].classList.remove("on"); });
    Object.keys(rowBtns).forEach(function (k) { rowBtns[k].classList.remove("on"); });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && activeId && !dlg.open) deactivate(); });

  /* ---------- museum label dialog ---------- */
  var dlg = document.getElementById("label");
  var cur = null;
  function fill(id) {
    var it = byId[id];
    cur = id;
    var m = document.getElementById("lMedia");
    m.innerHTML = "";
    var node = media(it, true);
    m.appendChild(node);
    document.getElementById("lNo").textContent = it.no + " / " + A.drawers.filter(function (d) { return d.id === it.d; })[0].name;
    document.getElementById("lTitle").textContent = it.title;
    document.getElementById("lYear").textContent = it.year || "Undated";
    document.getElementById("lPlace").textContent = it.place || "";
    document.getElementById("lPlaceRow").style.display = it.place ? "" : "none";
    document.getElementById("lEra").textContent = ERA_NAME[it.era];
    document.getElementById("lText").textContent = it.text;
    document.getElementById("lCredit").innerHTML = creditHTML(it);
    var ids = visibleIds(), pos = ids.indexOf(id) + 1;
    document.getElementById("lCount").textContent = "Object " + String(pos).padStart(2, "0") + " of " + String(ids.length).padStart(2, "0");
    var tags = [A.drawers.filter(function (d) { return d.id === it.d; })[0].name, ERA_NAME[it.era]];
    if (it.place) tags.push(it.place);
    tags.push(A.lic[it.lic].n);
    document.getElementById("lTags").innerHTML = tags.map(function (t) { return "<span>" + esc(t) + "</span>"; }).join("");
  }
  function openLabel(id) {
    fill(id);
    if (!dlg.open) dlg.showModal();
    document.documentElement.style.overflow = "hidden";
  }
  function step(dir) {
    var ids = visibleIds();
    var i = ids.indexOf(cur);
    if (i < 0) i = 0;
    fill(ids[(i + dir + ids.length) % ids.length]);
  }
  document.getElementById("lPrev").addEventListener("click", function () { step(-1); });
  document.getElementById("lNext").addEventListener("click", function () { step(1); });
  document.getElementById("lClose").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", function () { document.documentElement.style.overflow = ""; });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  });

  /* ---------- drawer anchors land on the true layout position ---------- */
  var DRAWER_IDS = ["photography", "music", "fashion", "design"];
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1), t = document.getElementById(id);
    if (!t || DRAWER_IDS.indexOf(id) < 0) return;
    e.preventDefault();
    var y = 0, n = t;
    while (n) { y += n.offsetTop; n = n.offsetParent; }
    window.scrollTo({ top: Math.max(0, y - 100), behavior: reduce ? "auto" : "smooth" });
    if (history.replaceState) history.replaceState(null, "", "#" + id);
    t.setAttribute("tabindex", "-1"); t.focus({ preventScroll: true });
  });

  /* ---------- room counter steps aside at the footer ---------- */
  var footEl = document.querySelector(".foot");
  if (footEl && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { document.body.classList.toggle("at-foot", es[0].isIntersecting); }).observe(footEl);
  }

  /* ---------- footer wordmark fills the page width ---------- */
  var fw = document.querySelector(".foot-word");
  function fitFoot() {
    if (!fw || !fw.firstElementChild) return;
    fw.style.fontSize = "100px";
    var w = fw.firstElementChild.getBoundingClientRect().width, av = fw.clientWidth;
    if (w > 0 && av > 0) fw.style.fontSize = Math.min(av / w * 100, 600) + "px";
  }
  fitFoot();
  window.addEventListener("resize", fitFoot);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitFoot);

  /* ---------- entrance ---------- */
  var intro = document.getElementById("intro"), timers = [];
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function endIntro() {
    if (!intro || !intro.parentNode) return;
    document.documentElement.classList.remove("has-intro");
    try { sessionStorage.setItem("archive-intro", "1"); } catch (e) {}
    intro.parentNode.removeChild(intro);
  }
  if (intro) {
    if (!document.documentElement.classList.contains("has-intro")) {
      intro.parentNode.removeChild(intro);
    } else {
      requestAnimationFrame(function () { intro.classList.add("draw"); });
      later(function () { intro.classList.add("crack"); }, 1250);
      later(function () { intro.classList.add("open"); }, 1600);
      later(endIntro, 3000);
      var skip = function () {
        timers.forEach(clearTimeout);
        intro.classList.add("fast", "open");
        later(endIntro, 450);
      };
      document.getElementById("introSkip").addEventListener("click", skip);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") skip(); });
    }
  }

  /* ---------- theme toggle ---------- */
  var root = document.documentElement, tb = document.getElementById("themeBtn"), tmeta = document.querySelector('meta[name="theme-color"]');
  function applyTheme(t, save) {
    root.setAttribute("data-theme", t);
    if (tmeta) tmeta.setAttribute("content", t === "light" ? "#eef0f2" : "#101214");
    if (tb) {
      tb.setAttribute("aria-pressed", t === "light" ? "true" : "false");
      tb.setAttribute("aria-label", t === "light" ? "Switch to dark theme" : "Switch to light theme");
    }
    if (save) { try { localStorage.setItem("archive-theme", t); } catch (e) {} }
  }
  applyTheme(root.getAttribute("data-theme") === "light" ? "light" : "dark", false);
  if (tb) tb.addEventListener("click", function () {
    applyTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light", true);
    if (reduce && typeof draw === "function") draw(0);
  });

  /* ---------- share ---------- */
  var sb = document.getElementById("shareBtn");
  if (sb) sb.addEventListener("click", function () {
    var d = { title: "ARCHIVE", text: "A digital museum of Nigeria's creative history.", url: location.href.split("#")[0] };
    if (navigator.share) { navigator.share(d).catch(function () {}); }
    else if (navigator.clipboard) {
      navigator.clipboard.writeText(d.url).then(function () {
        sb.textContent = "Link copied";
        setTimeout(function () { sb.textContent = "Share ARCHIVE"; }, 2200);
      }, function () {});
    }
  });

  /* ---------- links that go back to the very top ---------- */
  document.querySelectorAll('a[href="#top"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  });

  /* ---------- section links: re-aim while images load so they land exactly ---------- */
  function goTo(el) {
    var off = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, tries = 0;
    (function step() {
      var d = el.getBoundingClientRect().top - off;
      if (Math.abs(d) > 6 && tries < 5) {
        window.scrollBy({ top: d, behavior: tries === 0 && !reduce ? "smooth" : "auto" });
        tries++; setTimeout(step, tries === 1 ? 900 : 300);
      }
    })();
  }
  document.querySelectorAll('#nav a[href^="#"], .skip').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var el = document.querySelector(a.getAttribute("href"));
      if (!el) return;
      e.preventDefault(); goTo(el);
    });
  });

  /* ---------- menu (phones) ---------- */
  var top = document.getElementById("top");
  var mb = document.getElementById("menuBtn");
  mb.addEventListener("click", function () {
    var o = top.classList.toggle("open");
    mb.setAttribute("aria-expanded", o);
    mb.textContent = o ? "Close" : "Menu";
  });
  document.querySelectorAll("#nav a").forEach(function (a) {
    a.addEventListener("click", function () { top.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); mb.textContent = "Menu"; });
  });

  /* ---------- hero wall ---------- */
  var wall = document.getElementById("wall");
  var pool = items.filter(function (i) { return i.src; });
  var order = [];
  var groups = A.drawers.map(function (d) { return pool.filter(function (i) { return i.d === d.id; }); });
  var k = 0;
  while (order.length < pool.length) {
    groups.forEach(function (g) { if (g[k]) order.push(g[k]); });
    k++;
  }
  var tiles = order.map(function (it) {
    var b = el("button", "tile");
    b.type = "button";
    b.setAttribute("aria-label", "Open " + it.title);
    b.appendChild(media(it, true));
    b.addEventListener("click", function () { openLabel(it.id); });
    wall.appendChild(b);
    return b;
  });

  var stage = document.getElementById("stage");
  var hero = document.getElementById("hero");
  var wordmark = document.getElementById("wordmark");
  var claim = document.getElementById("claim");
  var cue = document.getElementById("cue");
  var note = document.querySelector(".hero-note");
  var W = 0, H = 0, geo = [], act = [];

  function makePlan(n, mob) {
    var rnd = (function (s) { return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; })(7);
    var plan = [];
    for (var i = 0; i < n; i++) {
      var p;
      if (mob) { // phones: tiles settle in a band above and below the headline
        var top = i % 2 === 0, col = (i >> 1) / Math.max(1, Math.ceil(n / 2) - 1);
        p = { fx: 0.12 + col * 0.76 + (rnd() - .5) * 0.06, fy: top ? 0.08 + rnd() * 0.16 : 0.78 + rnd() * 0.14, size: 0.17 + rnd() * 0.08, rot: (rnd() - .5) * 18 };
      } else {
        var left = i % 2 === 0, band = Math.floor(i / 2) / Math.ceil(n / 2), edge = i % 6 >= 4, fx, fy;
        if (edge) { fx = 0.12 + rnd() * 0.76; fy = (i % 12 >= 8) ? 0.07 + rnd() * 0.06 : 0.86 + rnd() * 0.08; }
        else { fx = left ? 0.05 + rnd() * 0.2 : 0.75 + rnd() * 0.2; fy = 0.12 + band * 0.78 + (rnd() - .5) * 0.06; }
        p = { fx: fx, fy: fy, size: 0.1 + rnd() * 0.08, rot: (rnd() - 0.5) * 16 };
      }
      plan.push(p);
    }
    return plan;
  }

  function layout() {
    var mob = mqMobile.matches;
    W = stage.clientWidth; H = stage.clientHeight;
    act = mob ? tiles.slice(0, 12) : tiles;
    tiles.forEach(function (t) { t.style.display = act.indexOf(t) < 0 ? "none" : ""; });
    var n = act.length;
    var cols = mob ? 3 : (n % 5 === 0 ? 5 : n % 4 === 0 ? 4 : 6);
    var rows = Math.ceil(n / cols);
    var vmin = Math.min(W, H);
    var wmH = wordmark.getBoundingClientRect().height, topPad = mob ? 112 : 124;
    var availH = H - topPad - wmH - H * 0.07 - 20;
    var gap = 6;
    var s = Math.min(mob ? W / 4.4 : W / 9.5, (availH - gap * (rows - 1)) / rows);
    var gw = cols * s + (cols - 1) * gap, gh = rows * s + (rows - 1) * gap;
    var x0 = (W - gw) / 2, y0 = topPad + Math.max(0, (availH - gh) / 2);
    var plan = makePlan(n, mob);
    geo = act.map(function (t, i) {
      var p = plan[i];
      var E = Math.round(mob ? p.size * W : p.size * Math.max(vmin, W * 0.5));
      t.style.width = E + "px"; t.style.height = E + "px";
      return { E: E, sx: x0 + (i % cols) * (s + gap) + s / 2, sy: y0 + Math.floor(i / cols) * (s + gap) + s / 2, ex: p.fx * W, ey: p.fy * H, k0: s / E, rot: p.rot };
    });
    lastP = -1; render();
  }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  var lastP = -1;
  function render() {
    if (reduce) {
      tiles.forEach(function (t, i) { t.style.transform = ""; });
      return;
    }
    var r = hero.getBoundingClientRect();
    var p = clamp(-r.top / (hero.offsetHeight - H));
    if (p === lastP) return;
    lastP = p;
    var e = ease(clamp((p - 0.03) / 0.5));        // 1) the wall scatters
    var d = ease(clamp((p - 0.68) / 0.3));        // 2) you dive through it
    for (var i = 0; i < act.length; i++) {
      var g = geo[i];
      var x = g.sx + (g.ex - g.sx) * e, y = g.sy + (g.ey - g.sy) * e;
      var sc = g.k0 + (1 - g.k0) * e;
      x += (x - W / 2) * d * 2.4; y += (y - H / 2) * d * 2.4; sc *= 1 + d * 3;
      var t = act[i];
      t.style.transform = "translate3d(" + (x - g.E / 2).toFixed(1) + "px," + (y - g.E / 2).toFixed(1) + "px,0) scale(" + sc.toFixed(3) + ") rotate(" + (g.rot * e).toFixed(2) + "deg)";
      t.style.opacity = clamp(1 - d * 1.2).toFixed(2);
      t.style.pointerEvents = d > 0.5 ? "none" : "";
    }
    wordmark.style.opacity = clamp(1 - p / 0.28);
    wordmark.style.transform = "translateY(" + (p * 60).toFixed(1) + "px) scale(" + (1 + p * 0.5).toFixed(3) + ")";
    note.style.opacity = clamp(1 - p / 0.15);
    cue.style.opacity = clamp(1 - p / 0.08);
    var ci = clamp((p - 0.42) / 0.18) * (1 - clamp((p - 0.78) / 0.16));
    claim.style.opacity = ci.toFixed(3);
    claim.style.transform = "translate(-50%,-50%) scale(" + (0.9 + p * 0.1 + d * 5).toFixed(3) + ")";
    claim.style.filter = d > 0.05 ? "blur(" + (d * 10).toFixed(1) + "px)" : "";
  }
  window.addEventListener("resize", layout);
  mqMobile.addEventListener && mqMobile.addEventListener("change", layout);

  /* ---------- the tunnel behind everything: rooms rushing past as you scroll ---------- */
  var cv = document.getElementById("tunnel"), cx = cv.getContext("2d"), dpr = Math.min(window.devicePixelRatio || 1, 2);
  var VW = 0, VH = 0;
  function sizeCanvas() { VW = window.innerWidth; VH = window.innerHeight; cv.width = VW * dpr; cv.height = VH * dpr; }
  sizeCanvas(); window.addEventListener("resize", sizeCanvas);
  var dust = [], seed = 11;
  function rr() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  for (var q = 0; q < 70; q++) dust.push({ a: rr() * 6.2832, u0: rr(), sp: 0.6 + rr() * 1.2, sz: 0.5 + rr() * 1.1, g: rr() > 0.82 });
  function draw(ts) {
    var off = window.scrollY / (VH * 2.4) + (reduce ? 0 : ts * 0.000018);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, VW, VH);
    var light = document.documentElement.getAttribute("data-theme") === "light";
    var cxm = VW / 2, cym = VH / 2, i;
    var maxR = Math.hypot(VW, VH) / 2;
    for (i = 0; i < dust.length; i++) {
      var d0 = dust[i], uu = (((d0.u0 + off * d0.sp) % 1) + 1) % 1, r = Math.pow(uu, 1.9) * maxR;
      cx.fillStyle = (d0.g ? (light ? "rgba(11,122,67," : "rgba(47,191,113,") : (light ? "rgba(20,23,26," : "rgba(236,230,216,")) + (Math.sin(Math.PI * uu) * 0.55).toFixed(3) + ")";
      cx.beginPath(); cx.arc(cxm + Math.cos(d0.a) * r, cym + Math.sin(d0.a) * r, d0.sz * (0.4 + uu * 1.8), 0, 6.2832); cx.fill();
    }
  }
  function frame(ts) { draw(ts); if (!reduce) requestAnimationFrame(frame); }
  requestAnimationFrame(frame);

  /* ---------- room counter ---------- */
  var rooms = [["#hero", "Entrance"], [".manifesto", "Foyer"], ["#photography", "Room 01 · Photography"], ["#music", "Room 02 · Music"], ["#fashion", "Room 03 · Fashion"], ["#design", "Room 04 · Design"], [".closing", "Exit"], ["#credits", "Credits"]]
    .map(function (r) { return { el: document.querySelector(r[0]), name: r[1] }; });
  var hudRoom = document.getElementById("hudRoom"), hudBar = document.getElementById("hudBar"), curRoom = "";
  function onScroll() {
    requestAnimationFrame(render);
    var y = window.innerHeight * 0.5, name = rooms[0].name;
    rooms.forEach(function (r) { if (r.el.getBoundingClientRect().top < y) name = r.name; });
    if (name !== curRoom) { curRoom = name; hudRoom.textContent = name; }
    var max = document.documentElement.scrollHeight - window.innerHeight;
    hudBar.style.width = (100 * clamp(window.scrollY / max)).toFixed(1) + "%";
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  layout(); onScroll();

  /* ---------- motion: every section is a deeper room (content stays visible if GSAP fails) ---------- */
  document.querySelectorAll(".manifesto,.drawer,.closing,.credits").forEach(function (n) { n.classList.add("depth"); });
  if (window.gsap && !reduce) {
    gsap.from(".wordmark span", { yPercent: 40, opacity: 0, filter: "blur(14px)", duration: 1.3, ease: "expo.out", delay: .2 });
    gsap.from(".tile", { opacity: 0, filter: "blur(10px)", duration: 1.1, stagger: .04, ease: "expo.out", delay: .1, clearProps: "filter" });
    gsap.from(".hero-note,.top,.hud", { opacity: 0, duration: 1, delay: .9 });
    if (window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      var soft = mqMobile.matches ? "none" : null;
      document.querySelectorAll(".depth").forEach(function (sec) {
        gsap.fromTo(sec, { scale: .82, opacity: 0, filter: soft || "blur(12px)" },
          { scale: 1, opacity: 1, filter: soft || "blur(0px)", ease: "none", immediateRender: true,
            scrollTrigger: { trigger: sec, start: "top 100%", end: "top 50%", scrub: .6 } });
        gsap.to(sec, { scale: 1.14, opacity: 0, filter: soft || "blur(10px)", ease: "none", immediateRender: false,
          scrollTrigger: { trigger: sec, start: "bottom 48%", end: "bottom -8%", scrub: .6 } });
      });
      document.querySelectorAll(".drawer").forEach(function (sec) {
        sec.querySelectorAll(".card").forEach(function (c, ci) {
          gsap.from(c, { y: 70, opacity: 0, scale: .94, duration: 1.1, delay: (ci % 3) * .08, ease: "expo.out", clearProps: "transform,opacity",
            scrollTrigger: { trigger: c, start: "top 92%", once: true } });
          var img = c.querySelector("img");
          if (img) gsap.fromTo(img, { yPercent: -7, scale: 1.14 }, { yPercent: 7, scale: 1.14, ease: "none",
            scrollTrigger: { trigger: c, start: "top bottom", end: "bottom top", scrub: true } });
        });
        var gh = sec.querySelector(".ghost");
        if (gh) gsap.fromTo(gh, { yPercent: 25 }, { yPercent: -25, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: true } });
      });
      gsap.utils.toArray(".d-head h2").forEach(function (h) {
        gsap.from(h, { letterSpacing: "0.3em", opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: h, start: "top 85%", once: true } });
      });
    }
  }
})();
