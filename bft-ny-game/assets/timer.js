/* Timer tiles (promptType "timer"), a plug-in for board.js.
   { seconds: 10, prompt: "..." }                       visible countdown
   { seconds: 30, prompt: "...", hiddenClock: true }    Body Clock: no digits on screen, just a buzzer at the end */
(() => {
  "use strict";
  let $, esc, qv, currentCell, fitQuestion, renderQuestion;
  let phase = "ready", endsAt = 0, ticker = null, lastShown = null;   // phase: ready | running | done
  let audio = null;

  function beep(freq, ms) {
    try {
      audio = audio || new AudioContext();
      audio.resume();
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
      o.type = "square"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + ms / 1000);
    } catch (e) { /* no sound available: the screen still shows time's up */ }
  }

  function show(text, words) {
    const el = $(".timer-clock", qv);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("words", !!words);
    el.classList.toggle("up", phase === "done");
    renderQuestion();   // updates the button label and refits the text
  }

  function stop() { clearInterval(ticker); ticker = null; }

  function start() {
    const cell = currentCell().cell;
    stop();
    phase = "running";
    lastShown = null;
    endsAt = Date.now() + cell.seconds * 1000;   // measured against the clock, so a slow laptop can't stretch it
    beep(880, 200);
    if (cell.hiddenClock) show("Eyes shut…", true);
    const tick = () => {
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      if (left <= 0) {
        stop();
        phase = "done";
        beep(440, 1200);
        show("Time!", true);
      } else if (!cell.hiddenClock && left !== lastShown) {
        lastShown = left;
        show(left);
        if (left <= 3) beep(660, 120);
      }
    };
    tick();
    ticker = setInterval(tick, 50);
  }

  (window.BOARD_PLUGINS = window.BOARD_PLUGINS || []).push({
    promptType: "timer",
    init(ctx) { ({ $, esc, qv, currentCell, fitQuestion, renderQuestion } = ctx); },
    open() { stop(); phase = "ready"; },
    close: stop,
    body: cell => `<div class="timer">
        <div class="timer-prompt display">${esc(cell.prompt)}</div>
        <div class="timer-clock display${cell.hiddenClock ? " words" : ""}">${cell.hiddenClock ? "Ready?" : cell.seconds}</div>
      </div>`,
    actionLabel: () => phase === "ready" ? "Start the clock" : "Reveal answer",
    advance() {
      if (phase === "ready") { start(); return true; }
      stop();
      return false;
    },
    key(e) {
      if (e.code !== "KeyR" || e.repeat) return false;
      e.preventDefault();
      start();
      return true;
    }
  });
})();
