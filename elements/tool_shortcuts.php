<?php
function toolShortcutConfig(string $release): array {
    static $config = null;
    if ($config === null) {
        $config = json_decode(file_get_contents(__DIR__ . '/../data/tool_shortcuts.json'), true) ?? [];
    }
    return $config[$release] ?? [];
}

function renderToolShortcutHelp(string $release): void {
    $config = toolShortcutConfig($release);
    if (!$config) return;
    $escape = static fn ($value) => htmlspecialchars($value, ENT_QUOTES, 'UTF-8');
    ?>
    <div class="feature-row border">
      <svg class="standard-image-help" aria-hidden="true"><use href="/icons.svg#asterisk" /></svg>
      <div class="justify">
        <h1>Keyboard shortcuts</h1>
        <p>Tab to or click inside a tool module, away from text and number fields, to use these shortcuts. A shortcut only runs when its control is available. Turn off Shortcuts in Settings to disable them.</p>
        <ul class="tool-shortcut-list">
          <?php foreach ($config['bindings'] as [$key, $target, $action]): ?>
            <li><kbd><?= $escape($key) ?></kbd> <?= $escape($action) ?></li>
          <?php endforeach; ?>
        </ul>
        <?php if (!empty($config['legacy'])): ?>
          <p><?= $release === 'drum_machine' ? 'Existing performance keys also work outside the module when you are not editing a field. Shortcuts in Settings controls these keys too.' : 'Existing editor shortcuts work outside text fields and are not changed by Settings Shortcuts.' ?></p>
          <ul class="tool-shortcut-list">
            <?php foreach ($config['legacy'] as [$keys, $action]): ?>
              <li><?= implode(' or ', array_map(static fn ($key) => '<kbd>' . $escape($key) . '</kbd>', $keys)) ?> <?= $escape($action) ?></li>
            <?php endforeach; ?>
          </ul>
        <?php endif; ?>
      </div>
    </div>
    <?php
}
