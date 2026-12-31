/* Buzz-in scoring for quiz boards where any team can answer. Styles: /assets/board/buzzer.css.
   Optional: a quiz turns it on with teams: true and buzzer: true in window.BOARD_CONFIG, and loads teams.js, then this file,
   before board.js. "Play without scores" switches it off along with the teams.

   A square can be worth more or less than its number (worth() in board.js); a wrong answer always costs half the number.

   A QUESTION: the host taps the team that buzzed, then Right or Wrong. Wrong costs half the square and the next team can buzz.
   Right wins the square and shows the answer. "Nobody got it" shows the answer with no one scoring. Nothing is saved until the
   answer shows, so backing out of a square changes nothing.
   THE HIDDEN PHOTO: after a right answer, that team gets one guess at the photo, offered in a strip above the board.
   Right is +100 and ends the guessing on that board. Wrong is -50 and that team can't guess that board's photo again.

   Everything about past photo guesses is read back from the engine's history, so undo, autosave and backups cover it.
   A turn here is { team, next, deltas, right }, and a photo guess is { team, next, deltas, photo: true|false }.
     BoardBuzzer.init(ctx)    once
     .open() / .paint(el) / .back() / .key(event) / .turn()    an open square; paint fills its row of buttons
     .strip()                 the photo strip, from renderBoard()
     .offer()                 { team, board } while a photo guess is on offer, or null */
(function () {
  "use strict";

  const PHOTO_RIGHT = 100, PHOTO_WRONG = 50;
  let c = null, bar = null;
  let up = null, wrong = [], right = null;      // the team answering, those already wrong, and who got it
  let passed = -1;                              // the history length at which the host skipped the photo guess

  const teamOf = id => c.teams.list().find(t => t.id === id);
  const points = () => c.currentCell().cell.points;
  const half = () => Math.round(points() / 2);
  const setUp = id => { up = id; c.calling(!!id); };          // a square that changes with time holds still while a team answers
  const left = () => c.teams.list().filter(t => !wrong.includes(t.id));
  const btn = (act, label, key, quiet) =>
    `<button type="button" class="tm-btn display${quiet ? " quiet" : ""}" data-bz="${act}">${label}${key ? ` <kbd>${key}</kbd>` : ""}</button>`;

  function answered(id) { right = id; c.reveal(); }
  function markWrong() {
    wrong.push(up); setUp(null);
    if (left().length) c.renderQuestion(); else answered(null);
  }

  function act(what) {
    if (what === "right") answered(up);
    else if (what === "wrong") markWrong();
    else if (what === "back") { api.back(); c.renderQuestion(); }
    else if (what === "nobody") answered(null);
    else if (what === "next") c.advance();
    else if (what === "board") c.toBoard();
    else if (what === "undo") c.undoResult();
    else if (what.startsWith("team-")) { setUp(+what.slice(5)); c.renderQuestion(); }
  }

  function guess(ok) {
    const o = api.offer();
    if (!o) return;
    const now = c.teams.current().id;
    c.addTurn(o.board, { team: now, next: now, deltas: [[o.team.id, ok ? PHOTO_RIGHT : -PHOTO_WRONG]], photo: ok });
    const who = (c.quiz.boards.find(b => b.id === o.board) || {}).hiddenImageAnswer;
    c.toast(ok ? `${who ? `It's <b>${c.esc(who)}</b>! ` : ""}+${PHOTO_RIGHT} for ${c.esc(o.team.name)}`
      : `Not this time. −${PHOTO_WRONG} for ${c.esc(o.team.name)}`, 5000);
  }

  const api = window.BoardBuzzer = {
    init(ctx) {
      c = ctx;
      bar = document.createElement("div");
      bar.className = "bz-photo display";
      bar.hidden = true;
      document.querySelector(".tm-bar").after(bar);
      bar.addEventListener("mousedown", e => e.preventDefault());      // keep focus off it, so Space/Enter still open a square
      bar.addEventListener("click", e => {
        const b = e.target.closest("[data-photo]");
        if (!b) return;
        if (b.dataset.photo === "skip") { passed = c.state.history.length; c.renderBoard(); }
        else guess(b.dataset.photo === "right");
      });
      c.qv.addEventListener("click", e => {
        const b = e.target.closest("[data-bz]");
        if (!b || c.state.help) return;
        b.blur();
        act(b.dataset.bz);
      });
    },

    open() { up = null; wrong = []; right = null; },

    paint(el) {
      el.classList.add("bz");
      if (c.state.view === "answer") {
        const d = (c.state.history[c.state.history.length - 1] || {}).turn;
        const rows = ((d && d.deltas) || []).map(([id, pts]) => teamOf(id) && `<span class="bz-delta${pts > 0 ? " plus" : ""}">${c.teams.chip(teamOf(id))} <b>${c.teams.signed(pts)}</b></span>`).filter(Boolean).join("");
        el.innerHTML = `<div class="bz-row bz-deltas display">${rows || '<span class="bz-ask">No one scores</span>'}</div>
          <div class="bz-row">${btn("board", "Back to the board", "Enter")}${btn("undo", "Undo", "U", true)}</div>`;
        return;
      }
      if (up) {
        const t = teamOf(up);
        el.innerHTML = `<div class="bz-row"><span class="bz-ask display">${c.teams.chip(t)}</span>
          ${btn("right", `Right ${c.teams.signed(c.worth())}`, "Enter")}${btn("wrong", `Wrong ${c.teams.signed(-half())}`, "X", true)}
          <button type="button" class="bz-link" data-bz="back">Back</button></div>`;
        return;
      }
      const more = c.moreClues();
      el.innerHTML = `<div class="bz-row"><span class="bz-ask display">${wrong.length ? "Who's next?" : "Who buzzed?"}</span>
        <div class="bz-teams">${c.teams.list().map((t, i) => wrong.includes(t.id)
          ? `<span class="tm-btn quiet display bz-out">${c.teams.chip(t)} <b>${c.teams.signed(-half())}</b></span>`
          : btn("team-" + t.id, c.teams.chip(t), i + 1, true)).join("")}</div></div>
        <div class="bz-row">${more ? btn("next", c.nextLabel(), "Enter") : ""}<button type="button" class="bz-link" data-bz="nobody">Nobody got it, show the answer</button></div>`;
    },

    /* ← on the question: take back the last tap. */
    back() {
      if (up) { setUp(null); return true; }
      if (wrong.length) { setUp(wrong.pop()); return true; }
      return false;
    },
    // The answer was hidden again: the last call goes back to being undecided.
    unreveal() {
      if (right) { up = right; right = null; }
      else if (!left().length) up = wrong.pop();
    },

    key(e) {
      const d = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
      let what = null;
      if (up) {
        if (e.key === "Enter") what = "right";
        else if (e.code === "KeyX") what = "wrong";
        else if (e.key === " " || e.key === "ArrowRight") what = "";       // too easy to hit by habit: Right is Enter or a tap
      } else if (d) {
        const t = c.teams.list()[+d[1] - 1];
        what = d[1] === "0" ? "nobody" : t && !wrong.includes(t.id) ? "team-" + t.id : "";
      }
      if (what === null) return false;
      e.preventDefault();
      if (what && !e.repeat) act(what);
      return true;
    },

    turn() {
      const now = c.teams.current().id, deltas = wrong.map(id => [id, -half()]);
      if (right) deltas.push([right, c.worth()]);
      return { team: now, next: right || now, deltas, ...(right ? { right } : {}) };
    },

    offer() {
      const h = c.state.history, last = h[h.length - 1];
      if (!c.teams.on() || !last || !last.turn || !last.turn.right || !last.ids.length || passed === h.length || last.board !== c.state.activeBoard) return null;
      const team = teamOf(last.turn.right);
      const guesses = h.filter(x => x.board === last.board && x.turn && typeof x.turn.photo === "boolean");
      if (!team || guesses.some(x => x.turn.photo || x.turn.deltas.some(d => d[0] === team.id))) return null;
      return { team, board: last.board };
    },

    strip() {
      const o = c.state.view === "board" ? api.offer() : null;
      bar.hidden = !o;
      if (o) bar.innerHTML = `<span class="bz-ask">${c.teams.chip(o.team)}<span>Who's in the hidden photo?</span></span>
        <span class="bz-calls"><button type="button" class="tm-btn" data-photo="right">Right +${PHOTO_RIGHT}</button><button type="button" class="tm-btn quiet" data-photo="wrong">Wrong −${PHOTO_WRONG}</button><button type="button" class="bz-link" data-photo="skip">Skip</button></span>`;
    },
    reset() { passed = -1; }
  };
})();
