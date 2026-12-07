/* BollyQuiz globe: a small spinning globe with a dot for every city where people have played.
   Plain JS, no libraries. Drop it on any page:

     <link rel="stylesheet" href="/assets/globe/globe.css">
     <div class="bq-globe" data-src="/assets/globe/places.json"></div>
     <script src="/assets/globe/globe.js" defer></script>

   Every .bq-globe on the page is set up when the page loads. Options are data attributes:
     data-src       the places file (default /assets/globe/places.json)
     data-land      the land outlines (default /assets/globe/land.json)
     data-caption   "false" hides the line under the globe
   Colours come from CSS variables, see globe.css. To refresh the dots see tools/make-globe-data.py.
   Drag to spin it. It pauses when scrolled out of view, and stays still for reduced motion. */
(function () {
  "use strict";
  var RAD = Math.PI / 180;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var landCache = {}, placeCache = {};

  function load(cache, url) {
    if (!cache[url]) cache[url] = fetch(url).then(function (r) { return r.json(); });
    return cache[url];
  }

  function Globe(el) {
    var self = this;
    this.el = el;
    this.lon = 78; this.lat = 18;       // start over India
    this.spin = reduce ? 0 : 0.12;      // degrees per frame
    this.drag = null; this.visible = true; this.raf = 0; this.hover = null;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "bq-globe__canvas";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "A globe with a dot on every city where people have played BollyQuiz");
    this.tip = document.createElement("div");
    this.tip.className = "bq-globe__tip"; this.tip.hidden = true;
    el.appendChild(this.canvas); el.appendChild(this.tip);
    this.ctx = this.canvas.getContext("2d");
    var landUrl = el.getAttribute("data-land") || "/assets/globe/land.json";
    var srcUrl = el.getAttribute("data-src") || "/assets/globe/places.json";
    Promise.all([load(landCache, landUrl), load(placeCache, srcUrl)]).then(function (res) {
      self.land = res[0]; self.places = res[1].places;
      self.caption(); self.bind(); self.resize(); self.start();
    }).catch(function () { el.hidden = true; });
  }

  Globe.prototype.caption = function () {
    if (this.el.getAttribute("data-caption") === "false") return;
    var countries = {}, p = this.places;
    p.forEach(function (d) { countries[d.country] = 1; });
    var cap = document.createElement("p");
    cap.className = "bq-globe__caption";
    cap.textContent = p.length + " cities in " + Object.keys(countries).length + " countries, and counting";
    this.el.appendChild(cap);
    var ul = document.createElement("ul"); ul.className = "bq-globe__list";
    p.slice(0, 12).forEach(function (d) { var li = document.createElement("li"); li.textContent = d.city; ul.appendChild(li); });
    this.el.appendChild(ul);
  };

  Globe.prototype.resize = function () {
    var w = this.canvas.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = w; this.canvas.width = w * dpr; this.canvas.height = w * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  };

  // lon/lat in degrees -> x, y (0..1 across the globe) and depth z (> 0 faces us)
  Globe.prototype.project = function (lon, lat) {
    var l = (lon - this.lon) * RAD, f = lat * RAD, f0 = this.lat * RAD;
    var cf = Math.cos(f);
    var x = cf * Math.sin(l);
    var y = Math.cos(f0) * Math.sin(f) - Math.sin(f0) * cf * Math.cos(l);
    var z = Math.sin(f0) * Math.sin(f) + Math.cos(f0) * cf * Math.cos(l);
    return { x: x, y: -y, z: z };
  };

  Globe.prototype.draw = function (t) {
    var ctx = this.ctx, s = this.size, r = s / 2 - 6, c = s / 2;
    if (!this.land) return;
    var css = getComputedStyle(this.el);
    var col = function (n, d) { return css.getPropertyValue(n).trim() || d; };
    ctx.clearRect(0, 0, s, s);
    // ocean
    var g = ctx.createRadialGradient(c - r * .35, c - r * .4, r * .1, c, c, r);
    g.addColorStop(0, col("--globe-ocean-hi", "#8a1a28")); g.addColorStop(1, col("--globe-ocean", "#6B0F1A"));
    ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fillStyle = g; ctx.fill();
    // land: points behind the edge are pushed onto the edge so the shapes stay closed
    var self = this;
    ctx.fillStyle = col("--globe-land", "#FBE6BF");
    ctx.beginPath();
    this.land.forEach(function (ring) {
      ring.forEach(function (pt, i) {
        var p = self.project(pt[0], pt[1]), x = p.x, y = p.y;
        if (p.z < 0) { var m = Math.hypot(x, y) || 1; x /= m; y /= m; }
        if (i) ctx.lineTo(c + x * r, c + y * r); else ctx.moveTo(c + x * r, c + y * r);
      });
      ctx.closePath();
    });
    ctx.fill();
    // cities
    var pulse = reduce ? 0 : ((t || 0) / 1800) % 1;
    this.dots = [];
    var dot = col("--globe-dot", "#FF5C93"), glow = col("--globe-glow", "#FFC2D6");
    this.places.forEach(function (d, i) {
      var p = self.project(d.lon, d.lat);
      if (p.z <= 0.02) return;
      var x = c + p.x * r, y = c + p.y * r, rad = 2.6 + Math.min(Math.sqrt(d.n), 4) * 1.1;
      self.dots.push({ x: x, y: y, r: rad, d: d });
      if (!reduce) {
        var ph = (pulse + i * 0.137) % 1;
        ctx.beginPath(); ctx.arc(x, y, rad + ph * 11, 0, 7);
        ctx.strokeStyle = glow; ctx.globalAlpha = (1 - ph) * 0.55 * p.z; ctx.lineWidth = 1.5; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fillStyle = dot; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
    });
    // rim
    ctx.beginPath(); ctx.arc(c, c, r, 0, 7);
    ctx.strokeStyle = col("--globe-rim", "#E9A23B"); ctx.lineWidth = 3; ctx.stroke();
  };

  Globe.prototype.frame = function (t) {
    if (!this.visible || document.hidden) { this.raf = 0; return; }
    if (!this.drag) this.lon += this.spin;
    this.draw(t);
    this.raf = requestAnimationFrame(this.frame.bind(this));
  };
  Globe.prototype.start = function () {
    if (reduce) { this.draw(); return; }
    if (!this.raf) this.raf = requestAnimationFrame(this.frame.bind(this));
  };

  Globe.prototype.bind = function () {
    var self = this, cv = this.canvas;
    window.addEventListener("resize", function () { self.resize(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { self.visible = e[0].isIntersecting; if (self.visible) self.start(); }).observe(cv);
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) self.start(); });
    cv.addEventListener("pointerdown", function (e) {
      self.drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); self.tip.hidden = true;
    });
    cv.addEventListener("pointermove", function (e) {
      if (self.drag) {
        self.lon -= (e.clientX - self.drag.x) * 0.4;
        self.lat = Math.max(-60, Math.min(60, self.lat + (e.clientY - self.drag.y) * 0.3));
        self.drag = { x: e.clientX, y: e.clientY };
        if (reduce) self.draw();
      } else self.showTip(e);
    });
    var end = function () { self.drag = null; };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", function () { self.tip.hidden = true; });
  };

  Globe.prototype.showTip = function (e) {
    var b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, hit = null, best = 1e9;
    (this.dots || []).forEach(function (d) {
      var dist = Math.hypot(d.x - x, d.y - y);
      if (dist < d.r + 8 && dist < best) { best = dist; hit = d; }
    });
    if (!hit) { this.tip.hidden = true; return; }
    this.tip.textContent = hit.d.city;
    this.tip.style.left = hit.x + "px"; this.tip.style.top = (hit.y - hit.r - 6) + "px";
    this.tip.hidden = false;
  };

  function init(root) {
    (root || document).querySelectorAll(".bq-globe:not([data-ready])").forEach(function (el) {
      el.setAttribute("data-ready", ""); new Globe(el);
    });
  }
  window.BQGlobe = { init: init };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(); });
  else init();
})();
