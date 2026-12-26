<?php // Moving parts sit inside their original tool symbols, never on the whole icon. ?>
<?php switch ($slug) {
  case 'audio_calculator': ?>
    <rect x="110" y="61" width="292" height="123" fill="var(--black)"/>
    <?php foreach ([128,192,288,352] as $column => $x): ?>
      <?php for ($row = 0; $row < 2; $row++): ?>
        <rect x="<?= $x ?>" y="<?= 144 - 64 * $row ?>" width="32" height="24" data-beta-meter="<?= $column ?>" data-bit="<?= $row ?>" fill="var(--white)"/>
      <?php endfor; ?>
    <?php endforeach; ?>
    <?php break;
  case 'audio_player': ?>
    <path d="M0 146h512v220H0z M0 378h112v16H0z M400 378h112v16H400z" fill="var(--white)"/>
    <path data-beta-press d="M54 213.5v85l85-42.5z" fill="var(--black)"/>
    <path data-beta-press d="M213.5 213.5h39.844v85H213.5z M258.656 213.5H298.5v85h-39.844z" fill="var(--black)"/>
    <circle data-beta-press cx="416.5" cy="256" r="42.5" fill="var(--black)"/>
    <?php break;
  case 'bpm_circle': ?>
    <?php
    // Keep a consistent gap across rings and subdivisions after the outline stroke.
    $circlePoint = static fn ($radius, $angle) => sprintf('%.3F %.3F',
        256 + $radius * cos($angle), 256 + $radius * sin($angle));
    ?>
    <g data-beta-circle-outline stroke="var(--white)" stroke-width="8" stroke-linejoin="round">
    <?php foreach ([[8, 209, 251], [4, 138, 187], [2, 63, 116]] as [$divisions, $inner, $outer]):
        $step = 2 * M_PI / $divisions;
        $innerInset = asin(12 / $inner);
        $outerInset = asin(12 / $outer);
        for ($piece = 0; $piece < $divisions; $piece++):
            $a = -M_PI / 2 + $piece * $step;
            $b = $a + $step;
            $path = 'M ' . $circlePoint($outer, $a + $outerInset)
                . " A $outer $outer 0 0 1 " . $circlePoint($outer, $b - $outerInset)
                . ' L ' . $circlePoint($inner, $b - $innerInset)
                . " A $inner $inner 0 0 0 " . $circlePoint($inner, $a + $innerInset) . ' Z';
        ?>
        <path data-beta-sector="<?= $divisions ?>" data-beta-segment="<?= $piece ?>" d="<?= $path ?>" fill="var(--white)"/>
    <?php endfor; endforeach; ?>
    </g>
    <?php break;
  case 'bpm_curve': ?>
    <use data-beta-curve href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>" fill="var(--white)"/>
    <line data-beta-curve-playhead x1="48" x2="48" y1="48" y2="464" stroke="var(--white)" stroke-width="8"/>
    <?php break;
  case 'circle_of_fifths': ?>
    <path data-beta-related fill="var(--black)"/><path data-beta-related fill="var(--black)"/><path data-beta-related fill="var(--black)"/>
    <path data-beta-relative-sector fill="var(--black)"/>
    <text data-beta-relative-minor text-anchor="middle" dominant-baseline="middle" font-size="25" font-weight="bold" fill="var(--white)">Am</text>
    <?php foreach (['C','G','D'] as $note): ?>
      <text data-beta-neighbor text-anchor="middle" dominant-baseline="middle" font-size="24" font-weight="bold" fill="var(--white)"><?= $note ?></text>
    <?php endforeach; ?>
    <?php break;
  case 'clock': ?>
    <?php // Clock tool face: 4 hollow cardinal marks, 8 solid intermediate dots. ?>
    <circle cx="256" cy="256" r="256" fill="var(--white)"/>
    <?php foreach ([[256,45.6],[466.4,256],[256,466.4],[45.6,256]] as [$x,$y]): ?>
      <circle data-beta-clock-mark cx="<?= $x ?>" cy="<?= $y ?>" r="11.8" fill="none" stroke="var(--black)" stroke-width="8.8"/>
    <?php endforeach; ?>
    <?php foreach ([[360.96,74.24],[437.76,151.04],[437.76,360.96],[360.96,437.76],[151.04,437.76],[74.24,360.96],[74.24,151.04],[151.04,74.24]] as [$x,$y]): ?>
      <circle data-beta-clock-dot cx="<?= $x ?>" cy="<?= $y ?>" r="8.8" fill="var(--black)"/>
    <?php endforeach; ?>
    <path data-beta-hour d="M256 256V126.5" stroke="var(--black)" stroke-width="8"/>
    <path data-beta-minute d="M256 256V82.4" stroke="var(--black)" stroke-width="8"/>
    <path data-beta-second d="M256 256V58.8" stroke="var(--black)" stroke-width="4"/>
    <circle cx="256" cy="256" r="23.5" fill="var(--black)"/>
    <?php break;
  case 'drum_machine': ?>
    <?php for ($pad = 0; $pad < 12; $pad++): ?>
      <rect data-beta-press x="<?= 72 + $pad % 4 * 96 ?>" y="<?= 168 + intdiv($pad, 4) * 96 ?>" width="64" height="64" fill="var(--black)" visibility="hidden"/>
    <?php endfor; ?>
    <?php break;
  case 'guitar': ?>
    <?php for ($string = 0; $string < 6; $string++): ?>
      <path data-beta-string fill="none" stroke="var(--black)" stroke-width="2.5"/>
    <?php endfor; ?>
    <?php break;
  case 'icons': ?>
    <?php // The four original shapes are full size; only their positions change. ?>
    <g data-beta-shape><path d="M0,0h224v224h-224v-224Z" fill="var(--white)"/></g>
    <g data-beta-shape><path d="M288 0h224L400 224Z" fill="var(--white)"/></g>
    <g data-beta-shape><path d="M112,288l26.44,85.56h85.56l-69.22,52.88l26.44,85.56l-69.22,-52.88l-69.22,52.88l26.44,-85.56l-69.22,-52.88h85.56l26.44,-85.56Z" fill="var(--white)"/></g>
    <g data-beta-shape><path d="M400,288a112,112 0 1,0 0,224a112,112 0 1,0 0,-224Z" fill="var(--white)"/></g>
    <?php break;
  case 'notepad': ?>
    <rect x="134" y="62" width="244" height="390" fill="var(--white)"/>
    <?php for ($line = 0; $line < 4; $line++): ?>
      <rect data-beta-line x="146" y="<?= 104 + 82 * $line ?>" width="0" height="20" fill="var(--black)"/>
    <?php endfor; ?>
    <?php break;
  case 'piano': ?>
    <?php foreach (['M10 0H105.847V329.535H150V512H10Z', 'M207.984 0H304.016V329.538H326V512H186V329.538H207.984Z', 'M406.153 0H502V512H362V329.535H406.153Z'] as $keyPath): ?>
      <path data-beta-piano-key d="<?= $keyPath ?>" fill="var(--white)" stroke="none" stroke-width="14"/>
    <?php endforeach; ?>
    <?php break;
  case 'reference': ?>
    <?php for ($cell = 0; $cell < 6; $cell++): ?>
      <rect data-beta-reference-cell x="211" y="<?= 66 + 44 * $cell ?>" width="188" height="22" fill="var(--white)"/>
    <?php endfor; ?>
    <?php break;
  case 'speech': ?>
    <defs><clipPath id="demo-beta-speech-window">
      <rect x="54" y="160" width="404" height="152"/>
    </clipPath></defs>
    <g clip-path="url(#demo-beta-speech-window)">
      <text data-beta-speech x="458" y="286" font-size="104" font-weight="bold" fill="var(--black)">HELLO WORLD</text>
    </g>
    <?php break;
  case 'synthesizer': ?>
    <path data-beta-synth-wave fill="none" stroke="var(--white)" stroke-width="48" stroke-linecap="butt" stroke-linejoin="miter"/>
    <?php break;
  case 'system': ?>
    <rect data-beta-system x="110" y="136" width="68" height="40" fill="var(--black)"/>
    <rect data-beta-system x="110" y="206" width="170" height="40" fill="var(--black)"/>
    <?php break;
  case 'tuner': ?>
    <path data-beta-fork fill="var(--white)"/>
    <circle data-beta-fork-base cx="256" cy="480" r="32" fill="var(--white)"/>
    <?php break;
  case 'video_player': ?>
    <?php // Split the film symbol at the hinge so the striped arm can close independently. ?>
    <path d="M37 213H512V506H37Z" fill="var(--white)"/>
    <rect data-beta-clapper-label x="88" y="244" width="374" height="60" fill="var(--black)"/>
    <g data-beta-clapper transform="rotate(-18.5 37 213)" fill="var(--white)">
      <path d="M37 153H92L155 213H37Z M172 153H236L299 213H235Z M316 153H380L443 213H379Z M445 153H512V213H508Z"/>
    </g>
    <?php break;
  case 'visualizer': ?>
    <use data-beta-visualizer href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>"></use>
    <?php break;
} ?>
