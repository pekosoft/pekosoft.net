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
    <path d="M0 146h512v220H0z M0 378h112v16H0z M400 378h112v16H400z" fill="#fff"/>
    <path data-beta-press d="M54 213.5v85l85-42.5z" fill="#000"/>
    <path data-beta-press d="M213.5 213.5h39.844v85H213.5z M258.656 213.5H298.5v85h-39.844z" fill="#000"/>
    <circle data-beta-press cx="416.5" cy="256" r="42.5" fill="#000"/>
    <?php break;
  case 'bpm_circle': ?>
    <g data-beta-circle-outline transform="translate(5.12 5.12) scale(.98)" stroke="#fff" stroke-width="8" stroke-linejoin="round">
    <path data-beta-sector="8" data-beta-segment="0" d="M262,.076v58.023c50.148,1.493,95.607,21.632,129.693,53.723l41.033-41.033 C388.122,28.216,328.162,1.598,262,.076Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="1" d="M441.211,79.274l-41.033,41.033c32.092,34.085,52.23,79.545,53.723,129.693h58.023 c-1.522-66.162-28.14-126.122-70.713-170.726Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="2" d="M511.924,262h-58.023c-1.493,50.148-21.632,95.607-53.723,129.693l41.033,41.033 c42.573-44.604,69.19-104.564,70.713-170.726Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="3" d="M391.693,400.178c-34.085,32.092-79.545,52.23-129.693,53.723v58.023 c66.162-1.522,126.122-28.14,170.726-70.713l-41.033-41.033Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="4" d="M250,511.924v-58.023c-50.148-1.493-95.607-21.632-129.693-53.723l-41.033,41.033 c44.604,42.573,104.564,69.19,170.726,70.713Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="5" d="M70.789,432.726l41.033-41.033c-32.092-34.085-52.23-79.545-53.723-129.693H.076 c1.522,66.162,28.14,126.122,70.713,170.726Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="6" d="M.076,250h58.023c1.493-50.148,21.632-95.607,53.723-129.693l-41.033-41.033 C28.216,123.878,1.598,183.838.076,250Z" fill="#fff"/>
    <path data-beta-sector="8" data-beta-segment="7" d="M120.307,111.822c34.085-32.091,79.545-52.23,129.693-53.723V.076 c-66.162,1.522-126.122,28.14-170.726,70.713l41.033,41.033Z" fill="#fff"/>
    <path data-beta-sector="4" data-beta-segment="0" d="M262,122.14c69.231,3.052,124.808,58.629,127.86,127.86h52.034 c-3.106-97.954-81.94-176.788-179.894-179.894v52.034Z" fill="#fff"/>
    <path data-beta-sector="4" data-beta-segment="1" d="M389.86,262c-3.052,69.231-58.629,124.808-127.86,127.86v52.034 c97.954-3.106,176.788-81.94,179.894-179.894h-52.034Z" fill="#fff"/>
    <path data-beta-sector="4" data-beta-segment="2" d="M250,389.86c-69.231-3.052-124.808-58.629-127.86-127.86h-52.034 c3.106,97.954,81.94,176.788,179.894,179.894v-52.034Z" fill="#fff"/>
    <path data-beta-sector="4" data-beta-segment="3" d="M122.14,250c3.052-69.231,58.629-124.808,127.86-127.86v-52.034 c-97.954,3.106-176.788,81.94-179.894,179.894h52.034Z" fill="#fff"/>
    <path data-beta-sector="2" data-beta-segment="0" d="M262,134.148v58.141c32.531,3.026,58,30.389,58,63.711s-25.469,60.685-58,63.711v58.141 c64.591-3.128,116-56.485,116-121.852s-51.409-118.723-116-121.852Z" fill="#fff"/>
    <path data-beta-sector="2" data-beta-segment="1" d="M250,319.711c-32.531-3.026-58-30.389-58-63.711s25.469-60.685,58-63.711v-58.141 c-64.591,3.128-116,56.485-116,121.852s51.409,118.723,116,121.852v-58.141Z" fill="#fff"/>
    </g>
    <?php break;
  case 'bpm_curve': ?>
    <use data-beta-curve href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>" fill="#fff"/>
    <line data-beta-curve-playhead x1="48" x2="48" y1="48" y2="464" stroke="#fff" stroke-width="8"/>
    <?php break;
  case 'circle_of_fifths': ?>
    <path data-beta-related fill="#000"/><path data-beta-related fill="#000"/><path data-beta-related fill="#000"/>
    <path data-beta-relative-sector fill="#000"/>
    <text data-beta-relative-minor text-anchor="middle" dominant-baseline="middle" font-size="25" font-weight="bold" fill="#fff">Am</text>
    <?php foreach (['C','G','D'] as $note): ?>
      <text data-beta-neighbor text-anchor="middle" dominant-baseline="middle" font-size="24" font-weight="bold" fill="#fff"><?= $note ?></text>
    <?php endforeach; ?>
    <?php break;
  case 'clock': ?>
    <?php // Clock tool face: 4 hollow cardinal marks, 8 solid intermediate dots. ?>
    <circle cx="256" cy="256" r="256" fill="#fff"/>
    <?php foreach ([[256,45.6],[466.4,256],[256,466.4],[45.6,256]] as [$x,$y]): ?>
      <circle data-beta-clock-mark cx="<?= $x ?>" cy="<?= $y ?>" r="11.8" fill="none" stroke="#000" stroke-width="8.8"/>
    <?php endforeach; ?>
    <?php foreach ([[360.96,74.24],[437.76,151.04],[437.76,360.96],[360.96,437.76],[151.04,437.76],[74.24,360.96],[74.24,151.04],[151.04,74.24]] as [$x,$y]): ?>
      <circle data-beta-clock-dot cx="<?= $x ?>" cy="<?= $y ?>" r="8.8" fill="#000"/>
    <?php endforeach; ?>
    <path data-beta-hour d="M256 256V126.5" stroke="#000" stroke-width="8"/>
    <path data-beta-minute d="M256 256V82.4" stroke="#000" stroke-width="8"/>
    <path data-beta-second d="M256 256V58.8" stroke="#000" stroke-width="4"/>
    <circle cx="256" cy="256" r="23.5" fill="#000"/>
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
    <?php for ($line = 0; $line < 4; $line++): ?>
      <rect data-beta-line x="146" y="<?= 104 + 82 * $line ?>" width="0" height="20" fill="#000"/>
    <?php endfor; ?>
    <?php break;
  case 'piano': ?>
    <?php foreach (['M10 0H105.847V329.535H150V512H10Z', 'M207.984 0H304.016V329.538H326V512H186V329.538H207.984Z', 'M406.153 0H502V512H362V329.535H406.153Z'] as $keyPath): ?>
      <path data-beta-piano-key d="<?= $keyPath ?>" fill="#fff" stroke="none" stroke-width="14"/>
    <?php endforeach; ?>
    <?php break;
  case 'reference': ?>
    <path d="M256 404C194 375 118 365 18 376V90C113 80 200 90 256 120C312 90 399 80 494 90V376C394 365 318 375 256 404Z" fill="#fff" stroke="#000" stroke-width="8"/>
    <path d="M256 120V404" stroke="#000" stroke-width="8"/>
    <path data-beta-reference-left fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/>
    <path data-beta-reference-right fill="none" stroke="#000" stroke-width="11" stroke-linecap="round"/>
    <g data-beta-reference-turn visibility="hidden">
      <path data-beta-reference-leaf fill="#fff" stroke="#000" stroke-width="9" stroke-linejoin="round"/>
      <path data-beta-reference-ink fill="none" stroke="#000" stroke-width="9" stroke-linecap="round"/>
    </g>
    <?php break;
  case 'speech': ?>
    <defs><clipPath id="demo-beta-speech-window">
      <rect x="54" y="160" width="404" height="152"/>
    </clipPath></defs>
    <g clip-path="url(#demo-beta-speech-window)">
      <text data-beta-speech x="458" y="286" font-size="104" font-weight="bold" fill="#000">HELLO WORLD</text>
    </g>
    <?php break;
  case 'synthesizer': ?>
    <path data-beta-synth-wave fill="none" stroke="#fff" stroke-width="68" stroke-linecap="round" stroke-linejoin="round"/>
    <?php break;
  case 'system': ?>
    <rect data-beta-system x="110" y="136" width="68" height="40" fill="#000"/>
    <rect data-beta-system x="110" y="206" width="170" height="40" fill="#000"/>
    <?php break;
  case 'tuner': ?>
    <path data-beta-fork fill="#fff"/>
    <circle data-beta-fork-base cx="256" cy="480" r="32" fill="#fff"/>
    <?php break;
  case 'video_player': ?>
    <?php // Split the film symbol at the hinge so the striped arm can close independently. ?>
    <path d="M37 213H512V506H37Z" fill="#fff"/>
    <rect data-beta-clapper-label x="88" y="244" width="374" height="60" fill="#000"/>
    <g data-beta-clapper transform="rotate(-18.5 37 213)" fill="#fff">
      <path d="M37 153H92L155 213H37Z M172 153H236L299 213H235Z M316 153H380L443 213H379Z M445 153H512V213H508Z"/>
    </g>
    <?php break;
  case 'visualizer': ?>
    <use data-beta-visualizer href="/icons.svg?v=<?= $iconVersion ?>#<?= $icon ?>"></use>
    <?php break;
} ?>
