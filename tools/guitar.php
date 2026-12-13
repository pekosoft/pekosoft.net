<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "guitar";
  $releaseName = "Guitar";
  $releasePage = "";
  $availableModules = ["tool"];
  $strings = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];
  ?>
</head>
<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>
  <div id="tool-container" class="container one-module-tool">
    <div class="module-body standard border no-swipe">
      <div class="controls-buttons wrapper" role="group" aria-label="Chord finder">
        <label>Root <select id="guitar-root" aria-label="Chord root"></select></label>
        <label>Type <select id="guitar-type" aria-label="Chord type"></select></label>
        <button id="guitar-find" type="button" class="square">Find chord</button>
        <button id="guitar-prev-shape" type="button" class="square" title="Previous shape" aria-label="Previous shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_left" /></svg></button>
        <span id="guitar-shape-count" aria-live="polite"></span>
        <button id="guitar-next-shape" type="button" class="square" title="Next shape" aria-label="Next shape" disabled><svg class="icons" aria-hidden="true"><use href="/icons.svg#arrow_right" /></svg></button>
        <label>Capo <select id="guitar-capo"><?php for ($capo = 0; $capo <= 12; $capo++): ?><option value="<?php echo $capo; ?>"><?php echo $capo; ?></option><?php endfor; ?></select></label>
      </div>
      <div class="wrapper" aria-live="polite" aria-atomic="true"><strong id="guitar-chord-name"></strong><span id="guitar-chord-notes"></span></div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="Guitar fretboard">
        <table class="over guitar-fretboard">
          <thead>
            <tr><th scope="col">String</th><th scope="col">Mute</th><?php for ($fret = 0; $fret <= 12; $fret++): ?><th scope="col"><?php echo $fret === 0 ? 'Open' : $fret; ?></th><?php endfor; ?></tr>
          </thead>
          <tbody id="guitar-strings">
            <?php foreach ($strings as $string => $name): ?>
              <tr>
                <th scope="row"><?php echo $name; ?></th>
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
      <button id="guitar-reset" class="square" type="button" title="Reset"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg><span class="button-text">Reset</span></button>
    </div>
  </div>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/guitar_chords.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar_chords.js'); ?>"></script>
  <script src="/js/guitar.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guitar.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>
</html>
