  <div id="playlist-container" class="container">
    <div class="module-body standard border">
      <div class="playlist-table scrollable table-uses-module-frame">
        <table data-play-after-index class="recording-playlist-data" data-view-key="<?php echo $release; ?>.playlist_table_view" data-view-button="playlist-view-button" data-grid-heading="Recording" data-column-menu="<?php echo $release; ?>.playlist">
          <thead>
            <tr>
              <th class="recording-col-index" title="Recording number" data-column-icon="hash" data-column-base-width="48" data-column-width-key="Number (index)" data-column-name="Number">#</th>
              <th class="recording-col-play" title="Play recording" data-column-icon="play" data-compact-column><span class="compact-column-label">Play</span></th>
              <th class="recording-col-name" title="Recording name" data-column-icon="text" data-column-fill>Recording</th>
              <th class="recording-col-preview" title="Recording preview" data-column-icon="waves">Preview</th>
              <th class="recording-col-duration" title="Recording duration" data-column-icon="timer">Duration</th>
              <th class="recording-col-hits" data-column-icon="<?php echo $playlistEventLabel === "notes" ? "1_4" : "drum_machine"; ?>" title="Number of <?php echo $playlistEventLabel; ?>"><?php echo ucfirst($playlistEventLabel); ?></th>
              <th class="recording-col-bpm" title="Recording BPM" data-column-icon="bpm">BPM</th>
              <th class="recording-col-added" title="Added to playlist" data-column-icon="calendar">Added</th>
              <th class="recording-col-remove" title="Remove recording" data-column-icon="delete" data-compact-column><span class="compact-column-label">Remove</span></th>
            </tr>
          </thead>
          <tbody id="recording-playlist-items"></tbody>
          <tfoot>
            <tr>
              <td colspan="9">
                <span class="recording-playlist-summary">Recordings: <span id="recording-playlist-count">0</span></span>
                <span class="recording-playlist-summary">Total duration: <span id="recording-playlist-duration">00:00:000</span></span>
                <span class="recording-playlist-summary">Total <?php echo $playlistEventLabel; ?>: <span id="recording-playlist-hits">0</span></span>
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
      <button id="playlist-previous-button" class="square" title="Previous recording" aria-label="Previous recording">
        <svg class="icons" role="img"><use href="/icons.svg#skip_left" /></svg>
        <span class="button-text">Previous</span>
      </button>
      <button id="playlist-next-button" class="square" title="Next recording" aria-label="Next recording">
        <svg class="icons" role="img"><use href="/icons.svg#skip_right" /></svg>
        <span class="button-text">Next</span>
      </button>
      <button id="playlist-clear-button" class="square" title="Clear recordings" aria-label="Clear recordings">
        <svg class="icons" role="img"><use href="/icons.svg#delete" /></svg>
        <span class="button-text">Clear</span>
      </button>
      <button id="playlist-load-button" class="square" title="Import recordings" aria-label="Import recordings"<?php if ($release === "piano"): ?> data-help-entry="Playlist Open"<?php endif; ?>>
        <svg class="icons" role="img"><use href="/icons.svg#open" /></svg>
        <span class="button-text">Open</span>
      </button>
      <button id="playlist-save-button" class="square" title="Export recordings" aria-label="Export recordings"<?php if ($release === "piano"): ?> data-help-entry="Playlist Save"<?php endif; ?>>
        <svg class="icons" role="img"><use href="/icons.svg#download" /></svg>
        <span class="button-text">Save</span>
      </button>
    </div>
    <input type="file" id="playlist-file-input" accept="application/json,.json">
  </div>
