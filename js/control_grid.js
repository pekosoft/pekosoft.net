(() => {
  "use strict";

  const gridSelector = ".controls-buttons, .controls-values.wrapper";
  const fillerClass = "control-grid-filler";

  function layoutGrid(grid) {
    const style = getComputedStyle(grid);
    const fillers = [];
    let occupied = 0;
    for (const child of grid.children) {
      if (child.classList.contains(fillerClass)) {
        fillers.push(child);
      } else if (style.display === "grid") {
        const itemStyle = getComputedStyle(child);
        if (itemStyle.display === "none" || itemStyle.position === "absolute" || itemStyle.position === "fixed") continue;
        const span = /^span (\d+)$/.exec(itemStyle.gridColumnEnd) || /^span (\d+)$/.exec(itemStyle.gridColumnStart);
        occupied += span ? Number(span[1]) : 1;
      }
    }

    const columns = style.display === "grid" && grid.clientWidth > 0
      ? style.gridTemplateColumns.split(/\s+/).filter(track => parseFloat(track) > 0).length
      : 0;
    const missing = columns && occupied ? (columns - occupied % columns) % columns : 0;
    while (fillers.length > missing) fillers.pop().remove();
    while (fillers.length < missing) {
      const filler = document.createElement("span");
      filler.className = fillerClass;
      filler.setAttribute("aria-hidden", "true");
      filler.inert = true;
      grid.append(filler);
      fillers.push(filler);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const grids = [...document.querySelectorAll(gridSelector)];
    if (!grids.length) return;

    const pending = new Set();
    let frame = 0;
    function schedule(grid) {
      pending.add(grid);
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        pending.forEach(layoutGrid);
        pending.clear();
      });
    }

    const sizeObserver = new ResizeObserver(entries => entries.forEach(({ target }) => schedule(target)));
    const gridObserver = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "childList") {
          if (record.target.matches(gridSelector) &&
              [...record.addedNodes, ...record.removedNodes].some(node =>
                node.nodeType === Node.ELEMENT_NODE && !node.classList.contains(fillerClass))) schedule(record.target);
        } else if (record.target.parentElement?.matches(gridSelector)) {
          if (record.attributeName === "class") {
            const wasHidden = (record.oldValue || "").split(/\s+/).includes("hidden");
            if (wasHidden === record.target.classList.contains("hidden")) continue;
          }
          schedule(record.target.parentElement);
        }
      }
    });
    const updateAll = () => grids.forEach(schedule);
    for (const grid of grids) {
      sizeObserver.observe(grid);
      gridObserver.observe(grid, {
        childList: true, subtree: true,
        attributeFilter: ["hidden", "style", "class"], attributeOldValue: true
      });
    }
    const textObserver = new MutationObserver(records => {
      const wasText = (records[0].oldValue || "").split(/\s+/).includes("show-button-text");
      if (wasText !== document.body.classList.contains("show-button-text")) updateAll();
    });
    textObserver.observe(document.body, { attributeFilter: ["class"], attributeOldValue: true });
    window.addEventListener("resize", updateAll);
    grids.forEach(layoutGrid);
  }, { once: true });
})();
