<?php
$release = isset($release) ? $release : '';
$betaReleases = ['beta', 'audio_calculator', 'audio_player', 'bpm_circle', 'bpm_curve', 'circle_of_fifths', 'clock', 'drum_machine', 'guitar', 'icons', 'notepad', 'piano', 'reference', 'speech', 'synthesizer', 'system', 'tuner', 'video_player', 'visualizer'];
$isBetaRelease = in_array($release, $betaReleases, true);
$currentFile = basename($_SERVER['SCRIPT_NAME']);
$requestPath = trim(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '', '/');
$toolPages = ["metronome.php", "bpm_calculator.php", "tap_pad.php", "turntable.php", "clock.php", "system.php", "bpm_circle.php", "bpm_curve.php", "circle_of_fifths.php", "drum_machine.php", "audio_player.php", "video_player.php", "piano.php", "guitar.php", "audio_calculator.php", "icons.php", "tuner.php", "visualizer.php", "reference.php", "notepad.php", "speech.php", "synthesizer.php"];
$toolSlugs = array_map(function ($toolPage) {
  return pathinfo($toolPage, PATHINFO_FILENAME);
}, $toolPages);
$hasModules = in_array($currentFile, $toolPages, true) || in_array($requestPath, $toolSlugs, true);
$releaseHref = $release === 'index' ? '/' : '/' . $release;
$availableModules = isset($availableModules) && is_array($availableModules)
  ? array_values(array_unique($availableModules))
  : ['tool', 'controls', 'timeline', 'panel'];
$hasPlaylistModule = in_array('playlist', $availableModules, true);
?>
<div id="burger-container">

  <button id="toggle-menu-button" class="square" type="button" title="Menu" aria-label="Menu" aria-controls="toc" data-help-release="index" data-help-entry="Table of contents" aria-expanded="false">
    <svg class="icons" role="img">
      <use href="/icons.svg#burger"></use>
    </svg>
  </button>

  <div id="toc" class="toc-container">
    <button id="toggle-menu-close-button" class="square button-on" type="button" title="Close Menu" aria-label="Close Menu" aria-controls="toc" data-help-release="index" data-help-entry="Table of contents" aria-expanded="true">
      <svg class="icons" aria-hidden="true"><use href="/icons.svg#burger"></use></svg>
    </button>
    <div class="toc-content">
      <div class="toc-column">

    <button class="toc-button" data-href="<?php echo $isBetaRelease ? '/beta' : '/'; ?>"<?php if ($isBetaRelease): ?> data-front-page-icon="beta"<?php endif; ?> title="<?php echo $isBetaRelease ? 'Beta' : 'Pekosoft'; ?>" aria-label="<?php echo $isBetaRelease ? 'Beta' : 'Pekosoft'; ?>">
      <svg class="icons" role="img">
        <use href="/icons.svg#<?php echo $isBetaRelease ? 'beta' : 'index'; ?>"></use>
      </svg>
      <?php echo $isBetaRelease ? 'Beta' : 'Pekosoft'; ?>
    </button>

      </div>

      <div class="toc-column" data-toc-tools>

    <?php if ($isBetaRelease): ?>
      <button class="toc-button" data-href="/audio_calculator" title="Audio Calculator" aria-label="Audio Calculator"><svg class="icons" role="img"><use href="/icons.svg#audio_calculator"></use></svg>Audio Calculator</button>
      <button class="toc-button" data-href="/audio_player" title="Audio Player" aria-label="Audio Player"><svg class="icons" role="img"><use href="/icons.svg#player"></use></svg>Audio Player</button>
      <button class="toc-button" data-href="/bpm_circle" title="BPM Circle" aria-label="BPM Circle"><svg class="icons" role="img"><use href="/icons.svg#bpm_circle"></use></svg>BPM Circle</button>
      <button class="toc-button" data-href="/bpm_curve" title="BPM Curve" aria-label="BPM Curve"><svg class="icons" role="img"><use href="/icons.svg#bpm_curve"></use></svg>BPM Curve</button>
      <button class="toc-button" data-href="/circle_of_fifths" title="Circle Of Fifths" aria-label="Circle Of Fifths"><svg class="icons" role="img"><use href="/icons.svg#circle_of_fifths"></use></svg>Circle Of Fifths</button>
      <button class="toc-button" data-href="/clock" title="Clock" aria-label="Clock"><svg class="icons" role="img"><use href="/icons.svg#clock"></use></svg>Clock</button>
      <button class="toc-button" data-href="/drum_machine" title="Drum Machine" aria-label="Drum Machine"><svg class="icons" role="img"><use href="/icons.svg#drum_machine"></use></svg>Drum Machine</button>
      <button class="toc-button" data-href="/guitar" title="Guitar" aria-label="Guitar"><svg class="icons" role="img"><use href="/icons.svg#guitar"></use></svg>Guitar</button>
      <button class="toc-button" data-href="/icons" title="Icons" aria-label="Icons"><svg class="icons" role="img"><use href="/icons.svg#icons"></use></svg>Icons</button>
      <button class="toc-button" data-href="/notepad" title="Notepad" aria-label="Notepad"><svg class="icons" role="img"><use href="/icons.svg#notepad"></use></svg>Notepad</button>
      <button class="toc-button" data-href="/piano" title="Piano" aria-label="Piano"><svg class="icons" role="img"><use href="/icons.svg#piano"></use></svg>Piano</button>
      <button class="toc-button" data-href="/reference" title="Reference" aria-label="Reference"><svg class="icons" role="img"><use href="/icons.svg#reference"></use></svg>Reference</button>
      <button class="toc-button" data-href="/speech" title="Speech" aria-label="Speech"><svg class="icons" role="img"><use href="/icons.svg#speech"></use></svg>Speech</button>
      <button class="toc-button" data-href="/synthesizer" title="Synthesizer" aria-label="Synthesizer"><svg class="icons" role="img"><use href="/icons.svg#wavelength"></use></svg>Synthesizer</button>
      <button class="toc-button" data-href="/system" title="System" aria-label="System"><svg class="icons" role="img"><use href="/icons.svg#system"></use></svg>System</button>
      <button class="toc-button" data-href="/tuner" title="Tuner" aria-label="Tuner"><svg class="icons" role="img"><use href="/icons.svg#tuner"></use></svg>Tuner</button>
      <button class="toc-button" data-href="/video_player" title="Video Player" aria-label="Video Player"><svg class="icons" role="img"><use href="/icons.svg#film"></use></svg>Video Player</button>
      <button class="toc-button" data-href="/visualizer" title="Visualizer" aria-label="Visualizer"><svg class="icons" role="img"><use href="/icons.svg#visualizer"></use></svg>Visualizer</button>
    <?php else: ?>
      <button class="toc-button" data-href="/metronome" title="Metronome" aria-label="Metronome">
        <svg class="icons" role="img">
          <use href="/icons.svg#metronome"></use>
        </svg>
        Metronome
      </button>

      <button class="toc-button" data-href="/bpm_calculator" title="BPM Calculator" aria-label="BPM Calculator">
        <svg class="icons" role="img">
          <use href="/icons.svg#bpm_calculator"></use>
        </svg>
        BPM Calculator
      </button>

      <button class="toc-button" data-href="/tap_pad" title="Tap Pad" aria-label="Tap Pad">
        <svg class="icons" role="img">
          <use href="/icons.svg#tap_pad"></use>
        </svg>
        Tap Pad
      </button>

      <button class="toc-button" data-href="/turntable" title="Turntable" aria-label="Turntable">
        <svg class="icons" role="img">
          <use href="/icons.svg#turntable"></use>
        </svg>
        Turntable
      </button>

    <?php endif; ?>
      </div>

      <?php if (empty($hideReleaseMenu) && $release !== ''): ?>
      <div class="toc-column">
          <button class="toc-button" data-href="<?php echo $releaseHref; ?>" title="Tool" aria-label="Tool" data-help-release="index" data-help-kind="page"><svg class="icons" role="img"><use href="/icons.svg#release"></use></svg>Tool</button>
          <button class="toc-button" data-href="/help?t=<?php echo $release; ?>" title="Help" aria-label="Help" data-help-release="index" data-help-kind="page"><svg class="icons" role="img"><use href="/icons.svg#help"></use></svg>Help</button>
          <button class="toc-button" data-href="/history?t=<?php echo $release; ?>" title="History" aria-label="History" data-help-release="index" data-help-kind="page"><svg class="icons" role="img"><use href="/icons.svg#calendar"></use></svg>History</button>
          <button class="toc-button" data-href="/about?t=<?php echo $release; ?>" title="About" aria-label="About" data-help-release="index" data-help-kind="page"><svg class="icons" role="img"><use href="/icons.svg#about"></use></svg>About</button>
      </div>
      <?php endif; ?>

      <?php if ($hasModules): ?>
      <div id="toc-module-items" class="toc-column">
          <?php if (in_array('tool', $availableModules, true)): ?>
            <button class="toc-button" id="tool-toggle-toc-button" title="Instrument" aria-label="Instrument"><svg class="icons" role="img"><use href="/icons.svg#tool"></use></svg>Instrument</button>
          <?php endif; ?>
          <?php if (in_array('controls', $availableModules, true)): ?>
            <button class="toc-button" id="controls-toggle-toc-button" title="Controls" aria-label="Controls"><svg class="icons" role="img"><use href="/icons.svg#controls"></use></svg>Controls</button>
          <?php endif; ?>
          <?php if (in_array('meters', $availableModules, true)): ?>
            <button class="toc-button" id="meters-toggle-toc-button" title="Meters" aria-label="Meters"><svg class="icons" role="img"><use href="/icons.svg#meter"></use></svg>Meters</button>
          <?php endif; ?>
          <?php if (in_array('timeline', $availableModules, true)): ?>
            <button class="toc-button" id="timeline-toggle-toc-button" title="Timeline" aria-label="Timeline"><svg class="icons" role="img"><use href="/icons.svg#timeline"></use></svg>Timeline</button>
          <?php endif; ?>
          <?php if (in_array('markers', $availableModules, true)): ?>
            <button class="toc-button" id="markers-toggle-toc-button" title="Markers" aria-label="Markers"><svg class="icons" role="img"><use href="/icons.svg#bookmark"></use></svg>Markers</button>
          <?php endif; ?>
          <?php if ((isset($hasPlaylist) && $hasPlaylist) || $hasPlaylistModule): ?>
            <button class="toc-button" id="playlist-toggle-toc-button" title="Playlist" aria-label="Playlist"><svg class="icons" role="img"><use href="/icons.svg#view_list"></use></svg>Playlist</button>
          <?php endif; ?>
          <?php if (in_array('history', $availableModules, true)): ?>
            <button class="toc-button" id="history-toggle-toc-button" title="History module" aria-label="History module"><svg class="icons" role="img"><use href="/icons.svg#undo"></use></svg>History</button>
          <?php endif; ?>
          <?php if (in_array('panel', $availableModules, true)): ?>
            <button class="toc-button" id="panel-toggle-toc-button" title="Panel" aria-label="Panel"><svg class="icons" role="img"><use href="/icons.svg#panel"></use></svg>Panel</button>
          <?php endif; ?>
      </div>
      <?php endif; ?>

      <?php if (!$isBetaRelease): ?>
      <div class="toc-column">
        <button class="toc-button" data-href="/buy_us_coffee" title="Buy Us Coffee" aria-label="Buy Us Coffee" data-help-release="index">
          <svg class="icons" role="img">
            <use href="/icons.svg#qr"></use>
          </svg>
          Buy Us Coffee
        </button>
        <button class="toc-button" data-href="/contact" title="Contact" aria-label="Contact" data-help-release="index">
          <svg class="icons" role="img">
            <use href="/icons.svg#speech"></use>
          </svg>
          Contact
        </button>
        <button class="toc-button" data-href="/updates" title="Updates" aria-label="Updates" data-help-release="index">
          <svg class="icons" role="img">
            <use href="/icons.svg#github"></use>
          </svg>
          Updates
        </button>
        <button class="toc-button" data-href="/stats" title="Stats" aria-label="Stats" data-help-release="index">
          <svg class="icons" role="img"><use href="/icons.svg#cake_diagram"></use></svg>
          Stats
        </button>
      </div>
      <?php endif; ?>

    </div>
    <div class="toc-close">
      <button id="close-menu-bottom-button" class="square transparent" type="button" title="Close Menu" aria-label="Close Menu" aria-controls="toc" data-help-release="index" data-help-entry="Table of contents">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#close"></use></svg>
      </button>
    </div>
  </div>

</div>
