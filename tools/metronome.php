<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "metronome";
  $releaseName = "Metronome";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "playlist", "panel", "meters"];
  ?>
  <meta name="keywords" content="metronome, emulated metronome, online metronome">
  <script>
    (function() {
      const release = (window.location.pathname.split('/').pop() || 'index.php').replace(/\.php$/i, '') || 'index';
      const toolState = localStorage.getItem('module_tool_state') || localStorage.getItem(`${release}.module_tool_state`);
      const isMaximized = toolState === 'maximized';
      const viewportWidth = window.visualViewport ? window.visualViewport.width : window.innerWidth;
      const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const showHeaders = localStorage.getItem('global.headers') !== 'false';
      const headerHeight = showHeaders ? 40 : 0;
      const footerHeight = 40;
      const standardContentHeight = 480 - headerHeight - footerHeight - 40;
      const maximizedContentHeight = viewportHeight - headerHeight - footerHeight - 56;
      const availableWidth = viewportWidth - (isMaximized ? 56 : 40);
      const availableHeight = isMaximized ? maximizedContentHeight : standardContentHeight;
      const maxScale = isMaximized ? 2 : 1;
      const scale = Math.max(0.25, Math.min(maxScale, availableWidth / 330, availableHeight / 402));
      document.documentElement.style.setProperty('--metronome-scale', String(scale));
    })();
  </script>
  <link rel="stylesheet" href="/css/recording_playlist.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/recording_playlist.css') ?>">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container">
    <div class="module-body metronome-spacer border">
      <svg id="instrument-guides" class="metronome-guides" aria-hidden="true"></svg>
      <div class="metronome-wrapper">
        <div class="pendulum">
          <div id="metronome-weight" class="metronome-weight"></div>
        </div>
        <div class="metronome-body"></div>
        <div class="metronome-base"></div>
        <div id="base-bpm-text" class="metronome-base-text" hidden>B P M</div>
        <div id="base-tempi-text" class="metronome-base-text" hidden>T E M P I</div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="instrument-guides-button" data-help-entry="Instrument guides" class="square" type="button" title="Toggle guides" aria-pressed="false">
        <svg class="icons"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="instrument-bright-button" data-help-entry="Instrument bright" class="square" type="button" title="Toggle brightness" aria-pressed="false">
        <svg class="icons"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
      <button id="base-bpm-button" class="square" title="Toggle BPM">
        <svg class="icons">
          <use href="/icons.svg#1_4" />
        </svg>
        <span class="button-text">BPM</span>
      </button>

      <button id="base-signature-button" class="square" title="Toggle signature">
        <svg class="icons">
          <use href="/icons.svg#beat_signature" />
        </svg>
        <span class="button-text">Signature</span>
      </button>

      <button id="base-tempi-button" class="square" title="Toggle Italian tempi">
        <svg class="icons">
          <use href="/icons.svg#italy" />
        </svg>
        <span class="button-text">Tempi</span>
      </button>

      <button id="base-weight-button" class="square" title="Toggle pendulum weight">
        <svg class="icons">
          <use href="/icons.svg#pendulum_weight" />
        </svg>
        <span class="button-text">Weight</span>
      </button>

      <button id="base-emulate-button" class="square" type="button" title="Toggle emulated motion" aria-label="Emulate" aria-pressed="true">
        <svg class="icons">
          <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#pendulum_motion" />
        </svg>
        <span class="button-text">Emulate</span>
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

        <button id="stop-button" class="square" title="Stop and clear session">
          <svg class="icons">
            <use href="/icons.svg#stop" />
          </svg>
          <span class="button-text">Stop</span>
        </button>

        <button id="toggle-sound-button" class="square" title="Toggle tick sound">
          <svg class="icons">
            <use href="/icons.svg#sound" />
          </svg>
          <span class="button-text">Sound</span>
        </button>

        <button id="toggle-accent-button" class="square" title="Toggle accent">
          <svg class="icons">
            <use href="/icons.svg#beat_accent" />
          </svg>
          <span class="button-text">Accent</span>
        </button>

        <button id="toggle-blink-button" class="square" title="Toggle blinking background">
          <svg class="icons">
            <use href="/icons.svg#blink" />
          </svg>
          <span class="button-text">Blink</span>
        </button>

        <button id="bend-button" class="square" type="button" title="Toggle temporary tempo changes" aria-pressed="false">
          <svg class="icons">
            <use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#bend" />
          </svg>
          <span class="button-text">Bend</span>
        </button>

        <button id="half-button" class="square" title="Halve the BPM">
          <svg class="icons">
            <use href="/icons.svg#triangle_down" />
          </svg>
          <span class="button-text">Half</span>
        </button>

        <button id="double-button" class="square" title="Double the BPM">
          <svg class="icons">
            <use href="/icons.svg#triangle_up" />
          </svg>
          <span class="button-text">Double</span>
        </button>

        <button id="haptic-button" class="square" title="Toggle haptic feedback">
          <svg class="icons">
            <use href="/icons.svg#haptic" />
          </svg>
          <span class="button-text">Haptic</span>
        </button>

        <button id="add-to-playlist-button" class="square" type="button" title="Add current rhythm to Playlist" data-help-entry="Add to Playlist">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#plus" /></svg>
          <span class="button-text">Add</span>
        </button>

        <button id="set-default-bpm-button" class="square" title="Set default BPM" aria-label="Set default BPM">
          <svg class="icons">
            <use href="/icons.svg#check" />
          </svg>
          <span class="button-text">Set</span>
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
          <label for="bpm-input" title="Beats Per Minute">BPM:</label>
          <input type="number" id="bpm-input" value="120">
        </div>

        <div class="pair">
          <label for="beat-sound-type" title="Beat sound">Beat: </label>
          <select id="beat-sound-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/beat.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="signature-type" title="Time signature">Signature: </label>
          <select id="signature-type">
            <option value="2/4">2/4</option>
            <option value="3/4">3/4</option>
            <option value="4/4" selected>4/4</option>
            <option value="5/4">5/4</option>
            <option value="6/8">6/8</option>
            <option value="7/8">7/8</option>
            <option value="9/8">9/8</option>
          </select>
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="100" min="0" max="100" step="1" data-help-kind="slider">
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="decrease-button" class="square icon-only colored" title="Decrease BPM" aria-label="Decrease BPM">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="tempo-slider" min="30" max="320" value="120">
            <button id="increase-button" class="square icon-only colored" title="Increase BPM" aria-label="Increase BPM">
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
            <input type="range" id="volume-slider" min="0" max="100" value="100">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="beat-knob" class="knob-control" type="button" title="Beat sound" aria-label="Beat" aria-controls="beat-sound-type" data-control-menu-knob></button><span title="Beat sound">Beat</span></div>
        <div class="controls-knob"><button id="signature-knob" class="knob-control" type="button" title="Time signature" aria-label="Signature" aria-controls="signature-type" data-control-menu-knob></button><span title="Time signature">Signature</span></div>
      </div>

    </div>
  </div>

  <!-- TIMELINE -->

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true">
          <svg id="metronome-timeline-ruler-corner" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-horizontal-ruler" aria-hidden="true">
          <svg id="metronome-timeline-horizontal-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-vertical-ruler" aria-hidden="true">
          <svg id="metronome-timeline-vertical-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-scroll scrollable">
          <svg id="metronome-timeline-svg" class="timeline-svg" viewBox="0 0 4096 256" preserveAspectRatio="none" role="img" aria-label="Metronome timeline"></svg>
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
      <button id="toggle-playhead-button" class="square" title="Toggle playhead">
        <svg class="icons">
          <use href="/icons.svg#playhead" />
        </svg>
        <span class="button-text">Playhead</span>
      </button>
      <button id="follow-button" class="square" title="Follow playhead">
        <svg class="icons">
          <use href="/icons.svg#follow" />
        </svg>
        <span class="button-text">Follow</span>
      </button>
    </div>
  </div>

  <!-- PLAYLIST -->

  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <div class="playlist-table scrollable table-uses-module-frame" tabindex="0" role="region" aria-label="Metronome playlist">
        <table id="metronome-playlist" data-play-after-index class="recording-playlist-data metronome-playlist-data" aria-label="Saved metronome songs" data-view-key="metronome.playlist_table_view" data-view-button="playlist-view-button" data-grid-heading="Title" data-column-menu="metronome.playlist" data-card-no-copy>
          <thead><tr>
            <th scope="col" class="recording-col-index" data-column-base-width="48" data-column-icon="hash" data-column-name="Index" title="Playlist index">#</th>
            <th scope="col" title="Play song" data-compact-column data-column-icon="play"><span class="compact-column-label">Play</span></th>
            <th scope="col" class="recording-col-name" data-column-fill data-column-icon="text" title="Song title">Title</th>
            <th scope="col" data-column-base-width="88" data-column-icon="1_4" title="Beats Per Minute">BPM</th>
            <th scope="col" data-column-base-width="112" data-column-icon="beat_signature" title="Time signature">Signature</th>
            <th scope="col" data-column-base-width="112" data-column-icon="clock" title="Song duration">Duration</th>
            <th scope="col" data-column-base-width="92" data-column-default-hidden data-column-icon="beat" title="Beat sound">Beat</th>
            <th scope="col" data-column-base-width="88" data-column-default-hidden data-column-icon="beat_accent" title="Accent setting">Accent</th>
            <th scope="col" data-column-base-width="88" data-column-default-hidden data-column-icon="sound" title="Muted beat numbers">Muted</th>
            <th scope="col" title="Remove song" data-compact-column data-column-icon="delete"><span class="compact-column-label">Remove</span></th>
          </tr></thead>
          <tbody id="metronome-playlist-items"></tbody>
          <tfoot>
            <tr>
              <td colspan="10">
                <span class="recording-playlist-summary">Songs: <span id="metronome-playlist-count">0</span></span>
                <span class="recording-playlist-summary" title="Total timed duration including enabled automatic gaps">Total duration: <span id="metronome-playlist-duration">0:00</span><span id="metronome-playlist-untimed"></span></span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <?php foreach ([
        ['view','View','view_table','Table view. Switch to Grid view.','aria-pressed="false" data-help-release="index" data-help-entry="Table view"'],
        ['previous','Previous','skip_left','Load previous song','disabled'],
        ['next','Next','skip_right','Load next song','disabled'],
        ['gap','Gap','1_4_rest','Toggle three-second gap between songs','aria-pressed="true" data-help-entry="Gap"'],
        ['up','Move up','arrow_up','Move selected song up','disabled'],
        ['down','Move down','arrow_down','Move selected song down','disabled'],
        ['update','Update','check','Update selected song from current rhythm','disabled'],
        ['clear','Clear','delete','Clear Playlist','disabled data-help-entry="Clear Playlist"'],
        ['open','Open','open','Open saved Playlist','data-help-entry="Open Playlist"'],
        ['save','Save','download','Save Playlist','disabled data-help-entry="Save Playlist"']
      ] as [$id,$label,$icon,$title,$attributes]): ?>
        <button id="playlist-<?= $id ?>-button" class="square<?= $id === 'gap' ? ' button-on' : '' ?>" type="button" title="<?= $title ?>" <?= $attributes ?>>
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#<?= $icon ?>" /></svg>
          <span class="button-text"><?= $label ?></span>
        </button>
      <?php endforeach; ?>
      <input id="playlist-file-input" type="file" accept="application/json,.json" hidden>
    </div>
  </div>

  <!-- PANEL -->

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper module-tabs">
        <button id="panel-beats-button" class="square" title="Beats history" data-module-tab="Beats">
          <svg class="icons">
            <use href="/icons.svg#timeline" />
          </svg>
          <span class="button-text">Beats</span>
        </button>

        <button id="panel-tempi-button" class="square" title="Italian tempi" data-module-tab="Italian Tempi">
          <svg class="icons">
            <use href="/icons.svg#italy" />
          </svg>
          <span class="button-text">Tempi</span>
        </button>
        <button id="panel-playlist-button" class="square" title="Playlist summary" data-module-tab="Playlist">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#view_list" /></svg>
          <span class="button-text">Playlist</span>
        </button>
      </div>
      <textarea id="metronome-text" placeholder="Metronome data will appear here. Each line format: {timestamp} BPM: {bpm} | Beat: {beat} | Note duration: {interval}"></textarea>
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
  <script src="/js/audio.js"></script>
  <script src="/js/svg_utils.js"></script>
  <script src="/js/tempi.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tempi.js'); ?>"></script>
  <script src="/js/tempo_bend.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tempo_bend.js'); ?>"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>
  <script src="/js/recording_playlist_store.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/recording_playlist_store.js') ?>"></script>
  <script src="/js/metronome_playlist.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/metronome_playlist.js') ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/footer.php"); ?>
</body>

</html>
