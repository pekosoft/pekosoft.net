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
        for (const [key, selector] of bindings) {
            const button = document.querySelector(selector);
            if (!button) continue;
            controls.set(button, { key, previous: button.getAttribute('aria-keyshortcuts') });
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
            for (const [button, { key, previous }] of controls) {
                const shortcuts = enabled ? [previous, key].filter(Boolean).join(' ') : previous;
                if (shortcuts) button.setAttribute('aria-keyshortcuts', shortcuts);
                else button.removeAttribute('aria-keyshortcuts');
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
