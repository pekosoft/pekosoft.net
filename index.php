<?php
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (!in_array($requestPath, ['/', '/index.php'], true)) {
  require($_SERVER['DOCUMENT_ROOT'] . '/404.php');
  exit;
}
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "index";
  $releaseName = "Pekosoft";
  $releasePage = "";
  ?>
  <meta name="keywords" content="Pekosoft, BPM, BPM software, audio software, audio web apps, audio web tools, free online audio tools">
  <meta name="description" content="Free online audio tools.">
</head>

<body class="index-page">
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <section class="standard site-intro-frame">
    <p class="site-intro">Pekosoft is free online audio tools. Have fun with <a href="/metronome">Metronome</a>, <a href="/bpm_calculator">BPM Calculator</a>, <a href="/tap_pad">Tap Pad</a> and <a href="/turntable">Turntable</a>. Fast, responsive and straightforward to use.</p>
  </section>

  <div class="standard border index-demo">
    <iframe src="/demo?embedded=1" title="Pekosoft demo" allowfullscreen></iframe>
  </div>

  <div class="releases">

    <?php
    $officialTools = [
      ['metronome', 'Metronome', 'metronome', 'For keeping time.'],
      ['bpm_calculator', 'BPM Calculator', 'bpm_calculator', 'For tempo calculations.'],
      ['tap_pad', 'Tap Pad', 'tap_pad', 'For tapping tempo.'],
      ['turntable', 'Turntable', 'turntable', 'For visualizing RPM.'],
    ];
    foreach ($officialTools as [$slug, $title, $icon, $description]) {
      require __DIR__ . '/elements/tool_card.php';
    }
    ?>
    <div class="empty-card" aria-hidden="true"></div>
    <div class="empty-card" aria-hidden="true"></div>
    <div class="empty-card" aria-hidden="true"></div>

  </div>

  <div class="index-site-info border">
    <div class="index-socials">
      <a href="https://github.com/pekosoft" title="GitHub">
        <svg class="icons" role="img" aria-label="GitHub"><use href="/icons.svg#github"></use></svg>
      </a>
      <a href="https://facebook.com/pekosoft" title="Facebook">
        <svg class="icons" role="img" aria-label="Facebook"><use href="/icons.svg#facebook"></use></svg>
      </a>
      <a href="https://instagram.com/pekosoft" title="Instagram">
        <svg class="icons" role="img" aria-label="Instagram"><use href="/icons.svg#instagram"></use></svg>
      </a>
    </div>

    <div>Copyright &copy; <a href="https://pekosoft.net">Pekosoft</a>. All rights reserved.</div>
    <div>Produced at <a href="https://focusstudios.no">Focus Studios</a> by <a href="https://peko.net">Ole Peko Sørensen</a>.</div>

    <div class="index-focus">
      <a href="https://focusstudios.no" title="Focus Studios" aria-label="Focus Studios">
        <svg viewBox="0 0 512 136.262" role="img" aria-label="Focus Studios" class="assets">
          <use href="/assets.svg#focus-studios"></use>
        </svg>
      </a>
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/footer.php"); ?>
</body>

</html>
