<?php
function addHelpSectionLinks(string $content): string {
    // Help fragments use one top-level feature row per entry.
    $rows = preg_split('~(?=<div class="feature-row[ "])~', $content);
    if (!isset($rows[1]) || !preg_match('~<h1\b[^>]*>General</h1>~', $rows[1])) return $content;

    $links = [];
    $usedIds = [];
    foreach ($rows as $index => $row) {
        if (!preg_match('~^<div class="feature-row ([^"]*)"([^>]*)>~', $row, $opening)
            || !in_array('module', preg_split('~\s+~', $opening[1]), true)
            || preg_match('~\s+hidden(?:\s|=|$)~i', $opening[2])
            || !preg_match('~<h1\b[^>]*>(.*?)</h1>~s', $row, $heading)) continue;

        $label = preg_replace('~<span class="object">.*?</span>~s', '', $heading[1]);
        $label = trim(html_entity_decode(strip_tags($label), ENT_QUOTES, 'UTF-8'));
        if ($label === '') continue;
        $slug = trim(preg_replace('~[^a-z0-9]+~', '-', strtolower($label)), '-');
        $base = 'help-section-' . ($slug !== '' ? $slug : 'entry');
        $id = $base;
        for ($suffix = 2; isset($usedIds[$id]); $suffix++) $id = "$base-$suffix";
        $usedIds[$id] = true;

        preg_match('~<svg class="standard-image-help"[^>]*>\s*<use\b[^>]*\bhref="(/icons\.svg(?:\?v=\d+)?#[a-z0-9_]+)"~i', $row, $icon);
        $iconHref = $icon[1] ?? '/icons.svg#asterisk';

        $rows[$index] = substr_replace($row, ' id="' . $id . '" tabindex="-1"', strlen($opening[0]) - 1, 0);
        $links[] = '<a href="#' . $id . '"><svg class="icons" aria-hidden="true" focusable="false"><use href="'
            . $iconHref . '"></use></svg>' . htmlspecialchars($label, ENT_QUOTES, 'UTF-8') . '</a>';
    }
    if (!$links) return $content;

    $rows[1] .= '<nav class="help-section-links border" aria-label="Sections">'
        . implode('', $links) . '</nav>' . "\n";
    return implode('', $rows);
}
