<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "guitar";
  $releaseName = "Guitar";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "meters", "panel"];
  $strings = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
  ?>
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
            <?php for ($fret = 1; $fret <= 24; $fret++): ?><span data-fret-number="<?php echo $fret; ?>"><?php echo $fret; ?></span><?php endfor; ?>
          </div>
          <div class="guitar-string-bed">
            <?php foreach ($strings as $string => $name): ?>
              <div class="guitar-string" role="group" aria-labelledby="guitar-string-<?php echo $string; ?>">
                <span id="guitar-string-<?php echo $string; ?>" class="guitar-string-name" data-guitar-string-name="<?php echo $string; ?>"><?php echo $name; ?></span>
                <button type="button" class="square guitar-mute" data-string="<?php echo $string; ?>" data-fret="-1" aria-pressed="false" aria-label="Mute <?php echo $name; ?>"><span class="guitar-control-label">×</span></button>
                <button type="button" class="square guitar-open button-on" data-string="<?php echo $string; ?>" data-fret="0" aria-pressed="true" aria-label="<?php echo $name; ?> open"><span class="guitar-control-label">0</span></button>
                <?php for ($fret = 1; $fret <= 24; $fret++): ?>
                  <button type="button" class="guitar-fret" data-string="<?php echo $string; ?>" data-fret="<?php echo $fret; ?>" aria-pressed="false" aria-label="<?php echo $name; ?> fret <?php echo $fret; ?>">
                    <?php if (($string === 2 && in_array($fret, [3, 5, 7, 9, 15, 17, 19, 21], true)) || (in_array($fret, [12, 24], true) && ($string === 1 || $string === 3))): ?><span class="guitar-inlay" aria-hidden="true">•</span><?php endif; ?>
                  </button>
                <?php endfor; ?>
              </div>
            <?php endforeach; ?>
            <span class="guitar-capo-guide" aria-hidden="true" hidden></span>
          </div>
        </div>
        </div>
      </div>
      <div id="guitar-tremolo-panel" class="guitar-tremolo">
        <label for="guitar-tremolo-bar">Tremolo bar</label>
        <div class="guitar-tremolo-track">
          <button id="guitar-tremolo-bar" type="button" role="slider" aria-label="Tremolo bar" aria-valuemin="-200" aria-valuemax="200" aria-valuenow="0" aria-valuetext="Neutral" title="Drag to bend pitch; release to return to neutral"><svg viewBox="0 0 160 120" aria-hidden="true"><g><path d="M20 60 H112 L140 46" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="square" stroke-linejoin="miter"/><circle cx="20" cy="60" r="9" fill="currentColor"/></g></svg></button>
          <output id="guitar-tremolo-value" for="guitar-tremolo-bar">0 cents</output>
        </div>
      </div>
      <div class="wrapper guitar-readout" aria-live="polite" aria-atomic="true"><strong id="guitar-chord-name"></strong><span id="guitar-chord-notes"></span></div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-strum" class="square" type="button" title="Strum"><svg class="icons" aria-hidden="true"><use href="/icons.svg#play" /></svg><span class="button-text">Strum</span></button>
      <button id="guitar-tremolo-toggle" data-help-entry="Show tremolo bar" class="square button-on" type="button" title="Show or hide tremolo bar" aria-pressed="true" aria-controls="guitar-tremolo-panel"><svg class="icons" aria-hidden="true"><use href="/icons.svg#bend" /></svg><span class="button-text">Tremolo bar</span></button>
      <button id="guitar-rulers" data-help-entry="Instrument rulers" class="square" type="button" title="Toggle instrument rulers" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler" /></svg><span class="button-text">Rulers</span></button>
      <button id="guitar-bright" data-help-entry="Instrument bright" class="square" type="button" title="Toggle bright instrument rulers" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sun" /></svg><span class="button-text">Bright</span></button>
      <button id="guitar-rotate" data-help-entry="Instrument rotate" class="square button-on" type="button" title="Rotate guitar 90 degrees" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg#rotate" /></svg><span class="button-text">Rotate</span></button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="guitar-find" type="button" class="square" title="Find chord" aria-label="Find chord"><svg class="icons" aria-hidden="true"><use href="/icons.svg#search" /></svg><span class="button-text">Find chord</span></button>
        <button id="guitar-prev-shape" type="button" class="square" title="Previous shape" aria-label="Previous shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_left" /></svg><span class="button-text">Previous</span></button>
        <button id="guitar-next-shape" type="button" class="square" title="Next shape" aria-label="Next shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_right" /></svg><span class="button-text">Next</span></button>
        <button id="guitar-loop" class="square" type="button" title="Loop selected chord" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#loop" /></svg><span class="button-text">Loop</span></button>
        <button id="sound-master-button" class="square button-on" type="button" title="Toggle all sounds" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sound" /></svg><span class="button-text">Sound</span></button>
        <button id="guitar-swipe" type="button" class="square" aria-pressed="false" title="Swipe to strum" aria-label="Swipe"><svg class="icons" aria-hidden="true"><use href="/icons.svg#touch" /></svg><span class="button-text">Swipe</span></button>
        <button id="guitar-left-handed" type="button" class="square" aria-pressed="false" title="Left-handed mode" aria-label="Left-handed"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reverse" /></svg><span class="button-text">Left-handed</span></button>
        <button id="reset-button" class="square" type="button" title="Reset to default" aria-label="Reset"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg><span class="button-text">Reset</span></button>
      </div>
      <div class="controls-values wrapper">
        <div class="pair"><label for="guitar-root">Root:</label><select id="guitar-root"></select></div>
        <div class="pair"><label for="guitar-type">Type:</label><select id="guitar-type"></select></div>
        <div class="pair"><label for="guitar-capo">Capo:</label><select id="guitar-capo"><?php for ($capo = 0; $capo <= 12; $capo++): ?><option value="<?php echo $capo; ?>"><?php echo $capo; ?></option><?php endfor; ?></select></div>
        <div class="pair"><label for="guitar-tuning">Tuning:</label><select id="guitar-tuning">
          <option value="standard">Standard</option><option value="drop-d">Drop D</option><option value="dadgad">DADGAD</option>
          <option value="open-d">Open D</option><option value="open-g">Open G</option><option value="half-down">Half step down</option>
        </select></div>
        <div class="pair"><label for="guitar-direction">Strum:</label><select id="guitar-direction"><option value="down">Down</option><option value="up">Up</option></select></div>
        <div class="pair"><label for="guitar-strum-speed">Speed:</label><select id="guitar-strum-speed"><?php foreach ([0, 4, 8, 12, 16, 24, 36, 48, 60, 80, 100, 120, 160, 200, 240, 280, 320, 360, 400] as $ms): ?><option value="<?php echo $ms; ?>"<?php echo $ms === 24 ? ' selected' : ''; ?>><?php echo $ms; ?> ms</option><?php endforeach; ?></select></div>
        <div class="pair"><label for="guitar-sustain">Sustain:</label><select id="guitar-sustain"><?php foreach ([0.2, 0.4, 0.8, 1.2, 1.6, 2, 3, 4, 6, 8] as $seconds): ?><option value="<?php echo $seconds; ?>"<?php echo $seconds === 1.6 ? ' selected' : ''; ?>><?php echo $seconds; ?> s</option><?php endforeach; ?></select></div>
        <div class="pair"><label for="guitar-string-sound">String sound:</label><select id="guitar-string-sound"><option value="acoustic">Acoustic</option><option value="classical">Classical</option><option value="electric">Electric</option></select></div>
        <div class="pair"><label for="guitar-fret-count">Fret count:</label><select id="guitar-fret-count"><option value="12">12</option><option value="22">22</option><option value="24">24</option></select></div>
        <div class="pair"><label for="guitar-shape-count">Shape:</label><input id="guitar-shape-count" type="text" value="—" readonly></div>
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
        <div class="controls-knob"><button id="guitar-sustain-knob" class="knob-control" type="button" title="Set sustain" aria-label="Sustain" aria-controls="guitar-sustain" data-control-menu-knob></button><span>Sustain</span></div>
        <div class="controls-knob"><button id="guitar-string-sound-knob" class="knob-control" type="button" title="Set string sound" aria-label="String sound" aria-controls="guitar-string-sound" data-control-menu-knob></button><span>String sound</span></div>
        <div class="controls-knob"><button id="guitar-fret-count-knob" class="knob-control" type="button" title="Set fret count" aria-label="Fret count" aria-controls="guitar-fret-count" data-control-menu-knob></button><span>Fret count</span></div>
        <div class="controls-knob"><button id="guitar-strum-speed-knob" class="knob-control" type="button" title="Set speed" aria-label="Speed" aria-controls="guitar-strum-speed" data-control-menu-knob></button><span>Speed</span></div>
        <div class="controls-knob"><button id="guitar-root-knob" class="knob-control" type="button" title="Choose chord root" aria-label="Root" aria-controls="guitar-root" data-control-menu-knob></button><span>Root</span></div>
        <div class="controls-knob"><button id="guitar-type-knob" class="knob-control" type="button" title="Choose chord type" aria-label="Type" aria-controls="guitar-type" data-control-menu-knob></button><span>Type</span></div>
        <div class="controls-knob"><button id="guitar-capo-knob" class="knob-control" type="button" title="Set capo" aria-label="Capo" aria-controls="guitar-capo" data-control-menu-knob></button><span>Capo</span></div>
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
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="guitar-panel" aria-label="Chord details" readonly></textarea>
      <div class="controls-buttons wrapper">
        <label>Saved chords <select id="guitar-saved"><option value="">No saved chords</option></select></label>
        <button id="guitar-recall" type="button" class="square" title="Recall chord" disabled>Recall</button>
        <button id="guitar-remove" type="button" class="square" title="Remove saved chord" disabled>Remove</button>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-save" type="button" class="square" title="Save chord"><svg class="icons" aria-hidden="true"><use href="/icons.svg#save" /></svg><span class="button-text">Save chord</span></button>
      <button id="guitar-copy" type="button" class="square" title="Copy chord"><svg class="icons" aria-hidden="true"><use href="/icons.svg#copy" /></svg><span class="button-text">Copy</span></button>
      <span id="guitar-status" role="status"></span>
    </div>
  </div>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/guitar_chords.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_chords.js'); ?>"></script>
  <script src="/js/guitar_timeline.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_timeline.js'); ?>"></script>
  <script src="/js/guitar.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>
</html>
