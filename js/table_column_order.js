(() => {
  'use strict';

  const rowOrder = new WeakMap();
  const controllers = new WeakMap();
  const storagePrefix = 'site.table-column-order.v1:';
  const dragThreshold = 6;

  function dataCells(row) {
    return [...row.cells].filter(cell => !cell.classList.contains('table-card-actions'));
  }

  function sameMembers(left, right) {
    if (left.length !== right.length) return false;
    const members = new Set(left);
    return right.every(item => members.has(item));
  }

  function sourceCells(row) {
    const cells = dataCells(row);
    const original = rowOrder.get(row);
    if (original && sameMembers(original, cells)) return original;
    rowOrder.set(row, cells);
    return cells;
  }

  function placeCells(row, desired, current) {
    if (desired.every((cell, index) => current[index] === cell)) return false;
    for (const [index, cell] of desired.entries()) {
      const next = current[index];
      if (cell === next) continue;
      row.insertBefore(cell, next);
      current.splice(current.indexOf(cell), 1);
      current.splice(index, 0, cell);
    }
    return true;
  }

  function readOrder(key) {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      return Array.isArray(saved) ? [...new Set(saved.filter(value => typeof value === 'string'))] : [];
    } catch {
      return [];
    }
  }

  function migratePlayOrder(order, anchorKey, playKey) {
    if (!order.includes(anchorKey) || !order.includes(playKey)) return order;
    const next = order.filter(key => key !== playKey);
    next.splice(next.indexOf(anchorKey) + 1, 0, playKey);
    return next;
  }

  function setup(table, options) {
    if (controllers.has(table)) return;
    const { keyOf, widthKey, resizeEdge } = options;
    // Opted-in tables author the anchor and Play as their first two columns.
    const migrationSuffix = table.hasAttribute('data-play-after-index') ? ':play-after-index'
      : table.hasAttribute('data-play-after-select') ? ':play-after-select' : '';
    const savedOrderKey = () => storagePrefix + widthKey() + migrationSuffix;
    let columnOrder = [];
    let storageKey = '';
    let authoredHeaders = [];
    let drag;
    let frame;
    let suppressClick = false;
    const columnKeys = new WeakMap();
    const keyFor = header => columnKeys.get(header);
    const renderedHeaders = () => [...(table.tHead?.rows[0]?.cells || [])];
    const visible = header => !header.hidden && getComputedStyle(header).display !== 'none';
    const visibleHeaders = () => renderedHeaders().filter(visible);

    function applyOrder() {
      const headers = renderedHeaders();
      if (!headers.length || headers.some(header => header.tagName !== 'TH' || header.colSpan !== 1)) return;
      if (!sameMembers(authoredHeaders, headers)) {
        authoredHeaders = [...headers];
        authoredHeaders.forEach((header, index) => {
          if (!keyFor(header)) columnKeys.set(header, keyOf(header, index));
          if (!header.hasAttribute('tabindex')) header.tabIndex = 0;
          header.setAttribute('aria-keyshortcuts', 'Alt+ArrowLeft Alt+ArrowRight');
        });
      }

      const key = savedOrderKey();
      if (storageKey !== key) {
        storageKey = key;
        columnOrder = readOrder(key);
        if (migrationSuffix && !columnOrder.length) {
          const legacyOrder = readOrder(storagePrefix + widthKey());
          if (legacyOrder.length) {
            columnOrder = migratePlayOrder(legacyOrder, keyFor(authoredHeaders[0]), keyFor(authoredHeaders[1]));
            try { localStorage.setItem(key, JSON.stringify(columnOrder)); } catch {}
          }
        }
      }

      for (const header of authoredHeaders) {
        if (!columnOrder.includes(keyFor(header))) columnOrder.push(keyFor(header));
      }
      const position = new Map(columnOrder.map((key, index) => [key, index]));
      const authoredVisible = authoredHeaders.filter(visible);
      const focused = document.activeElement;
      let changed = false;
      for (const bodyRow of table.rows) {
        if (bodyRow.parentElement === table.tHead || bodyRow.parentElement === table.tFoot) continue;
        const cells = sourceCells(bodyRow);
        if (cells.some(cell => cell.colSpan !== 1)) continue;
        // Some tools omit disabled data cells but keep all of their headers.
        const schema = cells.length === authoredHeaders.length ? authoredHeaders : authoredVisible;
        if (cells.length !== schema.length) continue;
        const desired = cells.map((cell, index) => ({ cell, rank: position.get(keyFor(schema[index])) }))
          .sort((left, right) => left.rank - right.rank).map(column => column.cell);
        changed = placeCells(bodyRow, desired, dataCells(bodyRow)) || changed;
      }
      const desiredHeaders = [...authoredHeaders].sort((left, right) => position.get(keyFor(left)) - position.get(keyFor(right)));
      changed = placeCells(table.tHead.rows[0], desiredHeaders, headers) || changed;
      if (focused && table.contains(focused) && document.activeElement !== focused) focused.focus({ preventScroll: true });
      if (changed) table.dispatchEvent(new Event('tablecolumnreorder'));
    }

    function persistVisibleOrder(headers) {
      const next = headers.map(keyFor);
      const active = new Set(next);
      let index = 0;
      const order = columnOrder.map(key => active.has(key) ? next[index++] : key);
      if (order.every((key, index) => columnOrder[index] === key)) return;
      columnOrder = order;
      try { localStorage.setItem(storageKey, JSON.stringify(order)); } catch {}
      applyOrder();
    }

    function moveHeader(source, target, before) {
      const headers = visibleHeaders().filter(header => header !== source);
      const index = headers.indexOf(target);
      if (index < 0) return;
      headers.splice(index + (before ? 0 : 1), 0, source);
      persistVisibleOrder(headers);
    }

    function clearTarget() {
      drag?.target?.classList.remove('column-drop-before', 'column-drop-after');
    }

    function findTarget() {
      const headers = visibleHeaders().filter(header => header !== drag.source);
      clearTarget();
      const rowBounds = table.tHead.getBoundingClientRect();
      const viewport = table.parentElement.getBoundingClientRect();
      if (!headers.length || drag.y < rowBounds.top - 32 || drag.y > rowBounds.bottom + 32 ||
          drag.x < viewport.left - 32 || drag.x > viewport.right + 32) {
        drag.target = null;
        return;
      }
      const before = headers.find(header => {
        const { left, right } = header.getBoundingClientRect();
        return drag.x < (left + right) / 2;
      });
      drag.target = before || headers.at(-1);
      drag.before = Boolean(before);
      drag.target.classList.add(before ? 'column-drop-before' : 'column-drop-after');
    }

    function scrollWhileDragging() {
      if (!drag?.active) return;
      const scroller = table.parentElement;
      const bounds = scroller.getBoundingClientRect();
      if (drag.target && scroller.scrollWidth > scroller.clientWidth) {
        const left = Math.max(bounds.left, 0);
        const right = Math.min(bounds.right, window.innerWidth);
        const step = drag.x < left + 24 ? -12 : drag.x > right - 24 ? 12 : 0;
        if (step) {
          scroller.scrollLeft += step;
          findTarget();
        }
      }
      frame = requestAnimationFrame(scrollWhileDragging);
    }

    function finishDrag(event, drop) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const state = drag;
      clearTarget();
      drag = null;
      cancelAnimationFrame(frame);
      if (!state.active) return;
      table.classList.remove('column-reordering');
      state.source.classList.remove('column-moving');
      if (table.hasPointerCapture(event.pointerId)) table.releasePointerCapture(event.pointerId);
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      if (drop && state.target) moveHeader(state.source, state.target, state.before);
    }

    table.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary || table.classList.contains('table-cards')) return;
      const header = event.target.closest('th');
      if (!header || !table.tHead.contains(header) || event.target.closest('a, button, input, select')) return;
      if (visibleHeaders().length < 2) return;
      if (event.clientX >= header.getBoundingClientRect().right - resizeEdge(event, header)) return;
      drag = { source: header, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
    });

    window.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      if (!drag.active) {
        const dx = Math.abs(drag.x - drag.startX);
        const dy = Math.abs(drag.y - drag.startY);
        if (dy > dragThreshold && dy > dx) {
          drag = null;
          return;
        }
        if (dx < dragThreshold) return;
        drag.active = true;
        table.setPointerCapture(event.pointerId);
        table.classList.add('column-reordering');
        drag.source.classList.add('column-moving');
        frame = requestAnimationFrame(scrollWhileDragging);
      }
      event.preventDefault();
      findTarget();
    }, { passive: false });

    window.addEventListener('pointerup', event => finishDrag(event, true));
    window.addEventListener('pointercancel', event => finishDrag(event, false));
    table.addEventListener('lostpointercapture', event => {
      if (event.target === table) finishDrag(event, false);
    });
    table.addEventListener('click', event => {
      if (suppressClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, true);

    table.addEventListener('keydown', event => {
      const header = event.target;
      if (header.tagName !== 'TH' || !table.tHead.contains(header) || !event.altKey ||
          event.ctrlKey || event.metaKey || event.shiftKey ||
          !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const headers = visibleHeaders();
      const before = event.key === 'ArrowLeft';
      const index = headers.indexOf(header);
      const target = headers[index + (before ? -1 : 1)];
      if (index >= 0 && target) {
        moveHeader(header, target, before);
        header.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });

    const observer = new MutationObserver(records => {
      const structural = records.some(({ type, target, addedNodes, removedNodes }) => {
        if (type === 'attributes') return true;
        if (target === table || target.tagName === 'THEAD' || target.tagName === 'TBODY') return true;
        return target.tagName === 'TR' && [...addedNodes, ...removedNodes].some(node =>
          node.tagName === 'TH' || (node.tagName === 'TD' && !node.classList.contains('table-card-actions')));
      });
      if (!structural) return;
      // The DOM moves below must not enqueue a second pass.
      observer.disconnect();
      applyOrder();
      observe();
    });
    function observe() {
      observer.observe(table, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-reference-mode'] });
    }

    controllers.set(table, {
      reset() {
        const base = storagePrefix + widthKey(false);
        try {
          for (let index = localStorage.length - 1; index >= 0; index--) {
            const key = localStorage.key(index);
            if (key === base || key?.startsWith(base + ':')) localStorage.removeItem(key);
          }
        } catch {}
        storageKey = savedOrderKey();
        columnOrder = [];
        applyOrder();
      }
    });
    applyOrder();
    observe();
  }

  window.TableColumnOrder = { setup, sourceCells, reset: table => controllers.get(table)?.reset() };
})();
