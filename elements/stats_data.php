<?php
// Read only the aggregate sections of the host's existing AWStats HTTPS reports.
// Never publish source files, host addresses, referrers or arbitrary query paths.

function readPekosoftStatsMonth(string $file, string $month): ?array
{
    $handle = @fopen($file, 'rb');
    if (!$handle) return null;

    $section = '';
    $general = [];
    $pages = 0;
    $days = [];
    $endedGeneral = false;
    $endedDay = false;
    try {
        while (($line = fgets($handle, 4096)) !== false) {
            $line = trim($line);
            if ($line === 'END_GENERAL') {
                $endedGeneral = true;
                $section = '';
            } elseif ($line === 'END_DAY') {
                $endedDay = true;
                $section = '';
            } elseif (preg_match('/^BEGIN_(GENERAL|DAY)\s+\d+$/D', $line, $match)) {
                $section = $match[1];
            } elseif ($section === 'GENERAL' && preg_match('/^(TotalUnique|TotalVisits)\s+(\d{1,12})$/D', $line, $match)) {
                $general[$match[1]] = (int)$match[2];
            } elseif ($section === 'GENERAL' && preg_match('/^LastUpdate\s+(\d{14})(?:\s|$)/D', $line, $match)) {
                $general['updated'] = $match[1];
            } elseif ($section === 'DAY' && preg_match('/^(\d{8})\s+(\d{1,12})\s+\d+\s+\d+\s+\d+(?:\s|$)/D', $line, $match)) {
                if (substr($match[1], 0, 6) !== str_replace('-', '', $month) || isset($days[$match[1]])) return null;
                $days[$match[1]] = true;
                $pages += (int)$match[2];
            }
            if ($endedGeneral && $endedDay) break;
        }
    } finally {
        fclose($handle);
    }
    if (!$endedGeneral || !$endedDay || !isset($general['TotalUnique'], $general['TotalVisits'], $general['updated'])) return null;
    $updated = DateTimeImmutable::createFromFormat('!YmdHis', $general['updated']);
    if (!$updated || $updated->format('YmdHis') !== $general['updated']) return null;
    return [
        'month' => $month,
        'unique' => $general['TotalUnique'],
        'visits' => $general['TotalVisits'],
        'pages' => $pages,
        'updated' => $updated->format('Y-m-d H:i'),
    ];
}

function readPekosoftStats(string $directory): array
{
    $directory = @realpath($directory);
    if (!$directory || !is_dir($directory)) return [];
    $sources = ['current' => 'peko.net', 'archive' => 'flamencopeko.net'];
    $months = [];
    foreach ($sources as $source => $domain) {
        $files = @glob($directory . '/awstats*.pekosoft.net.' . $domain . '.txt') ?: [];
        foreach ($files as $file) {
            $pattern = '/^awstats(0[1-9]|1[0-2])(20\d{2})\.pekosoft\.net\.' . preg_quote($domain, '/') . '\.txt$/D';
            if (!preg_match($pattern, basename($file), $match)) continue;
            if (is_link($file) || !is_file($file)) continue;
            $month = $match[2] . '-' . $match[1];
            if ($month > gmdate('Y-m')) continue;
            $row = readPekosoftStatsMonth($file, $month);
            if ($row !== null) $months[$month][$source] = $row;
        }
    }
    krsort($months, SORT_STRING);
    $result = [];
    foreach ($months as $reports) {
        // Keep both reports when the hosting configuration changed mid-month.
        // Unique visitors cannot safely be summed across separate reports.
        foreach ($sources as $source => $domain) {
            if (!isset($reports[$source])) continue;
            $row = $reports[$source];
            if (count($reports) > 1) $row['split'] = $source;
            $result[] = $row;
        }
    }
    return $result;
}
