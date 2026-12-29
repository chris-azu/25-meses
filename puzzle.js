/* =========================================================
   Rompecabezas de 6 piezas — Pointer Events (mouse + touch)
   Todas las posiciones se calculan en píxeles dentro de
   #puzzle-stage y se guardan normalizadas para sobrevivir
   a cambios de tamaño y rotación de pantalla.
   ========================================================= */

(function () {
  'use strict';

  const ROWS = 2;
  const COLS = 3;
  const TOTAL = ROWS * COLS;
  const SNAP_RATIO = 0.45;
  const TAP_THRESHOLD = 6;

  let stageEl, boardEl, gridEl, trayEl, piecesEl, hintEl;
  let hintBtn, shuffleBtn, progressEl, doneEl;
  let slots = [];
  let pieces = [];
  let placedCount = 0;
  let selectedPiece = null;
  let activeDrag = null;
  let hintTimer = null;
  let doneTimer = null;
  let onCompleteCb = null;
  let initialized = false;
  let geometry = null;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function init() {
    stageEl = document.getElementById('puzzle-stage');
    boardEl = document.getElementById('puzzle-board');
    gridEl = document.getElementById('puzzle-grid');
    trayEl = document.querySelector('.puzzle-tray');
    piecesEl = document.getElementById('puzzle-pieces');
    hintEl = document.getElementById('hint-overlay');
    hintBtn = document.getElementById('hint-btn');
    shuffleBtn = document.getElementById('shuffle-btn');
    progressEl = document.getElementById('puzzle-progress');
    doneEl = document.getElementById('puzzle-done');

    if (!stageEl || !gridEl || !piecesEl) return;

    build();
    initialized = true;

    hintBtn.addEventListener('click', showHint);
    shuffleBtn.addEventListener('click', () => reset());

    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        if (initialized && stageEl.offsetWidth > 0) relayout();
      }).observe(stageEl);
    } else {
      window.addEventListener('resize', () => {
        if (initialized && stageEl.offsetWidth > 0) relayout();
      });
    }
    window.addEventListener('orientationchange', () => {
      setTimeout(() => { if (initialized) relayout(); }, 180);
    });
  }

  function build() {
    gridEl.innerHTML = '';
    piecesEl.innerHTML = '';
    slots = [];
    pieces = [];

    for (let i = 0; i < TOTAL; i++) {
      const row = Math.floor(i / COLS);
      const col = i % COLS;
      const bgX = col * 50 + '%';
      const bgY = row * 100 + '%';

      const slot = document.createElement('div');
      slot.className = 'puzzle-slot';
      slot.dataset.index = String(i);
      slot.style.setProperty('--bg-x', bgX);
      slot.style.setProperty('--bg-y', bgY);
      slot.setAttribute('role', 'button');
      slot.setAttribute('tabindex', '0');
      slot.setAttribute('aria-label', 'Hueco ' + (i + 1) + ' del rompecabezas');
      slot.addEventListener('pointerup', () => tryTapSlot(slot));
      slot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          tryTapSlot(slot);
        }
      });
      gridEl.appendChild(slot);
      slots.push(slot);

      const piece = document.createElement('div');
      piece.className = 'puzzle-piece';
      piece.dataset.index = String(i);
      piece.style.setProperty('--bg-x', bgX);
      piece.style.setProperty('--bg-y', bgY);
      piece.setAttribute('role', 'button');
      piece.setAttribute('tabindex', '0');
      piece.setAttribute('aria-label', 'Pieza ' + (i + 1) + ', arrastrala o tocala para colocarla');
      bindPiece(piece);
      piecesEl.appendChild(piece);
      pieces.push(piece);
    }
  }

  function measure() {
    const stageRect = stageEl.getBoundingClientRect();
    const scale = stageRect.width / (stageEl.offsetWidth || stageRect.width) || 1;
    const rel = (el) => {
      const r = el.getBoundingClientRect();
      return {
        x: (r.left - stageRect.left) / scale,
        y: (r.top - stageRect.top) / scale,
        w: r.width / scale,
        h: r.height / scale
      };
    };

    const slotRects = slots.map(rel);
    geometry = {
      stageW: stageEl.clientWidth,
      stageH: stageEl.clientHeight,
      pieceW: slotRects[0].w,
      pieceH: slotRects[0].h,
      slotRects: slotRects,
      tray: rel(trayEl),
      board: rel(boardEl)
    };

    pieces.forEach((piece) => {
      piece.style.width = geometry.pieceW + 'px';
      piece.style.height = geometry.pieceH + 'px';
    });
  }

  function maxTravel() {
    return {
      x: Math.max(0, geometry.stageW - geometry.pieceW),
      y: Math.max(0, geometry.stageH - geometry.pieceH)
    };
  }

  function setPiecePosition(piece, x, y) {
    const limits = maxTravel();
    x = clamp(x, 0, limits.x);
    y = clamp(y, 0, limits.y);
    piece.style.left = x + 'px';
    piece.style.top = y + 'px';
    piece._nx = limits.x > 0 ? x / limits.x : 0;
    piece._ny = limits.y > 0 ? y / limits.y : 0;
  }

  function positionFromNormalized(piece) {
    const limits = maxTravel();
    return { x: piece._nx * limits.x, y: piece._ny * limits.y };
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function layoutTray() {
    measure();
    const order = shuffleArray(pieces.map((_, i) => i));
    const cellW = geometry.tray.w / COLS;
    const row0Y = geometry.tray.y + 2;
    const row1Y = geometry.tray.y + geometry.tray.h - geometry.pieceH - 4;

    order.forEach((pieceIndex, cell) => {
      const row = Math.floor(cell / COLS);
      const col = cell % COLS;
      const piece = pieces[pieceIndex];
      const x = geometry.tray.x + col * cellW + (cellW - geometry.pieceW) / 2 + (row ? 7 : -4);
      const y = row === 0 ? row0Y : row1Y;
      setPiecePosition(piece, x, y);
      piece._homeNx = piece._nx;
      piece._homeNy = piece._ny;
      piece.style.zIndex = String(2 + cell);
      piece.classList.remove('is-placed', 'is-selected', 'is-returning');
      piece.dataset.placed = 'false';
      piece.tabIndex = 0;
    });
  }

  function relayout() {
    if (!geometry) return;
    measure();
    pieces.forEach((piece) => {
      if (piece.dataset.placed === 'true') {
        const rect = geometry.slotRects[Number(piece.dataset.index)];
        setPiecePosition(piece, rect.x, rect.y);
      } else {
        const pos = positionFromNormalized(piece);
        setPiecePosition(piece, pos.x, pos.y);
      }
    });
    positionHintOverlay();
  }

  function clearTargets() {
    slots.forEach((s) => s.classList.remove('is-target'));
  }

  function highlightTarget(index) {
    clearTargets();
    const slot = slots[index];
    if (slot && !slot.classList.contains('is-filled')) slot.classList.add('is-target');
  }

  function selectPiece(piece) {
    if (piece.dataset.placed === 'true') return;
    if (selectedPiece === piece) {
      deselect();
      return;
    }
    deselect();
    selectedPiece = piece;
    piece.classList.add('is-selected');
    piece.style.zIndex = '9';
    highlightTarget(Number(piece.dataset.index));
  }

  function deselect() {
    if (selectedPiece) {
      selectedPiece.classList.remove('is-selected');
      if (selectedPiece.style.zIndex === '9') selectedPiece.style.zIndex = '';
    }
    selectedPiece = null;
    clearTargets();
  }

  function bindPiece(piece) {
    piece.addEventListener('pointerdown', (e) => {
      if (piece.dataset.placed === 'true' || activeDrag) return;
      e.preventDefault();
      try { piece.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
      deselect();
      piece.classList.remove('is-returning');
      piece.classList.add('is-dragging');
      piece.style.zIndex = '10';
      activeDrag = {
        piece: piece,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: parseFloat(piece.style.left) || 0,
        originY: parseFloat(piece.style.top) || 0,
        moved: false
      };
      highlightTarget(Number(piece.dataset.index));
    });

    piece.addEventListener('pointermove', (e) => {
      if (!activeDrag || activeDrag.piece !== piece || activeDrag.pointerId !== e.pointerId) return;
      const dx = e.clientX - activeDrag.startX;
      const dy = e.clientY - activeDrag.startY;
      if (!activeDrag.moved && Math.hypot(dx, dy) > TAP_THRESHOLD) activeDrag.moved = true;
      setPiecePosition(piece, activeDrag.originX + dx, activeDrag.originY + dy);
    });

    const finish = (e) => {
      if (!activeDrag || activeDrag.piece !== piece || activeDrag.pointerId !== e.pointerId) return;
      const drag = activeDrag;
      activeDrag = null;
      try { piece.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
      piece.classList.remove('is-dragging');
      clearTargets();
      if (e.type === 'pointercancel') {
        returnPieceHome(piece);
        return;
      }
      if (!drag.moved) {
        piece.style.zIndex = '';
        selectPiece(piece);
        return;
      }
      if (piece.style.zIndex === '10') piece.style.zIndex = '';
      trySnap(piece);
    };

    piece.addEventListener('pointerup', finish);
    piece.addEventListener('pointercancel', finish);

    piece.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectPiece(piece);
      }
    });
  }

  function trySnap(piece) {
    const index = Number(piece.dataset.index);
    const target = geometry.slotRects[index];
    const cx = parseFloat(piece.style.left) + geometry.pieceW / 2;
    const cy = parseFloat(piece.style.top) + geometry.pieceH / 2;
    const tcx = target.x + target.w / 2;
    const tcy = target.y + target.h / 2;
    const dist = Math.hypot(cx - tcx, cy - tcy);
    const threshold = Math.max(geometry.pieceW, geometry.pieceH) * SNAP_RATIO;

    if (dist <= threshold) {
      placePiece(piece);
      return;
    }

    const droppedOnWrongSlot = geometry.slotRects.some((s, i) =>
      i !== index &&
      Math.abs(cx - (s.x + s.w / 2)) < s.w * 0.55 &&
      Math.abs(cy - (s.y + s.h / 2)) < s.h * 0.55
    );
    if (droppedOnWrongSlot) {
      flashWrong(slots[index]);
      returnPieceHome(piece);
    }
  }

  function returnPieceHome(piece) {
    piece.classList.add('is-returning');
    const limits = maxTravel();
    setPiecePosition(piece, piece._homeNx * limits.x, piece._homeNy * limits.y);
    setTimeout(() => piece.classList.remove('is-returning'), 380);
  }

  function flashWrong(el) {
    if (!el) return;
    el.classList.remove('is-wrong');
    void el.offsetWidth;
    el.classList.add('is-wrong');
    setTimeout(() => el.classList.remove('is-wrong'), 420);
  }

  function tryTapSlot(slot) {
    const index = Number(slot.dataset.index);
    if (slot.classList.contains('is-filled')) return;
    if (!selectedPiece) return;

    if (Number(selectedPiece.dataset.index) === index) {
      placePiece(selectedPiece);
    } else {
      flashWrong(slot);
      flashWrong(selectedPiece);
    }
  }

  function placePiece(piece) {
    const index = Number(piece.dataset.index);
    const rect = geometry.slotRects[index];
    deselect();
    piece.classList.add('is-placed');
    piece.classList.remove('is-dragging', 'is-returning', 'is-selected');
    piece.dataset.placed = 'true';
    piece.tabIndex = -1;
    piece.setAttribute('aria-label', 'Pieza ' + (index + 1) + ' colocada');
    setPiecePosition(piece, rect.x, rect.y);
    slots[index].classList.add('is-filled');
    placedCount++;
    updateProgress();

    if (placedCount === TOTAL) complete();
  }

  function updateProgress() {
    progressEl.textContent = placedCount === TOTAL
      ? '6 de 6 piezas · listo'
      : placedCount + ' de 6 piezas';
  }

  function positionHintOverlay() {
    if (!geometry) return;
    const b = geometry.board;
    hintEl.style.left = b.x + 6 + 'px';
    hintEl.style.top = b.y + 6 + 'px';
    hintEl.style.width = b.w - 12 + 'px';
    hintEl.style.height = b.h - 12 + 'px';
  }

  function showHint() {
    if (!geometry) measure();
    positionHintOverlay();
    hintEl.classList.add('is-visible');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.remove('is-visible'), 2600);
  }

  function hideHint() {
    clearTimeout(hintTimer);
    hintEl.classList.remove('is-visible');
  }

  function complete() {
    boardEl.classList.add('is-complete');
    trayEl.style.opacity = '.45';
    if (typeof onCompleteCb === 'function') onCompleteCb();
    clearTimeout(doneTimer);
    doneTimer = setTimeout(() => {
      doneEl.classList.add('is-visible');
      const rect = doneEl.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 16) {
        doneEl.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'nearest' });
      }
    }, prefersReduced() ? 120 : 700);
  }

  function reset() {
    clearTimeout(hintTimer);
    clearTimeout(doneTimer);
    hideHint();
    activeDrag = null;
    deselect();
    placedCount = 0;
    boardEl.classList.remove('is-complete');
    trayEl.style.opacity = '';
    doneEl.classList.remove('is-visible');
    slots.forEach((s) => s.classList.remove('is-filled', 'is-target', 'is-wrong'));
    updateProgress();
    if (stageEl.offsetWidth > 0) layoutTray();
  }

  function start(cb) {
    if (typeof cb === 'function') onCompleteCb = cb;
    reset();
  }

  window.MemoriesPuzzle = {
    init: init,
    start: start,
    reset: reset,
    relayout: relayout
  };
})();
