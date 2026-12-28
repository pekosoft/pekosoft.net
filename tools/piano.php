<!DOCTYPE html>
<html lang="en">

<head>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "piano";
  $releaseName = "Piano";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "playlist", "panel", "meters"];
  ?>
  <link rel="stylesheet" href="/css/recording_playlist.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/recording_playlist.css'); ?>">
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <div id="tool-container" class="container">
    <div class="module-body piano-view border">
      <div id="piano"></div>
    </div>
    <div class="module-footer wrapper colored piano-instrument-footer">
      <button id="piano-range-one-button" class="square" title="One key row" aria-label="One key row" data-help-entry="One key row" data-status-label="One key row."><svg class="icons" role="img"><use href="/icons.svg#one" /></svg><span class="button-text">1 Row</span></button>
      <button id="piano-range-two-button" class="square" title="Two key rows" aria-label="Two key rows" data-help-entry="Two key rows" data-status-label="Two key rows."><svg class="icons" role="img"><use href="/icons.svg#two" /></svg><span class="button-text">2 Rows</span></button>
      <button id="piano-scroll-left-button" class="square" title="Previous octave" aria-label="Previous octave" data-help-entry="Previous octave" data-status-label="Previous octave.">
        <svg class="icons" role="img"><use href="/icons.svg#decrease" /></svg>
        <span class="button-text">Prev</span>
      </button>
      <button id="piano-scroll-right-button" class="square" title="Next octave" aria-label="Next octave" data-help-entry="Next octave" data-status-label="Next octave.">
        <svg class="icons" role="img"><use href="/icons.svg#increase" /></svg>
        <span class="button-text">Next</span>
      </button>
      <button id="glide-button" class="square" title="Toggle glide mode" aria-label="Glide"><svg class="icons" role="img"><use href="/icons.svg#drag" /></svg><span class="button-text">Glide</span></button>
      <button id="toggle-octaves-button" title="Toggle octave labels"><svg class="icons" role="img"><use href="/icons.svg#1_8" /></svg><span class="button-text">Octaves</span></button>
      <button id="toggle-notes-button" title="Toggle note display"><svg class="icons" role="img"><use href="/icons.svg#letter_c" /></svg><span class="button-text">Notes</span></button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="play-button" title="Play recording"><svg class="icons" role="img"><use href="/icons.svg#play" /></svg><span class="button-text">Play</span></button>
        <button id="record-button" title="Start recording" aria-pressed="false"><svg class="icons" role="img"><use href="/icons.svg#record" /></svg><span class="button-text">Record</span></button>
        <button id="loop-button" title="Loop playback"><svg class="icons" role="img"><use href="/icons.svg#loop" /></svg><span class="button-text">Loop</span></button>
        <button id="metronome-button" class="square" title="Toggle metronome" aria-pressed="false">
          <svg class="icons"><use href="/icons.svg#metronome" /></svg>
          <span class="button-text">Metronome</span>
        </button>
        <button id="haptic-button" title="Toggle haptic feedback"><svg class="icons" role="img"><use href="/icons.svg#haptic" /></svg><span class="button-text">Haptic</span></button>
        <button id="sound-master-button" title="Toggle all sounds"><svg class="icons" role="img"><use href="/icons.svg#sound" /></svg><span class="button-text">Sound</span></button>
        <button id="save-controls-button" data-help-entry="Save WAV" title="Save recording as WAV"><svg class="icons" role="img"><use href="/icons.svg#download" /></svg><span class="button-text">Save</span></button>
        <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/open_in_audio_player.php'; ?>
        <button id="reset-button" title="Reset to default"><svg class="icons" role="img"><use href="/icons.svg#reset" /></svg><span class="button-text">Reset</span></button>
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
          <label for="tone-type" title="Tone waveform">Tone:</label>
          <select id="tone-type">
            <?php include $_SERVER['DOCUMENT_ROOT'] . '/elements/tone.php'; ?>
          </select>
        </div>

        <div class="pair">
          <label for="hzDisplay" title="Last played frequency in hertz">HZ:</label>
          <input id="hzDisplay" type="number" readonly>
        </div>

        <div class="pair">
          <label for="noteDisplay" title="Last played note name">Note:</label>
          <input id="noteDisplay" type="text" readonly>
        </div>

        <div class="pair">
          <label for="midiDisplay" title="Last played MIDI note number">MIDI:</label>
          <input id="midiDisplay" type="number" readonly>
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="100" min="0" max="100" step="1" data-help-kind="slider">
        </div>

      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="tempo-decrease-button" data-help-entry="Tempo" class="square icon-only colored" title="Decrease BPM" aria-label="Decrease BPM">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="tempo-slider" data-help-entry="Tempo" min="30" max="320" step="1" value="120" aria-label="Tempo">
            <button id="tempo-increase-button" data-help-entry="Tempo" class="square icon-only colored" title="Increase BPM" aria-label="Increase BPM">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" title="Decrease volume" aria-label="Decrease volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_left" /></svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" value="100">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img"><use href="/icons.svg#chevron_right" /></svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="count-in-knob" class="knob-control" type="button" title="Beats before recording" aria-label="Count-in" aria-controls="count-in-select" data-control-menu-knob></button><span title="Beats before recording">Count-in</span></div>
        <div class="controls-knob"><button id="tone-knob" class="knob-control" type="button" title="Tone waveform" aria-label="Tone" aria-controls="tone-type" data-control-menu-knob></button><span title="Tone waveform">Tone</span></div>
      </div>

      <input type="file" id="file-input" accept=".txt" style="display: none;">
      <output id="piano-recording-status" class="recording-status-announcement" role="status" aria-live="polite"></output>
    </div>
    <div class="module-footer wrapper colored"></div>
  </div>

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true">
          <svg id="piano-timeline-ruler-corner" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-horizontal-ruler" aria-hidden="true">
          <svg id="piano-timeline-horizontal-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div class="timeline-vertical-ruler" aria-hidden="true">
          <svg id="piano-timeline-vertical-ruler" preserveAspectRatio="none"></svg>
        </div>
        <div id="piano-roll-scroll" class="timeline-scroll" tabindex="0" role="region" aria-label="Scrollable piano roll">
          <div id="piano-roll-rows">
            <div id="piano-roll-view">
              <svg id="piano-roll-guides" aria-hidden="true"></svg>
              <canvas id="piano-roll"></canvas>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="timeline-guides-button" class="button-on" title="Toggle guides">
        <svg class="icons" role="img"><use href="/icons.svg#guides" /></svg>
        <span class="button-text">Guides</span>
      </button>
      <button id="rulers-button" class="square" type="button" title="Toggle rulers">
        <svg class="icons" role="img"><use href="/icons.svg#ruler" /></svg>
        <span class="button-text">Rulers</span>
      </button>
      <button id="timeline-bright-button" data-help-entry="Timeline bright" title="Toggle brightness">
        <svg class="icons" role="img"><use href="/icons.svg#sun" /></svg>
        <span class="button-text">Bright</span>
      </button>
    </div>
  </div>

  <?php
  $playlistEventLabel = "notes";
  require $_SERVER['DOCUMENT_ROOT'] . "/elements/recording_playlist.php";
  ?>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="recordingText" class="recording-text" placeholder="Recording data will appear here. Each line format: {timestamp}ms: {start|stop} {note}"></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="open-button" title="Open recording">
        <svg class="icons" role="img"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <button id="save-button" title="Save recording">
        <svg class="icons" role="img"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
      <button id="copy-button" title="Copy recording">
        <svg class="icons" role="img"><use href="/icons.svg#copy" /></svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/audio_handoff.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_handoff.js') ?>"></script>
  <script src="/js/recording_playlist_store.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/recording_playlist_store.js'); ?>"></script>
  <script src="/js/audio.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio.js'); ?>"></script>
  <script type="module" src="/js/piano.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/piano.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
