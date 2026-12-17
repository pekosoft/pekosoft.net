<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "guitar";
  $releaseName = "Guitar";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "meters", "playlist", "panel"];
  $strings = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
  ?>
  <link rel="stylesheet" href="/css/recording_playlist.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/recording_playlist.css'); ?>">
  <link rel="stylesheet" href="/css/guitar.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/guitar.css'); ?>">
</head>
<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>
  <div id="tool-container" class="container">
    <div class="module-body standard border no-swipe">
      <div class="guitar-neck-scroll" tabindex="0" role="region" aria-label="Guitar fretboard">
        <div class="guitar-neck-stage">
        <div id="guitar-strings" class="guitar-neck">
          <div class="guitar-fret-numbers" aria-hidden="true">
            <span></span><span></span><span>0</span>
            <?php for ($fret = 1; $fret <= 36; $fret++): ?><span data-fret-number="<?php echo $fret; ?>"><?php echo $fret; ?></span><?php endfor; ?>
          </div>
          <div class="guitar-string-bed">
            <?php foreach ($strings as $string => $name): ?>
              <div class="guitar-string" role="group" aria-labelledby="guitar-string-<?php echo $string; ?>">
                <span id="guitar-string-<?php echo $string; ?>" class="guitar-string-name" data-guitar-string-name="<?php echo $string; ?>"><?php echo $name; ?></span>
                <button type="button" class="square guitar-mute" data-string="<?php echo $string; ?>" data-fret="-1" aria-pressed="false" aria-label="Mute <?php echo $name; ?>"><span class="guitar-control-label">×</span></button>
                <button type="button" class="square guitar-open button-on" data-string="<?php echo $string; ?>" data-fret="0" aria-pressed="true" aria-label="<?php echo $name; ?> open"><span class="guitar-control-label">0</span></button>
                <?php for ($fret = 1; $fret <= 36; $fret++): ?>
                  <button type="button" class="guitar-fret" data-string="<?php echo $string; ?>" data-fret="<?php echo $fret; ?>" aria-pressed="false" aria-label="<?php echo $name; ?> fret <?php echo $fret; ?>">
                    <?php if (($string === 2 && in_array($fret, [3, 5, 7, 9, 15, 17, 19, 21], true)) || (in_array($fret, [12, 24], true) && ($string === 1 || $string === 3))): ?><span class="guitar-inlay" aria-hidden="true"></span><?php endif; ?>
                  </button>
                <?php endfor; ?>
              </div>
            <?php endforeach; ?>
            <span class="guitar-capo-guide" aria-hidden="true" hidden></span>
          </div>
        </div>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-strum" class="square" type="button" title="Strum"><svg class="icons" aria-hidden="true"><use href="/icons.svg#play" /></svg><span class="button-text">Strum</span></button>
      <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/open_in_audio_player.php'; ?>
      <button id="guitar-undo" class="square grey" type="button" title="Undo fretboard edit" aria-label="Undo" data-help-entry="Undo" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#undo" /></svg><span class="button-text">Undo</span></button>
      <button id="guitar-redo" class="square grey" type="button" title="Redo fretboard edit" aria-label="Redo" data-help-entry="Redo" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#redo" /></svg><span class="button-text">Redo</span></button>
      <button id="guitar-rulers" data-help-entry="Instrument rulers" class="square" type="button" title="Toggle rulers" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg><span class="button-text">Rulers</span></button>
      <button id="guitar-bright" data-help-entry="Instrument bright" class="square" type="button" title="Toggle brightness" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sun" /></svg><span class="button-text">Bright</span></button>
      <button id="guitar-rotate" data-help-entry="Instrument rotate" class="square button-on" type="button" title="Rotate guitar 90 degrees" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg#rotate" /></svg><span class="button-text">Rotate</span></button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="guitar-loop" class="square" type="button" title="Loop selected chord" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#loop" /></svg><span class="button-text">Loop</span></button>
        <button id="guitar-record-audio" class="square" type="button" title="Record audio" aria-label="Record audio" data-help-entry="Record audio" aria-pressed="false" data-pcm-worklet-url="/js/pcm_recorder.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/pcm_recorder.js'); ?>"><svg class="icons" aria-hidden="true"><use href="/icons.svg#record" /></svg><span class="button-text">Record audio</span></button>
        <button id="sound-master-button" class="square button-on" type="button" title="Toggle all sounds" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sound" /></svg><span class="button-text">Sound</span></button>
        <button id="guitar-swipe" type="button" class="square" aria-pressed="false" title="Swipe across strings to strum or along one string to slide" aria-label="Swipe"><svg class="icons" aria-hidden="true"><use href="/icons.svg#plectrum" /></svg><span class="button-text">Swipe</span></button>
        <button id="guitar-left-handed" type="button" class="square" aria-pressed="false" title="Invert guitar orientation" aria-label="Invert" data-help-entry="Invert"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reverse" /></svg><span class="button-text">Invert</span></button>
        <button id="guitar-save" class="square" type="button" title="Add current chord to Playlist" aria-label="Add to Playlist" data-help-entry="Add to Playlist">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#plus" /></svg>
          <span class="button-text">Add to Playlist</span>
        </button>
        <button id="reset-button" class="square" type="button" title="Reset to default" aria-label="Reset"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg><span class="button-text">Reset</span></button>
      </div>
      <div class="controls-values wrapper">
        <div class="pair"><label for="guitar-root" title="Chord root">Root:</label><select id="guitar-root"></select></div>
        <div class="pair"><label for="guitar-type" title="Chord type">Type:</label><select id="guitar-type"></select></div>
        <div class="pair"><label for="guitar-capo" title="Capo fret">Capo:</label><select id="guitar-capo"><?php for ($capo = 0; $capo <= 12; $capo++): ?><option value="<?php echo $capo; ?>"><?php echo $capo; ?></option><?php endfor; ?></select></div>
        <div class="pair"><label for="guitar-tuning" title="String tuning">Tuning:</label><select id="guitar-tuning">
          <option value="standard">Standard</option><option value="drop-d">Drop D</option><option value="dadgad">DADGAD</option>
          <option value="open-d">Open D</option><option value="open-g">Open G</option><option value="half-down">Half step down</option>
        </select></div>
        <div class="pair"><label for="guitar-direction" title="Strum direction">Strum:</label><select id="guitar-direction"><option value="down">Down</option><option value="up">Up</option></select></div>
        <div class="pair"><label for="guitar-strum-speed" title="Time between strings">Speed:</label><select id="guitar-strum-speed"><?php foreach ([0, 4, 8, 12, 16, 24, 36, 48, 60, 80, 100, 120, 160, 200, 240, 280, 320, 360, 400] as $ms): ?><option value="<?php echo $ms; ?>"<?php echo $ms === 24 ? ' selected' : ''; ?>><?php echo $ms; ?> ms</option><?php endforeach; ?></select></div>
        <div class="pair"><label for="guitar-sustain" title="How long notes ring">Sustain:</label><select id="guitar-sustain"><?php foreach ([0.2, 0.4, 0.8, 1.2, 1.6, 2, 3, 4, 6, 8] as $seconds): ?><option value="<?php echo $seconds; ?>"<?php echo $seconds === 1.6 ? ' selected' : ''; ?>><?php echo $seconds; ?> s</option><?php endforeach; ?></select></div>
        <div class="pair"><label for="guitar-string-sound" title="String sound">Strings:</label><select id="guitar-string-sound"><option value="acoustic">Acoustic</option><option value="classical">Classical</option><option value="electric">Electric</option><option value="fuzz">Fuzz guitar</option></select></div>
        <div class="pair"><label for="guitar-fret-count" title="Number of frets">Frets:</label><select id="guitar-fret-count"><option value="12">12</option><option value="22">22</option><option value="24">24</option></select></div>
        <div class="pair"><label for="guitar-bend-value" title="Momentary pitch bend in cents" data-help-entry="Bend">Bend:</label><input type="number" id="guitar-bend-value" value="0" min="-200" max="200" step="1" aria-label="Bend in cents" data-help-entry="Bend"></div>
        <div class="pair"><label for="guitar-shape-count" title="Chord shape">Shape:</label><select id="guitar-shape-count" disabled><option value="">—</option></select></div>
        <div class="pair"><label for="volume-value" title="Set volume" data-help-kind="slider">Volume:</label><input type="number" id="volume-value" data-range-value="volume-slider" value="100" min="0" max="100" step="1" data-help-kind="slider"></div>
      </div>
      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" type="button" title="Decrease volume" aria-label="Decrease volume"><svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_left" /></svg></button>
            <input type="range" id="volume-slider" min="0" max="100" value="100" aria-label="Volume" data-help-kind="slider">
            <button id="volume-increase-button" class="square icon-only colored" type="button" title="Increase volume" aria-label="Increase volume"><svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_right" /></svg></button>
          </div>
        </div>
      </div>
      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="guitar-sustain-knob" class="knob-control" type="button" title="How long notes ring" aria-label="Sustain" aria-controls="guitar-sustain" data-control-menu-knob></button><span title="How long notes ring">Sustain</span></div>
        <div class="controls-knob"><button id="guitar-string-sound-knob" class="knob-control" type="button" title="String sound" aria-label="Strings" aria-controls="guitar-string-sound" data-control-menu-knob></button><span title="String sound">Strings</span></div>
        <div class="controls-knob"><button id="guitar-fret-count-knob" class="knob-control" type="button" title="Number of frets" aria-label="Frets" aria-controls="guitar-fret-count" data-control-menu-knob></button><span title="Number of frets">Frets</span></div>
        <div class="controls-knob"><button id="guitar-strum-speed-knob" class="knob-control" type="button" title="Time between strings" aria-label="Speed" aria-controls="guitar-strum-speed" data-control-menu-knob></button><span title="Time between strings">Speed</span></div>
        <div class="controls-knob"><button id="guitar-root-knob" class="knob-control" type="button" title="Chord root" aria-label="Root" aria-controls="guitar-root" data-control-menu-knob></button><span title="Chord root">Root</span></div>
        <div class="controls-knob"><button id="guitar-type-knob" class="knob-control" type="button" title="Chord type" aria-label="Type" aria-controls="guitar-type" data-control-menu-knob></button><span title="Chord type">Type</span></div>
        <div class="controls-knob"><button id="guitar-shape-knob" class="knob-control" type="button" title="Chord shape" aria-label="Shape" aria-controls="guitar-shape-count" data-control-menu-knob data-control-menu-wrap disabled></button><span title="Chord shape">Shape</span></div>
        <div class="controls-knob"><button id="guitar-bend-knob" class="knob-control" type="button" role="slider" title="Momentary pitch bend in cents" aria-label="Bend" aria-controls="guitar-bend-value" aria-valuemin="-200" aria-valuemax="200" aria-valuenow="0" data-help-entry="Bend"></button><span title="Momentary pitch bend in cents">Bend</span></div>
        <div class="controls-knob"><button id="guitar-capo-knob" class="knob-control" type="button" title="Capo fret" aria-label="Capo" aria-controls="guitar-capo" data-control-menu-knob></button><span title="Capo fret">Capo</span></div>
      </div>
    </div>
  </div>

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true"><svg id="guitar-timeline-corner"></svg></div>
        <div class="timeline-horizontal-ruler" aria-hidden="true"><svg id="guitar-timeline-time"></svg></div>
        <div class="timeline-vertical-ruler" aria-hidden="true"><svg id="guitar-timeline-pitch"></svg></div>
        <div id="guitar-timeline-roll" class="timeline-scroll" tabindex="0" role="region" aria-label="Guitar note timeline">
          <svg class="timeline-svg" id="guitar-timeline-plot" aria-hidden="true" preserveAspectRatio="none"></svg>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-record" class="square" type="button" title="Record guitar notes" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#record" /></svg><span class="button-text">Record</span></button>
      <button id="guitar-timeline-play" class="square" type="button" title="Play recorded guitar notes" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#play" /></svg><span class="button-text">Play</span></button>
      <button id="guitar-timeline-stop" class="square" type="button" title="Stop guitar recording or playback" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#stop" /></svg><span class="button-text">Stop</span></button>
      <button id="rulers-button" class="square" type="button" title="Toggle rulers"><svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg><span class="button-text">Rulers</span></button>
      <button id="timeline-bright-button" data-shared-timeline-bright class="square" type="button" title="Toggle brightness" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sun" /></svg><span class="button-text">Bright</span></button>
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <div class="playlist-table scrollable table-uses-module-frame" tabindex="0" role="region" aria-label="Guitar playlist">
        <table id="guitar-chord-playlist" class="recording-playlist-data guitar-chord-playlist" aria-label="Saved chords" data-view-key="guitar.playlist_table_view" data-view-button="playlist-view-button" data-grid-heading="Chord" data-card-values-only data-card-no-copy>
          <thead><tr>
            <th scope="col" class="recording-col-index" title="Chord number" data-column-base-width="48">#</th>
            <th scope="col" class="recording-col-play" title="Play saved chord" data-compact-column><span class="compact-column-label">Play</span></th>
            <th scope="col" class="recording-col-name" title="Saved chord name" data-column-fill>Chord</th>
            <th scope="col" title="Frets from lowest to highest string" data-column-base-width="152">Frets</th>
            <th scope="col" class="guitar-col-capo" title="Capo fret" data-column-base-width="84">Capo</th>
            <th scope="col" title="String tuning" data-column-base-width="172">Tuning</th>
            <th scope="col" class="recording-col-added" title="Date the chord was added" data-column-base-width="160">Date added</th>
            <th scope="col" class="guitar-col-action" title="Download saved chord as WAV" data-compact-column><span class="compact-column-label">Download</span></th>
            <th scope="col" class="guitar-col-action" title="Open saved chord in Audio Player" data-column-key="Open in Audio Player" data-compact-column><span class="compact-column-label">Audio Player</span></th>
            <th scope="col" class="recording-col-remove" title="Remove saved chord" data-compact-column><span class="compact-column-label">Remove</span></th>
          </tr></thead>
          <tbody id="guitar-saved-chords"></tbody>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="playlist-view-button" class="square" type="button" title="Table view. Switch to Grid view." aria-pressed="false" data-help-release="index" data-help-entry="Table view">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#view_table" /></svg>
        <span class="button-text">View</span>
      </button>
      <button id="playlist-save-button" class="square grey" type="button" title="Save playlist" aria-label="Save playlist" data-help-entry="Save playlist" disabled>
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="guitar-panel" aria-label="Chord details" readonly></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-copy" type="button" class="square" title="Copy chord"><svg class="icons" aria-hidden="true"><use href="/icons.svg#copy" /></svg><span class="button-text">Copy</span></button>
    </div>
  </div>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/guitar_chords.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_chords.js'); ?>"></script>
  <script src="/js/guitar_timeline.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_timeline.js'); ?>"></script>
  <script src="/js/mono_wav_recorder.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/mono_wav_recorder.js'); ?>"></script>
  <script src="/js/audio_handoff.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_handoff.js') ?>"></script>
  <script src="/js/guitar_sound.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_sound.js') ?>"></script>
  <script src="/js/guitar.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>
</html>
