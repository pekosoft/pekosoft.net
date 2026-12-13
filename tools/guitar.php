<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "guitar";
  $releaseName = "Guitar";
  $releasePage = "";
  $availableModules = ["tool", "controls", "meters", "panel"];
  $strings = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
  ?>
</head>
<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>
  <div id="tool-container" class="container">
    <div class="module-body standard border no-swipe">
      <div class="wrapper" aria-live="polite" aria-atomic="true"><strong id="guitar-chord-name"></strong><span id="guitar-chord-notes"></span></div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Guitar fretboard">
        <table class="over guitar-fretboard">
          <thead>
            <tr><th scope="col">String</th><th scope="col">Mute</th><?php for ($fret = 0; $fret <= 12; $fret++): ?><th scope="col"><?php echo $fret === 0 ? 'Open' : $fret; ?></th><?php endfor; ?></tr>
          </thead>
          <tbody id="guitar-strings">
            <?php foreach ($strings as $string => $name): ?>
              <tr>
                <th scope="row" data-guitar-string-name="<?php echo $string; ?>"><?php echo $name; ?></th>
                <td><button type="button" class="square" data-string="<?php echo $string; ?>" data-fret="-1" aria-pressed="false" aria-label="Mute <?php echo $name; ?>">×</button></td>
                <?php for ($fret = 0; $fret <= 12; $fret++): ?>
                  <td><button type="button" class="square<?php if ($fret === 0) echo ' button-on'; ?>" data-string="<?php echo $string; ?>" data-fret="<?php echo $fret; ?>" aria-pressed="<?php echo $fret === 0 ? 'true' : 'false'; ?>" aria-label="<?php echo $name; ?> <?php echo $fret === 0 ? 'open' : 'fret ' . $fret; ?>"><?php echo $fret; ?></button></td>
                <?php endfor; ?>
              </tr>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="guitar-strum" class="square" type="button" title="Strum"><svg class="icons" aria-hidden="true"><use href="/icons.svg#play" /></svg><span class="button-text">Strum</span></button>
      <button id="guitar-arpeggio" class="square" type="button" title="Arpeggio"><svg class="icons" aria-hidden="true"><use href="/icons.svg#timeline" /></svg><span class="button-text">Arpeggio</span></button>
      <button id="guitar-reset" class="square" type="button" title="Reset"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg><span class="button-text">Reset</span></button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper" role="group" aria-label="Chord finder">
        <label>Root <select id="guitar-root" aria-label="Chord root"></select></label>
        <label>Type <select id="guitar-type" aria-label="Chord type"></select></label>
        <button id="guitar-find" type="button" class="square">Find chord</button>
        <button id="guitar-prev-shape" type="button" class="square" title="Previous shape" aria-label="Previous shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_left" /></svg></button>
        <span id="guitar-shape-count" aria-live="polite"></span>
        <button id="guitar-next-shape" type="button" class="square" title="Next shape" aria-label="Next shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_right" /></svg></button>
        <label>Capo <select id="guitar-capo"><?php for ($capo = 0; $capo <= 12; $capo++): ?><option value="<?php echo $capo; ?>"><?php echo $capo; ?></option><?php endfor; ?></select></label>
        <label>Tuning <select id="guitar-tuning">
          <option value="standard">Standard</option><option value="drop-d">Drop D</option><option value="dadgad">DADGAD</option>
          <option value="open-d">Open D</option><option value="open-g">Open G</option><option value="half-down">Half step down</option>
        </select></label>
        <label>Strum <select id="guitar-direction"><option value="down">Down</option><option value="up">Up</option></select></label>
        <label>Volume <input type="range" id="guitar-volume" min="0" max="100" value="100"></label>
      </div>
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
  <script src="/js/guitar.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>
</html>
