<?php
function toolShortcutConfig(string $release): array {
    static $config = null;
    if ($config === null) {
        $config = json_decode(file_get_contents(__DIR__ . '/../data/tool_shortcuts.json'), true) ?? [];
    }
    return $config[$release] ?? [];
}

function siteShortcutConfig(): array {
    static $config = null;
    if ($config === null) {
        $config = json_decode(file_get_contents(__DIR__ . '/../data/site_shortcuts.json'), true) ?? [];
    }
    return $config;
}

function annotateToolShortcutHelp(string $release, string $content): string {
    $config = toolShortcutConfig($release);
    $entries = [];
    $link = static function (array $locations, array $keys, string $action) use (&$entries): void {
        foreach ($locations as $location) {
            $parts = explode('|', $location);
            if (count($parts) === 2) $parts[] = 'button';
            foreach ($keys as $key) {
                $entries[implode('|', $parts)][$key] = $action;
            }
        }
    };
    foreach ($config['bindings'] ?? [] as [$key, $target, $action, $locations]) {
        $link($locations, [$key], $action);
    }
    foreach ($config['legacy'] ?? [] as $entry) {
        $link($entry[3] ?? [], $entry[0], $entry[1]);
    }
    if (!$entries) return $content;

    $module = '';
    $clean = static fn ($text) => html_entity_decode(trim(strip_tags($text)), ENT_QUOTES, 'UTF-8');
    $escape = static fn ($value) => htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    // Annotate only recognized headings. A sibling keeps their contextual Help names unchanged.
    return preg_replace_callback('~<h1\b([^>]*)>(.*?)</h1>~is', static function ($heading) use (&$module, &$entries, $clean, $escape) {
        $kindPattern = '~<span\b[^>]*class="object"[^>]*>(.*?)</span>~is';
        preg_match($kindPattern, $heading[2], $kind);
        $name = $clean(preg_replace($kindPattern, '', $heading[2]));
        $kind = isset($kind[1]) ? $clean($kind[1]) : '';
        if ($kind === 'module') $module = $name;
        if (preg_match('~\bdata-shortcut-help="([^"]+)"~i', $heading[1], $alias)) $name = $clean($alias[1]);
        $location = "$module|$name|$kind";
        if (!isset($entries[$location])) return $heading[0];

        $keys = $entries[$location];
        unset($entries[$location]);
        $badges = '';
        foreach ($keys as $key => $action) {
            $badges .= '<kbd title="' . $escape($action) . '">' . $escape($key) . '</kbd>';
        }
        return '<div class="help-shortcut-heading">' . $heading[0] . '<span class="help-shortcut-keycaps">' . $badges . '</span><br class="help-shortcut-break"></div>';
    }, $content) ?? $content;
}

function renderToolShortcutHelp(string $release): void {
    $config = toolShortcutConfig($release);
    if (!$config) return;
    $escape = static fn ($value) => htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    $listed = [];
    ?>
    <div class="feature-row border">
      <svg class="standard-image-help" aria-hidden="true"><use href="/icons.svg?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg') ?>#keyboard" /></svg>
      <div class="justify">
        <h1>Keyboard shortcuts</h1>
        <p>Tab to or click inside a tool module, away from text and number fields, to use these shortcuts. For Guides, Rulers and Bright shortcuts, focus the module you want to change. A shortcut only runs when its control is available. Turn off Shortcuts in Settings to disable them.</p>
        <ul class="tool-shortcut-list" role="list">
          <?php foreach ($config['bindings'] as [$key, $target, $action]):
            $entry = "$key|$action";
            if (isset($listed[$entry])) continue;
            $listed[$entry] = true;
          ?>
            <li><kbd><?= $escape($key) ?></kbd> <?= $escape($action) ?></li>
          <?php endforeach; ?>
        </ul>
        <?php if (!empty($config['legacy'])): ?>
          <p><?= $release === 'drum_machine' ? 'Existing performance keys also work outside the module when you are not editing a field. Shortcuts in Settings controls these keys too.' : 'Existing editor shortcuts work outside text fields and are not changed by Settings Shortcuts.' ?></p>
          <ul class="tool-shortcut-list" role="list">
            <?php foreach ($config['legacy'] as [$keys, $action]): ?>
              <li><?= implode(' or ', array_map(static fn ($key) => '<kbd>' . $escape($key) . '</kbd>', $keys)) ?> <?= $escape($action) ?></li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
    </div>
    <?php
}
