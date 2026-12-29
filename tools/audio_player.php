<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  $isVideoPlayer = $isVideoPlayer ?? false;
  $release = $isVideoPlayer ? 'video_player' : 'audio_player';
  // Keep saved settings and playlists independent of the public URL.
  $toolStorage = $isVideoPlayer ? 'video_player' : 'player';
  if (!$isVideoPlayer) {
    $releaseName = "Audio Player";
  }
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $releasePage = "";
  $hasPlaylist = true;
  $availableModules = ["tool", "controls", "timeline", "markers", "playlist", "history", "panel", "meters"];
  ?>
  <?php if ($isVideoPlayer): ?>
  <meta name="keywords" content="video player, video editor, waveform, camera recording">
  <?php else: ?>
  <meta name="keywords" content="player, audio player, music player, audio file player, online audio player, online music player, web audio player, web music player">
  <?php endif; ?>
  <link rel="stylesheet" type="text/css" href="/css/player.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/player.css'); ?>">
</head>

<body class="layout-tight-footer"<?php if ($isVideoPlayer): ?> data-video-player="true" data-video-media-url="/js/video_media.mjs?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/video_media.mjs'); ?>"<?php else: ?> data-tool-storage="<?php echo $toolStorage; ?>"<?php endif; ?>>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container">
    <div class="module-body standard border">
      <?php if ($isVideoPlayer): ?>
      <div id="video-preview-viewport" class="player-video-viewport">
        <video id="audio-player" playsinline preload="metadata" aria-label="Video"></video>
        <video id="video-camera-preview" playsinline muted hidden aria-label="Camera preview"></video>
        <div id="video-preview-info-overlay" class="video-preview-info" role="region" aria-label="Video information" hidden></div>
      </div>
      <div id="tool-timer-display" class="player-tool-timer" hidden aria-live="polite">00:00:000</div>
      <?php else: ?>
      <div class="controls-buttons wrapper module-tabs">
        <button id="instrument-time-button" type="button" class="square button-on" title="Elapsed time" aria-pressed="true" aria-controls="tool-timer-display" data-module-tab="Time" data-instrument-view="time" data-help-entry="Time" data-help-kind="display">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#timer" /></svg>
          <span class="button-text">Time</span>
        </button>
        <button id="instrument-remaining-button" type="button" class="square" title="Remaining" aria-label="Remaining" data-status-label="Remaining" aria-pressed="false" aria-controls="tool-timer-display" data-module-tab="Remaining" data-instrument-view="remaining" data-help-entry="Remaining" data-help-kind="display">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#countdown" /></svg>
          <span class="button-text">Remaining</span>
        </button>
        <button id="instrument-meta-button" type="button" class="square" title="Title" aria-pressed="false" aria-controls="instrument-meta-display" data-module-tab="Title" data-instrument-view="meta" data-help-entry="Title" data-help-kind="display">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#tag" /></svg>
          <span class="button-text">Title</span>
        </button>
        <button id="instrument-front-cover-button" type="button" class="square" title="Front cover" aria-pressed="false" aria-controls="instrument-cover-display" data-module-tab="Front cover" data-instrument-view="cover" data-help-entry="Front cover" data-help-kind="display">
          <svg class="icons" aria-hidden="true"><use href="/icons.svg#lp" /></svg>
          <span class="button-text">Front cover</span>
        </button>
      </div>
      <div class="player-instrument-views">
        <div id="tool-timer-display" class="player-tool-timer" role="timer" aria-label="Time">00:00</div>
        <div id="instrument-meta-display" class="player-instrument-meta" hidden>
          <pre id="instrument-meta-text" aria-label="Title"></pre>
        </div>
        <div id="instrument-cover-display" class="player-instrument-cover" hidden>
          <img id="instrument-front-cover" alt="Front cover" hidden>
          <div id="instrument-cover-placeholder" role="img" aria-label="No front cover">
            <svg aria-hidden="true"><use href="/icons.svg#lp" /></svg>
          </div>
        </div>
      </div>
      <?php endif; ?>
    </div>
    <div class="module-footer wrapper colored<?php if ($isVideoPlayer) echo ' video-preview-footer'; ?>">
      <?php if ($isVideoPlayer): ?>
      <button id="video-preview-camera" type="button" class="square" title="Preview camera" aria-label="Preview camera" data-help-entry="Preview camera" data-status-label="Preview camera." aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#film" /></svg>
        <span class="button-text">Camera</span>
      </button>
      <button id="video-preview-download" type="button" class="square" title="Download the current frame as PNG" aria-label="Download bitmap" data-help-entry="Download bitmap" data-status-label="Download bitmap: Download the current frame as PNG." disabled>
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#photo" /></svg>
        <span class="button-text">Download</span>
      </button>
      <button id="video-preview-copy" type="button" class="square" title="Copy the current frame as PNG" aria-label="Copy bitmap" data-help-entry="Copy bitmap" data-status-label="Copy bitmap: Copy the current frame as PNG." disabled>
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#copy" /></svg>
        <span class="button-text">Copy</span>
      </button>
      <button id="video-preview-fill" type="button" class="square" title="Toggle fill viewport without stretching" aria-label="Fill" data-help-entry="Fill" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#viewport" /></svg>
        <span class="button-text">Fill</span>
      </button>
      <button id="video-preview-grayscale" type="button" class="square" title="Toggle grayscale preview" aria-label="Grayscale" data-help-entry="Grayscale" aria-pressed="false">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#color_depth" /></svg>
        <span class="button-text">Grayscale</span>
      </button>
      <button id="video-preview-info" type="button" class="square" title="Toggle video information" aria-label="Info" data-help-entry="Info" aria-pressed="false" aria-controls="video-preview-info-overlay">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#about" /></svg>
        <span class="button-text">Info</span>
      </button>
      <?php endif; ?>
      <button id="instrument-bright-button"<?php if ($isVideoPlayer) echo ' hidden'; ?> type="button" data-help-entry="Instrument bright" class="square" title="Toggle brightness" aria-pressed="false">
        <svg class="icons">
          <use href="/icons.svg#sun" />
        </svg>
        <span class="button-text">Bright</span>
      </button>
      <?php if (!$isVideoPlayer): ?>
      <button id="instrument-decimals-button" type="button" class="square" title="Toggle milliseconds in the playback timer" aria-pressed="false" aria-controls="tool-timer-display" data-help-entry="Decimals" data-help-kind="button">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#decimals" /></svg>
        <span class="button-text">Decimals</span>
      </button>
      <?php endif; ?>
    </div>
  </div>

  <!-- CONTROLS -->

  <div id="controls-container" class="container">
    <div class="module-body controls border">

      <input type="file" id="audio-file" accept="<?php echo $isVideoPlayer ? 'video/*,.mp4,.webm,.mov,.m4v,.mkv,.mts,.m2ts,.ts' : 'audio/*'; ?>" multiple>

      <div class="controls-buttons wrapper">

        <button id="eject-button" class="square" title="Open files">
          <svg class="icons">
            <use href="/icons.svg#eject" />
          </svg>
          <span class="button-text">Open</span>
        </button>

        <button id="record-button" class="square" title="Record <?php echo $isVideoPlayer ? 'video' : 'audio'; ?>" data-pcm-worklet-url="/js/pcm_recorder.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/pcm_recorder.js'); ?>">
          <svg class="icons">
            <use href="/icons.svg#record" />
          </svg>
          <span class="button-text">Record</span>
        </button>

        <button id="play-button" class="square" title="Toggle play">
          <svg class="icons">
            <use href="/icons.svg#play" />
          </svg>
          <span class="button-text">Play</span>
        </button>

        <button id="prev-button" class="square" title="Previous track">
          <svg class="icons">
            <use href="/icons.svg#skip_left" />
          </svg>
          <span class="button-text">Prev</span>
        </button>

        <button id="next-button" class="square" title="Next track">
          <svg class="icons">
            <use href="/icons.svg#skip_right" />
          </svg>
          <span class="button-text">Next</span>
        </button>

        <button id="stop-button" class="square" title="Stop playback or recording">
          <svg class="icons">
            <use href="/icons.svg#stop" />
          </svg>
          <span class="button-text">Stop</span>
        </button>

        <button id="download-button" class="square" title="<?php echo $isVideoPlayer ? 'Export video' : 'Download audio'; ?>">
          <svg class="icons">
            <use href="/icons.svg#download" />
          </svg>
          <span class="button-text"><?php echo $isVideoPlayer ? 'Export' : 'Download'; ?></span>
        </button>

        <?php if ($isVideoPlayer): ?>
        <?php require $_SERVER['DOCUMENT_ROOT'] . '/elements/open_in_audio_player.php'; ?>
        <?php else: ?>
        <button id="add-playlist-snapshot-button" class="square grey" type="button" title="Add current waveform to Playlist" disabled>
          <svg class="icons">
            <use href="/icons.svg#plus" />
          </svg>
          <span class="button-text">Add</span>
        </button>
        <?php endif; ?>

        <button id="toggle-loop-button" class="square" title="Toggle loop">
          <svg class="icons">
            <use href="/icons.svg#loop" />
          </svg>
          <span class="button-text">Loop</span>
        </button>

        <button id="toggle-input-button" class="square" title="Toggle input">
          <svg class="icons">
            <use href="/icons.svg#mic" />
          </svg>
          <span class="button-text">Input</span>
        </button>

        <button id="toggle-sound-button" class="square" title="Toggle sound">
          <svg class="icons">
            <use href="/icons.svg#sound" />
          </svg>
          <span class="button-text">Sound</span>
        </button>

        <?php if (!$isVideoPlayer): ?>
        <button id="tap-button" class="square" type="button" title="Tap tempo">
          <svg class="icons"><use href="/icons.svg#tap_pad" /></svg>
          <span class="button-text">Tap</span>
        </button>
        <?php endif; ?>

        <button id="reset-button" class="square" title="Reset to default">
          <svg class="icons">
            <use href="/icons.svg#reset" />
          </svg>
          <span class="button-text">Reset</span>
        </button>

      </div>

      <div class="controls-values wrapper">
        <div class="pair">
          <label for="audio-input" title="Audio input source">Input:</label>
          <select id="audio-input"><option value="system-audio">System Audio</option></select>
        </div>

        <div class="pair controls-curve-pair">
          <label for="fade-curve-select" title="Fade curve">Curve:</label>
          <select id="fade-curve-select">
            <option value="sinusoid">Sinusoid</option>
            <option value="linear">Linear</option>
            <option value="exponential">Exponential</option>
            <option value="logarithmic">Logarithmic</option>
          </select>
        </div>

        <div class="pair">
          <label for="response-select" title="Play/stop response mode">Response:</label>
          <select id="response-select">
            <option value="instant">Instant</option>
            <option value="fade">Fade</option>
          </select>
        </div>

        <?php if (!$isVideoPlayer): ?>
        <div class="pair">
          <label for="playback-mode-select" title="Playlist playback mode">Playback:</label>
          <select id="playback-mode-select" data-help-entry="Playback">
            <option value="one">One</option>
            <option value="all">All</option>
            <option value="random">Random</option>
            <option value="transitions">Transitions</option>
            <option value="preview">Preview</option>
            <option value="composite">Composite</option>
          </select>
        </div>
        <?php endif; ?>

        <div class="pair">
          <label for="monitoring-select" title="Speaker channel monitoring">Monitoring:</label>
          <select id="monitoring-select">
            <option value="stereo">Stereo</option>
            <option value="mono">Mono</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
            <option value="mid">Mid</option>
            <option value="side">Side</option>
          </select>
        </div>

        <div class="pair">
          <label for="playback-timer-select" title="Set when playback pauses">Timer:</label>
          <select id="playback-timer-select" autocomplete="off">
            <option value="0">Off</option>
            <option value="1">1 min</option>
            <option value="5">5 min</option>
            <option value="10">10 min</option>
            <option value="15">15 min</option>
            <option value="30">30 min</option>
            <option value="45">45 min</option>
            <option value="60">60 min</option>
            <option value="90">90 min</option>
            <option value="120">120 min</option>
          </select>
        </div>

        <div class="pair">
          <label for="bpm-input" title="Tempo for BPM ruler">BPM:</label>
          <input type="number" id="bpm-input" min="1" max="400" step="1" value="120">
        </div>

        <div class="pair">
          <label for="snap-note-select" title="Snap note value">Note:</label>
          <select id="snap-note-select">
            <option value="8/1">8/1</option>
            <option value="4/1">4/1</option>
            <option value="2/1">2/1</option>
            <option value="1/1">1/1</option>
            <option value="1/2">1/2</option>
            <option value="1/4" selected>1/4</option>
            <option value="1/8">1/8</option>
            <option value="1/16">1/16</option>
            <option value="1/32">1/32</option>
            <option value="1/64">1/64</option>
            <option value="1/128">1/128</option>
          </select>
        </div>

        <div class="pair timer-pair">
          <label title="Playback position">Position:</label>
          <input type="text" id="timer" class="time-display" value="00:00:000" readonly>
        </div>

        <div class="pair timer-pair">
          <label title="Track duration">Duration:</label>
          <input type="text" id="duration-display" class="time-display" value="00:00:000" readonly>
        </div>

        <div class="pair timer-pair">
          <label title="Selection duration">Selection:</label>
          <input type="text" id="selection-display" class="time-display" value="00:00:000" readonly>
        </div>

        <div class="pair timer-pair">
          <label title="Remaining time">Remain:</label>
          <input type="text" id="remaining-display" class="time-display" value="00:00:000" readonly>
        </div>

        <div class="pair">
          <label for="recording-format-select" title="Recording audio format">Format:</label>
          <select id="recording-format-select" aria-label="Recording format">
            <option value="wav">WAV (PCM)</option>
          </select>
        </div>

        <div class="pair">
          <label for="volume-value" title="Set volume" data-help-kind="slider" data-help-release="audio_player">Volume:</label>
          <input type="number" id="volume-value" data-range-value="volume-slider" value="100" min="0" max="100" step="1" data-help-kind="slider" data-help-release="audio_player">
        </div>

        <div class="pair">
          <label for="bass-value" title="Low EQ in dB" data-help-kind="knob">Bass:</label>
          <input type="number" id="bass-value" value="0" min="-12" max="12" step="1" data-help-kind="knob">
        </div>

        <div class="pair">
          <label for="treble-value" title="High EQ in dB" data-help-kind="knob">Treble:</label>
          <input type="number" id="treble-value" value="0" min="-12" max="12" step="1" data-help-kind="knob">
        </div>

        <div class="pair">
          <label for="balance-value" title="Stereo balance from left to right" data-help-kind="knob">Balance:</label>
          <input type="number" id="balance-value" value="0" min="-100" max="100" step="1" data-help-kind="knob">
        </div>

        <div class="pair">
          <label for="speed-value" title="Playback speed in percent" data-help-kind="knob">Speed:</label>
          <input type="number" id="speed-value" value="100" min="50" max="150" step="1" data-help-kind="knob">
        </div>

        <?php if ($isVideoPlayer): ?>
        <div class="pair">
          <label for="video-preview-zoom-value" title="Preview zoom in percent of fit" data-help-entry="Zoom preview" data-help-kind="knob">Zoom:</label>
          <input type="number" id="video-preview-zoom-value" value="100" min="100" max="400" step="1" data-help-entry="Zoom preview" data-help-kind="knob">
        </div>
        <div class="pair">
          <label for="video-preview-brightness-value" title="Picture brightness in percent" data-help-entry="Brightness" data-help-kind="knob">Brightness:</label>
          <input type="number" id="video-preview-brightness-value" value="100" min="1" max="200" step="1" data-help-entry="Brightness" data-help-kind="knob">
        </div>
        <div class="pair">
          <label for="video-preview-contrast-value" title="Picture contrast in percent" data-help-entry="Contrast" data-help-kind="knob">Contrast:</label>
          <input type="number" id="video-preview-contrast-value" value="100" min="0" max="200" step="1" data-help-entry="Contrast" data-help-kind="knob">
        </div>
        <div class="pair">
          <label for="video-camera" title="Recording camera">Camera:</label>
          <select id="video-camera"><option value="">Default camera</option></select>
        </div>
        <div class="pair">
          <label for="video-microphone" title="Recording microphone">Microphone:</label>
          <select id="video-microphone"><option value="">Default microphone</option><option value="none">None</option></select>
        </div>
        <div class="pair">
          <label for="video-record-format" title="Recording video format">Record format:</label>
          <select id="video-record-format"><option value="">Checking formats…</option></select>
        </div>
        <div class="pair">
          <label for="video-export-format" title="Video export format">Export format:</label>
          <select id="video-export-format"><option value="">Checking formats…</option></select>
        </div>
        <p id="video-status" class="video-player-status" role="status" aria-live="polite"></p>
        <?php else: ?>
        <audio id="audio-player"></audio>
        <p id="audio-handoff-status" class="video-player-status" role="status" hidden></p>
        <?php endif; ?>
        <p id="playlist-media-status" class="video-player-status" role="status" hidden></p>
      </div>

      <div class="controls-sliders">
        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="seek-backward-button" class="square icon-only colored" title="Rewind" aria-label="Rewind">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="progress-slider" min="0" value="0" step="0.1">
            <button id="seek-forward-button" class="square icon-only colored" title="Fast-forward" aria-label="Fast-forward">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>

        <div class="controls-slider-block">
          <div class="range-input-wrapper">
            <button id="volume-decrease-button" class="square icon-only colored" title="Decrease volume" aria-label="Decrease volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_left" />
              </svg>
            </button>
            <input type="range" id="volume-slider" min="0" max="100" step="1" value="100">
            <button id="volume-increase-button" class="square icon-only colored" title="Increase volume" aria-label="Increase volume">
              <svg class="icons" role="img">
                <use href="/icons.svg#chevron_right" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div class="controls-knobs wrapper">
        <div class="controls-knob"><button id="bass-knob" class="knob-control" type="button" title="Bass" aria-label="Bass"></button><span title="Bass">Bass</span></div>
        <div class="controls-knob"><button id="treble-knob" class="knob-control" type="button" title="Treble" aria-label="Treble"></button><span title="Treble">Treble</span></div>
        <div class="controls-knob"><button id="balance-knob" class="knob-control" type="button" title="Stereo balance" aria-label="Balance"></button><span title="Stereo balance">Balance</span></div>
        <div class="controls-knob"><button id="speed-knob" class="knob-control" type="button" title="Playback speed" aria-label="Speed"></button><span title="Playback speed">Speed</span></div>
        <?php if ($isVideoPlayer): ?>
        <div class="controls-knob">
          <button id="video-preview-zoom" class="knob-control" type="button" title="Preview zoom" aria-label="Zoom" data-help-entry="Zoom preview"></button>
          <span title="Preview zoom">Zoom</span>
        </div>
        <div class="controls-knob">
          <button id="video-preview-brightness" class="knob-control" type="button" title="Picture brightness" aria-label="Brightness" data-help-entry="Brightness"></button>
          <span title="Picture brightness">Brightness</span>
        </div>
        <div class="controls-knob">
          <button id="video-preview-contrast" class="knob-control" type="button" title="Picture contrast" aria-label="Contrast" data-help-entry="Contrast"></button>
          <span title="Picture contrast">Contrast</span>
        </div>
        <?php endif; ?>
      </div>

    </div>
  </div>

  <!-- TIMELINE -->

  <div id="timeline-container" class="container">
    <div class="module-body canvas-container border">
      <div class="controls-buttons wrapper">
        <button id="timeline-pan-button" class="square" title="Toggle pan line">
          <svg class="icons">
            <use href="/icons.svg#slider" />
          </svg>
          <span class="button-text">Pan</span>
        </button>

        <button id="select-all-button" class="square" title="Select full waveform">
          <svg class="icons">
            <use href="/icons.svg#select_all" />
          </svg>
          <span class="button-text">All</span>
        </button>

        <button id="select-none-button" class="square" title="Clear waveform selection">
          <svg class="icons">
            <use href="/icons.svg#select_none" />
          </svg>
          <span class="button-text">None</span>
        </button>

        <button id="fade-in-button" class="square" title="Fade in using selected curve">
          <svg class="icons">
            <use href="/icons.svg#arrow_up" />
          </svg>
          <span class="button-text">Fade In</span>
        </button>

        <button id="fade-out-button" class="square" title="Fade out using selected curve">
          <svg class="icons">
            <use href="/icons.svg#arrow_down" />
          </svg>
          <span class="button-text">Fade Out</span>
        </button>

        <button id="normalize-button" class="square" title="Normalize to 0 dB">
          <svg class="icons">
            <use href="/icons.svg#eq" />
          </svg>
          <span class="button-text">Normalize</span>
        </button>

        <button id="reverse-button" class="square" title="Reverse">
          <svg class="icons">
            <use href="/icons.svg#reverse" />
          </svg>
          <span class="button-text">Reverse</span>
        </button>

        <button id="copy-audio-button" class="square" title="Copy <?php echo $isVideoPlayer ? 'video selection' : 'audio'; ?> to clipboard">
          <svg class="icons">
            <use href="/icons.svg#copy" />
          </svg>
          <span class="button-text">Copy</span>
        </button>

        <button id="cut-button" class="square" title="Cut to clipboard">
          <svg class="icons">
            <use href="/icons.svg#cut" />
          </svg>
          <span class="button-text">Cut</span>
        </button>

        <button id="paste-button" class="square" title="Paste from clipboard">
          <svg class="icons">
            <use href="/icons.svg#paste" />
          </svg>
          <span class="button-text">Paste</span>
        </button>

        <button id="delete-button" class="square" title="Delete">
          <svg class="icons">
            <use href="/icons.svg#delete" />
          </svg>
          <span class="button-text">Delete</span>
        </button>
      </div>

      <div class="player-ruler-layout">
        <div class="player-db-rulers">
          <svg id="player-ruler-corner" viewBox="0 0 48 24" aria-label="Decibel unit"></svg>
          <svg id="player-db-ruler" viewBox="0 0 48 256" aria-label="Decibel ruler"></svg>
          <svg id="player-ruler-bottom-corner" viewBox="0 0 48 24" aria-hidden="true"></svg>
        </div>
      <div class="timeline-scroll scrollable">
      <div class="player-timeline">
        <div class="timeline-rulers player-seconds-ruler" id="timeline-seconds-ruler">
          <svg id="timeline-ruler" viewBox="0 0 4096 24" aria-label="Time ruler"></svg>
        </div>
        <div class="waveform-overlay">
          <canvas id="static-waveform" width="4096" height="256"></canvas>
          <canvas id="playhead" width="4096" height="256"></canvas>
          <svg id="marker-lines" viewBox="0 0 4096 256" preserveAspectRatio="none" aria-hidden="true"></svg>
          <div class="timeline-crosshair" hidden aria-hidden="true"><div class="timeline-crosshair-tooltip"></div></div>
        </div>
        <div class="timeline-rulers">
          <svg id="bpm-ruler" viewBox="0 0 4096 24" aria-label="Beats ruler"></svg>
        </div>
      </div>
        </div>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="timeline-crosshair-button" class="square" title="Toggle crosshair" aria-label="Crosshair" aria-pressed="false" data-help-entry="Timeline Crosshair">
        <svg class="icons">
          <use href="/icons.svg#crosshair" />
        </svg>
        <span class="button-text">Crosshair</span>
      </button>

      <button id="guides-button" class="square" title="Toggle guides">
        <svg class="icons">
          <use href="/icons.svg#guides" />
        </svg>
        <span class="button-text">Guides</span>
      </button>

      <button id="rulers-button" class="square" title="Toggle rulers">
        <svg class="icons">
          <use href="/icons.svg#ruler" />
        </svg>
        <span class="button-text">Rulers</span>
      </button>

      <?php if (!$isVideoPlayer): ?>
      <button id="timeline-seconds-button" type="button" class="square" title="Toggle seconds ruler" aria-pressed="true" aria-controls="timeline-seconds-ruler" data-help-entry="Seconds">
        <svg class="icons"><use href="/icons.svg#clock" /></svg>
        <span class="button-text">Seconds</span>
      </button>
      <?php endif; ?>

      <button id="timeline-bright-button" data-shared-timeline-bright class="square" title="Toggle brightness">
        <svg class="icons">
          <use href="/icons.svg#sun" />
        </svg>
        <span class="button-text">Bright</span>
      </button>

      <button id="timeline-zoom-button" class="square" title="Toggle zoom">
        <svg class="icons">
          <use href="/icons.svg#zoom_in" />
        </svg>
        <span class="button-text">Zoom</span>
      </button>

      <button id="snap-button" class="square" title="Toggle beat snapping">
        <svg class="icons">
          <use href="/icons.svg#snap" />
        </svg>
        <span class="button-text">Snap</span>
      </button>

      <button id="waveform-color-button" class="square" title="Toggle multi-color waveform">
        <svg class="icons">
          <use href="/icons.svg#alpha" />
        </svg>
        <span class="button-text">Color</span>
      </button>

      <button id="undo-button" class="square" title="Undo change">
        <svg class="icons">
          <use href="/icons.svg#undo" />
        </svg>
        <span class="button-text">Undo</span>
      </button>

      <button id="redo-button" class="square" title="Redo change">
        <svg class="icons">
          <use href="/icons.svg#redo" />
        </svg>
        <span class="button-text">Redo</span>
      </button>
    </div>
  </div>

  <!-- MARKERS -->

  <div id="markers-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper">
        <button id="marker-drop-button" class="square" type="button" title="Drop marker" aria-label="Drop marker" data-help-entry="Drop marker" data-status-label="Drop marker."><svg class="icons"><use href="/icons.svg#plus" /></svg><span class="button-text">Drop</span></button>
        <button id="marker-previous-button" class="square" type="button" title="Go to previous marker" aria-label="Previous marker" data-help-entry="Previous marker" data-status-label="Previous marker: Go to previous marker."><svg class="icons"><use href="/icons.svg#skip_prev" /></svg><span class="button-text">Prev</span></button>
        <button id="marker-next-button" class="square" type="button" title="Go to next marker" aria-label="Next marker" data-help-entry="Next marker" data-status-label="Next marker: Go to next marker."><svg class="icons"><use href="/icons.svg#skip_next" /></svg><span class="button-text">Next</span></button>
        <button id="marker-select-all-button" class="square" type="button" title="Select all markers" aria-label="Select all" data-help-entry="Select all" data-status-label="Select all: Select all markers."><svg class="icons"><use href="/icons.svg#select_all" /></svg><span class="button-text">All</span></button>
        <button id="marker-deselect-all-button" class="square" type="button" title="Deselect all markers" aria-label="Deselect all" data-help-entry="Deselect all" data-status-label="Deselect all: Deselect all markers."><svg class="icons"><use href="/icons.svg#select_none" /></svg><span class="button-text">None</span></button>
        <button id="marker-show-button" class="square" type="button" title="Toggle markers" aria-pressed="true" aria-label="Show markers" data-help-entry="Show markers" data-status-label="Show markers: Toggle markers."><svg class="icons"><use href="/icons.svg#bookmark" /></svg><span class="button-text">Markers</span></button>
        <button id="marker-lines-button" class="square" type="button" title="Toggle marker lines" aria-pressed="false" aria-label="Show lines" data-help-entry="Show lines" data-status-label="Show lines: Toggle marker lines."><svg class="icons"><use href="/icons.svg#guides" /></svg><span class="button-text">Lines</span></button>
        <button id="marker-delete-button" class="square" type="button" title="Delete selected markers" aria-label="Delete marker" data-help-entry="Delete marker" data-status-label="Delete marker: Delete selected markers."><svg class="icons"><use href="/icons.svg#delete" /></svg><span class="button-text">Delete</span></button>
        <button id="marker-lock-button" class="square" type="button" title="Lock markers" aria-pressed="false"><svg class="icons"><use href="/icons.svg#lock" /></svg><span class="button-text">Lock</span></button>
      </div>
      <div class="marker-table scrollable table-uses-module-frame">
        <table class="marker-data" data-column-menu="<?php echo $toolStorage; ?>.markers">
          <thead>
            <tr>
              <th class="marker-col-number" scope="col" title="Marker number" data-column-icon="hash" data-column-base-width="72" data-column-width-key="Number (index)" data-column-name="Number">#</th>
              <th class="marker-col-play" scope="col" data-column-icon="play" title="Play" data-compact-column><span class="compact-column-label">Play</span></th>
              <th class="marker-col-name" scope="col" data-column-icon="text" data-column-fill title="Marker name">Name</th>
              <th class="marker-col-time" scope="col" data-column-icon="clock" title="Marker time">Time</th>
              <th class="marker-col-delete" scope="col" data-column-icon="delete" title="Delete" data-compact-column><span class="compact-column-label">Delete</span></th>
            </tr>
          </thead>
          <tbody id="marker-items"></tbody>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored"></div>
  </div>

  <!-- PLAYLIST -->

  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper module-tabs">
        <button id="playlist-presets-button" class="square" title="Preset test tones" aria-pressed="true" data-help-entry="Presets"<?php if (!$isVideoPlayer): ?> data-module-tab="Presets"<?php endif; ?>>
          <svg class="icons"><use href="/icons.svg#wavelength" /></svg>
          <span class="button-text">Presets</span>
        </button>
        <button id="playlist-custom-button" class="square" title="Custom playlist" aria-pressed="false" data-help-entry="Custom"<?php if (!$isVideoPlayer): ?> data-module-tab="Custom"<?php endif; ?>>
          <svg class="icons"><use href="/icons.svg#view_list" /></svg>
          <span class="button-text">Custom</span>
        </button>
      </div>
      <div class="playlist-table scrollable table-uses-module-frame">
        <table data-play-after-index class="playlist-data" data-column-menu="<?php echo $toolStorage; ?>.playlist" data-view-key="<?php echo $toolStorage; ?>.playlist_table_view" data-view-button="playlist-view-button" data-grid-heading="Name" <?= $isVideoPlayer ? '' : 'data-column-default-hidden-revision="metadata-v1"' ?>>
          <thead>
            <tr>
              <th class="col-index" title="Track number" data-column-icon="hash" data-column-base-width="48" data-column-width-key="Number (index)" data-column-name="Number">#</th>
              <th class="col-play" title="Play track" data-column-icon="play" data-compact-column><span class="compact-column-label">Play</span></th>
              <?php if (!$isVideoPlayer): ?>
              <th class="col-cover" title="Embedded front cover" data-column-icon="image" data-compact-column><span class="compact-column-label">Cover</span></th>
              <?php endif; ?>
              <th class="col-name" title="Track name" data-column-icon="text" data-column-fill>Name</th>
              <th class="col-waveform" title="Waveform preview" data-column-icon="waves">Waveform</th>
              <th class="col-duration" title="Track duration" data-column-icon="timer">Duration</th>
              <?php if (!$isVideoPlayer): ?>
              <th class="col-bpm" title="Track tempo in beats per minute" data-column-icon="bpm_calculator">BPM</th>
              <th class="col-artist" title="Embedded or manually set artist" data-column-icon="person" data-column-base-width="156" data-column-default-hidden>Artist</th>
              <th class="col-title" title="Embedded or manually set title" data-column-icon="text" data-column-base-width="168" data-column-default-hidden>Title</th>
              <th class="col-album" title="Embedded or manually set album" data-column-icon="turntable" data-column-base-width="168" data-column-default-hidden>Album</th>
              <th class="col-key" title="Embedded or manually set musical key" data-column-icon="keyboard" data-column-base-width="96" data-column-default-hidden>Key</th>
              <th class="col-lufs" title="Integrated loudness (LUFS)" data-column-icon="loudness_meter" data-column-base-width="92" data-column-default-hidden>LUFS</th>
              <th class="col-sample-rate" title="Source sample rate (Hz)" data-column-icon="waves" data-column-base-width="132" data-column-default-hidden>Sample rate</th>
              <th class="col-bitrate" title="Source or average file bitrate (kbps)" data-column-icon="weight" data-column-base-width="100" data-column-default-hidden>Bitrate</th>
              <th class="col-year" title="Embedded or manually set release year" data-column-icon="calendar" data-column-base-width="82" data-column-default-hidden>Year</th>
              <th class="col-genre" title="Embedded or manually set genre" data-column-icon="1_4" data-column-base-width="130" data-column-default-hidden>Genre</th>
              <?php endif; ?>
              <th class="col-channels" title="Audio channels" data-column-icon="two" data-column-name="Channels">Ch</th>
              <th class="col-size" title="File size" data-column-icon="weight">Size</th>
              <th class="col-type" title="File type" data-column-icon="notepad">Type</th>
              <th class="col-modified" title="Last modified" data-column-icon="clock">Modified</th>
              <th class="col-added" title="Added to playlist" data-column-icon="calendar">Added</th>
              <th class="col-remove" title="Remove track" data-column-icon="delete" data-compact-column><span class="compact-column-label">Remove</span></th>
            </tr>
          </thead>
          <tbody id="playlist-items">
          </tbody>
          <tfoot>
            <tr class="playlist-summary-row">
              <td colspan="<?= $isVideoPlayer ? 11 : 22 ?>">
                <span class="playlist-summary-item">Tracks: <span id="playlist-total-tracks">0</span></span>
                <span class="playlist-summary-item">Total duration: <span id="playlist-total-duration">00:00:000</span></span>
                <span class="playlist-summary-item">Total bytes: <span id="playlist-total-bytes">0</span></span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
    <div class="module-footer wrapper colored">
      <button id="playlist-view-button" class="square" type="button" title="Table view. Switch to Grid view." aria-pressed="false" data-help-release="index" data-help-entry="Table view">
        <svg class="icons"><use href="/icons.svg#view_table" /></svg>
        <span class="button-text">View</span>
      </button>
      <button id="playlist-randomize-button" class="square" title="Randomize playlist order">
        <svg class="icons">
          <use href="/icons.svg#random" />
        </svg>
        <span class="button-text">Randomize</span>
      </button>

      <button id="playlist-clear-button" class="square" title="Clear all playlist items">
        <svg class="icons">
          <use href="/icons.svg#delete" />
        </svg>
        <span class="button-text">Clear</span>
      </button>

      <button id="playlist-clean-button" class="square" title="Clean dead files">
        <svg class="icons">
          <use href="/icons.svg#skull" />
        </svg>
        <span class="button-text">Clean</span>
      </button>

      <button id="playlist-auto-clean-button" class="square" title="Auto clean dead files">
        <svg class="icons">
          <use href="/icons.svg#skull_auto" />
        </svg>
        <span class="button-text">Auto</span>
      </button>

      <button id="playlist-load-button" class="square" title="Import playlist">
        <svg class="icons">
          <use href="/icons.svg#open" />
        </svg>
        <span class="button-text">Load</span>
      </button>

      <button id="playlist-save-button" class="square" title="Export playlist">
        <svg class="icons">
          <use href="/icons.svg#download" />
        </svg>
        <span class="button-text">Save</span>
      </button>
    </div>
  </div>

  <!-- PANEL -->

  <div id="history-container" class="container">
    <div class="module-body module-history-body border">
      <div id="player-history-table" class="playlist-table scrollable table-uses-module-frame" role="region" aria-label="Player edit history">
        <table class="playlist-data history-playlist-data" data-column-menu="<?php echo $toolStorage; ?>.history" data-grid-heading="Change">
          <thead>
            <tr>
              <th class="col-index" title="Change number" data-column-icon="hash" data-column-base-width="48" data-column-width-key="Number (index)" data-column-name="Number">#</th>
              <th class="history-col-icon" title="Change type" data-column-icon="view_list" data-column-width-key="Type (icon)" data-compact-column><span class="compact-column-label">Type</span></th>
              <th class="history-col-label" title="Applied change" data-column-icon="text" data-column-fill>Change</th>
              <th class="history-col-time" title="Change time" data-column-icon="clock">Time</th>
            </tr>
          </thead>
          <tbody id="player-history-table-body" role="listbox" aria-label="Player edit history"></tbody>
        </table>
      </div>
      <textarea id="player-history-code" class="module-history-code" aria-label="Player history code" readonly hidden></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="history-sort-button" class="square" title="Sort oldest first" aria-label="Sort history" aria-pressed="true" data-help-release="index" data-help-entry="History sort">
        <svg class="icons" role="img"><use href="/icons.svg#arrow_up_down" /></svg>
        <span class="button-text">Sort</span>
      </button>
      <button id="history-view-button" class="square" title="Switch to Grid view" aria-label="Change History view" aria-pressed="false" data-help-release="index" data-help-entry="History view">
        <svg class="icons" role="img"><use href="/icons.svg#view_table" /></svg>
        <span class="button-text">View</span>
      </button>
      <button id="history-undo-button" class="square" title="Undo change" aria-label="Undo">
        <svg class="icons" role="img"><use href="/icons.svg#undo" /></svg>
        <span class="button-text">Undo</span>
      </button>
      <button id="history-redo-button" class="square" title="Redo change" aria-label="Redo">
        <svg class="icons" role="img"><use href="/icons.svg#redo" /></svg>
        <span class="button-text">Redo</span>
      </button>
    </div>
  </div>

  <div id="panel-container" class="container">
    <div class="module-body standard border">
      <div class="controls-buttons wrapper module-tabs">
        <button id="panel-meta-button" class="square" title="File metadata" data-module-tab="Meta">
          <svg class="icons">
            <use href="/icons.svg#tag" />
          </svg>
          <span class="button-text">Meta</span>
        </button>

        <button id="panel-input-button" class="square" title="Audio input details" data-module-tab="Input">
          <svg class="icons">
            <use href="/icons.svg#mic" />
          </svg>
          <span class="button-text">Input</span>
        </button>

        <button id="panel-playlist-button" class="square" title="Playlist data" data-module-tab="Playlist">
          <svg class="icons">
            <use href="/icons.svg#view_list" />
          </svg>
          <span class="button-text">Playlist</span>
        </button>
      </div>
      <textarea id="player-text" placeholder="<?php echo $releaseName; ?> data will appear here."></textarea>
    </div>
    <div class="module-footer wrapper colored">
      <button id="copy-button" class="square" title="Copy data">
        <svg class="icons">
          <use href="/icons.svg#copy" />
        </svg>
        <span class="button-text">Copy</span>
      </button>
    </div>
  </div>

  <!-- METERS -->

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/meters.php"); ?>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/test_tones.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/test_tones.js'); ?>"></script>
  <script src="/js/audio_markers.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_markers.js'); ?>"></script>
  <?php if ($isVideoPlayer): ?>
  <script src="/js/video_instrument.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/video_instrument.js'); ?>"></script>
  <script src="/js/video_player_adapter.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/video_player_adapter.js'); ?>"></script>
  <?php endif; ?>
  <script src="/js/recording_playlist_store.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/recording_playlist_store.js'); ?>"></script>
  <script src="/js/audio_formats.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_formats.js'); ?>"></script>
  <script src="/js/audio_handoff.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_handoff.js') ?>"></script>
  <?php if (!$isVideoPlayer): ?>
  <script src="/js/tap_tempo.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tap_tempo.js'); ?>"></script>
  <?php endif; ?>
  <?php if (!$isVideoPlayer): ?>
  <script src="/js/audio_playlist_playback.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_playlist_playback.js'); ?>"></script>
  <script src="/js/audio_front_cover.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_front_cover.js') ?>"></script>
  <script src="/js/audio_playlist_details.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_playlist_details.js') ?>"></script>
  <script src="/js/audio_playlist_tempo.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_playlist_tempo.js') ?>"></script>
  <script src="/js/audio_selection_loop.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_selection_loop.js'); ?>"></script>
  <?php endif; ?>
  <script src="/js/history.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/history.js'); ?>"></script>
  <script src="/js/player_history.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/player_history.js'); ?>"></script>
  <script src="/js/player.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/player.js'); ?>"></script>
  <script src="/js/player_markers.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/player_markers.js'); ?>"></script>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
