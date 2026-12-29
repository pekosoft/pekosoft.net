<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "bpm_curve";
  $releaseName = "BPM Curve";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "panel", "meters"];
  ?>
  <meta name="keywords" content="bpm curve, tempo curve, tempo editor, bpm tool, curve editor, bpm envelope, tempo envelope">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <template id="curve-presets-template">
    <div class="module-panel-menu">
      <fieldset class="module-panel-menu-row">
        <legend class="module-panel-menu-label">Presets:</legend>
        <div class="module-panel-menu-buttons">
          <select id="curve-preset-select" aria-label="Curve preset">
            <option value="" selected disabled>Load a preset</option>
            <option value="gentle-push-pull">Gentle Push and Pull</option>
            <option value="build-and-drop">Build and Drop</option>
            <option value="tempo-practice">Tempo Practice</option>
          </select>
        </div>
      </fieldset>
    </div>
  </template>

  <div id="tool-container" class="container">
    <div class="module-body curve-view border">
      <svg id="curve-svg" viewBox="0 0 960 520" preserveAspectRatio="none" role="img" aria-label="BPM curve editor">
        <g id="curve-grid"></g>
        <path id="curve-line" class="curve-line"></path>
        <line id="curve-playhead" class="curve-playhead" x1="0" y1="20" x2="0" y2="450"></line>
        <g id="curve-points"></g>
        <g id="curve-labels"></g>
      </svg>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guides-button" class="square" title="Toggle guides">
        <svg class="icons" role="img"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="instrument-rulers-button" data-help-entry="Instrument rulers" class="square" type="button" title="Toggle rulers" aria-pressed="true">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="instrument-bright-button" data-help-entry="Instrument bright" class="square" type="button" title="Toggle brightness" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
      <button id="beats-button" class="square" title="Toggle beats">
        <svg class="icons" role="img"><use href="/icons.svg#beat" /></svg>
        <span class="button-text">Beats</span>
      </button>
      <button id="toggle-values-button" class="square" title="Toggle values">
        <svg class="icons" role="img"><use href="/icons.svg#value" /></svg>
        <span class="button-text">Values</span>
      </button>
      <button id="open-curve-button" class="square" type="button" title="Open editable curve" data-help-entry="Open curve">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <button id="save-curve-button" class="square" type="button" title="Save editable curve" data-help-entry="Save curve">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
      <input id="curve-file-input" type="file" accept="application/json,.json,text/plain,.txt" hidden>
      <button id="save-svg-button" data-help-entry="Save PNG" class="square" title="Save curve as PNG">
        <svg class="icons" role="img"><use href="/icons.svg#photo" /></svg>
        <span class="button-text">Save PNG</span>
      </button>
      <button id="copy-svg-button" class="square" title="Copy curve as PNG">
        <svg class="icons" role="img"><use href="/icons.svg#copy" /></svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="play-button" class="square" title="Play preview">
          <svg class="icons" role="img"><use href="/icons.svg#play" /></svg>
          <span class="button-text">Play</span>
        </button>
        <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/open_in_audio_player.php'; ?>
        <button id="stop-button" class="square" title="Stop preview">
          <svg class="icons" role="img"><use href="/icons.svg#stop" /></svg>
          <span class="button-text">Stop</span>
        </button>
        <button id="loop-button" class="square" title="Toggle loop">
          <svg class="icons" role="img"><use href="/icons.svg#loop" /></svg>
          <span class="button-text">Loop</span>
        </button>
        <button id="link-ends-button" data-help-entry="Link ends" class="square" type="button" title="Link first and last BPM" aria-label="Link ends" aria-pressed="false">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#lock" /></svg>
          <span class="button-text">Link ends</span>
        </button>
        <button id="sound-button" class="square" title="Toggle sound">
          <svg class="icons" role="img"><use href="/icons.svg#sound" /></svg>
          <span class="button-text">Sound</span>
        </button>
        <button id="beat-sound-button" class="square" title="Toggle beat sound">
          <svg class="icons" role="img"><use href="/icons.svg#beat" /></svg>
          <span class="button-text">Beat</span>
        </button>
        <button id="tone-button" class="square" title="Toggle continuous tone">
          <svg class="icons" role="img"><use href="/icons.svg#wavelength" /></svg>
          <span class="button-text">Tone</span>
        </button>
        <button id="prev-point-button" class="square" title="Previous point">
          <svg class="icons" role="img"><use href="/icons.svg#skip_prev" /></svg>
          <span class="button-text">Prev</span>
        </button>
        <button id="next-point-button" class="square" title="Next point">
          <svg class="icons" role="img"><use href="/icons.svg#skip_next" /></svg>
          <span class="button-text">Next</span>
        </button>
        <button id="undo-button" class="square" title="Undo">
          <svg class="icons" role="img"><use href="/icons.svg#undo" /></svg>
          <span class="button-text">Undo</span>
        </button>
        <button id="redo-button" class="square" title="Redo">
          <svg class="icons" role="img"><use href="/icons.svg#redo" /></svg>
          <span class="button-text">Redo</span>
        </button>
        <button id="select-all-points-button" class="square" title="Select all points">
          <svg class="icons" role="img"><use href="/icons.svg#select_all" /></svg>
          <span class="button-text">All</span>
        </button>
        <button id="select-no-points-button" class="square" title="Select no points">
          <svg class="icons" role="img"><use href="/icons.svg#select_none" /></svg>
          <span class="button-text">None</span>
        </button>
        <button id="move-up-button" class="square" title="Move point up">
          <svg class="icons" role="img"><use href="/icons.svg#arrow_up" /></svg>
          <span class="button-text">Up</span>
        </button>
        <button id="move-down-button" class="square" title="Move point down">
          <svg class="icons" role="img"><use href="/icons.svg#arrow_down" /></svg>
          <span class="button-text">Down</span>
        </button>
        <button id="move-left-button" class="square" title="Move point left">
          <svg class="icons" role="img"><use href="/icons.svg#arrow_left" /></svg>
          <span class="button-text">Left</span>
        </button>
        <button id="move-right-button" class="square" title="Move point right">
          <svg class="icons" role="img"><use href="/icons.svg#arrow_right" /></svg>
          <span class="button-text">Right</span>
        </button>
        <button id="add-point-button" class="square" title="Add point">
          <svg class="icons" role="img"><use href="/icons.svg#plus" /></svg>
          <span class="button-text">Add</span>
        </button>
        <button id="remove-point-button" class="square" title="Remove point">
          <svg class="icons" role="img"><use href="/icons.svg#minus" /></svg>
          <span class="button-text">Remove</span>
        </button>
        <button id="reset-button" class="square" title="Reset to default">
          <svg class="icons" role="img"><use href="/icons.svg#reset" /></svg>
          <span class="button-text">Reset</span>
        </button>
      </div>

      <div class="controls-values wrapper">
        <div class="pair">
          <label for="bpm-output" title="BPM at current position">BPM:</label>
          <input type="number" id="bpm-output" value="120" min="0" max="280" step="1">
        </div>

        <div class="pair">
          <label for="beats-output" title="Total beats under the curve">Beats:</label>
          <input type="number" id="beats-output" value="30.00" readonly>
        </div>

        <div class="pair">
          <label for="points-output" title="Curve points">Points:</label>
          <input type="number" id="points-output" value="3" readonly>
        </div>

        <div class="pair">
          <label for="position-input" title="Playhead position">Position:</label>
          <input type="number" id="position-input" value="0" min="0" max="10" step="0.01">
        </div>

        <div class="pair">
          <label for="hz-input" title="Preview frequency">Hz:</label>
          <input type="number" id="hz-input" value="440" min="20" max="20000" step="1">
        </div>

        <div class="pair">
          <label for="duration-input" title="Curve duration">Duration:</label>
          <input type="number" id="duration-input" value="10" min="1" step="0.1">
        </div>

        <div class="pair">
          <label for="beat-sound-type" title="Beat sound">Beat:</label>
          <select id="beat-sound-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/beat.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="tone-type" title="Tone sound">Tone:</label>
          <select id="tone-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/tone.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="curve-select" title="Curve interpolation">Curve:</label>
          <select id="curve-select">
            <option value="linear">Linear</option>
            <option value="exponential">Exponential</option>
            <option value="logarithmic">Logarithmic</option>
            <option value="sinusoid" selected>Sinusoid</option>
          </select>
        </div>

        <div class="pair">
          <label for="beat-volume-value" title="Set beat volume">Beat volume:</label>
          <input type="number" id="beat-volume-value" data-range-value="beat-volume-slider" value="100" min="0" max="100" step="1">
        </div>
        <div class="pair">
          <label for="tone-volume-value" title="Set tone volume">Tone volume:</label>
          <input type="number" id="tone-volume-value" data-range-value="tone-volume-slider" value="100" min="0" max="100" step="1">
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block point-tempo-slider-block">
          <div class="range-input-wrapper" data-label="T E M P O">
            <button id="point-tempo-decrease-button" data-help-entry="Point tempo" type="button" class="square icon-only colored" title="Decrease point tempo" aria-label="Decrease point tempo" disabled>
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="point-tempo-slider" class="labeled-range" min="0" max="280" step="1" value="120" aria-label="Tempo" data-help-entry="Point tempo" disabled>
            <button id="point-tempo-increase-button" data-help-entry="Point tempo" type="button" class="square icon-only colored" title="Increase point tempo" aria-label="Increase point tempo" disabled>
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>

        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="beat-volume-decrease-button" class="square icon-only colored" title="Decrease beat volume" aria-label="Decrease beat volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="beat-volume-slider" min="0" max="100" value="100">
            <button id="beat-volume-increase-button" class="square icon-only colored" title="Increase beat volume" aria-label="Increase beat volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>

        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="tone-volume-decrease-button" class="square icon-only colored" title="Decrease tone volume" aria-label="Decrease tone volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="tone-volume-slider" min="0" max="100" value="100">
            <button id="tone-volume-increase-button" class="square icon-only colored" title="Increase tone volume" aria-label="Increase tone volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="duration-knob" class="knob-control" type="button" title="Curve duration" aria-label="Duration" aria-controls="duration-input"></button><span title="Curve duration">Duration</span></div>
        <div class="controls-knob"><button id="curve-knob" class="knob-control" type="button" title="Curve interpolation" aria-label="Curve" aria-controls="curve-select" data-control-menu-knob></button><span title="Curve interpolation">Curve</span></div>
        <div class="controls-knob"><button id="beat-knob" class="knob-control" type="button" title="Beat sound" aria-label="Beat" aria-controls="beat-sound-type" data-control-menu-knob></button><span title="Beat sound">Beat</span></div>
        <div class="controls-knob"><button id="tone-knob" class="knob-control" type="button" title="Tone sound" aria-label="Tone" aria-controls="tone-type" data-control-menu-knob></button><span title="Tone sound">Tone</span></div>
      </div>
    </div>
  </div>

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true"><svg id="curve-timeline-ruler-corner" preserveAspectRatio="none"></svg></div>
        <div class="timeline-horizontal-ruler" aria-hidden="true"><svg id="curve-timeline-horizontal-ruler" preserveAspectRatio="none"></svg></div>
        <div class="timeline-vertical-ruler" aria-hidden="true"><svg id="curve-timeline-vertical-ruler" preserveAspectRatio="none"></svg></div>
        <div class="timeline-scroll scrollable">
          <svg id="curve-timeline-svg" class="timeline-svg" viewBox="0 0 4096 256" preserveAspectRatio="none" role="img" aria-label="BPM Curve timeline"></svg>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="timeline-guides-button" class="square" title="Toggle guides">
        <svg class="icons" role="img"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="rulers-button" data-help-entry="Timeline rulers" class="square" type="button" title="Toggle rulers" aria-pressed="true">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-help-entry="Timeline bright" class="square" title="Toggle brightness">
        <svg class="icons" role="img"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper module-tabs">
        <button id="panel-curve-button" class="square" title="Curve" data-module-tab="Curve">
          <svg class="icons" role="img"><use href="/icons.svg#wavelength" /></svg>
          <span class="button-text">Curve</span>
        </button>
        <button id="panel-values-button" class="square" title="Values" data-module-tab="Values">
          <svg class="icons" role="img"><use href="/icons.svg#value" /></svg>
          <span class="button-text">Values</span>
        </button>
      </div>
      <textarea class="info-text" aria-label="Editable curve or values" aria-describedby="curve-panel-status"></textarea>
      <p id="curve-panel-status" role="status" aria-live="polite" hidden></p>
    </div>
    <div class="module-footer wrapper colored">
      <button id="panel-open-button" class="square" type="button" title="Open curve or values text" data-help-entry="Open panel">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <button id="panel-download-button" class="square panel-download-button" type="button" title="Save panel text" data-help-entry="Save panel">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
      <button id="panel-apply-button" class="square grey" type="button" title="Apply edited text to the curve" data-help-entry="Apply" disabled aria-disabled="true">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#check" /></svg>
        <span class="button-text">Apply</span>
      </button>
      <button id="panel-revert-button" class="square grey" type="button" title="Discard unapplied text changes" data-help-entry="Revert text" disabled aria-disabled="true">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg>
        <span class="button-text">Revert</span>
      </button>
      <input id="panel-file-input" type="file" accept="text/plain,.txt,application/json,.json" hidden>
      <button id="copy-button" class="square" title="Copy curve data">
        <svg class="icons" role="img"><use href="/icons.svg#copy" /></svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/audio.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio.js') ?>"></script>
  <script src="/js/audio_handoff.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_handoff.js') ?>"></script>
  <script src="/js/svg_utils.js"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
