# theme

The look of the interface: colors, fonts and corners. A theme is plain data that lists only what it changes, in the same format as Cloudy Canvas. The user picks one in Settings › Appearance; it applies at once and survives restarts. It belongs to the user and the machine, so it is not in the project, not in history, and agents can't change it. Nothing that reaches the video reads a theme: preview, capture and export stay the same in every theme.

- **Tier:** feature
- **Requires:** `settings`
- **Contributes:** section `theme.appearance` (`settingsSections`), the built-in themes (`themes`)
- **API:** `store` (the `ThemeChoice`), `list()`, `active()`, `onChange(listener)`
- **Points it reads:** `themes`
- **Commands:** `theme.set`, not undoable: any of `mode`, `themeId`, `lightThemeId`, `darkThemeId`, `density`. Fails with `theme.unknown`. It has no MCP tool on purpose.
- **Exports:** `defineTheme`, `themes`, `setTheme`, `THEME_TOKEN_NAMES`, `themeRef`, the types.

## Adding a theme

A module or a plugin contributes to `themes`. A plugin theme has the same powers as a built-in one.

```ts
contribute(
  themes,
  defineTheme({
    id: "plugin-nord-dark", // unique among all themes
    label: "Nord Dark",
    description: "Cool arctic blues.",
    family: "Nord", // a light and a dark theme with one family share a card
    appearance: "dark",
    extends: "cloudy-dark", // Cloudy Dark when unset. A light theme extends cloudy-light
    tokens: { background: "#2e3440", foreground: "#eceff4" },
    fonts: { sans: '"Inter Variable", sans-serif' }, // sans, mono, hand
    corners: { control: 4, card: 6, max: 8 }, // px, clamped to 8
    density: "default",
    preview: {
      background: "#2e3440",
      surface: "#3b4252",
      primary: "#88c0d0",
      foreground: "#eceff4",
    },
    owner: "Nord theme", // its heading in Settings. The app's themes leave it out
  }),
);
```

- `THEME_TOKEN_NAMES` lists every token. Palette scales aren't tokens, but values may use them (`var(--seal-900)`).
- Unknown tokens are left out with a warning, so a Canvas theme can be brought over and only needs Clip's own tokens added: `mark`, `on`, `stage`, `lane`, `dim`, `ink-hover` and the `clip-*` fills.
- A font must already be there, bundled or installed. Themes can't ship font files yet.
- Values are written into a style sheet, so `readTheme` refuses anything that could end a declaration or load something (`; { } < > \`, `url(`, `@import`). A broken theme is left out and reported; the rest still load.

## How it works

- **The default.** `src/ui/styles/tokens.css` is Cloudy Dark, so the app paints correctly even without this module. The `cloudy-dark` preset lists no tokens. Cloudy Light sets every color, because what's under it is dark. Studio (neutral grays, from the Tint page's Studio prototype) lists only its grays over Cloudy Dark. Ember (near-black, orange and blue) is in the style of the doran'vs VS Code theme. The other 19 come from Cloudy Canvas (Sand, Lilac, Orange, Black, High Contrast, Paper, Solarized, Catppuccin, Rosé Pine, JetBrains, Nord, Dracula, Gruvbox Dark, Terminal), each with every token set (`warning` is an amber chosen per theme: lighter on dark ones, darker on light ones). Canvas has no tokens for Clip's own roles, so these came from its colors: `mark` is its `destructive`, `stage` its `surface-sunken`, `lane` its `background`, and the clip fills are its `primary`, `success`, `warning` and `design` mixed into `surface`. A theme's suggested density is kept for when density is built.
- **Resolving.** `resolveTheme` merges the `extends` chain. A chain that loops or names a missing theme stops where it breaks. `themeCss` writes it as `html:root`, which beats `tokens.css`. Corners map to the `--radius-*` scale: `control / 2`, `control`, `card`, `max`.
- **Applying.** `theme.service.ts` re-applies when the choice, the OS appearance or the `themes` point changes. `theme.apply.ts` writes `<style id="cloudy-theme">`, sets `data-theme` and `data-appearance` on `<html>` and caches the CSS.
- **Before first paint.** A script in `index.html` injects that cache, so the right theme shows from the first frame. The first run paints Cloudy Dark.
- **A theme that isn't there.** It falls back to the built-in of its appearance. The saved id stays, so it returns with its plugin, and Settings says so.
- **Drawing that reads tokens.** A canvas that reads colors when it draws redraws when `data-theme` on `<html>` changes (the keyframe curves do, with a `MutationObserver`), so it needs no dependency on this module. `onChange` is there for code that already requires it.
- **The title bar.** `theme.window.ts` sets the OS title bar with the theme's appearance. In `system` mode it hands it back to the OS, because a set theme also changes what `prefers-color-scheme` reports and would hide the OS's changes.

## Files

`logic/` holds the pure parts (`read.ts`, `resolve.ts`, `css.ts`, `active.ts`, `families.ts`, `density.ts`, `tokens.ts`), `presets/` the built-in themes, `ui/` the Appearance section.

**Not yet:** density in the interface. The values and the choice exist, but controls still use fixed sizes, and there is no Density setting. Then: UI scale, more built-in themes, font files from plugins.

**Left out on purpose:** making themes inside the app, a theme per project, themes that change the video (preview, capture and export never depend on one), tools for agents (it is the user's own screen).

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
index.ts  # What this folder exports.
theme.apply.ts  # shownAppearance: The appearance last shown, as the script in `index.html` left it. Also applyTheme.
theme.commands.ts  # themeCommands: The commands of the theme module. Also setTheme.
theme.module.ts  # Themes: the `themes` point, the user's choice, and keeping the page in that theme.
theme.points.ts  # themes: Every theme (built-in and a plugin's). Also defineTheme.
theme.ref.ts  # Handle of the theme module: pass it to `require` / `useModule`.
theme.service.ts  # Keeps the page in the theme the choice asks for, as the user, the OS and the `themes` point change it.
theme.store.ts  # Creates the theme choice of one kernel, read from `localStorage` and saved on each change.
theme.types.ts  # Types: ThemeTokenName, ThemeTokens, ThemeAppearance, ThemeDensity, ThemeFonts, ThemeCorners, ThemePreview, ThemeDefinition, +8.
theme.window.ts  # Sets the appearance of the OS title bar.
logic/
  active.ts  # The theme `choice` shows.
  css.ts  # The CSS that applies `theme`, written as `html:root` so it wins over `tokens.css` whatever order the sheets load in.
  density.ts  # Sizes per density, in px.
  families.ts  # The themes as families, in order: a light and a dark theme with the same owner and `family` share one.
  read.ts  # A theme from a module or a plugin, checked field by field, because its values are written into a style sheet.
  resolve.ts  # resolveTheme: `theme` with its `extends` chain merged. Also BASE_THEME_ID.
  tokens.ts  # THEME_TOKEN_NAMES: Every semantic token a theme can set: the CSS custom properties without `--`. Also isThemeToken.
presets/
  black.theme.ts  # True black for OLED screens: neutral grays, white buttons, a blue selection.
  catppuccin-latte.theme.ts  # Catppuccin's light flavor: soft pastel grays with mauve and peach.
  catppuccin-mocha.theme.ts  # Catppuccin's darkest flavor: deep blue-grays with mauve and peach pastels.
  cloudy-dark.theme.ts  # Mesa de noche, the app's own look.
  cloudy-light.theme.ts  # Daylight on white paper.
  dracula.theme.ts  # Dracula: charcoal violet with its purple, pink and neon accents.
  ember.theme.ts  # Near-black with orange embers and blue sparks.
  gruvbox-dark.theme.ts  # Gruvbox, dark: warm retro browns with its orange, yellow and earthy accents.
  high-contrast-dark.theme.ts  # White on black with bright borders and a yellow focus ring, for low vision and dim rooms.
  high-contrast-light.theme.ts  # Black on white with full-strength borders and a strong focus ring, for low vision and bright rooms.
  index.ts  # The themes the app comes with, in the chooser's order: Cloudy's own first, then the ones from Cloudy Canvas, pairs by family.
  jetbrains-dark.theme.ts  # After JetBrains' New UI dark theme: neutral gray surfaces, its blue, Darcula-like code colors, JetBrains Mono and compact controls.
  jetbrains-light.theme.ts  # After JetBrains' New UI light theme: cool grays, its blue, IntelliJ Light code colors, JetBrains Mono and compact controls.
  lilac.theme.ts  # Cloudy Light tinted with the design's lilac: lilac surfaces and a lilac primary.
  nord.theme.ts  # Arctic Ice Studio's Nord: polar-night grays with frost blues and aurora accents.
  orange-light.theme.ts  # Warm cream surfaces with a tangerine primary and a teal accent.
  paper.theme.ts  # Sepia paper and brown ink, easy on the eyes for long sessions and close to print.
  rose-pine-dawn.theme.ts  # Rosé Pine's light variant: warm parchment with iris, rose and pine.
  rose-pine.theme.ts  # Rosé Pine: muted violet night with iris, rose, foam and gold.
  sand.theme.ts  # Cloudy Light warmed with the board's sand: sand-tinted surfaces and a sand primary.
  solarized-dark.theme.ts  # Ethan Schoonover's Solarized, dark: base03 teal-black, its blue and its accents.
  solarized-light.theme.ts  # Ethan Schoonover's Solarized, light: base3 cream, its blue and its accents.
  studio.theme.ts  # Neutral grays with Cloudy's blue and red, from the Tint page's Studio prototype (`docs/prototype/designs/tint-d-studio.html`).
  terminal.theme.ts  # A phosphor screen: green on black, amber highlights, monospace everywhere, square corners.
ui/
  AppearanceSection.tsx  # Settings › Appearance.
  ThemeCard.tsx  # One family as a card, with a Light/Dark switch when it has both.
  ThemeGrid.tsx  # The themes as cards: the app's first, then each plugin's under its name.
  ThemePicture.tsx  # A small picture of a theme: a window with a panel, lines of text and a primary button.
  index.ts  # What this folder exports.
```

<!-- file-tree:end -->
