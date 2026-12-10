<?php
$features = [
  ['speech', 'General', '', 'Speech reads text aloud using English voices available in the browser.'],
  ['tool', 'Instrument', 'module', 'Type or paste text. Play reads the selection or the whole editor when no text is selected.'],
  ['paste', 'Paste', 'button', 'Inserts clipboard text at the cursor or replaces the selection. If clipboard access is blocked, paste directly into Instrument.'],
  ['copy', 'Copy', 'button', 'Copies the selection or the whole editor when no text is selected.'],
  ['delete', 'Clear', 'button', 'Clears the editor without removing saved playlist entries.'],
  ['alpha', 'Multicolor', 'button', 'Highlights the text already spoken in Instrument. Updates by word when the voice reports word positions, or after each completed passage otherwise.'],
  ['controls', 'Controls', 'module', 'Choose a voice and adjust how the text is read.'],
  ['speech', 'Voice', 'menu', 'Lists English voices available to the browser. Changing Voice during playback takes effect at the next word boundary or after the current passage. On-device voices process text locally. Online voices may send text to their voice provider. Pekosoft doesn’t receive it.'],
  ['play', 'Play', 'button', 'Starts or resumes speech. While speaking, the button pauses playback.'],
  ['pause', 'Pause', 'button', 'Pauses speech. Press Play to resume.'],
  ['loop', 'Loop', 'button', 'Repeats the current selection, whole text or playlist entry until stopped. Voice previews do not repeat.'],
  ['stop', 'Stop', 'button', 'Stops speaking. Play starts again from the selected text or the beginning of the editor.'],
  ['speech', 'Preview voice', 'button', 'Plays a sample using the chosen voice without changing the editor.'],
  ['field', 'Speed', 'field', 'Sets speech speed. A value of 1 is normal. You can adjust it during playback. The change takes effect at the next word boundary, or after the current passage if the voice does not report word boundaries.'],
  ['field', 'Pitch', 'field', 'Sets speech pitch. A value of 1 is normal. You can adjust it during playback. The change takes effect at the next word boundary, or after the current passage if the voice does not report word boundaries.'],
  ['sound', 'Volume', 'slider', 'Adjusts listening volume before or during playback. Changes take effect at the next word boundary or after the current passage. Global Sound and Volume also apply.'],
  ['download', 'Download', 'button', 'Requires audio from the selected voice. Browser voices play directly without exposing their audio to the page, so they cannot be downloaded or opened in Audio Player.'],
  ['download', 'Format', 'menu', 'Lists the audio formats available to Pekosoft in the browser. A supported format does not make a browser voice downloadable.'],
  ['view_list', 'Playlist', 'module', 'Stores named text and voice settings in this browser. Shows each entry’s index, voice, word count and when it was added. Entries saved before timestamps were recorded show no date or time. Use the row buttons to play, reopen or remove an entry. Select an entry to move it.'],
  ['field', 'Name', 'field', 'Names an entry before you add it to Playlist. Leave it blank to use the first words.'],
  ['plus', 'Add', 'button', 'Adds the selected text, or the whole editor, with the current voice settings. Available in Controls and Playlist. Enter a name or leave it blank to use the first words.'],
  ['download', 'Save', 'button', 'Updates the opened entry with the whole editor and the current voice settings.'],
  ['arrow_up', 'Move up', 'button', 'Moves the selected entry up in the saved order.'],
  ['arrow_down', 'Move down', 'button', 'Moves the selected entry down in the saved order.'],
  ['meter', 'Meters', 'module', 'Browser voices play directly without exposing their audio to the page, so their signal cannot be metered.'],
];
foreach ($features as [$icon, $label, $kind, $description]):
?>
<div class="feature-row <?= $kind === 'module' ? 'module' : 'border' ?>">
  <svg class="standard-image-help" aria-hidden="true"><use href="/icons.svg#<?= $icon ?>"></use></svg>
  <div class="justify">
    <h1><?= $label ?><?php if ($kind !== ''): ?> <span class="object"><?= $kind ?></span><?php endif; ?></h1>
    <?= $description ?>
  </div>
</div>
<?php endforeach; ?>
