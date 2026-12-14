<!DOCTYPE html>
<html lang="en">

<head>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php"); ?>
  <?php
  $release = "beta";
  $releaseName = "Beta";
  $releasePage = "";
  ?>
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body class="index-page beta-page">
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <div class="releases">
    <div class="item">
      <a href="/audio_calculator" title="Audio Calculator">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#audio_calculator" /></svg>
        <h1>Audio Calculator</h1>
      </a>
      <p>For calculating audio values.</p>
    </div>
    <div class="item">
      <a href="/audio_player" title="Audio Player">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#player" /></svg>
        <h1>Audio Player</h1>
      </a>
      <p>For playing, recording and editing audio.</p>
    </div>
    <div class="item">
      <a href="/bpm_circle" title="BPM Circle">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#bpm_circle" /></svg>
        <h1>BPM Circle</h1>
      </a>
      <p>For visualizing note values.</p>
    </div>
    <div class="item">
      <a href="/bpm_curve" title="BPM Curve">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#bpm_curve" /></svg>
        <h1>BPM Curve</h1>
      </a>
      <p>For creating tempo curves.</p>
    </div>
    <div class="item">
      <a href="/circle_of_fifths" title="Circle Of Fifths">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#circle_of_fifths" /></svg>
        <h1>Circle Of Fifths</h1>
      </a>
      <p>For exploring harmony.</p>
    </div>
    <div class="item">
      <a href="/clock" title="Clock">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#clock" /></svg>
        <h1>Clock</h1>
      </a>
      <p>For viewing local time and date.</p>
    </div>
    <div class="item">
      <a href="/drum_machine" title="Drum Machine">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#drum_machine" /></svg>
        <h1>Drum Machine</h1>
      </a>
      <p>For making beats.</p>
    </div>
    <div class="item">
      <a href="/guitar" title="Guitar">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#guitar" /></svg>
        <h1>Guitar</h1>
      </a>
      <p>For playing guitar.</p>
    </div>
    <div class="item">
      <a href="/icons" title="Icons">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#icons" /></svg>
        <h1>Icons</h1>
      </a>
      <p>For previewing and editing icons.</p>
    </div>
    <div class="item">
      <a href="/notepad" title="Notepad">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#notepad" /></svg>
        <h1>Notepad</h1>
      </a>
      <p>For writing notes.</p>
    </div>
    <div class="item">
      <a href="/piano" title="Piano">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#piano" /></svg>
        <h1>Piano</h1>
      </a>
      <p>For playing piano.</p>
    </div>
    <div class="item">
      <a href="/reference" title="Reference">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#reference" /></svg>
        <h1>Reference</h1>
      </a>
      <p>For looking up musical references.</p>
    </div>
    <div class="item">
      <a href="/speech" title="Speech">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#speech" /></svg>
        <h1>Speech</h1>
      </a>
      <p>For turning text into speech.</p>
    </div>
    <div class="item">
      <a href="/system" title="System">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#system" /></svg>
        <h1>System</h1>
      </a>
      <p>For viewing computer specs.</p>
    </div>
    <div class="item">
      <a href="/tuner" title="Tuner">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#tuner" /></svg>
        <h1>Tuner</h1>
      </a>
      <p>For tuning instruments.</p>
    </div>
    <div class="item">
      <a href="/video_player" title="Video Player">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#film" /></svg>
        <h1>Video Player</h1>
      </a>
      <p>For playing, recording and editing video.</p>
    </div>
    <div class="item">
      <a href="/visualizer" title="Visualizer">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#visualizer" /></svg>
        <h1>Visualizer</h1>
      </a>
      <p>For visualizing tempo.</p>
    </div>
    <div class="empty-card" aria-hidden="true"></div>
    <div class="empty-card" aria-hidden="true"></div>
    <div class="empty-card" aria-hidden="true"></div>
  </div>

  <div class="index-site-info">
    <div class="index-pekosoft-logo">
      <a href="/" title="Pekosoft">
        <svg class="assets" viewBox="0 0 512 101.87" role="img" aria-label="Pekosoft"><use href="/assets.svg#logo" /></svg>
      </a>
    </div>
    <div class="content-frame">Tests and ideas - not for real use.</div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
