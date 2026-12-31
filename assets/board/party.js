/* Party plug-ins for the quiz board engine (/assets/board/board.js), made for Quiz 3, Paisa Vasool. Styles: /assets/board/party.css.
   Load it before board-ui.js. How a plug-in works is explained at the top of charades.js. Every cell also has points and answer.

   SHOWN ONE STEP AT A TIME (chain)
     chat      a family group. "group": "Mehra Family", "prompt": [{ "from": "Papa", "text": "..." }, { "note": "Papa removed Rahul" }]
     upi       a payment history. "prompt": [{ "what": "Mehndi", "how": "Paid", "sum": "₹5,000", "note": "...", "in": true }]
   SHOWN AT ONCE
     biodata   a marriage biodata. "prompt": [["Education", "Class topper"], ...]
     art       one or more drawings. "prompt": [{ "src": "assets/art/bat.svg", "label": "A hand-carved bat" }]
     lyric     "prompt": "Pehla nasha, pehla", with a blank for the next word. "audio" plays the clip
     step      a stick figure doing a dance step on a loop. "prompt": a name from STEPS below
   A RECORDING, OR THE HOST'S OWN VOICE
     voice     "style": "mummy" (a voice note) or "news" (a bulletin), "prompt": the script. With "audio" the clip plays and the
               script stays hidden. Without it the script shows, for the host to read out
   A PICTURE THAT GETS CLEARER
     blur      "prompt": an image. It takes 30 seconds to sharpen, and holds still while a team answers. A right answer is worth one and
               a half times the square at the start, falling to half of it
   THE WHOLE ROOM PLAYS (everyone)
     vote      "prompt": a claim, "truth": true or false. Every team that votes right wins the square; a wrong vote costs nothing
     number    "prompt": a question, "value": the number. The closest team wins the square, and a tie pays every closest team */
(function () {
  "use strict";

  let c = null;                                      // the engine's ctx, the same for every plug-in here
  const add = p => (window.BOARD_PLUGINS = window.BOARD_PLUGINS || []).push(Object.assign({ init(ctx) { c = ctx; } }, p));
  const el = sel => c.$(sel, c.qv);
  const calm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const latest = opts => {                           // the newest step slides in, and the list keeps it in view
    const all = [...c.qv.querySelectorAll("[data-i]:not([hidden])")], last = all[all.length - 1];
    if (opts.newClue && last) last.scrollIntoView({ block: "nearest" });
  };

  // ------------------------------------------------------------- chat
  add({
    promptType: "chat", chain: true, nextLabel: "Next message", shown: latest,
    body(cell, p) {
      const people = [...new Set(p.map(m => m.from).filter(Boolean))];
      return `<div class="pt-phone pt-chat">
          <div class="pt-bar"><i class="pt-face">👨‍👩‍👧‍👦</i><b>${c.esc(cell.group || "Family Group")}</b></div>
          <div class="pt-feed">${p.map((m, i) => m.note
            ? `<div class="pt-note" data-i="${i}">${c.esc(m.note)}</div>`
            : `<div class="pt-msg pt-p${people.indexOf(m.from) % 5}" data-i="${i}"><b>${c.esc(m.from)}</b><span>${c.esc(m.text)}</span></div>`).join("")}</div>
        </div>`;
    }
  });

  // -------------------------------------------------------------- upi
  add({
    promptType: "upi", chain: true, nextLabel: "Next payment", shown: latest,
    body(cell, p) {
      return `<div class="pt-phone pt-upi">
          <div class="pt-bar"><i class="pt-face">₹</i><b>Payment history</b></div>
          <div class="pt-feed">${p.map((m, i) => `<div class="pt-pay${m.in ? " in" : ""}" data-i="${i}">
              <i>${m.in ? "↓" : "↑"}</i>
              <span><b>${c.esc(m.what)}</b>${m.note ? `<em>“${c.esc(m.note)}”</em>` : ""}</span>
              <span class="pt-sum"><b>${c.esc(m.sum || "")}</b><small>${c.esc(m.how)}</small></span>
            </div>`).join("")}</div>
        </div>`;
    }
  });

  // ---------------------------------------------------------- biodata
  add({
    promptType: "biodata",
    body: (cell, p) => `<div class="pt-bio">
        <div class="pt-bio-head display">Biodata for marriage</div>
        <dl>${p.map(([k, v]) => `<div><dt>${c.esc(k)}</dt><dd>${c.esc(v)}</dd></div>`).join("")}</dl>
      </div>`
  });

  // -------------------------------------------------------------- art
  // A missing picture says which file it wants, like the engine's own image squares.
  const orMissing = (img, what) => img.addEventListener("error", () => {
    const box = document.createElement("div");
    box.className = "missing";
    box.innerHTML = `${what} not added yet<br><code>${c.esc(img.getAttribute("src"))}</code>`;
    img.replaceWith(box);
    c.fitQuestion();
  });
  add({
    promptType: "art",
    body: (cell, p) => `<div class="pt-art n${p.length}">${p.map(a =>
      `<figure><img src="${c.esc(a.src)}" alt="" draggable="false">${a.label ? `<figcaption>${c.esc(a.label)}</figcaption>` : ""}</figure>`).join("")}</div>`,
    built() { c.qv.querySelectorAll(".pt-art img").forEach(i => orMissing(i, "Picture")); }
  });

  // ------------------------------------------------- voice and lyric
  const PLAY = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0 L10 6 L0 12 Z"/></svg>';
  const beeps = s => c.esc(s).replace(/\bBEEP\b/g, '<b class="pt-beep">BEEP</b>');
  const player = label => `<div class="pt-player"><div class="play-btn" title="Replay from the start (R)">${PLAY}</div>
      <div class="pt-wave" aria-hidden="true">${"<i></i>".repeat(24)}</div>
      <div class="audio-state display"><span class="playing-label">♪ Playing…</span><span class="idle-label">${label}</span></div></div>`;
  add({
    promptType: "voice",
    body(cell, p) {
      const news = cell.style === "news";
      return `<div class="pt-voice ${news ? "news" : "mummy"}">
          <div class="pt-voice-head display">${news ? "<b>Breaking news</b> BollyQuiz News" : '<i class="pt-face">👩🏽</i> Mummy'}</div>
          ${cell.audio ? player(news ? "Play the news" : "Play voice note")
            : `<p class="pt-read">Host, read this out ${news ? "like a newsreader" : "in your best Mummy voice"}</p><p class="pt-script">${beeps(p)}</p>`}
        </div>`;
    }
  });
  add({
    promptType: "lyric",
    body: (cell, p) => `<div class="pt-lyric display">${c.esc(p)} <span class="pt-blank">?</span></div>${cell.audio ? player("Play the clip") : ""}`,
    shown() { el(".pt-blank").textContent = c.state.view === "answer" ? c.currentCell().cell.answer.toLowerCase() : "?"; }
  });

  // ------------------------------------------------------------- blur
  const CLEAR_SECONDS = 30;
  let bl = null;                                     // { left, held, timer }
  function blurPaint() {
    const img = el(".pt-blur img");
    if (img && bl) img.style.filter = c.state.view === "answer" || bl.left <= 0 ? "none" : `blur(${(0.4 + 5.6 * Math.pow(bl.left / CLEAR_SECONDS, 1.4)).toFixed(2)}vmin)`;
  }
  add({
    promptType: "blur",
    body: (cell, p) => `<div class="pt-blur"><img src="${c.esc(p)}" alt="" draggable="false"></div>`,
    open() { bl = { left: CLEAR_SECONDS, held: false, timer: null }; },
    built() {
      const img = el(".pt-blur img"), mine = bl;
      orMissing(img, "Film still");
      const start = () => {                          // the clock waits for the picture
        if (mine !== bl || bl.timer) return;
        bl.timer = setInterval(() => {
          if (bl.held || c.state.view !== "question" || c.state.help) return;
          bl.left = Math.max(0, bl.left - 0.1);
          blurPaint();
        }, 100);
      };
      if (img.complete && img.naturalWidth) start(); else img.addEventListener("load", start);
      blurPaint();
    },
    worth: cell => Math.round(cell.points * (0.5 + bl.left / CLEAR_SECONDS)),
    calling(up) { if (bl) bl.held = up; },
    unreveal() { bl.held = true; },
    shown: blurPaint,
    close() { if (bl) clearInterval(bl.timer); bl = null; }
  });

  // ------------------------------------------- the whole room: shared
  let said = {};                                     // team id -> its vote (true/false) or its number, as typed
  const showBtn = '<div class="bz-row"><button type="button" class="tm-btn display" data-pt="show">Show the answer</button></div>';
  const listen = () => {
    c.qv.addEventListener("click", e => {
      const b = e.target.closest("[data-pt]");
      if (!b || c.state.help || c.state.view !== "question") return;
      b.blur();
      if (b.dataset.pt === "show") c.reveal();
      else { said[b.dataset.team] = b.dataset.pt === "true"; c.renderQuestion(); }
    });
    c.qv.addEventListener("input", e => { if (e.target.dataset.guess) said[e.target.dataset.guess] = e.target.value; });
  };
  const teamPlays = winners => {
    const worth = c.worth(), now = c.teams.current().id, one = winners.length === 1 ? winners[0] : null;
    return { team: now, ...(one ? { next: one, right: one } : {}), deltas: winners.map(id => [id, worth]) };
  };

  // ------------------------------------------------------------- vote
  add({
    promptType: "vote", everyone: true,
    init(ctx) { c = ctx; listen(); },
    open() { said = {}; },
    body: (cell, p) => `<div class="pt-claim">${c.esc(p)}</div>
      <div class="pt-sides display"><b>Sach</b> or <b>gappa?</b></div>`,
    paint(box) {
      box.classList.add("bz", "pt-room");
      box.innerHTML = c.teams.list().map(t => `<div class="pt-row"><span class="display">${c.teams.chip(t)}</span>${[[true, "Sach"], [false, "Gappa"]].map(([v, label]) =>
        `<button type="button" class="tm-btn display${said[t.id] === v ? "" : " quiet"}" data-pt="${v}" data-team="${t.id}" aria-pressed="${said[t.id] === v}">${label}</button>`).join("")}</div>`).join("") + showBtn;
    },
    // Several teams are usually right, so the pick passes to the next team and nobody gets the photo guess.
    turn() {
      const { cell } = c.currentCell(), t = teamPlays(c.teams.list().map(x => x.id).filter(id => said[id] === cell.truth));
      return { team: t.team, deltas: t.deltas };
    }
  });

  // ----------------------------------------------------------- number
  const guessOf = id => { const v = String(said[id] == null ? "" : said[id]).trim(); return v === "" || !Number.isFinite(+v) ? null : +v; };
  add({
    promptType: "number", everyone: true,
    open() { said = {}; },
    body: (cell, p) => `<div class="pt-claim">${c.esc(p)}</div><div class="pt-guesses display"></div>`,
    paint(box) {
      box.classList.add("bz", "pt-room");
      box.innerHTML = c.teams.list().map(t => `<label class="pt-row"><span class="display">${c.teams.chip(t)}</span>
        <input class="display" type="number" inputmode="numeric" data-guess="${t.id}" value="${c.esc(said[t.id] == null ? "" : said[t.id])}" placeholder="?" aria-label="${c.esc(t.name)}'s guess"></label>`).join("") + showBtn;
    },
    turn() {
      const { cell } = c.currentCell(), ids = c.teams.list().map(t => t.id).filter(id => guessOf(id) !== null);
      const off = id => Math.abs(guessOf(id) - cell.value), best = Math.min(...ids.map(off));
      return teamPlays(ids.filter(id => off(id) === best));
    },
    shown() {
      const box = el(".pt-guesses"), done = c.state.view === "answer" && c.teams && c.teams.on();
      box.innerHTML = done ? c.teams.list().filter(t => guessOf(t.id) !== null).map(t => `<span>${c.teams.chip(t)} ${guessOf(t.id)}</span>`).join("") : "";
    },
    // Typing a guess must not drive the board. Enter still shows the answer.
    key: e => !!(e.target.dataset && e.target.dataset.guess) && e.key !== "Enter" && e.key !== "Escape"
  });

  // ------------------------------------------------------- dance steps
  /* A pose is a set of joint angles in degrees: 0 points down, 90 to the right of the screen, 180 up, -90 to the left.
     x, y move the hips; spine and head lean. la/ra are [upper arm, forearm], ll/rl are [thigh, shin]. A step is { beat, poses }:
     the figure glides from pose to pose, one beat (in ms) each, on a loop. mirror: true adds every pose flipped. */
  const REST = { x: 0, y: 0, spine: 180, head: 180, la: [-20, -10], ra: [20, 10], ll: [-10, -4], rl: [10, 4] };
  const STEPS = {
    "ek-pal-ka-jeena": { beat: 260, mirror: true, poses: [
      { x: -8, y: 8, spine: 176, la: [-95, -175], ra: [95, 20], ll: [-28, 10], rl: [28, -4] },
      { x: 4, y: 0, spine: 182, la: [-80, -120], ra: [80, 70], ll: [-18, -2], rl: [18, 2] }] },
    "aaj-ki-raat": { beat: 420, mirror: true, poses: [
      { x: -16, y: 4, spine: 192, head: 172, la: [-150, -200], ra: [50, -50], ll: [-4, -14], rl: [30, -6] },
      { x: 0, y: 0, spine: 180, la: [-125, -170], ra: [70, 110], ll: [-10, -6], rl: [12, 4] }] },
    "o-saki-saki": { beat: 290, poses: [
      { x: -14, y: 64, spine: 186, head: 180, la: [70, 150], ra: [110, 190], ll: [41, -88], rl: [49, -88] },
      { x: 10, y: 51, spine: 222, head: 238, la: [128, 158], ra: [140, 146], ll: [8, -88], rl: [16, -88] },
      { x: -8, y: 60, spine: 204, head: 206, la: [85, 135], ra: [125, 185], ll: [34, -88], rl: [42, -88] },
      { x: 13, y: 50, spine: 228, head: 246, la: [128, 158], ra: [140, 146], ll: [4, -88], rl: [12, -88] }] },
    "o-o-jaane-jaana": { beat: 240, prop: "guitar", poses: [
      { x: -6, y: 4, spine: 172, head: 162, la: [-58, 52], ra: [48, 128], ll: [-30, -4], rl: [26, 4] },
      { x: -2, y: 0, spine: 176, head: 178, la: [-46, 66], ra: [48, 128], ll: [-26, -8], rl: [22, 8] },
      { x: 6, y: 6, spine: 186, head: 196, la: [-58, 52], ra: [52, 132], ll: [-24, 4], rl: [34, 0] },
      { x: 2, y: 0, spine: 182, head: 180, la: [-46, 66], ra: [52, 132], ll: [-22, -8], rl: [26, 8] }] },
    "twist": { beat: 230, mirror: true, poses: [
      { x: -12, y: 14, spine: 190, head: 176, la: [-40, 60], ra: [70, -10], ll: [-34, 26], rl: [14, 30] },
      { x: -4, y: 24, spine: 184, la: [-60, 30], ra: [50, 10], ll: [-40, 20], rl: [30, 6] }] }
  };
  const flip = p => ({ x: -p.x, y: p.y, spine: 360 - p.spine, head: 360 - p.head, la: p.ra.map(a => -a), ra: p.la.map(a => -a), ll: p.rl.map(a => -a), rl: p.ll.map(a => -a) });
  const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
  const at = (from, deg, len) => [from[0] + Math.sin(deg * Math.PI / 180) * len, from[1] + Math.cos(deg * Math.PI / 180) * len];
  const line = pts => pts.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
  let frame = 0;

  function drawPose(svg, p) {
    const hip = [150 + p.x, 170 + p.y], chest = at(hip, p.spine, 66), head = at(chest, p.head, 30);
    const limb = (from, [a, b], l1, l2) => { const j = at(from, a, l1); return [from, j, at(j, b, l2)]; };
    const set = (cls, pts) => svg.querySelector("." + cls).setAttribute("points", line(pts));
    set("spine", [hip, chest]);
    const la = limb(chest, p.la, 36, 36), ra = limb(chest, p.ra, 36, 36);
    set("la", la); set("ra", ra);
    set("ll", limb(hip, p.ll, 48, 48)); set("rl", limb(hip, p.rl, 48, 48));
    const h = svg.querySelector(".head");
    h.setAttribute("cx", head[0]); h.setAttribute("cy", head[1]);
    const g = svg.querySelector(".guitar");
    if (g) {
      const mid = at(hip, p.spine, 22), turn = Math.atan2(ra[2][1] - mid[1], ra[2][0] - mid[0]) * 180 / Math.PI;
      g.setAttribute("transform", `translate(${mid[0].toFixed(1)} ${mid[1].toFixed(1)}) rotate(${turn.toFixed(1)})`);
    }
  }
  const GUITAR = '<g class="guitar"><rect x="14" y="-4" width="66" height="8" rx="3"/><rect x="76" y="-7" width="16" height="14" rx="4"/><path d="M-26 0c0-20 22-22 28-12 6 4 16 0 18 12-2 12-12 8-18 12-6 10-28 8-28-12z"/><circle cx="-2" cy="0" r="6"/></g>';

  add({
    promptType: "step",
    body: (cell, p) => `<svg class="pt-step" viewBox="0 0 300 290" role="img" aria-label="A stick figure dancing">
        <ellipse class="floor" cx="150" cy="272" rx="110" ry="9"/>
        <polyline class="ll"/><polyline class="rl"/><polyline class="spine"/>${(STEPS[p] || {}).prop === "guitar" ? GUITAR : ""}<polyline class="la"/><polyline class="ra"/><circle class="head" r="20"/></svg>`,
    built() {
      const svg = el(".pt-step"), step = STEPS[c.currentCell().cell.prompt];
      if (!step) throw new Error("party.js: no dance step called " + c.currentCell().cell.prompt);
      const half = step.poses.map(p => Object.assign({}, REST, p)), poses = step.mirror ? half.concat(half.map(flip)) : half;
      const t0 = performance.now(), beat = calm ? step.beat * 3 : step.beat;
      cancelAnimationFrame(frame);
      const tick = now => {
        const n = Math.max(0, now - t0) / beat, i = Math.floor(n), f = n - i, ease = f * f * (3 - 2 * f);
        const a = poses[i % poses.length], b = poses[(i + 1) % poses.length], p = {};
        Object.keys(a).forEach(k => { p[k] = mix(a[k], b[k], ease); });
        drawPose(svg, p);
        frame = requestAnimationFrame(tick);
      };
      tick(t0);
    },
    close() { cancelAnimationFrame(frame); }
  });
})();
