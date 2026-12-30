/* Charades plug-in for the quiz board engine (/assets/board/board.js). Styles: /assets/board/charades.css.
   Handles squares whose "promptType" is "charade". The TV never shows the title before the turn is over:
     1. A countdown circle waits at 60 while the host shows the actor the title on their phone (see host-phone.js).
        No phone? Then the square opens on the hold-to-peek card instead, as it does in a quiz without a host page.
     2. The circle empties while the team guesses.
     3. With teams on (/assets/board/teams.js): Got it scores by the clock, a miss or time-up costs half the square and opens
        a steal, and a result screen shows the title and the points. Without teams, the title is simply shown.

   TO USE IT IN A QUIZ PAGE, load it before board.js:
     <link rel="stylesheet" href="/assets/board/charades.css">
     <script src="/assets/board/charades.js"></script>
     <script src="/assets/board/board.js"></script>
   In the quiz data, a charade cell is { "points": 10, "promptType": "charade", "prompt": "Dhoom", "answer": "Dhoom" },
   and QUIZ.meta.seconds sets the clock (default 60).

   SCORING: a guess earns one and a half times the square at the start of the clock, falling every second to half of it at the end.
   A miss loses half the square. Another team can steal it for half the square. See scoreFor() and half().

   HOW A PLUG-IN WORKS: it registers an object with window.BOARD_PLUGINS. The engine calls these hooks for squares of the
   plug-in's promptType. All hooks are optional except promptType.
     init(ctx)        once, at start-up. ctx = { $, esc, track, state, qv, quiz, currentCell, fitQuestion, renderQuestion,
                        config, teams, host, reveal, toBoard, undoResult }. teams and host are null unless the quiz uses them
     body(cell, p)    HTML for the question body. p is the prompt (after any shuffle).
     actionLabel(cell) text on the bottom-right button while the square is open (not used on the answer screen)
     open(cell)       a square of this type was just opened
     built()          its HTML is on the page, before it is first shown
     advance(cell)    Space/Enter/→ on the question screen. Return true if you used the key up; false to let the engine reveal the answer
     back()           ← on the question screen. Return true if you went back a step
     turn()           with teams on, as the answer shows: the turn's points, { team, deltas: [[teamId, points], ...] }, or null
     unreveal()       ← on the answer screen, after the points are taken back
     close()          the square is closing, so stop timers
     key(e)           any other key on the question screen. Return true if you handled it
     openEvent        analytics event name for opening a square of this type (default "square-open") */
(function () {
  "use strict";

  let $, esc, track, state, qv, quiz, currentCell, fitQuestion, renderQuestion, teams, host, reveal, toBoard, undoResult;

  // The phases of a charade square:
  //   ready:  the full circle, waiting while the actor gets the title from the host's phone
  //   peek:   the title is hidden; it shows only while Space (or the button) is held
  //   act:    the title is hidden for good and a countdown runs
  //   steal:  (teams) the acting team missed; the host picks who stole it, if anyone
  //   result: (teams) the title and the points
  let SECONDS = 60;
  const STEAL_SECONDS = 30;
  const DOUBLE_PRESS_MS = 800;   // a second Enter this soon after starting the clock is a slip, not a guess
  let ch = null;            // { phase, first, left, steal, timer, paused, startedAt, turn, from }
  const scoring = () => !!(teams && teams.on());
  const half = points => Math.round(points / 2);
  const scoreFor = (points, left) => Math.round(points * (0.5 + left / SECONDS));

  // ------------------------------------------------- "How scoring works"
  // Opens from anything with data-scoring-open: the Menu and the teams pop-up. The numbers come from the sums above.
  let sheet = null, sheetFrom = null;
  function openScoring(from) {
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.className = "bq-intro sc-pop";
      sheet.innerHTML = `<div class="bq-intro__pop" role="dialog" aria-modal="true" aria-labelledby="sc-title">
          <div class="bq-intro__bulbs" aria-hidden="true"></div>
          <div class="bq-intro__card">
            <h2 class="bq-intro__title" id="sc-title">How scoring works</h2>
            <p class="sc-text">The faster your team guesses, the more it scores. Every second left on the clock adds points, and harder squares add more.</p>
            <table class="sc-table">
              <thead><tr><th scope="col">Square</th><th scope="col">Guessed right away</th><th scope="col">${SECONDS / 2} seconds left</th><th scope="col">Just in time</th><th scope="col">Missed</th></tr></thead>
              <tbody>${[10, 20, 30, 40, 50].map(p => `<tr><th scope="row">${p}</th><td>${scoreFor(p, SECONDS)}</td><td>${scoreFor(p, SECONDS / 2)}</td><td>${scoreFor(p, 0)}</td><td class="sc-miss">−${half(p)}</td></tr>`).join("")}</tbody>
            </table>
            <p class="sc-text"><b>Steal:</b> after a miss, the other teams have ${STEAL_SECONDS} seconds for one guess between them. Get it right and win half the square. A wrong guess costs nothing.</p>
            <div class="bq-intro__act"><button type="button" class="bq-intro__go">Got it</button></div>
          </div>
        </div>`;
      sheet.querySelector(".bq-intro__go").addEventListener("click", closeScoring);
    }
    sheetFrom = from;
    document.body.appendChild(sheet);                       // last in the page, so it sits above the pop-up it came from
    layoutSheet();
    sheet.querySelector(".bq-intro__go").focus({ preventScroll: true });
  }
  const sheetOpen = () => !!sheet && sheet.isConnected;
  function layoutSheet() { if (sheetOpen() && window.BoardIntro) BoardIntro.layoutBulbs(sheet.querySelector(".bq-intro__bulbs"), sheet.querySelector(".bq-intro__pop")); }
  function closeScoring() {
    sheet.remove();
    if (sheetFrom.closest(".tm-pop")) sheetFrom.focus({ preventScroll: true });   // from the Menu, the board gets the keyboard back
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-scoring-open]"); if (b) openScoring(b); });
  window.addEventListener("resize", layoutSheet);
  window.addEventListener("keydown", e => {
    if (!sheetOpen()) return;
    e.stopImmediatePropagation();
    if (e.altKey || e.metaKey || e.ctrlKey || /^F\d+$/.test(e.key)) return;    // browser shortcuts work as normal
    e.preventDefault();
    if (!e.repeat && (e.key === "Enter" || e.key === " " || e.key === "Escape")) closeScoring();
  }, true);
  let beepCtx = null;
  const chEl = () => $(".ch", qv);

  function beep(freq, ms, vol) {
    try {
      beepCtx = beepCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (beepCtx.state === "suspended") beepCtx.resume();
      const o = beepCtx.createOscillator(), g = beepCtx.createGain(), t = beepCtx.currentTime;
      o.type = "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(beepCtx.destination); o.start(t); o.stop(t + ms / 1000 + 0.05);
    } catch (e) {}
  }

  function chPeek(on) {
    const el = chEl();
    if (!el || !ch || ch.phase !== "peek" || state.view !== "question") { if (el) el.classList.remove("peeking"); return; }
    if (on && !el.classList.contains("peeking")) track("charade-peek");
    el.classList.toggle("peeking", on);
  }

  const button = (act, label, key, quiet) =>
    `<button type="button" class="ch-btn display${quiet ? " quiet" : ""}" data-ch="${act}">${label}${key ? ` <kbd>${key}</kbd>` : ""}</button>`;

  function chPaint() {
    const el = chEl();
    if (!el || !ch) return;
    el.dataset.phase = ch.phase;
    qv.classList.toggle("ch-scored", scoring() && ["act", "steal", "result"].includes(ch.phase));
    qv.classList.toggle("ch-ready", ch.phase === "ready");
    if (ch.phase === "steal") {
      $(".ch-steal-time", el).textContent = ch.steal > 0 ? ch.steal : "Time's up!";
      el.classList.toggle("steal-over", ch.steal === 0);
      return;
    }
    el.classList.toggle("low", ch.phase === "act" && ch.left <= 10 && ch.left > 0);
    el.classList.toggle("over", ch.left === 0);
    el.classList.toggle("paused", !!ch.paused);
    $(".ch-time", el).textContent = ch.left;
    // The circle glides: while the clock runs it is always heading for where the next second ends.
    $(".ch-pie", el).style.setProperty("--p", Math.max(0, ch.timer ? ch.left - 1 : ch.left) / SECONDS);
    $(".ch-msg", el).textContent = ch.left === 0 && !scoring() ? "Time's up! Other team: one guess for half the points."
      : ch.paused ? "Paused"
      : ch.phase === "ready" ? "Actor, get your title from the host" : "";
    const pause = $('[data-ch="pause"]', el);
    if (pause) pause.firstChild.textContent = ch.paused ? "Resume " : "Pause ";
  }

  function chStopTimer() { if (ch && ch.timer) { clearInterval(ch.timer); ch.timer = null; } }

  function chRun() {
    chStopTimer();
    ch.paused = false;
    ch.timer = setInterval(() => {
      if (!ch) return;
      ch.left = Math.max(0, ch.left - 1);
      if (ch.left === 0) {
        chStopTimer(); beep(220, 900, 0.25);
        if (scoring()) { chMiss(); return; }
      }
      else if (ch.left <= 5) beep(880, 90, 0.12);
      chPaint();
    }, 1000);
  }

  function chStart() {           // ready or peek -> act, or restart the clock
    const el = chEl();
    if (el) el.classList.remove("peeking");
    ch.phase = "act";
    ch.left = SECONDS;
    ch.startedAt = Date.now();
    chRun();
    chPaint();
    fitQuestion();
  }

  function chPause() {
    if (!ch || ch.phase !== "act" || ch.left === 0 || state.view !== "question") return;
    if (ch.timer) { chStopTimer(); ch.paused = true; } else chRun();
    chPaint();
  }

  // ------------------------------------------------------ scoring (teams on)
  const points = () => currentCell().cell.points;

  // Shows the result. The engine then asks turn() for the points, saves them and marks the square played.
  function chFinish(result, deltas) {
    chStopTimer();
    const team = teams.current();
    ch.from = ch.phase;
    ch.turn = { team: team.id, deltas };
    ch.phase = "result";
    track("charade-result", { result, points: points() });
    reveal();
    const rows = deltas.map(([id, pts]) => {
      const t = teams.list().find(x => x.id === id);
      return `<span class="ch-delta${pts > 0 ? " up" : ""}">${teams.chip(t)} <b>${teams.signed(pts)}</b></span>`;
    }).join("");
    $(".ch-result", qv).innerHTML = `<div class="ch-small">The title was</div>
      <div class="ch-was display">${esc(currentCell().cell.answer)}</div>
      <div class="ch-deltas display">${rows}</div>
      <div class="ch-small">Next up: ${teams.chip(teams.current())}</div>
      <div class="ch-btns">${button("board", "Back to the board", "Enter")}${button("undo", "Undo", "U", true)}</div>`;
    chPaint();
    fitQuestion();
  }

  function chGotIt() {
    if (Date.now() - ch.startedAt < DOUBLE_PRESS_MS) return;
    chFinish("got-it", [[teams.current().id, scoreFor(points(), ch.left)]]);
  }

  function chMiss() {
    chStopTimer();
    const team = teams.current(), pts = half(points());
    ch.phase = "steal"; ch.steal = STEAL_SECONDS; ch.paused = false;
    const others = teams.list().map((t, i) => ({ t, key: i + 1 })).filter(o => o.t.id !== team.id);
    $(".ch-steal", qv).innerHTML = `<div class="ch-missed display">Missed! ${esc(team.name)} ${teams.signed(-pts)}</div>
      <div class="ch-ask display">Who can steal it for ${pts}?</div>
      <div class="ch-small">First hand up gets one guess.</div>
      <div class="ch-steal-time display"></div>
      <div class="ch-btns">${others.map(o => button("steal-" + o.t.id, teams.chip(o.t), o.key, true)).join("")}${button("steal-0", "Nobody", "0", true)}</div>
      <button type="button" class="ch-link" data-ch="back">Go back to the clock</button>`;
    chPaint();
    fitQuestion();
    ch.timer = setInterval(() => {
      ch.steal = Math.max(0, ch.steal - 1);
      if (ch.steal === 0) { chStopTimer(); beep(220, 600, 0.2); }
      else if (ch.steal <= 3) beep(880, 90, 0.12);
      chPaint();
    }, 1000);
  }

  function chSteal(id) {            // id 0: nobody
    const pts = half(points()), deltas = [[teams.current().id, -pts]];
    if (id) deltas.push([id, pts]);
    chFinish(id ? "stolen" : "missed", deltas);
  }

  // Back to the clock, stopped where it was. At zero there is a second left, so a guess on the buzzer can still count.
  function chBackToClock() {
    chStopTimer();
    ch.phase = "act"; ch.left = Math.max(1, ch.left); ch.paused = true; ch.startedAt = 0;
    chPaint();
    fitQuestion();
  }

  function chBackToStart() {
    chStopTimer();
    ch.phase = ch.first; ch.left = SECONDS; ch.paused = false;
    chPaint();
    fitQuestion();
  }

  const plugin = {
    promptType: "charade",
    openEvent: "charade-open",

    init(ctx) {
      ({ $, esc, track, state, qv, quiz, currentCell, fitQuestion, renderQuestion, teams, host, reveal, toBoard, undoResult } = ctx);
      SECONDS = (quiz.meta && quiz.meta.seconds) || 60;

      document.addEventListener("keyup", e => { if (e.key === " ") chPeek(false); });
      window.addEventListener("blur", () => chPeek(false));
      qv.addEventListener("pointerdown", e => {
        if (!e.target.closest(".ch-hold")) return;
        e.preventDefault();
        chPeek(true);
      });
      ["pointerup", "pointercancel"].forEach(type => document.addEventListener(type, () => chPeek(false)));
      qv.addEventListener("click", e => {
        const b = e.target.closest("[data-ch]");
        if (!b || !ch) return;
        b.blur();                                   // so Space/Enter afterwards don't press it again
        const act = b.dataset.ch;
        if (act === "start") { chStart(); renderQuestion(); }
        else if (act === "ready") { host.setPeek(false); ch.phase = ch.first = "ready"; chPaint(); fitQuestion(); }
        else if (act === "got") chGotIt();
        else if (act === "miss") chMiss();
        else if (act === "pause") chPause();
        else if (act === "back") chBackToClock();
        else if (act.startsWith("steal-")) chSteal(+act.slice(6));
        else if (act === "board") toBoard();
        else if (act === "undo") undoResult();
      });
      qv.addEventListener("contextmenu", e => { if (e.target.closest(".ch-hold")) e.preventDefault(); });
    },

    body(cell, p) {
      return `<div class="ch" data-phase="${ch.phase}">
          <div class="ch-peek">
            <div class="ch-eyes display">Everyone except the actor: eyes closed!</div>
            <div class="ch-card"><div class="ch-title display">${esc(p)}</div><div class="ch-cover display" aria-hidden="true">???</div></div>
            <div class="ch-hold display" role="button">Hold to peek</div>
            <div class="ch-hint">Actor: <span class="ch-keys">hold <kbd>Space</kbd>, or </span>press and hold the button. Let go and it hides.</div>
            ${host ? '<button type="button" class="ch-link" data-ch="ready">Use the host\'s phone instead</button>' : ""}
          </div>
          <div class="ch-clock">
            <div class="ch-dial">
              <svg class="ch-pie" viewBox="0 0 100 100" aria-hidden="true"><circle class="ch-face" cx="50" cy="50" r="47"/><circle class="ch-left" cx="50" cy="50" r="23.5" pathLength="1"/><circle class="ch-rim" cx="50" cy="50" r="48"/></svg>
              <div class="ch-time display outlined">${SECONDS}</div>
            </div>
            <div class="ch-msg display"></div>
            <div class="ch-btns ch-when-ready">${button("start", "Start the clock", "Enter")}</div>
            <div class="ch-btns ch-when-act">${scoring() ? button("got", "Got it!", "Enter") + button("miss", "Missed", "X", true) : ""}${button("pause", "Pause", "P", true)}</div>
          </div>
          <div class="ch-steal"></div>
          <div class="ch-result"></div>
        </div>`;
    },

    actionLabel() {
      return ch && ch.phase === "act" ? "Show the title" : "Start the clock";
    },

    open() {
      const first = host && !host.peek() ? "ready" : "peek";
      ch = { phase: first, first, left: SECONDS, steal: 0, timer: null, paused: false, startedAt: 0, turn: null, from: null };
    },

    built() { chPaint(); },

    advance() {
      if (ch.phase === "ready" || ch.phase === "peek") { chStart(); renderQuestion(); return true; }
      if (scoring()) {
        if (ch.phase === "act") chGotIt();
        return true;                                // on the steal screen the host has to pick a team, or nobody
      }
      chStopTimer(); ch.paused = false; chPaint();
      return false;
    },

    back() {
      if (ch.phase === "steal") { chBackToClock(); return true; }
      if (ch.phase !== "act") return false;
      chBackToStart();
      return true;
    },

    turn() { return ch && ch.turn; },

    unreveal() {
      if (!ch || ch.phase !== "result") return;
      ch.turn = null;
      if (ch.from === "steal") chMiss(); else chBackToClock();
    },

    close() {
      chStopTimer();
      ch = null;
    },

    key(e) {
      if (ch.phase === "peek" && e.key === " ") { e.preventDefault(); chPeek(true); return true; }
      if (ch.phase === "act" && !e.repeat) {
        if (e.code === "KeyP") { e.preventDefault(); chPause(); return true; }
        if (e.code === "KeyR") { e.preventDefault(); chStart(); return true; }
        if (e.code === "KeyX" && scoring()) { e.preventDefault(); chMiss(); return true; }
      }
      const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      if (ch.phase === "steal" && digit && !e.repeat) {
        const n = +digit[1], t = teams.list()[n - 1];
        e.preventDefault();
        if (n === 0) chSteal(0);
        else if (t && t.id !== teams.current().id) chSteal(t.id);
        return true;
      }
      return false;
    }
  };

  (window.BOARD_PLUGINS = window.BOARD_PLUGINS || []).push(plugin);
})();
