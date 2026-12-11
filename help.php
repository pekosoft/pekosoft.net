<?php
if (isset($_GET['t']) && !is_string($_GET['t'])) {
  http_response_code(400);
  exit('Invalid release parameter.');
}
$requestedRelease = isset($_GET['t']) ? basename($_GET['t']) : '';
if ($requestedRelease === 'contact') {
  header('Location: /help?t=index&e=contact&k=button', true, 302);
  exit;
}
if ($requestedRelease === 'settings') {
  require($_SERVER['DOCUMENT_ROOT'] . '/404.php');
  exit;
}
if ($requestedRelease !== '' && !is_file($_SERVER['DOCUMENT_ROOT'] . "/help/$requestedRelease.php")) {
  require($_SERVER['DOCUMENT_ROOT'] . '/404.php');
  exit;
}
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/release_type.php");
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/help_sections.php");
  $release = isset($_GET['t']) ? $requestedRelease : 'default';
  $filePath = $_SERVER['DOCUMENT_ROOT'] . "/help/" . $release . ".php";
  $hasHelpFile = file_exists($filePath);
  $releaseName = $hasHelpFile ? getReleaseTitle($release) : 'Help';
  $releasePage = $hasHelpFile ? 'Help' : '';
  $footerPath = isBetaRelease($release) ? "/elements/beta_footer.php" : "/elements/footer.php";
  ?>
  
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <div class="three-columns-container">
    <div class="three-columns column-sides column-left hide-on-medium-screen">
      <svg class="speaker" viewBox="0 0 256 512" role="img">
        <use href="/assets.svg#speaker" />
      </svg>
    </div>

    <div class="three-columns column-middle justify">
      <?php
      if ($hasHelpFile) {
        ob_start();
        include($filePath);
        echo addHelpSectionLinks(annotateToolShortcutHelp($release, ob_get_clean()));
        renderToolShortcutHelp($release);
      } else {
        echo "<div class='feature-row border'><div class='justify help-not-found'><h1>Help file not found</h1>This Help entry is not available.</div></div>";
      }
      ?>
    </div>

    <div class="three-columns column-sides column-right hide-on-medium-screen">
      <svg class="speaker" viewBox="0 0 256 512" role="img">
        <use href="/assets.svg#speaker" />
      </svg>
    </div>

  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . $footerPath); ?>
</body>

</html>
