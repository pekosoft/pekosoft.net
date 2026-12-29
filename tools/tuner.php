<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "tuner";
  $releaseName = "Tuner";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "panel", "meters"];
  ?>
  <meta name="keywords" content="tuner, guitar tuner, bass tuner, ukulele tuner, violin tuner, viola tuner, cello tuner, mandolin tuner, banjo tuner, chromatic tuner, reference tone, pitch detection">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container">
    <div class="module-body border">
      <div id="target-grid" class="controls-buttons wrapper">
        <button id="target-play-button" type="button" class="square" title="Toggle automatic note changes every 10 seconds" aria-pressed="false">
          <svg class="icons"><use href="/icons.svg#play" /></svg>
          <span class="button-text">Play</span>
        </button>
        <button id="target-next-button" type="button" class="square" title="Select next target note">
          <svg class="icons"><use href="/icons.svg#skip_right" /></svg>
          <span class="button-text">Next</span>
        </button>
      </div>

      <div class="standard tuner-stage-wrapper">
        <div class="tuner-stage">
          <div class="tuner-readout-block">
            <div id="detected-note" class="tuner-detected-note">--</div>
            <div id="detected-hz" class="tuner-detected-hz">0.00 HZ</div>
            <div id="cents-readout" class="tuner-cents">0 cents</div>
            <div id="status-readout" class="tuner-status">Mic off</div>
          </div>

          <div class="tuner-meter" aria-label="Pitch deviation meter">
            <div class="tuner-meter-label tuner-meter-label-left">-50</div>
            <div class="tuner-meter-label tuner-meter-label-center">0</div>
            <div class="tuner-meter-label tuner-meter-label-right">+50</div>
            <div class="tuner-meter-track">
              <div class="tuner-meter-center-line"></div>
              <div id="tuner-needle" class="tuner-needle"></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="module-footer wrapper colored">
      <button id="listen-button" class="square" title="Toggle microphone listening">
        <svg class="icons">
          <use href="/icons.svg#mic" />
        </svg>
        <span class="button-text">Listen</span>
      </button>

      <button id="hold-button" class="square" title="Freeze detected readout">
        <svg class="icons">
          <use href="/icons.svg#snowflake" />
        </svg>
        <span class="button-text">Hold</span>
      </button>
    </div>
  </div>

  <!-- CONTROLS -->

  <div id="controls-container" class="container">
    <div class="module-body controls border">

      <div class="controls-buttons wrapper">
        <button id="follow-button" class="square button-on" title="Follow nearest target note automatically">
          <svg class="icons">
            <use href="/icons.svg#asterisk" />
          </svg>
          <span class="button-text">Follow</span>
        </button>

        <button id="sound-button" class="square button-on" title="Toggle sound">
          <svg class="icons">
            <use href="/icons.svg#sound" />
          </svg>
          <span class="button-text">Sound</span>
        </button>

        <button id="clear-panel-button" class="square" title="Clear panel output">
          <svg class="icons">
            <use href="/icons.svg#delete" />
          </svg>
          <span class="button-text">Clear</span>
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
          <label for="profile-select" title="Current tuning profile">Profile:</label>
          <select id="profile-select">
            <option value="guitar">Guitar</option>
            <option value="bass">Bass</option>
            <option value="ukulele">Ukulele</option>
            <option value="violin">Violin</option>
            <option value="viola">Viola</option>
            <option value="cello">Cello</option>
            <option value="mandolin">Mandolin</option>
            <option value="banjo">Banjo</option>
            <option value="chromatic">Chromatic</option>
          </select>
        </div>

        <div class="pair">
          <label for="detected-note-field" title="Detected note">Detected:</label>
          <input type="text" id="detected-note-field" readonly>
        </div>

        <div class="pair">
          <label for="detected-hz-field" title="Detected frequency">HZ:</label>
          <input type="text" id="detected-hz-field" readonly>
        </div>

        <div class="pair">
          <label for="target-note-field" title="Current target note">Target:</label>
          <input type="text" id="target-note-field" readonly>
        </div>

        <div class="pair">
          <label for="target-hz-field" title="Current target frequency">Target HZ:</label>
          <input type="text" id="target-hz-field" readonly>
        </div>

        <div class="pair">
          <label for="cents-field" title="Difference from target in cents">Cents:</label>
          <input type="text" id="cents-field" readonly>
        </div>

        <div class="pair">
          <label for="chromatic-octave-input" title="Chromatic octave">Octave:</label>
          <input type="number" id="chromatic-octave-input" min="0" max="8" step="1" value="4">
        </div>

        <div class="pair">
          <label for="tone-type" title="Reference tone type">Tone:</label>
          <select id="tone-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/tone.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="30" min="0" max="100" step="1" data-help-kind="slider">
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" title="Decrease volume" aria-label="Decrease volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" value="30">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="profile-knob" class="knob-control" type="button" title="Current tuning profile" aria-label="Profile" aria-controls="profile-select" data-control-menu-knob></button><span title="Current tuning profile">Profile</span></div>
        <div class="controls-knob"><button id="tone-knob" class="knob-control" type="button" title="Reference tone type" aria-label="Tone" aria-controls="tone-type" data-control-menu-knob></button><span title="Reference tone type">Tone</span></div>
      </div>

    </div>
  </div>

  <!-- TIMELINE -->

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true"><svg id="tuner-timeline-ruler-corner" preserveAspectRatio="none"></svg></div>
        <div class="timeline-horizontal-ruler" aria-hidden="true"><svg id="tuner-timeline-horizontal-ruler" preserveAspectRatio="none"></svg></div>
        <div class="timeline-vertical-ruler" aria-hidden="true"><svg id="tuner-timeline-vertical-ruler" preserveAspectRatio="none"></svg></div>
        <div class="timeline-scroll scrollable" id="tuner-timeline-scroll">
          <svg id="tuner-timeline-svg" class="timeline-svg" viewBox="0 0 4096 256" preserveAspectRatio="none" role="img" aria-label="Tuner timeline"></svg>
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
      <button id="rulers-button" class="square" type="button" title="Toggle rulers" aria-pressed="true" data-help-entry="Timeline rulers">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-shared-timeline-bright data-help-entry="Timeline bright" class="square" title="Toggle brightness">
        <svg class="icons">
          <use href="/icons.svg#sun" />
        </svg>
        <span class="button-text">Bright</span>
      </button>
    </div>
  </div>

  <!-- PANEL -->

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="tuner-text" placeholder="Tuner data will appear here. Each line format: {timestamp} Note: {detected} | HZ: {frequency} | Target: {target} | Cents: {cents}"></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="panel-clear-button" class="square" title="Clear panel data">
        <svg class="icons">
          <use href="/icons.svg#delete" />
        </svg>
        <span class="button-text">Clear</span>
      </button>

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
  <script src="/js/audio.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio.js'); ?>"></script>
  <script src="/js/svg_utils.js"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
