// Pekosoft History
// pekosoft.net/js/history.js

(() => {
  const VIEW_MODES = ["table", "grid", "json", "javascript"];

  // Read old preferences but use only the standard names for current state.
  function normalizeView(view) {
    if (view === "list") return "table";
    if (view === "cards") return "grid";
    return VIEW_MODES.includes(view) ? view : null;
  }

  class PekosoftHistory {
    constructor(options = {}) {
      this.tableBody = options.tableBody || null;
      this.codeView = options.codeView || null;
      this.tableContainer = options.tableContainer || this.tableBody?.closest(".playlist-table") || this.tableBody || null;
      this.undoButton = options.undoButton || null;
      this.redoButton = options.redoButton || null;
      this.sortButton = options.sortButton || null;
      this.viewButton = options.viewButton || null;
      this.tableViews = this.tableBody?.closest("table") ? new window.TableViews(this.tableBody.closest("table")) : null;
      this.restore = typeof options.restore === "function" ? options.restore : () => {};
      this.asyncRestore = options.asyncRestore === true;
      this.restoring = false;
      this.describeSnapshot = options.describeSnapshot || null;
      this.onChange = options.onChange || null;
      this.canRestore = typeof options.canRestore === "function" ? options.canRestore : () => true;
      this.limit = Math.max(1, Number(options.limit) || 50);
      this.initialLabel = String(options.initialLabel || "Initial state");
      this.initialIcon = String(options.initialIcon || "reset");
      this.historyStartLabel = String(options.historyStartLabel || "History start");
      this.historyStartIcon = String(options.historyStartIcon || "undo");
      this.sortStorageKey = String(options.sortStorageKey || "");
      this.viewStorageKey = String(options.viewStorageKey || "");
      this.sortDirection = options.sortDirection === "asc" ? "asc" : "desc";
      this.viewMode = normalizeView(options.viewMode) || "table";
      this.entries = [];
      this.position = 0;
      this.hasTrimmed = false;

      if (this.sortStorageKey) {
        try {
          const savedSort = localStorage.getItem(this.sortStorageKey);
          if (savedSort === "asc" || savedSort === "desc") this.sortDirection = savedSort;
        } catch (_) {
          // Storage may be unavailable in restricted browsing modes.
        }
      }

      if (this.viewStorageKey) {
        try {
          const savedView = localStorage.getItem(this.viewStorageKey);
          this.viewMode = normalizeView(savedView) || this.viewMode;
        } catch (_) {
          // Storage may be unavailable in restricted browsing modes.
        }
      }

      this.undoButton?.addEventListener("click", () => this.undo());
      this.redoButton?.addEventListener("click", () => this.redo());
      this.sortButton?.addEventListener("click", () => this.toggleSort());
      this.viewButton?.addEventListener("click", () => this.toggleView());
      this.render();
    }

    record(label, before, after, options = {}) {
      if (before === after) return false;

      if (this.position < this.entries.length) {
        this.entries.splice(this.position);
      }

      this.entries.push({
        label: String(label || "Changed state"),
        icon: String(options.icon || "undo"),
        before,
        after,
        timestamp: Date.now()
      });

      if (this.entries.length > this.limit) {
        this.entries.shift();
        this.hasTrimmed = true;
      }

      this.position = this.entries.length;
      this.render();
      return true;
    }

    undo() {
      if (this.asyncRestore) return this.moveAsync(-1);
      if (this.position <= 0 || !this.canRestore()) return false;
      const entry = this.entries[this.position - 1];
      this.restore(entry.before, { direction: "undo", entry });
      this.position--;
      this.render();
      return true;
    }

    redo() {
      if (this.asyncRestore) return this.moveAsync(1);
      if (this.position >= this.entries.length || !this.canRestore()) return false;
      const entry = this.entries[this.position];
      this.restore(entry.after, { direction: "redo", entry });
      this.position++;
      this.render();
      return true;
    }

    async moveAsync(direction) {
      if (this.restoring || !this.canRestore()) return false;
      const index = direction < 0 ? this.position - 1 : this.position;
      const entry = this.entries[index];
      if (!entry) return false;
      this.restoring = true;
      this.updateNavigation();
      try {
        const result = await this.restore(direction < 0 ? entry.before : entry.after,
          { direction: direction < 0 ? "undo" : "redo", entry });
        if (result === false) return false;
        this.position += direction;
        return true;
      } catch (error) {
        console.warn("History restore failed:", error);
        return false;
      } finally {
        this.restoring = false;
        this.render();
      }
    }

    async goToAsync(target) {
      while (this.position !== target) {
        if (!await this.moveAsync(this.position > target ? -1 : 1)) return;
      }
    }

    goTo(position) {
      const target = Math.max(0, Math.min(this.entries.length, Number(position) || 0));
      if (this.asyncRestore) return this.goToAsync(target);
      while (this.position > target) { if (!this.undo()) return; }
      while (this.position < target) { if (!this.redo()) return; }
    }

    clear() {
      this.entries = [];
      this.position = 0;
      this.hasTrimmed = false;
      this.render();
    }

    toggleSort() {
      this.sortDirection = this.sortDirection === "asc" ? "desc" : "asc";
      if (this.sortStorageKey) {
        try {
          localStorage.setItem(this.sortStorageKey, this.sortDirection);
        } catch (_) {
          // Sorting still works for the current session.
        }
      }
      this.render();
    }

    toggleView() {
      this.viewMode = VIEW_MODES[(VIEW_MODES.indexOf(this.viewMode) + 1) % VIEW_MODES.length];
      if (this.viewStorageKey) {
        try {
          localStorage.setItem(this.viewStorageKey, this.viewMode);
        } catch (_) {
          // View switching still works for the current session.
        }
      }
      this.render();
    }

    formatTime(timestamp) {
      const date = new Date(timestamp);
      const hours = String(date.getHours()).padStart(2, "0");
      const minutes = String(date.getMinutes()).padStart(2, "0");
      const seconds = String(date.getSeconds()).padStart(2, "0");
      const milliseconds = String(date.getMilliseconds()).padStart(3, "0");
      return `${hours}:${minutes}:${seconds}.${milliseconds}`;
    }

    parseSnapshot(snapshot) {
      if (this.describeSnapshot) return this.describeSnapshot(snapshot);
      if (typeof snapshot !== "string") return snapshot;
      try {
        return JSON.parse(snapshot);
      } catch (_) {
        return snapshot;
      }
    }

    toObject() {
      const entries = this.entries.map((entry, index) => ({
        position: index + 1,
        label: entry.label,
        icon: entry.icon,
        timestamp: entry.timestamp,
        before: this.parseSnapshot(entry.before),
        after: this.parseSnapshot(entry.after)
      }));
      if (this.sortDirection === "desc") entries.reverse();
      return {
        position: this.position,
        sort: this.sortDirection,
        initialLabel: this.hasTrimmed ? this.historyStartLabel : this.initialLabel,
        initial: this.entries.length ? this.parseSnapshot(this.entries[0].before) : null,
        entries
      };
    }

    toJSON(space = 2) {
      return JSON.stringify(this.toObject(), null, space);
    }

    toJavaScript(variableName = "history") {
      const safeName = /^[A-Za-z_$][\w$]*$/.test(variableName) ? variableName : "history";
      return `const ${safeName} = ${this.toJSON(2)};`;
    }

    createEntry(position, label, timestamp, icon) {
      const row = document.createElement("tr");
      row.className = "module-history-entry";
      row.classList.toggle("table-row-selected", position === this.position);
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", position === this.position ? "true" : "false");
      row.title = label;

      const number = document.createElement("td");
      number.className = "module-history-number recording-col-index";
      number.textContent = String(position);

      const text = document.createElement("td");
      text.className = "module-history-label history-col-label";
      text.textContent = label;

      const iconCell = document.createElement("td");
      iconCell.className = "history-col-icon";

      const iconContainer = document.createElement("span");
      iconContainer.className = "module-history-icon history-entry-icon";
      iconContainer.setAttribute("aria-hidden", "true");
      iconContainer.innerHTML = `<svg class="icons"><use href="/icons.svg#${icon}" /></svg>`;
      iconCell.appendChild(iconContainer);

      const time = document.createElement("td");
      time.className = "module-history-time history-col-time";
      time.textContent = timestamp ? this.formatTime(timestamp) : "";

      row.append(number, iconCell, text, time);
      row.addEventListener("click", () => this.goTo(position));
      return row;
    }

    updateNavigation() {
      if (this.undoButton) this.undoButton.disabled = this.position <= 0 || this.restoring || !this.canRestore();
      if (this.redoButton) this.redoButton.disabled = this.position >= this.entries.length || this.restoring || !this.canRestore();
    }

    render() {
      if (this.tableBody) {
        this.tableBody.textContent = "";
        const rows = [
          {
            position: 0,
            label: this.hasTrimmed ? this.historyStartLabel : this.initialLabel,
            timestamp: null,
            icon: this.hasTrimmed ? this.historyStartIcon : this.initialIcon
          },
          ...this.entries.map((entry, index) => ({ ...entry, position: index + 1 }))
        ];
        if (this.sortDirection === "desc") rows.reverse();
        rows.forEach((entry) => {
          this.tableBody.appendChild(this.createEntry(entry.position, entry.label, entry.timestamp, entry.icon));
        });
      }

      const showsTablePanel = this.viewMode === "table" || this.viewMode === "grid";
      if (this.tableContainer) this.tableContainer.hidden = !showsTablePanel;
      this.tableViews?.setGrid(this.viewMode === "grid", false);
      if (this.codeView) {
        this.codeView.hidden = showsTablePanel;
        this.codeView.value = this.viewMode === "javascript" ? this.toJavaScript() : this.toJSON();
      }

      this.updateNavigation();
      if (this.sortButton) {
        const isDescending = this.sortDirection === "desc";
        this.sortButton.classList.toggle("button-on", isDescending);
        this.sortButton.setAttribute("aria-pressed", isDescending ? "true" : "false");
        this.sortButton.title = isDescending ? "Sort oldest first" : "Sort newest first";
      }
      if (this.viewButton) {
        const iconUse = this.viewButton.querySelector("use");
        const config = {
          table: { icon: "view_table", title: "Switch to Grid view" },
          grid: { icon: "view_grid", title: "Switch to JSON view" },
          json: { icon: "panel", title: "Switch to JavaScript view" },
          javascript: { icon: "js", title: "Switch to Table view" }
        }[this.viewMode];
        if (iconUse) iconUse.setAttribute("href", `/icons.svg#${config.icon}`);
        this.viewButton.title = config.title;
        this.viewButton.setAttribute("aria-label", "Change History view");
        this.viewButton.classList.toggle("button-on", this.viewMode !== "table");
        this.viewButton.setAttribute("aria-pressed", this.viewMode !== "table" ? "true" : "false");
      }
      this.onChange?.();
    }
  }

  window.PekosoftHistory = PekosoftHistory;
})();

// END OF FILE
