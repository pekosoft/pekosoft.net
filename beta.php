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

  <section class="standard site-intro-frame">
    <p class="site-intro">Pekosoft Beta is free online audio tools. Have fun with <a href="/audio_player">Audio Player</a>, <a href="/bpm_curve">BPM Curve</a>, <a href="/drum_machine">Drum Machine</a> and <a href="/guitar">Guitar</a>. Not ready for real use!</p>
  </section>

  <div class="standard border index-demo">
    <iframe src="/demo?embedded=1&amp;variant=beta" title="Pekosoft Beta demo" allowfullscreen></iframe>
  </div>

  <div class="releases">
    <?php foreach (require __DIR__ . '/elements/beta_tools.php' as [$slug, $title, $icon, $description]): ?>
    <div class="item">
      <a href="/<?= $slug ?>" title="<?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?>">
        <svg class="large-icon" aria-hidden="true"><use href="/icons.svg#<?= $icon ?>" /></svg>
        <h1><?= htmlspecialchars($title, ENT_QUOTES, 'UTF-8') ?></h1>
      </a>
      <p><?= htmlspecialchars($description, ENT_QUOTES, 'UTF-8') ?></p>
    </div>
    <?php endforeach; ?>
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
