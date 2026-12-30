/* The Rules pop-up for the quiz boards: how a turn goes and how scoring works. Styles: the end of /assets/board/board.css.
   It uses the pop-up frame in /assets/board-intro.css.

   A quiz turns it on with rules in window.BOARD_CONFIG, and loads this file before board-ui.js:
     rules: {
       turn:    ["<b>Pick a square.</b> ...", ...]     the steps, in order (HTML)
       scoring: "<table>...</table>"                   HTML, or a function that returns it
     }
   Anything with data-rules-open opens it: the Rules link in the header (built by board-ui.js) and the teams pop-up.
   While it is open it owns the keyboard, so load it before teams.js and host-phone.js. */
(function () {
  "use strict";

  let root = null, from = null;
  const isOpen = () => !!root && root.isConnected;
  const bulbs = () => { if (isOpen() && window.BoardIntro) BoardIntro.layoutBulbs(root.querySelector(".bq-intro__bulbs"), root.querySelector(".bq-intro__pop")); };

  function build() {
    const rules = window.BOARD_CONFIG.rules;
    root = document.createElement("div");
    root.className = "bq-intro ru-pop";
    root.innerHTML = `<div class="bq-intro__pop" role="dialog" aria-modal="true" aria-labelledby="ru-title">
        <div class="bq-intro__bulbs" aria-hidden="true"></div>
        <div class="bq-intro__card">
          <h2 class="bq-intro__title" id="ru-title">Rules</h2>
          <div class="ru-cols">
            <section><h3>A turn</h3><ol>${rules.turn.map(t => `<li>${t}</li>`).join("")}</ol></section>
            <section><h3>Scoring</h3>${typeof rules.scoring === "function" ? rules.scoring() : rules.scoring}</section>
          </div>
          <div class="bq-intro__act"><button type="button" class="bq-intro__go">Got it</button></div>
        </div>
      </div>`;
    root.querySelector(".bq-intro__go").addEventListener("click", close);
  }

  function open(link) {
    if (isOpen()) return;
    if (!root) build();
    from = link;
    document.body.appendChild(root);
    root.querySelector(".bq-intro__card").scrollTop = 0;
    bulbs();
    root.querySelector(".bq-intro__go").focus({ preventScroll: true });
  }

  function close() {
    root.remove();
    if (from.closest(".bq-intro")) from.focus({ preventScroll: true });   // back to the pop-up it opened from; otherwise the board gets the keyboard
    else from.blur();
  }

  document.addEventListener("click", e => { const b = e.target.closest("[data-rules-open]"); if (b) open(b); });
  window.addEventListener("resize", bulbs);
  window.addEventListener("keydown", e => {
    if (!isOpen()) return;
    e.stopImmediatePropagation();
    if (e.altKey || e.metaKey || e.ctrlKey || /^F\d+$/.test(e.key)) return;    // browser shortcuts work as normal
    const card = root.querySelector(".bq-intro__card");
    if (e.key === "ArrowDown" || e.key === "ArrowUp") card.scrollTop += e.key === "ArrowDown" ? 60 : -60;
    e.preventDefault();
    if (!e.repeat && (e.key === "Enter" || e.key === " " || e.key === "Escape")) close();
  }, true);
})();
