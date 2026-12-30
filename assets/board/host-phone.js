/* "Host, grab your phone": the pop-up with the QR code for the page where the host sees the titles.
   Uses the pop-up frame in /assets/board-intro.css; its own styles are at the end of /assets/board/board.css.

   It shows once, at the start of a game (after "Who's playing?", before the categories), and then waits behind the
   "Host's phone" link in the board header. A game already under way when the page opens isn't interrupted.
   "No phone?" switches the squares to hold-to-peek until the host opens this again and picks the phone.

   A quiz turns it on with host: { href, label, qr, text, peek } in window.BOARD_CONFIG, and loads this file before board.js.
   text is what the host does with the page. peek: true adds "No phone?", for charades only.
     BoardHost.init({ config, storageKey, isBoardView, hasProgress, onChange, track })   once
     BoardHost.boardShown()   from renderBoard(): opens it if this game hasn't shown it yet
     BoardHost.reset()        on New game
     BoardHost.isOpen()       while it is open it owns the keyboard
     BoardHost.peek() / .setPeek(bool)   whether squares use hold-to-peek */
(function () {
  "use strict";

  const esc = s => String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let hooks = null, root = null, pop = null, isOpen = false;
  let mode = null;          // null: not shown in this game yet | "phone" | "peek"

  function save() {
    try { if (mode) localStorage.setItem(hooks.storageKey, mode); else localStorage.removeItem(hooks.storageKey); } catch (e) { /* private mode: this visit only */ }
  }
  const bulbs = () => { if (window.BoardIntro) BoardIntro.layoutBulbs(root.querySelector(".bq-intro__bulbs"), pop); };

  function open() {
    if (isOpen || !hooks.isBoardView()) return;
    isOpen = true;
    root.hidden = false;
    bulbs();
    root.querySelector(".bq-intro__go").focus({ preventScroll: true });
  }

  function close(next) {
    if (!isOpen) return;
    isOpen = false;
    root.hidden = true;
    mode = next; save();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // so Space/Enter drive the board again
    hooks.onChange();
  }

  window.BoardHost = {
    open,
    isOpen: () => isOpen,
    peek: () => mode === "peek",
    setPeek(on) { mode = on ? "peek" : "phone"; save(); },

    init(h) {
      hooks = h;
      const host = h.config.host;
      try { const m = localStorage.getItem(h.storageKey); if (m === "phone" || m === "peek") mode = m; } catch (e) { /* not remembered */ }
      root = document.createElement("div");
      root.className = "bq-intro hp-pop";
      root.hidden = true;
      root.innerHTML = `<div class="bq-intro__pop" role="dialog" aria-modal="true" aria-labelledby="hp-title">
          <div class="bq-intro__bulbs" aria-hidden="true"></div>
          <div class="bq-intro__card">
            <div class="hp-cols">
              <div>
                <h2 class="bq-intro__title" id="hp-title">Host, grab your phone</h2>
                <p class="bq-intro__sub">${esc(host.text)}</p>
              </div>
              <figure class="hp-qr"><img src="${esc(host.qr)}" alt="QR code for ${esc(host.label)}"><figcaption><a href="${esc(host.href)}" target="_blank" rel="noopener" data-umami-event="answer-sheet-click" data-umami-event-location="host-popup">${esc(host.label)}</a></figcaption></figure>
            </div>
            <div class="bq-intro__act">
              <button type="button" class="bq-intro__go">I've got it</button>
              <span class="bq-intro__hint">Find this again under <b>Host's phone</b>.</span>
              ${host.peek ? '<button type="button" class="hp-peek">No phone? Peek on the TV</button>' : ""}
            </div>
          </div>
        </div>`;
      document.body.appendChild(root);
      pop = root.querySelector(".bq-intro__pop");
      root.querySelector(".bq-intro__go").addEventListener("click", () => close("phone"));
      if (host.peek) root.querySelector(".hp-peek").addEventListener("click", () => { h.track("host-peek"); close("peek"); });
      const link = document.querySelector("[data-host-open]");
      if (link) {
        link.addEventListener("mousedown", e => e.preventDefault());
        link.addEventListener("click", open);
      }
      window.addEventListener("keydown", e => {
        if (!isOpen) return;
        e.stopImmediatePropagation();
        if (e.altKey || e.metaKey || e.ctrlKey || e.key === "Tab" || /^F\d+$/.test(e.key)) return;   // browser shortcuts and Tab work as normal
        const other = e.target.closest && e.target.closest(".hp-pop a, .hp-peek");
        if (other && (e.key === "Enter" || e.key === " ")) return;                                    // presses the focused link
        e.preventDefault();
        if (!e.repeat && (e.key === "Enter" || e.key === " " || e.key === "Escape")) close(mode || "phone");
      }, true);
      window.addEventListener("resize", () => { if (isOpen) bulbs(); });
    },

    boardShown() {
      if (mode || isOpen || !hooks.isBoardView()) return;
      if (hooks.hasProgress()) { mode = "phone"; save(); return; }
      open();
    },

    reset() { mode = null; save(); }
  };
})();
