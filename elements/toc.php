  <?php
  $releaseName = isset($releaseName) ? $releaseName : '';
  $releasePage = isset($releasePage) ? $releasePage : '';
  ?>

    <div class="top-heading colored">

  <div>
    <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/burger.php"); ?>
  </div>

  <div class="top-heading-title">
    <h1 class="release-title">
      <?php if (isset($release) && $release === 'index'): ?>
        <a href="/" aria-label="Pekosoft home">
          <svg class="assets" viewBox="0 0 512 101.87" role="img" aria-label="Pekosoft"><use href="/assets.svg#logo" /></svg>
        </a>
      <?php else: ?>
        <?php echo $releaseName; ?><?php if ($releasePage !== ''): ?> <span><?php echo $releasePage; ?></span><?php endif; ?>
      <?php endif; ?>
    </h1>
  </div>

  <div id="settings-menu-container">
    <button id="toggle-settings-panel-button" class="square" type="button" title="Settings" aria-label="Settings" aria-expanded="false" aria-controls="settings-panel">
      <svg class="icons" role="img">
        <use href="/icons.svg#settings" />
      </svg>
    </button>

    <div id="settings-panel" class="settings-panel">
      <div class="settings-quick-actions" role="group" aria-label="Quick settings">
        <button id="toggle-mode-button" type="button" class="square" title="Toggle dark mode" aria-label="Dark mode" data-help-entry="Dark mode" data-help-kind="option">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#moon" /></svg>
        </button>
        <button id="toggle-fullscreen-button" type="button" class="square" title="Toggle fullscreen" aria-label="Fullscreen" data-help-entry="Fullscreen">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#full_screen" /></svg>
        </button>
        <input type="checkbox" name="screen-saver" id="screen-saver" hidden>
        <button type="button" data-setting-toggle="screen-saver" data-help-entry="Screen saver" data-help-release="index" data-help-kind="option" title="Starts the screen saver" aria-label="Screen saver" class="square">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#display" /></svg>
        </button>
        <button id="share-settings-button" type="button" class="square" title="Share" aria-label="Share" data-help-release="index">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#share" /></svg>
        </button>
        <button id="reset-settings-button" class="square" type="button" title="Reset to default" aria-label="Reset" data-help-entry="Reset">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#reset" /></svg>
        </button>
        <button id="toggle-settings-panel-close-button" class="square button-on" type="button" title="Close Settings" aria-label="Close Settings" aria-controls="settings-panel" aria-expanded="true">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#settings" /></svg>
        </button>
      </div>
      <div class="settings-panel-scroll">
      <button id="play-site-button" class="toc-button" title="Play all pages" aria-label="Play all pages" data-site-play-sequence="<?php echo $isBetaRelease ? 'beta' : 'official'; ?>">
        <svg class="icons" role="img">
          <use href="/icons.svg#play" />
        </svg>
        Play
      </button>

      <button id="toggle-footer-button" class="toc-button" title="Toggle status bar" aria-label="Toggle status bar" aria-pressed="true">
        <svg class="icons" role="img">
          <use href="/icons.svg#about" />
        </svg>
        Status bar
      </button>

      <div class="settings-panel-content">
        <div class="settings-toggle-row"><input type="checkbox" name="headers" id="headers" hidden><button type="button" data-setting-toggle="headers" title="Module headers" class="toc-button"><svg class="icons"><use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#header" /></svg>Headers</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="footers" id="footers" hidden><button type="button" data-setting-toggle="footers" title="Module footers" class="toc-button"><svg class="icons"><use href="/icons.svg?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg'); ?>#footer" /></svg>Footers</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="layout" id="layout" hidden><button type="button" data-setting-toggle="layout" title="Two modules per row" class="toc-button"><svg class="icons"><use href="/icons.svg#view_grid" /></svg>Layout</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="toggle-maxwidth" id="toggle-maxwidth" hidden><button type="button" data-setting-toggle="toggle-maxwidth" title="Toggle full browser width" class="toc-button" aria-pressed="false"><svg class="icons" aria-hidden="true"><use href="/icons.svg#reverse" /></svg>Max width</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="toggle-button-text" id="toggle-button-text" hidden><button type="button" data-setting-toggle="toggle-button-text" title="Button text" class="toc-button"><svg class="icons"><use href="/icons.svg#text" /></svg>Text</button></div>
        <div class="settings-toggle-row"><button id="toggle-tool-shortcuts" type="button" class="toc-button button-on" title="Toggle tool keyboard shortcuts" data-help-entry="Shortcuts" data-help-release="index" data-help-kind="option" aria-pressed="true"><svg class="icons" aria-hidden="true"><use href="/icons.svg?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/icons.svg') ?>#keyboard" /></svg>Shortcuts</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="toggle-bars" id="toggle-bars" hidden><button type="button" data-setting-toggle="toggle-bars" title="Number field bars" class="toc-button"><svg class="icons"><use href="/icons.svg#bars" /></svg>Bars</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="guides" id="guides" hidden><button type="button" data-setting-toggle="guides" title="Timeline guides" class="toc-button"><svg class="icons"><use href="/icons.svg#guides" /></svg>Guides</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="rulers" id="rulers" hidden><button type="button" data-setting-toggle="rulers" data-help-entry="Rulers" data-help-release="index" title="Timeline and Meters rulers" class="toc-button"><svg class="icons"><use href="/icons.svg#ruler" /></svg>Rulers</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="bright-guides" id="bright-guides" hidden><button type="button" data-setting-toggle="bright-guides" title="Toggle Bright in all modules" class="toc-button"><svg class="icons"><use href="/icons.svg#sun" /></svg>Bright</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="sound" id="sound" hidden><button type="button" data-setting-toggle="sound" data-help-entry="Sound" data-help-release="index" title="Sound output" class="toc-button"><svg class="icons"><use href="/icons.svg#sound" /></svg>Sound</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="haptics" id="haptics" hidden><button type="button" data-setting-toggle="haptics" title="Haptic feedback" class="toc-button"><svg class="icons"><use href="/icons.svg#haptic" /></svg>Haptic</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="multicolor" id="multicolor" hidden><button type="button" data-setting-toggle="multicolor" title="Multicolor meters" class="toc-button"><svg class="icons"><use href="/icons.svg#alpha" /></svg>Multicolor</button></div>
        <div class="settings-toggle-row"><input type="checkbox" name="toggle-wrap" id="toggle-wrap" hidden><button type="button" data-setting-toggle="toggle-wrap" title="Panel text wrap" class="toc-button"><svg class="icons"><use href="/icons.svg#wrap_text" /></svg>Wrap</button></div>

        <div class="setting-row settings-controls-start">
          <label for="font_size_selector" title="Default font size" class="settings-control-label">Font:</label>
          <div class="knob-wrap"><select id="font_size_selector"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select><button id="font-size-knob" class="knob-control" type="button" title="Default font size" aria-label="Font"></button></div>
        </div>
        <div class="setting-row settings-native-menu">
          <label for="interface-color-selector" title="Set interface color" class="settings-control-label" data-help-entry="Color" data-help-kind="menu" data-help-release="index">Color:</label>
          <div class="knob-wrap">
            <select id="interface-color-selector">
              <option value="grey">Grey</option>
              <option value="purple">Pink</option>
              <option value="blue">Purple</option>
            </select>
            <button id="interface-color-knob" class="knob-control" type="button" role="slider" aria-label="Color" title="Adjust interface color" data-help-entry="Color" data-help-kind="menu" data-help-release="index"></button>
          </div>
        </div>
        <div class="setting-row">
          <label for="output-volume" title="Set output volume" class="settings-control-label" data-help-entry="Volume" data-help-kind="field" data-help-release="index">Volume:</label>
          <div class="knob-wrap">
            <input type="number" id="output-volume" value="100" min="0" max="100" step="1" data-help-entry="Volume" data-help-kind="field" data-help-release="index" inputmode="none">
            <button id="output-volume-knob" class="knob-control" type="button" role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100" title="Adjust output volume" data-help-entry="Volume" data-help-kind="field" data-help-release="index"></button>
          </div>
        </div>
        <div class="setting-row settings-native-menu">
          <label for="default-beat" title="Set beat sound" class="settings-control-label" data-help-entry="Beat" data-help-kind="menu" data-help-release="index">Beat:</label>
          <div class="knob-wrap">
            <select id="default-beat" data-help-entry="Beat" data-help-kind="menu" data-help-release="index">
              <?php
              (static function () {
                require $_SERVER['DOCUMENT_ROOT'] . '/elements/beat.php';
              })();
              ?>
            </select>
            <button id="default-beat-knob" class="knob-control" type="button" role="slider" aria-label="Beat" title="Choose beat sound" data-help-entry="Beat" data-help-kind="menu" data-help-release="index"></button>
          </div>
        </div>
        <div class="setting-row">
          <label for="default_bpm" title="Default Beats Per Minute" class="settings-control-label">BPM:</label>
          <div class="knob-wrap"><input type="number" id="default_bpm" name="default_bpm" value="120" min="30" max="320" step="1" inputmode="none"><button id="default-bpm-knob" class="knob-control" type="button" title="Default Beats Per Minute" aria-label="BPM"></button></div>
        </div>
        <div class="setting-row">
          <label for="default_rpm" title="Default Rounds Per Minute" class="settings-control-label">RPM:</label>
          <div class="knob-wrap"><input type="number" id="default_rpm" name="default_rpm" value="33.333" min="8" max="78" step="0.001" readonly inputmode="none"><button id="default-rpm-knob" class="knob-control" type="button" title="Default Rounds Per Minute" aria-label="RPM"></button></div>
        </div>
        <div class="setting-row">
          <label for="a4_hz" title="Default frequency for A4" class="settings-control-label">A4 Hz:</label>
          <div class="knob-wrap"><input type="number" id="a4_hz" name="a4_hz" value="440" min="400" max="480" step="1" inputmode="none"><button id="a4-hz-knob" class="knob-control" type="button" title="Default frequency for A4" aria-label="A4 Hz"></button></div>
        </div>
        <div class="setting-row">
          <label for="speed_of_sound" title="Speed Of Sound in meters per second" class="settings-control-label">SOS:</label>
          <div class="knob-wrap"><input type="number" id="speed_of_sound" name="speed_of_sound" value="343" min="300" max="380" step="1" inputmode="none"><button id="speed-of-sound-knob" class="knob-control" type="button" title="Speed Of Sound in meters per second" aria-label="SOS"></button></div>
        </div>

      </div>

      </div>
      <div class="settings-panel-close">
        <button id="close-settings-bottom-button" class="square transparent" type="button" title="Close Settings" aria-label="Close Settings" aria-controls="settings-panel">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#close" /></svg>
        </button>
      </div>
    </div>
  </div>

</div>
