<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "audio_calculator";
  $releaseName = "Audio Calculator";
  $releasePage = "";
  ?>
  <meta name="keywords" content="audio calculator, audio resolution, bit depth and sample rate">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body class="layout-tight-footer">
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container">
    <div class="module-body grid-container border">
      <div class="grid-visualization">
        <svg id="quality-grid" viewBox="0 0 800 500" aria-label="Audio quality grid"></svg>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="instrument-guides-button" data-help-entry="Instrument guides" class="square" type="button" title="Toggle guides" aria-pressed="true">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#guides" /></svg>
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
    </div>
  </div>

  <!-- CONTROLS -->

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-values wrapper">
        <div class="pair">
          <label for="duration-field" title="Song duration in seconds">Duration:</label>
          <input type="number" id="duration-field" min="0" step="0.1" value="60">
        </div>

        <div class="pair">
          <label for="bit-depth-field" title="Bit depth">Bit depth:</label>
          <select id="bit-depth-field">
            <option value="8">8</option>
            <option value="16">16</option>
            <option value="20">20</option>
            <option value="24" selected>24</option>
            <option value="32">32</option>
            <option value="64">64</option>
          </select>
        </div>

        <div class="pair">
          <label for="amplitude-levels-field" title="Number of amplitude levels">Levels:</label>
          <input type="number" step="1" readonly id="amplitude-levels-field" value="0">
        </div>

        <div class="pair">
          <label for="sample-rate-field" title="Sample rate in kHz">Sam. rate:</label>
          <select id="sample-rate-field">
            <option value="8000">8</option>
            <option value="11025">11.025</option>
            <option value="16000">16</option>
            <option value="22050">22.05</option>
            <option value="32000">32</option>
            <option value="44100">44.1</option>
            <option value="48000">48</option>
            <option value="88200">88.2</option>
            <option value="96000" selected>96</option>
            <option value="176400">176.4</option>
            <option value="192000">192</option>
            <option value="352800">352.8</option>
            <option value="384000">384</option>
            <option value="705600">705.6</option>
            <option value="768000">768</option>
          </select>
        </div>

        <div class="pair">
          <label for="channels-field" title="Number of audio channels">Channels:</label>
          <select id="channels-field">
            <option value="1">1</option>
            <option value="2" selected>2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5</option>
            <option value="6">6</option>
            <option value="7">7</option>
            <option value="8">8</option>
            <option value="9">9</option>
            <option value="10">10</option>
          </select>
        </div>

        <div class="pair">
          <label for="file-size-field" title="File size in MB">Size:</label>
          <input type="number" step="0.001" readonly id="file-size-field" value="0">
        </div>

        <div class="pair">
          <label for="bit-rate-field" title="Bit rate in kb/s">Bit rate:</label>
          <input type="number" step="1" readonly id="bit-rate-field" value="0">
        </div>

        <div class="pair">
          <label for="total-samples-field" title="Total number of samples">Samples:</label>
          <input type="number" step="1" readonly id="total-samples-field" value="0">
        </div>

        <div class="pair">
          <label for="dynamic-range-field" title="Dynamic range in dB">dB range:</label>
          <input type="number" step="0.001" readonly id="dynamic-range-field" value="0">
        </div>

        <div class="pair">
          <label for="frequency-range-field" title="Frequency range in Hz">Hz range:</label>
          <input type="number" step="0.001" readonly id="frequency-range-field" value="0">
        </div>

        <div class="pair">
          <label for="preset-field" title="Common audio presets">Preset:</label>
          <select id="preset-field">
            <option value="custom">Custom</option>
            <option value="8|22050|1">Retro Game</option>
            <option value="16|32000|2">Super Nintendo</option>
            <option value="16|44100|2">CD</option>
            <option value="16|48000|2">Video</option>
            <option value="24|96000|6">DVD</option>
            <option value="24|192000|8">Blu-ray</option>
            <option value="32|192000|2">Studio</option>
            <option value="64|768000|2">High-End</option>
          </select>
        </div>
      </div>

      <div class="controls-values wrapper">
        <div class="pair">
          <label for="signal-window-field" title="Illustration time window in milliseconds. Independent of file Duration">Window (ms):</label>
          <input type="number" id="signal-window-field" min="0.100" max="4.000" step="0.100" value="1.000" required>
        </div>
        <div class="pair">
          <label for="signal-frequency-field" title="Illustration frequency in Hz">Freq. (Hz):</label>
          <input type="number" id="signal-frequency-field" min="0" max="20000" step="100" value="2000" required>
        </div>
        <div class="pair">
          <label for="signal-amplitude-field" title="Illustration peak amplitude in percent of full scale">Amp. (%):</label>
          <input type="number" id="signal-amplitude-field" min="0" max="3.125" step="any" value="2.500" required>
        </div>
        <div class="pair">
          <label for="signal-amplitude-dbfs-field" title="Illustration peak amplitude in dBFS. Leave empty for silence">dBFS:</label>
          <input type="number" id="signal-amplitude-dbfs-field" max="-30.103" step="any" value="-32.041" placeholder="silence">
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="bit-depth-knob" class="knob-control" type="button" title="Bit depth" aria-label="Bit depth"></button><span title="Bit depth">Bit depth</span></div>
        <div class="controls-knob"><button id="sample-rate-knob" class="knob-control" type="button" title="Sample rate in kHz" aria-label="Sam. rate"></button><span title="Sample rate in kHz">Sam. rate</span></div>
        <div class="controls-knob"><button id="channels-knob" class="knob-control" type="button" title="Number of audio channels" aria-label="Channels"></button><span title="Number of audio channels">Channels</span></div>
        <div class="controls-knob"><button id="window-knob" class="knob-control" type="button" title="Illustration time window in milliseconds. Independent of file Duration" aria-label="Window"></button><span title="Illustration time window in milliseconds. Independent of file Duration">Window</span></div>
        <div class="controls-knob"><button id="frequency-knob" class="knob-control" type="button" title="Illustration frequency in Hz" aria-label="Frequency"></button><span title="Illustration frequency in Hz">Frequency</span></div>
        <div class="controls-knob"><button id="amplitude-knob" class="knob-control" type="button" title="Illustration peak amplitude in percent of full scale" aria-label="Amplitude"></button><span title="Illustration peak amplitude in percent of full scale">Amplitude</span></div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="reset-button" class="square" title="Reset to default">
        <svg class="icons" role="img">
          <use href="/icons.svg#reset" />
        </svg>
        <span class="button-text">Reset</span>
      </button>
    </div>
  </div>

  <!-- TIMELINE -->

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true">
          <svg id="sampling-timeline-ruler-corner" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-horizontal-ruler" aria-hidden="true">
          <svg id="sampling-timeline-horizontal-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-vertical-ruler" aria-hidden="true">
          <svg id="sampling-timeline-vertical-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-scroll scrollable">
          <svg id="sampling-timeline" class="timeline-svg" preserveAspectRatio="none" role="img" aria-label="Sampling and quantization illustration"></svg>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="timeline-guides-button" class="square" type="button" title="Toggle guides">
        <svg class="icons" role="img"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="rulers-button" class="square" type="button" title="Toggle rulers">
        <svg class="icons" role="img"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-shared-timeline-bright class="square" type="button" title="Toggle brightness">
        <svg class="icons" role="img"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
      <button id="toggle-signal-button" class="square button-on" type="button" title="Toggle Signal" aria-label="Signal" aria-pressed="true" aria-controls="sampling-signal">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#wavelength" /></svg>
        <span class="button-text">Signal</span>
      </button>
      <button id="toggle-quantized-steps-button" class="square button-on" type="button" title="Toggle Quantized steps" aria-label="Steps" aria-pressed="true" aria-controls="sampling-quantized">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#quantized_steps" /></svg>
        <span class="button-text">Steps</span>
      </button>
      <button id="toggle-sample-points-button" class="square button-on" type="button" title="Toggle Sample points" aria-label="Points" aria-pressed="true" aria-controls="sampling-points">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#circle" /></svg>
        <span class="button-text">Points</span>
      </button>
    </div>
  </div>

  <!-- PANEL -->

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper module-tabs">
        <button id="info-display-selected-button" class="square info-display-button button-on" type="button" title="Selected value" aria-label="Selected value" aria-pressed="true" data-panel-view="selected" data-module-tab="Selected">
          <svg class="icons"><use href="/icons.svg#selected" /></svg>
          <span class="button-text">Selected</span>
        </button>
        <button id="info-display-all-button" class="square info-display-button" type="button" title="All values" aria-label="All values" aria-pressed="false" data-panel-view="all" data-module-tab="All">
          <svg class="icons"><use href="/icons.svg#select_all" /></svg>
          <span class="button-text">All</span>
        </button>
        <button id="info-display-points-button" class="square info-display-button" type="button" title="Sample points" aria-label="Sample points" aria-pressed="false" data-panel-view="points" data-module-tab="Points">
          <svg class="icons"><use href="/icons.svg#circle" /></svg>
          <span class="button-text">Points</span>
        </button>
      </div>
      <textarea id="audio-calculator-panel" placeholder="Audio Calculator data will appear here."></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="copy-button" class="square" title="Copy data">
        <svg class="icons">
          <use href="/icons.svg#copy" />
        </svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
  </div>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/svg_utils.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/svg_utils.js'); ?>"></script>
  <script src="/js/svg_timeline.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/svg_timeline.js'); ?>"></script>
  <script src="/js/audio_calculator.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_calculator.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
