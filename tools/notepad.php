<!DOCTYPE html>
<html lang="en">

<head>
  <?php
  require($_SERVER['DOCUMENT_ROOT'] . "/elements/head.php");
  $release = "notepad";
  $releaseName = "Notepad";
  $releasePage = "";
  $availableModules = ["tool"];
  ?>
  <link rel="stylesheet" type="text/css" href="/css/<?php echo $release; ?>.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/' . $release . '.css'); ?>">
</head>

<body>
  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/toc.php"); ?>

  <!-- TOOL -->

  <div id="tool-container" class="container one-module-tool">
    <div class="module-body border">
      <textarea id="Textarea" rows="20" cols="50"></textarea>
    </div>
    <div class="module-footer wrapper colored">

      <button type="button" id="notepad-open-button" class="square" title="Open text file" data-help-entry="Open">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <input type="file" id="notepad-file-input" accept=".txt,text/plain" hidden>

      <button id="notepad-undo-button" class="square grey" title="Undo" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#undo" />
        </svg>
        <span class="button-text">Undo</span>
      </button>

      <button id="notepad-redo-button" class="square grey" title="Redo" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#redo" />
        </svg>
        <span class="button-text">Redo</span>
      </button>

      <button id="notepad-select-all-button" class="square grey" title="Select all" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#select_all" />
        </svg>
        <span class="button-text">Select all</span>
      </button>

      <button id="notepad-select-none-button" class="square grey" title="Select none" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#select_none" />
        </svg>
        <span class="button-text">Select none</span>
      </button>

      <button id="notepad-copy-button" class="square grey" title="Copy text" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#copy" />
        </svg>
        <span class="button-text">Copy</span>
      </button>

      <button id="notepad-cut-button" class="square grey" title="Cut text" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#cut" />
        </svg>
        <span class="button-text">Cut</span>
      </button>

      <button id="notepad-paste-button" class="square" title="Paste text">
        <svg class="icons">
          <use href="/icons.svg#paste" />
        </svg>
        <span class="button-text">Paste</span>
      </button>

      <button type="button" id="notepad-dictate-button" class="square" title="Start dictation using the microphone" aria-pressed="false" data-help-entry="Dictate">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#mic" /></svg>
        <span class="button-text">Dictate</span>
      </button>

      <button id="notepad-speech-button" class="square grey" title="Speak text" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#speech" />
        </svg>
        <span class="button-text">Speech</span>
      </button>

      <button type="button" id="panel-wrap-button" class="square panel-wrap-button" title="Toggle text wrap" aria-pressed="false" data-help-entry="Wrap">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#wrap_text" /></svg>
        <span class="button-text">Wrap</span>
      </button>

      <button type="button" id="notepad-fixed-width-button" class="square" title="Toggle fixed width font" aria-pressed="false" data-help-entry="Fixed width">
        <svg class="icons" aria-hidden="true"><use href="/icons.svg#text" /></svg>
        <span class="button-text">Fixed width</span>
      </button>

      <button id="notepad-download-button" class="square grey" title="Download text" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#download" />
        </svg>
        <span class="button-text">Download</span>
      </button>

      <button id="notepad-clear-button" class="square grey" title="Clear text" disabled aria-disabled="true">
        <svg class="icons">
          <use href="/icons.svg#delete" />
        </svg>
        <span class="button-text">Clear</span>
      </button>

      <button id="reset-button" class="square" title="Reset to default">
        <svg class="icons">
          <use href="/icons.svg#reset" />
        </svg>
        <span class="button-text">Reset</span>
      </button>

    </div>
  </div>

  <script src="/js/modules.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/modules.js'); ?>"></script>
  <script src="/js/drag.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/drag.js'); ?>"></script>
  <script src="/js/text_dictation.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/text_dictation.js'); ?>"></script>
  <script src="/js/<?php echo $release; ?>.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/' . $release . '.js'); ?>"></script>

  <?php require($_SERVER['DOCUMENT_ROOT'] . "/elements/beta_footer.php"); ?>
</body>

</html>
