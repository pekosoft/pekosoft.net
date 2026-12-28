<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "drum_machine";
  $releaseName = "Drum Machine";
  $releasePage = "";
  $hasPlaylist = true;
  $availableModules = ["tool", "controls", "timeline", "playlist", "history", "panel", "meters"];
  ?>
  <meta name="keywords" content="drum machine, step sequencer, beat maker, rhythm machine, online drum machine">
  <link rel="stylesheet" href="/css/recording_playlist.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/recording_playlist.css'); ?>">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <div id="tool-container" class="container">
    <div class="module-body drum-machine-view border no-swipe">
      <div id="sequencer-grid" class="sequencer-grid pad-mode" role="group" aria-label="Four drum pads"></div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="mode-button" class="square button-on" title="Pad mode. Switch to Grid." aria-label="Pad mode. Switch to Grid." data-help-entry="Mode" aria-controls="sequencer-grid">
        <svg class="icons" role="img"><use href="/icons.svg#drum_machine" /></svg>
        <span class="button-text">Mode</span>
      </button>
      <button id="kit-arrange-button" class="square" type="button" title="Arrange kit pieces" aria-label="Arrange kit" aria-pressed="false" data-help-entry="Arrange kit" hidden>
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#arrows" /></svg>
        <span class="button-text">Arrange</span>
      </button>
      <button id="kit-reset-button" class="square" type="button" title="Restore the default kit layout" aria-label="Reset kit layout" data-help-entry="Reset kit layout" hidden>
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg>
        <span class="button-text">Reset kit</span>
      </button>
      <button id="auto-fire-button" class="square" type="button" title="Toggle automatic pad repetition" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#controls" /></svg>
        <span class="button-text">Auto fire</span>
      </button>
      <button id="blink-button" class="square" title="Toggle blink" aria-pressed="false">
        <svg class="icons" role="img"><use href="/icons.svg#blink" /></svg>
        <span class="button-text">Blink</span>
      </button>
      <button id="snap-button" class="square" title="Toggle snap" aria-pressed="true">
        <svg class="icons" role="img"><use href="/icons.svg#snap" /></svg>
        <span class="button-text">Snap</span>
      </button>
      <button id="select-all-hits-button" class="square" type="button" title="Select all visible hits" aria-pressed="false" data-help-entry="Select all">
        <svg class="icons" role="img"><use href="/icons.svg#select_all" /></svg>
        <span class="button-text">All</span>
      </button>
      <button id="move-left-button" class="square" type="button" title="Move selected hits left" data-help-entry="Move left" disabled>
        <svg class="icons" role="img"><use href="/icons.svg#arrow_left" /></svg>
        <span class="button-text">Left</span>
      </button>
      <button id="move-right-button" class="square" type="button" title="Move selected hits right" data-help-entry="Move right" disabled>
        <svg class="icons" role="img"><use href="/icons.svg#arrow_right" /></svg>
        <span class="button-text">Right</span>
      </button>
      <button id="random-button" class="square" title="Randomize pattern" aria-label="Randomize pattern">
        <svg class="icons" role="img"><use href="/icons.svg#random" /></svg>
        <span class="button-text">Random</span>
      </button>
      <button id="clear-button" class="square" title="Clear pattern" aria-label="Clear pattern">
        <svg class="icons" role="img"><use href="/icons.svg#delete" /></svg>
        <span class="button-text">Clear</span>
      </button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div id="voice-menu-controls" class="module-panel-menu" hidden>
      <div id="voice-menu-values" class="controls-values wrapper"></div>
    </div>
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="play-button" class="square" title="Toggle playback">
          <svg class="icons"><use href="/icons.svg#play" /></svg>
          <span class="button-text">Play</span>
        </button>
        <button id="record-button" class="square" title="Toggle recording">
          <svg class="icons"><use href="/icons.svg#record" /></svg>
          <span class="button-text">Record</span>
        </button>
        <button id="loop-button" class="square" title="Toggle loop" aria-pressed="false">
          <svg class="icons"><use href="/icons.svg#loop" /></svg>
          <span class="button-text">Loop</span>
        </button>
        <button id="stop-button" class="square" title="Stop playback">
          <svg class="icons"><use href="/icons.svg#stop" /></svg>
          <span class="button-text">Stop</span>
        </button>
        <button id="add-to-playlist-button" class="square" title="Add current pattern to Playlist" aria-label="Add to Playlist">
          <svg class="icons"><use href="/icons.svg#plus" /></svg>
          <span class="button-text">Add to Playlist</span>
        </button>
        <button id="save-wav-button" class="square" title="Save WAV" aria-label="Save WAV">
          <svg class="icons"><use href="/icons.svg#download" /></svg>
          <span class="button-text">Save</span>
        </button>
        <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/open_in_audio_player.php'; ?>
        <button id="tap-button" class="square" title="Tap tempo">
          <svg class="icons"><use href="/icons.svg#tap_pad" /></svg>
          <span class="button-text">Tap</span>
        </button>
        <button id="half-button" class="square" title="Halve the BPM">
          <svg class="icons"><use href="/icons.svg#triangle_down" /></svg>
          <span class="button-text">Half</span>
        </button>
        <button id="double-button" class="square" title="Double the BPM">
          <svg class="icons"><use href="/icons.svg#triangle_up" /></svg>
          <span class="button-text">Double</span>
        </button>
        <button id="metronome-button" class="square" title="Toggle metronome" aria-pressed="false">
          <svg class="icons"><use href="/icons.svg#metronome" /></svg>
          <span class="button-text">Metronome</span>
        </button>
        <button id="toggle-sound-button" class="square" title="Toggle sound">
          <svg class="icons"><use href="/icons.svg#sound" /></svg>
          <span class="button-text">Sound</span>
        </button>
        <button id="haptic-button" class="square" title="Toggle haptic feedback">
          <svg class="icons"><use href="/icons.svg#haptic" /></svg>
          <span class="button-text">Haptic</span>
        </button>
        <button id="reset-button" class="square" title="Reset to default">
          <svg class="icons"><use href="/icons.svg#reset" /></svg>
          <span class="button-text">Reset</span>
        </button>
      </div>

      <div class="controls-values wrapper">
        <div class="pair">
          <label for="count-in-select" title="Beats before recording">Count-in:</label>
          <select id="count-in-select">
            <option value="0">Off</option>
            <option value="1" selected>One bar</option>
            <option value="2">Two bars</option>
            <option value="4">Four bars</option>
          </select>
        </div>
        <div class="pair">
          <label for="bpm-input" title="Beats per minute">BPM:</label>
          <input type="number" id="bpm-input" min="30" max="320" step="1" value="120">
        </div>
        <div class="pair">
          <label for="swing-input" title="Swing amount">Swing:</label>
          <input type="number" id="swing-input" min="0" max="50" step="1" value="0">
        </div>
        <div class="pair">
          <label for="pattern-select" title="Pattern preset">Pattern:</label>
          <select id="pattern-select">
            <option value="basic">Basic</option>
            <option value="four_floor">Four On Floor</option>
            <option value="breakbeat">Breakbeat</option>
            <option value="electro">Electro</option>
            <option value="hip_hop">Hip hop</option>
            <option value="lofi">Lofi</option>
            <option value="punk">Punk</option>
            <option value="house">House</option>
            <option value="pop">Pop</option>
            <option value="rock">Rock</option>
            <option value="dream_pop">Dream pop</option>
            <option value="empty">Empty</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div class="pair">
          <label for="kit-select" title="Drum kit">Kit:</label>
          <select id="kit-select">
            <option value="classic">Classic</option>
            <option value="deep">Deep</option>
            <option value="tight">Tight</option>
            <option value="bright">Bright</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <div class="pair">
          <label for="length-select" title="Pattern and recording length in steps">Length:</label>
          <select id="length-select">
            <option value="custom" hidden disabled>Recorded length</option>
            <option value="4">4</option>
            <option value="8">8</option>
            <option value="12">12</option>
            <option value="16" selected>16</option>
          </select>
        </div>
        <div class="pair">
          <label for="voice-select" title="Selected voice">Voice:</label>
          <select id="voice-select">
            <option value="kick">Kick</option>
            <option value="snare">Snare</option>
            <option value="hat">Hi-hat</option>
            <option value="perc">Perc</option>
          </select>
        </div>
        <div class="pair">
          <label for="pitch-input" title="Voice pitch">Pitch:</label>
          <input type="number" id="pitch-input" step="1">
        </div>
        <div class="pair">
          <label for="decay-input" title="Voice decay in milliseconds">Decay:</label>
          <input type="number" id="decay-input" step="1">
        </div>
        <div class="pair">
          <label for="tone-input" title="Voice tone">Tone:</label>
          <input type="number" id="tone-input" min="0" max="100" step="1">
        </div>
        <div class="pair">
          <label for="level-input" title="Voice level">Level:</label>
          <input type="number" id="level-input" min="0" max="100" step="1">
        </div>
        <div class="pair">
          <label for="pan-input" title="Voice pan">Pan:</label>
          <input type="number" id="pan-input" min="-100" max="100" step="1">
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="80" min="0" max="100" step="1" data-help-kind="slider">
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="tempo-decrease-button" class="square icon-only colored" title="Decrease BPM" aria-label="Decrease BPM">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="tempo-slider" min="30" max="320" step="1" value="120" aria-label="Tempo">
            <button id="tempo-increase-button" class="square icon-only colored" title="Increase BPM" aria-label="Increase BPM">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
        <div class="controls-slider-block">
          <div class="range-input-wrapper" data-label="S W I N G">
            <button id="swing-decrease-button" class="square icon-only colored" title="Decrease swing" aria-label="Decrease swing">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="swing-slider" class="labeled-range" min="0" max="50" step="1" value="0" aria-label="Swing">
            <button id="swing-increase-button" class="square icon-only colored" title="Increase swing" aria-label="Increase swing">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" title="Decrease volume" aria-label="Decrease volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" step="1" value="80" aria-label="Volume">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
      </div>
      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="count-in-knob" class="knob-control" type="button" title="Beats before recording" aria-label="Count-in" aria-controls="count-in-select" data-control-menu-knob></button><span title="Beats before recording">Count-in</span></div>
        <div class="controls-knob"><button id="length-knob" class="knob-control" type="button" title="Pattern and recording length in steps" aria-label="Length" aria-controls="length-select" data-control-menu-knob></button><span title="Pattern and recording length in steps">Length</span></div>
      </div>
      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="pitch-knob" class="knob-control" type="button" title="Voice pitch" aria-label="Pitch"></button><span title="Voice pitch">Pitch</span></div>
        <div class="controls-knob"><button id="decay-knob" class="knob-control" type="button" title="Voice decay in milliseconds" aria-label="Decay"></button><span title="Voice decay in milliseconds">Decay</span></div>
        <div class="controls-knob"><button id="tone-knob" class="knob-control" type="button" title="Voice tone" aria-label="Tone"></button><span title="Voice tone">Tone</span></div>
        <div class="controls-knob"><button id="level-knob" class="knob-control" type="button" title="Voice level" aria-label="Level"></button><span title="Voice level">Level</span></div>
        <div class="controls-knob"><button id="pan-knob" class="knob-control" type="button" title="Voice pan" aria-label="Pan"></button><span title="Voice pan">Pan</span></div>
      </div>
      <output id="recording-status" class="recording-status-announcement" role="status" aria-live="polite"></output>
    </div>
    <div class="module-footer wrapper colored"></div>
  </div>

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true">
          <svg id="drum-timeline-ruler-corner" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-horizontal-ruler" aria-hidden="true">
          <svg id="drum-timeline-horizontal-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-vertical-ruler" aria-hidden="true">
          <svg id="drum-timeline-vertical-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div id="drum-roll-plot" class="timeline-scroll">
          <canvas id="drum-roll" role="img" aria-label="Drum Machine playback timeline"></canvas>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="timeline-guides-button" title="Toggle guides">
        <svg class="icons" role="img"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="rulers-button" class="square" type="button" title="Toggle rulers">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-help-entry="Timeline bright" title="Toggle brightness">
        <svg class="icons" role="img"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
    </div>
  </div>

  <?php
  $playlistEventLabel = "hits";
  require $_SERVER['DOCUMENT_ROOT'] . "/elements/recording_playlist.php";
  ?>

  <div id="history-container" class="container">
    <div class="module-body module-history-body border">
      <div id="pattern-history-table" class="playlist-table scrollable table-uses-module-frame" role="region" aria-label="Drum Machine edit history">
        <table class="recording-playlist-data history-playlist-data" data-column-menu="drum_machine.history" data-grid-heading="Change">
          <thead>
            <tr>
              <th class="recording-col-index" title="Change number" data-column-icon="hash" data-column-base-width="48" data-column-width-key="Number (index)" data-column-name="Number">#</th>
              <th class="history-col-icon" title="Change type" data-column-icon="view_list" data-column-width-key="Type (icon)" data-compact-column><span class="compact-column-label">Type</span></th>
              <th class="history-col-label" title="Applied change" data-column-icon="text" data-column-fill>Change</th>
              <th class="history-col-time" title="Change time" data-column-icon="clock">Time</th>
            </tr>
          </thead>
          <tbody id="pattern-history-table-body" role="listbox" aria-label="Drum Machine edit history"></tbody>
        </table>
      </div>
      <textarea id="pattern-history-code" class="module-history-code" aria-label="Drum Machine history code" readonly hidden></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="history-sort-button" class="square" title="Sort oldest first" aria-label="Sort history" aria-pressed="true" data-help-release="index" data-help-entry="History sort">
        <svg class="icons" role="img"><use href="/icons.svg#arrow_up_down" /></svg>
        <span class="button-text">Sort</span>
      </button>
      <button id="history-view-button" class="square" title="Switch to Grid view" aria-label="Change History view" aria-pressed="false" data-help-release="index" data-help-entry="History view">
        <svg class="icons" role="img"><use href="/icons.svg#view_table" /></svg>
        <span class="button-text">View</span>
      </button>
      <button id="history-undo-button" class="square" title="Undo change" aria-label="Undo">
        <svg class="icons" role="img"><use href="/icons.svg#undo" /></svg>
        <span class="button-text">Undo</span>
      </button>
      <button id="history-redo-button" class="square" title="Redo change" aria-label="Redo">
        <svg class="icons" role="img"><use href="/icons.svg#redo" /></svg>
        <span class="button-text">Redo</span>
      </button>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="pattern-text" spellcheck="false" aria-label="Drum Machine pattern data" placeholder="Drum Machine pattern data will appear here."></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="open-button" class="square" title="Open pattern">
        <svg class="icons"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <button id="save-button" class="square" title="Save pattern">
        <svg class="icons"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
      <button id="apply-button" class="square" title="Apply pattern data">
        <svg class="icons"><use href="/icons.svg#check" /></svg>
        <span class="button-text">Apply</span>
      </button>
      <button id="copy-button" class="square" title="Copy pattern">
        <svg class="icons"><use href="/icons.svg#copy" /></svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
    <input type="file" id="file-input" accept="application/json,.json,.txt">
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/audio_handoff.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_handoff.js') ?>"></script>
  <script src="/js/recording_playlist_store.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/recording_playlist_store.js'); ?>"></script>
  <script src="/js/audio.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio.js'); ?>"></script>
  <script src="/js/history.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/history.js'); ?>"></script>
  <script src="/js/tap_tempo.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tap_tempo.js'); ?>"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
