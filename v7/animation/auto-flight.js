'use strict';
// Isolated G001 automatic ball-flight controller.
// Consumes authoritative play events only. Never calculates outcomes or mutates game state.
(() => {
  const prefersReduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = null;
  let raf = null;

  function positions(outcome) {
    // Distinct visual landing zones for each simulated outcome. Purely presentational.
    const map = {
      out: { x: 50, y: 48 },
      single: { x: 66, y: 61 },
      double: { x: 76, y: 40 },
      triple: { x: 23, y: 38 },
      homer: { x: 50, y: 12 }
    };
    return map[outcome] || map.out;
  }

  function animate(field, outcome, onDone) {
    if (!field) return;
    const ball = field.querySelector('.outcome-ball');
    if (!ball) return;
    field.dataset.outcome = outcome;
    ball.classList.remove('flight-playing');
    void ball.offsetWidth;
    if (prefersReduced()) {
      ball.style.left = positions(outcome).x + '%';
      ball.style.top = positions(outcome).y + '%';
      ball.style.display = 'block';
      if (onDone) onDone();
      return;
    }
    ball.classList.add('flight-playing');
    const done = () => {
      ball.classList.remove('flight-playing');
      if (onDone) onDone();
    };
    ball.addEventListener('animationend', done, { once: true });
  }

  window.HitLabAutoFlight = {
    play(field, outcome, onDone) {
      if (current) this.skip();
      current = { field, outcome };
      animate(field, outcome, onDone);
    },
    skip() {
      if (!current) return;
      const { field, outcome } = current;
      const ball = field.querySelector('.outcome-ball');
      if (ball) {
        ball.classList.remove('flight-playing');
        const p = positions(outcome);
        ball.style.left = p.x + '%';
        ball.style.top = p.y + '%';
        ball.style.display = 'block';
      }
      current = null;
    },
    replay() {
      if (!current) return;
      const { field, outcome } = current;
      this.play(field, outcome);
    }
  };
})();
