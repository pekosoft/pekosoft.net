<!DOCTYPE html>
<html lang="en">
<head>
  <?php
  require $_SERVER['DOCUMENT_ROOT'] . '/elements/head.php';
  $release = "speech";
  $releaseName = "Speech";
  $releasePage = "";
  $availableModules = ["tool", "controls", "playlist"];
  $speechButton = static function ($id, $label, $icon, $title, $extra = '') {
    $stateClass = str_contains(' ' . $extra . ' ', ' disabled ') ? ' grey' : '';
    echo '<button type="button" id="speech-' . $id . '" class="square' . $stateClass . '" title="' . $title . '" ' . $extra . '>'
      . '<svg class="icons" aria-hidden="true"><use href="/icons.svg#' . $icon . '"></use></svg>'
      . '<span class="button-text">' . $label . '</span></button>';
  };
  ?>
  <link rel="stylesheet" href="/css/recording_playlist.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/recording_playlist.css') ?>">
  <link rel="stylesheet" href="/css/speech.css?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/speech.css') ?>">
</head>
<body class="speech-page">
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/toc.php'; ?>

  <div id="tool-container" class="container">
    <div class="module-body standard border speech-editor">
      <div id="speech-highlight" aria-hidden="true" hidden></div>
      <textarea id="speech-text" aria-label="Text to speak" placeholder="Type or paste text to speak." spellcheck="true"></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <?php
      $speechButton('paste', 'Paste', 'paste', 'Paste text');
      $speechButton('copy', 'Copy', 'copy', 'Copy text');
      $speechButton('clear', 'Clear', 'delete', 'Clear text');
      $speechButton('dictate', 'Dictate', 'mic', 'Start dictation using the microphone', 'aria-pressed="false" data-help-entry="Dictate"');
      $speechButton('multicolor', 'Multicolor', 'alpha', 'Toggle spoken text highlighting', 'aria-pressed="false"');
      ?>
    </div>
  </div>

  <div id="controls-container" class="container">
    <div class="module-body controls border">
      <div class="controls-buttons wrapper">
        <?php
        $speechButton('play', 'Play', 'play', 'Play or pause speech', 'disabled aria-label="Play" aria-pressed="false"');
        $speechButton('stop', 'Stop', 'stop', 'Stop speech', 'disabled');
        $speechButton('loop', 'Loop', 'loop', 'Repeat spoken text', 'aria-pressed="false"');
        $speechButton('preview', 'Preview', 'speech', 'Play or stop voice preview', 'disabled aria-label="Preview voice" aria-pressed="false" data-status-label="Preview voice" data-help-entry="Preview voice"');
        $speechButton('set', 'Set', 'check', 'Set voice, speed and pitch for Panel and Notepad', 'disabled');
        $speechButton('add-controls', 'Add', 'plus', 'Add speech to playlist', 'disabled');
        $speechButton('reset', 'Reset', 'reset', 'Reset to default');
        ?>
      </div>
      <div class="controls-values wrapper speech-wide-field">
        <div class="pair"><label for="speech-voice" title="English voice">Voice:</label><select id="speech-voice" disabled><option>Loading voices…</option></select></div>
      </div>
      <div class="controls-values wrapper speech-number-fields">
        <?php foreach ([
          ['speed', 'Speed', 'Speech speed', 0.5, 2, 0.05, 1],
          ['pitch', 'Pitch', 'Speech pitch', 0, 2, 0.05, 1],
          ['volume', 'Volume', 'Set volume', 0, 100, 1, 100],
        ] as [$id, $label, $tooltip, $min, $max, $step, $default]): ?>
          <div class="pair"><label for="speech-<?= $id ?>" title="<?= $tooltip ?>"><?= $label ?>:</label><input type="number" id="speech-<?= $id ?>" min="<?= $min ?>" max="<?= $max ?>" step="<?= $step ?>" value="<?= $default ?>"<?= $id === 'volume' ? ' data-range-value="volume-slider" data-help-kind="slider"' : '' ?>></div>
        <?php endforeach; ?>
      </div>
      <div class="controls-values wrapper speech-wide-field">
        <div class="pair"><label for="speech-name" title="Name the playlist entry">Name:</label><input id="speech-name" type="text" maxlength="120" autocomplete="off"></div>
      </div>
      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="speech-volume-decrease" class="square icon-only colored" type="button" title="Decrease volume" aria-label="Decrease volume" data-help-entry="Volume">
              <svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_left"></use></svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" step="1" value="100" aria-label="Volume">
            <button id="speech-volume-increase" class="square icon-only colored" type="button" title="Increase volume" aria-label="Increase volume" data-help-entry="Volume">
              <svg class="icons" aria-hidden="true"><use href="/icons.svg#chevron_right"></use></svg>
            </button>
          </div>
        </div>
      </div>
      <div class="controls-knobs wrapper">
        <div class="controls-knob">
          <button class="knob-control" type="button" id="speech-voice-knob" title="English voice" role="slider" aria-label="Voice" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" data-help-entry="Voice" data-help-kind="menu" disabled></button><span title="English voice">Voice</span>
        </div>
        <?php foreach (['speed' => ['Speed', 'Speech speed'], 'pitch' => ['Pitch', 'Speech pitch']] as $id => [$label, $tooltip]): ?>
          <div class="controls-knob"><button class="knob-control" type="button" id="speech-<?= $id ?>-knob" title="<?= $tooltip ?>" aria-label="<?= $label ?>" data-help-entry="<?= $label ?>" data-help-kind="field"></button><span title="<?= $tooltip ?>"><?= $label ?></span></div>
        <?php endforeach; ?>
      </div>
      <p id="speech-online" class="speech-note" hidden>Online voices may send the text you play to the voice provider. Pekosoft doesn’t receive it.</p>
      <p id="speech-status" class="speech-note" role="status" aria-live="polite" hidden></p>
    </div>
    <div class="module-footer wrapper colored"></div>
  </div>

  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <div class="playlist-table scrollable table-uses-module-frame">
        <table data-play-after-index class="recording-playlist-data speech-playlist-data" data-view-key="speech.playlist_table_view" data-view-button="speech-view" data-grid-heading="Name" data-column-menu="speech.playlist">
          <thead><tr>
            <th class="recording-col-index" title="Playlist index" data-column-icon="hash" data-column-base-width="48" data-column-width-key="Number (index)" data-column-name="Index">#</th>
            <th title="Play saved speech" data-column-icon="play" data-compact-column><span class="compact-column-label">Play</span></th>
            <th class="recording-col-name" title="Entry name" data-column-icon="text" data-column-fill>Name</th>
            <th class="speech-col-voice" title="Voice" data-column-icon="speech">Voice</th>
            <th class="speech-col-words" title="Word count" data-column-icon="text">Words</th>
            <th class="recording-col-added" title="Date and time added to playlist" data-column-icon="calendar">Added</th>
            <th title="Open saved speech" data-column-icon="open" data-compact-column><span class="compact-column-label">Open</span></th>
            <th title="Remove saved speech" data-column-icon="delete" data-compact-column><span class="compact-column-label">Remove</span></th>
          </tr></thead>
          <tbody id="speech-entries"></tbody>
          <tfoot>
            <tr><td colspan="8">
              <span class="recording-playlist-summary">Entries: <span id="speech-entry-count">0</span></span>
              <span class="recording-playlist-summary">Total words: <span id="speech-word-count">0</span></span>
            </td></tr>
          </tfoot>
        </table>
        <p id="speech-playlist-empty" class="speech-note">No saved speech.</p>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <?php
      $speechButton('view', 'View', 'view_table', 'Table view. Switch to Grid view.', 'aria-pressed="false" data-help-release="index" data-help-entry="Table view"');
      $speechButton('add', 'Add', 'plus', 'Add speech to playlist', 'disabled');
      $speechButton('save', 'Save', 'download', 'Save changes to entry', 'disabled');
      $speechButton('up', 'Move up', 'arrow_up', 'Move selected entry up', 'disabled');
      $speechButton('down', 'Move down', 'arrow_down', 'Move selected entry down', 'disabled');
      ?>
    </div>
  </div>

  <script src="/js/modules.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js') ?>"></script>
  <script src="/js/drag.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js') ?>"></script>
  <script src="/js/recording_playlist_store.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/recording_playlist_store.js') ?>"></script>
  <script src="/js/text_dictation.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/text_dictation.js') ?>"></script>
  <script src="/js/speech.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/speech.js') ?>"></script>
  <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/beta_footer.php'; ?>
</body>
</html>
