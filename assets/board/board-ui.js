/* Quiz board screens: builds the header, the help screen, the new-game prompt, the toast and the end-of-quiz tip.
   Shared by every quiz page. board.js calls BoardUI.mount() once, before the engine starts. Styles: /assets/board/board.css.

   WHAT A QUIZ PAGE SUPPLIES (window.BOARD_CONFIG, plus QUIZ.meta.title and QUIZ.meta.subtitle for the heading)
     answersLink   { href: "answers/", label: "Title list" }   the header link to the host's answer page (optional)
     rules         { turn: [...], scoring: "..." }             the Rules pop-up, see /assets/board/rules.js (optional)
     tipRef        "bollyquiz-my-quiz"      tags the end-of-quiz tip-jar link, so its clicks can be told apart
     resetNote     "clears the game"        finishes "This puts every tile back on all three boards and ..."
     help          { sections: [...], notes: [...] }          what is specific to this quiz's help screen:
                     sections: [{ title: "Question", keys: [["<kbd>Space</kbd>", "Next clue"], ...] }, ...]
                     notes:    ["<b>How a turn goes:</b> ...", ...]   paragraphs under the key lists (HTML)
   The Board section of the help screen is the same for every quiz and lives here. The page's static #help shell holds
   #help-content (filled from here), a folded <details> list of the other quizzes (static, for search engines) and the
   two copyright lines.

   The tip jar pop-up shown after each finished board lives in /assets/board/tip-popup.js. */
(function () {
  "use strict";

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const HOME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/></svg>';

  // The same for every quiz. [keys, what it does]
  const BOARD_KEYS = [
    ["<kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd>", "Move highlight"],
    ["<kbd>Enter</kbd> / <kbd>Space</kbd>", "Open square"],
    ["<kbd>U</kbd>", "Undo last lift"],
    ["<kbd>Ctrl</kbd>+<kbd>1</kbd><kbd>2</kbd><kbd>3</kbd>", "Switch board (plain <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> also works)"],
    ["<kbd>Shift</kbd>+<kbd>Enter</kbd>", "Lift all remaining tiles"],
    ["<kbd>S</kbd>", "Save a backup file to Downloads"],
    ["<kbd>L</kbd>", "Load a backup file"],
    ["<kbd>Shift</kbd>+<kbd>N</kbd>", "New game (asks first)"],
    ["<kbd>C</kbd>", "What's on this board (the categories)"],
    ["<kbd>H</kbd>", "Show or hide these controls"]
  ];

  const section = (title, keys) =>
    `<section>
        <h3 class="display">${esc(title)}</h3>
        <dl>
          ${keys.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("\n          ")}
        </dl>
      </section>`;

  function header(cfg, quiz) {
    const meta = quiz.meta || {};
    const tabs = quiz.boards.map((b, i) =>
      `<button class="board-tab" role="tab" tabindex="-1" data-board="${b.id}"><span class="bt-label">Board ${i + 1}</span><span class="bt-bar"><i></i></span></button>`).join("\n        ");
    const hasIntro = !!window.BoardIntro;
    const answers = cfg.answersLink
      ? `<a class="key-hint answers-link" href="${esc(cfg.answersLink.href)}" target="_blank" rel="noopener" data-umami-event="answer-sheet-click" data-umami-event-location="board">${esc(cfg.answersLink.label)}</a>`
      : "";
    return `<header class="board-header">
    <div class="board-left">
      <a class="home-link" href="/quizzes/" title="All the quizzes" data-umami-event="home-click" data-umami-event-location="board">${HOME_ICON}<span class="display">All quizzes</span></a>
      <nav class="board-switch display" role="tablist" aria-label="Boards">
        ${tabs}
      </nav>
    </div>
    <div class="title-block">
      <div class="kicker display" id="kicker">${esc(meta.subtitle || "")}</div>
      <h1 class="display${(meta.title || "").length > 12 ? " long" : ""}" id="title">${esc(meta.title || "")}</h1>
    </div>
    <div class="board-status">
      <div class="board-links">
      ${cfg.rules ? '<button type="button" class="key-hint cats-link" data-rules-open>Rules</button>' : ""}
      ${hasIntro ? '<button type="button" class="key-hint cats-link" data-board-intro-open>Categories</button>' : ""}
      ${cfg.teams ? '<button type="button" class="key-hint cats-link" data-teams-open>Teams</button>' : ""}
      ${cfg.host ? '<button type="button" class="key-hint cats-link" data-host-open>Host\'s phone</button>' : ""}
      ${answers}
      <button type="button" class="key-hint cats-link" data-menu-open title="New game, undo, backups and keys (H)">Controls</button>
      </div>
      <span class="readout display" id="readout">0 / 25 lifted</span>
    </div>
  </header>
  <div id="boards"></div>
  ${cfg.tipRef ? `<p class="end-tip" id="end-tip" hidden>Had fun? <a href="https://ko-fi.com/kavyaj?ref=${encodeURIComponent(cfg.tipRef)}" target="_blank" rel="noopener" data-umami-event="tip-jar-click" data-umami-event-location="endscreen">The tip jar keeps the next quiz coming.</a>${cfg.nextQuiz ? ` Next up: <a href="${esc(cfg.nextQuiz.href)}" data-umami-event="next-quiz-click">${esc(cfg.nextQuiz.label)}</a>.` : ""}</p>` : '<p class="end-tip" id="end-tip" hidden></p>'}`;
  }

  function help(cfg) {
    const h = cfg.help || {};
    const boardKeys = BOARD_KEYS.filter(r => window.BoardIntro || r[0] !== "<kbd>C</kbd>");
    if (cfg.teams) boardKeys.splice(-1, 0, ["<kbd>T</kbd>", "Teams: names, scores and whose turn"]);
    const sections = [["Board", boardKeys]]
      .concat((h.sections || []).map(s => [s.title, s.keys]));
    // Everything here that has a key also has a button, so a phone or tablet can do it too.
    return `<div class="menu-head"><h2 class="display">Controls</h2><button type="button" class="menu-x" aria-label="Close">✕</button></div>
    <div class="menu-btns">
      <button type="button" class="menu-btn display main" data-menu="new">New game</button>
      <button type="button" class="menu-btn display" data-menu="undo">Undo last ${cfg.teams ? "turn" : "lift"}</button>
      <button type="button" class="menu-btn display" data-menu="save">Save a backup</button>
      <button type="button" class="menu-btn display" data-menu="load">Load a backup</button>
      <button type="button" class="menu-btn display" data-menu="lift">Lift all tiles</button>
    </div>
    <h2 class="display keys-only">Host keys</h2>
    <div class="help-grid keys-only">
      ${sections.map(([t, k]) => section(t, k)).join("\n      ")}
    </div>
    ${(h.notes || []).map(n => `<p class="help-foot">${n}</p>`).join("\n    ")}`;
  }

  function mount(cfg, quiz) {
    const need = sel => {
      const el = document.querySelector(sel);
      if (!el) throw new Error("board-ui.js: the page needs an element matching " + sel + " (see the notes at the top of board-ui.js).");
      return el;
    };
    need("#board-view").innerHTML = header(cfg, quiz);
    need("#help-content").innerHTML = help(cfg);

    const extra = document.createElement("div");
    extra.innerHTML =
      `<div id="confirm" hidden>
  <div class="confirm-card frame">
    <h2 class="display">Start a new game?</h2>
    <p>This puts every tile back on all three boards and ${esc(cfg.resetNote || "clears the game")}. If you might want this game back, save a backup under Controls first.</p>
    <div class="confirm-keys">
      <button type="button" class="menu-btn display main" data-confirm="yes">Start a new game <kbd>Enter</kbd></button>
      <button type="button" class="menu-btn display" data-confirm="no">Cancel <kbd>Esc</kbd></button>
    </div>
  </div>
</div>
<div id="toast" role="status"></div>
<input type="file" id="load-file" accept=".json,application/json" hidden>`;
    while (extra.firstChild) document.body.appendChild(extra.firstChild);
  }

  window.BoardUI = { mount };
})();
