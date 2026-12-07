/* Bollywood games hub: scroll reveal and the "spin the reel" picker. No dependencies. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Cards rise in as they scroll into view. */
  var items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || reduce) {
    items.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el, i) { el.style.transitionDelay = (i % 3) * 0.08 + "s"; io.observe(el); });
  }

  /* The reel: flicks through titles, slows down and lands on one of the two games. */
  var spin = document.getElementById("reelSpin");
  var win = document.querySelector(".reel-window");
  var name = document.getElementById("reelName");
  var why = document.getElementById("reelWhy");
  var go = document.getElementById("reelGo");
  if (!spin || !win) return;

  var games = [
    { title: "First Day First Show", href: "/quiz-1/", why: "It's a trivia night. Posters, emoji plots, song clips and one question in office jargon." },
    { title: "Housefull", href: "/quiz-2/", why: "It's a charades night. Somebody's about to act out a very long film title in 60 seconds." }
  ];
  var flicker = ["First Day First Show", "Housefull", "Interval 🍿", "First Day First Show", "Housefull", "Paisa Vasool (soon!)", "Housefull", "First Day First Show"];
  var busy = false;

  function land(g) {
    win.classList.remove("spinning");
    name.textContent = g.title;
    void win.offsetWidth;
    win.classList.add("landed");
    why.textContent = g.why;
    go.href = g.href;
    go.hidden = false;
    spin.textContent = "Spin again";
    busy = false;
  }

  spin.addEventListener("click", function () {
    if (busy) return;
    busy = true;
    var pick = games[Math.floor(Math.random() * games.length)];
    go.hidden = true;
    win.classList.remove("landed");
    why.textContent = "Rolling…";
    if (reduce) { land(pick); return; }
    win.classList.add("spinning");
    var i = 0, delay = 60, steps = 15 + Math.floor(Math.random() * 3);
    (function tick() {
      name.textContent = flicker[i % flicker.length];
      i++;
      if (i >= steps) { land(pick); return; }
      if (i > steps - 6) win.classList.remove("spinning");
      delay *= 1.12;
      setTimeout(tick, delay);
    })();
  });
})();
