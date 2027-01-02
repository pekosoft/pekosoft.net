<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "turntable";
  $releaseName = "Turntable";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "panel", "meters"];
  ?>
  <meta name="keywords" content="turntable, record player, emulated turntable, turntable simulator, record player simulator, emulated turntable">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container">
    <div class="module-body standard record-player circular-instrument border no-swipe">
      <div class="turntable-display">
        <svg id="instrument-guides" class="diameter-guides" aria-hidden="true" focusable="false" hidden></svg>
        <div class="turntable-stage">
          <svg id="turntable-body" class="turntable-body" viewBox="0 66.56 588 378.88" aria-hidden="true" focusable="false" hidden>
            <rect class="turntable-body-background" x="81.92" y="66.56" width="506.08" height="378.88"/>
            <path fill-rule="evenodd" d="M81.92 66.56H588V445.44H81.92Z
              M294 97a159 159 0 1 0 0 318a159 159 0 1 0 0-318Z
              M516.32 183.804v184.836h10.24v40.96h-30.72v-40.96h10.24V183.804c-23.007-2.577-40.96-21.868-40.96-45.564 0-25.449 20.631-46.08 46.08-46.08s46.08 20.631 46.08 46.08c0 23.696-17.953 42.986-40.96 45.564Z"/>
          </svg>
          <div class="turntable-wrapper" data-record-size="12">
            <div class="turntable">
              <div class="rotation-line"></div>
              <canvas id="turntable-label-art" width="1" height="1" aria-hidden="true" hidden></canvas>
              <svg id="turntable-dust" class="turntable-dust" viewBox="0 0 1 1" aria-hidden="true" hidden></svg>
              <div class="diameter-overlay record-diameters">
                <div class="center-hole">
                  <svg id="jukebox-adapter" viewBox="0 0 512 512" aria-hidden="true" focusable="false" hidden>
                    <use href="/icons.svg#jukebox" />
                  </svg>
                </div>
                <div class="label-overlay label-small hidden"></div>
                <div class="label-overlay label-large hidden"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div id="turntable-tool-menu-controls" class="module-panel-menu" hidden>
        <fieldset class="module-panel-menu-row">
          <legend class="module-panel-menu-label" title="Artwork">Artwork:</legend>
          <div class="module-panel-menu-buttons">
            <input id="turntable-label-file" type="file" accept="image/png,image/jpeg,image/webp,image/bmp,.bmp" hidden>
            <button id="turntable-label-import" type="button" class="square" title="Import record artwork">
              <svg class="icons" aria-hidden="true"><use href="/icons.svg#open" /></svg>
              <span class="button-text">Import</span>
            </button>
            <button id="turntable-label-clear" type="button" class="square" title="Remove record artwork" disabled>
              <svg class="icons" aria-hidden="true"><use href="/icons.svg#delete" /></svg>
              <span class="button-text">Remove</span>
            </button>
          </div>
        </fieldset>

      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="instrument-turntable-button" class="square" type="button" title="Toggle turntable body" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#turntable" /></svg>
        <span class="button-text">Turntable</span>
      </button>
      <button id="jukebox-button" class="square" type="button" title="Toggle jukebox hole adapter" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#jukebox" /></svg>
        <span class="button-text">Jukebox</span>
      </button>
      <button id="instrument-guides-button" data-help-entry="Instrument guides" class="square" type="button" title="Toggle guides" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="instrument-rulers-button" data-help-entry="Instrument rulers" class="square" type="button" title="Toggle rulers" aria-pressed="false">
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

      <div class="controls-buttons wrapper">

        <button id="toggle-play-button" class="square" title="Toggle play">
          <svg class="icons">
            <use href="/icons.svg#play" />
          </svg>
          <span class="button-text">Play</span>
        </button>

        <button id="stop-button" class="square" title="Stop and reset rotation">
          <svg class="icons">
            <use href="/icons.svg#stop" />
          </svg>
          <span class="button-text">Stop</span>
        </button>

        <button id="toggle-sound-button" class="square" title="Toggle reference tone">
          <svg class="icons">
            <use href="/icons.svg#sound" />
          </svg>
          <span class="button-text">Sound</span>
        </button>

        <button id="turntable-record" class="square" type="button" title="Record" aria-label="Record" aria-pressed="false" data-help-entry="Record" data-pcm-worklet-url="/js/pcm_recorder.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/pcm_recorder.js'); ?>">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#record" /></svg>
          <span class="button-text">Record</span>
        </button>

        <!-- RPM Buttons -->
        <button id="8-button" class="square" data-rpm="8" title="Set RPM to 8" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg#number_8" />
          </svg>
          <span class="button-text">8</span>
        </button>

        <button id="16-button" class="square" data-rpm="16.667" title="Set RPM to 16 ⅔" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#number_16" />
          </svg>
          <span class="button-text">16 ⅔</span>
        </button>

        <button id="22-button" class="square" data-rpm="22.5" title="Set RPM to 22.5" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#number_22" />
          </svg>
          <span class="button-text">22.5</span>
        </button>

        <button id="33-button" class="square" data-rpm="33.333" title="Set RPM to 33 ⅓" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#number_33" />
          </svg>
          <span class="button-text">33 ⅓</span>
        </button>

        <button id="45-button" class="square" data-rpm="45" title="Set RPM to 45" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#number_45" />
          </svg>
          <span class="button-text">45</span>
        </button>

        <button id="78-button" class="square" data-rpm="78" title="Set RPM to 78" data-help-entry="RPM" data-help-kind="button">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#number_78" />
          </svg>
          <span class="button-text">78</span>
        </button>

        <!-- Toggle Features -->
        <button id="bend-button" class="square" type="button" title="Toggle temporary tempo changes" aria-pressed="false">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#bend" />
          </svg>
          <span class="button-text">Bend</span>
        </button>

        <button id="reverse-button" class="square" title="Toggle rotation direction">
          <svg class="icons">
            <use href="/icons.svg#reverse" />
          </svg>
          <span class="button-text">Reverse</span>
        </button>

        <button id="torque-button" class="square button-on" title="Toggle torque emulation">
          <svg class="icons">
            <use href="/icons.svg#torque" />
          </svg>
          <span class="button-text">Torque</span>
        </button>

        <button id="haptic-button" class="square" title="Toggle haptic feedback">
          <svg class="icons">
            <use href="/icons.svg#haptic" />
          </svg>
          <span class="button-text">Haptic</span>
        </button>

        <button id="reset-button" class="square" title="Reset to default">
          <svg class="icons">
            <use href="/icons.svg#reset" />
          </svg>
          <span class="button-text">Reset</span>
        </button>

      </div>

      <div class="controls-values wrapper">

        <div class="pair">
          <label for="rpm-input" title="Rounds Per Minute">RPM:</label>
          <input type="number" id="rpm-input" value="33.333" step="0.001">
        </div>

        <div class="pair">
          <label for="actual-speed" title="Current platter speed">Speed:</label>
          <input type="number" id="actual-speed" readonly>
        </div>

        <div class="pair">
          <label for="spr-field" title="Seconds Per Round">SPR:</label>
          <input type="number" id="spr-field" step="0.001">
        </div>

        <div class="pair">
          <label for="dps-field" title="Degrees Per Second">DPS:</label>
          <input type="number" id="dps-field" step="0.001">
        </div>

        <div class="pair">
          <label for="tone-type" title="Tone type">Tone: </label>
          <select id="tone-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/tone.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="hz-field" title="Reference tone frequency">HZ:</label>
          <input type="number" id="hz-field" readonly>
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="20" min="0" max="100" step="1" data-help-kind="slider">
        </div>

        <div class="pair">
          <label for="turntable-record-value" title="Record size">Record:</label>
          <select id="turntable-record-value">
            <option value="0">Off</option>
            <option value="7">7″</option>
            <option value="10">10″</option>
            <option value="12" selected>12″</option>
          </select>
        </div>

        <div class="pair">
          <label for="turntable-label-value" title="Center label size">Label:</label>
          <select id="turntable-label-value">
            <option value="off" selected>Off</option>
            <option value="small">Small</option>
            <option value="large">Large</option>
          </select>
        </div>

        <div class="pair">
          <label for="turntable-hole-value" title="Spindle hole size">Hole:</label>
          <select id="turntable-hole-value">
            <option value="off">Off</option>
            <option value="standard" selected>Standard</option>
            <option value="large">Large</option>
          </select>
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="decrease-button" class="square icon-only colored" title="Decrease RPM" aria-label="Decrease RPM">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="tempo-slider" min="1" max="100" value="33.333">
            <button id="increase-button" class="square icon-only colored" title="Increase RPM" aria-label="Increase RPM">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>

        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" title="Decrease volume" aria-label="Decrease volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" value="20">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="tone-knob" class="knob-control" type="button" title="Tone type" aria-label="Tone" aria-controls="tone-type" data-control-menu-knob></button><span title="Tone type">Tone</span></div>
        <div class="controls-knob"><button id="turntable-crackle-knob" class="knob-control" type="button" role="slider" aria-label="Crackle" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="Off" title="Crackle: Off"></button><span title="Vinyl crackle and dust">Crackle</span></div>
        <div class="controls-knob"><button id="turntable-record-knob" class="knob-control" type="button" title="Record size" aria-label="Record" aria-controls="turntable-record-value" data-control-menu-knob></button><span title="Record size">Record</span></div>
        <div class="controls-knob"><button id="turntable-label-knob" class="knob-control" type="button" title="Center label size" aria-label="Label" aria-controls="turntable-label-value" data-control-menu-knob></button><span title="Center label size">Label</span></div>
        <div class="controls-knob"><button id="turntable-hole-knob" class="knob-control" type="button" title="Spindle hole size" aria-label="Hole" aria-controls="turntable-hole-value" data-control-menu-knob></button><span title="Spindle hole size">Hole</span></div>
      </div>

    </div>
  </div>

  <!-- TIMELINE -->

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true">
          <svg id="turntable-timeline-ruler-corner" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-horizontal-ruler" aria-hidden="true">
          <svg id="turntable-timeline-horizontal-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-vertical-ruler" aria-hidden="true">
          <svg id="turntable-timeline-vertical-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-scroll scrollable">
          <svg id="turntable-timeline-svg" class="timeline-svg" viewBox="0 0 4096 256" preserveAspectRatio="none" role="img" aria-label="Turntable RPM and Speed timeline"></svg>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guides-button" class="square" title="Toggle guides">
        <svg class="icons">
          <use href="/icons.svg#guides" />
        </svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="rulers-button" class="square" title="Toggle rulers">
        <svg class="icons">
          <use href="/icons.svg#ruler" />
        </svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-shared-timeline-bright class="square" title="Toggle brightness">
        <svg class="icons">
          <use href="/icons.svg#sun" />
        </svg>
        <span class="button-text">Bright</span>
      </button>
      <button id="toggle-timeline-rpm-button" class="square button-on" title="Toggle RPM">
        <svg class="icons">
          <use href="/icons.svg#rpm" />
        </svg>
        <span class="button-text">RPM</span>
      </button>
      <button id="toggle-timeline-speed-button" class="square button-on" title="Toggle Speed">
        <svg class="icons">
          <use href="/icons.svg#meter" />
        </svg>
        <span class="button-text">Speed</span>
      </button>
      <button id="toggle-playhead-button" class="square button-on" title="Toggle playhead">
        <svg class="icons">
          <use href="/icons.svg#playhead" />
        </svg>
        <span class="button-text">Playhead</span>
      </button>
      <button id="follow-button" class="square button-on" title="Follow Playhead">
        <svg class="icons">
          <use href="/icons.svg#follow" />
        </svg>
        <span class="button-text">Follow</span>
      </button>
    </div>
  </div>

  <!-- PANEL -->

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="turntable-text" placeholder="Turntable data will appear here. Each line format: {timestamp} RPM: {rpm} | Speed: {rpm} RPM | SPR: {seconds} | DPS: {degrees}"></textarea>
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

  <!-- METERS -->

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/svg_utils.js"></script>
  <script src="/js/tempo_bend.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tempo_bend.js'); ?>"></script>
  <script src="/js/mono_wav_recorder.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/mono_wav_recorder.js'); ?>"></script>
  <script src="/js/turntable_crackle.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/turntable_crackle.js'); ?>"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/footer.php"); ?>
</body>

</html>
