// Shared guide state coordinator
// pekosoft.net/js/guides.js

(() => {
  const defaultGuides = true;
  const defaultRulers = true;
  const storageKeys = [
    "audio_calculator.instrument_guides",
    "audio_calculator.timeline_guides",
    "tap_pad.show_guides",
    "bpm_calculator.show_guides",
    "metronome.show_guides",
    "metronome.instrument_guides",
    "turntable.show_guides",
    "turntable.instrument_guides",
    "bpm_circle.show_guides",
    "bpm_curve.guides",
    "bpm_curve.timeline_guides",
    "circle_of_fifths.instrument_guides",
    "circle_of_fifths.timeline_guides",
    "drum_machine.timeline_guides",
    "player.show_guides",
    "video_player.show_guides",
    "piano.timeline_guides",
    "synthesizer.timeline_guides",
    "tuner.show_guides",
    "visualizer.show_guides",
    "meters.audio_calculator.guides",
    "meters.bpm_calculator.guides",
    "meters.bpm_circle.guides",
    "meters.bpm_curve.guides",
    "meters.circle_of_fifths.guides",
    "meters.drum_machine.guides",
    "meters.guitar.guides",
    "meters.icons.guides",
    "meters.metronome.guides",
    "meters.notepad.guides",
    "meters.piano.guides",
    "meters.player.guides",
    "meters.reference.guides",
    "meters.synthesizer.guides",
    "meters.tap_pad.guides",
    "meters.tuner.guides",
    "meters.turntable.guides",
    "meters.video_player.guides",
    "meters.visualizer.guides"
  ];
  const rulerStorageKeys = [
    "circle_of_fifths.rulers",
    "circle_of_fifths.instrument_rulers",
    "audio_calculator.rulers",
    "audio_calculator.instrument_rulers",
    "bpm_calculator.rulers",
    "bpm_curve.rulers",
    "bpm_curve.instrument_rulers",
    "metronome.rulers",
    "piano.rulers",
    "guitar.timeline_rulers",
    "guitar.rulers",
    "icons.preview_rulers",
    "drum_machine.rulers",
    "player.rulers",
    "video_player.rulers",
    "tap_pad.rulers",
    "turntable.rulers",
    "turntable.instrument_rulers",
    "tuner.rulers",
    "synthesizer.rulers"
  ];
  const nestedStateFields = {
    "bpm_calculator.state": ["showGuides"],
    "bpm_curve.state": ["guides", "timelineGuides"],
    "circle_of_fifths.settings": ["guidesOn"],
    "drum_machine.state": ["timelineGuides"],
    "piano.settings": ["timelineGuides"],
    "synthesizer.timeline": ["guides"]
  };

  const buttonIds = new Set(["guides-button", "timeline-guides-button", "tool-guides-button", "instrument-guides-button", "synth-guides"]);
  let applyingGlobalGuides = false;

  function readBoolean(value, fallback) {
    if (value === null || value === undefined) return fallback;
    return value === true || value === "true" || value === "on" || value === "1";
  }

  function getGlobal() {
    return readBoolean(localStorage.getItem("global.guides"), defaultGuides);
  }

  function getBrightGlobal() {
    return localStorage.getItem("global.bright_guides") === "true";
  }

  function getRulersGlobal() {
    return readBoolean(localStorage.getItem("global.rulers"), defaultRulers);
  }

  function getTimelineBrightStorageKey() {
    return `${getPageSlug()}.timeline_bright`;
  }

  function getTimelineBright() {
    const saved = localStorage.getItem(getTimelineBrightStorageKey());
    return saved === null ? getBrightGlobal() : saved === "true";
  }

  function getTimelineGuideColor(fallback) {
    return getTimelineBright() ? getComputedStyle(document.documentElement).getPropertyValue("--white").trim() : fallback;
  }

  function getRegistry() {
    try {
      const parsed = JSON.parse(localStorage.getItem("global.guides.modules") || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function getModuleState(key, defaultState) {
    return readBoolean(localStorage.getItem(key), readBoolean(getRegistry()[key], defaultState));
  }

  function saveRegistry(registry) {
    localStorage.setItem("global.guides.modules", JSON.stringify(registry));
  }

  function getPageSlug() {
    const path = (window.location.pathname || "").replace(/\/$/, "");
    return (path.split("/").pop() || "index").replace(/\.php$/i, "");
  }

  function getButtonKey(button) {
    const slug = document.body?.dataset?.toolStorage || getPageSlug();
    if (button.id === "synth-guides") return "synthesizer.timeline_guides";
    if (button.id === "instrument-guides-button") return `${slug}.instrument_guides`;
    if (button.id === "tool-guides-button") return `meters.${slug}.guides`;
    if (button.id === "timeline-guides-button") {
      if (slug === "bpm_curve") return "bpm_curve.timeline_guides";
      return `${slug}.timeline_guides`;
    }
    if (slug === "bpm_curve") return "bpm_curve.guides";
    if (slug === "bpm_calculator") return "bpm_calculator.show_guides";
    if (slug === "metronome") return "metronome.show_guides";
    if (slug === "tap_pad") return "tap_pad.show_guides";
    if (slug === "turntable") return "turntable.show_guides";
    if (slug === "player") return "player.show_guides";
    if (slug === "tuner") return "tuner.show_guides";
    return `${slug}.show_guides`;
  }

  function guideButtons() {
    return [...document.querySelectorAll("button")].filter((button) => buttonIds.has(button.id));
  }

  function updateSettingsButton() {
    const settingsInput = document.getElementById("guides");
    const registry = getRegistry();
    const values = Object.values(registry);
    const anyGuideOn = values.length ? values.some(Boolean) : getGlobal();
    if (settingsInput) settingsInput.checked = anyGuideOn;
    const settingsButton = document.querySelector('[data-setting-toggle="guides"]');
    if (settingsButton) {
      settingsButton.classList.toggle("button-on", anyGuideOn);
      settingsButton.setAttribute("aria-pressed", String(anyGuideOn));
    }
  }

  function updateBrightSettingsButton() {
    const input = document.getElementById("bright-guides");
    const button = document.querySelector('[data-setting-toggle="bright-guides"]');
    const enabled = getBrightGlobal();
    if (input) input.checked = enabled;
    if (button) {
      button.classList.toggle("button-on", enabled);
      button.setAttribute("aria-pressed", String(enabled));
    }
  }

  function updateRulersSettingsButton() {
    const input = document.getElementById("rulers");
    const button = document.querySelector('[data-setting-toggle="rulers"]');
    const enabled = getRulersGlobal();
    if (input) input.checked = enabled;
    if (button) {
      button.classList.toggle("button-on", enabled);
      button.setAttribute("aria-pressed", String(enabled));
    }
  }

  function syncPageRegistry() {
    if (applyingGlobalGuides) return;
    const registry = getRegistry();
    if (!Object.keys(registry).length) {
      storageKeys.forEach((key) => {
        registry[key] = ["metronome.instrument_guides", "turntable.instrument_guides", "circle_of_fifths.instrument_guides"].includes(key) ? false : getGlobal();
      });
    }
    guideButtons().forEach((button) => {
      registry[getButtonKey(button)] = button.classList.contains("button-on");
    });
    saveRegistry(registry);
    localStorage.setItem("global.guides", String(Object.values(registry).some(Boolean)));
    updateSettingsButton();
  }

  function clearNestedGuideState() {
    Object.entries(nestedStateFields).forEach(([storageKey, fields]) => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
        if (!saved || typeof saved !== "object") return;
        fields.forEach((field) => delete saved[field]);
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch (_) {
        localStorage.removeItem(storageKey);
      }
    });
  }

  function setGlobal(nextState, persist = true) {
    const enabled = !!nextState;
    if (persist) {
      storageKeys.forEach((key) => localStorage.removeItem(key));
      clearNestedGuideState();

      const registry = {};
      storageKeys.forEach((key) => {
        registry[key] = enabled;
      });
      saveRegistry(registry);
    }

    // Do not publish intermediate states while updating modules one at a time.
    applyingGlobalGuides = true;
    try {
      guideButtons().forEach((button) => {
        if (button.classList.contains("button-on") !== enabled) button.click();
      });
    } finally {
      applyingGlobalGuides = false;
    }
    if (persist) localStorage.setItem("global.guides", String(enabled));
    updateSettingsButton();
    window.dispatchEvent(new CustomEvent("pekosoft:guides-global-change", {
      detail: { enabled }
    }));
  }

  function clearBrightLocalOverrides() {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (/^meters\..+\.bright$/.test(key || "") || key?.endsWith(".timeline_bright")
          || key === "icons.preview_bright" || key === "guitar.bright" || key === "tap_pad.bright" || key?.endsWith(".instrument_bright")) {
        localStorage.removeItem(key);
      }
    }
  }

  function setBrightGlobal(nextState, persist = true) {
    const enabled = !!nextState;
    if (persist) {
      clearBrightLocalOverrides();
      localStorage.setItem("global.bright_guides", String(enabled));
    }
    syncTimelineBrightButton();
    updateBrightSettingsButton();
    window.dispatchEvent(new CustomEvent("pekosoft:bright-guides-global-change", {
      detail: { enabled }
    }));
    window.dispatchEvent(new CustomEvent("pekosoft:timeline-bright-change", {
      detail: { enabled }
    }));
  }

  function setRulersGlobal(nextState, persist = true) {
    const enabled = !!nextState;
    if (persist) {
      localStorage.setItem("global.rulers", String(enabled));
      rulerStorageKeys.forEach((key) => localStorage.removeItem(key));
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (/^meters\..+\.rulers$/.test(key || "")) localStorage.removeItem(key);
      }
    }
    updateRulersSettingsButton();
    window.dispatchEvent(new CustomEvent("pekosoft:rulers-global-change", {
      detail: { enabled }
    }));
  }

  function syncTimelineBrightButton() {
    const button = document.querySelector("#timeline-bright-button[data-shared-timeline-bright]");
    if (!button) return;
    const enabled = getTimelineBright();
    button.classList.toggle("button-on", enabled);
    button.setAttribute("aria-pressed", String(enabled));
  }

  function resetTimelineBright() {
    localStorage.removeItem(getTimelineBrightStorageKey());
    syncTimelineBrightButton();
    window.dispatchEvent(new CustomEvent("pekosoft:timeline-bright-change", {
      detail: { enabled: getTimelineBright() }
    }));
  }

  function toggleTimelineBright() {
    localStorage.setItem(getTimelineBrightStorageKey(), String(!getTimelineBright()));
    syncTimelineBrightButton();
    window.dispatchEvent(new CustomEvent("pekosoft:timeline-bright-change", {
      detail: { enabled: getTimelineBright() }
    }));
  }

  window.PekoGuides = {
    getGlobal,
    getModuleState,
    setGlobal,
    syncPageRegistry,
    updateSettingsButton,
    getBrightGlobal,
    setBrightGlobal,
    updateBrightSettingsButton,
    getTimelineBright,
    getTimelineGuideColor
  };

  window.PekoBrightGuides = {
    getGlobal: getBrightGlobal,
    setGlobal: setBrightGlobal,
    resetTimelineBright,
    updateSettingsButton: updateBrightSettingsButton,
    getTimelineBright,
    getTimelineGuideColor
  };

  window.PekoRulers = {
    getGlobal: getRulersGlobal,
    setGlobal: setRulersGlobal,
    updateSettingsButton: updateRulersSettingsButton
  };

  document.addEventListener("click", (event) => {
    if (event.target.closest?.("#guides-button, #timeline-guides-button, #tool-guides-button, #instrument-guides-button, #synth-guides")) {
      syncPageRegistry();
    }
  });

  window.addEventListener("storage", (event) => {
    if (event.key === "global.guides" && event.newValue !== null) {
      setGlobal(getGlobal(), false);
    }
    if (event.key === "global.bright_guides" && event.newValue !== null) {
      setBrightGlobal(getBrightGlobal(), false);
    }
    if (event.key === "global.rulers" && event.newValue !== null) {
      setRulersGlobal(getRulersGlobal(), false);
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    updateSettingsButton();
    updateBrightSettingsButton();
    updateRulersSettingsButton();
    syncTimelineBrightButton();
    document.querySelector("#timeline-bright-button[data-shared-timeline-bright]")?.addEventListener("click", toggleTimelineBright);
  });
})();
