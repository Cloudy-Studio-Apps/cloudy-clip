# fonts

The font families text can use and the loading of their faces: the two bundled families, the fonts
installed on the computer, and Google Fonts (downloaded once and cached).

- **Tier:** core
- **Requires:** `element` (the `font` prop type)
- **Contributes:** prop type `font` (`propTypes`)
- **Points it owns:** —
- **API** (`useModule(fontsRef)` / `ctx.require(fontsRef)`): `families()` (bundled, installed, Google,
  read once per kernel; offline still resolves), `knownFamilies()` (the same list, synchronously;
  `undefined` until it resolved; `setup` starts loading it in the background, commands check against it
  and never wait), `load(request)` (once per face, never rejects; a failed face is retried by the next
  `load`, `ensure` does not retry; failures are logged with `log.warn`, no toast),
  `status(request)` (`loaded` / `loading` / `missing`, `undefined` if never requested),
  `ensure(request)` (true when loaded, else starts loading), `onLoaded(listener)` (also fires on
  `missing`). `createFakeFontsModule({ families?, fail? })` (`fonts.testing.ts`) stands in for it in tests and has
  `knownFamilies()` resolved after setup.
- **Files:**
  - `fonts.library.ts`: the logic over a `FontService`. Bundled faces load by
    their Fontsource name (`Inter Variable`); installed ones by name; Google ones through
    `loadGoogleFace`.
  - `fonts.service.ts`: the native and network side. `fonts_system_list` (Rust, `src-tauri/src/fonts`,
    fontdb) lists installed faces. The Google catalog is cached 7 days in `<appData>/fonts/google/catalog.json`
    (stale cache, then a short fallback list, when offline). Faces are cached under
    `<appData>/fonts/google/<slug>/<weight>[i]/` and registered with `FontFace`.
    HTTP is scoped to `fonts.google.com`, `fonts.googleapis.com`, `fonts.gstatic.com`, files to `$APPDATA/fonts/**`
    (`capabilities/default.json`).
  - `fonts.store.ts`: per-kernel face statuses (ephemeral; type in `fonts.types.ts`).
  - `logic/`: catalog parsing, variants, merging, search; `css.ts`: `bundledCssFamily` (`"Inter"`
    is `"Inter Variable"`) and `cssFontFamily` (quoted, escaped `font-family` list with Inter and
    sans-serif fallbacks).
  - `fonts.proptype.ts`: the `font` prop type (`prop.custom("font", { sources })`, value
    `{ family, source }`, control `font-picker`); `fonts.types.ts` adds it to `CustomProps` /
    `CustomValues`. Also owns `FontWeight`, `FontSource`, `FontRef`.
- **Not yet:** font data for export (the picker lives in `text`).

| Command | MCP tool     | Notes                                               |
| ------- | ------------ | --------------------------------------------------- |
| —       | `fonts_list` | `query`, `source`, `limit` (50, max 200); read-only |

## File tree

<!-- file-tree:start (pnpm docs:tree) -->

```text
fonts.library.ts  # The fonts API over a service: merged family list and once-per-face loading with statuses.
fonts.mcp.ts  # The MCP tools of the fonts module: `fonts_list`.
fonts.module.ts  # Font families (bundled, installed, Google) and loading their faces for drawing.
fonts.proptype.ts  # The `font` prop type: `{ family, source }` with a source from the property's `sources`.
fonts.ref.ts  # Handle of the fonts module: pass it to `require` / `useModule`.
fonts.service.ts  # Creates the native and network side of fonts: installed list, Google cache, face loading.
fonts.store.ts  # Creates the font load statuses of one kernel.
fonts.testing.ts  # For tests: a fonts module with no native calls or network.
fonts.types.ts  # Types: FontWeight, FontSource, FontRef, FontVariant, FontRequest, FontFamily, FontFaceSource, FontStatus, +4.
index.ts  # What this folder exports.
logic/
  catalog.ts  # GOOGLE_CATALOG_URL: Google's list of every family (unofficial, used by fonts.google.com; no API key). Also parseGoogleCatalog, googleFontCssUrl, parseFontFaceCss, GOOGLE_FALLBACK_FAMILIES, BUNDLED_FAMILIES.
  css.ts  # bundledCssFamily: The CSS family name a font is registered under ("Inter" is "Inter Variable"; other sources keep their name). Also cssFontFamily.
  variants.ts  # sortVariants: Faces sorted by style (upright first), then weight; duplicates dropped. Also nearestWeight, closestVariant, fontKey, mergeFamilies, searchFamilies.
```

<!-- file-tree:end -->
