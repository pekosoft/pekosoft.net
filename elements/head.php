<?php
$currentScript = basename($_SERVER['SCRIPT_NAME']);
$requestPath = trim(parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) ?? '', '/');
$toolPages = ["metronome.php", "bpm_calculator.php", "tap_pad.php", "turntable.php", "clock.php", "system.php", "bpm_circle.php", "bpm_curve.php", "circle_of_fifths.php", "drum_machine.php", "audio_player.php", "video_player.php", "piano.php", "guitar.php", "audio_calculator.php", "icons.php", "tuner.php", "visualizer.php", "reference.php", "notepad.php", "speech.php", "synthesizer.php"];
$toolSlugs = array_map(function ($toolPage) {
	return pathinfo($toolPage, PATHINFO_FILENAME);
}, $toolPages);
$releaseName = isset($releaseName) ? $releaseName : '';
$releaseTitleMap = [
	'metronome' => 'Metronome',
	'metronome.php' => 'Metronome',
	'bpm_calculator' => 'BPM Calculator',
	'bpm_calculator.php' => 'BPM Calculator',
	'tap_pad' => 'Tap Pad',
	'tap_pad.php' => 'Tap Pad',
	'turntable' => 'Turntable',
	'turntable.php' => 'Turntable',
	'clock' => 'Clock',
	'clock.php' => 'Clock',
	'system' => 'System',
	'system.php' => 'System',
	'bpm_circle' => 'BPM Circle',
	'bpm_circle.php' => 'BPM Circle',
	'bpm_curve' => 'BPM Curve',
	'bpm_curve.php' => 'BPM Curve',
	'circle_of_fifths' => 'Circle Of Fifths',
	'circle_of_fifths.php' => 'Circle Of Fifths',
	'drum_machine' => 'Drum Machine',
	'drum_machine.php' => 'Drum Machine',
	'audio_player' => 'Audio Player',
	'audio_player.php' => 'Audio Player',
	'video_player' => 'Video Player',
	'video_player.php' => 'Video Player',
	'piano' => 'Piano',
	'piano.php' => 'Piano',
	'guitar' => 'Guitar',
	'guitar.php' => 'Guitar',
	'audio_calculator' => 'Audio Calculator',
	'audio_calculator.php' => 'Audio Calculator',
	'icons' => 'Icons',
	'icons.php' => 'Icons',
	'tuner' => 'Tuner',
	'tuner.php' => 'Tuner',
	'visualizer' => 'Visualizer',
	'visualizer.php' => 'Visualizer',
	'reference' => 'Reference',
	'reference.php' => 'Reference',
	'notepad' => 'Notepad',
	'notepad.php' => 'Notepad',
	'speech' => 'Speech',
	'speech.php' => 'Speech',
	'synthesizer' => 'Synthesizer',
	'synthesizer.php' => 'Synthesizer',
	'index' => 'Pekosoft',
	'index.php' => 'Pekosoft',
	'help' => 'Help',
	'help.php' => 'Help',
	'history' => 'History',
	'history.php' => 'History',
	'about' => 'About',
	'about.php' => 'About',
	'beta' => 'Beta',
	'beta.php' => 'Beta',
	'dev' => 'Dev',
	'dev.php' => 'Dev',
	'buy_us_coffee' => 'Buy Us Coffee',
	'buy_us_coffee.php' => 'Buy Us Coffee',
	'updates' => 'Updates',
	'updates.php' => 'Updates',
	'stats' => 'Stats',
	'stats.php' => 'Stats',
	'contact' => 'Contact',
	'contact.php' => 'Contact',
	'demo' => 'Demo',
	'demo.php' => 'Demo',
];

if ($releaseName === '') {
	$releaseName = $releaseTitleMap[$requestPath] ?? $releaseTitleMap[$currentScript] ?? '';
}
if ($releaseName === '' && $requestPath !== '') {
	$releaseName = $releaseTitleMap[$requestPath . '.php'] ?? '';
}
if (in_array($currentScript, $toolPages, true) || in_array($requestPath, $toolSlugs, true)) {
	echo "<script>document.documentElement.classList.add('modules-page', 'modules-loading');</script>";
}
$sectionTitleMap = [
	'help.php' => 'Help',
	'history.php' => 'History',
	'about.php' => 'About',
];
$sectionTitle = $sectionTitleMap[$currentScript] ?? '';
$releaseSlug = isset($_GET['t']) && is_string($_GET['t']) ? basename($_GET['t']) : '';
$releaseTitle = $releaseTitleMap[$releaseSlug] ?? $releaseTitleMap[$releaseSlug . '.php'] ?? '';
$documentTitle = $sectionTitle && $releaseTitle
	? ($releaseSlug === 'index' ? 'Pekosoft - ' . $sectionTitle : 'Pekosoft - ' . $sectionTitle . ' - ' . $releaseTitle)
	: ($releaseName && $releaseName !== 'Pekosoft' ? 'Pekosoft - ' . $releaseName : 'Pekosoft');
$canonicalSlug = $requestPath !== '' ? $requestPath : pathinfo($currentScript, PATHINFO_FILENAME);
$canonicalSlug = $canonicalSlug === 'index' ? '' : $canonicalSlug;
$canonicalUrl = 'https://pekosoft.net' . ($canonicalSlug !== '' ? '/' . $canonicalSlug : '');
$previewSlug = $releaseTitle !== '' && $sectionTitle !== ''
	? $releaseSlug
	: pathinfo($canonicalSlug, PATHINFO_FILENAME);
if ($sectionTitle && $releaseTitle) {
	$canonicalUrl .= '?t=' . rawurlencode($releaseSlug);
}
$previewDescription = 'Free online audio tools.';
if ($sectionTitle === '' && $previewSlug === 'video_player') {
	$previewDescription = 'Play, record and edit video with a synced audio waveform. Export the edited video without changing the source.';
}
$referenceTableTitles = [
	'bpm' => 'BPM',
	'tempi' => 'Italian tempi',
	'notes' => 'Notes',
	'scales' => 'Scales',
	'chords' => 'Chords',
	'prefixes' => 'Metric prefixes',
	'cables' => 'Cables',
];
if ($previewSlug === 'reference' && $sectionTitle === '') {
	$referenceTable = isset($_GET['a']) && is_string($_GET['a']) ? $_GET['a'] : '';
	$previewDescription = 'Reference tables for BPM, Italian tempi, notes, scales, chords, metric prefixes and cables.';
	if (isset($referenceTableTitles[$referenceTable])) {
		$documentTitle .= ' - ' . $referenceTableTitles[$referenceTable];
		$canonicalUrl .= '?a=' . rawurlencode($referenceTable);
		if ($referenceTable === 'cables') {
			$previewDescription = 'Compare USB, HDMI, DisplayPort, Thunderbolt, Ethernet, audio and other cable formats, with connector types, technical specifications and sources.';
		}
	}
}
$ogImage = 'https://pekosoft.net/png/og/index.png';
if ($previewSlug !== '') {
	$ogImagePng = $_SERVER['DOCUMENT_ROOT'] . '/png/og/' . $previewSlug . '.png';
	if (file_exists($ogImagePng)) {
		$ogImage = 'https://pekosoft.net/png/og/' . $previewSlug . '.png';
	}
}
?>
<script>
try {
	const resetStorageLockKey = 'pekosoft.reset-storage-lock';
	const nativeSetItem = Storage.prototype.setItem;
	Storage.prototype.setItem = function (key, value) {
		if (this === localStorage && sessionStorage.getItem(resetStorageLockKey) === '1') return;
		nativeSetItem.call(this, key, value);
	};

	const releaseResetStorageLock = (event) => {
		if (!event.isTrusted) return;
		sessionStorage.removeItem(resetStorageLockKey);
	};
	document.addEventListener('pointerdown', releaseResetStorageLock, true);
	document.addEventListener('keydown', releaseResetStorageLock, true);
} catch (_) {}

try {
	let theme = localStorage.getItem('global.theme');
	if (theme !== 'dark' && theme !== 'light') {
		const legacyMode = localStorage.getItem('global.mode');
		const legacySemantics = localStorage.getItem('global.mode_semantics');
		theme = legacySemantics === 'dark-default-v2'
			? (legacyMode === 'light' ? 'light' : 'dark')
			: (legacyMode === 'dark' ? 'light' : 'dark');
		localStorage.setItem('global.theme', theme);
		localStorage.removeItem('global.mode');
		localStorage.removeItem('global.mode_semantics');
	}
	if (theme === 'light') {
		document.documentElement.classList.add('invert-colors');
	}
	if (localStorage.getItem('global.layout') !== 'false') {
		document.documentElement.classList.add('layout-two-columns');
	}
	if (localStorage.getItem('global.maxwidth') === 'false') {
		document.documentElement.classList.add('maxwidth-off');
	}
	if (localStorage.getItem('global.footer') === 'false') {
		document.documentElement.classList.add('footer-hidden');
	}
} catch (_) {}
</script>
<script src="/js/audio_playlist_media.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/audio_playlist_media.js'); ?>"></script>
<script src="/js/pointer_hold.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/pointer_hold.js'); ?>"></script>
<script src="/js/output_volume.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/output_volume.js'); ?>"></script>
<script src="/js/interface_color.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/interface_color.js'); ?>"></script>
<script defer src="/js/control_grid.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/control_grid.js'); ?>"></script>
<title><?php echo htmlspecialchars($documentTitle, ENT_QUOTES, 'UTF-8'); ?></title>
<meta charset="utf-8">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" type="text/css" href="/css/index.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/index.css'); ?>">
<link rel="stylesheet" type="text/css" href="/css/table_views.css?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/css/table_views.css'); ?>">
<script src="/js/table_column_order.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/table_column_order.js'); ?>"></script>
<script src="/js/table_columns.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/table_columns.js'); ?>"></script>
<script src="/js/table_views.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/table_views.js'); ?>"></script>
<script src="/js/guides.js?v=<?php echo filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/guides.js'); ?>"></script>
<link rel="canonical" href="<?php echo htmlspecialchars($canonicalUrl, ENT_QUOTES, 'UTF-8'); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">

<meta property="og:title" content="<?php echo htmlspecialchars($documentTitle, ENT_QUOTES, 'UTF-8'); ?>">
<meta property="og:type" content="website">
<meta property="og:url" content="<?php echo htmlspecialchars($canonicalUrl, ENT_QUOTES, 'UTF-8'); ?>">
<meta property="og:image" content="<?php echo htmlspecialchars($ogImage, ENT_QUOTES, 'UTF-8'); ?>">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:description" content="<?php echo htmlspecialchars($previewDescription, ENT_QUOTES, 'UTF-8'); ?>">
<?php require dirname(__DIR__) . '/site_ui.php'; ?>
<?php
require_once __DIR__ . '/tool_shortcuts.php';
$shortcutRelease = in_array($requestPath, $toolSlugs, true)
    ? $requestPath
    : (in_array($currentScript, $toolPages, true) ? pathinfo($currentScript, PATHINFO_FILENAME) : '');
$shortcutConfig = toolShortcutConfig($shortcutRelease);
$shortcutBindings = array_map(static fn ($row) => array_slice($row, 0, 3), $shortcutConfig['bindings'] ?? []);
$legacyShortcutTooltips = [];
foreach ($shortcutConfig['legacy'] ?? [] as $row) {
    if (isset($row[2])) $legacyShortcutTooltips[] = [$row[0], $row[2], $row[1], $row[4]];
}
if ($shortcutBindings):
?>
<script id="tool-shortcut-config" type="application/json"><?= json_encode($shortcutBindings, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
<?php if ($legacyShortcutTooltips): ?>
<script id="legacy-shortcut-tooltips" type="application/json"><?= json_encode($legacyShortcutTooltips, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
<?php endif; ?>
<?php endif; ?>
<script id="site-shortcut-config" type="application/json"><?= json_encode(siteShortcutConfig(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?></script>
<script defer src="/js/tool_shortcuts.js?v=<?= filemtime($_SERVER['DOCUMENT_ROOT'] . '/js/tool_shortcuts.js') ?>"></script>
