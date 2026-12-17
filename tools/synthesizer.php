<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  $release = "synthesizer";
  $releaseName = "Synthesizer";
  $releasePage = "";
  $availableModules = ["controls", "timeline", "panel", "meters", "playlist"];
  require $_SERVER['DOCUMENT_ROOT'] . '/elements/head.php';
  $presets = [
    'Beats' => [
      ['beat:click', 'Click', 80], ['beat:tick', 'Tick', 60], ['beat:kick', 'Kick', 100],
      ['beat:hat', 'Hi-hat', 90], ['beat:sticks', 'Sticks', 100], ['beat:piano', 'Piano beat', 110],
    ],
    'Tones' => [
      ['tone:sine', 'Sine', 700], ['tone:triangle', 'Triangle', 700],
      ['tone:sawtooth', 'Sawtooth', 700], ['tone:square', 'Square', 700],
    ],
    'Drum Machine' => [
      ['drum:kick', 'Kick', 350], ['drum:snare', 'Snare', 190], ['drum:hat', 'Hi-hat', 110],
      ['drum:perc', 'Shaker', 160], ['drum:clap', 'Clap', 180], ['drum:tom', 'Low tom', 420],
      ['drum:open_hat', 'Open hi-hat', 450], ['drum:crash', 'Crash', 2000], ['drum:ride', 'Ride', 1800],
      ['drum:sticks', 'Sticks', 90], ['drum:splash', 'Splash', 550], ['drum:ride_crown', 'Ride crown', 850],
      ['drum:snare_rim', 'Snare rim', 150],
    ],
    'Guitar' => [
      ['guitar:acoustic', 'Acoustic guitar', 1600], ['guitar:classical', 'Classical guitar', 1600],
      ['guitar:electric', 'Electric guitar', 1600], ['guitar:fuzz', 'Fuzz guitar', 1600],
    ],
    'Piano' => [['piano:piano', 'Piano', 1400]],
  ];
  $parameters = [
    ['pitch', 'Pitch', 'Pitch in semitones', -24, 24, 1, 0, 'st'],
    ['length', 'Length', 'Sound length in milliseconds', 20, 4000, 1, 80, 'ms'],
    ['attack', 'Attack', 'Fade-in time in milliseconds', 0, 500, 1, 0, 'ms'],
    ['release', 'Release', 'Fade-out time in milliseconds', 2, 1000, 1, 8, 'ms'],
    ['brightness', 'Brightness', 'High frequencies in the sound', 0, 100, 1, 100, '%'],
    ['volume', 'Volume', 'Sound volume in percent', 0, 100, 1, 65, '%'],
  ];
  ?>
  <link rel="stylesheet" href="/css/synthesizer.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/synthesizer.css') ?>">
</head>
<body>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/toc.php'; ?>
  <div id="controls-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper">
        <button id="synth-play" class="square" type="button" title="Play sound" aria-pressed="false">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#play"/></svg><span class="button-text">Play</span>
        </button>
        <button id="synth-stop" class="square" type="button" title="Stop playback" disabled>
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#stop"/></svg><span class="button-text">Stop</span>
        </button>
        <button id="synth-reset" class="square" type="button" title="Reset sound parameters">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#reset"/></svg><span class="button-text">Reset</span>
        </button>
      </div>
      <div class="controls-values wrapper">
        <?php foreach ($parameters as [$id, $label, $title, $min, $max, $step, $value, $unit]): ?>
          <div class="pair">
            <label for="synth-<?= $id ?>" title="<?= $title ?>"><?= $label ?>:</label>
            <input id="synth-<?= $id ?>" data-synth-param="<?= $id ?>" data-unit="<?= $unit ?>" type="number"
              min="<?= $min ?>" max="<?= $max ?>" step="<?= $step ?>" value="<?= $value ?>" title="<?= $title ?>">
          </div>
        <?php endforeach; ?>
      </div>
      <div class="controls-knobs wrapper">
        <?php foreach ($parameters as [$id, $label, $title]): ?>
          <div class="controls-knob">
            <button class="knob-control" type="button" data-synth-knob="<?= $id ?>" title="<?= $title ?>" aria-label="<?= $label ?>" aria-controls="synth-<?= $id ?>" role="slider"></button>
            <span title="<?= $title ?>"><?= $label ?></span>
          </div>
        <?php endforeach; ?>
      </div>
    </div>
  </div>

  <div id="timeline-container" class="container">
    <div class="module-body border synth-timeline">
      <canvas id="synth-waveform" role="img" aria-label="Sound waveform over time"></canvas>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="synth-panel" class="info-text" readonly aria-label="Sound and waveform values"></textarea>
    </div>
  </div>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/meters.php'; ?>

  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <table class="synth-playlist">
        <thead><tr><th scope="col">#</th><th scope="col">Sound</th><th scope="col">Group</th><th scope="col">Play</th></tr></thead>
        <tbody>
          <?php $index = 0; foreach ($presets as $group => $sounds): ?>
            <?php foreach ($sounds as [$sound, $label, $length]): ?>
              <tr>
                <td><?= ++$index ?></td>
                <td><button type="button" class="synth-preset" data-synth-preset="<?= $sound ?>" data-group="<?= $group ?>" data-length="<?= $length ?>" aria-pressed="false"><?= $label ?></button></td>
                <td><?= $group ?></td>
                <td><button type="button" class="square" data-synth-preview="<?= $sound ?>" title="Play <?= $group ?>: <?= $label ?>" aria-label="Play <?= $group ?>: <?= $label ?>">
                  <svg class="icons" aria-hidden="true"><use href="/icons.svg#play"/></svg><span class="button-text">Play</span>
                </button></td>
              </tr>
            <?php endforeach; ?>
          <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </div>

  <?php foreach (['modules', 'drag', 'audio', 'guitar_sound', 'synthesizer'] as $script): ?>
    <script src="/js/<?= $script ?>.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $script . '.js') ?>"></script>
  <?php endforeach; ?>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/beta_footer.php'; ?>
</body>
</html>
