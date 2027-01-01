/* Party plug-ins for the quiz board engine (/assets/board/board.js), made for Quiz 3, Paisa Vasool. Styles: /assets/board/party.css.
   Load it before board-ui.js. How a plug-in works is explained at the top of charades.js. Every cell also has points and answer.

   SHOWN ONE STEP AT A TIME (chain)
     chat      a family group. "group": "Mehra Family", "prompt": [{ "from": "Papa", "text": "..." }, { "note": "Papa removed Rahul" }]
     upi       a payment history. "prompt": [{ "what": "Mehndi", "how": "Paid", "sum": "₹5,000", "note": "...", "in": true }]
     route     a journey on a map. "map": a 1000 x 560 picture, "prompt": [{ "place": "Delhi", "x": 640, "y": 310, "side": "up", "clue": "a trek" }]
               x and y are on that picture, and side is where the name goes: up, down, left or right. clue is listed beside the map
   SHOWN AT ONCE
     biodata   a marriage biodata. "prompt": [["Education", "Class topper"], ...]
     art       one or more drawings. "prompt": [{ "src": "assets/art/bat.svg", "label": "A hand-carved bat" }]
     lyric     "prompt": "Pehla nasha, pehla", with a blank for the next word. "audio" plays the clip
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

  // ------------------------------------------------------------ route
  // Each leg curves from the last stop to the new one. A city visited twice keeps one name and takes the newer number.
  const SIDES = { up: [0, -30, "middle"], down: [0, 52, "middle"], left: [-30, 11, "end"], right: [30, 11, "start"] };
  const leg = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, bend = dx > 0 ? 0.16 : -0.16;
    return `M${a.x} ${a.y}Q${Math.round((a.x + b.x) / 2 + dy * bend)} ${Math.round((a.y + b.y) / 2 - dx * bend)} ${b.x} ${b.y}`;
  };
  add({
    promptType: "route", chain: true, nextLabel: "Next stop",
    body: (cell, p) => `<div class="pt-route">
        <svg viewBox="0 0 1000 560" role="img" aria-label="A map with the film's journey drawn on it">
          <image href="${c.esc(cell.map)}" width="1000" height="560"/>
          ${p.map((s, i) => (i ? `<path data-i="${i}" pathLength="1" d="${leg(p[i - 1], s)}"/>` : "")).join("")}
          ${p.map((s, i) => {
            const [dx, dy, anchor] = SIDES[s.side], again = p.findIndex(o => o.place === s.place) < i;
            return `<g data-i="${i}"><circle cx="${s.x}" cy="${s.y}" r="19"/><text class="n" x="${s.x}" y="${s.y + 9}">${i + 1}</text>${
              again ? "" : `<text class="place" x="${s.x + dx}" y="${s.y + dy}" text-anchor="${anchor}">${c.esc(s.place)}</text>`}</g>`;
          }).join("")}
        </svg>
        <ol class="pt-stops">${p.map((s, i) => `<li data-i="${i}"><b>${c.esc(s.place)}</b>${s.clue ? `<span>${c.esc(s.clue)}</span>` : ""}</li>`).join("")}</ol></div>`,
    shown(opts) {
      const at = c.state.clueStep;                   // "hidden" means nothing inside an SVG, so these use a class
      c.qv.querySelectorAll(".pt-route svg [data-i]").forEach(el => {
        el.classList.toggle("off", +el.dataset.i > at);
        el.classList.toggle("fresh", !!opts.newClue && +el.dataset.i === at);
      });
    }
  });
})();
