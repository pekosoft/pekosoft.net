(() => {
  "use strict";

  const storageKey = "global.interface_color";
  const palette = Object.freeze({
    grey: "#222222",
    purple: "#2b2233",
    blue: "#222233",
    red: "#332222",
    pink: "#33222b",
    brown: "#2e2622",
    orange: "#332922",
    green: "#223322",
    teal: "#223333",
    yellow: "#333322"
  });
  const root = document.documentElement;
  const normalize = (name) => Object.hasOwn(palette, name) ? name : "grey";

  function current() {
    return normalize(localStorage.getItem(storageKey));
  }

  function apply(name = current()) {
    const alpha = localStorage.getItem("global.alpha") === "true";
    const color = palette[normalize(name)] + (alpha ? "80" : "");
    root.classList.toggle("alpha-enabled", alpha);
    if (root.style.getPropertyValue("--grey1") === color) return;
    root.style.setProperty("--grey1", color);
    window.dispatchEvent(new CustomEvent("interface-color-change", { detail: { color } }));
  }

  function save(name) {
    name = normalize(name);
    localStorage.setItem(storageKey, name);
    apply(name);
  }

  window.InterfaceColor = { current, apply, save };
  try {
    apply();
  } catch (_) {
    // The stylesheet's default remains available when localStorage is blocked.
  }
})();
