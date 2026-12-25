import { desktopApi, isDesktop } from "../desktop/desktop.js";
import { editor } from "./editor.svelte.js";
import { TOOLS, usesDither } from "./tools.js";
import type { GroupEffectKind } from "./types.js";

export type CommandGroup =
	| "File"
	| "Edit"
	| "View"
	| "Project"
	| "Effects"
	| "Animation"
	| "Layers"
	| "Palette"
	| "Tools"
	| "Help";

/** Dialog and file-picker callbacks owned by the app shell. */
export interface CommandHost {
	openNewProject: () => void;
	openProject: () => void;
	openImport: () => void;
	openImportUrl: () => void;
	openExport: () => void;
	openTimelapse: () => void;
	openScaleCanvas: () => void;
	openResizeCanvas: () => void;
	openGridSettings: () => void;
	openOutline: () => void;
	openDropShadow: () => void;
	openColorReplace: () => void;
	openDither: () => void;
	openGradientMap: () => void;
	openGrayscale: () => void;
	openColorBlindness: () => void;
	openCustomShader: () => void;
	openTweening: () => void;
	openEffectFx: (kind: GroupEffectKind) => void;
	openShortcuts: () => void;
	openPreferences: () => void;
	openAbout: () => void;
	openCommandPalette: () => void;
}

const NOOP_HOST: CommandHost = {
	openNewProject: () => {},
	openProject: () => {},
	openImport: () => {},
	openImportUrl: () => {},
	openExport: () => {},
	openTimelapse: () => {},
	openScaleCanvas: () => {},
	openResizeCanvas: () => {},
	openGridSettings: () => {},
	openOutline: () => {},
	openDropShadow: () => {},
	openColorReplace: () => {},
	openDither: () => {},
	openGradientMap: () => {},
	openGrayscale: () => {},
	openColorBlindness: () => {},
	openCustomShader: () => {},
	openTweening: () => {},
	openEffectFx: () => {},
	openShortcuts: () => {},
	openPreferences: () => {},
	openAbout: () => {},
	openCommandPalette: () => {},
};

let host: CommandHost = NOOP_HOST;

/** App.svelte registers the live dialog callbacks during setup. */
export function setCommandHost(next: CommandHost): void {
	host = { ...next };
}

export interface CommandDef {
	id: string;
	label: string;
	group: CommandGroup;
	description?: string;
	/** Extra search terms for the command palette. */
	keywords?: string;
	/** Hide the command entirely when the Electron bridge is unavailable. */
	desktopOnly?: boolean;
	defaultKeys?: string[];
	/** Keep the shortcut from firing repeatedly while the key is held. */
	ignoreRepeat?: boolean;
	/**
	 * Leave the key to the browser's native paste event. The window paste
	 * handler then chooses between an image file and the in-app clipboard.
	 */
	deferToPasteEvent?: boolean;
	enabled?: () => boolean;
	run: () => void;
}

/** Converts a tool's display shortcut ("H", "⇧ G") into a combo token. */
function toolCombo(shortcut: string): string {
	const trimmed = shortcut.trim();
	if (trimmed.startsWith("⇧")) {
		return `shift+${trimmed.slice(1).trim().toLowerCase()}`;
	}
	return trimmed.toLowerCase();
}

const ACTION_COMMANDS: CommandDef[] = [
	{
		id: "file.new",
		label: "New project…",
		group: "File",
		defaultKeys: ["mod+n"],
		run: () => host.openNewProject(),
	},
	{
		id: "file.open",
		label: "Open project…",
		group: "File",
		defaultKeys: ["mod+o"],
		run: () => host.openProject(),
	},
	{
		id: "file.import",
		label: "Import…",
		group: "File",
		keywords: "image palette reference",
		defaultKeys: [],
		run: () => host.openImport(),
	},
	{
		id: "file.import-url",
		label: "Import from URL…",
		group: "File",
		keywords: "image web link clipboard paste",
		defaultKeys: [],
		run: () => host.openImportUrl(),
	},
	{
		id: "file.save",
		label: "Save project",
		group: "File",
		defaultKeys: ["mod+s"],
		run: () => void editor.saveToFile(),
	},
	{
		id: "file.save-as",
		label: "Save project as…",
		group: "File",
		keywords: "copy filename export project file",
		defaultKeys: ["mod+shift+s"],
		run: () => void editor.saveToFile({ saveAs: true }),
	},
	{
		id: "file.show-in-folder",
		label: "Show project in folder",
		group: "File",
		keywords: "reveal explorer finder file location",
		desktopOnly: true,
		enabled: () => !!desktopApi() && !!editor.activeFilePath,
		run: () => {
			const api = desktopApi();
			if (api && editor.activeFilePath) {
				void api.showItemInFolder(editor.activeFilePath);
			}
		},
	},
	{
		id: "file.toggle-autosave",
		label: "Autosave to project file",
		group: "File",
		description: "Write edits back to the current project file after pauses.",
		keywords: "desktop automatic backup save",
		desktopOnly: true,
		enabled: () => !!desktopApi(),
		run: () => editor.toggleDesktopAutosave(),
	},
	{
		id: "file.export",
		label: "Export…",
		group: "File",
		keywords: "png gif sprite sheet",
		defaultKeys: [],
		run: () => host.openExport(),
	},
	{
		id: "file.export-timelapse",
		label: "Export timelapse…",
		group: "File",
		keywords: "history process replay making of video gif",
		defaultKeys: [],
		run: () => host.openTimelapse(),
	},
	{
		id: "edit.undo",
		label: "Undo",
		group: "Edit",
		defaultKeys: ["mod+z"],
		enabled: () => editor.canUndo,
		run: () => editor.undo(),
	},
	{
		id: "edit.redo",
		label: "Redo",
		group: "Edit",
		defaultKeys: ["mod+shift+z", "mod+y"],
		enabled: () => editor.canRedo,
		run: () => editor.redo(),
	},
	{
		id: "edit.history",
		label: "History…",
		group: "Edit",
		keywords: "undo redo steps states timeline past",
		run: () => (editor.historyOpen = true),
	},
	{
		id: "edit.copy-selection",
		label: "Copy selection",
		group: "Edit",
		defaultKeys: ["mod+c"],
		enabled: () => editor.canCopySelection,
		run: () => editor.copySelection(),
	},
	{
		id: "edit.paste-selection",
		label: "Paste selection",
		group: "Edit",
		defaultKeys: ["mod+v"],
		enabled: () => editor.canPasteSelection,
		deferToPasteEvent: true,
		run: () => editor.pasteSelection(),
	},
	{
		id: "edit.select-all",
		label: "Select all",
		group: "Edit",
		defaultKeys: ["mod+a"],
		run: () => editor.selectAll(),
	},
	{
		id: "edit.delete-selection",
		label: "Delete selection",
		group: "Edit",
		keywords: "delete slice clear remove",
		defaultKeys: ["delete"],
		enabled: () => editor.canDeleteSelection || editor.canDeleteSlice,
		run: () => {
			if (editor.tool === "slice" && editor.activeSlice) {
				editor.deleteActiveSlice();
				return;
			}
			editor.deleteSelection();
		},
	},
	{
		id: "edit.deselect",
		label: "Deselect",
		group: "Edit",
		defaultKeys: ["escape"],
		run: () => {
			if (editor.playing) editor.stopPlayback();
			editor.stopPlaybackAudio();
			editor.clearSelection();
			editor.clearReferenceSelection();
			if (editor.tool === "slice") editor.selectSlice(null);
			if (editor.tool === "crop") editor.clearCropSelection();
		},
	},
	{
		id: "edit.enter",
		label: "Apply active tool action",
		group: "Edit",
		description: "Open Slice properties or crop the canvas when the active tool has an action.",
		keywords: "slice properties crop canvas apply confirm enter",
		defaultKeys: ["enter"],
		enabled: () => editor.hasEnterAction,
		run: () => {
			editor.runEnterAction();
		},
	},
	{
		id: "edit.clear-layer",
		label: "Clear layer",
		group: "Edit",
		run: () => editor.clearLayer(),
	},
	{
		id: "edit.clear-frame",
		label: "Clear frame",
		group: "Edit",
		run: () => editor.clearFrame(),
	},
	{
		id: "edit.preferences",
		label: "Preferences…",
		group: "Edit",
		keywords: "settings theme canvas reset ui scale checkerboard startup",
		run: () => host.openPreferences(),
	},
	{
		id: "view.zoom-in",
		label: "Zoom in",
		group: "View",
		run: () => editor.zoomIn(),
	},
	{
		id: "view.zoom-out",
		label: "Zoom out",
		group: "View",
		run: () => editor.zoomOut(),
	},
	{
		id: "view.zoom-1x",
		label: "Zoom to 1× (100%)",
		group: "View",
		keywords: "zoom level scale 100%",
		defaultKeys: ["1"],
		run: () => editor.setZoomLevel(1),
	},
	{
		id: "view.zoom-2x",
		label: "Zoom to 2× (200%)",
		group: "View",
		keywords: "zoom level scale 200%",
		defaultKeys: ["2"],
		run: () => editor.setZoomLevel(2),
	},
	{
		id: "view.zoom-4x",
		label: "Zoom to 4× (400%)",
		group: "View",
		keywords: "zoom level scale 400%",
		defaultKeys: ["3"],
		run: () => editor.setZoomLevel(4),
	},
	{
		id: "view.zoom-8x",
		label: "Zoom to 8× (800%)",
		group: "View",
		keywords: "zoom level scale 800%",
		defaultKeys: ["4"],
		run: () => editor.setZoomLevel(8),
	},
	{
		id: "view.zoom-16x",
		label: "Zoom to 16× (1600%)",
		group: "View",
		keywords: "zoom level scale 1600%",
		defaultKeys: ["5"],
		run: () => editor.setZoomLevel(16),
	},
	{
		id: "view.zoom-32x",
		label: "Zoom to 32× (3200%)",
		group: "View",
		keywords: "zoom level scale 3200%",
		defaultKeys: ["6"],
		run: () => editor.setZoomLevel(32),
	},
	{
		id: "view.fit-window",
		label: "Fit to window",
		group: "View",
		run: () => editor.fitToWindow(),
	},
	{
		id: "view.rotate-left",
		label: "Rotate canvas left 15°",
		group: "View",
		run: () => editor.rotateBy(-15),
	},
	{
		id: "view.rotate-right",
		label: "Rotate canvas right 15°",
		group: "View",
		run: () => editor.rotateBy(15),
	},
	{
		id: "view.toggle-grid",
		label: "Toggle grid",
		group: "View",
		run: () => (editor.showGrid = !editor.showGrid),
	},
	{
		id: "view.toggle-pixel-grid",
		label: "Toggle pixel grid",
		group: "View",
		defaultKeys: ["shift+g"],
		run: () => (editor.showPixelGrid = !editor.showPixelGrid),
	},
	{
		id: "view.toggle-rulers",
		label: "Toggle rulers",
		group: "View",
		keywords: "guides ruler measurement alignment",
		run: () => (editor.showRulers = !editor.showRulers),
	},
	{
		id: "view.toggle-mouse-guides",
		label: "Toggle mouse guides",
		group: "View",
		keywords: "crosshair pointer guides alignment follow",
		run: () => (editor.showMouseGuides = !editor.showMouseGuides),
	},
	{
		id: "view.toggle-slices",
		label: "Show slices",
		group: "View",
		keywords: "slice outlines regions overlay",
		run: () => (editor.showSlices = !editor.showSlices),
	},
	{
		id: "view.grid-settings",
		label: "Grid settings…",
		group: "View",
		keywords: "grid square isometric hexagonal offset cell width height pixel",
		run: () => host.openGridSettings(),
	},
	{
		id: "view.toggle-preview",
		label: "Toggle preview",
		group: "View",
		run: () => (editor.showPreview = !editor.showPreview),
	},
	{
		id: "view.toggle-brush-preview",
		label: "Toggle brush footprint preview",
		group: "View",
		keywords: "cursor outline stamp mask",
		run: () => (editor.showBrushPreview = !editor.showBrushPreview),
	},
	{
		id: "view.toggle-reference-board",
		label: "Toggle reference board",
		group: "View",
		run: () => (editor.showReferenceBoard = !editor.showReferenceBoard),
	},
	{
		id: "view.toggle-timeline",
		label: "Show Timeline",
		group: "View",
		keywords: "panel timeline frames animation",
		defaultKeys: ["tab"],
		run: () => editor.setShowTimeline(!editor.showTimeline),
	},
	{
		id: "view.toggle-tileset",
		label: "Show Tileset",
		group: "View",
		keywords: "panel tileset tilemap tiles",
		run: () => editor.setShowTileset(!editor.showTileset),
	},
	{
		id: "view.toggle-3d-objects",
		label: "Show 3D Objects",
		group: "View",
		keywords: "panel 3d objects camera environment layers",
		run: () => editor.setShow3dObjects(!editor.show3dObjects),
	},
	{
		id: "view.toggle-theme",
		label: "Toggle light / dark theme",
		group: "View",
		run: () => editor.toggleTheme(),
	},
	{
		id: "view.toggle-double-tool",
		label: "Double tool mode",
		group: "View",
		keywords: "left right mouse button tool mapping paint erase",
		run: () => editor.toggleDoubleToolMode(),
	},
	{
		id: "view.mirror-x",
		label: "Toggle X axis mirror",
		group: "View",
		keywords: "symmetry horizontal",
		run: () => editor.toggleMirror("x"),
	},
	{
		id: "view.mirror-y",
		label: "Toggle Y axis mirror",
		group: "View",
		keywords: "symmetry vertical",
		run: () => editor.toggleMirror("y"),
	},
	{
		id: "view.mirror-diagonal-down",
		label: "Toggle diagonal \\ mirror",
		group: "View",
		keywords: "symmetry",
		run: () => editor.toggleMirror("diagonal-down"),
	},
	{
		id: "view.mirror-diagonal-up",
		label: "Toggle diagonal / mirror",
		group: "View",
		keywords: "symmetry",
		run: () => editor.toggleMirror("diagonal-up"),
	},
	{
		id: "view.toggle-radial",
		label: "Toggle radial symmetry",
		group: "View",
		keywords: "rotational",
		run: () => editor.toggleRadial(),
	},
	{
		id: "project.scale-canvas",
		label: "Scale Canvas…",
		group: "Project",
		defaultKeys: [],
		run: () => host.openScaleCanvas(),
	},
	{
		id: "project.resize-canvas",
		label: "Resize Canvas…",
		group: "Project",
		defaultKeys: [],
		run: () => host.openResizeCanvas(),
	},
	{
		id: "project.properties",
		label: "Project properties…",
		group: "Project",
		keywords: "name size fps color mode project settings",
		run: () => (editor.projectPropertiesOpen = true),
	},
	{
		id: "project.duplicate-view",
		label: "Duplicate View",
		group: "Project",
		keywords: "split view second window zoom tab same project",
		run: () => editor.duplicateView(),
	},
	{
		id: "project.tileset-properties",
		label: "Tileset properties…",
		group: "Project",
		keywords: "tilesets tile size shape isometric hexagonal autotile import export",
		run: () => (editor.tilesetPropertiesOpen = true),
	},
	{
		id: "tileset.import",
		label: "Import tileset…",
		group: "Project",
		keywords: "tiles tileset image slice atlas",
		run: () => (editor.tilesetImportOpen = true),
	},
	{
		id: "tileset.export",
		label: "Export tileset…",
		group: "Project",
		keywords: "tiles tileset png atlas godot tres tilemap json",
		run: () => (editor.tilesetExportOpen = true),
	},
	{
		id: "tile.properties",
		label: "Tile properties…",
		group: "Project",
		keywords: "autotile peering bits probability weight",
		enabled: () => !!editor.activeTileset,
		run: () => (editor.tilePropertiesOpen = true),
	},
	{
		id: "project.crop-content",
		label: "Crop to Content",
		group: "Project",
		run: () => editor.cropToContent(),
	},
	{
		id: "project.crop-selection",
		label: "Crop to Selection",
		group: "Project",
		run: () => editor.cropToSelection(),
	},
	{
		id: "project.color-mode-rgba",
		label: "Color mode: RGBA",
		group: "Project",
		keywords: "full color palette non-indexed",
		enabled: () => editor.colorMode !== "rgba",
		run: () => editor.setColorMode("rgba"),
	},
	{
		id: "project.color-mode-indexed",
		label: "Color mode: Indexed",
		group: "Project",
		keywords: "palette limited snap closest indexed",
		enabled: () => editor.colorMode !== "indexed",
		run: () => editor.setColorMode("indexed"),
	},
	{
		id: "effects.outline",
		label: "Outline…",
		group: "Effects",
		keywords: "border stroke silhouette edge",
		run: () => host.openOutline(),
	},
	{
		id: "effects.drop-shadow",
		label: "Drop shadow…",
		group: "Effects",
		keywords: "shadow offset spread silhouette",
		run: () => host.openDropShadow(),
	},
	{
		id: "effects.gradient",
		label: "Gradient…",
		group: "Effects",
		keywords: "procedural linear radial ramp dither repeat fill color mask",
		run: () => host.openEffectFx("gradient"),
	},
	{
		id: "effects.offset-scale",
		label: "Offset & Scale…",
		group: "Effects",
		keywords: "transform move shift zoom wrap translate",
		run: () => host.openEffectFx("offset-scale"),
	},
	{
		id: "effects.corner-pin",
		label: "Corner Pin…",
		group: "Effects",
		keywords: "transform perspective warp distort quad corners",
		run: () => host.openEffectFx("corner-pin"),
	},
	{
		id: "effects.flat-to-isometric",
		label: "Flat to Isometric…",
		group: "Effects",
		keywords: "transform projection iso isometric skew depth origin deadzone",
		run: () => host.openEffectFx("flat-to-isometric"),
	},
	{
		id: "effects.convolution-matrix",
		label: "Convolution Matrix…",
		group: "Effects",
		keywords: "kernel sharpen blur emboss edge matrix 3x3",
		run: () => host.openEffectFx("convolution-matrix"),
	},
	{
		id: "effects.invert-colors",
		label: "Invert Colors…",
		group: "Effects",
		keywords: "negative invert rgb alpha channels complement",
		run: () => host.openEffectFx("invert-colors"),
	},
	{
		id: "effects.desaturate",
		label: "Desaturation…",
		group: "Effects",
		keywords: "desaturate grayscale linear luminance channels rgb alpha",
		run: () => host.openEffectFx("desaturate"),
	},
	{
		id: "effects.hsv",
		label: "Adjust Hue/Saturation/Value…",
		group: "Effects",
		keywords: "hsv hue saturation value brightness color shift wrap",
		run: () => host.openEffectFx("hsv"),
	},
	{
		id: "effects.brightness-contrast",
		label: "Adjust Brightness/Contrast…",
		group: "Effects",
		keywords:
			"brightness contrast saturation tint color shift channel weights wrap",
		run: () => host.openEffectFx("brightness-contrast"),
	},
	{
		id: "effects.color-curves",
		label: "Color Curves…",
		group: "Effects",
		keywords:
			"curves rgb red green blue alpha hue saturation value master tonal",
		run: () => host.openEffectFx("color-curves"),
	},
	{
		id: "effects.luma",
		label: "Luma…",
		group: "Effects",
		keywords: "luminance grayscale monochrome rec 709 brightness",
		run: () => host.openEffectFx("luma"),
	},
	{
		id: "effects.palettize",
		label: "Palettize…",
		group: "Effects",
		keywords: "palette snap nearest oklab quantize colors indexed",
		run: () => host.openEffectFx("palettize"),
	},
	{
		id: "effects.posterize",
		label: "Posterize…",
		group: "Effects",
		keywords: "quantize color levels banding dither checkerboard",
		run: () => host.openEffectFx("posterize"),
	},
	{
		id: "effects.gaussian-blur",
		label: "Gaussian Blur…",
		group: "Effects",
		keywords: "blur gaussian smooth soft xors monk nodev directional radius",
		run: () => host.openEffectFx("gaussian-blur"),
	},
	{
		id: "effects.pixelize",
		label: "Pixelize…",
		group: "Effects",
		keywords: "pixelate mosaic blocks chunky low resolution block size",
		run: () => host.openEffectFx("pixelize"),
	},
	{
		id: "effects.index-map",
		label: "Index Map…",
		group: "Effects",
		keywords:
			"index map lookup texture remap channels red green wrap alpha pixel position",
		run: () => host.openEffectFx("index-map"),
	},
	{
		id: "effects.color-replace",
		label: "Color replace…",
		group: "Effects",
		keywords: "recolor swap palette tolerance",
		run: () => host.openColorReplace(),
	},
	{
		id: "effects.dither",
		label: "Dither…",
		group: "Effects",
		keywords: "ordered bayer floyd steinberg error diffusion palette pattern",
		run: () => host.openDither(),
	},
	{
		id: "effects.gradient-map",
		label: "Gradient map…",
		group: "Effects",
		keywords: "luminance gradient ramp recolor palette swap mood oklab",
		run: () => host.openGradientMap(),
	},
	{
		id: "effects.grayscale",
		label: "Grayscale…",
		group: "Effects",
		keywords: "monochrome gray greyscale luminance 1-bit 2-bit 4-bit 8-bit bits",
		run: () => host.openGrayscale(),
	},
	{
		id: "effects.color-blindness",
		label: "Color-blindness…",
		group: "Effects",
		keywords:
			"accessibility colorblind color blindness protanopia deuteranopia tritanopia grayscale simulation intensity",
		run: () => host.openColorBlindness(),
	},
	{
		id: "effects.custom-shader",
		label: "Custom shader…",
		group: "Effects",
		keywords:
			"webgl glsl gl fragment shader gpu custom filter scanlines posterize vignette",
		run: () => host.openCustomShader(),
	},
	{
		id: "effects.tweening",
		label: "Tweening…",
		group: "Effects",
		keywords:
			"tween inbetween in-between animation frames move scale rotate skew ease interpolate",
		enabled: () => editor.selectedFrameCount === 1,
		run: () => host.openTweening(),
	},
	{
		id: "brush.new-from-selection",
		label: "New brush from selection",
		group: "Tools",
		keywords: "brush custom stamp mask selection",
		defaultKeys: ["mod+shift+b"],
		enabled: () => editor.hasSelection,
		run: () => {
			const preset = editor.createBrushFromSelection();
			if (preset) editor.openMaskLibrary("brush", preset.id);
		},
	},
	{
		id: "brush.library",
		label: "Brush library…",
		group: "Tools",
		keywords: "brushes stamps custom masks manage edit",
		run: () => editor.openMaskLibrary("brush"),
	},
	{
		id: "dither.library",
		label: "Dither patterns…",
		group: "Tools",
		keywords: "patterns dither mask checker bayer manage edit",
		run: () => editor.openMaskLibrary("pattern"),
	},
	{
		id: "dither.toggle",
		label: "Toggle dither ink",
		group: "Tools",
		keywords: "pattern pencil fill eraser dithering",
		enabled: () => usesDither(editor.tool),
		run: () => editor.toggleDither(),
	},
	{
		id: "animation.play-pause",
		label: "Play / pause",
		group: "Animation",
		defaultKeys: ["space"],
		ignoreRepeat: true,
		run: () => editor.togglePlayback(),
	},
	{
		id: "animation.previous-frame",
		label: "Previous frame",
		group: "Animation",
		defaultKeys: ["[", ","],
		run: () => editor.previousFrame(),
	},
	{
		id: "animation.next-frame",
		label: "Next frame",
		group: "Animation",
		defaultKeys: ["]", "."],
		run: () => editor.nextFrame(),
	},
	{
		id: "animation.toggle-onion",
		label: "Toggle onion skin",
		group: "Animation",
		defaultKeys: ["o"],
		run: () => editor.toggleOnion(),
	},
	{
		id: "animation.move-frame-left",
		label: "Move selected frames left",
		group: "Animation",
		defaultKeys: ["alt+left"],
		run: () => editor.moveSelectedFrames(-1),
	},
	{
		id: "animation.move-frame-right",
		label: "Move selected frames right",
		group: "Animation",
		defaultKeys: ["alt+right"],
		run: () => editor.moveSelectedFrames(1),
	},
	{
		id: "animation.add-frame",
		label: "Add frame",
		group: "Animation",
		run: () => editor.addFrame(),
	},
	{
		id: "animation.duplicate-frame",
		label: "Duplicate selected frames",
		group: "Animation",
		run: () => editor.duplicateFrames(),
	},
	{
		id: "animation.delete-frame",
		label: "Delete selected frames",
		group: "Animation",
		enabled: () => editor.frameCount > 1,
		run: () => editor.deleteSelectedFrames(),
	},
	{
		id: "animation.copy-frames",
		label: "Copy selected frames",
		group: "Animation",
		run: () => editor.copyFrames(),
	},
	{
		id: "animation.paste-frames",
		label: "Paste frames",
		group: "Animation",
		enabled: () => editor.hasFrameClipboard,
		run: () => editor.pasteFrames(),
	},
	{
		id: "layer.add",
		label: "Add layer",
		group: "Layers",
		run: () => editor.addLayer(),
	},
	{
		id: "layer.add-group",
		label: "New group",
		group: "Layers",
		keywords: "folder container nest",
		run: () => editor.addGroup(),
	},
	{
		id: "layer.add-tilemap",
		label: "New tilemap layer",
		group: "Layers",
		keywords: "tileset tiles grid level",
		run: () => editor.addTilemap(),
	},
	{
		id: "layer.add-3d",
		label: "New 3D layer",
		group: "Layers",
		keywords: "3d layer objects meshes primitives lights camera environment model",
		run: () => editor.add3dLayer(),
	},
	{
		id: "layer.add-audio",
		label: "Add audio layer",
		group: "Layers",
		keywords: "sound music wav mp3 ogg audio layer sync",
		run: () => editor.addAudioLayer(),
	},
	{
		id: "layer.group",
		label: "Group selected layers",
		group: "Layers",
		keywords: "folder container nest wrap",
		run: () => editor.groupSelectedLayers(),
	},
	{
		id: "layer.ungroup",
		label: "Ungroup selected layers",
		group: "Layers",
		keywords: "folder flatten container outdent",
		enabled: () => editor.canOutdentSelectedLayers,
		run: () => editor.outdentSelectedLayers(),
	},
	{
		id: "layer.indent",
		label: "Move into group above",
		group: "Layers",
		keywords: "folder nest indent parent",
		run: () => editor.indentActiveLayer(),
	},
	{
		id: "layer.outdent",
		label: "Move out of group",
		group: "Layers",
		keywords: "folder unnest outdent parent",
		enabled: () => !!editor.activeLayer.parentId,
		run: () => editor.outdentActiveLayer(),
	},
	{
		id: "layer.duplicate",
		label: "Duplicate layer",
		group: "Layers",
		run: () => editor.duplicateLayer(),
	},
	{
		id: "layer.delete",
		label: "Delete selected layers",
		group: "Layers",
		enabled: () => editor.canDeleteSelectedLayers,
		run: () => editor.deleteSelectedLayers(),
	},
	{
		id: "layer.move-up",
		label: "Move layer up",
		group: "Layers",
		run: () => editor.moveLayerUp(),
	},
	{
		id: "layer.move-down",
		label: "Move layer down",
		group: "Layers",
		run: () => editor.moveLayerDown(),
	},
	{
		id: "layer.clear-color",
		label: "Clear layer color",
		group: "Layers",
		keywords: "tint track row identity",
		enabled: () => !!editor.activeLayer.color,
		run: () => editor.setLayerColor(editor.activeLayerId, null),
	},
	{
		id: "palette.generate-ramp",
		label: "Generate palette ramp…",
		group: "Palette",
		keywords: "gradient colors interpolate ramp",
		enabled: () => editor.paletteEditable,
		run: () => (editor.paletteRampOpen = true),
	},
	{
		id: "palette.toggle-lock",
		label: "Toggle palette lock",
		group: "Palette",
		keywords: "indexed restrict snap",
		run: () => editor.togglePaletteLock(),
	},
	{
		id: "palette.previous-color",
		label: "Previous palette color",
		group: "Palette",
		keywords: "primary color step back cycle wheel",
		defaultKeys: ["9"],
		run: () => editor.stepPrimaryPaletteColor(-1),
	},
	{
		id: "palette.next-color",
		label: "Next palette color",
		group: "Palette",
		keywords: "primary color step forward cycle wheel",
		defaultKeys: ["0"],
		run: () => editor.stepPrimaryPaletteColor(1),
	},
	{
		id: "palette.color-cycles",
		label: "Color cycles…",
		group: "Palette",
		keywords: "animate rotate palette range bake frames gif",
		run: () => (editor.paletteCyclesOpen = true),
	},
	{
		id: "palette.remove-unused",
		label: "Remove unused palette colors",
		group: "Palette",
		keywords: "prune clean unused coverage palette analysis",
		enabled: () => editor.paletteEditable,
		run: () => editor.removeUnusedPaletteColors(),
	},
	{
		id: "palette.coverage",
		label: "Palette coverage analysis…",
		group: "Palette",
		keywords: "used unused colors report stats palette analysis",
		run: () => (editor.paletteCoverageOpen = true),
	},
	{
		id: "app.command-palette",
		label: "Command palette…",
		group: "Help",
		keywords: "search actions commands",
		defaultKeys: ["mod+k"],
		run: () => host.openCommandPalette(),
	},
	{
		id: "help.shortcuts",
		label: "Keyboard shortcuts…",
		group: "Help",
		keywords: "keybindings editor",
		run: () => host.openShortcuts(),
	},
	{
		id: "help.about",
		label: "About Pixel Spell",
		group: "Help",
		run: () => host.openAbout(),
	},
];

const TOOL_COMMANDS: CommandDef[] = TOOLS.map((tool) => ({
	id: `tool.${tool.id}`,
	label: tool.label,
	description: tool.description,
	group: "Tools",
	defaultKeys: tool.shortcut.trim() ? [toolCombo(tool.shortcut)] : [],
	run: () => editor.setTool(tool.id),
}));

const availableCommands = ACTION_COMMANDS.filter(
	(command) => !command.desktopOnly || isDesktop(),
);

export const COMMANDS: CommandDef[] = [
	...availableCommands.filter((command) => command.group !== "Help"),
	...TOOL_COMMANDS,
	...availableCommands.filter((command) => command.group === "Help"),
];

export const COMMAND_BY_ID: Record<string, CommandDef> = Object.fromEntries(
	COMMANDS.map((command) => [command.id, command]),
);

export function runCommand(commandId: string): void {
	COMMAND_BY_ID[commandId]?.run();
}
