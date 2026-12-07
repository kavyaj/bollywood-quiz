/* BollyQuiz globe: a small spinning globe with a dot for every city where people have played.
   Plain JS, no libraries. Drop it on any page:

     <link rel="stylesheet" href="/assets/globe/globe.css">
     <div class="bq-globe" data-src="/assets/globe/places.json"></div>
     <script src="/assets/globe/globe.js" defer></script>

   Every .bq-globe on the page is set up when the page loads. Options are data attributes:
     data-src       the places file (default /assets/globe/places.json)
     data-land      the land outlines (default /assets/globe/land.json)
     data-land-hi   sharper outlines, loaded the first time someone zooms (default /assets/globe/land-hi.json)
     data-caption   "false" hides the line under the globe
   Colours come from CSS variables, see globe.css. To refresh the dots see tools/make-globe-data.py.

   Drag to spin it. Zoom with the + and - buttons, a pinch, or by double-clicking a spot (it zooms in on that spot).
   It pauses when scrolled out of view, and stays still for reduced motion. */
(function () {
  "use strict";
  var RAD = Math.PI / 180, TAU = Math.PI * 2;
  var MAX_ZOOM = 5, HI_AT = 1.6;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var cache = {};

  function load(url) {
    if (!cache[url]) cache[url] = fetch(url).then(function (r) { return r.json(); });
    return cache[url];
  }

  /* Turn [lon, lat] rings into unit vectors on the sphere. Long edges are cut into short ones so they curve with the globe. */
  function prepare(rings) {
    return rings.map(function (ring) {
      var n = ring.length;
      if (n > 1 && ring[0][0] === ring[n - 1][0] && ring[0][1] === ring[n - 1][1]) n--;
      var v = [], i, a, b, k, steps, t, x, y, z, m;
      function vec(p) { var f = p[1] * RAD, l = p[0] * RAD, cf = Math.cos(f); return [cf * Math.cos(l), cf * Math.sin(l), Math.sin(f)]; }
      for (i = 0; i < n; i++) {
        a = vec(ring[i]); b = vec(ring[(i + 1) % n]); v.push(a[0], a[1], a[2]);
        steps = Math.ceil(Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / (3 * RAD));
        for (k = 1; k < steps; k++) {
          t = k / steps; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t; z = a[2] + (b[2] - a[2]) * t;
          m = Math.sqrt(x * x + y * y + z * z) || 1; v.push(x / m, y / m, z / m);
        }
      }
      var cx = 0, cy = 0, cz = 0, c = v.length / 3, j;
      for (i = 0; i < v.length; i += 3) { cx += v[i]; cy += v[i + 1]; cz += v[i + 2]; }
      m = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1; cx /= m; cy /= m; cz /= m;
      var rad = 0;
      for (i = 0; i < v.length; i += 3) rad = Math.max(rad, Math.acos(Math.max(-1, Math.min(1, v[i] * cx + v[i + 1] * cy + v[i + 2] * cz))));
      // Which way round the ring goes, seen from outside the sphere. The area it sweeps out against the north pole,
      // taken mod 4pi, is small when the land is on its left (counter-clockwise) and large when it is on its right.
      var area = 0, l1, f1, l2, f2, dl;
      for (i = 0; i < v.length; i += 3) {
        j = (i + 3) % v.length;
        l1 = Math.atan2(v[i + 1], v[i]); l2 = Math.atan2(v[j + 1], v[j]);
        f1 = v[i + 2]; f2 = v[j + 2];
        dl = l2 - l1; if (dl > Math.PI) dl -= TAU; else if (dl < -Math.PI) dl += TAU;
        area += dl * (1 - (f1 + f2) / 2);
      }
      area = ((area % (2 * TAU)) + 2 * TAU) % (2 * TAU);
      return { v: new Float32Array(v), n: c, c: [cx, cy, cz], rad: rad, ccw: area < TAU };
    });
  }

  function Globe(el) {
    var self = this;
    this.el = el;
    this.lon = 78; this.lat = 18; this.tLon = null; this.tLat = null;   // start over India
    this.zoom = 1; this.tZoom = 1;
    this.drag = null; this.pointers = {}; this.pinch = 0;
    this.visible = true; this.raf = 0; this.dots = [];
    this.view = new Float32Array(3);
    this.wrap = document.createElement("div"); this.wrap.className = "bq-globe__stage";
    this.canvas = document.createElement("canvas");
    this.canvas.className = "bq-globe__canvas";
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "A globe with a dot on every city where people have played BollyQuiz");
    this.tip = document.createElement("div"); this.tip.className = "bq-globe__tip"; this.tip.hidden = true;
    this.wrap.appendChild(this.canvas); this.wrap.appendChild(this.tip);
    this.wrap.appendChild(this.buttons());
    el.appendChild(this.wrap);
    this.ctx = this.canvas.getContext("2d");
    Promise.all([load(el.getAttribute("data-land") || "/assets/globe/land.json"), load(el.getAttribute("data-src") || "/assets/globe/places.json")]).then(function (res) {
      self.land = prepare(res[0]); self.places = res[1].places;
      self.caption(); self.bind(); self.resize(); self.start();
    }).catch(function () { el.hidden = true; });
  }

  Globe.prototype.buttons = function () {
    var self = this, box = document.createElement("div");
    box.className = "bq-globe__zoom";
    [["+", "Zoom in", 1.6], ["\u2212", "Zoom out", 1 / 1.6]].forEach(function (b) {
      var btn = document.createElement("button");
      btn.type = "button"; btn.textContent = b[0]; btn.setAttribute("aria-label", b[1]);
      btn.addEventListener("click", function () { self.zoomBy(b[2]); });
      box.appendChild(btn);
    });
    return box;
  };

  Globe.prototype.caption = function () {
    if (this.el.getAttribute("data-caption") === "false") return;
    var countries = {}, p = this.places;
    p.forEach(function (d) { countries[d.country] = 1; });
    var cap = document.createElement("p");
    cap.className = "bq-globe__caption";
    cap.textContent = p.length + " cities in " + Object.keys(countries).length + " countries, and counting";
    var hint = document.createElement("span"); hint.className = "bq-globe__hint";
    hint.textContent = window.matchMedia && window.matchMedia("(pointer: coarse)").matches ? "Tap a dot for the city. Drag to spin, pinch to zoom." : "Hover a dot for the city. Drag to spin, double-click to zoom.";
    cap.appendChild(hint);
    this.el.appendChild(cap);
    var ul = document.createElement("ul"); ul.className = "bq-globe__list";
    p.slice(0, 12).forEach(function (d) { var li = document.createElement("li"); li.textContent = d.city; ul.appendChild(li); });
    this.el.appendChild(ul);
  };

  Globe.prototype.resize = function () {
    var w = this.canvas.clientWidth, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!w) return;
    this.size = w; this.canvas.width = w * dpr; this.canvas.height = w * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.invalidate();
  };

  Globe.prototype.zoomBy = function (f) {
    this.tZoom = Math.max(1, Math.min(MAX_ZOOM, this.tZoom * f));
    if (this.tZoom > HI_AT) this.loadHi();
    this.invalidate();
  };

  Globe.prototype.loadHi = function () {
    var self = this;
    if (this.hi || this.hiLoading) return;
    this.hiLoading = true;
    load(this.el.getAttribute("data-land-hi") || "/assets/globe/land-hi.json").then(function (r) { self.hi = prepare(r); self.invalidate(); }).catch(function () {});
  };

  // the view as a rotation: x = east, y = north, z = towards us
  Globe.prototype.toView = function (X, Y, Z, out) {
    out[0] = this.sl0 * -X + this.cl0 * Y;
    var t = this.cl0 * X + this.sl0 * Y;
    out[1] = -this.sp0 * t + this.cp0 * Z;
    out[2] = this.cp0 * t + this.sp0 * Z;
  };

  Globe.prototype.draw = function () {
    if (!this.land) return;
    var ctx = this.ctx, s = this.size, c = s / 2, r = (s / 2 - 6) * this.zoom, self = this;
    var l0 = this.lon * RAD, p0 = this.lat * RAD;
    this.sl0 = Math.sin(l0); this.cl0 = Math.cos(l0); this.sp0 = Math.sin(p0); this.cp0 = Math.cos(p0);
    var css = getComputedStyle(this.el);
    var col = function (n, d) { return css.getPropertyValue(n).trim() || d; };
    ctx.clearRect(0, 0, s, s);

    var g = ctx.createRadialGradient(c - r * 0.35, c - r * 0.4, r * 0.1, c, c, r);
    g.addColorStop(0, col("--globe-ocean-hi", "#8E1B2B")); g.addColorStop(1, col("--globe-ocean", "#6B0F1A"));
    ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.fillStyle = g; ctx.fill();

    // land
    var rings = this.zoom > HI_AT && this.hi ? this.hi : this.land, tmp = [0, 0, 0];
    ctx.fillStyle = col("--globe-land", "#FBE6BF");
    ctx.beginPath();
    for (var i = 0; i < rings.length; i++) {
      var ring = rings[i];
      this.toView(ring.c[0], ring.c[1], ring.c[2], tmp);
      if (tmp[2] < -Math.sin(Math.min(ring.rad, Math.PI / 2))) continue;   // the whole ring is round the back
      if (this.zoom > 1.3) {                                              // zoomed in: skip rings that are off screen
        var reach = ring.rad * r + 4;
        var sx = c + tmp[0] * r, sy = c - tmp[1] * r;
        if (tmp[2] > 0 && (sx < -reach || sx > s + reach || sy < -reach || sy > s + reach) && ring.rad * r < s) continue;
      }
      this.ringPath(ctx, ring, c, r);
    }
    ctx.fill();

    // cities
    var dot = col("--globe-dot", "#FF5C93"), glow = col("--globe-glow", "#FFC2D6");
    var pulse = reduce ? 0 : (performance.now() / 1800) % 1, scale = 1 + (this.zoom - 1) * 0.25;
    this.dots = [];
    this.places.forEach(function (d, k) {
      var f = d.lat * RAD, l = d.lon * RAD, cf = Math.cos(f);
      self.toView(cf * Math.cos(l), cf * Math.sin(l), Math.sin(f), tmp);
      if (tmp[2] <= 0.02) return;
      var x = c + tmp[0] * r, y = c - tmp[1] * r;
      if (x < -20 || x > s + 20 || y < -20 || y > s + 20) return;
      var rad = (2.6 + Math.min(Math.sqrt(d.n), 4) * 1.1) * scale;
      self.dots.push({ x: x, y: y, r: rad, d: d });
      if (!reduce) {
        var ph = (pulse + k * 0.137) % 1;
        ctx.beginPath(); ctx.arc(x, y, rad + ph * 11, 0, TAU);
        ctx.strokeStyle = glow; ctx.globalAlpha = (1 - ph) * 0.55 * tmp[2]; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fillStyle = dot; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.stroke();
    });

    ctx.beginPath(); ctx.arc(c, c, r, 0, TAU);
    ctx.strokeStyle = col("--globe-rim", "#E9A23B"); ctx.lineWidth = 3; ctx.stroke();
  };

  /* Adds one ring to the path. The part that faces us is kept. Where the ring goes round the back, the outline
     follows the edge of the globe, so the shape stays closed and nothing stretches across the sphere. */
  Globe.prototype.ringPath = function (ctx, ring, c, r) {
    var n = ring.n, v = ring.v, vx = new Float32Array(n), vy = new Float32Array(n), vz = new Float32Array(n);
    var out = [0, 0, 0], inside = 0, i;
    for (i = 0; i < n; i++) {
      this.toView(v[i * 3], v[i * 3 + 1], v[i * 3 + 2], out);
      vx[i] = out[0]; vy[i] = out[1]; vz[i] = out[2]; if (out[2] >= 0) inside++;
    }
    if (!inside) return;
    var X = function (a) { return c + a * r; }, Y = function (a) { return c - a * r; };
    if (inside === n) {
      ctx.moveTo(X(vx[0]), Y(vy[0]));
      for (i = 1; i < n; i++) ctx.lineTo(X(vx[i]), Y(vy[i]));
      ctx.closePath(); return;
    }
    var edge = function (a, b) {          // where the edge a-b crosses the horizon
      var t = vz[a] / (vz[a] - vz[b]), x = vx[a] + (vx[b] - vx[a]) * t, y = vy[a] + (vy[b] - vy[a]) * t, m = Math.hypot(x, y) || 1;
      return [x / m, y / m];
    };
    var entries = [], exits = [], exitAt = {}, b;
    for (i = 0; i < n; i++) {
      b = (i + 1) % n;
      if (vz[i] < 0 && vz[b] >= 0) { var en = edge(i, b); entries.push({ at: b, p: en, ang: Math.atan2(en[1], en[0]), done: false }); }
      else if (vz[i] >= 0 && vz[b] < 0) { var ex = edge(i, b); exitAt[i] = exits.length; exits.push({ p: ex, ang: Math.atan2(ex[1], ex[0]), to: -1 }); }
    }
    // each exit joins the next entry round the edge of the globe, going the same way round as the ring
    var dir = ring.ccw ? 1 : -1;
    exits.forEach(function (e) {
      var best = 1e9;
      entries.forEach(function (en, k) {
        var d = (((en.ang - e.ang) * dir) % TAU + TAU) % TAU;
        if (d < best) { best = d; e.to = k; }
      });
    });
    var rim = function (from, to) {
      var a0 = from.ang, a1 = to.ang, a;
      if (ring.ccw) { while (a1 <= a0) a1 += TAU; for (a = a0 + 0.1; a < a1; a += 0.1) ctx.lineTo(X(Math.cos(a)), Y(Math.sin(a))); }
      else { while (a1 >= a0) a1 -= TAU; for (a = a0 - 0.1; a > a1; a -= 0.1) ctx.lineTo(X(Math.cos(a)), Y(Math.sin(a))); }
    };
    entries.forEach(function (first) {
      if (first.done) return;
      var cur = first, guard = 0;
      ctx.moveTo(X(first.p[0]), Y(first.p[1]));
      while (guard++ < 64) {
        cur.done = true;
        var k = cur.at, steps = 0;
        while (vz[k] >= 0 && steps++ < n) { ctx.lineTo(X(vx[k]), Y(vy[k])); k = (k + 1) % n; }
        var exit = exits[exitAt[(k + n - 1) % n]];
        if (!exit) break;
        ctx.lineTo(X(exit.p[0]), Y(exit.p[1]));
        var next = entries[exit.to];
        rim(exit, next);
        if (next === first || next.done) break;
        ctx.lineTo(X(next.p[0]), Y(next.p[1]));
        cur = next;
      }
      ctx.closePath();
    });
  };

  Globe.prototype.invalidate = function () { if (!this.raf && this.land) this.raf = requestAnimationFrame(this.frame.bind(this)); };

  Globe.prototype.frame = function () {
    this.raf = 0;
    if (!this.visible || document.hidden) return;
    var busy = false;
    if (Math.abs(this.tZoom - this.zoom) > 0.002) { this.zoom += (this.tZoom - this.zoom) * (reduce ? 1 : 0.16); busy = true; } else this.zoom = this.tZoom;
    if (this.tLon !== null) {
      var dl = ((this.tLon - this.lon + 540) % 360) - 180, dp = this.tLat - this.lat, k = reduce ? 1 : 0.14;
      this.lon += dl * k; this.lat += dp * k; busy = true;
      if (Math.abs(dl) < 0.05 && Math.abs(dp) < 0.05) { this.lon = this.tLon; this.lat = this.tLat; this.tLon = this.tLat = null; }
    }
    if (!reduce && !this.drag && this.tZoom <= 1.25 && this.tLon === null) this.lon += 0.12;
    this.draw();
    if (!reduce || busy) this.invalidate();
  };
  Globe.prototype.start = function () { this.invalidate(); };

  Globe.prototype.bind = function () {
    var self = this, cv = this.canvas;
    window.addEventListener("resize", function () { self.resize(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { self.visible = e[0].isIntersecting; if (self.visible) self.invalidate(); }).observe(cv);
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) self.invalidate(); });
    cv.addEventListener("pointerdown", function (e) {
      self.pointers[e.pointerId] = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
      cv.setPointerCapture(e.pointerId); self.tip.hidden = true; clearTimeout(self.tipTimer); self.tLon = self.tLat = null;
      var ids = Object.keys(self.pointers);
      if (ids.length === 2) self.pinch = self.span();
      self.drag = ids.length === 1 ? { x: e.clientX, y: e.clientY } : null;
    });
    cv.addEventListener("pointermove", function (e) {
      var p = self.pointers[e.pointerId];
      if (p) {
        p.x = e.clientX; p.y = e.clientY;
        if (Object.keys(self.pointers).length === 2) {
          var sp = self.span();
          if (self.pinch && sp) { self.tZoom = self.zoom = Math.max(1, Math.min(MAX_ZOOM, self.zoom * sp / self.pinch)); if (self.zoom > HI_AT) self.loadHi(); }
          self.pinch = sp; self.invalidate(); return;
        }
        if (self.drag) {
          self.lon -= (e.clientX - self.drag.x) * 0.4 / self.zoom;
          self.lat = Math.max(-70, Math.min(70, self.lat + (e.clientY - self.drag.y) * 0.3 / self.zoom));
          self.drag = { x: e.clientX, y: e.clientY }; self.invalidate();
        }
      } else self.showTip(e);
    });
    var end = function (e) {
      var p = self.pointers[e.pointerId];
      // a tap (finger or click that hardly moved) shows the city name; on a touch screen there is no hover
      if (e.type === "pointerup" && p && Object.keys(self.pointers).length === 1 && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 10) {
        self.showTip(e, e.pointerType === "mouse" ? 8 : 18);
        clearTimeout(self.tipTimer);
        if (!self.tip.hidden && e.pointerType !== "mouse") self.tipTimer = setTimeout(function () { self.tip.hidden = true; }, 3500);
      }
      delete self.pointers[e.pointerId]; self.drag = null; self.pinch = 0; self.invalidate();
    };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") self.tip.hidden = true; });
    cv.addEventListener("dblclick", function (e) { self.zoomTo(e); });
    cv.addEventListener("wheel", function (e) {
      if (!e.ctrlKey && !e.metaKey) return;                  // plain scrolling keeps scrolling the page
      e.preventDefault(); self.zoomBy(e.deltaY < 0 ? 1.25 : 0.8);
    }, { passive: false });
  };

  Globe.prototype.span = function () {
    var p = Object.keys(this.pointers).map(function (k) { return this.pointers[k]; }, this);
    return p.length === 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
  };

  // double-click: zoom in on the spot that was clicked
  Globe.prototype.zoomTo = function (e) {
    var b = this.canvas.getBoundingClientRect(), r = (this.size / 2 - 6) * this.zoom, c = this.size / 2;
    var x = (e.clientX - b.left - c) / r, y = -(e.clientY - b.top - c) / r, h = 1 - x * x - y * y;
    if (h <= 0) return;
    var z = Math.sqrt(h), t = this.cp0 * z - this.sp0 * y, Z = this.sp0 * z + this.cp0 * y;
    var X = this.cl0 * t - this.sl0 * x, Y = this.sl0 * t + this.cl0 * x;
    this.tLon = Math.atan2(Y, X) / RAD; this.tLat = Math.asin(Math.max(-1, Math.min(1, Z))) / RAD;
    this.zoomBy(this.tZoom >= MAX_ZOOM - 0.1 ? 1 / MAX_ZOOM : 2);
  };

  Globe.prototype.showTip = function (e, pad) {
    var b = this.canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, hit = null, best = 1e9;
    this.dots.forEach(function (d) {
      var dist = Math.hypot(d.x - x, d.y - y);
      if (dist < d.r + (pad || 8) && dist < best) { best = dist; hit = d; }
    });
    if (!hit) { this.tip.hidden = true; return; }
    this.tip.textContent = hit.d.city;
    this.tip.hidden = false;
    var half = this.tip.offsetWidth / 2;                    // keep the label inside the globe's box
    this.tip.style.left = Math.max(half, Math.min(this.size - half, hit.x)) + "px";
    this.tip.style.top = Math.max(this.tip.offsetHeight + 2, hit.y - hit.r - 6) + "px";
  };

  function init(root) {
    (root || document).querySelectorAll(".bq-globe:not([data-ready])").forEach(function (el) {
      el.setAttribute("data-ready", ""); api.all.push(new Globe(el));
    });
  }
  var api = window.BQGlobe = { init: init, all: [] };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(); });
  else init();
})();
