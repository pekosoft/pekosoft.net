(() => {
  'use strict';

  const storagePrefix = 'site.table-column-visibility.v1:';
  const svgNamespace = 'http://www.w3.org/2000/svg';

  function readHiddenColumns(storageKey, keys, defaults) {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === null) return new Set(defaults);
      const values = JSON.parse(saved);
      if (!Array.isArray(values)) return new Set();
      const hidden = new Set(values.filter(key => keys.includes(key)));
      return hidden.size < keys.length ? hidden : new Set();
    } catch {
      return new Set();
    }
  }

  function setupTableColumnMenu(container, iconPanel) {
    const table = container.querySelector('table[data-column-menu]');
    const headers = [...(table?.tHead?.rows[0]?.cells || [])];
    if (headers.length < 2) return;

    const storageKey = storagePrefix + table.dataset.columnMenu;
    const keys = headers.map(header => header.textContent.trim());
    const defaults = keys.filter((_, index) => headers[index].dataset.columnDefaultHidden !== undefined);
    const hidden = readHiddenColumns(storageKey, keys, defaults);
    // A table can introduce additional optional columns without turning them on
    // for users who already customized its older set of columns.
    const revision = table.dataset.columnDefaultHiddenRevision;
    if (revision) {
      const revisionKey = storageKey + ':defaults';
      try {
        if (localStorage.getItem(revisionKey) !== revision) {
          for (const key of defaults) hidden.add(key);
          if (hidden.size < keys.length) localStorage.setItem(storageKey, JSON.stringify([...hidden]));
          localStorage.setItem(revisionKey, revision);
        }
      } catch (_) {}
    }


    const menu = document.createElement('div');
    menu.className = 'module-panel-menu table-column-menu';
    const group = document.createElement('fieldset');
    group.className = 'module-panel-menu-row';
    const legend = document.createElement('legend');
    legend.className = 'module-panel-menu-label';
    legend.textContent = 'Columns:';
    const choices = document.createElement('div');
    choices.className = 'module-panel-menu-buttons';
    group.append(legend, choices);
    menu.appendChild(group);

    const buttons = headers.map((header, index) => {
      const name = header.dataset.columnName || keys[index];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'square';
      button.title = 'Toggle ' + name + ' column';
      button.setAttribute('aria-label', name);
      button.dataset.helpRelease = 'index';
      button.dataset.helpEntry = 'More';

      const icon = document.createElementNS(svgNamespace, 'svg');
      icon.setAttribute('class', 'icons');
      icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(svgNamespace, 'use');
      use.setAttribute('href', '/icons.svg#' + (header.dataset.columnIcon || 'asterisk'));
      icon.appendChild(use);
      const label = document.createElement('span');
      label.className = 'button-text';
      label.textContent = name;
      button.append(icon, label);
      choices.appendChild(button);

      button.addEventListener('click', () => {
        if (hidden.has(keys[index])) hidden.delete(keys[index]);
        else if (hidden.size < headers.length - 1) hidden.add(keys[index]);
        try {
          if (hidden.size || defaults.length) localStorage.setItem(storageKey, JSON.stringify([...hidden]));
          else localStorage.removeItem(storageKey);
        } catch {
          // Apply the choice for this session even if storage is unavailable.
        }
        applyColumns();
      });
      return button;
    });

    function updateRow(row) {
      if (row.cells.length === 1 && row.cells[0].hasAttribute('colspan')) {
        row.cells[0].colSpan = headers.length - hidden.size;
        return;
      }
      const cells = window.TableColumnOrder?.sourceCells(row) || [...row.cells];
      cells.slice(0, headers.length).forEach((cell, index) => {
        const shouldHide = hidden.has(keys[index]);
        if (cell.hidden !== shouldHide) cell.hidden = shouldHide;
      });
    }

    function applyColumns() {
      const visibleCount = headers.length - hidden.size;
      headers.forEach((header, index) => {
        const visible = !hidden.has(keys[index]);
        if (header.hidden === visible) header.hidden = !visible;
        const button = buttons[index];
        button.classList.toggle('button-on', visible);
        button.setAttribute('aria-pressed', String(visible));
        button.disabled = visible && visibleCount === 1;
      });
      [...table.tBodies, table.tFoot].filter(Boolean).forEach(section => {
        [...section.rows].forEach(updateRow);
      });
      table.dispatchEvent(new CustomEvent('tablecolumnchange'));
    }

    // Playlists, Markers and History can all replace rows during use.
    const observer = new MutationObserver(records => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) {
          if (node.tagName === 'TR') updateRow(node);
        }
      }
    });
    [...table.tBodies].forEach(body => observer.observe(body, { childList: true }));
    document.getElementById('reset-button')?.addEventListener('click', () => {
      hidden.clear();
      defaults.forEach(key => hidden.add(key));
      try { localStorage.removeItem(storageKey); } catch {}
      applyColumns();
    });
    applyColumns();
    iconPanel.appendChild(menu);
  }

  window.setupTableColumnMenu = setupTableColumnMenu;
})();
