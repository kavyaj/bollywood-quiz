/* Teams and scores for the quiz boards. Styles: /assets/board/teams.css.
   Optional: a quiz turns it on with teams: true in window.BOARD_CONFIG, and loads this file before board.js.

   WHAT IT DOES
   - "Who's playing?" opens before a new game: two to four teams, each with a name and a colour. It also opens from the
     score bar, the Teams link and the T key, to rename a team, correct a score, change whose turn it is or add a late team.
   - A score bar above the board shows every team's points and whose turn it is.
   - Standings appear on the picture behind the tiles when a board is finished, and the winner after the last one.
   - "Play without scores" hides all of it. The Teams link brings it back.

   HOW THE ENGINE USES IT (board.js)
     BoardTeams.init({ onChange, track, hasProgress, picks, nextQuiz })   once, after the page is built
     .on()                    true when a scored game is set up
     .snapshot() / .restore(raw)   the part of the saved game (and backup file) that belongs to teams
     .record(turn) / .revert(turn) add or take back one turn's points. turn = { team, deltas: [[teamId, points], ...] }
     .render() / .standings(...)   repaint, from renderBoard()
   A square type that scores (see charades.js) returns such a turn from its turn() hook. */
(function () {
  "use strict";

  const TOUCH = !!(window.matchMedia && matchMedia("(hover: none) and (pointer: coarse)").matches);
  const MIN = 2, MAX = 4, NAME_MAX = 16, SCORE_MAX = 99999;
  const NAMES = ["The Gupshup Gang", "Filmy Keedas", "Desi Boys", "Maggi Masala", "Patakhas", "Mirchi Gang", "Sharma Ji k Bete",
    "Maa Qasam", "Paapa ki Pari", "Jhakkas Janta", "Apun log", "Bhidu", "Champak Champs", "Rasna Gang", "Kalesh Gang",
    "Rancho's Idiots", "Team Bawaal", "Chindi Chor", "Nautanki Gang", "Ullu Ke Patthay", "Biryani Buddies"];   // up to NAME_MAX letters each

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = n => String(n).replace("-", "−");
  const signed = n => (n > 0 ? "+" : "") + num(n);

  let hooks = null, bar = null, root = null, pop = null;
  let mode = null;          // null: not set up yet | "on" | "off" (playing without scores)
  let list = [];            // [{ id, name, color, score }]
  let turnId = null;
  let draft = null, draftTurn = null;     // the open "Who's playing?" screen, saved only when it is confirmed

  const byId = id => list.find(t => t.id === id);
  const on = () => mode === "on" && list.length >= MIN;
  const freshId = teams => Math.max(0, ...teams.map(t => t.id), ...list.map(t => t.id)) + 1;
  const freshColor = teams => [0, 1, 2, 3].find(c => !teams.some(t => t.color === c));
  // Ready-made names are dealt like cards, so none comes back until the rest have had a go.
  let deck = [];
  function dealName(teams) {
    const free = n => !teams.some(t => t.name === n);
    if (!deck.some(free)) {
      deck = NAMES.slice();
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    }
    return deck.splice(deck.findIndex(free), 1)[0];
  }
  const readyMade = t => !t.name.trim() || NAMES.includes(t.name);     // not typed by the host, so Shuffle may change it
  const cleanName = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
  const cleanScore = v => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(-SCORE_MAX, Math.min(SCORE_MAX, n)) : 0; };
  const nextAfter = id => list[(list.findIndex(t => t.id === id) + 1) % list.length].id;
  const chip = t => `<span class="tm-chip tm-c${t.color}"><i class="tm-dot"></i>${esc(t.name)}</span>`;

  // --------------------------------------------------------- who's playing?
  function addTeam() {
    if (draft.length >= MAX) return;
    draft.push({ id: freshId(draft), name: dealName(draft), color: freshColor(draft), score: 0 });
  }

  // Nothing to shuffle once the host has typed every name.
  const paintShuffle = () => { root.querySelector(".tm-shuffle").disabled = !draft.some(readyMade); };

  function paintRows(focus) {
    paintShuffle();
    const playing = hooks.hasProgress() && mode === "on";
    root.querySelector(".tm-rows").innerHTML = draft.map((t, i) => `<div class="tm-row tm-c${t.color}">
        <i class="tm-dot"></i>
        <input class="tm-name" data-i="${i}" value="${esc(t.name)}" maxlength="${NAME_MAX}" aria-label="Team ${i + 1} name" autocomplete="off" spellcheck="false">
        ${playing ? `<input class="tm-score" data-i="${i}" type="number" step="5" value="${t.score}" aria-label="Team ${i + 1} score">
        <button type="button" class="tm-turn" data-i="${i}" aria-pressed="${t.id === draftTurn}">${t.id === draftTurn ? (hooks.picks ? "Their pick" : "Their turn") : (hooks.picks ? "Give pick" : "Give turn")}</button>` : ""}
        <button type="button" class="tm-x" data-i="${i}" aria-label="Remove team ${i + 1}"${draft.length <= MIN ? " disabled" : ""}>✕</button>
      </div>`).join("");
    root.querySelector(".tm-add").disabled = draft.length >= MAX;
    root.querySelector(".tm-title").textContent = playing ? "Teams and scores" : "Who's playing?";
    root.querySelector(".tm-sub").textContent = playing ? "Rename a team, correct a score or add a late team." : "Click a name to change it. Two to four teams.";
    root.querySelector(".tm-go").textContent = playing ? "Done" : "Let's play";
    root.querySelector(".tm-cancel").hidden = mode === null;
    root.classList.toggle("tm-playing", playing);
    if (TOUCH && /^\.tm-name/.test(focus || "")) focus = ".tm-go";      // focusing a name would throw up the on-screen keyboard
    if (focus) { const el = root.querySelector(focus); if (el) { el.focus({ preventScroll: true }); if (el.select) el.select(); } }
    if (window.BoardIntro) BoardIntro.layoutBulbs(root.querySelector(".bq-intro__bulbs"), pop);
  }

  function open(teamId) {
    if (draft) return;
    draft = list.map(t => Object.assign({}, t));
    while (draft.length < MIN) addTeam();
    draftTurn = byId(turnId) ? turnId : draft[0].id;
    root.hidden = false;
    const i = draft.findIndex(t => t.id === teamId);
    paintRows(i < 0 ? ".tm-go" : `.tm-name[data-i="${i}"]`);
  }

  function close() {
    draft = null;
    root.hidden = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // so Space/Enter drive the board again
  }

  function confirm() {
    draft.forEach((t, i) => { t.name = cleanName(t.name) || "Team " + (i + 1); t.score = cleanScore(t.score); });
    list = draft;
    turnId = byId(draftTurn) ? draftTurn : list[0].id;
    mode = "on";
    close();
    hooks.track("teams-set", { teams: list.length });
    hooks.onChange();
  }

  function playWithoutScores() {
    mode = "off";
    close();
    hooks.track("teams-off");
    hooks.onChange();
  }

  function build() {
    root = document.createElement("div");
    root.className = "bq-intro tm-pop";
    root.hidden = true;
    root.innerHTML = `<div class="bq-intro__pop" role="dialog" aria-modal="true" aria-labelledby="tm-title">
        <div class="bq-intro__bulbs" aria-hidden="true"></div>
        <div class="bq-intro__card">
          <h2 class="bq-intro__title tm-title" id="tm-title"></h2>
          <p class="bq-intro__sub tm-sub"></p>
          <div class="tm-rows"></div>
          <div class="tm-tools">
            <button type="button" class="tm-tool tm-add">+ Add a team</button>
            <button type="button" class="tm-tool tm-shuffle">Shuffle names</button>
            <button type="button" class="tm-how" data-rules-open>Rules and scoring</button>
          </div>
          <div class="bq-intro__act">
            <button type="button" class="bq-intro__go tm-go"></button>
            <button type="button" class="tm-off tm-cancel">Cancel</button>
            <button type="button" class="tm-off">Play without scores</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(root);
    pop = root.querySelector(".bq-intro__pop");

    root.addEventListener("input", e => {
      const t = draft && draft[+e.target.dataset.i];
      if (!t) return;
      if (e.target.classList.contains("tm-name")) { t.name = e.target.value; paintShuffle(); }
      if (e.target.classList.contains("tm-score")) t.score = e.target.value;
    });
    root.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || !draft) return;
      const i = +b.dataset.i;
      if (b.classList.contains("tm-go")) confirm();
      else if (b.classList.contains("tm-cancel")) close();
      else if (b.classList.contains("tm-off")) playWithoutScores();
      else if (b.classList.contains("tm-add")) { addTeam(); paintRows(`.tm-name[data-i="${draft.length - 1}"]`); }
      else if (b.classList.contains("tm-turn")) { draftTurn = draft[i].id; paintRows(`.tm-turn[data-i="${i}"]`); }
      else if (b.classList.contains("tm-x")) {
        const gone = draft.splice(i, 1)[0];
        if (gone.id === draftTurn) draftTurn = draft[i % draft.length].id;
        paintRows(".tm-go");
      } else if (b.classList.contains("tm-shuffle")) {
        draft.forEach(t => { if (readyMade(t)) t.name = dealName(draft); });
        paintRows(".tm-shuffle");
      }
    });

    // While it is open it owns the keyboard: typing a name must not open squares or switch boards behind it.
    window.addEventListener("keydown", e => {
      if (!draft) return;
      e.stopImmediatePropagation();
      if (e.isComposing) return;                                    // still choosing a character in an input method
      if (e.key === "Escape") { e.preventDefault(); if (mode !== null) close(); return; }
      if (e.key === "Enter") {
        const b = e.target.closest && e.target.closest(".tm-pop button");
        if (b && !b.classList.contains("tm-go")) { if (e.repeat) e.preventDefault(); return; }   // presses that button
        e.preventDefault();
        if (!e.repeat) confirm();
        return;
      }
      if (e.key === "Tab") {                                        // keep Tab inside the pop-up
        const all = [...root.querySelectorAll("input, button:not([disabled])")], at = all.indexOf(document.activeElement);
        e.preventDefault();
        const el = all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length];
        el.focus(); if (el.select) el.select();
      }
    }, true);
    window.addEventListener("resize", () => { if (draft && window.BoardIntro) BoardIntro.layoutBulbs(root.querySelector(".bq-intro__bulbs"), pop); });
  }

  // ------------------------------------------------------------- score bar
  function render(over) {              // over: every board is finished, so it's nobody's turn
    bar.hidden = !on();
    if (!on()) return;
    bar.innerHTML = list.map(t => `<button type="button" class="tm-team display tm-c${t.color}${!over && t.id === turnId ? " is-turn" : ""}" data-team="${t.id}" title="Rename, correct the score or change whose turn it is">
        <i class="tm-dot"></i><span class="tm-label">${esc(t.name)}</span>${!over && list.length < MAX && t.id === turnId ? '<span class="tm-now">' + (hooks.picks ? "Your pick" : "Your turn") + "</span>" : ""}<b>${num(t.score)}</b>
      </button>`).join("");
  }

  /* The scores on the picture behind the tiles, once a board is finished. next: { id, label } of a board still to play, or null. */
  function standings(wrap, done, next) {
    let el = wrap.querySelector(".tm-stand");
    if (!done || !on()) { if (el) el.remove(); wrap.classList.remove("has-standings"); return; }
    if (!el) { el = document.createElement("div"); el.className = "tm-stand"; wrap.appendChild(el); }
    wrap.classList.add("has-standings");
    const ranked = list.slice().sort((a, b) => b.score - a.score);
    const top = ranked.filter(t => t.score === ranked[0].score);
    const head = top.length > 1 ? (next ? "It's a tie so far!" : "It's a tie!") : `${esc(top[0].name)} ${next ? "leads!" : "wins!"}`;
    el.innerHTML = `<div class="tm-head display${hooks.picks ? " on-photo" : ""}">${head}</div>
      <ol class="display">${ranked.map(t => `<li class="tm-c${t.color}"><span>${1 + ranked.filter(o => o.score > t.score).length}</span><i class="tm-dot"></i><span class="tm-label">${esc(t.name)}</span><b>${num(t.score)}</b></li>`).join("")}</ol>
      ${next ? `<button type="button" class="tm-btn display" data-next-board="${next.id}">On to ${esc(next.label)}</button>` : hooks.nextQuiz ? `<a class="tm-btn display" href="${esc(hooks.nextQuiz.href)}" data-umami-event="next-quiz-click">Next quiz: ${esc(hooks.nextQuiz.label)}</a>` : ""}`;
  }

  window.BoardTeams = {
    on, render, standings, chip, signed, open,
    isOpen: () => !!draft,
    list: () => list.slice(),
    current: () => byId(turnId) || list[0],
    needsSetup: () => mode === null,

    init(h) {
      hooks = h;
      build();
      bar = document.createElement("div");
      bar.className = "tm-bar";
      bar.setAttribute("aria-label", "Teams and scores");
      document.querySelector(".board-header").after(bar);
      bar.addEventListener("mousedown", e => e.preventDefault());   // keep focus off the bar, so Space/Enter still open a square
      bar.addEventListener("click", e => { const b = e.target.closest("[data-team]"); if (b) open(+b.dataset.team); });
    },

    snapshot: () => ({ mode, turn: turnId, list: list.map(t => Object.assign({}, t)) }),

    /* From a saved game or a backup file. Anything that isn't usable counts as "not set up yet". */
    restore(raw) {
      mode = null; list = []; turnId = null;
      if (!raw || !Array.isArray(raw.list)) return;
      raw.list.slice(0, MAX).forEach((t, i) => {
        if (!t || !Number.isInteger(t.id) || t.id < 1 || byId(t.id)) return;
        const color = [0, 1, 2, 3].includes(t.color) && !list.some(o => o.color === t.color) ? t.color : freshColor(list);
        list.push({ id: t.id, name: cleanName(t.name) || "Team " + (i + 1), color, score: cleanScore(t.score) });
      });
      if (raw.mode === "off") mode = "off";
      else if (raw.mode === "on" && list.length >= MIN) mode = "on";
      if (list.length) turnId = byId(raw.turn) ? raw.turn : list[0].id;
    },

    /* New game: same teams, no points, and needsSetup() again, so the engine opens the set-up screen. */
    newGame() {
      list.forEach(t => { t.score = 0; });
      turnId = list.length ? list[0].id : null;
      mode = null;
    },

    record(turn) {
      turn.deltas.forEach(([id, pts]) => { const t = byId(id); if (t) t.score += pts; });
      if (byId(turn.next)) turnId = turn.next;                 // buzz-in quizzes: whoever got it right picks next
      else if (byId(turn.team)) turnId = nextAfter(turn.team);
    },
    revert(turn) {
      turn.deltas.forEach(([id, pts]) => { const t = byId(id); if (t) t.score -= pts; });
      if (byId(turn.team)) turnId = turn.team;
    }
  };
})();
