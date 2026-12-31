# Pekosoft

**Free online audio tools.**

Pekosoft is a browser-based collection of audio tools built around clarity, speed, and restraint. The project focuses on practical timing, rhythm, and reference utilities that run directly on the web, with no installation, no subscriptions, no ads, and no unnecessary clutter.

Pekosoft is intentionally small, direct, and modern. It is designed to feel fast, readable, and focused on function.

## Official tools

Use the same order for the four official tools on the front page, in the TOC, in Play and swipe navigation, in General Help, and in the Demo:

- **Metronome**
- **BPM Calculator**
- **Tap Pad**
- **Turntable**

## Beta tools

Use the same alphabetical order on the Beta page, in the TOC, in Beta Help and in Beta navigation. Both General Help and Beta Help link the tool names to their tool pages.

- **Audio Calculator**
- **Audio Player**
- **BPM Circle**
- **BPM Curve**
- **Circle Of Fifths**
- **Clock**
- **Drum Machine**
- **Guitar**
- **Icons**
- **Notepad**
- **Piano**
- **Reference**
- **Speech**
- **System**
- **Tuner**
- **Video Player**
- **Visualizer**

The front page and Beta page share the tool-card grid in `css/index.css`, with
16px transparent row and column gaps that reveal the page background. Card
content is centered, with 12px top padding and 8px side and bottom padding. Complete a partial final row
with empty cards in the same background as the real cards. Match the active
column count as the layout changes. Empty cards have no text, links, or keyboard
focus and are hidden from assistive technology. Do not add a row to a full grid.

## What Pekosoft stands for

Pekosoft is built around a clear set of values:

- **Free** — no paywall, no plans, no subscriptions
- **Source available** — source code can be viewed on GitHub under the repository licence
- **Ad-free** — no advertising, no third-party tracking, no noise
- **Modern** — current standards and modern web practices
- **Simple** — only essential features make the final cut
- **Online** — runs on the web and lives in the browser
- **Inline** — opens directly in the browser, with no separate app workflow
- **Documented** — features are described in Help files and updates are logged in History files
- **Secure** — served over HTTPS with modern handling and structure
- **Responsive** — designed for phone, tablet, laptop, and desktop
- **Automatically updated** — improvements are deployed centrally
- **Lightweight** — compact, efficient, simple
- **Accessible** — large text, high contrast, keyboard access, ARIA labels, and clean structure
- **Customizable** — tool settings can be adjusted per session, and global preferences are saved locally in `localStorage`

## Brand voice

Use `Pekosoft` as the front page's HTML title and `Pekosoft - Page` on other
pages, including `Pekosoft - Tap Pad`. Keep Open Graph titles in the same
brand-first order. This title convention applies to every registered site.

Use **Free online audio tools.** as Pekosoft's sole product description in site metadata and sharing previews. End the front-page intro with "Fast, responsive and straightforward to use." after the tool links. Keep functional descriptions of individual tools. General Help introduces the site with: "Pekosoft is free online audio tools. Have fun with Metronome, BPM Calculator, Tap Pad and Turntable."

Keep social posts and other promotional copy minimal. Use only the existing front-page one-liners for tool descriptions. Do not invent descriptions, slogans or calls to action such as "Try it at pekosoft.net".

- Metronome: "For keeping time."
- BPM Calculator: "For tempo calculations."
- Tap Pad: "For tapping tempo."
- Turntable: "For visualizing RPM."

Use these launch hashtags: #Pekosoft #AudioTools #OnlineAudioTools #MusicProduction #Beatmaking #MusicTools #Metronome #MetronomeEmulator #BPMCalculator #TapPad #Turntable #TurntableEmulator #BPM #RPM #FocusStudios

We are:

- practical
- experimental
- direct
- visual
- functional

## Visual identity

Pekosoft uses a minimal and recognizable visual system.

### Palette

Core colors:

- **Blue** — `#0080ff`
- **Magenta** — `#ff00ff`
- **Dark grey** — `#222`
- **Medium grey** — `#444`
- **White** — `#fff`
- **Black** — `#000`

### Typography

Pekosoft uses a very small font stack:

- **Arial** for interface and general text, as regular and bold
- **Consolas** for code and monospace presentation, as regular

Both are sans- serif. 

### Layout and styling principles

The visual language is based on:

- dark backgrounds
- high contrast
- large readable type
- square edges
- no gradients
- no rounded corners
- no decorative effects
- SVG-based visuals and icons
- clean spacing and straightforward alignment
- **No `!important` declarations under any circumstances.** Use selector specificity and CSS cascade instead.

That stripped-down look is part of the product identity.

Calculator icons use portrait housings with subtly rounded corners. The BPM Calculator's beamed notes use one continuous outline, with stems meeting the oval noteheads at vertical tangents.

Build the shared lock icon as one continuous filled outline, preserving its silhouette and shackle opening without antialiasing seams between the shackle and body.

Show the homepage intro as the first content panel, followed by the Demo without autoplay. Display a large Play button until the visitor starts it, with no audio or timeline progress beforehand. Reuse the standalone Demo in an embedded frame and retain its playback controls. Let its bordered section fill the available content width, including with sidebars open, and cap the frame's height at 450px rather than limiting its width. Keep the presentation at 16:9 on phones and larger screens. Fit it proportionally inside the frame without stretching or cropping, centering it in any unused space. Place the four official tool icons below it, each with its existing name and functional description directly beneath the icon. Keep two tools per row on phones and increase to four only when the available content width reaches 1040px. Keep tool names as large blue linked headings, with descriptions in separate regular-weight white paragraphs and no hyphen separators. Put the social links, copyright and Focus Studios credits together inside the shared 4px grey border. Use matching top and bottom padding for the credits, without extra space below the Focus Studios logo.

Use matching 16px gaps between the front-page Demo, tool grid and credits sections. Keep the Focus Studios logo in the credits without repeating the Pekosoft logo there.

Use matching symbols in General Help and the Demo for Simple (`star`), Secure (`lock`), Source available (`github`) and Customizable (`settings`). In both promos, use the Help icon (`help`) for Documented so it is distinct from the Reference book.
Use `browser` for the Inline entry in General Help.
Use `cpu` for the Modern entry in General Help.
Use an ad card with a prohibition badge for Ad-free.

After the site's floppy icon (`icons.svg#index`), flash five separate one-second icon-and-text scenes: Simple (`star`), Documented (`help`, the Help icon), Secure (`lock`), Source available (`github`) and Customizable (`settings`). Then show the `pekosoft.net` URL. Do not repeat the logo at the end or combine the ending scenes. Keep the URL white and inactive throughout typing, both caret blinks and the following 200 ms (about twelve frames at 60 fps). Turn it site blue and enable its link together, 200 ms after the caret disappears permanently. Keep the presentation artwork white.

Keep all Demo text non-selectable. Make the closing URL a keyboard-accessible link to `/` only when it turns blue, retaining its presentation color after visiting. Disable its pointer interaction until that same state activates the link, so the inactive text cannot trigger shared link-hover styling. Type the closing URL in place with a filled white square caret and a soft synthesized keyboard tap for each character. After typing, blink the caret twice and remove it, then wait 1.2 seconds before turning the URL blue and making it clickable. Typing, keyboard sound, caret timing and link activation follow playback, including pause and resume. Sound mutes the keyboard along with the rest of the presentation.

Center the final URL horizontally and vertically in the viewport. Position status messages outside the presentation's layout so their reserved space or contents cannot shift its center.

Click the Demo presentation to toggle pause and resume. Distinguish single clicks from double-clicks using the existing 320 ms interaction delay. Double-click to toggle fullscreen without changing playback state. Preserve normal button and link interactions, including the initial Play overlay and closing URL. Cancel pending single-click actions when Play, Replay or Fullscreen takes over.

Fade demo audio in and out over 20 ms when Play starts, resumes or pauses, without delaying visual playback or changing the timeline. Give each scheduled playback batch its own gain before the shared analyser and Sound mute control. On pause, ramp from the current attack level, stop sources on the audio clock after the fade, then disconnect their graph when they end. A rapid resume must use an independent gain so earlier fade cleanup cannot cut off the new sound. Preserve intentional sound-effect clicks, tool transitions and mute behavior.

Both standalone and embedded Demo playback follow Settings Sound on load and when it changes, without pausing or restarting the presentation. The Demo's Sound button overrides it locally until Settings Sound changes again.

Include the shared moon icon as a Dark mode toggle in the Demo control row. Both standalone and embedded playback follow the site's `global.theme` preference on load and when it changes, without interrupting playback. The Demo toggle changes the same preference for the site. Keep the iframe's counter-filter in Light mode so the site root and Demo root do not invert the presentation twice.

Include an icon-only Replay button in the Demo's More menu, using `icons.svg#reset`. Restart playback immediately from the beginning, whether playing, paused or finished. Preserve Sound, Loop, theme and the open menu. Fade out the old audio batch.

Keep the playback control row collapsed behind the shared More icon. Keep the front-page link in the closing URL only, not in More. Expand the controls to the left of More, keeping More anchored in place, and space all seven icons evenly across the full available width, including Fullscreen and More. Wrap the playback controls only when the row cannot fit with its minimum gap. The Demo is playback-only and does not offer a video download. More toggles the row and reports its expanded state. Keep the open row and More visible during inactivity. Only hide More after three seconds without interaction when the row is collapsed. Pointer, touch or keyboard activity reveals More again without opening the row. Keep keyboard-focused controls visible. Escape closes the row and returns focus to More. Opening or hiding controls must not interrupt playback.

Briefly blink the opening logo twice without interrupting its fade or opening tone. Play exactly eight Metronome ticks at 120 BPM, without an extra hit or echo tail into BPM Calculator. After Turntable, wait 300 ms, then fade the white floppy in over 150 ms. Include the fade within its one-second stationary hold, then zoom rapidly into its center over one second until the artwork passes out of view. Start larger than the tool icons and grow exponentially to 64 times that size, without stretching, color cycling or added sound. Start the following content immediately when the zoom finishes, without an extra pause. Clip the enlarged artwork at the viewport without introducing scrollbars. Preserve all other scene timing. These effects follow playback, including pause, resume and restart.

Do not play floppy-drive noise or click effects during the floppy scene. Preserve Turntable's existing decay into the scene.

Match both opening-logo blinks with a quiet, generated mouse-click sound. Share the click timing with the visual effects. Sound mutes the clicks, pause cancels them and resume skips clicks already passed.

Rotate the first four selling-point icons into place over their first 200 ms and out over their final 200 ms, fading with the rotation. Play one short, clear, crystal-like pling as each of the five selling-point icons enters, including the non-rotating Customizable icon. Tie each pling to the icon's entrance, not its rotation, and do not play another on exit. Synthesize a struck-glass tone with a stable C6 fundamental and two quieter partials at 2.756 and 5.404 times that frequency. Use respective peak gains of 0.075, 0.022 and 0.008, a 2 ms attack and immediate exponential decays lasting 320, 160 and 80 ms, ending each partial smoothly at zero. Add a quiet shared reverb with a 350 ms impulse and 12% wet gain, retaining the dry sound. Route the plings and reverb through the regular Demo audio so Sound, Replay, pause and resume apply consistently, without replaying past plings after resuming. Fade the final Customizable icon with the same timing but never rotate it. Hold the icons upright between transitions and keep the text upright throughout. Preserve the one-second scenes. Rotation and fading follow playback, including pause, resume and restart.

For each tool, start the icon, title and sound together. Place the title and one-line tool description in the same caption area below the icon, with their centers aligned. Render the description in white. Show the title for the first 2500 ms, then hide it before fading in the description over 500 ms. Never show the title and description together. Keep the description with the icon until the next scene, preserving the layout when the title disappears. Title and description timing follows playback, including pause and resume.

Synchronize Demo playback to the scheduled audio clock while audio is running. Use the browser's audio output timestamp when available to account for device latency, so Tap Pad's scene entrance and outward feedback pulses match the first audible kick and every following beat. Preserve the paused position until resumed audio reaches the output. Use the audio context clock when output timestamps are unavailable, and retain visual playback when audio is unavailable or blocked.

Use larger artwork for all four animated tool icons and the floppy on desktop and phones. Keep the floppy larger than the tools. Preserve the playback control and feature-point icon sizes.

From the very first frame, including behind the embedded Play button, through the opening "Free online audio tools." card and during the floppy scene, scatter sparse grey grains and specks across the full viewport behind the presentation using `--grey1` and `--grey2`. Reuse the same grain background for the floppy's delay, fade, hold and zoom. Keep the texture subdued and irregular, mixing small specks of different sizes with a few very short horizontal and vertical lines. Leave generous empty areas and avoid evenly spaced dots. Keep the poster-frame texture still; begin shifting the same tile every 120 ms when playback starts and freeze it when playback is paused. Start playback from the grain frame already showing behind Play without delaying the presentation or playing audio before then. Keep all four tool scenes, selling-point cards and closing URL backgrounds plain.

Play the BPM Calculator's four-note melody exactly twice over a four-second scene, then move straight to Tap Pad while the existing triplet-delay tail decays.

Match the actual Turntable tool's rotating radial line from the platter rim to its center. Do not substitute a rotating dot. Preserve the shared turntable artwork and static tonearm.

Start the Demo's Turntable from rest, winding up linearly to 33 1/3 RPM over one second. Hold that speed for two seconds, then brake linearly to zero over the final two seconds of its five-second scene. Use a lower C2 tone (65.4064 Hz at full speed), with peak gain 0.04 applied consistently to its attack, hold and resumed fade. This deliberately slower Demo stop replaces the tool's normal 60 RPM per second braking rate without changing the tool itself. Derive pitch and rotation from the same RPM profile, integrating that profile for the line's angle. Pitch is proportional to RPM during both wind-up and wind-down, not an independent descent. Pause and resume must preserve this synchronization.

Mix clearly audible vinyl-style crackle with the Demo's quieter Turntable test tone. Use sparse 2 ms noise bursts with a maximum sample amplitude of 0.1 at full speed, softened with a 3500 Hz lowpass filter and passed through a 600 Hz highpass filter to reduce bass. Route the crackle directly into the shared playback gain, independently of the tone's volume envelope, so lowering the tone does not also suppress the crackle. Scale the crackle's level and event rate with platter speed during wind-up and braking. Stop it when the platter reaches rest, without adding crackle to the floppy scene. Pause cancels it, resume starts at the correct buffer offset, and Sound and Replay use the normal Demo audio routing.

In the Demo, outline the Metronome body so the moving pendulum remains visible, keeping its base filled. Keep the outline inside the original silhouette so its sloping sides align with the base. Omit the static vertical tempo center line. Retain four signature circles on the base, indicating the current beat. Use the shared `icons.svg#pendulum_weight` shape for its moving weight, never a plain rectangle.

Extend the pendulum arm to its pivot inside the base and draw the filled base and signature circles in front of it.

Mask the static circle out of the Demo's shared Tap Pad artwork while preserving the complete hand. On each kick, launch one fully opaque feedback ring from inside the pad face, expanding outwards beyond it over 180 ms. Hide it between kicks so resetting its radius cannot look like inward movement. Do not fade the ring. Preserve pulse timing and visibility during pause, resume and Replay.

Keep the Demo's Tap Pad kick dry sound and decay unchanged, with a 1.2-second reverb at 0.5 wet gain. All eight kicks use the same pitch, level and attack, without alternating accents. Initialize the oscillator frequency to its attack pitch before scheduling the envelope so its timbre does not depend on audio render-block alignment.

Fade the opening Low C out from 5.4 to 6.7 seconds, overlapping the first 700 ms of Metronome. Keep the first click and visual transition at 6 seconds. Pause and resume preserve the remaining fade rather than restarting the note.

Do not play background music. Keep the opening Low C, individual tool sounds and keyboard taps, including their existing transition tails.

Let tool audio decay into the following scene without moving scene transitions or adding beats. Keep Metronome clicks dry, without reverb. Use a short reverb for Tap Pad, allow Calculator's triplet echoes through 700 ms after its scene and extend Turntable's fade by 700 ms into the floppy scene. Keep Turntable's pitch descent aligned with its visible motion. Pause cancels voices and effect nodes, and resuming during Turntable's tail preserves its final pitch and remaining fade.

The Demo is a timed presentation of the logo, approved product description and four official tools with their exact front-page descriptions. Keep the opening visuals at 6 seconds, showing the logo for the first 3 seconds and "Free online audio tools." for the next 3 seconds, never together. Fade each visual in and out separately while Low C sustains across both. More opens the icon-only Dark mode, Sound, Play, Replay, Loop and Fullscreen buttons. Fullscreen follows the browser's current fullscreen state, including exits with Escape, without interrupting playback. Disable it when the browser does not support fullscreen. Start with a sustained C1 and a logo fade, playing with sound enabled and Loop disabled. Present Metronome, BPM Calculator, Tap Pad and Turntable in that order. Use four-beat accented clicks for Metronome without a transition tail, a triplet-delay phrase for BPM Calculator, eight synthesized kick taps for Tap Pad and a deep wind-down for Turntable. Icon motion follows the audio timing. Calculator notes scroll continuously right to left inside its stationary display window for the entire scene, with a note visible immediately and no final hold. Scroll half, quarter, eighth and sixteenth notes, followed by the double-note motif cropped from the actual Calculator sprite. Repeat the five-symbol sequence seamlessly at the existing speed, without stopping on the double note. The turntable slows from 33 1/3 RPM with its falling pitch, keeping its original static tonearm. Pause freezes motion and stops all scheduled audio. Sound only mutes the master output. Do not add promotional slogans or unrelated decorative motion.

### Table rows

Never wrap or break text in tables, including headers, labels and buttons
inside cells. In Table view, reuse the shared table styles and keep all data
rows at the same height at every screen width and Font size. Do not add
tool-specific wrapping, line breaks or font shrinking to make a table fit.
Use the shared horizontal scroller and column resizer to keep long text
readable. If a user narrows a column, clip its text rather than growing the
row. Wrapping is allowed in Cards view only.

Always center table header text, independently of the table or column's body-cell
alignment. Scope column-specific alignment rules to `td` so they never override
headers. Center standalone icon buttons, such as Play and Remove, on both axes
in their table cells. Apply the same centering and square default width to icon-only data columns, including History Type and Reference Icon. Mark columns that contain only buttons or icons with
`data-compact-column`: their default width matches the row height. Keep the
header name available for tooltips, Help and assistive technology, but hide it
visually until the full label fits in a widened column. **Every visually blank
or icon-only table header must have a descriptive, nonempty tooltip on the
header cell itself (`title`), even when its label is hidden.** This applies
sitewide to authored and dynamically generated headers, including action,
selection and icon columns. Keep the underlying accessible column name.
Do not rely on tooltips on the body cells or on the hidden label alone.
When converting an existing ordinary column to an icon-only column, migrate its saved width independently of column order and leave other saved column widths unchanged. Keep card action
placement independent. Center connector icon groups in Reference. Use two rows
when needed to keep several connectors visible in the square cell without
changing the row height. In indexed tables, put Play directly after the row
number by default. The playlists that used to put Play near the end opt in
with `data-play-after-index`. BPM Calculator puts Play after Select and opts
in with `data-play-after-select`. Move only Play in previously saved orders.
Subsequent column moves are saved normally.
Use `icons.svg#weight` for file size in bytes and `icons.svg#resize` for resizing.

All tables use 4px `--grey1` borders, `--black` body and header backgrounds and
`--grey1` hovered-row backgrounds. Table-view icons are 16px square; landscape
wordmarks retain their proportions at 16px high. Cards, photos and cover artwork
keep their existing sizes. Every column supports header-edge resizing with a 4px
`--color1` guide drawn continuously above horizontal borders and double-click or
double-tap to restore its default width. Drag the body of a header, or
focus it and use Alt+Left or Alt+Right, to move its column. Save order per
table and per Reference table selection. Keep the resize gesture, widths
and the original cell controls attached to the same column. Row-number columns use a narrow authored base width instead of absorbing extra table space. Give the descriptive Name, Recording or Change column the fill behavior. The Markers number column allows room for its selection checkbox. Migrate previously oversized saved index widths with a dedicated width key while keeping the other columns' settings. BPM Calculator's
Value column uses an authored base width. It can be resized and that choice
is saved, but it does not grow to take up spare table space. Every column remains independently adjustable, including the first, last and automatic fill column. A table always fills at least the available width, may grow wider without a maximum and scrolls horizontally when needed. When narrowing a column would make the table too narrow, assign the deficit to another visible column, never the column being resized unless it is the sole visible column. Preserve manually chosen widths across reload and window resizing, allocating any extra width to a different column. Reset returns to the automatic layout.

The scroller owns a standalone table's left and right edges so they stay
visible during horizontal scrolling. A table scroller that sits flush
inside a bordered module body uses `table-uses-module-frame` to inherit the
module's side frame instead of drawing a second pair of borders. Where a
toolbar or exposed module frame meets the table's top edge, it supplies the
single 4px line. In Table mode, the divider above a summary row is 4px,
like the closing table edge. In Cards mode, the module supplies the outer
frame and each card keeps its own outline. Do not frame the card grid again.

## Shared site interface

The root `site_ui.php`, `site_ui.css` and `site_ui.js` files are the canonical
navigation and Settings components for all nine sites. Distribute identical
runtime copies with `tests/sync_site_ui.ps1`. Keep site-specific background
choices in `data/site_ui.json`, not conditional branches in the component.
The loader versions styles, scripts, shared icons and the configured image with `filemtime`.

External text links retain each site's standard link colors on hover. The
decorative external-link marker must not introduce a separate text color.

TOC and Settings use opaque `--grey1` surfaces with 4px `--grey1` borders and
`--grey2` row hovers. Settings buttons keep the grey panel background, while
the equal-width label/value cells and knobs use `--black` faces. Keep the knob next to each value and separate cells by 4px,
without 1px outlines. Navigation rows use Arial bold at 24px, 42px minimum height, 10px
horizontal padding, 16px gaps and 28px icons. The top TOC toolbar contains
Home, Previous page, Play and Next page. The controls reuse the existing 32px
`.square` icon-button class, which centers its icon and keeps the blue focus
outline. The toolbar container spreads them across the inner width with 8px
padding; space between the controls is not clickable. Align the Home icon with
the row icons below and place the Next page icon 10px from the opposite edge. The toolbar
icons use 0.8 opacity on hover without a background change. Preserve official
and Beta playback sequences and existing tool Settings. Do not add page or module headers.
Header logos are not selectable, without disabling their links or context
menus. On Pekosoft only, TOC and Settings span the viewport even with Status bar on.
On desktop, the heading and Status bar occupy the space between open sidebars.
All sites pin the Menu icon before Home, Previous page, Play and Next page.
Pin Dark mode, Fullscreen, Screen saver, Share, Background, Reset and Settings
in that order in an icon-only Settings row. Keep the Menu and Settings icons in
the same positions whether their panels are open or closed. The shared screen
saver is off by default, starts when selected, and returns after ten idle
minutes while enabled. Use each site's mark and leave existing native savers
in place where they already provide a site- or tool-specific mark. Use 6px of horizontal padding inside both panels'
list rows and Settings field rows so their contents align with the pinned
toolbar icons. Both panels keep a Close button at the bottom below the
scrolling content. Keep site-specific Settings fields and layout overrides local;
maintain the toolbar order and shared screen saver in the shared component.

Standalone introductions, notices and summary counts can use the shared
`.content-frame` class for a 4px `--grey1` border. Don't frame structural
wrappers or elements whose cards or tables already own their borders.
Make the intro the first content panel below the header on every homepage.
Place homepage prose in `.site-intro` inside a `.site-intro-frame` for a
`--grey1` background, 4px border and standard text padding. Justify when the
frame’s content area is under 1280px and center otherwise. Measure
usable width after sidebars, not viewport width. Keep headings and standalone
calls to action centered.

Existing page and section heading bars use the shared `site_ui.css` rules.
Single-line bars are 48px high with 8px vertical and 10px horizontal padding.
Use fixed bold Arial headings: 28px for page titles, sections and module
titles, and 24px for smaller headings on the shared sites. Pekosoft uses fixed
26px page, section and module titles and 22px smaller headings. Its top title
and Help entry headings use the same size. Settings Font does not resize headings.
Keep heading bars centered and let long titles wrap where the layout permits.
Do not add page or module headers to Pekosoft.
Use the site’s blue accent (`--color1`) for focus outlines, including cover links.
Keep keyboard focus visible and preserve component-specific outline offsets.

Background sits directly above Reset in Settings. It is off by default,
persists across pages and resets to off.
Pekosoft's supplied background is a static, repeating tile of sparse grey specks
and short dust marks on black, matching the Demo texture. A custom bitmap still
replaces it and is removed by Global Reset. The supplied tile is not darkened.
Custom bitmaps retain their 80% black overlay. Background hides both when off.
External text links use one decorative `#external` indicator after a single
normal text space, attached to their final word without separate flex/grid alignment.
Decorative images do not suppress markers on links with visible text; image-only
and meaningful-image links remain unmarked.
Keep the complete cross-site presentation rules in the shared `SITES.md`.

The shared overview controller opts in only on `[data-overview]` containers.
Use a stable page key in `data-overview`, a server-rendered `data-overview-view`,
a GET `data-overview-form` with one `data-overview-toggle` button and SVG, and
`data-overview-items` / `data-overview-table` panels. Grid and List share the
items; Table uses a real table with the site's existing column controls.
Overview content aligns with its heading without an outer padded frame.
Grid and Table use 4px borders. List uses compact icon-and-text links in
responsive columns on a black background, without a frame or row dividers.
Tables retain visible left and right outer borders, including while horizontally
scrolled. Table icons have a dedicated centered column, while headers and values
align left and stay on one line. Optional `.overview-logo` images support
landscape artist wordmarks in all three views.
Use `data-column-preserve-width="true"` with a supporting table resizer to keep
the icon column's width unchanged when available space changes while allowing
manual resizing.
The heading button shows the current view and cycles Grid, List, Table.
Grid is the default for overviews across sites. Use `grid`, `list`, and
`table` in URL values, filenames, and internal view IDs, and use the matching
`#view_grid`, `#view_list`, and `#view_table` icons.
Use `data-view-control` on overview view links so visited-link colors do not
change their icons. Keep any explicit selected-view accent.
Worksheet and playlist view settings are separate from overviews: they offer
Table and Grid and default to Table. Drum Machine History uses Table, Grid,
JSON and JavaScript.
Preferences are per overview under `site.overview-view.v1:`. Explicit `view`
queries win; other query parameters and fragments are preserved. Reset removes
the view query before the existing Settings handler reloads the page.
Optional `data-overview-entry` keys keep entry anchors on the visible panel.
Focus Studios adopts this first for Software, Hardware and Artists. Other
pages, including Updates and Pekosoft's tools, remain unchanged until opted in.

Updates pagination uses the shared `site_ui.css` rules on all nine sites.
Its `--grey1` bar is at least 48px high, with vertically centered text and
transparent 48px Previous and Next controls. Keep the 16px gap before the table
outside the bar, with no background on the surrounding Updates wrapper.

## Root CSS variables

The main shared `:root` variables currently defined in `css/index.css` are:

```css
:root {
  --color1: #0080ff;
  --color2: #ff00ff;
  --grey1: #222;
  --grey2: #444;
  --white: #fff;
  --black: #000;
  --font-size: 20px;
  --maxwidth: 4096px;
  --size1: 28px;
  --size2: 32px;
  --size3: 40px;
}
```

These variables define the main Pekosoft palette, typography scale, and layout sizing. Always use shared color variables for interface colors rather than hard-coded color values. Use the theme-dependent `--grey1` for neutral Instrument displays, guides and missing artwork. Text input and textarea placeholders, including syntax-highlighted Panel placeholders, and disabled controls such as More use the fixed `--grey2`.
Settings Font uses Small (16px), Medium (20px, the default), and Large (24px).
The homepage intro inherits this setting. The sidebar menu labels and slider captions use a fixed 22px.
Settings Max width uses the horizontal Reverse icon and is off by default,
keeping the site frame capped at 4096px. Turning it on uses the full viewport
width for the page, panels and fixed bars. The saved `global.maxwidth` value
describes the cap, not the toggle. Global Reset restores the cap.

## Product focus

Pekosoft is centered around BPM and rhythm-related experimentation.

Core themes include:

- tempo
- beat timing
- rhythmic reference
- visual timing feedback
- musical calculations
- audio-oriented utilities in the browser

The project sits in the space between music production, web tools, and mathematical structure.

## User experience principles

The front page focuses on the official tools without an updates feed. Updates remain available from the TOC. Updates restores the last successfully loaded page from `localStorage`, or the last available page if the saved page no longer exists. Share opens a sharing action rather than a page and is available in Settings after Fullscreen.

Keep the regular Play round and the Beta Play round separate. Regular Play wraps to the Pekosoft front page, and Beta Play wraps to Beta. Shared pages such as Contact and Updates belong to the regular round, not the Beta round.

Grid, Size, Alpha and the custom background picker live on `/dev`, not in Settings or General Help. Their saved preferences still apply sitewide through the shared settings code. Their contextual Help links open General Help without targeting a removed entry.

Content panels, including Help, History, Contact and the front-page credits, have black backgrounds so their text does not sit directly on the page texture or custom bitmap. Keep section gaps and grid gutters transparent. Preserve the developer Alpha control's explicit module transparency.

Visible General Help and official tool Help must not reference Phasescope or Bit while those meter views are hidden for launch. Preserve their hidden entries and Beta tool Help for reintroduction.

Linked logos use the same hover opacity as linked icons. Unlinked artwork remains unchanged.

Pekosoft favors:

- immediate access
- low friction
- visible controls
- predictable layouts
- large touch-friendly targets
- keyboard accessibility
- minimal distraction
- real utility over feature bloat

In Text mode, cut long button labels without an ellipsis at the edge of the content box. Use equal left and right padding. Preserve centered short labels and the existing button grid. Give labels a font-sized line box to avoid clipping glyphs vertically. Align the text optically without changing the button size, padding or icon alignment.

Toggle buttons keep one name, label and icon in both states. Use the shared blue active state and `aria-pressed` instead of swapping the label or icon. This includes Play when it toggles playback.

More menus use the same control layout and spacing as the regular module view. Flush row labels and controls share single 4px theme-colored dividers, with no inset or thin label borders. Text mode uses a matching button cell grid. The More control indicates when its menu is open. More stays open until the user activates that module's More control again or its centered Close button at the bottom of the menu. The Close button stays below scrolling options and returns keyboard focus to More. Outside interactions and changes to module layout or visibility must preserve this mode. Global Reset is the exception and closes every module menu. Modules with data tables offer column controls in More. Use the shared control styles and save visibility separately for each tool and table. Keep at least one column visible, preserve saved widths and apply the same column choices in Grid view where supported.

Screen saver starts from its Settings option or after 10 minutes without
pointer, touch, keyboard or wheel activity. Tool pages and their Help, History
and About pages show the current tool icon. Other pages use the Pekosoft floppy
icon (`icons.svg#index`). Shared and native screensavers size their mark to
72% of the shorter viewport side, capped at 1024px. Increase the
perspective distance with the mark size so its corners stay visible throughout
the rotation.
Starting Screen saver from Settings enters browser fullscreen when available;
automatic activation remains viewport-filling because browsers require a
current user gesture for fullscreen requests. Click or tap dismisses Screen
saver, restores fullscreen state owned by Screen saver and restarts the
inactivity timer. The Settings option stays enabled until the user turns it
off, and its state is persisted in localStorage.

## Production deployment

The Deploy site workflow uploads only runtime files. Repository-only tooling, tests, configuration and documentation must remain excluded from incremental uploads, full sync and `.ftpignore`.

Incremental deployment compares the checked-out revision with the most recently completed successful deployment of the same branch. This includes every commit in a push and changes left undeployed by failed or cancelled runs. Missing or non-ancestor deployment baselines require a full sync. GitHub API errors fail the run rather than selecting an assumed baseline, and SFTP upload errors must fail the deployment.

To recover from an incomplete deployment, run Deploy site manually on `main` with mode `full`, then verify the affected production assets and pages. Rerunning the old workflow in changed mode does not repair files skipped by its former single-commit comparison.

## User-facing writing convention

- **Describe function and behavior, not cosmetic styling. This rule is mandatory across the entire site**, including General and tool-specific Help, tooltips, accessibility descriptions, About and History text.
- Do not specify interface colors, pixel sizes, line thicknesses, font names or decorative styling in user-facing descriptions. Do not identify controls, traces, cursors or states by their colors. Describe their purpose, meaning or state instead.
- Write "Shows crosshair lines across the Meters plot.", not "Shows one-pixel grey crosshair lines across the Meters plot."
- Describe correlation cursors by the values they represent: current, minimum and maximum. Do not list their colors or the color of the readout.
- Keep information needed to use a feature: interactions, units, ranges, defaults, signal meanings and the behavior of named controls such as Color, Bright, Alpha and Font. Actual data measurements such as System's screen dimensions and pixel ratio, or an adjustable Icons grid size, retain their relevant units. These are functional values, not descriptions of cosmetic styling.
- Implementation documentation may specify CSS sizes, palette values and rendering details. Keep those details out of user-facing prose.
- Format About and History headings from the recorded release name, version and date: `Metronome 1.0 (13-12-2026)`, `Pekosoft 2.0 (13-12-2026)`, or `Guitar 1.0 Beta (XX-XX-2026)` for an undated Beta tool. Keep the Beta marker and placeholder until an official release is set.
- Start a new tool’s History with `Introducing: Pekosoft <Tool>.` Follow with one short sentence about what the tool is for, then `Initial release.` Do not open with `Added` or list controls and modules. Example: Introducing: Pekosoft Guitar. A playable six-string fretboard for exploring and identifying chords. Initial release.
- For later History entries, describe what changed in plain language. Use concise past-tense wording such as `Added`, `Improved` or `Fixed`.
- Apply this convention before adding or changing any user-facing text. Check related entries for the same issue and centralize shared behavior in General Help rather than repeating it in every tool's Help.

## Code naming convention

- **Code names must be generic, descriptive and unbranded.** This applies to classes, functions, variables, modules, namespaces, worklet processor IDs and other internal identifiers.
- Do not introduce `Peko`, `Pekosoft`, `peko-` or `pekosoft-` prefixes in code names. Use `PcmRecorderProcessor` and `pcm-recorder`, not `PekoPcmRecorderProcessor` and `pekosoft-pcm-recorder`.
- Follow this rule for every new or renamed identifier. Preserve existing public names when compatibility requires them, and do not mass-rename unrelated legacy code.
- Product text, attribution and user-facing download filenames may retain the Pekosoft brand. They are not internal code identifiers.

## PHP request handling

- Public URLs omit `.php`, including `/about`, `/help`, `/history` and `/updates`.
  `.htaccess` redirects implementation URLs permanently, preserving queries.
  Keep local Caddy routes and context-page swipe navigation consistent.
- Direct HTTP access to `elements` and `data` returns 404. PHP includes and file reads remain available to the application. Updates uses the public `/updates_data.php` endpoint.

- About, Help and History release parameters (`t`) must be strings. Array-valued parameters receive HTTP 400. Shared page metadata ignores non-string release parameters on standalone pages.
- The updates feed accepts integer `page` and `per_page` parameters, defaulting to 1 and 25. Values below 1 are clamped to 1, and `per_page` is capped at 100. Invalid or out-of-range integers receive HTTP 400; pages beyond the available entries return an empty list with the unchanged total count.
- Failed reads of existing About metadata are logged and return the HTTP 500 page before normal page output.
- Run the PHP compatibility regression tests with `node --test tests/php_compatibility.test.cjs` using PHP on `PATH`.

## Numeric fields

Native number arrows must be hidden at rest in Chromium and Firefox.
Editable number fields can show their native arrows on hover or focus.
Read-only and disabled fields must not show active spinner controls.
Keep native number inputs, keyboard adjustment and existing knobs intact.

## Numeric Settings fields

Numeric fields in Settings must not open a touch keyboard. Use
`inputmode="none"` and keep the existing phone touch guard on their labels
and fields. The knobs remain usable by touch, mouse and keyboard. Native
menus can still open their pickers where supported.

## Global audio settings

Settings Volume is a speaker-only level from 0 to 100 percent. Route final
realtime audio through the shared output gain after Meters and Sound. Keep
recording, export and offline rendering independent of Settings Volume.
Native speech does not use Web Audio. Set its level when reading starts
and do not interrupt an utterance when Volume changes.

Tools with a Beat menu show and use the actual Settings Beat sound when
opened, reset or when Settings Beat changes. The menu contains sound choices
only. A choice made in a tool affects that session without changing Settings.
The Count-in and Metronome guides in Piano and Drum Machine also use Settings
Beat. Drum voices and recorded notes are unaffected.

Tools with a Volume slider also expose its value as a field in Controls.
Both adjust the same local level. Settings Volume still applies to final
speaker output and does not move the tool sliders or change Meters.

Numeric knobs in Audio Player and Video Player (Bass, Treble, Balance, Speed,
Zoom, Brightness and Contrast) have a matching label/value pair in the Controls fields
section, like Drum Machine's voice knobs. The field and knob share one setter,
so typing, dragging, double-click reset and saved values stay in sync.

## Controls footers

- Keep Controls footers empty when they have no footer controls. Keep recording announcements outside the footer, as on Piano and Drum Machine.
- Instrument footer actions follow the shared Text setting. Give dynamically generated buttons the same icon and text markup as static buttons. Deliberately icon-only affordances such as slider arrows remain icon-only.

## Circular instrument layout

- Use the shared `circular-instrument` module-body class for a single circular instrument. It fits a square into the module's available content width and height with standard margins, including when maximized.
- On phones, a non-maximized circular instrument fills the module width and the module grows to contain it. Do not add tool-specific diameter caps or viewport-based maximize calculations.
- Visualizer's All mode keeps smaller meters so several can be shown together. Its Single mode uses the shared circular sizing.
- Turntable Instrument has a Turntable footer toggle for an optional stationary, icon-derived housing and tonearm using `--grey1`. The platter must remain centered in the Instrument's available area with or without the housing. Scale the housing and platter together to fit the available space. The housing and its cutouts must cover the instrument guides, including in Bright mode. The housing never rotates, receives scratching input or changes playback. The toggle is off by default and persisted locally.
- Turntable Controls has a Hole menu and linked knob for Off, Standard and Large; Instrument has a Jukebox footer button. Jukebox fits a three-armed adapter in the large hole that rotates with the record. Removing the adapter leaves the large hole. Older Jukebox hole settings restore as Large without an adapter.
- Turntable Controls has a Record menu and linked knob to select Off or a 7, 10 or 12 inch record. The visible record uses `--black` and is clipped to its selected diameter; the separate 12.5-inch centered slipmat uses `--grey1`. Off reveals the slipmat while retaining the rotation indicator, selected label, selected hole and Jukebox adapter. Artwork is hidden until a record is selected again. Artwork scales to the record diameter and spindle holes, labels and rulers retain their physical proportions. Record size persists locally and defaults to 12 inches. The Label menu and linked knob select Off, Small or Large, defaults to Off and persists locally. Keep Record, Label and Hole in the shared Controls label/value grid, with their linked knobs alongside Tone. Instrument contains the centered display without knobs. More contains Artwork only.
- Clock's Instrument has separate Clock, Calendar, Timer and Countdown tabs in its uppermost tab section. Timer and Countdown continue running when another tab is selected. Fit Clock and Calendar to the available Instrument space while retaining their date and time labels.
- The calendar uses equally sized squares for week numbers and dates, with a spacer between the week-number column and the dates.

## Cards heading convention

- In every Grid view, show the card's name or title without a field-label prefix such as "Name:". Keep labels for the other card details.

## Guides text selection convention

- Use "guides" when referring to plot reference lines collectively, not "grid" or "guide". Use Guides when referring to the named control.
- Instrument guides use `--grey1` by default and stay behind instrument content, including when Bright is enabled.
- Keep existing display buttons in this order: Guides (`Toggle guides`, G), Rulers (`Toggle rulers`, Q), Bright (`Toggle brightness`, H). Skip controls a module does not have. Shortcuts follow the focused module; in Settings they apply globally. Do not add tool-specific wording to these tooltips.
- In Bright mode, frame the visible area of a scrollable Timeline with a 1px white border. The frame stays fixed while scrolling and does not depend on Guides or Rulers.
- Use standard icon/text buttons in More menus and end row labels with a colon. If a preset is highlighted, remember the explicit choice instead of inferring it by matching settings. Individual toggles still indicate their actual state.
- Leave the top-left corner where rulers meet blank. Use 16 px icons instead of names for Drum Machine Timeline rows.
- Text associated with guides, timelines and rulers must never be selectable. This includes axis titles, ticks, numbers, units and channel labels in Meters.
- Enforce `user-select: none` through shared styles for guides and rulers, including SVG roots and text. Cover both `.timeline-ruler-layout` and Player's `.player-ruler-layout`, not only elements inside Timeline.
- Preserve pointer interactions such as seeking, dragging and scrolling. Keep text selection and editing available in inputs and Panel textareas.

## Audio control convention

Pekosoft uses one consistent SOUND button rule across tools:

- SOUND is the master output control (mute/unmute).
- SOUND should not cancel timing state or playback state.
- In BPM Calculator, table row PLAY buttons keep running when SOUND is toggled. Only audible output is muted/unmuted.
- For very short transients (for example tick/kick), mid-note gain ramping is not required.
- Voice-level mute buttons in sequencer tools should behave like SOUND buttons: they toggle sound on/off for that voice and use the same blue active state as other Pekosoft toggle buttons.

## Audio routing convention

Test-tone definitions, names and sample generation live in [js/test_tones.js](js/test_tones.js), exposed through `window.PekoTestTones`. Generate buffers on demand using the caller's AudioContext. Player owns playlist metadata, playback, looping and Timeline integration. The helper must not create its own AudioContext, start playback or encode audio files.

Player records uncompressed WAV by default. [js/pcm_recorder.js](js/pcm_recorder.js) is an AudioWorklet processor that sends channel-separated PCM chunks to Player, which uses its existing 16-bit WAV encoder. Its output is silent and connected only to keep capture processing active. Capture uses the existing AudioContext and preserves its sample rate and the input channel count. The recording-format menu persists under `player.recording_format` and offers only browser-supported MediaRecorder alternatives. Recorded downloads retain their actual MIME type and extension. Timeline edits and generated tones remain WAV. Audio Player Controls Add uses the same WAV encoder to append the entire current waveform and its markers to Playlist: Custom as a separate playable file. It does not replace the source, switch the playing file or include listening controls in the copy.

Audio Player and Video Player expose a Monitor menu in Controls. Stereo preserves the original output, Left and Right audition the selected channel in both speakers, Mono and Mid use (L + R) / 2, and Side uses (L - R) / 2. Monitoring is a speaker-only matrix between the post-control analyser and Sound. It must not change Meters, input recording, Timeline editing or exported files. Changes must not interrupt transport. Each player saves its own setting and defaults to Stereo.

Pekosoft audio tools should follow one simple signal path unless a tool has a clear reason to differ:

- Route audible voices through an analyser first, then through a master output gain, then to destination.
- Use the master output gain as SOUND control (`1` on, `0` off), not by rewiring/disconnecting graph nodes.
- Keep `window.__pekosoftMetersSource` pointed at the analyser so meters keep one shared contract.
- In Visualizer, Play beside Next follows the shared Meters cycling behavior: advance immediately, then every 10 seconds. Selecting a meter, switching to All, Reset or leaving the page stops cycling. Next does not stop cycling. Keep BPM animation independent of meter cycling.
- Meters always includes Pre and uses the same signal contract in every tool. Sources expose the post-control tap by default and a `pre` tap with its own analyser if processing separates the points. Switching Pre does not change the visual channel layout. When pan creates stereo from a mono source, show the centered Pre signal on both sides using an equal-power split. Preserve real stereo channels and measure loudness from the actual channels at each tap. Both are upstream of the master Sound mute. If the source has no intervening processing, both settings read the same tap and keep its history. The Pre button follows the shared Text setting: one icon in Icon mode and the Pre label in Text mode. Keep the shared footer layout when adding or updating meter buttons. It starts off, persists per tool and affects only metering. Keep the same meter history when switching taps. Continue measuring the selected signal from the switch onward without restarting accumulated loudness or plot history. Freeze keeps the held display until released.
- Stereo Meters sources must also expose separate `analyserLeft` and `analyserRight` nodes. Level, Wavescope and Phasescope must read the corresponding channel, not the mixed analyser or a copy of the other channel. Upmix centered mono voices before splitting a stereo tool's output so both channels match the audible signal.

Phasescope uses float time-domain samples from separate L/R analysers, aligning the newest samples if their FFT sizes differ. Plot (R - L) / 2 horizontally and (L + R) / 2 vertically at equal physical scales. Compute correlation as the normalized L/R sample product, clamped to [-1, +1], and show a dash when either channel has no energy. Mono uses the same signal for both channels. Never fabricate a mono trace for a stereo source missing its channel analysers. Correlation uses a current-value cursor and numeric readout in fixed `--color1` blue, with one-second rolling minimum and maximum cursors in fixed `--color2` magenta. Color changes only the phase trace, never these indicators. Cache the trace, correlation and extrema together so Freeze and paused presentation changes never sample audio or age the held range. On live updates, discard range samples at least 1000 ms old. Undefined correlation and Reset clear the range.
- On any user gesture that starts sound or unmutes SOUND, perform a best-effort `AudioContext.resume()`.

Reference path:

- `voice/source -> Pre analyser -> sound controls -> Post analyser -> Sound mute -> audioContext.destination`

The site is meant to be usable quickly, even by someone opening a tool for the first time.

## Tooltip grammar rule

Tooltip copy must use singular verbs:

- Use `Toggle`, not `Toggles`
- Use `Show`, not `Shows`

This rule applies to button tooltips and any other hover text that describes a single action.

- State the action directly. For a mode switch, use "Switch to pad" or "Switch to grid", not "Grid. Switch to Pad" or "Pad. Switch to Grid".
- Do not prepend the control name or a current-state fragment to the tooltip. Keep the control name separate. For example, the name is "Mode", the tooltip is "Switch to pad" and the shared statusbar combines them as "Mode: Switch to pad".

Global status confirmation rule:

- Confirm a completed action when its result is not obvious where the person acted: Copy, Set that applies across tools, and a recording saved to Playlist. Add or Save can also use the bar when the resulting item or saved state is out of sight.
- Confirm only after the clipboard write or save succeeds. Show errors from an action in the global status bar too, with a useful next step where possible. Keep persistent notices (such as an online-voice privacy disclosure) separate. Play, active Record, buttons that visibly toggle, and ordinary field or knob changes do not need a second confirmation.
- Use the shared global status bar for short action confirmations, not new text that moves a module's content. Keep hover and focus descriptions separate.

Tooltip placement rule:

- Put concise tooltips on visible control labels so hover and the shared status bar explain the field or menu.
- A knob, its caption, and the corresponding field or menu label use the same tooltip. Use a short description such as “Beat sound” or “Time between strings”, without “Choose”, “Set”, “Select”, or “Adjust”. Keep changing values in the status bar or accessible value, not the tooltip.
- Do not put `title` attributes on `input`, `select`, or `textarea` fields.
- Do not duplicate the same tooltip on both label and field/menu.

## Prose writing convention

- Do not use semicolons in Help, tooltips, documentation or other prose, including assistant responses. Use short sentences or simple conjunctions instead. Preserve semicolons required by code syntax or HTML entities.

## Commit title convention

**Mandatory: read this section before suggesting a title or creating a commit. Do not rely on memory or reuse a previous suggestion without checking it.**

- **Describe the result from the user's point of view, not a list of implementation tasks.** Identify the main feature or behavior the user gained.
- Consider the complete change being committed, including work already present when the current request began. Do not let the latest small adjustment replace the main feature in the title.
- Supporting controls, shortcuts and fixes to defects introduced while implementing a feature belong in the commit body when useful, not as extra clauses in the title. A standalone fix may be the main user-facing change of its own commit.
- Example: **Added drum pads to Drum Machine**. Do not use "Added Drum Machine Blink and keyboard shortcuts, and fixed Mode icon flicker" for that feature.
- Use short, past-tense titles focused on user-facing changes. Do not use semicolons in commit titles.
- **Never end a commit title with a period.** This is a strict rule for suggested titles and actual Git commit subjects.
- Do not mention development Markdown, internal guidance updates or routine documentation maintenance in titles.
- Cover all substantive user-facing changes without listing every implementation detail.

## Deployment

The standardized `.github/workflows/deploy.yml` workflow uses lftp over SFTP.
It reads `.ftpignore`, generates `data/updates.json` from Git history and
uploads changes since the last successful upload on the same branch.
Failed commits are recovered by the next successful upload.
Incremental deployments retry all planned deletions and accept missing files only when those paths were already scheduled for deletion.
Baseline discovery retries transient GitHub API errors and checks the full run
history so a rerun of an older workflow can still be the latest upload.
For manual runs, it stops fetching job pages once a successful upload is found.
Missing baselines fail explicitly instead of selecting full sync.
Manual **check** mode verifies login and destination without modifying files.
**dry-run** previews a deployment plan without connecting.
Neither mode replaces the upload baseline.
Full mode uploads tracked runtime files without deleting remote-only files.

Configure `SFTP_HOST`, `SFTP_USERNAME`, `SFTP_PASSWORD`
and optional `SFTP_PORT` (22 by default). Existing FTP-named settings are
compatibility aliases only, not a change of protocol. Verify SFTP access and
the exact website destination before uploading.
The workflow defines `SFTP_REMOTE_DIR` as `/home/flamenco/pekosoft.net`.
The old destination variable and `SERVER_DIR` secret are not used.
Run `node --test tests/deployment.test.cjs` for the deployment regression suite.
See the shared [deployment procedure](../SITES.md#deployment).

## Help writing conventions

- Below the opening General entry, link to the visible section rows in page order. Section links use the existing module-style rows, including non-module sections. Omit the links when there are no sections. Show the destination section’s icon at 16px beside each link without a visible Sections label. Center each line of section links. Use plain fragment links and leave contextual Help entry names intact.

- Describe deterministic calculations as "calculates" or "calculated", not "estimates". State actual limitations explicitly, such as excluding file headers and metadata.
- Expand technical abbreviations in parentheses on first introduction, for example `PCM (pulse-code modulation)`.
- Browser persistence is a sitewide convention. Explain it in General Help only, not in individual tool Help files or feature entries.
- Centralize shared behavior in the relevant General Help entry instead of repeating it in individual tool Help files. Document double-click reset only in the general Knob entry. Keep tool-specific behavior and default values in individual feature entries.
- Document defaults in the relevant feature entry using `<span class="default">Default: ...</span>`. Do not repeat a startup configuration in the tool introduction or duplicate default lists in module descriptions.
- Describe features by their names and behavior, not their current colors. Use "selected cell", "Signal", "Steps" and "Points", not "blue selected cell" or color-based identification.
- Do not identify controls by position, ordinal order or layout, such as "the third tab" or "the button on the right". Use the control's name and, when needed, its module. Help must remain correct when controls are moved or reordered.
- Keep actual calculations distinct from illustrative examples. Explain which settings are shared and which affect only the example.

### Capitalization in Help prose

- Use normal sentence case. Technical concepts are lowercase: sample rate, bit depth, frequency, amplitude, channels and duration.
- When explicitly referring to a named control, use its label's casing and wording: "the Sam. rate menu", "the Bit depth knob" or "the Values button". Do not capitalize a concept merely because a control exists for it.
- Keep named modules capitalized: Instrument, Controls, Timeline and Panel. Generic references such as "the module", "the grid" and "the ruler" stay lowercase.
- Preserve proper names, acronyms and standard unit casing: Pekosoft, PCM, BPM, FS, dBFS, Hz, kHz, ms, MB and kb/s.
- Use sentence case for descriptive feature headings, not title case: "Bit depth", not "Bit Depth". Named control headings follow the control label.
- Example: "Calculates values from sample rate and bit depth. The Sam. rate menu changes the sample rate used by Timeline."
- Apply this distinction contextually. Do not normalize the whole site with blind capitalization replacements.

### Canonical control names

- Name the button that advances to another tab in the same module **Next**, not **Skip**. Keep tab selection distinct from transport and page navigation.

- Use the authored associated label for fields and menus, or the authored `.button-text` for buttons, as the control name. Remove a trailing colon, but retain meaningful abbreviations and units.
- Strongly prefer the shortest accurate and unambiguous visible label. Avoid redundant wording, and use the same name for equivalent controls across tools. Retain meaningful units and distinctions. Use semantic HTML labels associated with their controls.
- Keep tooltips and contextual Help accurate, concise and consistent with the visible label. Use the tooltip for the useful clarification that does not need to occupy space in the label. Update matching Help entries and status-bar names when shortening labels.
- At narrow widths, preserve the maximum visible text with a sharp cutoff, not an ellipsis or fade. Keep all three user-selected font sizes. Do not change the shared responsive layout piecemeal to accommodate individual long labels. Revisit the label/value layout as part of the broader responsive redesign.
- CSS uppercase rendering is presentation, not the spelling to use in Help prose. A button authored as `Reset` remains "the Reset button" even when displayed as `RESET`.
- Keep intentionally shortened button text separate from the full control name used elsewhere. Use the existing status label override and explicit Help entry where needed. The `LOUDNESS` button keeps the name Loudness meter in those surfaces.
- For icon-only controls without a visible label, use the accessible name (`aria-label`). Use the tooltip name only when no visible or accessible name exists.
- A tooltip describes an action and may be longer than the name. For example, `Reset to default` is a tooltip instruction, not a replacement for the name `Reset`.
- Use uppercase words only for displayed text-button labels and in-grid labels such as `BEAT` and `NOTE`, apart from standard acronyms. References quoting those grid labels retain their spelling.
- Keep the surfaces distinct: button text `RESET`, tooltip `Reset to default`, Help heading `Reset button`, and statusbar message `Reset: Reset to default`.
- Help headings and references must identify the same control. Preserve contextual Help links: names and feature kinds must continue to match the existing Help lookup. Use supported heading aliases when needed rather than silently breaking navigation.
- When modules share a control name, set the same explicit `data-help-entry` on the control and its Help heading to distinguish the destination without changing the displayed name.
- Timeline and Meters Save buttons target the shared General Help entry `Save Bitmap`.
- The status-bar Help link retains the last control's destination while hovered, focused or activated. Never describe that link as a new control or rebuild its destination from its own accessible name.
- The TOC tool list opens the top of each destination tool's Help with Ctrl+click or Ctrl+Enter. Its status-bar Help link uses the same destination. Normal clicks still open the tool.
- The TOC's Tool, Help, History and About buttons use their matching page entries in General Help for contextual shortcuts and the status-bar Help link. Normal clicks still open the selected page of the current tool.
- Shared Settings controls always target General Help, using their authored control names. Settings toggles target option entries, not similarly named tool or Meters buttons. Tool-local controls retain their own Help targets.
- If names conflict in the interface, record the discrepancy for a separately scoped UI pass. Do not invent a new Help-only name or change runtime behavior during an editorial pass.

## Maintaining project conventions

- Before changing UI or Help, read the relevant project guidance: this file and any applicable specialist document, such as [Timeline Rulers](rulers.md).
- When user feedback establishes or changes a reusable convention, update the existing guidance as part of the same change. Fixing one occurrence without recording the rule is incomplete.
- Check that a proposed module or control has the inputs and browser capabilities it needs. Flag known limitations to the owner before committing. Leave unsupported modules and controls out instead of shipping empty or permanently disabled UI.
- Preserve agreed conventions during later changes. Do not make the user repeatedly correct the same wording or layout decisions.
- Apply rules throughout the feature being edited. Keep broader sitewide migrations separately scoped rather than silently changing unrelated tools.

## Tool keyboard shortcuts

Keep Tool shortcuts in `data/tool_shortcuts.json`. The same definitions drive the shared keyboard handler and the Keyboard shortcuts section in each tool’s Help. Use standard `<kbd>` for keycaps in the list and individual Help entries. Keep the rounded border the same thickness on every side. Align individual keycaps with the first line of their heading, including at narrow widths. Keep Help names unchanged, and append plain-text key hints to existing button tooltips without overwriting their dynamic action text. Use the same key for equivalent actions and keep the set small. Route commands through existing visible controls and honor native or styled disabled states. Ignore fields, composition, repeated keydown and modifier combinations. Require focus within a tool module. Settings Shortcuts disables these bindings and Drum Machine performance keys without changing native controls, Piano playing, or the existing Icons editor chords. A tool with no matching control must not advertise or consume the key.

Site-wide TOC and Settings shortcuts use Alt+T and Alt+S, defined in the shared site shortcut registry and shown in General Help and the button tooltips. Unlike tool letters, these two exact modifier combinations work from any non-editing focus on every page, including inside an open sidebar. Route them through the visible open or close buttons, retain the normal focus and responsive sidebar behavior, and respect Settings Shortcuts. Ignore all other modifiers, composition and repeats.

## Video Player preview

Use the entire Instrument body as the picture area in normal and maximized
layouts. The Zoom knob belongs in Controls alongside Speed. Fit shows the
whole picture without stretching. Zoom crops at the edges of the available
area for both loaded video and camera preview.
Drag or scroll to move a zoomed-in picture, clamped to the picture edges.
Fit recenters the picture. Fill is a default-off, saved Instrument footer toggle: it covers the viewport without distortion, follows geometry changes, and turns off when Zoom is changed manually. Switching Fill off restores 100%. Automatic Fill may exceed the manual 400% maximum for extreme aspect ratios. A drag must not pause playback or toggle fullscreen.
Fullscreen and video export do not use preview zoom or position.

Instrument's Download bitmap and Copy bitmap capture the current full frame
at its native resolution, including Grayscale, Brightness and Contrast but without Zoom, pan or Info.
Grayscale, Brightness, Contrast and Info are preview preferences and never affect the recording or
video export. Info inherits site typography and uses white text with no shadow
or backing. The overlay must not intercept picture gestures.
Label each Info line and show resolution, aspect ratio, viewport size, actual Zoom (including Fill), playback Speed when applicable, Brightness, Contrast and Grayscale. Show measured or reported values only. Distinguish sampled
video bitrate, average total file bitrate and the recorder's bitrate target.
Keep Info out of picture-only fullscreen.
During Video Player recording, Position counts elapsed capture time from zero using a monotonic clock. Clear Duration, Selection and Remain and their playback bars until recording ends. Restore playback fields before opening the finished recording; stop the clock on every stop, error or page exit.

## Reset scope policy

Player System Audio uses `getDisplayMedia` through the existing Input menu. Request stereo with echo cancellation, noise suppression and automatic gain control disabled to preserve the captured signal. Use the audio track's reported channel count, not the `MediaStreamAudioSourceNode.channelCount` input configuration, for live Meters and input details. Rebuild the channel splitter and update the Meters bridge when restoring another source after monitoring or recording ends. Monitoring and recording share one audio-only stream and do not route it twice into Meters. The browser's video track is retained only for sharing-session lifetime and is never processed or recorded. Do not reopen display capture automatically on reload. Windows system audio requires a supported browser and an audio-enabled sharing source.

RESET buttons inside tools must clear that tool completely:

- clear tool-specific settings
- clear tool-specific session data
- clear tool-specific stored state (for example history, playlist, panel data)
- include shared-module state stored under the current tool's namespace, such as `meters.player.*` for Player

RESET buttons inside tools must not clear sitewide settings.

Sitewide reset is only allowed from the Reset button in Settings.

Global Reset must restore everything to factory defaults, including module order,
visibility, layout, open module menus, all tool data and settings, session storage
and the selected background image. Wait for persistent background removal before
reloading the page so no live tool or module state survives. Keep the reset storage
lock active through reload to prevent stale state from being saved again.

Clearing local Guides, Bright, Rulers and Multicolor overrides restores their global defaults. Bright returns to off when the global Bright setting is off.

Settings Bright applies to every module with a Bright mode, including the Tap Pad BPM readout and Player playback timer in Instrument. Register new Bright overrides with the shared Bright control so changing the global setting clears them.

Clock does not tick. Countdown Sound and Blink start on; Decimals starts off in Timer and Countdown. Countdown Sound respects the global Sound setting and preserves explicit saved choices. Clock Reset restores these defaults, regardless of any older shared Sound registry entry for Clock. Check the Countdown deadline without relying on animation frames so it can still finish while the page is in the background.

## Meters Freeze

The shared Meters Freeze button holds meter samples without stopping audio or recording. Guides, Bright, Rulers, Color, mode changes and resizing redraw from cached samples or Wavescope history without sampling or advancing the held signal. Freeze is transient, starts off and is released by tool Reset or page reload. Document its shared behavior in General Help rather than individual tool Help files.

Meters All mode uses the shared 4px `--grey1` dividers between meter frames and below their non-selectable titles, without extra outer padding or doubled borders. Use “Level meter” as the frame title. Meter titles stay neutral. The Titles footer button (`#text` icon) shows or hides these frame titles, persists per tool under `meters.<tool>.titles`, starts on, is unavailable outside All mode and is restored by tool Reset. Meter tabs independently toggle the visible views and indicate visibility with a blue highlight and `aria-pressed`. Play and Next are disabled. Save and Copy combine visible plots and their titles in the on-screen grid order without outer rulers, crosshair overlays or controls.

Meters PNG exports use an opaque black background in both single-meter and All modes. Timeline PNG exports use the same background without altering the displayed plot.

Shared Meters behavior and control descriptions live in General Help. Tool Help
keeps a module summary and links to that section. Meters controls target General
Help explicitly so contextual Help stays consistent without per-tool copies.
Abbreviated Meters tab labels retain explicit `data-help-entry` values matching
their full Help headings, so shortening a label does not break entry navigation.

- In Meters, normal idle and startup states show the plot without a status message. Leave missing readings empty or show the existing placeholder. Keep warnings for conditions that prevent measurement.
- Level uses each channel's RMS for the live bar and a separate history edge with a slower release. One equally thick magenta bar below the live bar shows that channel's running RMS average. Leave a wider gap between stereo channels than between bars within a channel. Freeze holds all three indicators without sampling or aging history.
- Spectroscope and Oscilloscope use the mixed analyser. Level and Wavescope use separate left and right analysers for stereo and one lane for mono. Leave stereo lanes empty if separate analysers are unavailable rather than duplicating the mix.
- Oscilloscope aligns steady repeating signals to a rising zero crossing only when the capture repeats consistently. Draw consecutive real samples, not a wrapped buffer. Keep the latest signal frame between transient sounds, and use the displayed window for both the ruler and Crosshair.
- Wavescope measures elapsed capture time rather than wall-clock time. Silent and paused intervals do not extend its history.

## Panel editability rule

Panels are always input fields.

Rules:

- Panel textareas must be editable by default.
- Do not set panel textareas to `readonly` unless there is a tool-specific, explicitly approved exception.

## Controls section order

Controls use separate sections in this order: buttons, fields and menus, sliders, then knobs. Omit sections that a tool does not need.

Knobs belong in their own `controls-knobs wrapper` section below the other controls, not above or mixed into the fields and menus. Use the shared section styles.
When Controls has a Beat or Tone menu, add a knob linked to that same menu.
Turn the knob to step through the menu's choices. Double-click restores Beat
from Settings or the tool's original Tone. Keep the menu as the source of
truth and use its existing change handler. Update the knob when code changes
the menu and disable it when the menu is disabled. Use the same binding for
other ordered menus with a useful knob, such as Signature, Count-in and Length.
Those knobs reset to the menu's authored default. Display a selected recorded
length, but do not offer it as a selectable preset.

For tools with illustrative examples, keep example settings separate from the main calculation settings. Put the example's time span before its other parameters, consistently in fields, knobs and Panel output.

Panel summaries must separate main calculation data, illustration settings and illustration error statistics with blank lines. Example measurements must not appear to describe the entire hypothetical file.

## Controls sizing rule

Label, field, and menu sizing inside controls pairs is strict and must stay uniform.

Rules:

- Labels, input fields, and select menus in one pair must use the exact same width share.
- Do not introduce split-ratio sizing (for example 40/60, 42/58, 50/50 overrides) for one tool.
- Do not add per-page CSS overrides for controls sizing unless explicitly approved for a specific tool requirement.
- Controls sizing behavior should live in global styles and stay consistent across tools.

## Numeric formatting convention

Three decimals is the Pekosoft standard for numeric displays.

Rules:

- Default to three decimals across all tools.
- Use a different precision only when the context inherently demands it.
- Example exception: large average integer counters in Tap Pad use zero decimals.

## Icons ruler density rule

Icons Tool ruler numbers must stay readable at small grid sizes.

Rule:

- Grid sizes from `8px` through `64px` use `64px` ruler-number intervals.
- Grid sizes above `64px` use the current grid size as the ruler-number interval.
- Ruler numbers are positioned by their own interval, not by the current grid-cell size.

## Version policy

Pekosoft does not include fallback behavior for previous versions.

Rules:

- No backward-compatibility fallback logic.
- No legacy aliases for renamed IDs, classes, or settings keys.
- No migration branches for old behavior in runtime code.
- No legacy-browser vendor prefixes (for example `-ms-*`) in CSS.
- Keep production code focused on the current version only.

Modern policy statement:

- Pekosoft adheres to the latest standards and best practices, without targeting legacy browsers or operating systems.

## JavaScript file ending rule

All JavaScript files must end with this final line:

- `// END OF FILE`

Use this consistently for new files and when touching existing files.

## Site structure

Pekosoft is organized as root-level PHP pages rather than tool folders. The current structure is simple and transparent.

### Main page types

- Tool pages
- Help pages
- History pages
- About pages

### Main directories

- `css/` — shared and per-tool stylesheets
- `js/` — shared and per-tool scripts
- `help/` — feature documentation
- `history/` — update logs
- `about/` — short tool-specific metadata
- `img/` — small site assets
- `png/` — preview graphics / Open Graph images

### Main root files

Examples of root-level tool and site files include:

- `index.php`
- `metronome.php`
- `bpm_calculator.php`
- `tap_pad.php`
- `turntable.php`
- `beta.php`
- `icons.php`
- `help.php`
- `history.php`
- `about.php`

Special page note:

- Shared TOC links use this order: Buy Us Coffee, Contact, Updates. Omit Demo from the TOC, retaining its front-page embed and standalone `/demo` URL. Share is in Settings, not the TOC. Preserve this arrangement in both official and Beta navigation.
- `buy_us_coffee.php` is a standalone donation page linked from the main TOC as **BUY US COFFEE**.
- On `buy_us_coffee.php`, the tool menu (Tool, Help, History, About) is intentionally hidden.
- `contact.php` is a standalone Contact page at `/contact`, linked from both the official and Beta TOCs and included in their Play sequences. It uses General, Bug report and Feature request categories and sends to `ole@peko.net`. Its implementation URL redirects with HTTP 308 to preserve form POSTs.
- Contact uses PHP `mail()`. Production hosting must provide a working mail transport and authorize the sender `contact@pekosoft.net`. Visitor email addresses are used only in Reply-To, never as From.
- Contact submissions use server-side validation, session tokens, a honeypot and a one-minute session send limit. Mail failures are logged and shown explicitly, with the submitted text preserved.
- Contact hides the tool-specific Tool, Help, History and About navigation, has no separate Help or About page, and is excluded from page-swiping loops. It remains available through the TOCs and Play sequences. The form has no introductory text or visible Message label. Keep the Message field accessible through its `aria-label`.
- Contact Reset clears all form fields and submission feedback and restores General. It does not clear sitewide settings or bypass the session send limit.
- Contact reuses Buy Us Coffee's responsive speaker columns, which repeat beside the form when the available content width permits.

### Icons

See [`icons.md`](icons.md) for Pekosoft icon authoring rules, sprite conventions, and icon workflow notes.

## Module philosophy

Across the site, tools consist of a small number of reusable conceptual modules:

- **Instrument** — the core working area
- **Controls** — buttons, fields, menus, sliders
- **Timeline** — scrollable visual time-based feedback
- **Panel** — text-based session output or data display

This modular approach helps keep the tools consistent without making them bloated.

## Interface elements

Common Pekosoft UI elements include:

- buttons
- labels
- value fields
- menus
- sliders
- radio buttons
- toggles
- icons
- panels
- scrollable timelines

UI text conventions:

- Visible button labels use uppercase.
- Tooltip titles use concise sentence case.
- Tooltip titles should describe the action clearly and directly.
- Use DD-MM-YYYY as the standard date format for user-visible dates and exported filenames.
- Use HH:MM:SS.mmm (24-hour) as the standard time format for user-visible timestamps.


Sliders convention:

- no tooltip on slider inputs
- tooltips on slider decrease and increase buttons only

The UI language aims to stay consistent from tool to tool.

## Key casing conventions

`localStorage` keys follow a consistent namespace and casing format across Pekosoft:

- Use `tool_name.key_name` format.
- Use lowercase only.
- Use snake_case for multi-word tool names and key names.
- Do not use camelCase or PascalCase in key names.

Examples:

- `metronome.show_guides`
- `bpm_calculator.state`
- `turntable.show_guides`

## Player Tool

The Player tool includes feature-specific footer buttons for both the Instrument and Panel modules:

### Instrument Footer

The **Instrument footer** contains buttons to switch between visualization meters:

- **Spectroscope** (`eq` icon) — displays frequency analysis visualization
- **Level meter** (`meter` icon) — displays audio level meters
- **Oscilloscope** (`wavelength` icon) — displays waveform oscilloscope

Only one meter is visible at a time. The selected button is highlighted with the `button-on` class. The user's selection is saved to `localStorage.player.tool_meter`.

### Panel Footer

The **Panel footer** contains buttons to switch between data display modes:

- **Meta data** (`tag` icon) — displays file metadata (name, size, duration, sample rate, channels, format)
- **Audio input** (`mic` icon) — displays audio input details (sample rate, channels, latency, device)

Only one mode is displayed at a time. The selected button is highlighted with the `button-on` class. The user's selection is saved to `localStorage.player.panel_source`.

## Accessibility and responsiveness

Accessibility is treated as part of the product, not an afterthought.

That includes:

- keyboard tabbing
- visible focus handling where appropriate
- ARIA labels
- alt text
- large default text
- high contrast
- responsive layouts for mobile and desktop

## Technical profile

### Local previews

The cross-site register is [Websites](../SITES.md), beside the shared VS Code workspace.
Pekosoft uses HTTP port 8000 with Caddy and PHP FastCGI. Run the shared
`../local-tools/startup.ps1` command to start all eight previews, beginning with
MC Peko on port 8001. The `.dev/startup-localhost.ps1` entry point delegates to
that shared routine. It verifies managed processes, routing, redirects, query
preservation, production canonical metadata, static files and missing pages.
The shared routine also synchronizes the master icon sprite, maintains one icon
watcher and reuses Chrome site groups. See the register for missing browser links
and the user action needed to allow VS Code's automatic startup task.

### Visualizer

Visualizer uses one Instrument module. Its meter tabs select one meter in One
mode and toggle visibility in All mode. Single-meter selection is independent
of All visibility preferences. The header reads `Visualizer: {meter}` or
`Visualizer: All`. Display/playback controls belong in the Instrument
footer. Next cycles meter tabs in One mode. Visualizer uses global BPM only,
including on Reset, and ignores legacy `visualizer.bpm` preferences.
One with Clock selected is the default and Reset mode. Saved selections are retained. All uses an
adaptive grid filling the available meter area, recalculated on resize and
visibility changes.
Meter content stays clipped to its boundaries whether Mask is enabled or not.

### Reference data

Reference includes music, timing, metric prefixes and cable tables.
BPM includes the exact prime factorization for each integer from 1 to 300, using ascending prime bases, superscript exponents for repeated factors and the multiplication sign. Display a hyphen for 1, which has no prime factors. Keep Prime factors available in Table and Grid, including column visibility and card copy. Preserve existing Play column preferences when migrating saved layouts.
The `a` query parameter selects `bpm`, `tempi`, `notes`, `scales`, `chords`,
`prefixes` or `cables` ahead of the saved mode. Table selection and Reset update
the URL without navigation, preserving other query parameters and the fragment.
The shared Share control uses this URL. Links retain the recipient's view,
sort and column preferences. Unknown table values produce a console warning
and fall back to the saved mode or BPM.
Server-rendered titles, canonical links and Open Graph URLs retain valid
Reference table selections so social crawlers do not need JavaScript.
Reference links use the shared Reference preview image and a relevant description.

Bitmap previews in `png/` and `png/og/` centre the visible artwork bounds within
their existing canvas. Preserve artwork pixels and dimensions when adjusting
alignment. Contact uses the TOC speech icon and Updates uses the TOC GitHub icon
for their page-specific previews. Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .dev\center-preview-images.ps1`
to centre both sets, or add `-Check` to validate
them without writing files. Opposite margins may differ by one pixel when the
canvas and artwork dimensions have different parity.
Cables data in `js/cables.js` separates interface revisions, cable certifications
and connector formats. Rates are nominal link or signaling rates. Video formats
are examples with qualifications, not universal maxima. Every row has a source.
All 19 columns support Table and Grid views, visibility preferences,
sort reversal and Reset. Keep the column-control capacity in `tools/reference.php`
at least as large as the widest Reference table when extending the data.
The leading connector pictogram is decorative reference information. Cards keep
the cable name as their heading and copy enabled text without the pictogram.
Developer links identify originators or standards organizations. General wiring
conventions explicitly use No single developer. Developer is appended after Source
so existing column indices and visibility preferences remain aligned.

Pekosoft is intentionally built with a minimal stack:

- **PHP**
- **HTML**
- **CSS**
- **JavaScript**
- **SVG**

There is no heavy framework layer at the center of the project. That choice keeps the site understandable, portable, and easy to inspect.

## Licensing and openness

The source is public on GitHub under the [Source Available — All Rights Reserved License](LICENCE).

## Current status

[Pekosoft 2.0](https://github.com/pekosoft/pekosoft.net/releases/tag/v2.0) is live. The official About and History records are dated 13-12-2026. It shipped with Metronome 1.0, BPM Calculator 3.0, Tap Pad 1.0 and Turntable 1.0. Other tools on the Beta page are available for testing.

Use major.minor versions. A new tool going official or an official tool receiving a minor release is a reason to bump Pekosoft’s minor version. If multiple tools ship together, bump Pekosoft once and list the included tool versions in its GitHub release notes. Leave unchanged tools at their existing versions. Routine fixes can deploy without a version bump. Tag each official Pekosoft release at the exact deployed commit and keep its About, History and GitHub release information aligned.

## Donations

Pekosoft is free and ad-free. Donations are welcome through the bitcoin-only address and QR code on the site.

## One-sentence descriptions for tools

### Official tools

- **Metronome** - For keeping time.
- **BPM Calculator** - For tempo calculations.
- **Tap Pad** - For tapping tempo.
- **Turntable** - For visualizing RPM.

### Beta tools

- **Audio Calculator** - For calculating audio values.
- **Audio Player** - For playing, recording and editing audio.
- **BPM Circle** - For visualizing note values.
- **BPM Curve** - For creating tempo curves.
- **Circle Of Fifths** - For exploring harmony.

BPM Curve Panel Curve and Values are editable, with explicit Apply (Ctrl+Enter) and Revert (Escape). Preserve drafts during playback and redraws, validate before modifying the graph, and apply valid changes as one Undo step with local persistence. Curve lists retain exact point times, BPM and per-segment interpolation; first time is zero, last time defines Duration. Values applies editable BPM, Position, Hz, Duration and Curve fields; Beats and Points are derived and recomputed. Display editable numbers to three decimals only when lossless, otherwise retain exact precision. Reopening unchanged Values must not round the curve, create points, reconstruct an unchanged reference frequency, or add Undo history. Compare file values at their target playhead (including equivalent time after duration scaling), not the current playhead. Panel Open/Save uses editable text (Values apply to the existing curve); Instrument Open/Save uses lossless versioned JSON, with PNG Save/Copy retained separately. Imported curves open without autoplay, and unequal endpoint BPM disables existing Link ends rather than rewriting the imported curve.

BPM Curve Instrument uses the shared ruler style for top time, left BPM and right Hz, with readable round tick increments and independent Rulers, Guides and Bright. Circle Of Fifths Instrument offers an angular ruler with 5-degree ticks and 30-degree labels, optional fixed radial Guides extending the chord dividers to the full Instrument edge, Bright, and an independent Animation toggle for shortest-path rotation with upright chord labels. The wheel and its ruler retain distinct settings from the Timeline.
- **Clock** - For viewing local time and date.
- **Drum Machine** - For making beats.
- **Guitar** - For playing guitar.
- **Icons** - For previewing and editing icons.
- **Notepad** - For writing notes.
- **Piano** - For playing piano.
- **Reference** - For looking up musical references.
- **Speech** - For turning text into speech.
- **System** - For viewing computer specs.
- **Tuner** - For tuning instruments.
- **Video Player** - For playing, recording and editing video.
- **Visualizer** - For visualizing tempo.

### Recording playlists across tabs

Metronome Playlist is a browser-local ordered song list using the shared playlist store, Table and Grid views, compact action columns, and column preferences. Show Title, BPM, Signature and Duration by default and offer Beat, Accent and Muted as optional columns in More. Add captures the current BPM, Signature, Beat, Accent and muted beats without changing global settings. Titles and durations are editable. A missing duration remains manual for existing and new entries. Timed playback uses the existing audio-clock scheduler, excludes pauses, suppresses future clicks beyond the song deadline, advances after three silent seconds when Gap is on (default), immediately when off, and stops after the last timed song. Gap uses the audio clock, pauses and resumes with playback, is cancelled by Stop or manual song selection, is stored locally and resets to on. Include automatic gaps in the total timed duration, without adding a gap after an untimed or final song. Stop resets elapsed duration. Panel has a third Playlist tab with the ordered text summary including total timed duration. Selecting a song recalls its rhythm, without autoplay if stopped. When already playing, start the newly selected song at beat one. Restore the last selected song paused on reload. Previous and Next follow the saved order. Move and Update preserve the song identity. Save exports JSON and Open appends validated songs. Reset clears the playlist only after confirmation. No new dependencies.

Drum Machine's Instrument Auto fire toggle uses the existing Controls icon and defaults to off. Hold playable pads in Pad or Kit mode, or a drum shortcut key, for immediate hits followed by sixteenth-note repeats at the current BPM and Swing. Repeat hits follow the ordinary audition and recording paths. Release, cancellation, focus loss, mode changes, Arrange and Stop cancel holds without affecting other held inputs. Persist the toggle with the other local settings. Play pauses and resumes the current fractional position of a pattern or Playlist take without replaying elapsed hits. Stop and natural one-shot completion clear the resume position.

Piano and Drum Machine each keep one local playlist per browser profile.
Selection is stored separately from recordings. Save only the changed takes
by ID. Stage each change durably before compacting under a browser lock so
another tab or a closing page cannot discard it. If two tabs edit the same
take, keep the earlier conflicting edit as a separate copy. Drum Machine History covers local playlist membership changes as well as pattern edits. Undo and Redo restore the affected takes and their relative order without removing unrelated takes added by another tab.

Audio Player and Video Player use separate saved lists with the same storage
helper. A preview updates only its own entry and cannot restore a removed
track. Reordering does not remove entries added by another tab. Saved file
attachments stay local to the browser; playback stays local to the tab.


## Notepad

Notepad Instrument Open and file drag/drop accept one local plain text TXT file, up to 1 MB, with UTF-8 or BOM-marked UTF-16 encoding. Match the shared four-pixel theme-colored drop outline and suppress file navigation outside Instrument. Validate completely before replacing text; confirm replacement of nonempty text, stop dictation and reading only on successful import, store it locally and record one Undo/Redo step. Invalid files, cancelled replacement, and storage errors leave the current note unchanged. No file upload.

Notepad and Speech Instrument footers offer Dictate using the existing microphone icon. Dictation starts only on explicit user action, uses the browser speech recognition service in the browser’s language, inserts only finalized phrases at the cursor without replacing existing text, and stops on request or navigation. Never send microphone audio to Pekosoft; the browser may use its own online recognition provider. Disable the control when recognition is unavailable. Notepad records dictation changes in Undo/Redo and browser-local note storage. Speech does not automatically play dictated text or add a playlist entry.

Notepad Instrument Wrap follows the shared Panel Wrap settings and allows horizontal scrolling when off. Fixed width switches between Consolas and Arial, defaults to off, and is persisted locally. Neither toggle changes the note.

## Speech

Speech uses the browser's available English voices, with regional variants and local versus online labels. The editor and playlist do not transmit text to Pekosoft. An online browser voice can send the spoken text to its provider. The playlist uses the shared local playlist store. Native Web Speech output does not expose an audio buffer or stream to page code; do not treat the speaker output as a Web Audio source, enable export on codec support alone, or substitute a different voice. Keep Meters, download, format selection and Audio Player handoff out of Speech while browser voice audio is unavailable.

Speech Instrument’s Multicolor uses actual voice boundaries, with completed chunks as a fallback. Keep the editor’s text and selection unchanged. Loop repeats the current playback passage but not voice previews. Preview starts and stops its own sample with the standard toggle state, like Speech in Panel and Notepad. Clear the Preview state on completion, failure or when another passage starts. Play reflects text playback rather than sample playback. Volume uses the shared slider and linked value field. Use the shared Controls body. Voice and Name each take a full row. Speed, Pitch and Volume share a row where there is enough room. The Voice knob uses the shared knob interaction and selects from the same available English voices as the Voice menu. The knob and menu stay in sync, and choosing a voice in either uses the same playback and persistence behavior.

Speech Controls Set is the only action that changes the shared Voice, Speed and Pitch for Panel and Notepad read-aloud. Keep this browser-local preference separate from Speech tool and playlist settings. Preserve older saved voices with normal Speed and Pitch. Warn before saving a shared online voice. Resolve the preference when a new reading starts and keep it through all parts of that reading. Do not silently substitute a different voice if the saved one is unavailable. Set does not change Volume.

Speech Controls Reset asks before clearing the editor, the saved Playlist and Speech-specific settings and table preferences. It preserves sitewide settings and the reading preferences saved with Set.

Speech applies active Voice, Volume, Speed and Pitch changes at the next reported boundary by continuing from that point. Voices that do not report boundaries take the new settings on the next short utterance. Preserve the current passage, paused state, Loop and absolute highlight offset.

Speech uses the shared recording-playlist table styles and standard disabled-button colors. The Name column receives spare space so the index and action columns remain compact. Playlist rows show their current index, name, voice, word count and local date and time added, using the same format as Drum Machine. Preserve creation dates when editing or reordering. Leave old entries’ dates unknown rather than substituting the current date.


## Audio Player Instrument timer

Decimals in Instrument defaults to off and is saved locally. When off, the elapsed and remaining time displays show whole seconds. The toggle affects only the Instrument display, not playback position, recording or precision in other modules.

Audio Player Instrument uses the shared top tab section for Time, Remaining, Title and Front cover. Save the selected view locally and migrate the previous Cover toggle. Remaining shows the remaining duration of the current audio with a minus sign. Title shows only the filename and embedded artist and title tags, using the same text size as the time displays. Front cover prefers the front picture over generic artwork. Tracks without supported artwork and Composite playback use a full-size LP placeholder with the same 16px padding on all sides as cover art. Bright applies to Time, Remaining and Title. Decimals applies only to the time displays. Display thumbnails or the matching LP placeholder in the compact Playlist Cover column and larger cover images or placeholders in Grid view without increasing table row height. Use theme grey1 (grey2 on highlighted rows for contrast), with no additional background. Read artwork directly from the source file in the browser and release image URLs when files are removed. Restore from the existing local file copies, not artwork or audio uploads.

## Audio and Video Player playlist files

Keep Audio Player and Video Player imported files and finished recordings, plus Audio Player explicit Add snapshots, in separate origin-local IndexedDB databases by playlist entry ID. Keep metadata and ordering in the shared playlist journal. Never upload the media. Video Timeline edits remain session-only until exported. Warn if storage fails, and keep the file usable for the current tab. Removing or clearing playlist entries releases their browser copies. Older metadata-only rows cannot restore files.

Audio Player Playback offers One, All, Random, Transitions, Preview and Composite. Loop is a separate saved toggle that repeats the selected mode without changing it or starting playback. Only One uses a Timeline selection as its loop boundary. Random visits each playable entry once per pass, and other playlist modes wrap only with Loop enabled. Migrate previous Loop One and Loop All settings without losing repetition. Transitions audition the end and start of adjoining tracks without fades.

Audio Player and Video Player share a session History module for Timeline edits, markers and Playlist mutations. Undo and Redo in Timeline and History move through the same entries. Retain removed File objects in memory for undo, restore Audio and Video Player copies to their respective IndexedDB stores, and preserve unrelated shared Playlist entries. History restores edited media without changing source files or starting playback. Bound the history and describe audio snapshots in code views without exporting actual audio.

Composite playback uses the displayed playlist's available source files aligned at sample zero. The temporary stereo mix stops at the longest source, shares one transport and preserves relative levels. It must not overwrite the original playlist files or the saved single-track working copy. Changing playlist membership invalidates the mix.

## Opening audio in Audio Player

Use the shared audio handoff to open local audio from another tool without a download or upload. Piano and Drum Machine reuse their WAV renderers; Video Player sends its edited audio and markers when the audio track can be decoded. Audio Player opens the copy in the same tab, paused. Use a one-time fragment token and a short-lived, origin-local IndexedDB entry. Delete the entry when consumed or when the source cancels navigation. Native Speech voices do not expose audio for this action. Confirm before leaving a camera recording or an edited video. Use same-tab navigation for internal Pekosoft pages; external references can open separately.

## Stats

Stats is a standalone official site page after Updates in the TOC and official Play sequence. Use the outlined cake-diagram icon with a full circle and a filled quarter segment for Stats and Help. It reads only aggregated monthly HTTPS AWStats reports outside the document root for Pekosoft; no raw visitor data, IP addresses, third-party code, tracking or cookies are exposed. Read both the current and archived Pekosoft report identifiers with no arbitrary month limit. Show separate marked rows for a migration month reported by both configurations, never summing unique visitors. Missing or invalid reports are not presented as zero traffic. Current-month totals are incomplete, and the latest report timestamp is shown. Metric headings, summary values and table values use tooltips and explicit Status bar labels, with keyboard focus on headings and summary fields. Visitors estimates unique IPs; Visits counts sessions; Pages counts views including repeats. Each numeric column uses a blue comparison bar scaled independently to its largest displayed value. Global Bars controls the visibility of all these bars. Use the shared theme variables, table frames and responsive layout. Align Stats content with Updates and the shared page frame; never add a second outer inset on any side, including above the first panel and below the last panel. Consolidate the explanatory text into one separate, block-justified panel after the table, with any archive legend at the end.

Audio Player Playlist More offers nine optional, default-hidden metadata columns: Artist, Title, Album, Key, LUFS, Sample rate, Bitrate, Year and Genre. Use embedded tags, local manual text overrides (click, tap or Enter), source header sample rates, PCM header/average file bitrate and shared BS.1770 integrated loudness computed from decoded source audio; missing or unsupported values remain blank. Preserve column preferences, metadata and overrides across reload and JSON export/import; do not modify source files or add dependencies. Video Player columns remain unchanged.
