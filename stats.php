<?php
$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
if (!in_array($requestPath, ['/stats', '/stats.php'], true)) {
  require($_SERVER['DOCUMENT_ROOT'] . '/404.php');
  exit;
}
require __DIR__ . '/elements/stats_data.php';
// The hosting account keeps reports outside the public document root.
$months = readPekosoftStats(dirname(__DIR__) . '/tmp/awstats/ssl');
$latest = $months[0] ?? null;
$hasSplit = count(array_filter($months, static fn($month) => isset($month['split']))) > 0;
$metrics = ['unique' => 'Visitors', 'visits' => 'Visits', 'pages' => 'Pages'];
$metricHelp = [
  'unique' => ['Estimated unique visitors during the month, based on IP addresses.', 'Visitors: Estimated unique IPs.'],
  'visits' => ['Number of sessions during the month. A returning visitor may create another visit.', 'Visits: Total sessions.'],
  'pages' => ['Number of page views during the month, including repeated views.', 'Pages: Total page views.'],
  'month' => ['Month covered by the AWStats report.', 'Month: Report period.'],
];
function statsHelpAttributes(array $help): string {
  return 'title="' . htmlspecialchars($help[0], ENT_QUOTES, 'UTF-8')
    . '" data-status-label="' . htmlspecialchars($help[1], ENT_QUOTES, 'UTF-8')
    . '" data-help-release="index" data-help-entry="Stats" data-help-kind="button"';
}
$maxima = [];
foreach ($metrics as $key => $label) {
  $maxima[$key] = $months ? max(1, ...array_column($months, $key)) : 1;
}
function statsMonthLabel(array $report): string {
  $label = date('M Y', strtotime($report['month'] . '-01'));
  return $label . (($report['split'] ?? '') === 'archive' ? '*' : (($report['split'] ?? '') === 'current' ? '†' : ''));
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  $release = 'stats';
  $releaseName = 'Stats';
  $releasePage = '';
  $hideReleaseMenu = true;
  require($_SERVER['DOCUMENT_ROOT'] . '/elements/head.php');
  ?>
  <link rel="stylesheet" href="/css/stats.css?v=<?= filemtime(__DIR__ . '/css/stats.css') ?>">
  <meta name="description" content="Monthly Pekosoft website traffic statistics.">
</head>
<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . '/elements/toc.php'); ?>
  <main id="stats" class="standard">
    <?php if ($latest): ?>
      <section class="stats-module border" aria-labelledby="stats-summary-title">
        <h2 id="stats-summary-title" class="colored stats-heading"><?= statsMonthLabel($latest) ?><?= $latest['month'] === gmdate('Y-m') ? ' (so far)' : '' ?></h2>
        <div class="stats-summary">
          <?php foreach ($metrics as $key => $label): ?>
            <div class="stats-value" tabindex="0" <?= statsHelpAttributes($metricHelp[$key]) ?>><span><?= $label ?></span><strong><?= number_format($latest[$key]) ?></strong></div>
          <?php endforeach; ?>
        </div>
        <p class="stats-caption">Updated <?= htmlspecialchars($latest['updated'], ENT_QUOTES, 'UTF-8') ?> (server time)</p>
      </section>
      <section class="stats-module" aria-labelledby="stats-monthly-title">
        <h2 id="stats-monthly-title" class="colored stats-heading">Monthly history</h2>
        <div class="scrollable">
          <table id="stats-table" class="over scrollable-table" aria-label="Monthly website traffic">
            <thead><tr>
              <th scope="col" class="stats-col-month" data-column-fill tabindex="0" <?= statsHelpAttributes($metricHelp['month']) ?>>Month</th>
              <?php foreach ($metrics as $key => $label): ?>
                <th scope="col" class="stats-col-value" tabindex="0" <?= statsHelpAttributes($metricHelp[$key]) ?>><?= $label ?></th>
              <?php endforeach; ?>
            </tr></thead>
            <tbody>
              <?php foreach ($months as $month): ?>
                <tr>
                  <td><?= statsMonthLabel($month) ?></td>
                  <?php foreach ($metrics as $key => $label): ?>
                    <td class="stats-number-cell" <?= statsHelpAttributes($metricHelp[$key]) ?>><span><?= number_format($month[$key]) ?></span><span class="stats-bar" aria-hidden="true" style="--stats-bar-width:<?= round($month[$key] / $maxima[$key] * 100, 2) ?>%"></span></td>
                  <?php endforeach; ?>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
        <?php if ($hasSplit): ?>
          <p class="stats-caption border">* Archived report. † Current report. Separate reports for a migration month are shown without combining their counts because visitors may overlap.</p>
        <?php endif; ?>
      </section>
    <?php else: ?>
      <section class="stats-module border">
        <h2 class="colored stats-heading">Monthly history</h2>
        <p class="stats-caption">Statistics are not available right now.</p>
      </section>
    <?php endif; ?>
    <p class="stats-caption border">HTTPS traffic estimates from AWStats. Automated traffic and testing may affect counts. No additional tracking or personal visitor data. Includes available archived and current hosting reports.</p>
  </main>
  <?php require($_SERVER['DOCUMENT_ROOT'] . '/elements/footer.php'); ?>
</body>
</html>
