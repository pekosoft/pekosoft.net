<?php
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (!in_array($requestPath, ['/updates', '/updates.php'], true)) {
  require($_SERVER['DOCUMENT_ROOT'] . '/404.php');
  exit;
}
?>
<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  $release = 'updates';
  $releaseName = 'Updates';
  $releasePage = '';
  $hideReleaseMenu = true;
  require($_SERVER['DOCUMENT_ROOT'] . '/elements/head.php');
  ?>
  <meta name="description" content="Pekosoft update history.">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . '/elements/toc.php'); ?>

  <div id="updates" class="standard padded border" aria-live="polite">
    <div id="updates-pagination" aria-label="Updates pagination">
      <button id="updates-previous-button" class="square icon-only" title="Previous updates" aria-label="Previous updates" data-help-release="index" data-help-entry="Updates" disabled>
        <svg class="icons" role="img"><use href="/icons.svg#arrow_left"></use></svg>
      </button>
      <span id="updates-page">Page 1</span>
      <button id="updates-next-button" class="square icon-only" title="Next updates" aria-label="Next updates" data-help-release="index" data-help-entry="Updates" disabled>
        <svg class="icons" role="img"><use href="/icons.svg#arrow_right"></use></svg>
      </button>
    </div>
    <div class="scrollable">
      <table id="updates-table" class="over scrollable-table">
        <thead>
          <tr>
            <th class="updates-col-title" scope="col" title="Update title" data-column-fill>Title</th>
            <th class="updates-col-date" scope="col" title="Update time">Date</th>
            <th class="updates-col-number" scope="col" title="Update number" data-column-base-width="112" data-column-width-key="Number (index)">Number</th>
            <th class="updates-col-commit" scope="col" title="Git commit">Commit</th>
          </tr>
        </thead>
        <tbody id="updates-runs">
          <tr><td colspan="4">Loading</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <?php require($_SERVER['DOCUMENT_ROOT'] . '/elements/footer.php'); ?>
  <script src="/js/updates_page.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/updates_page.js'); ?>"></script>
</body>

</html>
