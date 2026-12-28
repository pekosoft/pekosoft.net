<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  $release = "synthesizer";
  $releaseName = "Synthesizer";
  $releasePage = "";
  $availableModules = ["tool", "controls", "timeline", "panel", "meters", "playlist"];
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
  <div id="tool-container" class="container" data-controls-knob-layout>
    <div class="module-body controls border synth-source-controls">
      <div class="controls-values wrapper">
        <div class="pair"><label for="synth-source-group" title="Sound component">Component:</label><select id="synth-source-group"></select></div>
      </div>
      <div id="synth-source-fields" class="controls-values wrapper"></div>
      <div id="synth-source-knobs" class="controls-knobs wrapper"></div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="synth-reset-component" data-help-entry="Reset component" class="square" type="button" title="Reset component" aria-label="Reset component"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reset"/></svg><span class="button-text">Reset</span></button>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <button id="synth-play" class="square" type="button" title="Play sound" aria-pressed="false">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#play"/></svg><span class="button-text">Play</span>
        </button>
        <button id="synth-stop" class="square" type="button" title="Stop playback" disabled>
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#stop"/></svg><span class="button-text">Stop</span>
        </button>
        <button id="synth-loop" class="square" type="button" title="Toggle loop" aria-label="Loop" aria-pressed="false">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#loop"/></svg><span class="button-text">Loop</span>
        </button>
        <button id="synth-sound" class="square" type="button" title="Toggle sound" aria-label="Sound" aria-pressed="true">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#sound"/></svg><span class="button-text">Sound</span>
        </button>
        <button class="square" type="button" data-synth-step="-1" title="Previous sound" aria-label="Previous sound"><svg class="icons" aria-hidden="true"><use href="/icons.svg#skip_prev"/></svg><span class="button-text">Prev</span></button>
        <button class="square" type="button" data-synth-step="1" title="Next sound" aria-label="Next sound"><svg class="icons" aria-hidden="true"><use href="/icons.svg#skip_next"/></svg><span class="button-text">Next</span></button>
        <button id="synth-reset" data-help-entry="Reset sound" class="square" type="button" title="Reset sound parameters">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#reset"/></svg><span class="button-text">Reset</span>
        </button>
      </div>
      <div class="controls-values wrapper">
        <?php foreach ($parameters as [$id, $label, $title, $min, $max, $step, $value, $unit]): ?>
          <div class="pair">
            <label for="synth-<?= $id ?>" title="<?= $title ?>"><?= $label ?>:</label>
            <input id="synth-<?= $id ?>" data-synth-param="<?= $id ?>" data-unit="<?= $unit ?>" type="number"
              min="<?= $min ?>" max="<?= $max ?>" step="<?= $step ?>" value="<?= $value ?>">
          </div>
        <?php endforeach; ?>
      </div>
      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="synth-volume-down" data-help-entry="Playback volume" class="square icon-only colored" type="button" title="Decrease playback volume" aria-label="Decrease playback volume"><svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_left"/></svg></button>
            <input type="range" id="volume-slider" min="0" max="100" value="100" aria-label="Playback volume" data-help-entry="Playback volume">
            <button id="synth-volume-up" data-help-entry="Playback volume" class="square icon-only colored" type="button" title="Increase playback volume" aria-label="Increase playback volume"><svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_right"/></svg></button>
          </div>
        </div>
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
      <div class="timeline-ruler-layout">
        <div class="timeline-ruler-corner" aria-hidden="true"><svg id="synth-ruler-corner"></svg></div>
        <div class="timeline-horizontal-ruler" aria-hidden="true"><svg id="synth-time-ruler"></svg></div>
        <div class="timeline-vertical-ruler" aria-hidden="true"><svg id="synth-level-ruler"></svg></div>
        <div class="timeline-scroll synth-waveform-plot">
          <canvas id="synth-waveform" role="img" aria-label="Final mix and individual sound source waveforms"></canvas>
          <div id="synth-track-targets" role="group" aria-label="Timeline track selection"></div>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="synth-guides" class="square" type="button" title="Toggle guides" aria-label="Guides" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#guides"/></svg><span class="button-text">Guides</span></button>
      <button id="synth-rulers" class="square" type="button" title="Toggle rulers" aria-label="Rulers" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#ruler"/></svg><span class="button-text">Rulers</span></button>
      <button id="timeline-bright-button" data-shared-timeline-bright class="square" type="button" title="Toggle brightness" aria-label="Bright" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#sun"/></svg><span class="button-text">Bright</span></button>
      <button id="synth-multicolor" class="square" type="button" title="Toggle multi-color waveform" aria-label="Multicolor" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg#alpha"/></svg><span class="button-text">Multicolor</span></button>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <textarea id="synth-panel" class="info-text" readonly aria-label="Sound and waveform values"></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="synth-copy" class="square" type="button" title="Copy sound details"><svg class="icons" aria-hidden="true"><use href="/icons.svg#copy"/></svg><span class="button-text">Copy</span></button>
    </div>
  </div>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/meters.php'; ?>

  <div id="playlist-container" class="container">
    <div class="module-body border">
      <div class="playlist-table scrollable table-uses-module-frame" tabindex="0" role="region" aria-label="Synthesizer playlist">
        <table class="synth-playlist" aria-label="Synthesizer sounds" data-view-key="synthesizer.playlist_view" data-view-button="synth-playlist-view" data-grid-heading="Sound">
          <thead><tr>
            <th scope="col" class="synth-index-column" title="Sound number" data-column-base-width="48">#</th>
            <th scope="col" class="synth-play-column" title="Play sound" data-compact-column><span class="compact-column-label">Play</span></th>
            <th scope="col" class="synth-sound-column" title="Sound name" data-column-fill>Sound</th>
            <th scope="col" class="synth-group-column" title="Sound group" data-column-base-width="200">Group</th>
            <th scope="col" class="synth-wave-column" title="Waveform preview" data-column-base-width="136">Waveform</th>
          </tr></thead>
          <tbody>
            <?php $index = 0; foreach ($presets as $group => $sounds): ?>
              <?php foreach ($sounds as [$sound, $label, $length]): ?>
                <tr>
                  <td class="synth-index-column"><?= ++$index ?></td>
                  <td class="synth-play-column recording-col-play"><button type="button" class="square icon-only" data-synth-preview="<?= $sound ?>" title="Play <?= $group ?>: <?= $label ?>" aria-label="Play <?= $group ?>: <?= $label ?>">
                    <svg class="icons" aria-hidden="true"><use href="/icons.svg#play"/></svg>
                  </button></td>
                  <td class="synth-sound-column" data-card-copy-value="<?= $label ?>"><button type="button" class="synth-preset" data-synth-preset="<?= $sound ?>" data-group="<?= $group ?>" data-length="<?= $length ?>" title="<?= $label ?>" aria-pressed="false"><?= $label ?></button></td>
                  <td class="synth-group-column" title="<?= $group ?>"><?= $group ?></td>
                  <td class="synth-wave-column"><canvas data-synth-thumbnail="<?= $sound ?>" role="img" aria-label="<?= $label ?> waveform"></canvas></td>
                </tr>
              <?php endforeach; ?>
            <?php endforeach; ?>
          </tbody>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="synth-playlist-view" data-help-release="index" data-help-entry="Table view" class="square" type="button" title="Table view. Switch to Grid view." aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#view_table"/></svg><span class="button-text">View</span></button>
      <button id="synth-export-playlist" class="square" type="button" title="Export playlist" aria-label="Export playlist"><svg class="icons" aria-hidden="true"><use href="/icons.svg#download"/></svg><span class="button-text">Export</span></button>
    </div>
  </div>

  <?php foreach (['modules', 'drag', 'audio', 'guitar_sound', 'svg_timeline', 'synthesizer_graph', 'synthesizer_waveforms', 'synthesizer'] as $script): ?>
    <script src="/js/<?= $script ?>.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $script . '.js') ?>"></script>
  <?php endforeach; ?>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/beta_footer.php'; ?>
</body>
</html>
