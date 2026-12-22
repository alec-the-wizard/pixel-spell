# Feature roadmap

This document tracks completed work and the prioritized backlog for Pixel Spell. Ratings are deliberately simple:

- **Appeal (1–10)** — how much a typical pixel artist or game artist would want the feature. 10 means “I would switch editors for this”; 5 means “nice to have”; 1 means niche.
- **Difficulty (1–10)** — design + implementation + testing + file-format/performance risk. 1 is a small UI change; 10 is a multi-week architectural change.
- **Score = Appeal / Difficulty** — a rough cost-benefit ratio. Higher is better. Ties are ordered by appeal, then by how directly the feature strengthens the core editor.

“Strategic” marks features that could become unique selling points rather than catch-up features.

Features that are deliberately **not planned** (contradicting the client-only, local-first architecture or carrying outsized operational cost) live in their own table at the bottom, without appeal/difficulty scores.

> **Maintenance note:** this document is meant to be updated at **every feature
> completion**. When a feature ships, move its row from **Planned features** into
> **Completed features** (both tables are unnumbered, so append the row instead of
> renumbering), and mark the matching **Recommended roadmap** entry with “— done”.

## Completed features

| Feature | Appeal | Difficulty | Score | Strategic | Why / implementation notes |
| --- | ---: | ---: | ---: | :---: | --- |
| Reference image / tracing layer | 9 | 2 | 4.50 | | Implemented as **Reference Board**: project-level images independent of layers/frames, movable outside the canvas, non-exported, and stored inside the project file. The import dialog also supports Layer and Frames destinations. |
| Radial / N-fold symmetry | 7 | 2 | 3.50 | | Implemented: rotational copies around a draggable center with a 2–16 symmetry count. Axis mirrors can be combined with radial symmetry; the red spoke guides and draggable center handle share the mirror overlay. Disabling radial symmetry resets its center. |
| Pixel-perfect line/shape/curve modes | 7 | 2 | 3.50 | | Implemented as a per-tool option for pencil, eraser, curve, and shape outlines. Freehand and curve paths reuse the existing pixel-perfect filter; outlines use a set-based corner filter that preserves solid blocks and leaves rectangles untouched. The Line tool hides the switch because Bresenham lines already avoid redundant corner pixels. The switch lives in the tool options panel. |
| Autosave and crash recovery | 9 | 3 | 3.00 | | Implemented: dirty project tabs are serialized with the normal project encoder into IndexedDB after drawing pauses and on a fixed interval. The next launch previews recovered tabs on a checkerboard stage and offers **Restore** or **Discard**. Saving or closing a dirty tab removes its snapshot, and restored tabs reopen as unsaved projects. |
| Onion skinning | 9 | 3 | 3.00 | | Implemented: previous/next frames render behind the active frame on a dedicated canvas with a 1–3 frame range, 15/30/50% opacity, previous/next visibility, and tint presets. Toggle with the ghost button or `O`; onion skins are hidden during playback and never exported. |
| Project templates / presets | 6 | 2 | 3.00 | | Implemented as the New Project canvas-size preset list: every power-of-two square from 8×8 to 1024×1024 plus a deduplicated catalog of retro hardware resolutions. Each row shows the size on the left and the hardware name on the right. The canvas limit is now 2048×2048; larger-than-preset sizes are entered manually. Advanced template features were intentionally descoped. |
| Command palette + shortcut editor | 6 | 2 | 3.00 | | Implemented: `Ctrl+K` opens a searchable, grouped action list for every command, including menu actions and tools. **Help → Keyboard shortcuts** edits the same catalog with click-to-capture rebinding, alternate bindings, inline conflict detection, and **Restore defaults**. Bindings persist in `localStorage` and immediately update the menu bar, tool tooltips, and palette. |
| Palette tools: sort, dedupe, palette library | 8 | 3 | 2.67 | | Implemented: a palette tools menu with sorting by original add/import order, hue, saturation, or lightness (the original order is preserved and persisted), duplicate removal, and a searchable Palette Library dialog. Library entries show a name, color preview, and optional author/legal notes; each Add creates an independent editable copy in the active document's palette collection. |
| Frame reordering drag-and-drop | 8 | 3 | 2.67 | | Implemented: drag frame headers to reorder a single frame or a multi-frame range. The frame order and every layer's cels are permuted together. Right-click move-left/right and `Alt+←`/`Alt+→` provide non-drag alternatives. |
| Frame tags, per-frame durations, animation range | 9 | 4 | 2.25 | | Implemented: first-class `AnimationTag` entries on `PixelDoc` carry name, inclusive frame range, color, optional direction (forward/reverse/ping-pong/ping-pong reverse), repeat count, and user data. Tags may overlap and render in stacked lanes above the timeline; double-clicking or using the Tags dialog edits them, and clicking a tag selects its range and makes it the playback/export range. Playback honors tag direction and repeat counts; sheet metadata exports tag ranges and animations. `Frame` carries optional duration and user data; custom durations override the project FPS and per-frame timers drive playback. Frame copy/paste/duplicate/delete/reorder keep tag ranges aligned. |
| Canvas resize, crop, and nearest-neighbor scale | 9 | 4 | 2.25 | | Implemented as a Project menu: **Scale Canvas** resamples every cel with nearest-neighbor and offers a preview, aspect lock, and ½×/1×/2×/3× presets; **Resize Canvas** crops or extends around a 3×3 anchor with transparent new pixels and a preview; **Crop to Content** trims transparent borders across all layers and frames; **Crop to Selection** uses the selection bounds. Crop to Content and Crop to Selection are disabled when they would not change the canvas; Crop to Content is also disabled when no pixels are painted. All operations are undoable and clear the selection. |
| Multi-frame selection, copy/paste, and duplicate | 8 | 4 | 2.00 | | Implemented: shift-click selects a contiguous range; Ctrl/Cmd-click does not toggle frames, so the animation range stays continuous. Copy/paste moves whole frames across layers, duplicate inserts copies with optional X/Y cel offsets, and the right-click menu exposes the same actions. |
| Palette ramps, lock, and color cycling | 8 | 3 | 2.67 | | Implemented: palette collections, the active palette, and the palette lock are saved per document in `PXSP`; palette edits are undoable document changes. Ramps interpolate between two colors in RGB, HSV, or OKLab and append to the active palette, with step count, live preview, duplicate skipping, and an optional post-generation lock. Locking snaps the picker and eyedropper to the nearest palette entry when the picker is released and disables palette edits. The Color Cycles dialog owns range selection, forward/reverse/ping-pong direction, 50–500 ms speed, and an in-dialog composited preview; swatch clicks no longer select a range. |
| Sprite sheet metadata export | 8 | 3 | 2.67 | | Implemented: the Spritesheet tab can download a JSON sidecar in Aseprite, TexturePacker (JSON Hash), or Godot format. It stores each frame's output-pixel rect, untrimmed source size, opaque trim bounds, duration, tag ranges as animations, and a configurable normalized pivot. Trim is computed per composited frame from visible layers. All rectangles use the export scale and spacing. |
| Advanced color cycling (bake cycles, animation export) | 7 | 4 | 1.75 | | Implemented: the Color Cycles dialog (palette tools menu or command) previews a range inside the dialog, bakes the current phase into the active frame's visible layers, or generates one full cycle pass as ordinary frames with a duration and an animation tag over the generated range. The generated frames become the animation selection and export through the existing GIF and sprite-sheet paths. Cycling ranges, speed, and direction are workspace-only and deliberately not stored in project files. |
| ICO / favicon export | 5 | 2 | 2.50 | | Implemented: the export dialog's **Icon** tab writes a multi-size `.ico` (16/32/48/64/128/256 px, PNG-compressed entries) and `.icns` (16/32/64/128/256/512/1024 px, PNG entries) from the chosen frame, centered and nearest-neighbor scaled to fit each square. |
| APNG and animated WebP export | 7 | 4 | 1.75 | | Implemented: the export dialog's **Video** tab encodes APNG (reusing PNG frames with full alpha and per-frame durations) and animated WebP (lossy VP8 with full alpha, wrapping the browser's still-WebP encoder), both with an in-file loop flag. The same tab also exports WebM, MP4, MOV, AVI, and MKV video. |
| Layer color / colored layer tracks | 6 | 2 | 3.00 | | Implemented: every layer can carry an optional timeline identity tint chosen from twelve presets or a custom color. The tint shades the layer header and its whole frame track, gains strength for the active layer/frame/cel, appears as a dot in the menu-bar layer readout, survives project save/open and undo snapshots, and is presentation-only: it is not undoable and never changes pixels or exports. |
| Left/right mouse button tool mapping | 6 | 2 | 3.00 | | Implemented as an optional, disabled-by-default **Double tool mode** (View menu). When enabled, the left and right mouse buttons run separate tools: left-click a tool button to assign the blue left slot, right-click to assign the orange right slot. The tool options panel follows the last-selected tool and can be swapped with an arrow button; the canvas shows a crosshair with floating tool icons. Zoom gains an in/out direction option, lasso finishes on double-click from either button, and the eyedropper can target primary or secondary. |
| Import from URL & paste-from-clipboard | 6 | 2 | 3.00 | | Implemented: **File → Import from URL…** (also in the command palette) opens the import dialog with a URL field that downloads the image and runs it through the normal import analysis, so it can still become a project, layer, frame, reference-board image, or palette. Cross-origin hosts must allow CORS; failures explain that and suggest downloading the file. Pasting an image from the OS clipboard anywhere outside a text field opens the same dialog with the pasted image. When the clipboard holds an image, `Ctrl+V` imports it; otherwise `Ctrl+V` still pastes the in-app selection. |
| Frame duration badges and colored tag ranges | 5 | 2 | 2.50 | | Implemented: each frame header shows its duration in milliseconds in the timeline, with `ms` appended so the unit is unambiguous. A duration that comes from frame properties is wrapped in square brackets (`[ 123ms ]`); a duration derived from the project FPS stays bare (`123ms`). Tags carry explicit or generated colors and render in stacked lanes, so overlapping tag ranges are easy to distinguish. |
| Unused-color pruning and palette analysis | 5 | 2 | 2.50 | | Implemented: the palette tools menu can remove every palette color that no frame or layer uses (locked palettes are never modified). **Coverage analysis…** opens a read-only dialog with used/unused totals, the share of painted pixels covered by the palette, per-color usage bars, twelve-bin hue coverage with dashed gaps, eight-bin brightness coverage, and the most-used off-palette colors. |
| Layer groups, blend modes, clipping masks | 8 | 6 | 1.33 | | Implemented: the layer model is now a tree. Group nodes (`isGroup`, no cels) nest via `parentId`, render as collapsible rows in the timeline, and composite their children into an offscreen buffer that is blended with the group's own opacity and blend mode (pass-through groups blend children directly into the parent backdrop). Every layer and group can carry a `blendMode` (normal, multiply, screen, overlay, darken, lighten, color dodge, color burn, linear burn, hard light, soft light, difference, exclusion, add, subtract, divide, hue, saturation, color, luminosity, erase, intersection, match colors, pass-through) and a `clipping` toggle that masks pixels to the composited content below. Compositing, `compositePixel`, the incremental fast path (with a full-composite fallback for grouped/blended documents), undo cloning, and the `PXSP` container all support the tree. The timeline toolbar adds new group, group-into, ungroup, indent, and outdent actions; Layer properties exposes blend mode and clipping. Blend modes and clipping apply on every export path. |
| Selection transform (scale/rotate/flip) | 8 | 6 | 1.33 | | Implemented: a selection made with any selection tool uses slow marching-ants outlines and grows square transform handles that shrink or drop crowded edge handles so they never overlap on small selections or low zooms. Drag a corner or edge square to scale with the opposite side/corner fixed and the center moving (`Alt` during the drag scales symmetrically around the center, `Shift` locks aspect); the outer zone above/below the top/bottom edge square skews horizontally with an `arrow-left-right` Lucide cursor; the outer zone left/right of the side edge square skews vertically with an `arrow-up-down` cursor; and the outer zone around a corner square rotates (`Shift` snaps to 15°) with a `rotate-cw` cursor. Rotation exposes a draggable pivot at the selection center for repositioning the rotation origin; other selection transformations hide it. `Ctrl`/`Cmd`-dragging a corner also skews. Dragging inside still moves the selection. Each gesture commits on release and is undoable. Rotation uses the RotSprite algorithm (Scale2x 8× upscale, nearest-neighbor parallelogram rotation, nearest-neighbor downscale) to keep rotated pixel art crisp without bilinear blur. |
| Linked cels / continuous layers | 8 | 5 | 1.60 | | Implemented: cels can be linked so editing one writes through to all linked copies. Select a contiguous range of cels, right-click it, and choose **Link cels** to share one buffer across the selected frames of every selected layer; **Unlink cels** gives each selected cel its own copy. **Link cels** is disabled for a single selected frame, while **Unlink cels** also works on a single cel. A **continuous** layer toggle (a `link-2`/`link-2-off` button beside the lock) auto-links each newly added cel to the active frame, keeping a chain in sync. Linked cels share one pixel buffer and render a blue connector line between the cels in the timeline. Links and the continuous flag survive save/open, undo/redo, canvas transforms, and project switches. |
| Per-cel opacity (and z-index) | 6 | 5 | 1.20 | | Implemented as **Cel properties** (double-click a cel, or use its right-click menu): a per-cel opacity slider and a z-index number input. Opacity multiplies the layer opacity during compositing on every render/export path, and z-index reorders cels within a frame. Cels carrying a custom opacity or z-index show a small indicator icon in the timeline, and both values persist with the project. |
| Outline, drop shadow, and color-replace filters | 8 | 4 | 2.00 | | Implemented as a new **Effects** menu between Project and View. **Outline** grows a 1–8 px border outside the silhouette (or recolors its inside edge) with optional diagonal corners. **Drop shadow** offsets and spreads a colored shadow behind the silhouette. **Color replace** swaps a color with an optional RGB tolerance and alpha preservation. Each dialog previews the composited active frame, targets the active cel or all visible unlocked layers, respects the pixel selection, skips reference/hidden/locked layers, and applies as one undoable cel patch. The pure filters live in `filters.ts` and are covered by the core benchmarks. |
| Custom shader effect (WebGL 2 filters) | 8 | 6 | 1.33 | ★ | Implemented as **Effects → Custom shader…** and an uncategorized **Custom shader** group block. Users edit a complete GLSL ES 3.00 fragment shader in a plain textarea with pass-through, posterize, scanline, and vignette presets; compile errors report GLSL line numbers before applying. `shader.ts` owns an offscreen WebGL 2 canvas, program caching, validation, and nearest-neighbor texture upload/readback, forming the foundation for future GPU filters. The remaining CPU filters stay deterministic and cheap on small sprites. GIF export falls back to the main thread when a shader block is present so the GPU result is included. |
| Undo history panel | 7 | 4 | 1.75 | | Implemented as **Edit → History…** (also in the command palette). Every undo entry now carries a label and optional context (the tool or operation plus layer/frame), and the dialog lists states from the earliest retained step through the redoable steps. Clicking an entry jumps through the existing undo/redo path, so selections, thumbnails, and dirty state stay consistent. Cel-patch entries remain compact; the footer reports undoable/redoable counts and approximate history memory. |
| Dithering patterns and pattern brushes | 8 | 3 | 2.67 | | Implemented as live **Dither ink** on pencil, eraser, and fill, backed by a tileable pattern library: checker, 25%/75% densities, horizontal/vertical lines, diagonal, Bayer 4×4/8×8 at 50%, and custom masks. The picker offers canvas- or brush-aligned phase and X/Y offsets, and a custom footprint plus a tiled pattern provides pattern-brush behavior without a second tool. **Effects → Dither…** converts a frame to two colors or the active palette with ordered Bayer or Floyd–Steinberg error diffusion, serpentine scanning, a live preview, selection-limited writes, and one undo step. Shared mask editing and `localStorage` persistence keep the UI compact. |
| Custom brushes (shapes, patterns, textured) | 8 | 5 | 1.60 | | Implemented with 1-bit masks: built-in square, circle, diamond, and ring presets plus custom masks created from the selection, an imported image, or the pixel mask editor. The **Brushes & dither patterns** library supports search, duplicate, edit, delete, and per-brush default size/opacity. Brushes apply to pencil, eraser, line, curve, and shape outlines, honour symmetry, selections, alpha lock, and ink opacity, show a footprint outline on the canvas, and persist in `localStorage` without touching project files or history. |
| Gradient map layer | 7 | 4 | 1.75 | | Implemented as both an **Effects → Gradient map…** destructive filter and a non-destructive group effect block. Brightness (Rec. 709 luminance or channel average) selects a color from a 2–16 stop gradient, with RGB or OKLab blending, optional inversion, hard stops from duplicate positions, and preserved alpha. The destructive dialog previews the composited frame and applies to the active cel or all visible unlocked layers behind one undo step; the group block runs on the group's composite, can be reordered or disabled, is baked across every frame through the normal group-effect path, and serializes in the project metadata. |
| Custom grid offsets and isometric/hex grid | 6 | 3 | 2.00 | | Implemented: the main **Grid** now supports square (independent horizontal and vertical cell sizes), isometric diamond, and hexagonal (pointy- or flat-top) modes, each with X/Y offsets; the **Pixel grid** is an independent every-pixel overlay. Both are toggled from the View menu and the bottom-left canvas pill, advanced options live in a **Grid settings** dialog opened from either place, and workspace preferences persist in `localStorage`. |
| Timelapse / process replay | 8 | 4 | 2.00 | ★ | Implemented as **File → Export timelapse…**, a video-style dialog with format, scale, playback-speed, quality, loop, background, preview, and size warnings. Each frame is one retained undo state of the active animation frame, rebuilt by applying history entries backwards from the current document, so no separate recording system exists. The **Edit → History…** dialog gained a workspace-wide **Saved steps** slider (10–500) with a pixel-patch/full-snapshot memory estimate; the existing 128 MB history budget still applies. |
| Indexed color mode | 9 | 8 | 1.13 | | Shipped as a palette-enforcement color mode rather than index-buffer cels: `doc.colorMode` stores RGBA or indexed per project, the New project dialog offers both, and **Project → Color mode** switches an open document in either direction as one undoable step. Entering indexed mode converts every off-palette canvas color to the perceptually nearest active-palette entry (OKLab); painted colors, gradients, filters, imports, pasted pixels, and blur output are snapped the same way; removing a used palette color or switching/importing a palette remaps the artwork to the nearest remaining entry. The color picker gained **Add to palette** appending directly to the active palette. PNG image and sprite-sheet export can write true indexed palette files (color type 3 with PLTE and a tRNS transparent slot) using the active palette, with a live quantized preview and an `I8` metadata format for sheets. Cels stay packed RGBA, so every tool, effect, autosave, and history path works unchanged. Palettes and their lock state are now stored per document. True 8-bit index buffers and index-remap palette swapping remain not planned. |
| Desktop app (Electron) | 8 | 7 | 1.14 | ★ | Implemented as an optional Electron shell around the same Svelte renderer, deliberately Electron rather than Tauri for a pinned Chromium runtime and consistent canvas/WebGL behavior. Adds native menus, native Open/Save/Save As dialogs, in-place `Ctrl+S`, Open Recent, `.pixelspell` file associations, project drag-and-drop, window-state restore, an opt-in in-place autosave, and an unsaved-close prompt. Browser tabs keep their download-based save flow; electron-builder packages NSIS/portable, DMG/zip, and AppImage/deb artifacts. |
| Rulers and draggable guides | 6 | 3 | 2.00 | | Implemented as **View → Show rulers** (off by default, persisted in `localStorage`). Rulers draw along the top and left of the canvas stage with document-pixel ticks and a floating coordinate readout. Dragging from a ruler creates a purple dashed guide; existing guides can be dragged in half-pixel steps like the mirror axes, and dropping one outside the canvas removes it. Guides are stored per project (`doc.guides`), survive save/open and undo add/remove, and stay hidden and inactive while rulers are disabled. An independent **View → Show mouse guides** option draws green half-pixel-snapped horizontal and vertical crosshair lines that follow the pointer while it is inside the stage. |
| Color-blindness simulation and palette preview | 5 | 2 | 2.50 | | Implemented as a shared color-vision module: the preview window's bottom control is now a dropdown with Normal, Grayscale, Protanopia, Deuteranopia, and Tritanopia; the advanced color picker simulates the palette swatches from a **Palette preview** selector; and **Effects → Color → Color-blindness…** plus a matching group effect block apply protanopia, deuteranopia, tritanopia, or grayscale at 0–100% intensity. Simulations use linear-light color matrices for the deficiencies and perceptual luminance for grayscale. Preview and palette use presentation-only copies; effects apply through the normal undoable and group-bake paths. |
| Tilemap / tileset mode | 9 | 9 | 1.00 | ★ | Implemented with project-level tilesets and tilemap layers: tile-size/shape geometry (square, isometric, pointy/flat hex), per-frame tile grids with transforms, tile-pencil/eraser/bucket/picker/line/rect/select tools, multiple tile selection with probabilities, autotiling peering bits, place-only layer mode, tile pixel editing, PNG/Godot `.tres`/tilemap JSON export, and image-to-tileset import. The tile panel is off by default under **View → Panels → Show Tileset**, and Project properties manages tilesets. Tilemap layers rasterize into ordinary cels for compositing and export, so the rest of the editor is unchanged. The `PXSP` container is now version 11 (cel geometry and link sets). |
| Split view / second zoom window | 6 | 3 | 2.00 | | Implemented as **Duplicate View** for project tabs: **Project → Duplicate View** or the tab right-click menu opens another tab for the same document. Views share the document, history, palette, recovery snapshot, and unsaved state, but keep independent zoom, pan, rotation, timeline frame/layer selection, and active cel. Closing an extra view never warns or discards work; only the project's last view asks about unsaved changes. The floating preview window is now draggable inside the canvas stage, and a circular scan-eye button snaps it back to its corner whenever it has been moved. |
| Nine-slice / UI asset export | 6 | 4 | 1.50 | | Implemented: slices store optional 9-slice insets and a pivot, drawn as dashed guides on the canvas and edited in **Slice properties**. Exporting the **Slices** area can also download a JSON metadata sidecar with each slice's exported image name, source rect, scaled pixel size, scaled 9-slice margins, pivot, and user data; a 2× stretch preview verifies nine-slice rendering before exporting. |
| Sparse / offset cels and explicit link sets | 8 | 7 | 1.14 | | Implemented: a `Cel` now stores its own pixel buffer, `width`/`height`, document-space `x`/`y` offsets, and an explicit `linkSetId`; `Layer.cels` entries may be `null` for empty sparse cells. Cels are automatically tightened to the minimum rectangle around painted pixels after edits, strokes, imports, effects, transforms, and floating moves; empty cells collapse to 1×1 transparent or sparse `null`. Linked cels share a `Cel` object and keep arbitrary link-set identity (including non-adjacent groups) through compositing, thumbs, history, canvas transforms, frame operations, and `PXSP` v11. Compositing and export clip to the canvas, while Move-tool and selection moves preserve off-canvas pixels in cel bounds. Timeline previews fit the cel's own content instead of the canvas size; link badges/connectors and geometry info appear in tooltips. |
| Richer Slices | 7 | 4 | 1.75 | | Implemented: slices support sparse per-frame keys (frame 0 is the base key; edits on later frames create or update a key, with Go to/Add/Remove controls and frame add/delete/reorder/duplicate/paste remapping), `#rrggbbaa` RGBA colors with an alpha editor, Aseprite-compatible 9-patch center rectangles and pivots allowed outside slice bounds, `data` user text plus typed string/number/boolean properties, and relaxed rules allowing overlapping and off-canvas slices (the canvas overlay expands around off-canvas regions and exports pad with transparency). Slice export JSON adds color, center, data, properties, and per-frame keys, and Aseprite sheet metadata includes document slices; project files round-trip all new fields. |
| Global settings import/export | 6 | 2 | 3.00 | | Implemented in **Edit → Preferences → Presets**: exports workspace-wide settings (preferences, theme, checkerboard, grid, view/layout, tool layout and options, keybindings, text tool, onion skin, color slots, history limit, desktop autosave) to `pixelspell.ini` and imports them back. Only settings present in the file change; unknown keys and future sections are ignored. Dropping an `.ini` file on the workspace imports it automatically. |
| Export presets import/export | 7 | 3 | 2.33 | | Implemented as portable export configuration files: the export dialog remembers the last-used configuration globally as its default and has bottom-left import/export buttons, while **Preferences → Presets** can also export/import `pixelspell_export.ini`. Presets store format, scale, background, quality, filenames, sheet layout/spacing/metadata/pivot, video loop/fps, icon options, and layer/area/slice/frame selections. Missing frames, layers, or slices in the active document are silently ignored and the usable settings still apply. |

## Planned features

| Feature | Appeal | Difficulty | Score | Strategic | Why / implementation notes |
| --- | ---: | ---: | ---: | :---: | --- |
| Enhanced Tilemaps | 8 | 5 | 1.60 | | Close Aseprite/Pixelorama tilemap parity gaps and improve the workflow: tileset flags, base index, external links, empty-tile conventions, tile ID masks and flips, terrain/peering bits, offset axis/layout, sparse cells/offsets, tileset metadata/user data, and further import/export/editing improvements. |
| 3D layers | 5 | 9 | 0.56 | | Pixelorama-style 3D layers: meshes, primitives, lights, cameras, environment, and animatable material/object properties rasterized into the canvas and serialized in project files. High model/rendering complexity; decide whether to implement or preserve/reject lossily. |
| Audio layers | 4 | 6 | 0.67 | | Merged with audio/animation sync: per-project audio layers (WAV/MP3/OGG import, offset/trim/volume/mute/solo), timeline playback in sync with animation, mixdown/export, and Pixelorama audio-layer compatibility. Niche but useful for cutscenes and rhythm games. |
| Motion drawing (draw while playing) | 6 | 3 | 2.00 | | Paint into the animation while it plays (Pixelorama's “motion drawing”). Direct-manipulation feel for effects and onion-skin-assisted in-betweens. |
| Advanced brush and dither expansion | 7 | 4 | 1.75 | | Extend the shipped mask libraries with colored/image brushes and tint modes, brush spacing/angle/scatter, pattern transforms (scale, rotation, offset), custom threshold matrices and blue-noise dithering, extra diffusion kernels (Atkinson, Jarvis), brush-pack import/export with drag-and-drop, per-tool brush slots, and “brush from layer/content bounds.” Keeps the document format unchanged, so it is a comfortable follow-up to the completed brush/dither work. |
| Accessibility and localization pass | 5 | 3 | 1.67 | | Full keyboard navigation, screen-reader labels for canvas actions, reduced-motion support, and i18n extraction. Good for reach and polish. |
| Pixel cleanup and recolor (de-AA, snap-to-grid, palette remap) | 8 | 5 | 1.60 | | Clean up AI-generated or anti-aliased art: remove anti-aliasing, snap pixels to a detected grid, and recolor an image to a target palette with perceptual matching. Directly addresses the “mixelated AI art” problem and complements the existing nearest-color snapping. |
| Recent files / project library | 6 | 4 | 1.50 | | A local project browser backed by IndexedDB/File System Access API, with thumbnails and recent projects. Complements autosave and is the offline prerequisite for any later cloud sync. |
| Isometric / seamless tiled drawing | 7 | 5 | 1.40 | | Wrap drawing across canvas edges and add an isometric tile mode. Requires careful coordinate wrapping in every drawing tool and preview. |
| Sprite atlas packing (MaxRects) | 7 | 5 | 1.40 | | Pack frames or tagged animations into an atlas with padding, trim, and rotation options. Build on the sprite-sheet geometry code. |
| Tweening (position/scale/rotation/opacity, easing) | 8 | 6 | 1.33 | | Interpolate between frames with easing curves to generate in-betweens. One of the most-requested Aseprite features (v1.4 plan #96); a browser editor can ship it as a non-destructive “tween layer” or baked frames. |
| Version snapshots / named checkpoints | 6 | 5 | 1.20 | | Save named project snapshots locally with thumbnails and restore/diff. Complements undo and autosave without a backend. |
| Animated brushes | 6 | 5 | 1.20 | | Brushes that cycle through multiple cells as you stamp, producing an animated effect (sparkle, flame) in one gesture. Pro Motion's “AnimPainting”; a genuinely rare feature. |
| Grayscale mode (1/2/4/8-bit, dithering) | 7 | 6 | 1.17 | | A document color mode with single-channel cels and a ramp palette, plus dithering and conversion to/from RGBA. Medium model change; valuable for Game Boy/1-bit and grayscale art. Conversion, group effects, preview, and grayscale PNG export shipped; a true single-channel document mode remains future work. |
| Non-destructive adjustments (hue/sat/levels/curves) | 7 | 6 | 1.17 | | Per-layer adjustment stacks with live preview and export. Requires a layer-effect model and compositing changes; can be destructive first, then non-destructive. |
| Brush pressure / velocity and tablet support | 7 | 6 | 1.17 | | Pointer pressure API, pressure-to-size/opacity curves, and tablet-friendly UI. Requires a brush engine change and careful pixel snapping. |
| AI palette, cleanup, and generation assist | 8 | 7 | 1.14 | ★ | Optional, explicit AI actions: generate a palette from a prompt, clean up stray pixels, suggest outlines/shadows, or generate a base sprite. Needs a provider abstraction, privacy controls, and a review step. |
| Aseprite `.aseprite` import/export | 9 | 8 | 1.13 | | Binary reader/writer for the Aseprite format. Handle 8/16/32-bit color depths and old/new palettes (alpha/names), layers (flags/types, groups, tilemaps, blend modes 0–18, opacity), cels (raw/zlib-compressed, linked, tilemap; offsets, opacity, z-index, flip masks), tags (direction/repeat/color/user data), slices (per-frame keys, 9-patch, pivot), tilesets, user-data property maps, color profiles/external files, and zlib compression. Include test fixtures and a lossy-conversion policy for unsupported chunks. |
| Pixelorama `.pxo` import/export | 9 | 8 | 1.13 | | ZIP-based reader/writer for Pixelorama projects: `mimetype`, `data.json`, raw cel/index image data, tilesets, brushes, references, audio and 3D scene entries. Support version gates, layers/groups/tilemaps/effects/link sets, tags, project palettes, guides, symmetry points, metadata, and `export_profile`; validate ZIP safety and reject script-bearing scenes. Preserve or explicitly downgrade unsupported 3D/audio/animated-parameter/custom-shader data. |
| MCP server | 8 | 8 | 1.00 | ★ | Expose Pixel Spell projects and operations to AI agents through MCP tools: inspect document/layers/frames/palette, draw/fill/select, add/remove frames and layers, export PNG/GIF/sheet, save project. A local Node bridge can talk to the browser app over WebSocket, or run the same TypeScript core headlessly. Security must be opt-in, localhost-only, and project-scoped. This is a genuinely uncommon selling point. |
| Mobile / touch UI and Apple Pencil | 7 | 7 | 1.00 | | Touch gestures, larger hit targets, pressure support, and a responsive layout. The canvas pointer pipeline is a good base; the UI needs a mobile pass. |
| Per-frame layer visibility | 6 | 6 | 1.00 | | Show/hide a layer independently per frame, enabling alternate outfit/expression frames without duplicating layers. Requires a per-frame visibility model and timeline UI. |
| Macros / recordable actions | 6 | 6 | 1.00 | | Record and replay multi-step actions (resize → index → dither → export) Photoshop-style, so non-coders can automate repetitive workflows. Aseprite has this on its v1.4 roadmap (#475). |
| Shareable live preview links | 7 | 7 | 1.00 | ★ | Produce a share URL/thumbnail of a sprite or animation with zero install, for feedback and embedding. A browser-native capability desktop editors cannot match natively. |
| Scripting / plugin API | 7 | 8 | 0.88 | | A safe JS/TS plugin API for custom tools, filters, and exporters, with a sandbox and permission model. Powerful but risky; needs a stable API, documentation, and ideally a marketplace/install UI. JavaScript in the same VM is a friendlier surface than Aseprite's Lua. |
| CSS / engine / headless export pipeline | 5 | 6 | 0.83 | | Extend export with CSS sprite-sheet metadata, direct-to-engine output (Godot/Unity/GameMaker/Phaser), and a headless/batch export path for build pipelines. |
| PSD import/export | 7 | 9 | 0.78 | | Read/write layered PSDs. High effort and large test surface; only worth it if the app targets artists who exchange files with Photoshop. |
| Color management (ICC/sRGB/linear) | 4 | 6 | 0.67 | | Color-space-aware compositing and export. Most pixel artists work in sRGB, so this is mostly relevant for professional pipelines. |

## Not planned features

These are deliberately out of scope for the foreseeable future. They contradict the client-only, local-first architecture, carry outsized operational cost, or fail a straight cost-benefit check: a shipped feature already covers the user-facing workflow and the remaining work would add risk without changing what artists can make.

| Feature | Why not now |
| --- | --- |
| Cloud sync / project library | Requires accounts, server storage, sync and conflict resolution, and ongoing infrastructure cost. A local project library (see "Recent files / project library") covers the offline need first, and the client-only architecture is a core identity of the app. |
| Real-time collaboration | Multiplayer editing, presence, permissions, and CRDT/OT conflict resolution are very high complexity and operational cost for a client-only editor. Defer until after a plugin/API layer and a clear infrastructure story exist. |
| Onion-skin static reference frame | Already covered by the **reference board** (project-level images that stay visible regardless of the active frame). Adding a separate onion-skin-only static frame would duplicate that model, complicate the timeline, and unlock no workflow the reference board cannot already handle. |
| True 8-bit indexed cel storage | Storing one byte per pixel instead of packed RGBA would require an index-aware path through every tool, selection, floating transform, import/export, effect, undo entry, and file version. The shipped indexed mode already enforces the palette and writes indexed PNGs, so the only benefit is smaller in-memory cels — not worth that surface area for typical sprite sizes. |
| Index-remap palette swapping and configurable transparency index | Aseprite-style palette swapping without touching pixels only makes sense once cels store indices (see above). The shipped indexed mode remaps pixels on a palette switch, which preserves the guarantee that canvas colors always belong to the active palette, and the exporter writes a conventional last-index transparency slot. |

## Recommended roadmap

### Phase 1 — high-value quick wins (days to ~2 weeks)

1. Reference image / tracing layer — done (Reference Board)
2. Onion skinning — done
3. Autosave and crash recovery — done
4. Frame tags, per-frame durations, and animation range — done
5. Canvas resize/crop/scale — done
6. Palette tools (sort, dedupe, palette library) — done
7. Sprite-sheet metadata export — done
8. Frame reordering and multi-frame selection — done
9. ICO / favicon export — done
10. Layer color / colored layer tracks — done
11. Left/right mouse button tool mapping — done
12. Import from URL & paste-from-clipboard — done
13. Frame duration badges and colored tag ranges — done
14. Unused-color pruning and palette analysis — done

These add the most day-to-day value per unit of risk. Onion skinning and the reference board in particular are table stakes for animation and tracing workflows. A dedicated onion-skin static frame was dropped from this list because the reference board already covers that workflow.

### Phase 2 — professional editing (1–2 months)

1. Layer groups, blend modes, and clipping masks — done
2. Selection transform (scale/rotate/flip) — done
3. Custom brushes and dithering patterns — done
4. Outline/shadow/color-replace filters — done
5. Grayscale conversion & preview — done
6. APNG/animated WebP export — done
7. Undo history panel — done
8. Palette ramps, lock, and color cycling — done
9. Advanced color cycling (bake and generate) — done
10. Linked cels / continuous layers — done
11. Global settings and export preset import/export — done
12. Gradient map layer — done
13. Tweening (with easing)

This phase closes the biggest gaps versus Aseprite and Photoshop-style workflows without changing the core document format too radically.

### Phase 3 — strategic differentiators (2–4 months)

1. Indexed color mode with palette swap/cycling — done (palette-enforcement mode plus indexed PNG export; true index storage is not planned)
2. Tilemap/tileset mode — done
3. MCP server for AI-agent workflows
4. Aseprite `.aseprite` and Pixelorama `.pxo` import/export
5. Desktop app (Electron) with native file access and autosave — done
6. WebGL shader filters — done (custom GLSL effect and group block)
7. Timelapse / process replay — done
8. Shareable live preview links

Indexed color and tilemaps deepen the pixel-art/game-art focus. The MCP server, desktop app, WebGL shaders, and browser-native share/timelapse features make Pixel Spell useful in AI-assisted and offline workflows where most browser editors stop.

### Phase 4 — long bets

- Scripting/plugin API (and marketplace)
- Pixel cleanup and recolor (de-AA, snap-to-grid, remap)
- Per-cel opacity — done (per-frame layer visibility still planned)
- Animated brushes and motion drawing
- Advanced brush and dither expansion (colored/textured brushes, pattern transforms, blue-noise matrices, extra diffusion kernels, brush packs)
- Macros / recordable actions
- CSS / engine / headless export pipeline
- PSD import/export
- Audio layers / animation sync

## Notes on the key requested and strategic features

### Indexed color mode

Shipped as a per-project color mode that enforces the active document palette without changing cel storage:

- `doc.colorMode` is `rgba` (default) or `indexed`, is saved in the `PXSP` project file, and is part of history snapshots. The New project dialog offers **RGBA (recommended)** and **Indexed color**, and **Project → Color mode** switches an open document either way as one undoable action.
- Cels remain packed 32-bit RGBA. `indexed.ts` owns an OKLab palette matcher plus in-place snapping helpers, so every existing tool, effect, export, autosave, and history path keeps working and transparency/alpha are preserved.
- Entering indexed mode converts all existing off-palette artwork to the nearest active-palette entry. Afterwards every pixel-writing path snaps to the palette: pencil/line/shape/fill/curve/spray/eyedropper colors, gradient interpolation, blur output, destructive effects, imported layers/frames, pasted pixels and frames, and baked group effects.
- Palette edits keep the invariant: removing a swatch that the canvas uses remaps those pixels to the nearest remaining entry, and switching, importing, or deleting the active palette remaps the indexed artwork. Palettes, the active palette, and the lock state are stored per document; palette changes are undoable document edits.
- The color picker's **Add to palette** button appends the current color directly to the active palette, including the Default palette.
- **Indexed PNG export** is available for both image and sprite-sheet exports. `indexed-png.ts` writes PNG color type 3 with the active palette in visible order (stable indices for engine palette swapping), an appended transparent slot, and tRNS. Colors are snapped with the same OKLab matcher, pixels below 50% alpha become transparent, and a solid export background is mapped to the nearest palette color. The export dialog previews the quantized result, defaults the switch on for indexed projects, and keeps it mutually exclusive with the grayscale option. A 256-color palette that is fully used plus transparent pixels cannot fit in one palette PNG, so that rare case falls back to RGBA.
- **Not planned (cost-benefit):** true 8-bit index buffers, palette-swap-as-index-remap, and a configurable transparency index. Index storage would touch every tool, transform, effect, import/export, and history path for smaller in-memory cels; the shipped enforcement mode plus indexed PNG export already covers the classic workflow and the engine-facing output. Semi-transparent ink and live group-effect previews can still show intermediate colors until baked or committed.

### Grayscale mode

Grayscale shipped as conversion and preview rather than a new document color mode, so cels stay packed RGBA:

- **Effects → Grayscale…** quantizes the active cel or every visible layer to a 1, 2, 4, or 8-bit ramp.
- The same conversion is available as a non-destructive **Grayscale** block on layer groups, with the same bit-depth options.
- The floating preview window can toggle an 8-bit grayscale view and zoom from 1× to 8×, without touching pixels.
- PNG image and sprite-sheet exports can write a true single-channel 8-bit grayscale file.

Every conversion uses perceptual luminance (`0.2126·R + 0.7152·G + 0.0722·B`) instead of RGB averaging. A future document color mode would still need single-channel cels, a document ramp, dithering on conversion, and index-aware tools; that model change is separate from the shipped features.

### Advanced color cycling

Implemented as authoring tools inside the **Color cycles…** dialog, opened from the palette tools menu or the command palette:

- The dialog selects an inclusive palette range, direction (forward, reverse, or ping-pong), and 50–500 ms step speed, and previews the animated frame plus the rotated range strip without touching pixels. The canvas stage, preview window, thumbnails, and exports stay unmodified.
- **Bake phase into this frame** writes the current phase into the active frame's visible layers via an undoable cel patch, so the chosen look survives without a live cycle.
- **Generate cycle animation** inserts one full pass after the active frame. Every inserted frame is an ordinary frame with a rotated copy of every layer, a custom duration from the cycle speed, and an optional tag. The generated frames become the current selection, which also makes them the animation range. GIF and sprite-sheet export therefore animate the cycle through the existing paths.
- Cycling ranges, speed, and direction are workspace preferences and are deliberately **not** stored in project files. Only the generated frames (or baked pixels) are document data.
- Indexed color mode is still the long-term place for palette metadata cycling; this implementation is the RGBA authoring equivalent and does not change the file format.

### Desktop app (Electron)

The desktop build is a thin, secure shell around the existing renderer rather than a second product:

- **Why Electron instead of Tauri:** the app pins its own Chromium, so canvas readback, image decoding, and future WebGL shader previews behave the same on every machine. The renderer, editor core, and project format are unchanged, and the browser build remains the default zero-install path.
- **Native integration:** the main process owns native Open/Save/Save As dialogs, Open Recent, window-bounds persistence, `.pixelspell` file associations, single-instance forwarding, OS “Open with” paths, and a native unsaved-changes prompt. Native menu items dispatch the same command ids as the in-app menu, so the shortcut editor stays authoritative.
- **Real file paths:** each project tab can remember its `.pixelspell` path. `Ctrl+S` writes in place, Save As adopts the filename (and rewrites the embedded metadata), and the tab tooltip shows the full path. Desktop recovery snapshots keep the path so restored tabs still save in place.
- **Autosave:** IndexedDB recovery always runs. **File → Autosave to Project File** additionally mirrors snapshots into the active project file after edit pauses, but only clears the dirty flag when no newer edit landed during the write.
- **Security:** `contextIsolation`, `sandbox`, no Node integration in the page, a narrow preload bridge, absolute-path/extension checks, `PXSP` magic validation, a 512 MB file cap, and a CSP that blocks inline and remote scripts. Writes are atomic and serialized.
- **Packaging:** `electron-builder` produces NSIS and portable Windows builds, DMG/zip on macOS, and AppImage/deb on Linux. The desktop bundle is built with a relative Vite base so it loads from `app.asar`; the Electron runtime is downloaded on demand so web-only installs and deploys stay lightweight. Code signing/notarization and an update feed remain release-engineering follow-ups.

### MCP server

A realistic architecture that preserves the client-only editor:

1. Add a local MCP server (stdio) that exposes tools such as `project.list`, `project.inspect`, `canvas.draw`, `canvas.fill`, `selection.set`, `frame.add`, `layer.add`, `export.png`, `export.gif`, and `project.save`.
2. Bridge the MCP server to the browser app over a localhost WebSocket, or run the same TypeScript core headlessly in Node with a canvas implementation.
3. Require an explicit “Enable MCP bridge” toggle, bind to `127.0.0.1`, and scope access to the open project. Do not expose arbitrary filesystem or network access.
4. Return structured JSON (dimensions, layers, frames, palette, changed pixel counts) so an agent can verify its work.
5. Add a read-only mode and an audit log of agent actions.

This is a strong differentiator because it lets an AI agent inspect and edit a real sprite project rather than generating a flat image. It is also a natural companion to AI palette/cleanup features.

### WebGL shader filters

Shipped as **Effects → Custom shader…** plus an uncategorized **Custom shader** group block:

1. `shader.ts` owns an offscreen WebGL 2 canvas, a vertex/fragment pair, program compilation and caching, texture upload with nearest-neighbor sampling, and packed-RGBA readback. New GPU filters can reuse `renderShaderPixels` with a bundled source string.
2. Users edit a complete GLSL ES 3.00 fragment shader in a plain textarea. The provided uniforms are `u_image`, `u_resolution`, and `u_time`; the result is written to `outColor`. Pass-through, posterize, scanline, and vignette presets are included as starting points.
3. Compile and link failures surface the driver's GLSL line numbers under the editor, and applying is blocked until the shader compiles. The editor deliberately stays a textarea: presets, reset, and Tab indentation, with no IDE surface.
4. The destructive dialog previews the composited active frame and applies to the active cel or every visible unlocked layer as one undoable step. The group block runs on the group's composite, can be reordered or disabled, is exported with the document, and bakes across every frame through the normal group-effect path.
5. Existing outline/shadow/color CPU filters were not converted: neighborhood operations are deterministic and cheap at sprite sizes, and GPU readback would add latency to every thumbnail. The shader module is the shared foundation for future per-pixel GPU filters instead.
6. GIF export falls back to the main thread when a shader group block is enabled, because export workers have no WebGL context.

### Timelapse / process replay

Shipped as **File → Export timelapse…** without a separate recording system:

1. The retained undo stack already keeps each action's previous document state (full structural snapshots or per-cel patches).
2. The builder walks that stack backwards from the current document, composites each recovered state of the active frame, and turns the states into one synthetic animation document. Export then reuses the existing GIF, APNG, animated WebP, and video encoders.
3. The **Edit → History…** dialog exposes the workspace-wide saved-step count (10–500) and estimates memory for pixel-only steps versus structural snapshots. It is not stored per project, and the existing 128 MB history budget still caps retention.
4. The timelapse dialog offers the same format, scale, speed, quality, loop, background, preview, and size warnings as video export; each history step becomes one frame.

### Linked cels / continuous layers

A non-destructive way to keep repeated content in sync:

- Add a `cel.source` reference (a cel id or a “continuous” layer flag) so a cel can mirror another cel's pixels.
- Editing a linked cel writes through to all links; “continuous” layers auto-link newly created cels.
- Serialize the link in the project file (a small metadata addition, not a new cel storage format).

This is one of the highest-leverage animation features and directly addresses the “copy-paste drift” complaint.

### Sparse / offset cels and explicit link sets

Implemented with an Aseprite/Pixelorama-compatible cel model:

- Every `Cel` has `pixels`, `width`, `height`, `x`, `y`, and an optional explicit `linkSetId`. `Layer.cels` can contain `null` for sparse/empty cells. Linked cels share one `Cel` object and link set id rather than only sharing a buffer, and arbitrary non-adjacent frame groups round-trip through `PXSP` v11. As in Aseprite, linked cels share their bounds and pixels; per-frame opacity, z-index, and user data remain independent in `celProps` (Pixelorama-style per-cel properties).
- `cel.ts` is the shared pure module for cel construction, cloning, coordinate lookups, full-canvas materialization, tight-content bounds, bounds resizing, offset shifts, nearest-neighbor canvas scaling, canvas resize/crop clipping, and link-set colors/identity.
- Compositing blends each cel inside its clipped canvas rectangle, and the incremental prefix path keeps the full-canvas fast path for ordinary cels. `compositePixel`, thumbnails, palette coverage/snapping, GIF worker transfer, group-effect baking, destructive effects, previews, and every export path read geometry through the same helpers.
- Canvas drawing materializes offset/sparse cels into a full-canvas working buffer and writes back in place so linked cels stay linked. Selection copy/move/paste, delete/clear, and frame duplication respect geometry; imported images produce content-trimmed offset cels; canvas scale/resize/crop transform bounds and clip to the new canvas.
- Cel bounds are automatic: every editor operation tightens cels to the minimum rectangle containing painted pixels (`tightenCel`/`tightenCelInPlace`), and **Cel properties** only edits opacity/z-index/user data (plus **Delete cel**). Timeline previews fit each cel's own `pixels`/`width`/`height` instead of the canvas dimensions, and timeline cells in an explicit link set get a deterministic colored link badge and connector color with offset/bounds/link info in tooltips.
- The Move tool and selections can move pixels outside the canvas; floating commits expand/merge cel bounds in document space without clipping and canvas transforms translate/preserve off-canvas content (compositing/export still clip to the canvas). The active cel's off-canvas bounds are highlighted as yellow dashed lines on the exposed portion outside the canvas.
- `PXSP` v11 writes sparse/offset cel descriptors in metadata and stores pixel data only for present cels whose link set has not already been stored, so links and geometry survive save/open, autosave, project tabs, history snapshots, and the future Aseprite `.aseprite`/Pixelorama `.pxo` interop layers.
