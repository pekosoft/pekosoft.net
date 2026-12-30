'use strict';

const TABLE_COLUMN_WIDTHS_STORAGE_PREFIX = 'site.table-column-widths.v1:';
const TABLE_COLUMN_MIN_WIDTH = 24;

function isCompactTableColumn(header) {
  return header.dataset.compactColumn !== undefined;
}

// Authored base widths may be resized manually, but don't absorb spare space.
function getTableColumnBaseWidth(header) {
  const width = Number(header.dataset.columnBaseWidth);
  return Number.isFinite(width) && width >= TABLE_COLUMN_MIN_WIDTH ? width : 0;
}

function getTableColumnFillHeaders(headers) {
  const flexible = headers.filter(header => !isCompactTableColumn(header) && !getTableColumnBaseWidth(header));
  const preferred = flexible.find(header => header.hasAttribute('data-column-fill'));
  if (preferred) return [preferred];
  return headers.some(getTableColumnBaseWidth) ? flexible : flexible.slice(0, 1);
}

// Updates keeps its full table width when a column is resized or moved.
// Prefer the title, never make a fixed number column the automatic fill.
function getUpdatesFillHeader(headers, excludedHeader = null) {
  const candidates = headers.filter(header => header !== excludedHeader
    && !isCompactTableColumn(header) && !getTableColumnBaseWidth(header));
  return candidates.find(header => header.hasAttribute('data-column-fill'))
    || (excludedHeader === headers[0] ? candidates.at(-1) : candidates[0])
    || headers.find(header => header !== excludedHeader) || headers[0];
}

// Select a different recipient for spare table width. Prefer an authored fill
// column, then a neighboring flexible column; even icon/base columns remain
// adjustable when they are the only available alternative.
function getResizeFillHeader(headers, excludedHeader = null) {
  const others = headers.filter(header => header !== excludedHeader);
  if (!others.length) return null;
  const flexible = others.filter(header => !isCompactTableColumn(header) && !getTableColumnBaseWidth(header));
  const preferred = flexible.find(header => header.hasAttribute('data-column-fill'));
  if (preferred) return preferred;
  const index = headers.indexOf(excludedHeader);
  const right = headers.slice(index + 1).find(header => flexible.includes(header));
  const left = headers.slice(0, Math.max(0, index)).reverse().find(header => flexible.includes(header));
  return right || left || flexible[0] || others[Math.min(index < 0 ? 0 : index, others.length - 1)];
}

function shouldHideCompactColumnLabel(width, squareWidth, labelWidth, availableWidth) {
  return width <= squareWidth + 1 || Math.ceil(labelWidth) > availableWidth;
}

function getTableColumnWidthsStorageKey(table, prefix = TABLE_COLUMN_WIDTHS_STORAGE_PREFIX, includeMode = true) {
  const explicitKey = table.dataset.columnWidthsKey || table.id;
  const pageKey = (window.location?.pathname || '/').replace(/\/$/, '') || '/';
  const modeKey = includeMode && table.dataset.referenceMode ? `:${table.dataset.referenceMode}` : '';
  if (explicitKey) return `${prefix}${pageKey}:${explicitKey}${modeKey}`;

  const tables = [...document.querySelectorAll('table')];
  return `${prefix}${pageKey}:table-${tables.indexOf(table)}${modeKey}`;
}

function getTableColumnKey(header, index) {
  return header.dataset.columnKey
    || header.dataset.columnLabel
    || header.getAttribute?.('data-label')
    || String(header.textContent || '').trim()
    || `column-${index}`;
}

// A column can migrate its width independently of the saved order and visibility.
function getTableColumnWidthKey(header, index) {
  return header.dataset.columnWidthKey || getTableColumnKey(header, index);
}

function readSavedTableColumnWidths(table) {
  if (typeof localStorage === 'undefined') return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(getTableColumnWidthsStorageKey(table)) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function readLastResizedColumn(table) {
  try { return localStorage.getItem(getTableColumnWidthsStorageKey(table) + ':last-resized'); }
  catch (_) { return null; }
}

function rememberLastResizedColumn(table, header) {
  try {
    const headers = [...table.querySelectorAll('thead th')];
    localStorage.setItem(getTableColumnWidthsStorageKey(table) + ':last-resized',
      getTableColumnWidthKey(header, headers.indexOf(header)));
  } catch (_) {}
}

function saveTableColumnWidths(table) {
  if (typeof localStorage === 'undefined') return;
  const widths = {};
  [...table.querySelectorAll('thead th')].forEach((header, index) => {
    const width = Number(header.dataset.columnWidth);
    if (Number.isFinite(width) && width > 0
      && (!isCompactTableColumn(header)
        || width !== Number(header.dataset.defaultColumnWidth))) {
      widths[getTableColumnWidthKey(header, index)] = Math.round(width);
    }
  });

  try {
    localStorage.setItem(getTableColumnWidthsStorageKey(table), JSON.stringify(widths));
  } catch (_) {}
}

function clearSavedTableColumnWidths(table, header = null) {
  if (typeof localStorage === 'undefined') return;
  const key = getTableColumnWidthsStorageKey(table);
  const targetKey = key + ':last-resized';
  if (!header) {
    try { localStorage.removeItem(key); localStorage.removeItem(targetKey); } catch (_) {}
    return;
  }

  const widths = readSavedTableColumnWidths(table);
  const headers = [...table.querySelectorAll('thead th')];
  const columnKey = getTableColumnWidthKey(header, headers.indexOf(header));
  delete widths[columnKey];
  try {
    if (Object.keys(widths).length) localStorage.setItem(key, JSON.stringify(widths));
    else { localStorage.removeItem(key); localStorage.removeItem(targetKey); }
    if (readLastResizedColumn(table) === columnKey) localStorage.removeItem(targetKey);
  } catch (_) {}
}

const resizableTableControllers = new WeakMap();

function resetResizableTables() {
  document.querySelectorAll('table.resizable-columns').forEach((table) => {
    resizableTableControllers.get(table)?.reset();
  });
}

window.TableControls = {
  reset: resetResizableTables
};
window.PekoTables = window.TableControls;

function setupResizableTables() {
  document.querySelectorAll('table').forEach((table) => {
    if (table.dataset.resizableColumns === 'true') return;
    if (!table.tHead || !table.tHead.querySelector('th')) return;

    const getVisibleHeaders = () => [...table.querySelectorAll('thead th')]
      .filter((header) => getComputedStyle(header).display !== 'none');
    let compactHeaders = [];
    let labelObserver;
    let compactBodyRow;
    let rowObserver;
    const syncCompactBodyRow = () => {
      const row = [...table.tBodies].find(body => body.rows.length)?.rows[0];
      const dataRow = row && row.cells.length > 0 && row.cells[0].colSpan === 1 ? row : null;
      if (dataRow === compactBodyRow) return;
      compactBodyRow = dataRow;
      if (!rowObserver && !compactBodyRow) return;
      rowObserver ||= new ResizeObserver(() => window.requestAnimationFrame(syncColumnWidths));
      rowObserver.disconnect();
      if (compactBodyRow) rowObserver.observe(compactBodyRow);
    };
    const updateCompactLabels = () => {
      compactHeaders.forEach(header => {
        const label = header.querySelector('.compact-column-label');
        if (!label) return;
        const { width, height } = header.getBoundingClientRect();
        const { paddingLeft, paddingRight } = getComputedStyle(header);
        const innerWidth = header.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
        header.toggleAttribute('data-compact-label-hidden',
          shouldHideCompactColumnLabel(width, Number(header.dataset.defaultColumnWidth) || height,
            label.getBoundingClientRect().width, innerWidth));
      });
    };
    const refreshCompactHeaders = () => {
      const nextHeaders = [...table.querySelectorAll('thead th[data-compact-column]')];
      if (nextHeaders.length === compactHeaders.length
        && nextHeaders.every((header, index) => header === compactHeaders[index])) return;
      compactHeaders = nextHeaders;
      if (!labelObserver && !compactHeaders.length) return;
      labelObserver ||= new ResizeObserver(updateCompactLabels);
      labelObserver.disconnect();
      compactHeaders.forEach(header => {
        labelObserver.observe(header);
        const label = header.querySelector('.compact-column-label');
        if (label) labelObserver.observe(label);
      });
    };
    let resizingHeader = null;
    let startX = 0;
    let startWidth = 0;
    let startTableWidth = 0;
    let lastTouchResizeTap = null;
    let resizeMoved = false;
    let defaultsAreFinalized = false;
    let suppressSortClick = false;
    let previousMinimumTableWidth = 0;
    let resizeFillHeader = null;
    let resizeStartWidths = new Map();

    const getResizeEdgeWidth = (event, header) => Math.min(
      event.pointerType === 'touch' ? 24 : 8,
      header.getBoundingClientRect().width / 3
    );
    const isUpdatesTable = () => Boolean(
      table.closest?.('.updates-scroll')
      || table.id === 'updates-table'
      || table.closest?.('#updates')
    );
    const getMinimumTableWidth = () => {
      const minimumWidth = getComputedStyle(table).minWidth;
      return Math.max(table.parentElement?.clientWidth || 0,
        minimumWidth?.endsWith('px') ? parseFloat(minimumWidth) : 0);
    };
    const rebaseColumnWidths = (headers, updateDefaults = false) => {
      const widths = headers.map((header) => ({
        header,
        width: Math.round(header.getBoundingClientRect().width)
      }));

      widths.forEach(({ header, width }) => {
        if (width <= 0) return;
        header.dataset.columnWidth = String(width);
        if (updateDefaults) header.dataset.defaultColumnWidth = String(width);
        header.style.width = `${width}px`;
      });

      const totalWidth = widths.reduce((width, column) => width + column.width, 0);
      if (totalWidth > 0) table.style.width = `${Math.max(totalWidth, getMinimumTableWidth())}px`;
    };

    const syncColumnWidths = () => {
      if (resizingHeader || table.classList.contains('table-grid')) return;

      refreshCompactHeaders();
      if (compactHeaders.length) syncCompactBodyRow();
      const bodyRowHeight = compactHeaders.length ? compactBodyRow?.getBoundingClientRect().height : 0;
      const headers = getVisibleHeaders();
      if (!headers.length) return;

      const savedWidths = readSavedTableColumnWidths(table);
      const customWidths = Object.values(savedWidths).some(width => Number.isFinite(Number(width)) && Number(width) > 0);
      const lastColumn = readLastResizedColumn(table);
      const allHeaders = [...table.querySelectorAll('thead th')];
      const protectedHeader = headers.find(header => getTableColumnWidthKey(header, allHeaders.indexOf(header)) === lastColumn);
      const fillHeaders = compactHeaders.length ? getTableColumnFillHeaders(headers) : [];
      headers.forEach(header => {
        const baseWidth = getTableColumnBaseWidth(header);
        const width = baseWidth || Math.round(header.getBoundingClientRect().width);
        if (width > 0 && !header.dataset.defaultColumnWidth) {
          header.dataset.defaultColumnWidth = String(width);
        }

        const index = [...header.parentElement.cells].indexOf(header);
        const savedWidth = Number(savedWidths[getTableColumnWidthKey(header, index)]);
        if (isCompactTableColumn(header)) {
          const squareWidth = Math.round(bodyRowHeight || header.getBoundingClientRect().height);
          header.dataset.defaultColumnWidth = String(squareWidth);
          const compactWidth = savedWidth > 0 ? savedWidth : squareWidth;
          header.dataset.columnWidth = String(compactWidth);
          header.style.width = `${compactWidth}px`;
        } else if (Number.isFinite(savedWidth) && savedWidth > 0) {
          header.dataset.columnWidth = String(savedWidth);
          header.style.width = `${savedWidth}px`;
        } else if (width > 0 && !header.dataset.columnWidth) {
          header.dataset.columnWidth = String(width);
          header.style.width = `${width}px`;
        }
      });

      const totalWidth = headers.reduce((width, header) => {
        return width + Number(header.dataset.columnWidth || 0);
      }, 0);
      const minimumTableWidth = getMinimumTableWidth();
      if (!customWidths && previousMinimumTableWidth > 0 && minimumTableWidth > 0
        && minimumTableWidth !== previousMinimumTableWidth) {
        const scale = minimumTableWidth / previousMinimumTableWidth;
        headers.forEach((header) => {
          if (isCompactTableColumn(header) || getTableColumnBaseWidth(header)) return;
          header.dataset.columnWidth = String(Number(header.dataset.columnWidth) * scale);
          header.dataset.defaultColumnWidth = String(Number(header.dataset.defaultColumnWidth) * scale);
          header.style.width = `${header.dataset.columnWidth}px`;
        });
      }
      previousMinimumTableWidth = minimumTableWidth;
      if (!customWidths && !isUpdatesTable() && !compactHeaders.length && totalWidth < minimumTableWidth) {
        rebaseColumnWidths(headers);
      }

      let syncedWidth = headers.reduce((width, header) => {
        return width + Number(header.dataset.columnWidth || 0);
      }, 0);
      if (syncedWidth < minimumTableWidth) {
        // A saved or manually chosen target must not absorb the space it just gave up.
        const recipients = customWidths
          ? [getResizeFillHeader(headers, protectedHeader) || headers[0]]
          : isUpdatesTable() ? [getUpdatesFillHeader(headers)]
          : fillHeaders.length ? fillHeaders : [getResizeFillHeader(headers) || headers[0]];
        const deficit = minimumTableWidth - syncedWidth;
        recipients.forEach((header, i) => {
          const extra = Math.floor(deficit / recipients.length) + (i === 0 ? deficit % recipients.length : 0);
          const width = Number(header.dataset.columnWidth || 0) + extra;
          header.dataset.columnWidth = String(width);
          header.style.width = `${width}px`;
        });
        syncedWidth = minimumTableWidth;
      }
      if (syncedWidth > 0) table.style.width = `${Math.max(syncedWidth, minimumTableWidth)}px`;
      updateCompactLabels();
    };

    const finishResize = () => {
      if (!resizingHeader) return;
      setResizingColumn(resizingHeader, false);
      resizingHeader = null;
      resizeFillHeader = null;
      resizeStartWidths.clear();
      syncColumnWidths();
    };

    const updateResizeGuide = (header) => {
      const left = header.getBoundingClientRect().right - table.getBoundingClientRect().left - table.clientLeft;
      table.style.setProperty('--column-resize-guide-left', `${left}px`);
    };

    const setResizingColumn = (header, isResizing) => {
      const headers = [...header.parentElement.cells];
      const columnIndex = headers.indexOf(header);
      const visibleIndex = getVisibleHeaders().indexOf(header);
      if (columnIndex < 0) return;

      if (isResizing) updateResizeGuide(header);
      else table.style.removeProperty('--column-resize-guide-left');

      [...table.rows].forEach((row) => {
        if (row.parentElement?.tagName === 'TFOOT' || row.cells[0]?.colSpan > 1) return;
        row.cells[row.cells.length === headers.length ? columnIndex : visibleIndex]
          ?.classList.toggle('column-resizing', isResizing);
      });
    };

    const reset = () => {
      finishResize();
      clearSavedTableColumnWidths(table);
      previousMinimumTableWidth = 0;
      table.classList.remove('resizable-columns');
      table.style.removeProperty('width');
      table.querySelectorAll('thead th').forEach((header) => {
        header.style.removeProperty('width');
        delete header.dataset.columnWidth;
        delete header.dataset.defaultColumnWidth;
        header.classList.remove('column-resize-target', 'column-resizing');
      });
      table.querySelectorAll('td.column-resizing').forEach((cell) => {
        cell.classList.remove('column-resizing');
      });
      syncColumnWidths();
      table.classList.add('resizable-columns');
    };

    const resetColumnWidth = (header) => {
      const defaultWidth = Number(header.dataset.defaultColumnWidth);
      if (!Number.isFinite(defaultWidth) || defaultWidth <= 0) return;

      const currentWidth = header.getBoundingClientRect().width;
      header.dataset.columnWidth = String(defaultWidth);
      header.style.width = `${defaultWidth}px`;
      table.style.width = `${Math.max(getMinimumTableWidth(), Math.round(table.getBoundingClientRect().width + defaultWidth - currentWidth))}px`;
      clearSavedTableColumnWidths(table, header);
      // Preserve the restored column width if other columns still have a manual layout.
      if (Object.keys(readSavedTableColumnWidths(table)).length) rememberLastResizedColumn(table, header);
      syncColumnWidths();
    };

    table.addEventListener('pointermove', (event) => {
      if (resizingHeader) {
        if (!resizeMoved && Math.abs(event.clientX - startX) <= 3) return;
        resizeMoved = true;
        let targetWidth = Math.max(TABLE_COLUMN_MIN_WIDTH, Math.round(startWidth + event.clientX - startX));
        const minimumWidth = getMinimumTableWidth();
        const requestedTotal = startTableWidth + targetWidth - startWidth;
        const deficit = Math.max(0, minimumWidth - requestedTotal);
        if (!resizeFillHeader) targetWidth += deficit; // One visible column must fill the table.

        resizeStartWidths.forEach((originalWidth, header) => {
          const width = header === resizingHeader ? targetWidth
            : header === resizeFillHeader ? originalWidth + deficit : originalWidth;
          header.dataset.columnWidth = String(Math.round(width));
          header.style.width = `${Math.round(width)}px`;
        });
        table.style.width = `${Math.max(minimumWidth, Math.round(requestedTotal))}px`;

        updateResizeGuide(resizingHeader);
        return;
      }

      const header = event.target.closest('th');
      table.querySelectorAll('.column-resize-target').forEach((target) => {
        target.classList.remove('column-resize-target');
      });
      if (!header || !table.tHead?.contains(header)) return;

      const bounds = header.getBoundingClientRect();
      if (event.clientX >= bounds.right - getResizeEdgeWidth(event, header)) {
        header.classList.add('column-resize-target');
      }
    });

    table.addEventListener('pointerleave', () => {
      if (resizingHeader) return;
      table.querySelectorAll('.column-resize-target').forEach((header) => {
        header.classList.remove('column-resize-target');
      });
    });

    table.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;

      const header = event.target.closest('th');
      if (!header || !table.tHead?.contains(header)) return;

      let bounds = header.getBoundingClientRect();
      if (event.clientX < bounds.right - getResizeEdgeWidth(event, header)) return;

      const headers = getVisibleHeaders();
      const storedWidth = headers.reduce((width, visibleHeader) => {
        return width + Number(visibleHeader.dataset.columnWidth || 0);
      }, 0);
      if (!compactHeaders.length && storedWidth < getMinimumTableWidth()) {
        rebaseColumnWidths(headers, !defaultsAreFinalized);
        defaultsAreFinalized = true;
        bounds = header.getBoundingClientRect();
      }

      event.preventDefault();
      resizingHeader = header;
      startX = event.clientX;
      startWidth = bounds.width;
      startTableWidth = table.getBoundingClientRect().width;
      resizeStartWidths = new Map(headers.map(visible => [visible, Math.round(visible.getBoundingClientRect().width)]));
      resizeFillHeader = getResizeFillHeader(headers, header);

      resizeMoved = false;
      setResizingColumn(header, true);
      header.setPointerCapture(event.pointerId);
    });

    table.addEventListener('pointerup', (event) => {
      const header = resizingHeader;
      if (header) {
        suppressSortClick = true;
        setTimeout(() => { suppressSortClick = false; }, 0);
      }
      if (!header) {
        finishResize();
        return;
      }

      if (resizeMoved) {
        rememberLastResizedColumn(table, header);
        saveTableColumnWidths(table);
        finishResize();
        lastTouchResizeTap = null;
        return;
      }

      finishResize();
      if (event.pointerType !== 'touch') return;

      const now = event.timeStamp;
      const isDoubleTap = lastTouchResizeTap?.header === header && now - lastTouchResizeTap.time < 350;
      lastTouchResizeTap = { header, time: now };
      if (isDoubleTap) {
        resetColumnWidth(header);
        lastTouchResizeTap = null;
      }
    });
    table.addEventListener('pointercancel', () => {
      const header = resizingHeader;
      const changed = Boolean(header && resizeMoved);
      if (changed) {
        rememberLastResizedColumn(table, header);
        saveTableColumnWidths(table);
      }
      finishResize();
    });
    table.addEventListener('lostpointercapture', () => {
      const header = resizingHeader;
      const changed = Boolean(header && resizeMoved);
      if (changed) {
        rememberLastResizedColumn(table, header);
        saveTableColumnWidths(table);
      }
      finishResize();
    });
    const syncTableLayout = () => {
      finishResize();
      syncColumnWidths();
    };
    table.addEventListener('tableviewchange', syncTableLayout);
    table.addEventListener('tablecolumnchange', syncTableLayout);
    table.addEventListener('tablecolumnreorder', syncTableLayout);

    // Sorttable listens on each header; resize gestures must not sort rows.
    table.addEventListener('click', (event) => {
      const header = event.target.closest('th');
      if (!header || !table.tHead?.contains(header)) return;
      if (suppressSortClick || (event.detail > 0 && event.clientX >= header.getBoundingClientRect().right - getResizeEdgeWidth(event, header))) {
        event.stopImmediatePropagation();
      }
    }, true);

    table.addEventListener('dblclick', (event) => {
      const header = event.target.closest('th');
      if (!header || !table.tHead?.contains(header)) return;

      const bounds = header.getBoundingClientRect();
      if (event.clientX < bounds.right - getResizeEdgeWidth(event, header)) return;

      event.preventDefault();
      resetColumnWidth(header);
    });

    table.dataset.resizableColumns = 'true';
    window.TableColumnOrder?.setup(table, {
      keyOf: getTableColumnKey,
      widthKey: (includeMode) => getTableColumnWidthsStorageKey(table, '', includeMode),
      resizeEdge: getResizeEdgeWidth
    });
    document.getElementById('reset-button')?.addEventListener('click', () => {
      window.TableColumnOrder?.reset(table);
      if (table.hasAttribute('data-reset-column-widths')) reset();
    });
    syncColumnWidths();
    table.classList.add('resizable-columns');
    resizableTableControllers.set(table, { reset });

    window.requestAnimationFrame(() => {
      if (table.classList.contains('table-grid')) return;
      const headers = getVisibleHeaders();
      const storedWidth = headers.reduce((width, header) => {
        return width + Number(header.dataset.columnWidth || 0);
      }, 0);
      if (!Object.keys(readSavedTableColumnWidths(table)).length && !compactHeaders.length && storedWidth < getMinimumTableWidth()) rebaseColumnWidths(headers, true);
      defaultsAreFinalized = true;
    });

    const observer = new MutationObserver(() => {
      window.requestAnimationFrame(syncColumnWidths);
    });
    observer.observe(table.tHead, {
      attributes: true,
      attributeFilter: ['style'],
      childList: true,
      subtree: true
    });
    if (compactHeaders.length) {
      const bodyObserver = new MutationObserver(() => window.requestAnimationFrame(syncColumnWidths));
      [...table.tBodies].forEach(body => bodyObserver.observe(body, { childList: true }));
    }
    const sizeObserver = new ResizeObserver(() => {
      window.requestAnimationFrame(syncColumnWidths);
    });
    sizeObserver.observe(table.parentElement);
  });
}

document.addEventListener('DOMContentLoaded', () => window.requestAnimationFrame(setupResizableTables));
