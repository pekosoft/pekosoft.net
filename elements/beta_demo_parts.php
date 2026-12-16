<?php // Moving parts sit inside their original tool symbols, never on the whole icon. ?>
<?php switch ($slug) {
  case 'audio_calculator': ?>
    <rect x="110" y="61" width="292" height="123" fill="#000"/>
    <?php foreach ([128,192,288,352] as $column => $x): ?>
      <?php for ($row = 0; $row < 2; $row++): ?>
        <rect x="<?= $x ?>" y="<?= 144 - 64 * $row ?>" width="32" height="24" data-beta-meter="<?= $column ?>" data-bit="<?= $row ?>" fill="#fff"/>
      <?php endfor; ?>
    <?php endforeach; ?>
    <?php break;
  case 'audio_player': ?>
    <g data-beta-press visibility="hidden">
      <rect x="27" y="187" width="137" height="138" fill="#000"/>
      <path d="M54 298.5v-85l85 42.5z" fill="#fff"/>
    </g>
    <g data-beta-press visibility="hidden">
      <rect x="349" y="187" width="135" height="138" fill="#000"/>
      <circle cx="416.5" cy="256" r="42.5" fill="#fff"/>
    </g>
    <?php break;
  case 'bpm_circle': ?>
    <?php foreach ([8, 4, 2] as $division): ?>
      <path data-beta-sector="<?= $division ?>" fill="#000"/>
    <?php endforeach; ?>
    <path data-beta-beat stroke="#fff" stroke-width="9" stroke-linecap="round"/>
    <?php break;
  case 'bpm_curve': ?>
    <path data-beta-curve fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
    <path data-beta-curve-played fill="none" stroke="#fff" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
    <circle data-beta-node r="42" fill="#fff"/>
    <circle data-beta-node r="42" fill="#fff"/>
    <circle data-beta-node r="42" fill="#fff"/>
    <?php break;
  case 'circle_of_fifths': ?>
    <path data-beta-related fill="#000"/><path data-beta-related fill="#000"/><path data-beta-related fill="#000"/>
    <circle cx="256" cy="256" r="70" fill="none" stroke="#fff" stroke-width="8"/>
    <text data-beta-note x="256" y="280" text-anchor="middle" font-size="68" font-weight="bold" fill="#fff">C</text>
    <?php foreach (['C','G','D'] as $note): ?>
      <text data-beta-neighbor text-anchor="middle" dominant-baseline="middle" font-size="24" font-weight="bold" fill="#fff"><?= $note ?></text>
    <?php endforeach; ?>
    <?php break;
  case 'clock': ?>
    <circle cx="256" cy="256" r="240" fill="none" stroke="#fff" stroke-width="32"/>
    <path d="M256 48V77M256 435V464M48 256H77M435 256H464" stroke="#fff" stroke-width="10"/>
    <path data-beta-hour d="M256 256V144" stroke="#fff" stroke-width="27" stroke-linecap="round"/>
    <path data-beta-minute d="M256 256V92" stroke="#fff" stroke-width="19" stroke-linecap="round"/>
    <path data-beta-second d="M256 287V82" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="256" cy="256" r="17" fill="#fff"/>
    <?php break;
  case 'drum_machine': ?>
    <?php for ($pad = 0; $pad < 12; $pad++): ?>
      <rect data-beta-press x="<?= 72 + $pad % 4 * 96 ?>" y="<?= 168 + intdiv($pad, 4) * 96 ?>" width="64" height="64" fill="#000" visibility="hidden"/>
    <?php endfor; ?>
    <?php break;
  case 'guitar': ?>
    <?php for ($string = 0; $string < 6; $string++): ?>
      <path data-beta-string fill="none" stroke="#000" stroke-width="2.5"/>
    <?php endfor; ?>
    <?php break;
  case 'icons': ?>
    <?php // The four original shapes are full size; only their positions change. ?>
    <g data-beta-shape><path d="M0,0h224v224h-224v-224Z" fill="#fff"/></g>
    <g data-beta-shape><path d="M288 0h224L400 224Z" fill="#fff"/></g>
    <g data-beta-shape><path d="M112,288l26.44,85.56h85.56l-69.22,52.88l26.44,85.56l-69.22,-52.88l-69.22,52.88l26.44,-85.56l-69.22,-52.88h85.56l26.44,-85.56Z" fill="#fff"/></g>
    <g data-beta-shape><path d="M400,288a112,112 0 1,0 0,224a112,112 0 1,0 0,-224Z" fill="#fff"/></g>
    <?php break;
  case 'notepad': ?>
    <rect x="134" y="62" width="244" height="390" fill="#fff"/>
    <?php for ($line = 0; $line < 8; $line++): ?>
      <rect data-beta-line x="146" y="<?= 71 + 50 * $line ?>" width="0" height="20" fill="#000"/>
    <?php endfor; ?>
    <path data-beta-caret d="M146 65V97" stroke="#000" stroke-width="8"/>
    <?php break;
  case 'piano': ?>
    <?php foreach ([15,191,367] as $x): ?>
      <rect data-beta-press x="<?= $x ?>" y="456" width="130" height="48" fill="#000" visibility="hidden"/>
    <?php endforeach; ?>
    <?php break;
  case 'reference': ?>
    <rect x="215" y="88" width="220" height="146" rx="8" fill="#000"/>
    <?php for ($line = 0; $line < 3; $line++): ?>
      <rect x="235" y="<?= 107 + 42 * $line ?>" width="<?= 175 - 17 * $line ?>" height="10" fill="#fff"/>
      <rect data-beta-press x="221" y="<?= 97 + 42 * $line ?>" width="202" height="30" rx="4" fill="none" stroke="#fff" stroke-width="4" visibility="hidden"/>
    <?php endfor; ?>
    <?php break;
  case 'speech': ?>
    <defs><clipPath id="demo-beta-speech-window">
      <rect x="54" y="160" width="404" height="152"/>
    </clipPath></defs>
    <g clip-path="url(#demo-beta-speech-window)">
      <text data-beta-speech x="458" y="275" font-size="72" font-weight="bold" fill="#000">HELLO</text>
    </g>
    <?php break;
  case 'system': ?>
    <rect data-beta-system x="110" y="136" width="68" height="40" fill="#000"/>
    <rect data-beta-system x="110" y="206" width="170" height="40" fill="#000"/>
    <?php break;
  case 'tuner': ?>
    <path d="M176 272a80 80 0 0 0 160 0h-32a48 48 0 0 1-96 0h-32Z M240 336h32v144h-32Z" fill="#fff"/>
    <circle cx="256" cy="480" r="32" fill="#fff"/>
    <path data-beta-prong d="M176 272V0h32v272Z" fill="#fff"/>
    <path data-beta-prong d="M304 272V0h32v272Z" fill="#fff"/>
    <?php break;
  case 'video_player': ?>
    <rect x="120" y="244" width="375" height="60" fill="#000"/>
    <path d="M147 276H466" stroke="#fff" stroke-width="6"/>
    <rect data-beta-head x="142" y="257" width="14" height="38" fill="#fff"/>
    <path data-beta-play d="M175 350V455L271 402Z" fill="#000"/>
    <path data-beta-pause d="M175 354H202V450H175ZM235 354H262V450H235Z" fill="#000" visibility="hidden"/>
    <?php break;
  case 'visualizer': ?>
    <circle cx="256" cy="256" r="106" fill="#000" stroke="#fff" stroke-width="5"/>
    <path data-beta-wave fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round"/>
    <?php break;
} ?>
