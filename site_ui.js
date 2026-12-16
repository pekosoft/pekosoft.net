'use strict';

(() => {
  const options = { ...document.currentScript.dataset };
  const backgroundKey = 'global.background_enabled';
  const playbackKey = 'global.site_play_active';

  function createIcon(name, className = 'icons') {
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', className);
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `/icons.svg?v=${options.iconVersion}#${name}`);
    icon.append(use);
    return icon;
  }

  function createButton(id, label, title, icon) {
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.className = 'settings-toggle';
    button.setAttribute('aria-label', label);
    button.title = title;
    button.append(createIcon(icon));
    return button;
  }

  function setupBackground() {
    const controls = document.querySelector('#settings-panel .settings-panel-scroll');
    // The Tree page shares Settings actions directly, without a sidebar.
    const mode = document.getElementById('toggle-mode-button');
    if (!controls && !mode) return;
    const button = createButton('toggle-background-button', 'Background', 'Toggle background', 'image');
    button.className = 'toc-button';
    button.dataset.helpRelease = 'index';
    button.dataset.helpEntry = 'Background';
    button.dataset.helpKind = 'option';
    const label = document.createElement('span');
    label.textContent = 'Background';
    if (controls) button.append(label);
    const reset = document.getElementById('reset-settings-button');
    if (reset) reset.parentElement.insertBefore(button, reset);
    else if (controls) controls.insertBefore(button, controls.firstChild);
    else mode.after(button);

    const isGradient = options.background === 'gradient';
    const backgroundImage = isGradient
      ? 'linear-gradient(135deg, var(--color2), var(--color1))'
      : `url("${options.background}")`;
    const background = document.createElement('div');
    background.className = `site-background${isGradient ? '' : ' background-photo'}${!isGradient && options.rootInversion === 'true' ? ' bitmap' : ''}`;
    background.setAttribute('aria-hidden', 'true');
    document.body.prepend(background);
    const apply = () => {
      const enabled = localStorage.getItem(backgroundKey) === 'true';
      button.classList.toggle('button-on', enabled);
      button.setAttribute('aria-pressed', String(enabled));
      document.documentElement.classList.toggle('site-background-enabled', enabled);
      background.style.backgroundImage = enabled ? backgroundImage : 'none';
    };
    button.addEventListener('click', () => {
      localStorage.setItem(backgroundKey, String(localStorage.getItem(backgroundKey) !== 'true'));
      apply();
    });
    document.getElementById('background-image')?.addEventListener('change', event => {
      if (!event.target.files.length) return;
      localStorage.setItem(backgroundKey, 'true');
      apply();
    });
    window.addEventListener('storage', event => {
      if (event.key === backgroundKey || event.key === null) apply();
    });
    window.addEventListener('pageshow', apply);
    apply();
  }

  function panelCloseButton(panel, toggleId, icon, label) {
    const close = panel.querySelector('.toc-close-wrap button');
    if (!close) return null;
    const button = createButton(panel.id + '-toolbar-close', label, label, icon);
    button.classList.add('button-on');
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => {
      close.click();
      document.getElementById(toggleId)?.focus({ preventScroll: true });
    });
    return button;
  }

  function setupPanelButtons(screenSaver) {
    const toc = document.getElementById('toc');
    const navigation = toc?.querySelector('.toc-controls');
    if (navigation && !navigation.querySelector('#toggle-menu-close-button, #toc-toolbar-close')) {
      const menuButton = panelCloseButton(toc, 'toggle-menu-button', 'burger', 'Close Menu');
      if (menuButton) navigation.prepend(menuButton);
    }

    const panel = document.getElementById('settings-panel');
    // Pekosoft renders the same quick action row itself, including its own screen saver.
    if (panel?.querySelector('.settings-quick-actions')) return;
    const scroll = panel?.querySelector('.settings-panel-scroll');
    const share = document.getElementById('share-settings-button');
    if (!scroll) {
      // The full-viewport Tree has its settings actions directly in its own toolbar.
      if (screenSaver && share) {
        screenSaver.classList.add('toc-button');
        share.before(screenSaver);
      }
      return;
    }

    const settingsButton = panelCloseButton(panel, 'toggle-settings-panel-button', 'settings', 'Close Settings');
    if (!settingsButton) return;

    const quick = document.createElement('div');
    quick.className = 'settings-quick-actions site-ui-quick-actions';
    quick.setAttribute('role', 'group');
    quick.setAttribute('aria-label', 'Quick settings');

    for (const button of [
      document.getElementById('toggle-mode-button'),
      document.getElementById('toggle-fullscreen-button'),
      screenSaver,
      share,
      document.getElementById('toggle-background-button'),
      document.getElementById('reset-settings-button'),
      settingsButton,
    ]) {
      if (!button) continue;
      button.setAttribute('aria-label', button.getAttribute('aria-label') || button.textContent.trim() || button.title);
      button.classList.remove('toc-button');
      button.classList.add('settings-toggle');
      quick.append(button);
    }
    scroll.before(quick);
  }

  function setupScreenSaver() {
    // Keep the native implementations on sites that already have one.
    const existing = document.getElementById('screen-saver-button');
    if (existing || document.getElementById('screen-saver')) return existing;
    if (!document.getElementById('toggle-mode-button')) return null;

    const button = createButton('screen-saver-button', 'Screen saver', 'Starts the screen saver', 'display');
    const label = document.createElement('span');
    label.textContent = 'Screen saver';
    button.append(label);
    const overlay = document.createElement('div');
    overlay.className = 'site-ui-screen-saver';
    if (options.rootInversion === 'true') overlay.classList.add('site-ui-screen-saver-root-inversion');
    overlay.hidden = true;
    overlay.setAttribute('aria-hidden', 'true');

    const mark = document.createElement('span');
    mark.className = 'site-ui-screen-saver-mark';
    const icon = document.querySelector('link[rel~="icon"]');
    if (icon) {
      const url = new URL(icon.href, location.href);
      if (url.origin === location.origin) mark.style.maskImage = 'url(' + JSON.stringify(url.href) + ')';
    }
    if (!mark.style.maskImage) mark.append(createIcon('display'));
    overlay.append(mark);
    document.body.append(overlay);

    const key = 'global.screen_saver';
    const enabled = () => localStorage.getItem(key) === 'true';
    let timer;
    let ownsFullscreen = false;
    let pendingFullscreen;
    function updateButton() {
      button.classList.toggle('button-on', enabled());
      button.setAttribute('aria-pressed', String(enabled()));
    }
    function schedule() {
      window.clearTimeout(timer);
      if (overlay.hidden && enabled() && !document.hidden) {
        timer = window.setTimeout(() => start(false), 10 * 60 * 1000);
      }
    }
    function exitOwnedFullscreen() {
      if (!ownsFullscreen) return;
      ownsFullscreen = false;
      if (document.fullscreenElement === document.documentElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
    function start(fullscreen) {
      window.clearTimeout(timer);
      overlay.hidden = false;
      if (fullscreen && !pendingFullscreen && !document.fullscreenElement && document.fullscreenEnabled &&
          typeof document.documentElement.requestFullscreen === 'function') {
        pendingFullscreen = document.documentElement.requestFullscreen().then(() => {
          ownsFullscreen = document.fullscreenElement === document.documentElement;
          if (overlay.hidden) exitOwnedFullscreen();
        }).catch(() => {}).finally(() => { pendingFullscreen = null; });
      }
    }
    function stop() {
      overlay.hidden = true;
      exitOwnedFullscreen();
      schedule();
    }
    button.addEventListener('click', () => {
      const next = !enabled();
      localStorage.setItem(key, String(next));
      updateButton();
      if (next) start(true);
      else stop();
    });

    for (const eventName of ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown']) {
      document.addEventListener(eventName, () => {
        if (overlay.hidden) schedule();
      }, { capture: true, passive: true });
    }
    for (const eventName of ['click', 'keydown']) {
      document.addEventListener(eventName, event => {
        if (overlay.hidden || (eventName === 'keydown' && event.key !== 'Escape')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        stop();
      }, true);
    }
    document.addEventListener('fullscreenchange', () => {
      if (ownsFullscreen && !document.fullscreenElement) {
        ownsFullscreen = false;
        stop();
      }
    });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pagehide', () => window.clearTimeout(timer));
    window.addEventListener('pageshow', schedule);
    window.addEventListener('storage', event => {
      if (event.key !== null && event.key !== key) return;
      updateButton();
      if (!enabled() && !overlay.hidden) stop();
      else schedule();
    });
    updateButton();
    schedule();
    return button;
  }

  function setupNavigation() {
    const toc = document.getElementById('toc');
    if (!toc) return;
    const nativePlay = document.getElementById('play-site-button');
    const nativePrevious = document.getElementById('prev-site-button');
    const nativeNext = document.getElementById('next-site-button');
    const toolbar = toc.querySelector('.toc-controls') || document.createElement('div');
    toolbar.className = 'toc-controls';
    toolbar.setAttribute('role', 'group');
    toolbar.setAttribute('aria-label', 'Page navigation');
    const listedHome = toc.querySelector('li a[href="/"]') ||
      toc.querySelector('.toc-content .toc-column:first-child > .toc-button[data-href]');
    const home = toolbar.querySelector('a[href="/"]') || listedHome ||
      createButton('home-site-button', 'Home', 'Show front page', 'home');
    if (listedHome) {
      const item = listedHome.closest('li') || listedHome.parentElement;
      const frontPageIcon = listedHome.dataset.frontPageIcon;
      listedHome.replaceChildren(createIcon(frontPageIcon || 'home'));
      if (!frontPageIcon) {
        listedHome.setAttribute('aria-label', 'Home');
        listedHome.title = 'Show front page';
      }
      item.remove();
    }
    const previous = nativePrevious ||
      createButton('prev-site-button', 'Previous page', 'Show previous page', 'skip_prev');
    const play = nativePlay ||
      createButton('play-site-button', 'Play all pages', 'Play all pages', 'play');
    const next = nativeNext ||
      createButton('next-site-button', 'Next page', 'Show next page', 'skip_next');
    // Reuse the site's existing square icon-button class from Menu.
    const squareClass = document.getElementById('toggle-menu-button')?.classList.contains('square') ?
      'square' : 'settings-toggle';
    for (const [control, entry] of [[home, 'Home'], [previous, 'Previous page'], [play, 'Play'], [next, 'Next page']]) {
      Object.assign(control.dataset, { helpRelease: 'index', helpEntry: entry, helpKind: 'button' });
      control.classList.remove('toc-button', 'square', 'settings-toggle');
      control.classList.add(squareClass);
    }
    // Move existing controls, retaining their handlers and playback sequence.
    play.replaceChildren(createIcon('play'));
    play.setAttribute('aria-label', 'Play all pages');
    play.title = 'Play all pages';
    toolbar.replaceChildren(home, previous, play, next);
    const content = toc.querySelector('.toc-content') || toc.querySelector('ul');
    if (!content) throw new Error('TOC content was not found.');
    if (content.tagName === 'UL') {
      const item = document.createElement('li');
      item.className = 'toc-controls-item';
      item.setAttribute('role', 'presentation');
      item.append(toolbar);
      content.prepend(item);
    } else {
      content.prepend(toolbar);
    }

    const normalize = ref => {
      const url = new URL(ref, window.location.href);
      const path = url.pathname.replace(/\/index(?:\.php)?\/?$/, '/').replace(/\.php$/, '').replace(/\/$/, '') || '/';
      return path + url.search;
    };
    const getSequence = () => {
      if (typeof window.getSitePlaySequence === 'function') return window.getSitePlaySequence();
      const links = Array.from(toc.querySelectorAll('a[href]')).filter(link =>
        !link.closest('.toc-controls') && link.dataset.playSkip !== 'true' &&
        link.origin === window.location.origin);
      const refs = [...new Set(links.map(link => link.href))];
      if (!refs.some(ref => normalize(ref) === '/')) refs.unshift('/');
      return refs;
    };
    const getIndex = sequence => {
      const current = typeof window.getCurrentPageRef === 'function'
        ? window.getCurrentPageRef() : window.location.href;
      const exact = sequence.findIndex(ref => normalize(ref) === normalize(current));
      if (exact >= 0) return exact;
      const selected = toc.querySelector('li a[aria-current="page"]');
      if (selected) return sequence.findIndex(ref => normalize(ref) === normalize(selected.href));
      return sequence.findIndex(ref => normalize(ref) === normalize(window.location.pathname));
    };
    let timer;
    const active = () => nativePlay && typeof window.isSitePlayActive === 'function'
      ? window.isSitePlayActive()
      : localStorage.getItem(playbackKey) === 'true';
    const update = () => {
      play.classList.toggle('button-on', active());
      play.setAttribute('aria-pressed', String(active()));
    };
    const stop = () => {
      clearTimeout(timer);
      if (nativePlay && active()) {
        if (typeof window.stopSitePlay === 'function') window.stopSitePlay();
        else nativePlay.click();
      } else {
        localStorage.removeItem(playbackKey);
      }
      update();
    };
    const navigate = direction => {
      const sequence = getSequence();
      const index = getIndex(sequence);
      window.location.assign(sequence[(Math.max(0, index) + direction + sequence.length) % sequence.length]);
    };
    if (home.tagName === 'BUTTON' && !home.dataset.href) home.addEventListener('click', () => {
      stop();
      window.location.assign('/');
    });
    if (!nativePrevious) previous.addEventListener('click', () => { stop(); navigate(-1); });
    if (!nativeNext) next.addEventListener('click', () => { stop(); navigate(1); });
    if (nativePlay) {
      new MutationObserver(() => {
        play.setAttribute('aria-pressed', String(play.classList.contains('button-on')));
      }).observe(play, { attributes: true, attributeFilter: ['class'] });
      play.setAttribute('aria-pressed', String(play.classList.contains('button-on')));
      return;
    }

    const schedule = () => {
      clearTimeout(timer);
      if (active() && !document.hidden) timer = setTimeout(() => navigate(1), 2500);
    };
    play.addEventListener('click', () => {
      if (active()) stop();
      else {
        localStorage.setItem(playbackKey, 'true');
        update();
        schedule();
      }
    });
    document.addEventListener('click', event => {
      if (active() && event.target.closest('a[href], button[data-href]')) stop();
    }, true);
    document.addEventListener('submit', stop, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') stop(); });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('storage', event => {
      if (event.key === playbackKey || event.key === null) { update(); schedule(); }
    });
    window.addEventListener('pagehide', () => clearTimeout(timer));
    window.addEventListener('pageshow', () => { update(); schedule(); });
    update();
    schedule();
  }

  function setupOverviewViews() {
    const views = ['grid', 'list', 'table'];
    const names = { grid: 'Grid', list: 'List', table: 'Table' };
    for (const overview of document.querySelectorAll('[data-overview]')) {
      const form = overview.querySelector('[data-overview-form]');
      const button = overview.querySelector('[data-overview-toggle]');
      const icon = button?.querySelector('use');
      const items = overview.querySelector('[data-overview-items]');
      const table = overview.querySelector('[data-overview-table]');
      if (button?.disabled) continue;
      if (!form || !button || !icon || !items || !table) {
        console.error('Overview view controls are incomplete:', overview.dataset.overview);
        continue;
      }
      const key = `site.overview-view.v1:${overview.dataset.overview}`;
      let saved;
      try {
        saved = localStorage.getItem(key);
      } catch (error) {
        console.warn('Unable to restore overview view:', error);
      }
      if (saved && !views.includes(saved)) {
        console.warn('Ignoring invalid saved overview view:', saved);
        saved = null;
      }
      const apply = view => {
        overview.dataset.overviewView = view;
        items.hidden = view === 'table';
        table.hidden = view !== 'table';
        const next = views[(views.indexOf(view) + 1) % views.length];
        button.value = next;
        const label = `${names[view]} view. Switch to ${names[next]} view.`;
        button.title = label;
        button.setAttribute('aria-label', label);
        icon.setAttribute('href', `/icons.svg?v=${options.iconVersion}#view_${view}`);
        const entries = overview.querySelectorAll('[data-overview-entry]');
        entries.forEach(entry => entry.removeAttribute('id'));
        entries.forEach(entry => {
          if (Boolean(entry.closest('[data-overview-table]')) === (view === 'table')) {
            entry.id = entry.dataset.overviewEntry;
          }
        });
        const url = new URL(window.location.href);
        url.searchParams.set('view', view);
        window.history.replaceState(window.history.state, '', url);
      };
      const requested = new URL(window.location.href).searchParams.get('view');
      const initial = requested || saved || overview.dataset.overviewView;
      if (!views.includes(initial)) {
        console.error('Invalid overview view:', initial);
        continue;
      }
      apply(initial);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const view = button.value;
        apply(view);
        try {
          localStorage.setItem(key, view);
        } catch (error) {
          console.warn('Unable to save overview view:', error);
        }
      });
      document.getElementById('reset-settings-button')?.addEventListener('click', () => {
        const url = new URL(window.location.href);
        url.searchParams.delete('view');
        window.history.replaceState(window.history.state, '', url);
      }, { capture: true });
    }
  }

  function markExternalLinks(root) {
    const internalHosts = new Set([window.location.hostname]);
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) internalHosts.add(new URL(canonical.href).hostname);
    const links = Array.from(root.querySelectorAll('a[href]'));
    if (root.matches?.('a[href]')) links.unshift(root);
    for (const link of links) {
      const url = new URL(link.href, window.location.href);
      if (!/^https?:$/.test(url.protocol) || internalHosts.has(url.hostname) ||
          !link.textContent.trim() || link.querySelector('img:not([alt=""])')) continue;
      const existingIcon = link.querySelector('.external-link-icon, use[href$="#external"]')?.closest('svg');
      if (existingIcon?.parentElement.classList.contains('external-link-tail')) continue;
      const walker = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
      let lastText;
      let node;
      while ((node = walker.nextNode())) {
        if (node.data.trim() && !node.parentElement.closest('svg')) lastText = node;
      }
      if (!lastText) continue;
      lastText.data = lastText.data.trimEnd();
      const label = document.createElement('span');
      label.className = 'external-link-label';
      lastText.replaceWith(label);
      const icon = existingIcon || createIcon('external', 'external-link-icon');
      icon.classList.add('external-link-icon');
      const lastWord = lastText.splitText(lastText.data.search(/\S+$/));
      lastWord.data += ' ';
      const tail = document.createElement('span');
      tail.className = 'external-link-tail';
      tail.append(lastWord, icon);
      label.append(lastText, tail);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupBackground();
    setupNavigation();
    setupPanelButtons(setupScreenSaver());
    setupOverviewViews();
    markExternalLinks(document);
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) markExternalLinks(node);
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
