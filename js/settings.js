// Pekosoft Settings
// pekosoft.net/js/settings.js

// Global FactoryDefaults

window.FactoryDefaults = {
  fontSize: "medium",
  grid: false,
  gridSize: 16,
  guides: true,
  rulers: true,
  brightGuides: false,
  sound: true,
  headers: true,
  footers: true,
  layout: true,
  haptics: false,
  toggleButtonText: false,
  alpha: false,
  multicolor: true,
  wrap: false,
  screenSaver: false,
  inputBackgroundsEnabled: true,
  theme: "dark",
  footer: true,
  outputVolume: 100,
  defaultBeat: "click",
  defaultBPM: 120,
  defaultRPM: 33.333,
  a4Hz: 440,
  speedOfSound: 343
};

const defaultBeatOptions = ["click", "kick", "hat", "sticks", "sine", "square", "sawtooth", "triangle", "piano"];

window.getDefaultBeatSound = function () {
  const saved = localStorage.getItem("global.default_beat");
  return defaultBeatOptions.includes(saved) ? saved : window.FactoryDefaults.defaultBeat;
};

const backgroundImageDatabaseName = "pekosoft-settings";
const backgroundImageStoreName = "settings";
const backgroundImageKey = "background-image";
let backgroundImageUrl = "";

document.addEventListener("DOMContentLoaded", () => {
  const backgroundBitmap = document.createElement("div");
  backgroundBitmap.className = "background-bitmap bitmap";
  backgroundBitmap.setAttribute("aria-hidden", "true");
  document.body.prepend(backgroundBitmap);

  const settings = {
    grid: document.getElementById("grid"),
    gridSizeKnob: document.getElementById("settings-grid-size-knob"),
    gridSizeValue: document.getElementById("grid-size-value"),
    fontSizeKnob: document.getElementById("font-size-knob"),
    guides: document.getElementById("guides"),
    rulers: document.getElementById("rulers"),
    brightGuides: document.getElementById("bright-guides"),
    sound: document.getElementById("sound"),
    headers: document.getElementById("headers"),
    footers: document.getElementById("footers"),
    layout: document.getElementById("layout"),
    maxwidth: document.getElementById("toggle-maxwidth"),
    haptics: document.getElementById("haptics"),
    toggleButtonText: document.getElementById("toggle-button-text"),
    fontSizeSelector: document.getElementById("font_size_selector"),
    interfaceColorSelector: document.getElementById("interface-color-selector"),
    interfaceColorKnob: document.getElementById("interface-color-knob"),
    toggleAlpha: document.getElementById("toggle-alpha"),
    multicolor: document.getElementById("multicolor"),
    toggleWrap: document.getElementById("toggle-wrap"),
    screenSaver: document.getElementById("screen-saver"),
    resetButton: document.getElementById("reset-settings-button"),
    outputVolume: document.getElementById("output-volume"),
    outputVolumeKnob: document.getElementById("output-volume-knob"),
    defaultBeat: document.getElementById("default-beat"),
    defaultBeatKnob: document.getElementById("default-beat-knob"),
    defaultBPM: document.getElementById("default_bpm"),
    defaultBPMKnob: document.getElementById("default-bpm-knob"),
    defaultRPM: document.getElementById("default_rpm"),
    defaultRPMKnob: document.getElementById("default-rpm-knob"),
    a4Hz: document.getElementById("a4_hz"),
    a4HzKnob: document.getElementById("a4-hz-knob"),
    speedOfSound: document.getElementById("speed_of_sound"),
    speedOfSoundKnob: document.getElementById("speed-of-sound-knob"),
    backgroundImage: document.getElementById("background-image"),
    backgroundImagePicker: document.getElementById("background-image-picker"),
  };

  const defaults = window.FactoryDefaults;
  const gridSizes = [8, 16, 32, 64];
  const rpmPresets = [8, 16.667, 22.5, 33.333, 45, 78];
  const fontSizes = ["small", "medium", "large"];
  const knobDragPixelsDefault = 14;
  const knobDragPixelsSensitive = 2;
  const numericRanges = {
    defaultBPM: { min: 30, max: 320 },
    a4Hz: { min: 400, max: 480 },
    speedOfSound: { min: 300, max: 380 }
  };
  const outputVolumeConfig = {
    defaultValue: defaults.outputVolume,
    min: 0,
    max: 100,
    step: 1,
    dragPixelsPerStep: knobDragPixelsSensitive,
    decimals: 0,
  };
  const phoneSettingsQuery = window.matchMedia("(max-width: 799px)");
  let phoneFieldClickTarget = null;
  const screenSaverDelay = 10 * 60 * 1000;
  const screenSaverToolIcons = [
    "audio_calculator",
    "bpm_calculator",
    "bpm_circle",
    "bpm_curve",
    "circle_of_fifths",
    "clock",
    "drum_machine",
    "icons",
    "metronome",
    "notepad",
    "speech",
    "piano",
    "reference",
    "system",
    "tap_pad",
    "tuner",
    "turntable",
    "visualizer"
  ];
  let screenSaverTimer = 0;
  let screenSaverActive = false;
  let screenSaverOwnsFullscreen = false;
  const screenSaverOverlay = document.createElement("div");
  const screenSaverIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const screenSaverIconUse = document.createElementNS("http://www.w3.org/2000/svg", "use");

  screenSaverOverlay.className = "screen-saver";
  screenSaverOverlay.setAttribute("aria-hidden", "true");
  screenSaverIcon.setAttribute("class", "screen-saver-icon");
  screenSaverIcon.setAttribute("viewBox", "0 0 512 512");
  screenSaverIcon.setAttribute("aria-hidden", "true");
  screenSaverIcon.append(screenSaverIconUse);
  screenSaverOverlay.append(screenSaverIcon);
  document.body.append(screenSaverOverlay);

  const knobOnlyFieldSelector = ":is(.settings-panel, .dev-controls) .setting-row:not(.background-image-row, .settings-native-menu) :is(label, input, select)";
  document.addEventListener("pointerdown", (event) => {
    phoneFieldClickTarget = phoneSettingsQuery.matches ? event.target.closest(knobOnlyFieldSelector) : null;
    if (phoneFieldClickTarget) event.preventDefault();
  }, true);
  document.addEventListener("click", (event) => {
    const suppress = phoneFieldClickTarget?.contains(event.target);
    phoneFieldClickTarget = null;
    if (!suppress) return;

    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  function syncToggleButtonState(input) {
    const button = document.querySelector(`[data-setting-toggle="${input.id}"]`);
    if (!button) return;

    button.classList.toggle("button-on", input.checked);
    button.setAttribute("aria-pressed", String(input.checked));
  }

  function syncAllToggleButtonStates() {
    document.querySelectorAll("[data-setting-toggle]").forEach((button) => {
      const input = document.getElementById(button.dataset.settingToggle);
      if (input instanceof HTMLInputElement) syncToggleButtonState(input);
    });
  }

  let updateDefaultBeatAngle;

  // Load settings into the UI
  loadSettings();
  syncMaxwidth();
  applyGridSetting();
  applyGridSizeSetting();
  applyButtonTextSetting();
  applyFontSizeSetting();
  applyAlphaSetting();
  loadBackgroundImageSetting();
  localStorage.removeItem("global.maximize");
  initGridSizeKnob();
  initFontSizeKnob();
  initInterfaceColorKnob();
  initOutputVolume();
  initDefaultBeatKnob();
  initNumericKnob(settings.defaultBPMKnob, settings.defaultBPM, {
    defaultValue: defaults.defaultBPM,
    min: numericRanges.defaultBPM.min,
    max: numericRanges.defaultBPM.max,
    step: 1,
    dragStep: 1,
    dragPixelsPerStep: knobDragPixelsSensitive,
    decimals: 0,
  });
  initDefaultRPMKnob();
  initNumericKnob(settings.a4HzKnob, settings.a4Hz, {
    defaultValue: defaults.a4Hz,
    min: numericRanges.a4Hz.min,
    max: numericRanges.a4Hz.max,
    step: 1,
    dragStep: 1,
    dragPixelsPerStep: knobDragPixelsSensitive,
    decimals: 0,
  });
  initNumericKnob(settings.speedOfSoundKnob, settings.speedOfSound, {
    defaultValue: defaults.speedOfSound,
    min: numericRanges.speedOfSound.min,
    max: numericRanges.speedOfSound.max,
    step: 1,
    dragStep: 1,
    dragPixelsPerStep: knobDragPixelsSensitive,
    decimals: 0,
  });

  document.querySelectorAll("[data-setting-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.settingToggle);
      if (!(input instanceof HTMLInputElement)) return;

      input.checked = !input.checked;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      syncToggleButtonState(input);
    });
  });

  document.querySelectorAll(".settings-toggle-row input[type=checkbox]").forEach((input) => {
    input.addEventListener("change", () => syncToggleButtonState(input));
  });

  // Event listeners
  if (settings.grid) {
    settings.grid.addEventListener("change", () => {
      saveGridSetting();
      applyGridSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.guides) {
    settings.guides.addEventListener("change", () => {
      if (window.PekoGuides) window.PekoGuides.setGlobal(settings.guides.checked);
      else saveGuidesSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.rulers) {
    settings.rulers.addEventListener("change", () => {
      if (window.PekoRulers) {
        window.PekoRulers.setGlobal(settings.rulers.checked);
      } else {
        localStorage.setItem("global.rulers", String(settings.rulers.checked));
      }
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.brightGuides) {
    settings.brightGuides.addEventListener("change", () => {
      if (window.PekoBrightGuides) {
        window.PekoBrightGuides.setGlobal(settings.brightGuides.checked);
      } else {
        localStorage.setItem("global.bright_guides", String(settings.brightGuides.checked));
      }
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.sound) {
    settings.sound.addEventListener("change", () => {
      saveSoundSetting();
    });
  }

  if (settings.haptics) {
    settings.haptics.addEventListener("change", () => {
      saveHapticsSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.headers) {
    settings.headers.addEventListener("change", () => {
      saveHeadersSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.footers) {
    settings.footers.addEventListener("change", () => {
      saveFootersSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.layout) {
    settings.layout.addEventListener("change", () => {
      saveLayoutSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  settings.maxwidth?.addEventListener("change", () => {
    // The stored preference describes the cap, while the toggle enables full width.
    localStorage.setItem("global.maxwidth", String(!settings.maxwidth.checked));
    syncMaxwidth();
  });

  if (settings.toggleButtonText) {
    settings.toggleButtonText.addEventListener("change", () => {
      saveButtonTextSetting();
      applyButtonTextSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.fontSizeSelector) {
    settings.fontSizeSelector.addEventListener("change", () => {
      setFontSize(settings.fontSizeSelector.value, true);
    });
  }

  if (settings.toggleAlpha) {
    settings.toggleAlpha.addEventListener("change", () => {
      saveAlphaSetting();
      applyAlphaSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.multicolor) {
    settings.multicolor.addEventListener("change", () => {
      setGlobalMulticolor(settings.multicolor.checked);
    });
  }

  if (settings.toggleWrap) {
    settings.toggleWrap.addEventListener("change", () => {
      saveWrapSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    });
  }

  if (settings.screenSaver) {
    settings.screenSaver.addEventListener("change", () => {
      saveScreenSaverSetting();
      if (settings.screenSaver.checked) activateScreenSaver(true);
      else deactivateScreenSaver();
    });
  }

  ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"].forEach((eventName) => {
    document.addEventListener(eventName, () => {
      if (screenSaverActive) return;
      scheduleScreenSaver();
    }, { capture: true, passive: true });
  });

  document.addEventListener("click", (event) => {
    if (!screenSaverActive) {
      scheduleScreenSaver();
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    deactivateScreenSaver();
  }, { capture: true, passive: false });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      window.clearTimeout(screenSaverTimer);
      screenSaverTimer = 0;
    } else {
      scheduleScreenSaver();
    }
  });

  window.addEventListener("pagehide", () => {
    window.clearTimeout(screenSaverTimer);
    screenSaverTimer = 0;
  });

  scheduleScreenSaver();

  window.addEventListener("storage", (event) => {
    if (event.storageArea !== localStorage) return;
    if (event.key === null || event.key === "global.maxwidth") syncMaxwidth();
    if (event.key === null || event.key === "global.output_volume") {
      syncOutputVolume();
      dispatchGlobalDefaultsChange("volume");
    }
    if (event.key === null || event.key === "global.default_beat") {
      syncDefaultBeat();
      dispatchGlobalDefaultsChange("beat");
    }
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) syncMaxwidth();
  });

  if (settings.defaultBPM) {
    settings.defaultBPM.addEventListener("input", () => {
      const val = clampSettingNumber(settings.defaultBPM.value, numericRanges.defaultBPM.min, numericRanges.defaultBPM.max, defaults.defaultBPM);
      settings.defaultBPM.value = `${val}`;
      localStorage.setItem("global.default_bpm", val);
      dispatchGlobalDefaultsChange("bpm");
    });
  }

  if (settings.defaultRPM) {
    settings.defaultRPM.addEventListener("input", () => {
      const val = parseFloat(settings.defaultRPM.value);
      if (!isNaN(val)) {
        localStorage.setItem("global.default_rpm", val);
        dispatchGlobalDefaultsChange("rpm");
      }
    });
  }

  if (settings.a4Hz) {
    settings.a4Hz.addEventListener("input", () => {
      const val = clampSettingNumber(settings.a4Hz.value, numericRanges.a4Hz.min, numericRanges.a4Hz.max, defaults.a4Hz);
      settings.a4Hz.value = `${val}`;
      localStorage.setItem("global.a4_hz", val);
      dispatchGlobalDefaultsChange("a4_hz");
    });
  }

  if (settings.speedOfSound) {
    settings.speedOfSound.addEventListener("input", () => {
      const val = clampSettingNumber(settings.speedOfSound.value, numericRanges.speedOfSound.min, numericRanges.speedOfSound.max, defaults.speedOfSound);
      settings.speedOfSound.value = `${val}`;
      localStorage.setItem("global.speed_of_sound", val);
      dispatchGlobalDefaultsChange("speed_of_sound");
    });
  }

  if (settings.backgroundImage) {
    settings.backgroundImage.addEventListener("change", () => {
      const [file] = settings.backgroundImage.files;
      if (!file) return;

      applyBackgroundImageSetting(file);
      saveBackgroundImageSetting(file);
    });
  }

  if (settings.backgroundImagePicker && settings.backgroundImage) {
    settings.backgroundImagePicker.addEventListener("click", () => {
      settings.backgroundImage.click();
    });
  }

  if (settings.resetButton) {
    settings.resetButton.addEventListener("click", async () => {
      try {
        await resetSettings();
      } catch (error) {
        console.error("Global reset failed:", error);
        window.alert("Reset could not be completed. Please try again.");
      }
    });
  }

  // Load from localStorage

  function loadSettings() {
    if (settings.grid) {
      settings.grid.checked = (localStorage.getItem("global.grid") ?? defaults.grid) === "true";
    }
    if (settings.guides) {
      settings.guides.checked = window.PekoGuides
        ? window.PekoGuides.getGlobal()
        : (localStorage.getItem("global.guides") ?? String(defaults.guides)) === "true";
    }
    if (settings.rulers) {
      settings.rulers.checked = window.PekoRulers
        ? window.PekoRulers.getGlobal()
        : (localStorage.getItem("global.rulers") ?? String(defaults.rulers)) === "true";
    }
    if (settings.brightGuides) {
      settings.brightGuides.checked = window.PekoBrightGuides
        ? window.PekoBrightGuides.getGlobal()
        : (localStorage.getItem("global.bright_guides") ?? String(defaults.brightGuides)) === "true";
    }
    if (settings.sound) {
      settings.sound.checked = window.PekoSound
        ? window.PekoSound.getGlobal()
        : (localStorage.getItem("global.sound") ?? String(defaults.sound)) === "true";
    }
    const savedGridSize = normalizeGridSize(parseInt(localStorage.getItem("global.grid_size") ?? `${defaults.gridSize}`, 10));
    setGridSize(savedGridSize, false);
    if (settings.haptics) {
      settings.haptics.checked = window.PekoHaptics
        ? window.PekoHaptics.getGlobal()
        : (localStorage.getItem("global.haptics") ?? defaults.haptics) === "true";
    }
    if (settings.headers) {
      settings.headers.checked = localStorage.getItem("global.headers") !== "false";
    }
    if (settings.footers) {
      settings.footers.checked = localStorage.getItem("global.footers") !== "false";
    }
    if (settings.layout) {
      settings.layout.checked = localStorage.getItem("global.layout") !== "false";
    }
    if (settings.toggleButtonText) {
      settings.toggleButtonText.checked = (localStorage.getItem("global.toggle_button_text") ?? defaults.toggleButtonText) === "true";
    }
    if (settings.fontSizeSelector) {
      const savedFontSize = localStorage.getItem("global.font_size") ?? defaults.fontSize;
      setFontSize(savedFontSize, false);
    }
    if (settings.interfaceColorSelector) {
      settings.interfaceColorSelector.value = window.InterfaceColor.current();
    }
    if (settings.toggleAlpha) {
      settings.toggleAlpha.checked = (localStorage.getItem("global.alpha") ?? defaults.alpha) === "true";
    }
    if (settings.multicolor) {
      settings.multicolor.checked = (localStorage.getItem("global.multicolor") ?? String(defaults.multicolor)) === "true";
    }
    if (settings.toggleWrap) {
      settings.toggleWrap.checked = (localStorage.getItem("global.wrap") ?? defaults.wrap) === "true";
    }
    if (settings.screenSaver) {
      settings.screenSaver.checked = (localStorage.getItem("global.screen_saver") ?? String(defaults.screenSaver)) === "true";
    }
    if (settings.defaultBPM) {
      const savedBPM = clampSettingNumber(localStorage.getItem("global.default_bpm"), numericRanges.defaultBPM.min, numericRanges.defaultBPM.max, defaults.defaultBPM);
      settings.defaultBPM.value = `${savedBPM}`;
      localStorage.setItem("global.default_bpm", savedBPM);
    }
    if (settings.defaultRPM) {
      const savedRPM = parseFloat(localStorage.getItem("global.default_rpm") ?? `${defaults.defaultRPM}`);
      setDefaultRPM(savedRPM, false);
    }
    if (settings.a4Hz) {
      const savedA4Hz = clampSettingNumber(localStorage.getItem("global.a4_hz"), numericRanges.a4Hz.min, numericRanges.a4Hz.max, defaults.a4Hz);
      settings.a4Hz.value = `${savedA4Hz}`;
      localStorage.setItem("global.a4_hz", savedA4Hz);
    }
    if (settings.speedOfSound) {
      const savedSpeedOfSound = clampSettingNumber(localStorage.getItem("global.speed_of_sound"), numericRanges.speedOfSound.min, numericRanges.speedOfSound.max, defaults.speedOfSound);
      settings.speedOfSound.value = `${savedSpeedOfSound}`;
      localStorage.setItem("global.speed_of_sound", savedSpeedOfSound);
    }
    refreshNumericKnobAngles();
    syncAllToggleButtonStates();
  }

  function syncMaxwidth() {
    const fullWidth = localStorage.getItem("global.maxwidth") === "false";
    document.documentElement.classList.toggle("maxwidth-off", fullWidth);
    if (settings.maxwidth) {
      settings.maxwidth.checked = fullWidth;
      syncToggleButtonState(settings.maxwidth);
    }
  }

  // Save to localStorage
  function saveGridSetting() {
    localStorage.setItem("global.grid", settings.grid.checked);
  }

  function saveGuidesSetting() {
    localStorage.setItem("global.guides", settings.guides.checked);
  }

  function saveSoundSetting() {
    if (window.PekoSound) {
      window.PekoSound.setGlobal(settings.sound.checked);
      return;
    }
    localStorage.setItem("global.sound", String(settings.sound.checked));
  }

  function saveGridSizeSetting() {
    localStorage.setItem("global.grid_size", getCurrentGridSize());
  }

  function saveHapticsSetting() {
    if (window.PekoHaptics) {
      window.PekoHaptics.setGlobal(settings.haptics.checked);
      return;
    }
    localStorage.setItem("global.haptics", settings.haptics.checked);
  }

  function saveHeadersSetting() {
    localStorage.setItem("global.headers", settings.headers.checked);
  }

  function saveFootersSetting() {
    localStorage.setItem("global.footers", settings.footers.checked);
  }

  function saveLayoutSetting() {
    localStorage.setItem("global.layout", settings.layout.checked);
  }

  function saveButtonTextSetting() {
    localStorage.setItem("global.toggle_button_text", settings.toggleButtonText.checked);
  }

  function saveFontSizeSetting() {
    localStorage.setItem("global.font_size", settings.fontSizeSelector.value);
  }

  function saveAlphaSetting() {
    localStorage.setItem("global.alpha", settings.toggleAlpha.checked);
  }

  function setGlobalMulticolor(nextState) {
    const enabled = !!nextState;
    localStorage.setItem("global.multicolor", String(enabled));
    localStorage.removeItem("speech.multicolor");
    localStorage.removeItem("synthesizer.multicolor");
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (/^meters\..+\.multicolor$/.test(key || "")) {
        localStorage.removeItem(key);
      }
    }
    window.dispatchEvent(new CustomEvent("pekosoft:multicolor-global-change", {
      detail: { enabled }
    }));
  }

  function saveWrapSetting() {
    const nextWrapState = settings.toggleWrap.checked;
    if (window.PekoWrap) {
      window.PekoWrap.setGlobal(nextWrapState);
      return;
    }
    localStorage.setItem("global.wrap", String(nextWrapState));
    clearPanelWrapOverrides();
  }

  function saveScreenSaverSetting() {
    localStorage.setItem("global.screen_saver", String(settings.screenSaver?.checked === true));
  }

  function getScreenSaverIconName() {
    const pathSlug = decodeURIComponent(window.location.pathname)
      .replace(/^\/+|\/+$/g, "")
      .split("/")
      .pop()
      ?.replace(/\.php$/i, "") || "";
    const querySlug = new URLSearchParams(window.location.search).get("t") || "";

    if (pathSlug === "audio_player" || querySlug === "audio_player") return "player";
    if (pathSlug === "video_player" || querySlug === "video_player") return "film";
    if (screenSaverToolIcons.includes(pathSlug)) return pathSlug;
    if (screenSaverToolIcons.includes(querySlug)) return querySlug;
    return "index";
  }

  function activateScreenSaver(requestFullscreen = false) {
    if (settings.screenSaver?.checked !== true) return;

    window.clearTimeout(screenSaverTimer);
    screenSaverTimer = 0;
    screenSaverIconUse.setAttribute("href", `/icons.svg#${getScreenSaverIconName()}`);
    screenSaverActive = true;
    screenSaverOverlay.classList.add("screen-saver-active");
    if (settings.screenSaver) {
      settings.screenSaver.checked = true;
      syncToggleButtonState(settings.screenSaver);
    }
    if (requestFullscreen) enterScreenSaverFullscreen();
  }

  function enterScreenSaverFullscreen() {
    if (document.fullscreenElement || !document.fullscreenEnabled || typeof document.documentElement.requestFullscreen !== "function") return;

    screenSaverOwnsFullscreen = true;
    document.documentElement.requestFullscreen()
      .then(() => {
        if (screenSaverActive && screenSaverOwnsFullscreen) return;

        screenSaverOwnsFullscreen = false;
        if (document.fullscreenElement) {
          document.exitFullscreen().catch((error) => {
            console.error(`Screen saver fullscreen exit failed: ${error.message} (${error.name})`);
          });
        }
      })
      .catch((error) => {
        screenSaverOwnsFullscreen = false;
        console.error(`Screen saver fullscreen request failed: ${error.message} (${error.name})`);
      });
  }

  function deactivateScreenSaver() {
    if (!screenSaverActive) {
      scheduleScreenSaver();
      return;
    }

    const exitOwnedFullscreen = screenSaverOwnsFullscreen && !!document.fullscreenElement;
    screenSaverOwnsFullscreen = false;
    screenSaverActive = false;
    screenSaverOverlay.classList.remove("screen-saver-active");
    if (exitOwnedFullscreen) {
      document.exitFullscreen().catch((error) => {
        console.error(`Screen saver fullscreen exit failed: ${error.message} (${error.name})`);
      });
    }
    scheduleScreenSaver();
  }

  function scheduleScreenSaver() {
    window.clearTimeout(screenSaverTimer);
    screenSaverTimer = 0;
    if (screenSaverActive || document.hidden || settings.screenSaver?.checked !== true) return;

    screenSaverTimer = window.setTimeout(activateScreenSaver, screenSaverDelay);
  }

  function dispatchGlobalDefaultsChange(changed) {
    window.dispatchEvent(new CustomEvent("pekosoft:global-defaults-change", {
      detail: {
        changed,
        volume: getOutputVolume(),
        beat: window.getDefaultBeatSound(),
        bpm: clampSettingNumber(localStorage.getItem("global.default_bpm"), numericRanges.defaultBPM.min, numericRanges.defaultBPM.max, defaults.defaultBPM),
        rpm: normalizeRPMPreset(parseFloat(localStorage.getItem("global.default_rpm"))),
        a4Hz: clampSettingNumber(localStorage.getItem("global.a4_hz"), numericRanges.a4Hz.min, numericRanges.a4Hz.max, defaults.a4Hz),
        speedOfSound: clampSettingNumber(localStorage.getItem("global.speed_of_sound"), numericRanges.speedOfSound.min, numericRanges.speedOfSound.max, defaults.speedOfSound)
      }
    }));
  }

  function clearPanelWrapOverrides() {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.endsWith(".panel_wrap")) localStorage.removeItem(key);
    }
  }

  // Apply individual settings
  function applyGridSetting() {
    // intentionally left blank
  }

  function applyGridSizeSetting() {
    const size = getCurrentGridSize();
    document.documentElement.style.setProperty("--grid-size", `${size}px`);
  }

  function applyButtonTextSetting() {
    // intentionally left blank
  }

  function applyFontSizeSetting() {
    const fontSize = settings.fontSizeSelector.value;
    window.applyFontSize(fontSize);
  }

  function applyAlphaSetting() {
    const alphaOn = localStorage.getItem("global.alpha") === "true";
    window.InterfaceColor?.apply();
    window.dispatchEvent(new CustomEvent("pekosoft:alpha-change", {
      detail: { enabled: alphaOn }
    }));
  }

  function getBackgroundImageDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(backgroundImageDatabaseName, 1);
      request.addEventListener("upgradeneeded", () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(backgroundImageStoreName)) {
          database.createObjectStore(backgroundImageStoreName);
        }
      });
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
    });
  }

  function readBackgroundImageSetting() {
    return getBackgroundImageDatabase().then((database) => new Promise((resolve, reject) => {
      const request = database.transaction(backgroundImageStoreName).objectStore(backgroundImageStoreName).get(backgroundImageKey);
      request.addEventListener("success", () => {
        database.close();
        resolve(request.result);
      });
      request.addEventListener("error", () => {
        database.close();
        reject(request.error);
      });
    }));
  }

  function saveBackgroundImageSetting(file) {
    return getBackgroundImageDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(backgroundImageStoreName, "readwrite");
      transaction.objectStore(backgroundImageStoreName).put(file, backgroundImageKey);
      transaction.addEventListener("complete", () => {
        database.close();
        resolve();
      });
      transaction.addEventListener("error", () => {
        database.close();
        reject(transaction.error);
      });
    })).catch(() => {});
  }

  function clearBackgroundImageSetting() {
    if (settings.backgroundImage) settings.backgroundImage.value = "";
    applyBackgroundImageSetting();
    return getBackgroundImageDatabase().then((database) => new Promise((resolve, reject) => {
      const transaction = database.transaction(backgroundImageStoreName, "readwrite");
      transaction.objectStore(backgroundImageStoreName).delete(backgroundImageKey);
      transaction.addEventListener("complete", () => {
        database.close();
        resolve();
      });
      transaction.addEventListener("error", () => {
        database.close();
        reject(transaction.error);
      });
    }));
  }

  function loadBackgroundImageSetting() {
    return readBackgroundImageSetting()
      .then((file) => applyBackgroundImageSetting(file instanceof Blob ? file : undefined))
      .catch(() => {});
  }

  function applyBackgroundImageSetting(file) {
    if (backgroundImageUrl) URL.revokeObjectURL(backgroundImageUrl);
    backgroundImageUrl = "";
    document.documentElement.style.removeProperty("--selected-background-image");
    backgroundBitmap.classList.toggle("background-photo", file instanceof Blob);
    if (!(file instanceof Blob)) {
      if (settings.backgroundImagePicker) settings.backgroundImagePicker.textContent = "Choose bitmap";
      return;
    }

    backgroundImageUrl = URL.createObjectURL(file);
    document.documentElement.style.setProperty("--selected-background-image", `url("${backgroundImageUrl}")`);
    if (settings.backgroundImagePicker) settings.backgroundImagePicker.textContent = "Change bitmap";
  }

  // Reset settings to defaults
  async function resetSettings() {
    const audioMedia = globalThis.window?.AudioPlaylistMedia;
    const videoMedia = globalThis.window?.VideoPlaylistMedia;
    const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    const hasAudioPlaylist = audioMedia && keys.some(key => key?.startsWith("player.playlist"));
    const hasVideoPlaylist = videoMedia && keys.some(key => key?.startsWith("video_player.playlist"));
    if ((hasAudioPlaylist || hasVideoPlaylist) && !window.confirm("Reset Pekosoft and remove local Audio and Video Player playlist copies? Download any edits you want to keep first.")) return;

    const stopButton = document.getElementById("stop-button");

    if (typeof sessionStorage.clear === "function") sessionStorage.clear();
    sessionStorage.setItem?.("pekosoft.reset-storage-lock", "1");
    if (typeof stopSitePlay === "function") stopSitePlay();
    stopButton?.click();

    if (typeof localStorage.clear === "function") localStorage.clear();
    await clearBackgroundImageSetting();
    if (hasAudioPlaylist) await audioMedia.clear();
    if (hasVideoPlaylist) await videoMedia.clear();
    if (typeof localStorage.clear === "function") localStorage.clear();

    const pageLocation = typeof window !== "undefined" ? window.location : location;
    if (typeof pageLocation.reload === "function") pageLocation.reload();
    else pageLocation.replace?.(pageLocation.href);
  }

  function normalizeGridSize(value) {
    return gridSizes.includes(value) ? value : defaults.gridSize;
  }

  function normalizeFontSize(value) {
    return fontSizes.includes(value) ? value : defaults.fontSize;
  }

  function normalizeRPMPreset(value) {
    if (!Number.isFinite(value)) return defaults.defaultRPM;
    let closest = rpmPresets[0];
    let minDistance = Math.abs(value - closest);
    for (const preset of rpmPresets) {
      const distance = Math.abs(value - preset);
      if (distance < minDistance) {
        minDistance = distance;
        closest = preset;
      }
    }
    return closest;
  }

  function clampSettingNumber(value, min, max, fallback) {
    const number = parseFloat(value);
    const safeValue = Number.isFinite(number) ? number : fallback;
    return Math.min(max, Math.max(min, safeValue));
  }

  function getCurrentGridSize() {
    return normalizeGridSize(parseInt(settings.gridSizeValue?.value || localStorage.getItem("global.grid_size") || `${defaults.gridSize}`, 10));
  }

  function setGridSize(value, persist = true) {
    const normalized = normalizeGridSize(value);
    const index = gridSizes.indexOf(normalized);
    const angle = -135 + (index / (gridSizes.length - 1)) * 270;

    if (settings.gridSizeValue) {
      settings.gridSizeValue.value = `${normalized}`;
    }
    if (settings.gridSizeKnob) {
      settings.gridSizeKnob.style.setProperty("--knob-angle", `${angle}deg`);
    }

    if (persist) {
      saveGridSizeSetting();
      applyGridSizeSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    }
  }

  function updateGridSizeFromPointer(event) {
    const current = getCurrentGridSize();
    const index = gridSizes.indexOf(current);
    return Math.max(0, index);
  }

  function initGridSizeKnob() {
    const current = normalizeGridSize(parseInt(localStorage.getItem("global.grid_size") ?? `${defaults.gridSize}`, 10));
    setGridSize(current, false);
    applyGridSizeSetting();
    initDiscreteKnob(settings.gridSizeKnob, {
      values: gridSizes,
      getValue: getCurrentGridSize,
      setValue: (value) => setGridSize(value, true),
      defaultValue: defaults.gridSize,
    });
  }

  function getCurrentFontSize() {
    return normalizeFontSize(settings.fontSizeSelector?.value || defaults.fontSize);
  }

  function getCurrentRPMPreset() {
    return normalizeRPMPreset(parseFloat(settings.defaultRPM?.value || `${defaults.defaultRPM}`));
  }

  function setFontSize(value, persist = true) {
    const normalized = normalizeFontSize(value);
    const index = fontSizes.indexOf(normalized);
    const angle = -135 + (index / (fontSizes.length - 1)) * 270;

    if (settings.fontSizeSelector) {
      settings.fontSizeSelector.value = normalized;
    }
    if (settings.fontSizeKnob) {
      settings.fontSizeKnob.style.setProperty("--knob-angle", `${angle}deg`);
    }

    if (persist) {
      saveFontSizeSetting();
      applyFontSizeSetting();
      if (window.applySiteSettings) window.applySiteSettings();
    }
  }

  function initFontSizeKnob() {
    const current = normalizeFontSize(localStorage.getItem("global.font_size") ?? defaults.fontSize);
    setFontSize(current, false);
    initDiscreteKnob(settings.fontSizeKnob, {
      values: fontSizes,
      getValue: getCurrentFontSize,
      setValue: (value) => setFontSize(value, true),
      defaultValue: defaults.fontSize,
    });
  }

  function getOutputVolume(value = localStorage.getItem("global.output_volume")) {
    const { min, max, defaultValue } = outputVolumeConfig;
    return Math.round(clampSettingNumber(value, min, max, defaultValue));
  }

  function syncOutputVolume() {
    const { outputVolume, outputVolumeKnob } = settings;
    if (!outputVolume || !outputVolumeKnob) return;
    const value = getOutputVolume();
    outputVolume.value = String(value);
    outputVolumeKnob.setAttribute("aria-valuenow", String(value));
    outputVolumeKnob.setAttribute("aria-valuetext", `${value}%`);
    syncNumericKnobAngle(outputVolumeKnob, outputVolume, outputVolumeConfig);
  }

  function initOutputVolume() {
    const { outputVolume, outputVolumeKnob } = settings;
    if (!outputVolume || !outputVolumeKnob) return;
    syncOutputVolume();
    outputVolume.addEventListener("input", () => {
      if (outputVolume.value === "") return;
      localStorage.setItem("global.output_volume", getOutputVolume(outputVolume.value));
      syncOutputVolume();
      dispatchGlobalDefaultsChange("volume");
    });
    outputVolume.addEventListener("blur", syncOutputVolume);
    initNumericKnob(outputVolumeKnob, outputVolume, outputVolumeConfig);
  }

  function syncDefaultBeat() {
    const tone = window.getDefaultBeatSound();
    const toolBeat = document.getElementById("beat-sound-type");
    if (toolBeat) {
      toolBeat.value = tone;
      window.syncControlMenuKnob?.(toolBeat);
    }

    const { defaultBeat, defaultBeatKnob } = settings;
    if (!defaultBeat || !defaultBeatKnob) return;
    defaultBeat.value = tone;
    const index = defaultBeat.selectedIndex;
    defaultBeatKnob.setAttribute("aria-valuenow", String(index));
    defaultBeatKnob.setAttribute("aria-valuetext", defaultBeat.options[index]?.textContent ?? "");
    updateDefaultBeatAngle?.();
  }

  function initDefaultBeatKnob() {
    const { defaultBeat, defaultBeatKnob } = settings;
    if (!defaultBeat || !defaultBeatKnob) return;
    const values = Array.from(defaultBeat.options, (option) => option.value);
    const setBeat = (value) => {
      if (value !== window.getDefaultBeatSound()) {
        localStorage.setItem("global.default_beat", value);
        syncDefaultBeat();
        dispatchGlobalDefaultsChange("beat");
      } else {
        syncDefaultBeat();
      }
    };
    defaultBeatKnob.setAttribute("aria-valuemin", "0");
    defaultBeatKnob.setAttribute("aria-valuemax", String(values.length - 1));
    syncDefaultBeat();
    updateDefaultBeatAngle = initDiscreteKnob(defaultBeatKnob, {
      values,
      getValue: () => defaultBeat.value,
      setValue: setBeat,
      defaultValue: defaults.defaultBeat,
    });
    defaultBeat.addEventListener("change", () => setBeat(defaultBeat.value));
  }

  function initInterfaceColorKnob() {
    const select = settings.interfaceColorSelector;
    const knob = settings.interfaceColorKnob;
    if (!select || !knob) return;

    const values = Array.from(select.options, (option) => option.value);
    const syncKnob = () => {
      const index = select.selectedIndex;
      knob.setAttribute("aria-valuenow", String(index));
      knob.setAttribute("aria-valuetext", select.options[index].textContent);
    };
    function setColor(value) {
      select.value = value;
      if (window.InterfaceColor.current() !== value) window.InterfaceColor.save(value);
      syncKnob();
    }

    knob.setAttribute("aria-valuemin", "0");
    knob.setAttribute("aria-valuemax", String(values.length - 1));
    const updateAngle = initDiscreteKnob(knob, {
      values,
      getValue: () => select.value,
      setValue: setColor,
      defaultValue: "grey",
    });
    syncKnob();
    select.addEventListener("change", () => {
      setColor(select.value);
      updateAngle();
    });
  }

  function formatRPMPreset(value) {
    if (!Number.isFinite(value)) return `${defaults.defaultRPM}`;
    if (Math.abs(value - 16.667) < 0.0005) return "16.667";
    if (Math.abs(value - 33.333) < 0.0005) return "33.333";
    return Number.isInteger(value) ? `${value}` : `${value}`;
  }

  function setDefaultRPM(value, persist = true) {
    const normalized = normalizeRPMPreset(value);
    if (settings.defaultRPM) {
      settings.defaultRPM.value = formatRPMPreset(normalized);
      settings.defaultRPM.dispatchEvent(new Event("input", { bubbles: true }));
    }

    if (persist) {
      if (window.applySiteSettings) window.applySiteSettings();
    }
  }

  function initDefaultRPMKnob() {
    const savedRPM = parseFloat(localStorage.getItem("global.default_rpm") ?? `${defaults.defaultRPM}`);
    setDefaultRPM(savedRPM, false);
    initDiscreteKnob(settings.defaultRPMKnob, {
      values: rpmPresets,
      getValue: getCurrentRPMPreset,
      setValue: (value) => setDefaultRPM(value, true),
      defaultValue: defaults.defaultRPM,
    });
  }

  function initNumericKnob(knob, input, config) {
    if (!knob || !input) return;

    const decimals = Number.isInteger(config.decimals) ? config.decimals : getInputDecimals(input, config.step);
    const wheelStep = config.step ?? getStepValue(input, 1);
    const dragStep = config.dragStep ?? wheelStep;
    const dragPixelsPerStep = config.dragPixelsPerStep ?? knobDragPixelsDefault;
    const defaultValue = config.defaultValue;

    syncNumericKnobAngle(knob, input, config);

    input.addEventListener("input", () => {
      syncNumericKnobAngle(knob, input, config);
    });

    attachKnobBehavior(knob, {
      onWheel: (direction) => {
        stepNumericInput(input, direction * wheelStep, decimals, config);
        syncNumericKnobAngle(knob, input, config);
      },
      onHome: () => {
        const inputMin = input.min === "" ? -Infinity : parseFloat(input.min);
        const min = Number.isFinite(config.min) ? config.min : inputMin;
        if (!Number.isFinite(min)) return;
        setNumericInputValue(input, min, decimals, config);
        syncNumericKnobAngle(knob, input, config);
      },
      onEnd: () => {
        const inputMax = input.max === "" ? Infinity : parseFloat(input.max);
        const max = Number.isFinite(config.max) ? config.max : inputMax;
        if (!Number.isFinite(max)) return;
        setNumericInputValue(input, max, decimals, config);
        syncNumericKnobAngle(knob, input, config);
      },
      onDoubleClick: () => {
        setNumericInputValue(input, defaultValue, decimals, config);
        syncNumericKnobAngle(knob, input, config);
      },
      onDragStart: () => {
        const value = parseFloat(input.value);
        return Number.isFinite(value) ? value : defaultValue;
      },
      onDragMove: ({ startValue, deltaY }) => {
        const nextValue = startValue + Math.round(deltaY / dragPixelsPerStep) * dragStep;
        setNumericInputValue(input, nextValue, decimals, config);
        syncNumericKnobAngle(knob, input, config);
      },
    });
  }

  function initDiscreteKnob(knob, config) {
    if (!knob) return;

    const dragPixelsPerStep = config.dragPixelsPerStep ?? knobDragPixelsDefault;

    const updateAngle = () => {
      const current = config.getValue();
      const index = Math.max(0, config.values.indexOf(current));
      const angle = -135 + (index / Math.max(1, config.values.length - 1)) * 270;
      knob.style.setProperty("--knob-angle", `${angle}deg`);
      return index;
    };

    updateAngle();

    attachKnobBehavior(knob, {
      onWheel: (direction) => {
        const current = config.getValue();
        const index = Math.max(0, config.values.indexOf(current));
        const nextIndex = Math.max(0, Math.min(config.values.length - 1, index + direction));
        config.setValue(config.values[nextIndex]);
        updateAngle();
      },
      onHome: () => {
        config.setValue(config.values[0]);
        updateAngle();
      },
      onEnd: () => {
        config.setValue(config.values[config.values.length - 1]);
        updateAngle();
      },
      onDoubleClick: () => {
        config.setValue(config.defaultValue);
        updateAngle();
      },
      onDragStart: () => Math.max(0, config.values.indexOf(config.getValue())),
      onDragMove: ({ startValue, deltaY }) => {
        const nextIndex = Math.max(0, Math.min(config.values.length - 1, startValue + Math.round(deltaY / dragPixelsPerStep)));
        config.setValue(config.values[nextIndex]);
        updateAngle();
      },
    });
    return updateAngle;
  }

  function attachKnobBehavior(knob, handlers) {
    let isDragging = false;
    let dragStartY = 0;
    let dragMoved = false;
    let suppressClick = false;
    let dragStartValue;

    knob.addEventListener("click", () => {
      if (suppressClick) {
        suppressClick = false;
      }
    });

    knob.addEventListener("wheel", (event) => {
      event.preventDefault();
      handlers.onWheel(event.deltaY > 0 ? -1 : 1);
    }, { passive: false });

    knob.addEventListener("keydown", (event) => {
      if (event.key === "ArrowUp" || event.key === "ArrowRight") {
        event.preventDefault();
        handlers.onWheel(1);
      } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
        event.preventDefault();
        handlers.onWheel(-1);
      } else if (event.key === "Home" && typeof handlers.onHome === "function") {
        event.preventDefault();
        handlers.onHome();
      } else if (event.key === "End" && typeof handlers.onEnd === "function") {
        event.preventDefault();
        handlers.onEnd();
      }
    });

    knob.addEventListener("dblclick", (event) => {
      event.preventDefault();
      handlers.onDoubleClick();
    });

    knob.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (typeof knob.focus === "function") {
        knob.focus({ preventScroll: true });
      }
      isDragging = true;
      dragStartY = event.clientY;
      dragMoved = false;
      suppressClick = false;
      dragStartValue = handlers.onDragStart();
      if (typeof knob.setPointerCapture === "function") {
        try {
          knob.setPointerCapture(event.pointerId);
        } catch (_) {
          // Ignore capture failures; drag still works without explicit capture.
        }
      }
    });

    knob.addEventListener("pointermove", (event) => {
      if (!isDragging) return;
      event.preventDefault();
      if (Math.abs(event.clientY - dragStartY) >= 6) {
        dragMoved = true;
      }
      handlers.onDragMove({ startValue: dragStartValue, deltaY: dragStartY - event.clientY });
    });

    const endDrag = (event) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragMoved) {
        suppressClick = true;
      }
      if (typeof knob.releasePointerCapture === "function") {
        try {
          knob.releasePointerCapture(event.pointerId);
        } catch (_) {
          // Ignore if capture was never acquired.
        }
      }
    };

    knob.addEventListener("pointerup", endDrag);
    knob.addEventListener("pointercancel", endDrag);
  }

  function getStepValue(input, fallback) {
    const parsed = parseFloat(input.step);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  function getInputDecimals(input, fallbackStep = 1) {
    const step = input.step && input.step !== "any" ? input.step : `${fallbackStep}`;
    const decimalPart = step.includes(".") ? step.split(".")[1] : "";
    return decimalPart.length;
  }

  function clampNumericValue(value, input, config) {
    const inputMin = input.min === "" ? -Infinity : parseFloat(input.min);
    const inputMax = input.max === "" ? Infinity : parseFloat(input.max);
    const min = Number.isFinite(config.min) ? config.min : inputMin;
    const max = Number.isFinite(config.max) ? config.max : inputMax;
    return Math.min(max, Math.max(min, value));
  }

  function setNumericInputValue(input, value, decimals, config) {
    const clamped = clampNumericValue(value, input, config);
    const formatted = decimals > 0 ? clamped.toFixed(decimals) : `${Math.round(clamped)}`;
    input.value = formatted;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function stepNumericInput(input, delta, decimals, config) {
    const current = parseFloat(input.value || `${config.defaultValue}`);
    const baseValue = Number.isFinite(current) ? current : config.defaultValue;
    setNumericInputValue(input, baseValue + delta, decimals, config);
  }

  function syncNumericKnobAngle(knob, input, config) {
    const current = parseFloat(input.value || `${config.defaultValue}`);
    const value = Number.isFinite(current) ? current : config.defaultValue;
    const min = Number.isFinite(config.min) ? config.min : (input.min === "" ? config.defaultValue - 100 : parseFloat(input.min));
    const max = Number.isFinite(config.max) ? config.max : (input.max === "" ? config.defaultValue + 100 : parseFloat(input.max));
    const safeMax = max <= min ? min + 1 : max;
    const ratio = Math.min(1, Math.max(0, (value - min) / (safeMax - min)));
    const angle = -135 + ratio * 270;
    knob.style.setProperty("--knob-angle", `${angle}deg`);
  }

  function refreshNumericKnobAngles() {
    syncNumericKnobAngle(settings.defaultBPMKnob, settings.defaultBPM, {
      defaultValue: defaults.defaultBPM,
      min: numericRanges.defaultBPM.min,
      max: numericRanges.defaultBPM.max,
    });
    syncNumericKnobAngle(settings.a4HzKnob, settings.a4Hz, {
      defaultValue: defaults.a4Hz,
      min: numericRanges.a4Hz.min,
      max: numericRanges.a4Hz.max,
    });
    syncNumericKnobAngle(settings.speedOfSoundKnob, settings.speedOfSound, {
      defaultValue: defaults.speedOfSound,
      min: numericRanges.speedOfSound.min,
      max: numericRanges.speedOfSound.max,
    });
  }
});

// Expose applyFontSize globally for user.js
window.applyFontSize = function (size) {
  const fontSizeValue =
    size === "small" ? "16px" :
      size === "large" ? "24px" :
        "20px";
  document.documentElement.style.setProperty("--font-size", fontSizeValue);
}

// END OF FILE
