(() => {
    const storageKey = 'global.tool_shortcuts';
    const shortcutScope = 'body > .container[data-tool-shortcut-scope]';
    const editor = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"], [role="spinbutton"], [role="slider"]';
    let disabledInTab = null;

    function disabled() {
        if (disabledInTab !== null) return disabledInTab;
        try { return localStorage.getItem(storageKey) === 'off'; }
        catch { return false; }
    }

    window.ToolShortcuts = { disabled };

    function eventKey(event) {
        if (event.defaultPrevented || event.repeat || event.isComposing ||
            event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
            !/^[a-z0-9]$/i.test(event.key)) return '';
        return event.key.toUpperCase();
    }

    function available(button) {
        return Boolean(button && button.matches('button:not(:disabled):not(.grey):not([aria-disabled="true"])') &&
            !button.closest('[inert], [hidden], .hidden, [aria-hidden="true"]') &&
            button.getClientRects().length && getComputedStyle(button).visibility === 'visible');
    }

    function initialize() {
        const toggle = document.getElementById('toggle-tool-shortcuts');
        const config = document.getElementById('tool-shortcut-config');
        const entries = config ? JSON.parse(config.textContent) : [];
        const bindings = new Map(entries.map(([key, selector]) => [key, selector]));
        const controls = new Map();
        const legacy = document.getElementById('legacy-shortcut-tooltips');

        function addTooltip(selector, keys, caption, always) {
            const button = document.querySelector(selector);
            if (!button) return;
            if (!controls.has(button)) controls.set(button, {
                active: [], always: [], caption,
                previous: button.getAttribute('aria-keyshortcuts'),
                authoredTitle: button.getAttribute('title'),
                appliedTitle: undefined
            });
            controls.get(button)[always ? 'always' : 'active'].push(...keys);
        }
        for (const [key, selector, caption] of entries) addTooltip(selector, [key], caption, false);
        for (const [keys, selector, caption, always] of legacy ? JSON.parse(legacy.textContent) : []) {
            addTooltip(selector, keys, caption, always);
        }

        function updateTooltip(button) {
            const control = controls.get(button);
            if (!control) return;
            const current = button.getAttribute('title');
            if (current !== control.appliedTitle) control.authoredTitle = current;
            const keys = [...new Set([...(disabled() ? [] : control.active), ...control.always])];
            const title = keys.length
                ? `${control.authoredTitle || control.caption || 'Keyboard shortcut'} (${keys.join(' / ')})`
                : control.authoredTitle;
            control.appliedTitle = title;
            if (title === current) return;
            if (title === null) button.removeAttribute('title');
            else button.setAttribute('title', title);
        }

        if (typeof MutationObserver === 'function' && controls.size) {
            const titles = new MutationObserver(records => {
                for (const button of new Set(records.map(record => record.target))) updateTooltip(button);
            });
            for (const button of controls.keys()) titles.observe(button, { attributes: true, attributeFilter: ['title'] });
        }

        const modules = entries.length ? [...document.querySelectorAll('body > .container[id$="-container"]')] : [];
        const addedTabStops = new Set();
        for (const module of modules) {
            module.dataset.toolShortcutScope = '';
            if (!module.hasAttribute('tabindex')) addedTabStops.add(module);
        }

        function sync() {
            const enabled = !disabled();
            if (toggle) {
                toggle.setAttribute('aria-pressed', String(enabled));
                toggle.classList.toggle('button-on', enabled);
            }
            for (const module of addedTabStops) {
                if (enabled) {
                    module.tabIndex = 0;
                    const title = module.querySelector(':scope > .module-header .module-title')?.textContent?.trim();
                    if (title && !module.hasAttribute('role')) {
                        module.setAttribute('role', 'group');
                        module.setAttribute('aria-label', title);
                    }
                } else module.removeAttribute('tabindex');
            }
            for (const [button, { active, always, previous }] of controls) {
                const keys = [...(previous?.split(/\s+/) ?? []), ...(enabled ? active : []), ...always];
                const shortcuts = [...new Set(keys)].join(' ');
                if (shortcuts) button.setAttribute('aria-keyshortcuts', shortcuts);
                else button.removeAttribute('aria-keyshortcuts');
                updateTooltip(button);
            }
        }

        toggle?.addEventListener('click', () => {
            disabledInTab = !disabled();
            try {
                localStorage.setItem(storageKey, disabledInTab ? 'off' : 'on');
                disabledInTab = null;
            }
            catch { /* Keep the setting for this tab when browser storage is unavailable. */ }
            sync();
        });
        window.addEventListener('storage', event => {
            if (event.key === storageKey || event.key === null) {
                disabledInTab = null;
                sync();
            }
        });
        sync();

        if (!bindings.size) return;
        document.addEventListener('keydown', event => {
            if (disabled()) return;
            const focused = event.target;
            if (!(focused instanceof Element) || !focused.closest(shortcutScope) || focused.closest(editor) ||
                focused.isContentEditable || focused.closest('[inert], [hidden], .hidden, [aria-hidden="true"]')) return;
            const key = eventKey(event);
            const selector = bindings.get(key);
            if (!selector) return;
            const button = document.querySelector(selector);
            if (!available(button)) return;
            event.preventDefault();
            button.click();
        });
    }

    if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', initialize, { once: true });
    else initialize();
})();
