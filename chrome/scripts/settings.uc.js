// Omafire settings: an "Omafire" panel in the app menu for every theme mode.
//
// Every control is a pref. The theme reads them with @media -moz-pref(),
// so a change repaints at once and each one still works from about:config
// without this script. Loaded into each browser window by omafire.cfg.
(function () {
  "use strict";
  if (window.OmafireSettings) {
    return;
  }

  const HTML = "http://www.w3.org/1999/xhtml";
  const VIEW_ID = "omafire-settings-view";
  const BUTTON_ID = "appMenu-omafire-button";
  const prefs = Services.prefs;

  // ---- the pref model ----------------------------------------------------

  const get = (name, fallback) => {
    switch (prefs.getPrefType(name)) {
      case prefs.PREF_BOOL: return prefs.getBoolPref(name);
      case prefs.PREF_INT: return prefs.getIntPref(name);
      case prefs.PREF_STRING: return prefs.getStringPref(name);
      default: return fallback;
    }
  };
  const set = (name, value) => {
    if (typeof value === "boolean") {
      prefs.setBoolPref(name, value);
    } else if (typeof value === "number") {
      prefs.setIntPref(name, value);
    } else {
      prefs.setStringPref(name, value);
    }
  };

  const layout = () => {
    const v = get("omafire.layout", "top");
    return v === "sidebar" || v === "line" ? v : "top";
  };
  const vertical = () => get("sidebar.verticalTabs", false);
  // The theme's glass floor (written by omafire sync): below it
  // text stops reading, so the theme ignores lower values and the slider
  // stops there.
  const glassFloor = () => {
    const v = Number.parseFloat(getComputedStyle(document.documentElement)
      .getPropertyValue("--omafire-glass-floor"));
    return Number.isFinite(v) && v >= 0.5 && v <= 1 ? v : 0.5;
  };
  const glassAlpha = () => {
    const v = Number.parseFloat(get("omafire.transparency", "0.85"));
    return Math.max(Number.isFinite(v) && v >= 0.5 && v <= 1 ? v : 0.85, glassFloor());
  };

  // Rows in order. Where the theme ignores one (`when`), what it `needs`
  // stands in for its control; `hint` says more, on hover.
  const ROWS = [
    {heading: "Layout"},
    {
      label: "Toolbar", kind: "choice", prefs: ["omafire.layout"],
      options: [["top", "Top"], ["sidebar", "Sidebar"], ["line", "One line"]],
      // The sidebar holds vertical tabs, one line horizontal ones (omafire
      // set keeps the pair too; setting both here saves a half-styled frame).
      read: layout, write: v => {
        if (v !== "top") {
          set("sidebar.verticalTabs", v === "sidebar");
        }
        set("omafire.layout", v);
      }, moves: true,
    },
    {
      label: "Tabs", kind: "choice", prefs: ["sidebar.verticalTabs"],
      options: [[true, "Vertical"], [false, "Horizontal"]],
      read: vertical, write: v => {
        if (layout() === (v ? "line" : "sidebar")) {
          set("omafire.layout", "top");
        }
        set("sidebar.verticalTabs", v);
      }, moves: true,
    },
    {
      label: "Side", kind: "choice", prefs: ["sidebar.position_start"],
      options: [[true, "Left"], [false, "Right"]],
      read: () => get("sidebar.position_start", true),
      write: v => set("sidebar.position_start", v), moves: true,
      when: vertical,
      needs: "vertical tabs",
    },
    {
      label: "Launcher", kind: "choice", prefs: ["omafire.launcher"],
      options: [["drop", "Drop"], ["center", "Centred"]],
      read: () => get("omafire.launcher", "drop") === "center" ? "center" : "drop",
      write: v => set("omafire.launcher", v),
      when: () => layout() === "sidebar",
      needs: "the sidebar toolbar",
    },
    {
      label: "Density", kind: "choice", prefs: ["browser.uidensity"],
      options: [[0, "Normal"], [1, "Compact"]],
      read: () => get("browser.uidensity", 0) === 1 ? 1 : 0,
      write: v => set("browser.uidensity", v),
    },
    {heading: "Behaviour"},
    {
      label: "Zen", kind: "toggle", prefs: ["omafire.compact"],
      read: () => get("omafire.compact", false),
      write: v => set("omafire.compact", v),
      when: () => layout() === "sidebar",
      needs: "the sidebar toolbar",
      hint: "The sidebar disappears until you reach for it.",
    },
    {
      label: "Floating page", kind: "toggle", prefs: ["omafire.chrome-gap"],
      read: () => get("omafire.chrome-gap", false),
      write: v => set("omafire.chrome-gap", v),
      when: () => layout() === "top",
      needs: () => layout() === "sidebar" ? "always, in this layout" : "toolbar on top",
    },
    {heading: "Look"},
    {
      label: "Glass", kind: "toggle", prefs: ["omafire.translucency"],
      read: () => get("omafire.translucency", false),
      write: v => set("omafire.translucency", v), moves: true,
    },
    {
      label: "Opacity", kind: "range", prefs: ["omafire.transparency"],
      read: glassAlpha, min: glassFloor,
      write: v => set("omafire.transparency", v.toFixed(2)),
      when: () => get("omafire.translucency", false),
      needs: "glass",
    },
    {
      label: "Glass pages", kind: "toggle", prefs: ["omafire.glass-pages"],
      read: () => get("omafire.glass-pages", false),
      write: v => set("omafire.glass-pages", v),
      when: () => get("omafire.translucency", false),
      needs: "glass",
      hint: "Pages show the desktop behind them. Needs Cinder.",
    },
    {
      label: "Tab numbers", kind: "toggle", prefs: ["omafire.tab-numbers"],
      read: () => get("omafire.tab-numbers", false),
      write: v => set("omafire.tab-numbers", v),
    },
    {
      label: "Numbers on hold", kind: "toggle", prefs: ["omafire.tab-numbers-hold"],
      read: () => get("omafire.tab-numbers-hold", false),
      write: v => set("omafire.tab-numbers-hold", v),
      when: () => get("omafire.tab-numbers", false),
      needs: "tab numbers",
      hint: "Show them only while Alt is held; Alt, then digits, switches on release.",
    },
    {
      label: "New tab page", kind: "toggle", prefs: ["omafire.newtab"],
      read: () => get("omafire.newtab", true),
      write: v => set("omafire.newtab", v),
      hint: "Clock, shortcuts and the Omarchy wallpaper. Press , on it for its options.",
    },
    {
      label: "Site colours", kind: "toggle", prefs: ["omafire.site-colors"],
      read: () => get("omafire.site-colors", false),
      write: v => set("omafire.site-colors", v),
      hint: "The active tab glows in its site's colour.",
    },
    {
      label: "Extension glyphs", kind: "toggle", prefs: ["omafire.extension-glyphs"],
      read: () => get("omafire.extension-glyphs", true),
      write: v => set("omafire.extension-glyphs", v),
    },
  ];

  // ---- the panel ----------------------------------------------------------

  // Drawn here, not with moz-toggle and a stock slider: those stay round.
  // Cinder's panel has the same parts (its popup.css): capital labels on a
  // hairline, choices as words, the switch and its spring.
  const STYLE = `
    #${VIEW_ID} .omafire-body {
      --ink-3: var(--oc-text-dim, color-mix(in srgb, currentColor 62%, transparent));
      --line: var(--oc-line, color-mix(in srgb, currentColor 11%, transparent));
      --line-2: var(--oc-line-strong, color-mix(in srgb, currentColor 22%, transparent));
      --accent: var(--oc-accent-mark, AccentColor);
      --glow: color-mix(in srgb, var(--accent) 16%, transparent);
      /* (on is never dimmer than off, whatever grey the accent is) */
      --lead: color-mix(in srgb, var(--accent), var(--oc-text, currentColor) 45%);
      --fast: var(--oc-fast, 120ms) cubic-bezier(.2, 0, 0, 1);
      --spring: linear(0, .24 9%, .7 20%, 1.06 31%, 1.1 37%, 1.03 49%, .99 61%, 1);
      display: flex;
      flex: 0 1 auto;
      flex-direction: column;
      padding: 0 12px 8px;
    }
    #${VIEW_ID} .omafire-heading {
      margin: 0;
      padding-top: 12px;
      font-size: 11px;
      font-weight: 400;
      line-height: 24px;
      letter-spacing: .08em;
      text-transform: uppercase;
      color: var(--ink-3);
    }
    #${VIEW_ID} .omafire-heading:not(:first-child) {
      margin-top: 8px;
      border-top: 1px solid var(--line);
    }
    /* Every row is one pitch, whatever its control or without one. Where
     * the font leaves a label no room beside its choices, they take a line
     * of their own, still at the end. */
    #${VIEW_ID} .omafire-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: end;
      column-gap: 16px;
      min-height: 28px;
      line-height: 16px;
    }
    #${VIEW_ID} .omafire-row > :first-child { flex: 1 0 auto; }
    #${VIEW_ID} .omafire-row > .omafire-needs {
      color: var(--ink-3);
      font-size: 11px;
    }
    #${VIEW_ID} .omafire-row[disabled] > :first-child { color: var(--ink-3); }
    /* A choice: its words, the one in use at full strength on a line in
     * the accent. */
    #${VIEW_ID} .omafire-seg { display: flex; gap: 16px; }
    #${VIEW_ID} .omafire-seg > button {
      appearance: none;
      position: relative;
      margin: 0;
      border: 0;
      padding: 4px 0;
      background: none;
      color: var(--ink-3);
      font: inherit;
      transition: color var(--fast);
    }
    #${VIEW_ID} .omafire-seg > button::after {
      content: "";
      position: absolute;
      inset: auto 0 2px;
      height: 1px;
      background: var(--accent);
      scale: 0 1;
      transition: scale 220ms cubic-bezier(.2, 0, 0, 1);
    }
    #${VIEW_ID} .omafire-seg > button:is(:hover, [aria-pressed="true"]) { color: inherit; }
    #${VIEW_ID} .omafire-seg > button[aria-pressed="true"]::after { scale: 1; }
    /* The switch: a square thumb 3px clear of its hairline wherever it
     * rests, leaning on hover, stretching on press, home on a spring. */
    #${VIEW_ID} .omafire-switch {
      appearance: none;
      position: relative;
      flex: none;
      box-sizing: border-box;
      width: 28px;
      height: 16px;
      margin: 0;
      border: 1px solid var(--line-2);
      background: linear-gradient(var(--glow), var(--glow)) no-repeat 0 0 / 0 100%;
      transition: border-color var(--fast), background-size 260ms cubic-bezier(.2, 0, 0, 1);
    }
    #${VIEW_ID} .omafire-switch::before {
      content: "";
      position: absolute;
      top: 3px;
      left: 3px;
      width: 8px;
      height: 8px;
      background: var(--ink-3);
      transition: translate 420ms var(--spring), width 140ms cubic-bezier(.2, 0, 0, 1), background-color var(--fast);
    }
    #${VIEW_ID} .omafire-row:hover > .omafire-switch:not(:checked) { border-color: var(--ink-3); }
    #${VIEW_ID} .omafire-row:hover > .omafire-switch::before { translate: 2px; }
    #${VIEW_ID} .omafire-switch:active::before { width: 12px; }
    #${VIEW_ID} .omafire-switch:checked {
      border-color: var(--accent);
      background-size: 100% 100%;
    }
    #${VIEW_ID} .omafire-switch:checked::before { translate: 12px; background: var(--lead); }
    #${VIEW_ID} .omafire-row:hover > .omafire-switch:checked::before { translate: 10px; }
    #${VIEW_ID} .omafire-row:hover > .omafire-switch:checked:active::before { translate: 8px; }
    /* The slider: the switch's thumb on a hairline, lit up to it. */
    #${VIEW_ID} .omafire-range { display: flex; align-items: center; gap: 12px; }
    #${VIEW_ID} .omafire-range > input {
      appearance: none;
      width: 128px;
      height: 16px;
      margin: 0;
      background: none;
    }
    #${VIEW_ID} .omafire-range > input::-moz-range-track { height: 1px; background: var(--line-2); }
    #${VIEW_ID} .omafire-range > input::-moz-range-progress { height: 1px; background: var(--accent); }
    #${VIEW_ID} .omafire-range > input::-moz-range-thumb {
      box-sizing: border-box;
      width: 8px;
      height: 8px;
      border: 0;
      border-radius: 0;
      background: var(--lead);
      transition: scale 220ms var(--spring);
    }
    #${VIEW_ID} .omafire-range > input:hover::-moz-range-thumb { scale: 1.25; }
    #${VIEW_ID} .omafire-range > output { min-width: 4ch; font-variant-numeric: tabular-nums; text-align: end; }
    #${VIEW_ID} .omafire-row :is(button, input):focus-visible {
      outline: 1px solid var(--oc-focus, AccentColor);
      outline-offset: 1px;
    }
    #${VIEW_ID} .omafire-keys > .omafire-row > :last-child { color: var(--ink-3); }
    /* (an author sheet's rows and controls outrank the hidden attribute) */
    #${VIEW_ID} .omafire-body [hidden] { display: none; }
    @media (prefers-reduced-motion: reduce) {
      #${VIEW_ID} .omafire-body, #${VIEW_ID} .omafire-body * { transition-duration: 0s; }
      #${VIEW_ID} .omafire-body ::before, #${VIEW_ID} .omafire-body ::after { transition-duration: 0s; }
    }
  `;

  function h(tag, attrs = {}, ...children) {
    const el = document.createElementNS(HTML, tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) {
        el.setAttribute(k, v);
      }
    }
    el.append(...children);
    return el;
  }

  function loadStyle() {
    const uri = "data:text/css;charset=utf-8," + encodeURIComponent(STYLE);
    try {
      window.windowUtils.loadSheetUsingURIString(uri, window.windowUtils.AUTHOR_SHEET);
    } catch (error) {
      console.error("[omafire:settings] style", error);
    }
  }

  const renderers = [];

  // Some settings move the app menu's button (toolbar, tabs, side) or make
  // the window's surface anew (glass). Firefox cannot keep a panel open
  // through either, so those close the panel first, apply, and reopen it.
  async function apply(row, value) {
    const panel = PanelUI.panel;
    if (!row.moves || panel.state !== "open") {
      row.write(value);
      return;
    }
    const hidden = new Promise(r => panel.addEventListener("popuphidden", r, {once: true}));
    PanelUI.hide();
    await hidden;
    row.write(value);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await open();
  }

  function buildRow(row) {
    if (row.heading) {
      return h("h2", {class: "omafire-heading"}, row.heading);
    }
    const id = `omafire-${row.prefs[0].replace(/\W/g, "-")}`;
    const box = h("div", {class: "omafire-row", title: row.hint});
    const label = h("label", {id: `${id}-label`, for: row.kind === "toggle" ? id : null}, row.label);
    let control, render;

    if (row.kind === "toggle") {
      control = h("input", {type: "checkbox", role: "switch", class: "omafire-switch", id});
      control.addEventListener("change", () => apply(row, control.checked));
      render = () => { control.checked = row.read(); };
    } else if (row.kind === "choice") {
      control = h("div", {class: "omafire-seg", role: "group", "aria-labelledby": `${id}-label`});
      const buttons = row.options.map(([value, text]) => {
        const b = h("button", {type: "button"}, text);
        b.addEventListener("click", () => apply(row, value).catch(e => console.error("[omafire:settings]", e)));
        control.append(b);
        return [value, b];
      });
      render = () => {
        const current = row.read();
        for (const [value, b] of buttons) {
          b.setAttribute("aria-pressed", String(value === current));
        }
      };
    } else {
      const input = h("input", {
        type: "range", min: "0.50", max: "1.00", step: "0.01",
        "aria-labelledby": `${id}-label`,
      });
      const out = h("output");
      input.addEventListener("input", () => {
        out.value = Math.round(Number(input.value) * 100) + "%";
        row.write(Number(input.value));
      });
      control = h("span", {class: "omafire-range"}, input, out);
      render = () => {
        input.min = row.min().toFixed(2);
        const v = row.read();
        input.value = String(v);
        out.value = Math.round(v * 100) + "%";
      };
    }

    const needs = h("span", {class: "omafire-needs"});
    box.append(label, control, needs);
    renderers.push(() => {
      render();
      const enabled = !row.when || row.when();
      box.toggleAttribute("disabled", !enabled);
      control.hidden = !enabled;
      needs.hidden = enabled;
      needs.textContent = enabled ? "" : typeof row.needs === "function" ? row.needs() : `needs ${row.needs}`;
    });
    return box;
  }

  // The chords as they are bound now: what each does, and its keys.
  function renderKeys(box) {
    const keys = window.OmafireKeys?.describe?.() ?? [];
    box.replaceChildren(...keys.map(({chord, label}) =>
      h("div", {class: "omafire-row"}, h("span", {}, label), h("span", {}, chord))));
    box.previousElementSibling.hidden = !keys.length;
  }

  let view = null;
  function buildView() {
    if (view) {
      return view;
    }
    loadStyle();
    view = document.createXULElement("panelview");
    view.id = VIEW_ID;
    view.className = "PanelUI-subView";
    view.setAttribute("title", "Omafire");
    // (a subview scrolls only in its .panel-subview-body)
    const body = h("div", {class: "omafire-body panel-subview-body"});
    for (const row of ROWS) {
      body.append(buildRow(row));
    }
    const keys = h("div", {class: "omafire-keys"});
    body.append(h("h2", {class: "omafire-heading"}, "Shortcuts"), keys);
    renderers.push(() => renderKeys(keys));

    const all = document.createXULElement("toolbarbutton");
    all.className = "subviewbutton";
    all.setAttribute("label", "All Omafire preferences…");
    all.addEventListener("command", () => {
      PanelUI.hide();
      switchToTabHavingURI("about:config?filter=omafire.", true);
    });
    view.append(body, document.createXULElement("toolbarseparator"), all);
    view.addEventListener("ViewShowing", renderAll);
    document.getElementById("appMenu-multiView").append(view);
    return view;
  }

  function renderAll() {
    for (const render of renderers) {
      render();
    }
  }

  // The app menu holds its subviews to its own height; this one is taller,
  // and shows whole (it scrolls only where the screen is shorter).
  function slideIn(anchor) {
    const main = document.getElementById("appMenu-mainView")
      ?? document.querySelector('#appMenu-multiView [lockpanelvertical="true"]');
    main?.removeAttribute("lockpanelvertical");
    view.addEventListener("ViewShown", () => main?.setAttribute("lockpanelvertical", "true"), {once: true});
    PanelUI.showSubView(VIEW_ID, anchor);
  }

  // The app menu's main view is built from a template the first time the
  // menu opens; add the entry then, after Settings.
  function addMenuEntry() {
    if (document.getElementById(BUTTON_ID)) {
      return;
    }
    const settings = document.getElementById("appMenu-settings-button");
    if (!settings) {
      return;
    }
    const button = document.createXULElement("toolbarbutton");
    button.id = BUTTON_ID;
    button.className = "subviewbutton subviewbutton-nav";
    button.setAttribute("label", "Omafire");
    button.setAttribute("closemenu", "none");
    button.addEventListener("command", () => {
      buildView();
      slideIn(button);
    });
    settings.after(button);
  }

  async function open() {
    buildView();
    const panel = PanelUI.panel;
    // A subview can only slide in once the main view has finished showing.
    // (while the window is being laid out anew, a popup can be turned away)
    for (let tries = 0; panel.state !== "open" && tries < 5; tries++) {
      const over = new Promise(r => {
        for (const type of ["ViewShown", "popuphidden"]) {
          panel.addEventListener(type, r, {once: true});
        }
      });
      PanelUI.show();
      await over;
      if (panel.state !== "open") {
        await new Promise(r => setTimeout(r, 120));
      }
    }
    if (panel.state !== "open") {
      return;
    }
    addMenuEntry();
    slideIn(document.getElementById(BUTTON_ID));
  }

  // Live: a keybinding, about:config or another window changes a pref
  // while the panel is open.
  const observer = {
    observe() {
      if (view) {
        renderAll();
      }
    },
  };
  const watched = new Set(ROWS.flatMap(r => r.prefs ?? []));
  for (const name of watched) {
    prefs.addObserver(name, observer);
  }

  const popup = document.getElementById("appMenu-popup");
  popup?.addEventListener("popupshowing", addMenuEntry);
  addMenuEntry();

  window.addEventListener("unload", () => {
    for (const name of watched) {
      prefs.removeObserver(name, observer);
    }
  }, {once: true});

  window.OmafireSettings = {open, ROWS};
})();
