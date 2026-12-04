# Pixel Spell

A focused pixel art editor that runs locally in the browser or as a desktop app. Draw sprites, build layered artwork, and animate frame by frame with a clean, modern interface.

![Pixel Spell screenshot](docs/screenshot.jpg)

## Features

- **Drawing tools** — pencil, spray, eraser, line, curve, shape, paint bucket, gradient, and eyedropper, plus pan and pointer-focused zoom tools. The shape tool draws rectangles, ellipses, stars, or hearts, either as an outline or filled. The gradient tool fills a matching area with a linear or radial primary-to-secondary gradient, using optional Bayer 2×2, 4×4, or 8×8 dithering, fill tolerance, and contiguous-region matching. Zooming with the tool or the scroll wheel moves the view halfway from the current center toward the pointer. The curve tool starts with a dragged base line, then two clicks place its control points. The spray tool scatters random pixels inside a round area at an adjustable pixel rate.
- **Area effects** — the blur and jumble tools soften or scramble pixels inside a round area as you pass over them, with adjustable radius and power.
- **Effects menu** — effects are grouped into **Procedural** (**Outline…**, **Drop shadow…**) and **Color** (**Color replace…**, **Dither…**, **Gradient map…**, **Grayscale…**), with **Custom shader…** at the top level. Every dialog opens a live preview and applies to the active cel or every visible layer in the active frame. Outline grows a border outside the silhouette or recolors its inner edge, with 1–8 px thickness, an outline color, and optional diagonal corners. Drop shadow offsets and spreads a shadow behind the silhouette with its own color and opacity. Color replace swaps one color for another with an exact-or-tolerant RGB match and optional alpha preservation. Dither converts the frame to two colors or the active palette with ordered Bayer or Floyd–Steinberg error diffusion, optional serpentine scanning, and selection-limited writes. Gradient map recolors every opaque pixel from a multi-stop gradient based on its brightness, with an RGB or OKLab blend, luminance or average brightness, optional inversion, hard stops, and preserved alpha. Grayscale converts to a quantized monochrome ramp at 1, 2, 4, or 8 bits using perceptual luminance. **Custom shader** runs your own WebGL 2 / GLSL ES 3.00 fragment shader over the target cels, with a built-in pass-through, posterize, scanline, and vignette preset, a line-numbered compile-error panel, and sandboxed GPU execution. Every effect previews the composited result, respects the current pixel selection, skips hidden and locked layers, and applies as one undoable step. The same seven effects can also be attached non-destructively to layer groups as effect blocks — see the group row below.
- **Custom brushes and dither patterns** — the tool options panel has a thumbnail-first brush picker and a live dither-pattern picker. Built-in brushes include square, circle, diamond, and ring shapes; custom brushes are monochrome masks with their own name, default size, and default opacity. Create one from the current selection, from an imported image, or by painting directly in the mask editor (paint, erase, fill, clear, invert, flip, rotate, and resize). Brushes and patterns open from the same **Brushes & dither patterns** library, which supports search, duplicate, edit, delete, and double-click editing. Dither patterns are tileable 1-bit masks with checker, density, line, diagonal, Bayer, and custom variants. Live **Dither ink** can be enabled per pencil, eraser, or fill, with canvas- or brush-aligned phase and X/Y offsets. A custom brush plus a tiled pattern gives pattern-brush behavior without a separate tool. Brush outlines are previewed on the canvas, and both libraries persist in the browser.
- **Selections** — magic wand (with optional diagonal connections), a shape marquee tool for rectangles, ellipses, stars, and hearts, freehand or polygonal lasso, and select-by-color. Drag inside a selection to move its pixels. The selection box carries transform handles: drag a corner or edge handle to scale (crossing the center flips, `Shift` locks the aspect ratio), the circle above the top edge rotates (`Shift` snaps to 15°), and `Ctrl`/`Cmd`-dragging a corner skews — each gesture is applied on release and is undoable. Hold `Shift` while making another selection to add it to the current one, or `Ctrl`/`Cmd` to subtract from it. Copy and paste selected pixels with `Ctrl+C` and `Ctrl+V` using an in-app clipboard. Pasted pixels stay floating so they can be dragged before being applied on deselect; moving or floating selections are previewed at 50% opacity. Transparent pixels are skipped so they never erase the destination. Edits are clipped to the selected area, and `Delete` clears the selected pixels. Deselect with the panel button, `Esc`, or by clicking the empty canvas stage with a selection tool.
- **Tool options** — brush presets with sizes from 1–64 px, ink opacity, dither ink, filled shapes, fill tolerance and contiguous fill, layer-aware color sampling, and selection options. The top bar's alpha-lock toggle prevents painting over fully transparent pixels.
- **Double tool mode** — an optional, disabled-by-default **View → Double tool mode** that maps a different tool to each mouse button. Left-click a tool button to assign the blue left slot, right-click to assign the orange right slot. The tool options panel follows the last-selected tool, with an arrow button to swap to the other slot; a thin blue/orange strip marks which one is showing. The canvas uses a crosshair with floating tool icons (bottom-left, plus bottom-right in double mode). Zoom gains an in/out direction option, lasso finishes on a double-click from either button, and the eyedropper can target the primary or secondary color.
- **Customizable tool strip** — drag a tool button into the gap above or below another tool to reorder the strip; a primary-colored line shows where it will land. The ellipsis button pinned to the bottom of the strip opens a **Tools** dialog for showing or hiding tools. Every current tool starts visible, the last visible tool cannot be hidden, and the order and visibility are saved in the browser. Hiding a tool only removes its strip button; its keyboard shortcut and command palette entry still select it.
- **Pixel perfect** — optional per-tool corner-pixel removal for pencil, eraser, curve, and shape-outline strokes. The switch lives in the tool options panel and only appears for tools that support it. The line tool does not expose it because Bresenham lines already avoid redundant corner pixels.
- **Mirroring** — X, Y, and two diagonal axis mirrors. X mirrors across the horizontal axis and Y across the vertical axis. Active axes are drawn as dashed blue lines across the whole canvas stage and can be dragged from anywhere on the stage; drag a line in half-pixel steps to move its mirror axis. Turning a mirror off resets its guide to the center. The toggles live in the top bar next to the theme switch.
- **Radial symmetry** — an asterisk button duplicates every stroke around a center point for mandalas, wheels, and ornaments. Choose 2–16 rotational copies from the adjacent chevron menu, and drag the center handle on the canvas to move the rotation origin. Radial symmetry can be combined with the axis mirrors; mirror axes stay blue while radial spokes and the center handle are red. Turning radial symmetry off resets its center to the canvas center.
- **Rulers and ruler guides** — enable **View → Show rulers** to show a measurement ruler along the top and left of the canvas stage. Drag from either ruler to create a purple dashed ruler guide, drag an existing guide to reposition it in half-pixel steps, or drag it outside the canvas to remove it. The guides are stored with the project, rotate with the canvas, and a small readout shows the current ruler coordinate while you hover or drag. Rulers and guides are hidden and inactive together until the view option is enabled; the setting is remembered in the browser.
- **Mouse guides** — enable **View → Show mouse guides** for green dashed vertical and horizontal lines that follow the pointer across the canvas stage. The crosshair snaps to half canvas pixels, matches the mirror and ruler guide styling, and hides as soon as the pointer leaves the stage. The option is off by default, independent of rulers, and remembered in the browser.
- **Tilemaps and tilesets** — create a **Tilemap** layer from the timeline's layout-grid button. Tilemap layers store one tile index per grid cell, are continuous by default, and render through the normal layer composite and export paths. The **Tileset** panel (off by default; enable it in **View → Panels → Show Tileset**) sits to the right of the canvas and timeline, can be resized from its left border, and offers tile-pencil, tile-eraser, tile-bucket, tile-picker, tile-line, tile-rectangle, and tile-select tools. Each tool can be assigned to the blue left or orange right mouse slot in double tool mode, and the floating canvas cursor shows its icon. Select one or more tiles to place; multiple tiles are picked by their per-tile placement weight. Tiles can be rotated or flipped before placing. A right-click a tile or use the panel gear to edit its peering bits and probability, or double-click it to paint its pixels. **Autotiling** resolves the placed tile from the peering bits of its neighbors, and an erase reflows the surrounding borders. Tilesets support square, isometric, and pointy- or flat-top hexagonal cells, multiple tilesets per project, and a per-layer **place-only** mode with its own grid size and shape. **Project → Project properties…** manages project size, FPS, color mode, and tilesets; it can duplicate or delete tilesets and import an image sliced into tiles. Tilesets export as a PNG atlas, a Godot 4 `.tres` TileSet resource, or a JSON tilemap snapshot with every frame grid, transform, probability, and peering value.
- **Aseprite-style timeline** — layers are rows and frames are columns. Click any cel to select its layer and frame; drag across cels to select a block of layers and frames, and the last cel you touch becomes the active cel shown on the canvas. Shift-click cels to extend both the layer and frame range, or click and Shift-click layer headers to select layers on their own. The active cel has a thick blue border, and every cel in a selected row or column uses a translucent primary-blue background. Sticky headers keep both axes visible while scrolling. The eye, lock, and link buttons in the layer column header hide/show, lock/unlock, or link/unlink new cels on every layer at once. Add, duplicate, reorder (drag frame headers), rename, hide, lock, delete, and adjust layer opacity in **Layer properties**; add frames at the end of the timeline, duplicate, and delete them; play the animation at 1–60 fps. The plus and folder-plus buttons below the last layer header add a layer or group at the bottom of the stack. Drag a layer by its header to reorder it; drop it onto a group to move it inside, or onto the top/bottom edge of a row to place it above or below at the same nesting level. Drag a selected frame header to move the whole range. A single selected frame animates the whole timeline; two or more selected frames become the animation range. The toolbar's animation-mode menu switches between forward, backward, and ping-pong playback, and the adjacent loop toggle repeats or stops after one pass. Double-click a layer header to open **Layer properties** for that layer, or double-click a frame header to open its duration/tag settings. Right-click a layer header or frame header for a matching action menu. **Layer properties** also sets the layer's opacity and identity color, which shades its header and entire frame track so long layer stacks are easier to scan. A link button next to each layer's lock toggles **continuous** mode, which links every newly added cel to the active frame so repeated content stays in sync.
- **Layer groups, blend modes, and clipping masks** — organize the stack into collapsible groups with their own opacity and blend mode. Create an empty group with the folder button or wrap every selected layer with **Group selected layers**; **Ungroup selected layers** moves the selected layers out of their groups one level. Deleting a selected group removes the group while keeping its children. Layers inside a group are indented with IDE-style guide lines so the hierarchy stays readable, and the layer column widens as nesting deepens. Group rows have their own visibility and lock buttons next to the collapse chevron; both cascade to every layer and nested group inside the group, so hiding or locking a group also hides or locks its contents. The empty frame area of a group row holds its **effect blocks**: add one with the funnel-plus button, drag blocks to reorder them, click a block to edit it in a live-preview dialog, use its eye to enable or disable it, open its menu to bake or remove it, or delete it outright. The add menu mirrors the Effects menu with **Procedural**, **Color**, and an uncategorized **Custom shader** block. Effects run left-to-right on the group's combined pixels, nested groups run before their ancestors, and nothing is written to cels until a block is baked. Every layer and group can carry a blend mode (normal, multiply, screen, overlay, darken, lighten, color dodge, color burn, hard light, soft light, difference, exclusion, add, or subtract) and a **Clip to below** toggle that masks its pixels to the composited content below. Blend modes, clipping, and group effects are applied on export, so PNG/GIF/sprite-sheet output matches the canvas.
- **Onion skinning** — show previous and/or next frames at low opacity behind the active frame. Choose a 1–3 frame range, 15/30/50% opacity, and a previous/next tint preset. Toggle it with `O`, the ghost button, or its settings menu.
- **Multi-frame editing** — copy, paste, and duplicate selected frame ranges. Duplicate can shift every cel by X/Y offsets. Right-click a frame header for the same actions plus move left/right, frame duration and tag settings, and delete.
- **Linked cels and cel properties** — select a continuous range of cels, right-click it, and choose **Link cels** to share one pixel buffer across every selected frame on each selected layer, so editing any of them writes through to the others. The active cel supplies the pixels. **Unlink cels** gives each linked selected cel its own copy again. Both actions run for every selected layer. **Link cels** is disabled when only one frame is selected; **Unlink cels** also works on a single selected cel. Linked cels are connected by a blue line in the timeline. Double-click a cel (or use its right-click menu) to open **Cel properties**, which sets a per-cel opacity (multiplied with the layer opacity) and a z-index that reorders cels within a frame. Cels with a custom opacity or z-index show a small indicator icon.
- **Frame tags, durations, and animation range** — give frames a tag and a custom duration. Contiguous frames with the same tag appear as color-coded tag ranges above the timeline; click a range to select it. Each frame header shows its duration in milliseconds: a custom duration from frame properties appears in square brackets (`[ 123ms ]`), while a duration inherited from the project FPS stays bare (`123ms`). Playback and animation export use the selected frames when two or more are selected, or the whole timeline otherwise.
- **Canvas size tools** — the Project menu scales, resizes, and crops the canvas. **Scale Canvas** resamples with nearest-neighbor and offers a live preview, aspect lock, and ½×/1×/2×/3× presets. **Resize Canvas** crops or extends around a 3×3 anchor with a live preview. **Crop to Content** trims transparent borders across every layer and frame, and **Crop to Selection** crops to the selection rectangle. Both crop commands disable when they would leave the canvas unchanged; Crop to Content also disables when nothing is painted. All four operations are undoable.
- **Reference board** — a project-level mood board for images that should not live in the layer stack. Board references are independent of frames and layers, can be moved outside the canvas, support visibility, lock, opacity, zoom, and 5°-step rotation controls, and are never exported. Toggle it from **View → Show reference board** or the top-left canvas button.
- **Resizable workspace** — drag the divider above the timeline, or focus it and use `↑` / `↓`, to resize the canvas/timeline split. The height is remembered between visits.
- **Color workflow** — separate primary (left mouse) and secondary (right mouse) colors. Click either color swatch to open the color picker dialog, which combines a saturation/brightness field, hue and alpha sliders, a hex field, RGB/HSV channel sliders with numeric inputs, and one-click palette swatches. The color panel supports multiple palettes: the built-in 32-color palette is read-only, while custom palettes can be created, renamed, deleted, and hold up to 256 colors. The palette header's `+` and `−` buttons add the primary color (repeats are allowed) or remove the last color, and the palette button creates a new palette. Drag a swatch onto the gap between two colors to reorder a custom palette; the manual arrangement becomes the new original order and clears any active sort. When a palette has more colors than fit, the color list scrolls on its own instead of scrolling the whole panel. The palette tools button opens sorting by original add/import order, hue, saturation, or lightness; the original order is preserved and persisted. It also generates color ramps between two colors in RGB, HSV, or OKLab — ramps always append to the active palette, skip duplicates, keep their generated order, and can lock the palette when finished. The same menu opens the Palette Library, a searchable set of built-in palettes that can be added repeatedly as independent editable copies, and **Color cycles…**. Left-click a palette swatch to set the primary color; right-click to set the secondary. The palette tools menu also removes palette colors that no frame or layer uses and opens **Coverage analysis…**, a read-only report of how the active palette is used by the active project: used/unused counts, pixel coverage, per-color usage, hue and brightness coverage, and the most common off-palette colors. The Default palette stays read-only, so pruning requires a custom unlocked palette. The Color Cycles dialog picks a palette range, direction (forward, reverse, or ping-pong), and 50–500 ms step speed, then previews the animated frame and range strip inside the dialog. **Bake phase into this frame** writes one phase into the active frame, while **Generate N frames** inserts one full tagged, timed cycle pass after the active frame so GIF and sprite-sheet export animate it. The padlock beside the palette selector locks it for indexed-style work: picker and eyedropper colors snap to the nearest swatch when released, and palette edits are disabled. A swap button between the two swatches exchanges the primary and secondary colors. Custom palettes, the active palette, and the lock state are persisted in `localStorage`; color cycle settings are workspace-only and are never written to project files.
- **Indexed color mode** — start a project as **Indexed color** in the New project dialog, or switch any open document from **Project → Color mode**. Indexed documents keep every canvas color inside the active palette: paint colors, gradients, filters, imports, pasted pixels, and blur output are snapped to the perceptually nearest palette entry (OKLab distance), while transparency and alpha are preserved. Switching from RGBA to Indexed is undoable and converts every off-palette color in the existing artwork. Removing a palette color that the canvas still uses converts those pixels to the nearest remaining entry, and switching the active palette remaps indexed artwork to the new one. The color picker's **Add to palette** button appends the current color; adding to the read-only Default palette first forks it into an editable copy. The Export dialog can write **Indexed palette** PNG images and sprite sheets (PNG color type 3 with PLTE and tRNS): the image is mapped onto the active palette, semi-transparent pixels below 50% become transparent, and the toggle is on by default for indexed projects. Semi-transparent ink blends and live group-effect previews can still show intermediate colors until they are baked.
- **History** — a configurable undo/redo stack per project with named steps. **Edit → History…** (also in the command palette) lists every state from the earliest retained step to the redoable steps, labels each action, and shows the affected layer and frame. A **Saved steps** slider (10–500, workspace-wide, not per project) controls how many steps are retained and shows an estimate of the memory those steps can use. Click any entry to jump straight to that state; making a new edit discards the redoable steps below the current one.
- **Timelapse export** — **File → Export timelapse…** replays the retained history of the active frame as GIF, APNG, animated WebP, or WebM/MP4/MOV/AVI/MKV video, with the same scale, playback-speed, quality, loop, and background options as video export. Each saved history step becomes one frame, so the history setting also controls the timelapse length.
- **Export** — one dialog for image, sprite sheet, video, and icon output. Choose whether **All layers** or **Selected layers** are considered before exporting; selecting a group includes its contents, and groups containing selected layers are kept so their blend modes and effects still apply. Export the current or chosen frame as PNG, WebP, or JPEG; build horizontal, vertical, or grid sprite sheets with configurable spacing; render an animation as GIF, APNG, animated WebP, or a video file (WebM, MP4, MOV, AVI, or MKV); or package a multi-size `.ico` or `.icns` app icon. Every mode supports 1×–10× scaling and background choices, with live previews and size warnings. PNG image and sprite-sheet exports can also be written as true single-channel 8-bit grayscale files or as indexed palette PNGs (color type 3) using the active palette, with a transparent palette slot and a 50% alpha cut-off. Sprite sheets can also download a JSON sidecar in Aseprite, TexturePacker, or Godot format with frame rects, trimmed content bounds, a configurable pivot, per-frame durations, and tag-based animations; indexed sheets report `I8` as their color format.
- **Multiple projects** — open several projects in tabs above the canvas. New projects can be named, started with a transparent, white, or black background, and use RGBA or indexed color. The canvas-size preset list covers every power-of-two square from 8 × 8 to 1024 × 1024 plus a deduplicated catalog of retro hardware resolutions. Double-click a tab name to rename it, and drag a tab onto the gaps between tabs, or the space before the first tab, to reorder the strip. Each tab keeps its own document, color mode, history, zoom, pan, rotation, and unsaved state. Closing a dirty project asks for confirmation; closing the last project starts a new untitled one.
- **Autosave and crash recovery** — unsaved projects are snapshotted to IndexedDB shortly after you pause drawing, and every few seconds during longer sessions. If the app is reloaded or crashes, the next launch offers the autosaved tabs with a live preview and **Restore** or **Discard** choices. Autosaves are recovery copies; saved `.pixelspell` files remain the source of truth.
- **Desktop app** — an Electron build wraps the same Svelte UI with native menus, real file paths, **Save**/**Save As** (including saving in place), **Open Recent**, an optional in-place desktop autosave, OS file associations for `.pixelspell`, project drag-and-drop, and remembered window size. Double-click a project file or pass it on the command line to open it. The desktop runtime pins Chromium, so canvas and future WebGL behavior stay consistent across machines; the browser build keeps its download-based save flow.
- **File import** — use **File → Import…** or drag and drop a file anywhere to open the import dialog. Common images (PNG, JPEG, GIF, WebP, BMP, AVIF, ICO, SVG) can become a new project, a normal layer, a new frame, or a reference-board image. Project imports larger than 2048 × 2048 are cropped to the top-left corner; board references retain their original full-resolution bytes. PNGs can also contribute a palette built from their unique colors, and JASC `.pal`, GIMP `.gpl`, and `.hex` palettes import directly. Palettes are capped at 256 colors and previewed before import. **File → Import from URL…** loads a direct image link into the same dialog, and pasting an image from the OS clipboard anywhere outside a text field opens the dialog with that image. Image URLs must allow cross-origin (CORS) requests; otherwise the dialog explains the failure and suggests downloading the file.
- **Projects** — save and open portable `.pixelspell` files; opened files get their own tab. Reference-board images are stored inside the project file, so they travel with the artwork.
- **Canvas controls** — fit-to-window or manual zoom, scroll-wheel zoom, middle-mouse panning that always keeps part of the sprite on stage, canvas rotation from −180° to +180° in 15° steps, independent pixel and main grids, and a live cursor preview. The main grid supports square cells with separate width and height, isometric diamonds, and pointy- or flat-top hexagons, each with a configurable offset; the pixel grid can be toggled separately. The grid controls and settings dial live at the bottom left of the canvas, while rotation and zoom controls sit at the bottom right. A compact menu-bar readout shows the canvas size, last cursor coordinate, current frame, and active layer.
- **Preview window** — a copy of the active frame floats in the upper-right of the canvas stage, with 1×–8× zoom and an 8-bit grayscale toggle at the bottom. Close it to leave a circular scan-eye button; toggle it from **View → Show preview**. The preview updates while the animation plays.
- **Light and dark themes** with a sky-blue accent, persisted in `localStorage`.

## Tech stack

- [Svelte 5](https://svelte.dev/) with runes
- [Vite](https://vite.dev/) + TypeScript
- [Tailwind CSS 4](https://tailwindcss.com/)
- [shadcn-svelte](https://shadcn-svelte.com/) (Nova preset) and [bits-ui](https://bits-ui.com/)
- [Lucide](https://lucide.dev/) icons
- [Electron](https://www.electronjs.org/) + [electron-builder](https://www.electron.build/) for the optional desktop build

## Getting started

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (usually `http://localhost:5173`).

For the desktop app, Electron is downloaded on demand rather than during every
web-only install:

```bash
npm run desktop:dev      # Vite + Electron with hot reload
npm run desktop:start    # production bundle, no installer
npm run desktop:package  # NSIS installer + portable EXE (or DMG/AppImage)
```

`desktop:package` writes installers to `release/`. The first desktop command
downloads the pinned Electron runtime into `node_modules`; the browser-only
workflow never needs it. Packaging is cross-platform, but build each target on
its own OS for signed/notarized artifacts.

### Scripts

| Command                   | Description                                  |
| ------------------------- | -------------------------------------------- |
| `npm run dev`             | Start the Vite dev server                    |
| `npm run build`           | Build for production                          |
| `npm run preview`         | Preview the production build locally         |
| `npm run check`           | Run `svelte-check` and TypeScript validation |
| `npm run bench`           | Run the deterministic core performance benchmarks |
| `npm run desktop:dev`     | Run the Electron shell against the Vite dev server |
| `npm run desktop:start`   | Build and launch the production desktop app |
| `npm run desktop:package` | Build installers with electron-builder       |
| `npm run desktop:icon`    | Regenerate `build/icon.png`                  |

## Keyboard shortcuts

| Action              | Shortcut                 |
| ------------------- | ------------------------ |
| Pan                 | `H`                      |
| Zoom                | `Z`                      |
| Magic wand          | `W`                      |
| Shape select        | `M`                      |
| Lasso               | `Q`                      |
| Select by color     | `C`                      |
| Pencil              | `B`                      |
| Spray               | `S`                      |
| Eraser              | `E`                      |
| Line                | `L`                      |
| Curve               | `U`                      |
| Shape               | `R`                      |
| Fill                | `G`                      |
| Gradient            | `D`                      |
| Eyedropper          | `I`                      |
| Blur                | `K`                      |
| Jumble              | `J`                      |
| Command palette     | `Ctrl+K`                 |
| Undo / redo         | `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` |
| New project         | `Ctrl+N`                 |
| Open project        | `Ctrl+O`                 |
| Save project        | `Ctrl+S`                 |
| Save project as     | `Ctrl+Shift+S`           |
| New brush from selection | `Ctrl+Shift+B`      |
| Play / pause        | `Space`                  |
| Previous / next frame | `[` / `]` or `,` / `.`  |
| Toggle onion skin   | `O`                      |
| Move selected frames | `Alt+←` / `Alt+→`       |
| Toggle pixel grid   | `Shift+G`                |
| Select all          | `Ctrl+A`                 |
| Copy selection      | `Ctrl+C`                 |
| Paste selection     | `Ctrl+V`                 |
| Delete selection    | `Delete`                 |
| Deselect            | `Esc`                    |
| Resize timeline     | Drag divider, or `↑` / `↓` |

`Ctrl+K` opens a searchable command palette for every action. Every shortcut can be rebound in **Help → Keyboard shortcuts**: click a key chip and press the new combination, use `+` to add an alternate binding, or click the × to remove one. Conflicts are rejected with an inline message, and **Restore defaults** resets the whole set. Bindings are saved in the browser and apply immediately to the menu bar, tooltips, and command palette. Shortcuts are ignored while typing in an input, except `Ctrl+K`. Right-clicking never opens the browser context menu.

## Project structure

```
src/
├── App.svelte                  # App shell, layout, global shortcuts
├── app.css                     # Tailwind, shadcn theme, editor surface styles
└── lib/
    ├── components/
    │   ├── editor/             # Menu bar, tool strip, tool/color panels, canvas, timeline, dialogs
    │   └── ui/                 # shadcn-svelte components
    ├── desktop/
    │   └── desktop.ts          # Renderer bridge to the optional Electron shell
    └── editor/
        ├── editor.svelte.ts    # Reactive editor state (Svelte 5 runes)
        ├── types.ts            # Document, layer, frame, and tool types
        ├── doc.ts              # Document creation, cloning, compositing
        ├── draw.ts             # Brush stamps, line, shape, gradient, and fill algorithms
        ├── mask.ts             # Shared 1-bit brush/pattern masks and transforms
        ├── brush.ts            # Built-in/custom brush masks and selection/image import
        ├── brush-library.svelte.ts # Custom brush library and localStorage persistence
        ├── dither.ts           # Built-in/custom dither patterns, Bayer matrices, sampling
        ├── dither-library.svelte.ts # Custom dither pattern library and persistence
        ├── dither-filter.ts    # Ordered and Floyd–Steinberg dithering filter
        ├── filters.ts          # Outline, drop shadow, and color-replace pixel filters
        ├── shader.ts           # WebGL 2 shader compilation, presets, and pixel readback
        ├── gradient-map.ts     # Multi-stop luminance-to-gradient filter and gradient helpers
        ├── group-effects.ts    # Group effect stacks, defaults, normalization, and application
        ├── render.ts           # Canvas and thumbnail rendering helpers
        ├── color.ts            # Packed RGBA and hex color utilities
        ├── file.ts             # Project serialization and save helpers
        ├── layer-color.ts      # Layer identity tints, presets, and row shading
        ├── autosave.ts         # IndexedDB crash-recovery snapshots
        ├── canvas.ts           # Nearest-neighbor scale, resize, and crop helpers
        ├── grid.ts             # Grid/pixel-grid settings and square/isometric/hex rendering
        ├── rulers.ts           # Ruler visibility, guide normalization, and half-pixel snapping
        ├── tilemap.ts          # Tilesets, tile grids, rasterization, autotiling, Godot/JSON export
        ├── import.ts           # Image/palette import parsing and analysis
        ├── reference.ts        # Reference-board placement and image-cropping helpers
        ├── export.ts           # Image, sprite sheet, GIF, and metadata export
        ├── grayscale.ts        # Perceptual grayscale ramps for effects and preview
        ├── grayscale-png.ts    # 8-bit grayscale PNG encoder
        ├── export-apng.ts     # Animated PNG encoder
        ├── export-webp.ts     # Animated WebP encoder
        ├── export-icon.ts     # ICO and ICNS icon encoders
        ├── export-video.ts    # Video dispatch, AVI/MOV/MKV muxers, MediaRecorder
        ├── palette.ts          # Default palette, nearest-color matching, persistence
        ├── palette-ramp.ts     # RGB, HSV, and OKLab palette ramp generation
        ├── palette-cycle.ts    # Palette cycle ranges, display order, and remapping
        ├── palette-analysis.ts # Palette usage scanning and coverage reports
        ├── indexed.ts          # Indexed-mode palette matching and in-place snapping helpers
        ├── indexed-png.ts      # Indexed palette PNG builder and encoder (color type 3)
        ├── png.ts              # Shared PNG chunks, CRC/zlib, and scanline compression
        ├── commands.ts         # Command catalog for the palette and shortcuts
        ├── keybindings.svelte.ts # Rebinding state, conflict checks, persistence
        └── tools.ts            # Tool metadata and shortcuts
electron/                       # Main process, native menu, preload, packaging helpers
bench/                          # Deterministic core benchmarks (npm run bench)
docs/                           # Screenshot, performance notes, planned features
```

The project tab strip lives in `components/editor/ProjectTabs.svelte`; the editor core keeps one session per project in `editor.svelte.ts`.

## Data model

A document is a `PixelDoc`:

- `width`, `height`, `fps`
- `frames[]` — animation frames, each with an optional custom duration (milliseconds) and tag
- `layers[]` — ordered bottom-to-top; each layer has visibility, opacity, lock state, an optional `continuous` flag, an optional timeline color (`#rrggbb`), and one `Uint32Array` cel per frame. Layers can be grouped into a tree: a group node has `isGroup: true`, no cels, and an optional `parentId`, and every node can carry a `blendMode` and a `clipping` flag. Group nodes also carry an optional `effects[]` stack of outline, drop-shadow, color-replace, dither, gradient-map, grayscale, or custom-shader blocks. Children are stored contiguously after their parent group. Per-cel opacity and z-index live in `celProps`, and linked cels simply share a single `Uint32Array` buffer.
- `tilesets[]` — project-level collections of equally sized tile images. Each tileset stores its tile width/height, `square`, `isometric`, or `hexagonal` shape (plus hex orientation), and tile definitions with pixels, placement probability, and 8-direction autotile peering bits.
- Tilemap layers add `isTilemap: true`, a `tilesetId`, and one `tilemaps[]` grid per frame. A grid stores `cols`, `rows`, an `Int32Array` of tile indices (`-1` is empty), and an optional per-cell dihedral transform. The layer's ordinary raster cels are regenerated from the grid whenever a tile, grid cell, tileset, or canvas size changes, so compositing, thumbnails, effects, and export need no tile-specific path. Place-only layers can override the tileset's grid size and shape, and continuous tilemaps share their grid across linked frames.
- `references[]` — project-level reference-board images with their source bytes, natural dimensions, display bounds, opacity, visibility, and lock state
- `animationMode`, `animationLoop` — playback order (`forward`, `backward`, or `ping-pong`) and whether playback repeats
- `colorMode` — `rgba` (default) or `indexed`; indexed documents enforce the active workspace palette on every pixel-writing path

Pixels are packed little-endian RGBA (`0xAABBGGRR`), which lets cels be written directly into `ImageData` for rendering and PNG export. Transparent pixels are `0`.

Reference-board images are rendered separately on the canvas stage and never enter the cel compositor or any export path. The eyedropper samples the composited artwork, and layer-aware sampling also reads individual layer cels.

Project files use the current `PXSP` container format (version 8). Layer and frame metadata is stored in a UTF-8 metadata block and each cel is stored as raw little-endian RGBA or run-length encoded data, whichever is smaller. The metadata block also records the document's RGBA or indexed color mode, ruler guides, tileset definitions, tile probabilities, and autotile peering bits. Group nodes carry no cels, so only drawable layers contribute to the cel section; their effect stacks are stored in the metadata block. Reference-board images are appended as their original compressed source bytes after the cels, followed by the tile pixel data and every tilemap grid. Projects from earlier unreleased format versions are intentionally not supported.

Undo history stores one previous cel buffer for pixel edits and a full document snapshot only for structural edits (adding, deleting, or reordering layers and frames). Every entry carries a label and optional context (for example “Pencil · Layer 1 · Frame 2”), which the history dialog uses to name steps and to jump between states. The stack is capped at 80 entries and about 128 MB per project.

Each open project is a separate `PixelDoc` session with its own active layer/frame, zoom, pan, rotation, undo history, and dirty state. Tool, tool strip order/visibility, color, palette collection, theme, timeline-height settings, and the saved-history step count are shared across the workspace.

## Notes and limitations

- Open project tabs are kept in memory; reloading the page offers to recover any tabs that had unsaved changes from IndexedDB.
- Each tab shows an unsaved dot when it has unsaved progress. Double-click a tab name to rename it inline; Enter or clicking away commits, Escape cancels, and renaming marks the project dirty. Dragging a tab shows an insertion line between tabs and reorders the strip on drop; tab order is workspace-only, so it never dirties a project or changes saved files. Closing a dirty project asks for confirmation, and the close button is disabled for a single untouched project. Closing a dirty project without saving also deletes its recovery snapshot.
- **File → New project** and **File → Open project** create new tabs; **File → Save project** saves the active project. The **Project** menu contains canvas scaling, resizing, and cropping plus the **Color mode** submenu (RGBA / Indexed). The **Effects** menu groups **Procedural** (outline, drop shadow) and **Color** (color replace, dither, gradient map, grayscale) effects and adds an uncategorized **Custom shader**; the group effect add menu uses the same grouping. **Edit → History…** opens the undo history dialog for the active project.
- **Edit → History…** lists the active project's states from the earliest retained step through the redoable steps. The **Saved steps** slider sets how many steps every project retains; it is a workspace preference stored in `localStorage`, not saved inside project files. Clicking an entry jumps to that state, and the current row is marked with a primary dot. The footer shows the current step, undoable/redoable counts, and the approximate memory held by history. The saved-step estimate covers pixel-only patches up to full structural snapshots, and the retained history as a whole also stops growing at 128 MB. Jumping does not create new entries, but a new edit after jumping discards the redoable steps.
- Effects are destructive pixel filters that run on the active frame only. They skip hidden and locked layers, honour the current pixel selection, preview through the normal layer composite, and record one undo step per apply. Group effect blocks are the non-destructive counterpart: they stay in the layer stack, can be reordered or disabled, and bake into the group's visible paint layers across every frame as one undoable step. The custom shader runs on the GPU through WebGL 2; the bundled CPU filters stay on the CPU for deterministic neighborhood results and cheap small-sprite previews. GIF export falls back to the main thread when a shader group effect is active so the WebGL result is included.
- Canvas transforms apply to every layer and frame. Reference-board images keep their absolute position and size. Crop to Content ignores board images, so mood-board images do not prevent a tight crop.
- Canvas transforms clear the current pixel selection and are undoable. Scale uses nearest-neighbor sampling, not bilinear smoothing.
- **File → Import…** opens a file picker, and dropping a file anywhere in the app opens the same import dialog. Images can become project tabs, layers, frames, or reference-board images; palettes are added to the workspace palette collection.
- **File → Import from URL…** opens the import dialog with a URL field; the downloaded image goes through the same analysis, so it can target any import destination. The host must send CORS headers, since the browser will not expose pixels from a cross-origin response that does not opt in. A failed URL shows a readable error instead of a partial import.
- Pasting an image from the OS clipboard outside a text field opens the import dialog with that image. When the clipboard holds an image, `Ctrl+V` imports it; otherwise `Ctrl+V` still pastes the in-app selection as before.
- **File → Export…** opens the export dialog for images, sprite sheets, animations and videos, and app icons. Outputs are generated locally and downloaded by the browser. **File → Export timelapse…** opens a dedicated video-style dialog that replays the active frame's retained history as one frame per saved step.
- Sprite sheets can include a JSON metadata sidecar in Aseprite, TexturePacker (JSON Hash), or Godot format. It records each frame's sheet rect, untrimmed source size, opaque content bounds, millisecond duration, a normalized pivot you choose in the dialog, and tag ranges as animations. All rectangles use output-sheet pixels, so scale and spacing are already applied; the metadata also stores the sheet scale. Choosing a metadata format downloads two files: the sheet image and the `.json` sidecar.
- Reference-board images are stored inside the project file. A large mood board therefore makes the `.pixelspell` file larger. Board image movement, opacity, zoom, and rotation changes are not part of the undo history; adding and removing a board image is.
- Reference-board images are draggable only while selected in the board panel and unlocked. Lock them when you want to keep drawing over them without moving them.
- Tilemap layers are painted with tiles. Normal pixel tools are intentionally disabled on them so the tile grid and rendered cel cannot drift apart; edit the tile images themselves from the Tileset panel instead. Tile pixel edits are applied in place to the shared tile, so every placed instance updates immediately. The Tileset panel visibility, its width, the timeline visibility, and tile-tool transform/autotile preferences are workspace settings stored in `localStorage`, while tilesets, tile pixels, grid cells, and tile properties are saved in the project file and undo history.
- **Edit → Copy selection**, **Paste selection**, and **Delete selection** also work on a rectangular canvas tile-cell selection: the tile-select tool creates the selection, `Ctrl+C`/`Ctrl+V` copy and paste the tile indices and transforms, and `Delete` clears the selected cells. The tilemap JSON export is a local interchange format for engine scripts, not a Tiled map file.
- **View → Panels** toggles the Timeline and Tileset panels. Both panels are resizable by dragging their divider; focus the divider and use the arrow keys for precise resizing.
- The timeline is an Aseprite-style grid: layer rows and frame columns, with sticky headers and cel thumbnails. Its height is remembered in `localStorage`. Frame tags appear as ranges above the frame numbers, and selected frames are highlighted. Dragging across cels selects a rectangular block of layers and frames rather than individual cels; the last cel becomes the active cel, the active cel has a thick primary border, and selected rows/columns are tinted with translucent primary blue. Layer headers support click/Shift selection, double-click for Layer properties, and a right-click action menu; frame headers keep their click/Shift selection plus double-click properties and a right-click menu.
- Onion skins are a viewport aid only; they are never included in thumbnails, previews, or exports. They are hidden during playback.
- Per-frame durations, tag ranges, animation mode, and the loop toggle are stored in `.pixelspell` files. Frames without a custom duration follow the project FPS.
- Playback and animation/video export use per-frame durations and the current frame selection as the animation range. GIF, APNG, and animated WebP honor an in-file loop flag; video containers (WebM, MP4, MOV, AVI, MKV) play once and flatten transparency because they carry no alpha channel. The fallback frame rate applies to GIF and AVI, which use a fixed or fallback rate rather than per-frame timestamps. WebM and MP4 are recorded with `MediaRecorder` in real time.
- Custom color palettes, the active palette, and the palette lock are saved in `localStorage`; the built-in palette is recreated on load. Adding a color to the built-in palette creates an editable copy instead of modifying it. Color cycle range, speed, and direction are workspace preferences only: they are never written to project files, and generated frames are ordinary frames. The document's RGBA or indexed color mode is saved in the project file, not in the workspace. Tool strip order and visibility, the saved-history step count, and all other workspace preferences are also saved in `localStorage` and never affect project files, history, or the dirty flag.
- Indexed mode enforces the *active workspace* palette, so switching palettes remaps the artwork. Palette edits themselves are workspace-level and not undoable; only the color-mode switch records a history step. An empty indexed palette cannot snap anything, so colors are left alone until the palette gains entries.
- **Indexed palette** export writes PNG color type 3 with the active palette in PLTE order, so engine palette swapping can rely on stable indices. Because one palette entry has one alpha value, anything below 50% alpha becomes the transparent index and everything else is opaque; a solid export background is mapped to the nearest palette color. A 256-color palette that is fully used plus transparent pixels cannot fit in one palette PNG, so that rare export falls back to a normal RGBA PNG.
- Layer visibility and layer opacity are document-wide rather than per-frame. Per-cel opacity (and z-index) are the exception, set through **Cel properties**.
- Layer colors are timeline identity tints only: they shade the timeline row and frame track, are saved in project files and carried through undo snapshots, but never affect pixels, exports, or composite order. Changing a layer color is not undoable.
- **Brushes and dither patterns are workspace preferences**, like palettes and keybindings. They are stored in `localStorage`, never written to `.pixelspell` files, and never mark a project dirty. Built-ins are recreated on load; only custom masks are saved. The active brush supplies its saved default size and opacity when selected.
- Custom brushes are monochrome, so the current primary/secondary color is applied when stamping. Brush strokes and fills respect symmetry, selections, alpha lock, and ink opacity. The eraser uses the same mask and opacity, reducing destination alpha instead of always clearing.
- Selection transforms scale, flip, and skew with nearest-neighbor sampling, and rotate with the RotSprite algorithm (Scale2x upscaling plus nearest-neighbor rotation), so transformed pixel art keeps hard edges and never introduces new colors.
- In the desktop app, a tab remembers the `.pixelspell` file it came from, so `Ctrl+S` writes in place and **Save As** writes a new file and renames the tab to the chosen filename. **Autosave to project file** is opt-in and writes through the same path after an edit pause; IndexedDB recovery snapshots still run and now remember the desktop path, so restored tabs keep saving to their original file. Without a path, Save opens the native dialog exactly like Save As.
- The desktop app is a thin Electron shell around the same renderer. It never enables Node integration in the page, exposes only a narrow preload API, and blocks page navigation to remote origins. Native menu items dispatch the same command catalog as the in-app menu, so rebinding a shortcut still controls the app. Exports still use the browser download path and show the native save dialog. On Windows and Linux the native menu bar is hidden by default so it does not duplicate the app's own menu bar; press `Alt` to reach native actions such as Open Recent and Exit. macOS uses its system menu bar.
- Projects are limited to 1024 layers and 1000 frames.
- The editor autosaves dirty tabs to IndexedDB for crash recovery. Autosaves are offered on the next launch and do not replace **File → Save project**, which is still required to keep a `.pixelspell` file. Saving or discarding a dirty project clears its recovery snapshot.
- The default canvas is 32 × 32; new projects can be 1–2048 px in each dimension.
