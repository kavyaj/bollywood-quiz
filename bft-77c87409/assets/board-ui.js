/* Builds the header, the help screen, the new-game prompt and the toast. board.js calls BoardUI.mount() once at the start. */
(function () {
  "use strict";

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // The same for every quiz. [keys, what it does]
  const BOARD_KEYS = [
    ["<kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd>", "Move highlight"],
    ["<kbd>Enter</kbd> / <kbd>Space</kbd>", "Open square"],
    ["<kbd>U</kbd>", "Undo last lift"],
    ["<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd>", "Switch round"],
    ["<kbd>Shift</kbd>+<kbd>Enter</kbd>", "Lift all remaining tiles"],
    ["<kbd>S</kbd>", "Save a backup file to Downloads"],
    ["<kbd>L</kbd>", "Load a backup file"],
    ["<kbd>Shift</kbd>+<kbd>N</kbd>", "New game (asks first)"],
    ["<kbd>C</kbd>", "What's in this round (the categories)"],
    ["<kbd>H</kbd>", "Toggle this help"]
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
      `<button class="board-tab" role="tab" tabindex="-1" data-board="${b.id}"><span class="bt-label">Round ${i + 1}</span><span class="bt-bar"><i></i></span></button>`).join("\n        ");
    return `<header class="board-header">
    <div class="board-left">
      <img class="logo" src="assets/bft-logo-white.svg" alt="BFT">
      <nav class="board-switch display" role="tablist" aria-label="Boards">
        ${tabs}
      </nav>
    </div>
    <div class="title-block">
      <div class="kicker display" id="kicker">${esc(meta.subtitle || "")}</div>
      <h1 class="display" id="title">${esc(meta.title || "")}</h1>
    </div>
    <div class="board-status">
      <span class="key-hint"><kbd>H</kbd> keys</span>
      <button type="button" class="key-hint cats-link" data-board-intro-open>Categories</button>
      <span class="readout display" id="readout">0 / 25 lifted</span>
    </div>
  </header>
  <div id="boards"></div>`;
  }

  function help(cfg) {
    const h = cfg.help || {};
    const sections = [["Board", BOARD_KEYS]]
      .concat((h.sections || []).map(s => [s.title, s.keys]));
    return `<h2 class="display">Host keys</h2>
    <div class="help-grid">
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
    <p>This puts every tile back on all three rounds and clears the game. Save a backup first with <kbd>S</kbd> if you might want this session back.</p>
    <div class="confirm-keys"><kbd>Enter</kbd> start new game &nbsp;·&nbsp; <kbd>Esc</kbd> cancel</div>
  </div>
</div>
<div id="toast" role="status"></div>
<input type="file" id="load-file" accept=".json,application/json" hidden>`;
    while (extra.firstChild) document.body.appendChild(extra.firstChild);
  }

  window.BoardUI = { mount };
})();
