<?php // Moving parts sit inside their original tool symbols, never on the whole icon. ?>
<?php switch ($slug) {
  case 'audio_calculator': ?>
    <rect x="110" y="61" width="292" height="246" fill="#000"/>
    <?php foreach ([128,192,288,352] as $column => $x): ?>
      <?php for ($bit = 0; $bit < 4; $bit++): ?>
        <rect x="<?= $x ?>" y="<?= 272 - 64 * $bit ?>" width="32" height="24" data-beta-meter="<?= $column ?>" data-bit="<?= $bit ?>" fill="#fff"/>
      <?php endfor; ?>
    <?php endforeach; ?>
    <?php foreach ([[143,416],[256,416],[355,416]] as [$x,$y]): ?>
      <rect data-beta-press x="<?= $x - 38 ?>" y="<?= $y - 44 ?>" width="76" height="88" rx="6" fill="none" stroke="#fff" stroke-width="7" visibility="hidden"/>
    <?php endforeach; ?>
    <?php break;
  case 'audio_player': ?>
    <path data-beta-wave fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>
    <path data-beta-head d="M20 30V130" stroke="#fff" stroke-width="8"/>
    <?php foreach ([94,256,416] as $x): ?>
      <rect data-beta-press x="<?= $x - 55 ?>" y="196" width="110" height="120" rx="8" fill="none" stroke="#000" stroke-width="10" visibility="hidden"/>
    <?php endforeach; ?>
    <?php break;
  case 'bpm_circle': ?>
    <path data-beta-sector fill="#000"/>
    <circle data-beta-beat cx="256" cy="256" r="24" fill="#fff"/>
    <?php break;
  case 'bpm_curve': ?>
    <path data-beta-curve d="M48 341 Q150 341 256 171 Q362 341 464 341" fill="none" stroke="#fff" stroke-width="34" stroke-linecap="round"/>
    <circle data-beta-node cx="48" cy="341" r="46" fill="#fff"/>
    <circle data-beta-node cx="256" cy="171" r="46" fill="#fff"/>
    <circle data-beta-node cx="464" cy="341" r="46" fill="#fff"/>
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
    <?php foreach ([[112,112],[400,110],[112,400],[400,400]] as [$x,$y]): ?>
      <circle data-beta-press cx="<?= $x ?>" cy="<?= $y ?>" r="41" fill="none" stroke="#000" stroke-width="10" visibility="hidden"/>
    <?php endforeach; ?>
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
    <text data-beta-speech x="256" y="226" text-anchor="middle" font-size="66" font-weight="bold" fill="#000"></text>
    <path data-beta-wave fill="none" stroke="#000" stroke-width="7" stroke-linecap="round"/>
    <?php break;
  case 'system': ?>
    <text x="112" y="155" font-size="24" font-weight="bold" fill="#000">CPU</text>
    <text x="112" y="211" font-size="24" font-weight="bold" fill="#000">RAM</text>
    <rect x="195" y="130" width="204" height="28" rx="3" fill="none" stroke="#000" stroke-width="5"/>
    <rect x="195" y="186" width="204" height="28" rx="3" fill="none" stroke="#000" stroke-width="5"/>
    <rect data-beta-system x="202" y="136" width="40" height="16" fill="#000"/>
    <rect data-beta-system x="202" y="192" width="120" height="16" fill="#000"/>
    <?php break;
  case 'tuner': ?>
    <path d="M216 150Q256 103 296 150M256 111V129" fill="none" stroke="#fff" stroke-width="5"/>
    <path data-beta-needle d="M256 199V137" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <text data-beta-note x="256" y="248" text-anchor="middle" font-size="54" font-weight="bold" fill="#fff">A</text>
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
