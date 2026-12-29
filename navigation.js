/* =========================================================
   Navegación de la historia, revelación progresiva de textos,
   celebración y reinicio.
   ========================================================= */

(function () {
  'use strict';

  const stages = Array.from(document.querySelectorAll('.stage'));
  const celebrationEl = document.getElementById('celebration');
  const resetBtn = document.getElementById('reset-btn');
  const kickerEl = document.getElementById('reveal-kicker');
  const ruleEl = document.getElementById('reveal-rule');
  const mainEl = document.getElementById('reveal-main');
  const sparks = Array.from(document.querySelectorAll('.reveal-spark'));

  let currentIndex = 0;
  let isSwitching = false;
  let timers = [];

  const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function schedule(fn, ms) {
    const id = setTimeout(() => {
      timers = timers.filter((t) => t !== id);
      fn();
    }, ms);
    timers.push(id);
    return id;
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  /* Divide el texto en palabras conservando EXACTAMENTE los espacios
     y la puntuación originales (los espacios quedan como nodos de texto). */
  function prepareReveal(el) {
    if (!el.dataset.originalText) el.dataset.originalText = el.textContent;
    const text = el.dataset.originalText;
    const parts = text.split(/(\s+)/);
    const fragment = document.createDocumentFragment();
    let wordIndex = 0;

    parts.forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) {
        fragment.appendChild(document.createTextNode(part));
      } else {
        const span = document.createElement('span');
        span.className = 'word';
        span.style.setProperty('--i', String(wordIndex++));
        span.textContent = part;
        fragment.appendChild(span);
      }
    });

    el.textContent = '';
    el.appendChild(fragment);
    el.classList.remove('is-revealed');
    return wordIndex;
  }

  function reveal(el, stepMs) {
    if (!el) return 0;
    const count = prepareReveal(el);
    if (stepMs) el.style.setProperty('--reveal-step', stepMs + 'ms');
    // Forzar un frame para que la animación arranque desde el inicio
    void el.offsetWidth;
    el.classList.add('is-revealed');
    return count;
  }

  function clearRevealsIn(stage) {
    stage.querySelectorAll('[data-reveal]').forEach((el) => {
      el.classList.remove('is-revealed');
      if (el.dataset.originalText) {
        el.textContent = el.dataset.originalText;
        prepareReveal(el);
      }
    });
  }

  function goToStage(index) {
    if (index === currentIndex || index < 0 || index >= stages.length || isSwitching) return;
    const outgoing = stages[currentIndex];
    const incoming = stages[index];
    isSwitching = true;

    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-exiting');
    outgoing.setAttribute('aria-hidden', 'true');
    schedule(() => outgoing.classList.remove('is-exiting'), 850);

    clearRevealsIn(incoming);
    incoming.scrollTop = 0;
    incoming.classList.add('is-active');
    incoming.setAttribute('aria-hidden', 'false');
    document.body.classList.toggle('is-framed', index !== 7);
    currentIndex = index;
    onEnter(index);

    schedule(() => { isSwitching = false; }, 260);
  }

  function onEnter(index) {
    const stage = stages[index];
    const step = prefersReduced() ? 0 : 42;

    if (index === 1 || index === 2 || index === 3) {
      schedule(() => stage.querySelectorAll('[data-reveal]').forEach((el) => reveal(el)), 240);
      return;
    }

    if (index === 4) {
      schedule(() => {
        if (window.MemoriesPuzzle) window.MemoriesPuzzle.start(celebrate);
      }, 120);
      return;
    }

    if (index === 5) {
      kickerEl.classList.remove('is-shown');
      ruleEl.classList.remove('is-shown');
      sparks.forEach((s) => s.classList.remove('is-shown'));
      mainEl.classList.remove('is-revealed');
      schedule(() => {
        kickerEl.classList.add('is-shown');
        ruleEl.classList.add('is-shown');
        sparks.forEach((s) => s.classList.add('is-shown'));
      }, 180);
      schedule(() => reveal(mainEl, 130), prefersReduced() ? 200 : 1500);
      return;
    }

    if (index === 6) {
      const stepMs = prefersReduced() ? 0 : 34;
      schedule(() => {
        const words = reveal(stage.querySelector('[data-reveal]'), stepMs);
        const readingTime = prefersReduced() ? 1700 : words * stepMs + 620 + 1700;
        schedule(() => goToStage(7), readingTime);
      }, 260);
      return;
    }
  }

  /* Confeti de papel en la paleta, sin elementos estridentes */
  function celebrate() {
    if (prefersReduced() || !celebrationEl) return;
    const colors = ['#f2dce0', '#a2474e', '#e5d5cb', '#fffdf9', '#d8b7b9', '#c8aFA3'];
    const bits = [];

    for (let i = 0; i < 30; i++) {
      const bit = document.createElement('span');
      bit.className = 'confetti-bit';
      bit.style.left = Math.random() * 100 + '%';
      bit.style.background = colors[i % colors.length];
      bit.style.setProperty('--delay', (Math.random() * .45).toFixed(2) + 's');
      bit.style.setProperty('--dur', (2.4 + Math.random() * 1.3).toFixed(2) + 's');
      bit.style.setProperty('--drift', ((Math.random() - .5) * 140).toFixed(0) + 'px');
      bit.style.setProperty('--spin', ((Math.random() - .5) * 720).toFixed(0) + 'deg');
      bit.style.width = (6 + Math.random() * 5).toFixed(0) + 'px';
      bit.style.height = (9 + Math.random() * 7).toFixed(0) + 'px';
      celebrationEl.appendChild(bit);
      bits.push(bit);
    }

    schedule(() => bits.forEach((b) => b.remove()), 4500);
  }

  function resetExperience() {
    clearTimers();
    stages.forEach(clearRevealsIn);
    kickerEl.classList.remove('is-shown');
    ruleEl.classList.remove('is-shown');
    mainEl.classList.remove('is-revealed');
    sparks.forEach((s) => s.classList.remove('is-shown'));
    if (celebrationEl) celebrationEl.innerHTML = '';
    if (window.MemoriesPuzzle) window.MemoriesPuzzle.reset();
    document.body.classList.add('is-framed');
    isSwitching = false;

    if (currentIndex === 0) {
      const intro = stages[0];
      intro.classList.remove('is-active');
      void intro.offsetWidth;
      intro.classList.add('is-active');
    } else {
      goToStage(0);
    }
  }

  function init() {
    document.querySelectorAll('[data-reveal]').forEach(prepareReveal);
    if (window.MemoriesPuzzle) window.MemoriesPuzzle.init();

    document.querySelectorAll('[data-next]').forEach((btn) => {
      btn.addEventListener('click', () => goToStage(Number(btn.dataset.next)));
    });

    if (resetBtn) resetBtn.addEventListener('click', resetExperience);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
