import {
	type AutosaveRecord,
	clearLastProject,
	deleteAutosave,
	writeAutosave,
	writeLastProject,
} from "./autosave.js";
import { preferences, type ThemeMode } from "./preferences.svelte.js";
import {
	MAX_CANVAS_SIZE,
	MIN_CANVAS_SIZE,
	type PixelBounds,
	contentBoundsOf,
	resizePixels,
	scalePixelsNearest,
} from "./canvas.js";
import { isTransparent, normalizeHex, packColor, rgbToHex, unpackColor } from "./color.js";
import {
	MAX_CEL_DIMENSION,
	celContentBounds,
	celDocumentBytes,
	celContentBoundsInCanvas,
	celFromCanvas,
	celPixelAt,
	celToCanvas,
	cloneCel,
	copyCelInto,
	createCanvasCel,
	createCel,
	createEmptyCel,
	duplicateCelWithOffset,
	extractCelOutsideCanvas,
	isCelLinked,
	linkSetColor,
	mergeCelWithOutside,
	resizeCelToCanvas,
	scaleCelToCanvas,
	setCelFullCanvas,
	tightenCelInPlace,
	writeCelFromCanvas,
} from "./cel.js";
import {
	MAX_FRAME_DURATION,
	MIN_FRAME_DURATION,
	animationSequence,
	celKey,
	celPropsOf,
	cloneDoc,
	compositeFrame,
	createAudioLayer,
	createDoc,
	createGroup,
	createLayer,
	flattenLayersTopFirst,
	frameDurationMs,
	is3dLayer,
	isGroupLayer,
	normalizeAnimationMode,
	uid,
	type LayerRow,
} from "./doc.js";
import {
	audioFrameTime,
	audioLayerGain,
	audioLayerPan,
	audioLayerSpeed,
	audioSelectionTimeRange,
	isAudioLayer,
	isAudioLayerAudible,
} from "./audio.js";
import {
	playAudioRange,
	stopAudioLayers,
	stopAudioPlayback,
	type AudioPlaybackDirection,
} from "./audio-playback.js";
import { normalizeBlendMode } from "./blend.js";
import {
	MAX_GROUP_EFFECTS,
	applyGroupEffect,
	cloneGroupEffectOptions,
	createGroupEffect,
} from "./group-effects.js";
import {
	MAX_SCENE3D_OBJECTS,
	clearTrackValue,
	cloneObject3d,
	cloneScene3d,
	createObject3d,
	createScene3d,
	hasAnyTrackKey,
	hasExplicitTrackKey,
	isValidTargetProperty,
	objectPropertyDescriptors,
	remapScene3dFrames,
	removePropertyTrack,
	removeTargetTracks,
	resolveObject3d,
	resolveScene3d,
	resolveTargetProperty,
	sceneValuesEqual,
	setSceneBaseProperty,
	setTrackValue,
	shiftScene3dTracksForInsert,
	uniqueObjectName,
	type Material3D,
	type Object3DType,
	type Scene3DData,
	type SceneObject3D,
	type Texture3D,
} from "./scene3d.js";
import {
	raycastScene3d,
	renderScene3dFrame,
	type Raycast3DHit,
} from "./render3d.js";
import {
	createSolidTexture3d,
	stampTextureAtUV,
} from "./mesh3d.js";
import { loadModel3DFiles } from "./model3d-import.js";
import {
	MAX_PROJECT_FRAMES,
	MAX_PROJECT_LAYERS,
	parseProject,
	saveProjectFile,
	serializeProject,
	type LoadedProject,
} from "./file.js";
import { desktopApi } from "../desktop/desktop.js";
import {
	DEFAULT_GRID_SETTINGS,
	loadGridSettings,
	normalizeGridAlpha,
	normalizeGridColor,
	normalizeGridOffset,
	normalizeGridSize,
	saveGridSettings,
	type GridMode,
	type GridSettings,
	type HexGridOrientation,
} from "./grid.js";
import { normalizeLayerColor } from "./layer-color.js";
import {
	MAX_SLICE_NAME,
	clampNineSlice,
	cloneSlice,
	cloneSliceGeometry,
	normalizeSliceColor,
	normalizeSliceProperties,
	normalizeUserData,
	nextSliceName,
	offsetSlicesForCanvas,
	remapSlicesForFrameMapping,
	scaleSlicesForCanvas,
	sameSliceGeometry,
	sliceAtPoint as findSliceAtPoint,
	sliceGeometryAt,
	sliceHasKey,
	sliceWithFrameGeometries,
	validateNineSlice,
	validatePivot,
	validateSliceRect,
	withSliceGeometryAtFrame,
	withoutSliceKey,
} from "./slice.js";
import {
	MAX_GUIDES,
	guideLimit,
	isGuidePositionInBounds,
	loadMouseGuideSettings,
	loadRulerSettings,
	saveMouseGuideSettings,
	saveRulerSettings,
	snapGuidePosition,
} from "./rulers.js";
import {
	MAX_REFERENCE_COUNT,
	cropPixelsToCanvas,
	defaultReferencePlacement,
} from "./reference.js";
import { selectionBounds } from "./selection.js";
import {
	snapDocToPalette,
	snapHexToPalette,
	snapPixelsToPalette,
	snapRegionToPalette,
} from "./indexed.js";
import { buildTimelapseDoc, type TimelapseBuild } from "./timelapse.js";
import {
	computeTweenSourceRect,
	normalizeTweenOptions,
	overlayTweenCel,
	transformCelForTween,
	tweenPoses,
	type TweenOptions,
} from "./tween.js";
import {
	activeBrushPreset,
	brushLibrary,
	createBrushFromImportedPixels,
	createBrushFromSelection,
	findBrush,
	setActiveBrush,
} from "./brush-library.svelte.js";
import { brushMaskFor } from "./brush.js";
import {
	activeDitherPatternPreset,
	setActiveDitherPattern,
} from "./dither-library.svelte.js";
import {
	type DitherAlign,
	type DitherPattern,
	type DitherSampler,
} from "./dither.js";
import type { PixelMask } from "./mask.js";
import {
	loadTextSettings,
	normalizeTextLineHeight,
	normalizeTextSize,
	saveTextSettings,
	TEXT_MAX_LENGTH,
} from "./text.js";
import { DEFAULT_TEXT_FONT_ID } from "./font-library.svelte.js";
import type { ColorVisionType } from "./colorblind.js";
import type { BrushPreset } from "./brush.js";
import { is3dTool, isSelectionTool, usesDither, usesPixelPerfect } from "./tools.js";
import { toolLayout } from "./tool-layout.svelte.js";
import {
	MAX_PALETTE_COLORS,
	DEFAULT_PALETTE_ID,
	createDefaultPalette,
	isUnmodifiedDefaultPalette,
	nearestPaletteColor,
	reorderPaletteColor,
	sortPaletteColors,
	type Palette,
	type PaletteSortMode,
} from "./palette.js";
import {
	MAX_TAG_NAME,
	MAX_TAGS,
	cloneTagsForRange,
	createAnimationTag,
	normalizeTagColor,
	normalizeTagDirection,
	normalizeTagRepeat,
	repeatTagSequence,
	shiftTagsForInsert,
	tagPlaybackSequence,
	tagsAfterDelete,
	tagsAfterReorder,
	tagsCoveringFrame,
} from "./tags.js";
import {
	DEFAULT_PALETTE_CYCLE_MS,
	buildPaletteCycleMap,
	paletteCyclePeriod,
	paletteShiftForStep,
	remapPalettePixels,
	type PaletteCycleDirection,
	type PaletteCycleRange,
} from "./palette-cycle.js";
import {
	analyzePaletteCoverage,
	unusedPaletteColors,
} from "./palette-analysis.js";
import type {
	AnimationMode,
	AnimationTag,
	AudioSource,
	BackgroundKind,
	BlendMode,
	Cel,
	CelProps,
	ColorMode,
	ColorSlot,
	CropRect,
	EffectScope,
	Frame,
	GradientDither,
	GradientShape,
	GroupEffect,
	IsoBoxEdgeMode,
	GroupEffectKind,
	GroupEffectOptions,
	Guide,
	GuideOrientation,
	Layer,
	MirrorAxis,
	MirrorKind,
	PixelDoc,
	Point,
	ProjectTab,
	RadialSymmetry,
	ReferenceImage,
	ShadingMode,
	ShapeKind,
	Slice,
	SliceGeometry,
	SliceNineSlice,
	SlicePivot,
	SliceProperties,
	TagDirection,
	TileDef,
	TileHexOrientation,
	TilemapCel,
	TileShape,
	Tileset,
	ToolId,
	ViewportSize,
} from "./types.js";
import {
	MAX_TILESET_TILES,
	autotileTileAt,
	chooseWeightedTile,
	cloneTilemapCel,
	cloneTileset,
	createTile,
	createTileset,
	createTilemapCel,
	geometryFor,
	inverseTileTransformPixel,
	isTilemapLayer,
	isTilesetTool,
	layerTileset,
	reflowAutotileNeighbors,
	rasterizeTilemap,
	resampleTilemap,
	tileCellAt,
	tileCellOrigin,
	tileGridSize,
	tilemapCellIndex,
	tilemapTileAt,
	tilesetById,
	tilesetUsage,
	type TileGeometry,
} from "./tilemap.js";

/** Default number of undo steps kept per project. Workspace-configurable. */
export const DEFAULT_HISTORY_LIMIT = 80;
export const HISTORY_LIMIT_MIN = 10;
export const HISTORY_LIMIT_MAX = 500;
export const HISTORY_LIMIT_KEY = "pixel-spell-history-limit";
/** Keep undo history bounded even for very large documents. */
const HISTORY_BYTE_LIMIT = 128 * 1024 * 1024;

/** Reads the workspace-wide saved-step count from local storage. */
function loadHistoryLimit(): number {
	try {
		const raw = localStorage.getItem(HISTORY_LIMIT_KEY);
		if (!raw) return DEFAULT_HISTORY_LIMIT;
		const value = Number(raw);
		if (!Number.isFinite(value)) return DEFAULT_HISTORY_LIMIT;
		return Math.max(
			HISTORY_LIMIT_MIN,
			Math.min(HISTORY_LIMIT_MAX, Math.round(value)),
		);
	} catch {
		return DEFAULT_HISTORY_LIMIT;
	}
}

/** Persists the workspace-wide saved-step count. Storage failures are non-fatal. */
function saveHistoryLimit(value: number): void {
	try {
		localStorage.setItem(HISTORY_LIMIT_KEY, String(value));
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

const SHOW_TILESET_KEY = "pixel-spell-show-tileset";
const SHOW_3D_OBJECTS_KEY = "pixel-spell-show-3d-objects";
const SHOW_TIMELINE_KEY = "pixel-spell-show-timeline";
const SHOW_SLICES_KEY = "pixel-spell-show-slices";

function loadPanelFlag(key: string, fallback: boolean): boolean {
	try {
		const raw = localStorage.getItem(key);
		return raw === null ? fallback : raw === "true";
	} catch {
		return fallback;
	}
}

function savePanelFlag(key: string, value: boolean): void {
	try {
		localStorage.setItem(key, String(value));
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 64;
/** Zoom limits for the floating preview window. */
export const PREVIEW_ZOOM_MIN = 1;
export const PREVIEW_ZOOM_MAX = 8;

/** Radial symmetry copies include the original stroke point. */
export const RADIAL_SYMMETRY_MIN = 2;
export const RADIAL_SYMMETRY_MAX = 16;

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

function fitTilePixels(pixels: Uint32Array, length: number): Uint32Array {
	const target = new Uint32Array(Math.max(0, length));
	target.set(pixels.subarray(0, Math.min(pixels.length, target.length)));
	return target;
}

/**
 * Depth of every layer in the flat array, following `parentId` links. Group
 * nodes and their descendants are stored contiguously, so depth lets us reason
 * about subtree extents for reorder/delete/reparent operations.
 */
function layerDepths(layers: readonly Layer[]): number[] {
	const byId = new Map<string, Layer>();
	for (const layer of layers) byId.set(layer.id, layer);
	const memo = new Map<string, number>();
	const depthOf = (id: string): number => {
		const cached = memo.get(id);
		if (cached !== undefined) return cached;
		const layer = byId.get(id);
		if (!layer || !layer.parentId) {
			memo.set(id, 0);
			return 0;
		}
		const depth = depthOf(layer.parentId) + 1;
		memo.set(id, depth);
		return depth;
	};
	return layers.map((layer) => depthOf(layer.id));
}

/** Inclusive-exclusive range of the contiguous subtree rooted at `index`. */
function subtreeRange(
	layers: readonly Layer[],
	index: number,
): { start: number; end: number } {
	const depths = layerDepths(layers);
	const depth = depths[index]!;
	let end = index + 1;
	while (end < layers.length && depths[end]! > depth) end++;
	return { start: index, end };
}

/** Contiguous sibling blocks at a given depth (each a node plus its subtree). */
function siblingBlocks(
	layers: readonly Layer[],
	depth: number,
): { start: number; end: number }[] {
	const depths = layerDepths(layers);
	const blocks: { start: number; end: number }[] = [];
	let index = 0;
	while (index < layers.length) {
		if (depths[index]! === depth) {
			let end = index + 1;
			while (end < layers.length && depths[end]! > depth) end++;
			blocks.push({ start: index, end });
			index = end;
		} else {
			index++;
		}
	}
	return blocks;
}

/** Desktop-only preference: mirror saved projects after edit pauses. */
function readDesktopAutosave(): boolean {
	try {
		return localStorage.getItem("pixel-spell-desktop-autosave") === "true";
	} catch {
		return false;
	}
}

const initialGrid = loadGridSettings();
const initialRulers = loadRulerSettings();
const initialMouseGuides = loadMouseGuideSettings();
const initialTextSettings = loadTextSettings();

interface CelPatch {
	layerId: string;
	frame: number;
	/** Full cel snapshot (own pixels copy, bounds, link identity), or null. */
	cel: Cel | null;
}

/** Partial update applied to one slice by the canvas, options, or dialog. */
export interface SlicePatch {
	name?: string;
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	color?: string | null;
	nineSlice?: SliceNineSlice | null;
	pivot?: SlicePivot | null;
	userData?: string | null;
	properties?: SliceProperties | null;
}

/** Common metadata for one undoable action, used by the history dialog. */
interface HistoryMeta {
	id: string;
	/** Action name, for example "Paint" or "Add layer". */
	label: string;
	/** Optional context, for example "Layer 2 · Frame 3". */
	detail?: string;
}

/**
 * History entries are either a full document clone (structural edits) or one
 * or more previous cel buffers (pixel edits). Pixel edits are the common case,
 * so this avoids cloning every layer and frame on every brush stroke.
 */
type HistoryEntry =
	| ({ kind: "full"; doc: PixelDoc } & HistoryMeta)
	| ({ kind: "cels"; patches: CelPatch[] } & HistoryMeta);

/**
 * One row of the undo history dialog. Positions count applied actions from
 * the oldest recorded state (0) to the newest redoable state.
 */
export interface HistoryRow {
	id: string;
	label: string;
	detail: string;
	position: number;
	/** Number of cel patches the entry stores, or 0 for a full snapshot. */
	cells: number;
	current: boolean;
	redoable: boolean;
}

interface ProjectSnapshot {
	doc: PixelDoc;
	activeLayerId: string;
	activeFrame: number;
	activeTagId: string | null;
	activeReferenceId: string | null;
	activeSliceId: string | null;
	active3dObjectId: string | null;
	layerSelection: string[];
	layerAnchorId: string | null;
	frameSelection: string[];
	frameAnchorId: string | null;
	activeTilesetId: string;
	tileSelection: number[];
	zoom: number | null;
	panX: number;
	panY: number;
	rotation: number;
	selection: Uint8Array | null;
	undo: HistoryEntry[];
	redo: HistoryEntry[];
	undoBytes: number;
	redoBytes: number;
}

/** Frames copied from the timeline, including one cel per layer. */
interface FrameClipboard {
	frames: {
		duration?: number;
		userData?: string;
		cels: Map<string, Cel | null>;
		tilemaps: Map<string, TilemapCel>;
	}[];
	/** Tags overlapping the copied range, stored relative to the copied range. */
	tags: AnimationTag[];
	/** Resolved slice geometry for each copied frame, keyed by slice id. */
	sliceGeometries: Record<string, SliceGeometry>[];
}

/** In-memory copy of selected pixels, independent of the OS clipboard. */
interface SelectionClipboard {
	originX: number;
	originY: number;
	width: number;
	height: number;
	pixels: Uint32Array;
	mask: Uint8Array;
}

/**
 * Pixels temporarily floating above a cel. They are not applied until the
 * floating selection is committed (deselected, replaced, or the move ends).
 */
export interface FloatingSelection {
	layerId: string;
	frame: number;
	originX: number;
	originY: number;
	width: number;
	height: number;
	pixels: Uint32Array;
	mask: Uint8Array;
	/** True once the pre-move document has been pushed to the undo stack. */
	historyPushed: boolean;
}

export class EditorState {
	doc = $state<PixelDoc>(createDoc(32, 32));
	activeLayerId = $state<string>(this.doc.layers[0].id);
	activeFrame = $state(0);
	/**
	 * Selected layer ids in the timeline. Always includes the active layer.
	 * Timeline selection is a layer selection plus a frame selection, not a
	 * grouping of individual cels.
	 */
	layerSelection = $state<string[]>([this.doc.layers[0].id]);
	/** Selected frame ids, including the active frame. */
	frameSelection = $state<string[]>([this.doc.frames[0]!.id]);
	/** Selected animation tag used for playback/export range, if any. */
	activeTagId = $state<string | null>(null);
	/** Selected image on the project-level reference board. */
	activeReferenceId = $state<string | null>(null);
	/** Selected slice while the Slice tool is active. */
	activeSliceId = $state<string | null>(null);
	/** Rectangular crop area while the Crop tool is active. */
	cropRect = $state<CropRect | null>(null);
	/** Slice properties dialog visibility. */
	slicePropertiesOpen = $state(false);

	tool = $state<ToolId>("pencil");
	/**
	 * Tool forced by a held modifier key (Alt = eyedropper, Ctrl = move).
	 * Restored to the previous tool as soon as the modifier is released.
	 */
	temporaryTool = $state<ToolId | null>(null);
	/** True while a selection transform handle is being dragged. */
	selectionTransformActive = $state(false);
	/**
	 * When enabled, the left and right mouse buttons run separate tools.
	 * Workspace-wide preference, disabled by default.
	 */
	doubleToolEnabled = $state(false);
	/** Tool assigned to the left mouse button in double tool mode. */
	leftTool = $state<ToolId>("pencil");
	/** Tool assigned to the right mouse button in double tool mode. */
	rightTool = $state<ToolId>("eraser");
	/** Which mouse slot the tool options panel is showing. */
	activeToolSlot = $state<"left" | "right">("left");
	/** Zoom direction used by the zoom tool while double tool mode is enabled. */
	zoomDirection = $state<1 | -1>(1);
	/** Color slot the eyedropper writes to while double tool mode is enabled. */
	eyedropperTarget = $state<ColorSlot>("primary");
	primaryColor = $state("#18181b");
	alpha = $state(255);
	secondaryColor = $state("#ffffff");
	secondaryAlpha = $state(255);
	paletteRampOpen = $state(false);
	paletteCyclesOpen = $state(false);
	paletteCoverageOpen = $state(false);
	/** Effects dialogs. Previews live in the dialogs; applying is undoable. */
	effectOutlineOpen = $state(false);
	effectDropShadowOpen = $state(false);
	effectColorReplaceOpen = $state(false);
	effectDitherOpen = $state(false);
	effectGradientMapOpen = $state(false);
	effectGrayscaleOpen = $state(false);
	effectColorBlindnessOpen = $state(false);
	effectCustomShaderOpen = $state(false);
	/** Tweening dialog (animation frames from one transformed source frame). */
	tweeningOpen = $state(false);
	/** Shared destructive dialog for the Pixelorama-style effect kinds. */
	effectFxOpen = $state(false);
	effectFxKind = $state<GroupEffectKind>("gradient");
	/** Shared brush/pattern library dialog. */
	maskLibraryOpen = $state(false);
	maskLibraryTab = $state<"brush" | "pattern">("brush");
	/** When set, the library opens directly in its mask editor for this item. */
	maskLibraryEditId = $state<string | null>(null);
	/** Undo history dialog. */
	historyOpen = $state(false);
	/**
	 * Inclusive palette range used by the Color Cycles dialog. Cycling is a
	 * workspace preference and is intentionally not stored in project files.
	 */
	paletteCycleStart = $state(0);
	paletteCycleEnd = $state(3);
	paletteCycleMs = $state(DEFAULT_PALETTE_CYCLE_MS);
	paletteCycleDirection = $state<PaletteCycleDirection>("forward");

	brushSize = $state(1);
	/** Ink opacity for brush stamps, 1–100. */
	brushOpacity = $state(100);
	/** Show a footprint outline under the cursor for custom brush shapes. */
	showBrushPreview = $state(true);
	/** Live dither ink is enabled per drawing tool. */
	ditherEnabledByTool = $state<Partial<Record<ToolId, boolean>>>({});
	ditherOffsetX = $state(0);
	ditherOffsetY = $state(0);
	ditherAlign = $state<DitherAlign>("canvas");
	sprayRadius = $state(6);
	sprayRate = $state(40);
	blurRadius = $state(4);
	blurPower = $state(50);
	jumbleRadius = $state(4);
	jumblePower = $state(100);
	/** Shading tool radius and adjustment strength (1–100). */
	shadingRadius = $state(4);
	shadingPower = $state(25);
	shadingMode = $state<ShadingMode>("lighten");
	mirrorX = $state(false);
	mirrorY = $state(false);
	mirrorDiagonalDown = $state(false);
	mirrorDiagonalUp = $state(false);
	mirrorXOffset = $state(0);
	mirrorYOffset = $state(0);
	mirrorDiagonalDownOffset = $state(0);
	mirrorDiagonalUpOffset = $state(0);
	radialEnabled = $state(false);
	/** Number of rotational copies, including the original (2–16). */
	radialCount = $state(6);
	/** Radial symmetry center offset from the canvas center, in document pixels. */
	radialCenterX = $state(0);
	radialCenterY = $state(0);
	lockAlpha = $state(false);
	/** Per-tool pixel-perfect preference; absent means off. */
	pixelPerfectByTool = $state<Partial<Record<ToolId, boolean>>>({});
	shapeFilled = $state(false);
	/** Shape drawn by the combined shape tool. */
	shapeKind = $state<ShapeKind>("rectangle");
	/** Shape drawn by the combined selection tool. */
	selectionShape = $state<ShapeKind>("rectangle");
	fillTolerance = $state(0);
	fillContiguous = $state(true);
	gradientTolerance = $state(0);
	gradientContiguous = $state(true);
	gradientShape = $state<GradientShape>("linear");
	gradientDither = $state<GradientDither>("bayer2");
	/** Workspace-wide Isometric Box tool options; never stored in project files. */
	isometricBoxThickness = $state(1);
	isometricBoxFilled = $state(false);
	isometricBoxEdgeMode = $state<IsoBoxEdgeMode>("tool");
	isometricBoxEdgeOtherColor = $state(false);
	isometricBoxLeftShadeMode = $state<ShadingMode>("darken");
	isometricBoxLeftShade = $state(50);
	isometricBoxRightShadeMode = $state<ShadingMode>("lighten");
	isometricBoxRightShade = $state(50);
	/**
	 * True while a multi-click isometric box is being built. Held Alt/Ctrl keep
	 * editing the box instead of switching to the temporary eyedropper/Move tools.
	 */
	isometricBoxActive = $state(false);
	sampleAllLayers = $state(true);
	magicWandDiagonal = $state(false);
	/** Workspace-wide Text tool settings; not stored in project files. */
	textContent = $state(initialTextSettings.content);
	textFontId = $state(initialTextSettings.fontId || DEFAULT_TEXT_FONT_ID);
	textFontSize = $state(initialTextSettings.fontSize);
	textLineHeight = $state(initialTextSettings.lineHeight);
	textAntialias = $state(initialTextSettings.antialias);

	/** Selected pixel mask for the active document, or null when nothing is selected. */
	selection = $state<Uint8Array | null>(null);
	selectionRevision = $state(0);
	hasClipboard = $state(false);
	hasFrameClipboard = $state(false);
	/** Temporary preview content that has not been written into a cel yet. */
	floating = $state<FloatingSelection | null>(null);

	onionEnabled = $state(false);
	onionShowPrevious = $state(true);
	onionShowNext = $state(true);
	/** Number of neighboring frames drawn on each side (1–3). */
	onionRange = $state(1);
	/** Opacity multiplier applied to each onion frame. */
	onionOpacity = $state(0.3);
	onionTintPrevious = $state("#ef4444");
	onionTintNext = $state("#22c55e");

	showGrid = $state(initialGrid.enabled);
	showPixelGrid = $state(initialGrid.pixelEnabled);
	gridColor = $state(initialGrid.gridColor);
	gridAlpha = $state(initialGrid.gridAlpha);
	pixelGridColor = $state(initialGrid.pixelGridColor);
	pixelGridAlpha = $state(initialGrid.pixelGridAlpha);
	gridMode = $state<GridMode>(initialGrid.mode);
	gridWidth = $state(initialGrid.width);
	gridHeight = $state(initialGrid.height);
	gridOffsetX = $state(initialGrid.offsetX);
	gridOffsetY = $state(initialGrid.offsetY);
	gridHexOrientation = $state<HexGridOrientation>(initialGrid.hexOrientation);
	gridSettingsOpen = $state(false);
	/** Rulers and their guides are a workspace view preference, off by default. */
	showRulers = $state(initialRulers.enabled);
	/** Crosshair guides that follow the pointer, off by default. */
	showMouseGuides = $state(initialMouseGuides.enabled);
	/** Show slice outlines while the Slice tool is not active, on by default. */
	showSlices = $state(loadPanelFlag(SHOW_SLICES_KEY, true));
	showPreview = $state(false);
	/** Preview simulation applied to its copy without touching cels. */
	previewColorVision = $state<ColorVisionType>("none");
	/** Integer zoom applied only to the floating preview window. */
	previewZoom = $state(1);
	showReferenceBoard = $state(false);
	/** Tileset panel visibility, disabled by default and persisted locally. */
	showTileset = $state(loadPanelFlag(SHOW_TILESET_KEY, false));
	/** 3D Objects panel visibility; mutually exclusive with the tileset panel. */
	show3dObjects = $state(loadPanelFlag(SHOW_3D_OBJECTS_KEY, false));
	/** Selected 3D object in the active 3D layer (view state). */
	active3dObjectId = $state<string | null>(null);
	hovered3dObjectId = $state<string | null>(null);
	/** 3D texture editor dialog target. */
	textureEditorOpen = $state(false);
	textureEditorTarget = $state<{
		layerId: string;
		objectId: string;
		surfaceIndex: number | null;
	} | null>(null);
	/** Timeline visibility, enabled by default and persisted locally. */
	showTimeline = $state(loadPanelFlag(SHOW_TIMELINE_KEY, true));
	/** Tilemap workspace state (selection, transforms, autotiling). */
	activeTilesetId = $state<string>("");
	tileSelection = $state<number[]>([0]);
	tileTransform = $state(0);
	tileAutotile = $state(false);
	projectPropertiesOpen = $state(false);
	tilesetPropertiesOpen = $state(false);
	tilePropertiesOpen = $state(false);
	tilesetImportOpen = $state(false);
	tilesetExportOpen = $state(false);
	tilesetExportFormat = $state<"png" | "godot" | "json">("png");
	zoom = $state<number | null>(null);
	/** Canvas center offset from the stage center, in screen pixels. */
	panX = $state(0);
	panY = $state(0);
	/** Canvas rotation in degrees, always a multiple of 15. */
	rotation = $state(0);
	viewport = $state<ViewportSize>({ w: 0, h: 0 });
	playing = $state(false);
	/** Document timeline time (seconds) of active audio playback, or null. */
	audioPlayheadTime = $state<number | null>(null);
	/** True while the active audio phase is moving backward through the timeline. */
	audioPlayheadBackward = $state(false);

	cursor = $state<Point | null>(null);
	/** Last cursor position over the canvas, kept for the menu bar readout. */
	lastCursor = $state<Point | null>(null);
	revision = $state(0);
	/** Increments when layers/frames are added, removed, reordered, or restored. */
	structureRevision = $state(0);
	/** Increments when layer visibility or opacity changes. */
	layerAppearanceRevision = $state(0);
	dirty = $state(false);
	modified = $state(false);
	name = $state("Untitled");
	/** Absolute path of the active desktop project; null for unsaved tabs. */
	activeFilePath = $state<string | null>(null);
	/** Desktop-only preference, persisted in localStorage. */
	desktopAutosave = $state(readDesktopAutosave());

	projects = $state<ProjectTab[]>([]);
	activeProjectId = $state("");

	undoCount = $state(0);
	redoCount = $state(0);
	/** Workspace-wide number of undo steps retained per project. */
	historyLimit = $state(loadHistoryLimit());
	/** Increments only when undo/redo restores a document. */
	historyActionRevision = $state(0);

	#undo: HistoryEntry[] = [];
	#redo: HistoryEntry[] = [];
	#undoBytes = 0;
	#redoBytes = 0;
	/** Tools and slots to restore when the held temporary-tool modifier lifts. */
	#temporaryToolRestore: {
		tool: ToolId;
		leftTool: ToolId;
		rightTool: ToolId;
		activeToolSlot: "left" | "right";
		doubleTool: boolean;
	} | null = null;
	#states = new Map<string, ProjectSnapshot>();
	#clipboard: SelectionClipboard | null = null;
	#frameClipboard: FrameClipboard | null = null;
	#layerAnchorId: string | null = this.doc.layers[0].id;
	#frameAnchorId: string | null = this.doc.frames[0]!.id;
	#playbackSequence: number[] = [];
	#playbackCursor = -1;
	#playbackLoop = true;
	#audioPreviewToken = 0;

	constructor() {
		const id = uid("project");
		this.projects = [
			{
				id,
				name: this.name,
				dirty: this.dirty,
				modified: this.modified,
				sharedId: id,
			},
		];
		this.activeProjectId = id;
		this.#states.set(id, {
			doc: this.doc,
			activeLayerId: this.activeLayerId,
			activeFrame: this.activeFrame,
			activeTagId: null,
			activeReferenceId: null,
			activeSliceId: null,
			active3dObjectId: null,
			layerSelection: this.layerSelection,
			layerAnchorId: this.#layerAnchorId,
			frameSelection: this.frameSelection,
			frameAnchorId: this.#frameAnchorId,
			activeTilesetId: "",
			tileSelection: [0],
			zoom: this.zoom,
			panX: 0,
			panY: 0,
			rotation: 0,
			selection: null,
			undo: [],
			redo: [],
			undoBytes: 0,
			redoBytes: 0,
		});

		if (this.showTileset && this.show3dObjects) this.show3dObjects = false;
		const brush = activeBrushPreset();
		this.brushSize = Math.max(1, Math.min(64, brush.defaultSize));
		this.brushOpacity = Math.max(1, Math.min(100, brush.defaultOpacity));
	}

	get activeLayer(): Layer {
		return (
			this.doc.layers.find((layer) => layer.id === this.activeLayerId) ??
			this.doc.layers[this.doc.layers.length - 1]!
		);
	}

	get activeReference(): ReferenceImage | null {
		return (
			this.doc.references.find(
				(reference) => reference.id === this.activeReferenceId,
			) ?? null
		);
	}

	get activeSlice(): Slice | null {
		return (
			this.doc.slices?.find((slice) => slice.id === this.activeSliceId) ??
			null
		);
	}

	get activeSliceGeometry(): SliceGeometry | null {
		const slice = this.activeSlice;
		return slice ? sliceGeometryAt(slice, this.activeFrame) : null;
	}

	get slices(): Slice[] {
		return this.doc.slices ?? [];
	}

	get canDeleteSlice(): boolean {
		return this.tool === "slice" && this.activeSlice !== null;
	}

	sliceAtPoint(x: number, y: number): Slice | null {
		return findSliceAtPoint(this.doc.slices, x, y, this.activeFrame);
	}

	/** Replaces the crop area, clamping it to the current canvas. */
	setCropRect(rect: CropRect | null): void {
		if (!rect) {
			this.cropRect = null;
			return;
		}
		this.updateCropRect(rect);
	}

	/** Updates one or more crop bounds while keeping the rectangle on-canvas. */
	updateCropRect(patch: Partial<CropRect>): void {
		const docWidth = Math.max(1, this.doc.width);
		const docHeight = Math.max(1, this.doc.height);
		const base = this.cropRect ?? {
			x: 0,
			y: 0,
			width: docWidth,
			height: docHeight,
		};
		const hasX = patch.x !== undefined;
		const hasY = patch.y !== undefined;
		const hasWidth = patch.width !== undefined;
		const hasHeight = patch.height !== undefined;

		const whole = (value: number | undefined, fallback: number) =>
			value !== undefined && Number.isFinite(value) ? Math.round(value) : fallback;

		let x = whole(patch.x, base.x);
		let y = whole(patch.y, base.y);
		let width = whole(patch.width, base.width);
		let height = whole(patch.height, base.height);

		if (hasWidth && !hasX) {
			x = Math.max(0, Math.min(docWidth - 1, x));
			width = Math.max(1, Math.min(docWidth - x, width));
		} else {
			width = Math.max(1, Math.min(docWidth, width));
			x = Math.max(0, Math.min(docWidth - width, x));
		}
		if (hasHeight && !hasY) {
			y = Math.max(0, Math.min(docHeight - 1, y));
			height = Math.max(1, Math.min(docHeight - y, height));
		} else {
			height = Math.max(1, Math.min(docHeight, height));
			y = Math.max(0, Math.min(docHeight - height, y));
		}

		this.cropRect = { x, y, width, height };
	}

	clearCropSelection(): void {
		this.cropRect = null;
	}

	/** Crops the canvas to the current crop area and clears the selection. */
	applyCropSelection(): boolean {
		const rect = this.cropRect;
		if (!rect) return false;
		const changed = this.cropCanvasTo(
			rect.x,
			rect.y,
			rect.width,
			rect.height,
			"Crop canvas",
		);
		if (changed) this.cropRect = null;
		return changed;
	}

	/** The active layer when it is a tilemap layer, otherwise null. */
	get activeTilemapLayer(): Layer | null {
		return isTilemapLayer(this.activeLayer) ? this.activeLayer : null;
	}

	/** The active layer when it is an audio layer, otherwise null. */
	get activeAudioLayer(): Layer | null {
		const layer = this.activeLayer;
		return layer && isAudioLayer(layer) ? layer : null;
	}

	/** The active layer when it is a 3D layer, otherwise null. */
	get active3dLayer(): Layer | null {
		const layer = this.activeLayer;
		return layer && is3dLayer(layer) ? layer : null;
	}

	get active3dScene(): Scene3DData | null {
		return this.active3dLayer?.scene3d ?? null;
	}

	/** Base scene object for the current selection, or null. */
	get active3dObject(): SceneObject3D | null {
		const scene = this.active3dScene;
		if (!scene || !this.active3dObjectId) return null;
		return scene.objects.find((object) => object.id === this.active3dObjectId) ?? null;
	}

	/** Selection with the active frame's animated property keys applied. */
	get active3dResolvedObject(): SceneObject3D | null {
		const scene = this.active3dScene;
		const object = this.active3dObject;
		if (!scene || !object) return null;
		return resolveObject3d(scene, object, this.activeFrame);
	}

	get active3dResolvedScene() {
		const scene = this.active3dScene;
		return scene ? resolveScene3d(scene, this.activeFrame) : null;
	}

	select3dObject(id: string | null): void {
		const scene = this.active3dScene;
		this.active3dObjectId =
			id && scene?.objects.some((object) => object.id === id) ? id : null;
		this.hovered3dObjectId = null;
	}

	/** Tileset shown in the tileset panel. Active tilemap layers win. */
	get activeTileset(): Tileset | null {
		const layer = this.activeTilemapLayer;
		if (layer) {
			const tileset = layerTileset(this.doc, layer);
			if (tileset) return tileset;
		}
		return tilesetById(this.doc, this.activeTilesetId);
	}

	/** Grid geometry of the active tilemap layer, or null for paint layers. */
	get activeTileGeometry(): TileGeometry | null {
		const layer = this.activeTilemapLayer;
		const tileset = layer ? layerTileset(this.doc, layer) : null;
		if (!layer || !tileset) return null;
		return geometryFor(tileset, layer);
	}

	/** Current frame of the active tilemap layer, or null. */
	get activeTilemapGrid(): TilemapCel | null {
		const layer = this.activeTilemapLayer;
		if (!layer) return null;
		return layer.tilemaps?.[this.activeFrame] ?? null;
	}

	/** Workspace-visible tilesets for the active project. */
	get tilesets(): Tileset[] {
		return this.doc.tilesets ?? [];
	}

	/** Usage counts for the active tileset, used by the tile grid badges. */
	get activeTilesetUsage(): Map<number, number> {
		const tileset = this.activeTileset;
		if (!tileset) return new Map();
		return tilesetUsage(this.doc).get(tileset.id) ?? new Map();
	}

	get activeLayerDrawable(): boolean {
		const layer = this.activeLayer;
		return (
			!!layer &&
			!isGroupLayer(layer) &&
			!isAudioLayer(layer) &&
			!layer.locked &&
			layer.visible
		);
	}

	/** Audio layers in the active project, bottom-to-top. */
	get audioLayers(): Layer[] {
		return this.doc.layers.filter((layer) => isAudioLayer(layer));
	}

	get hasAudioLayers(): boolean {
		return this.audioLayers.length > 0;
	}

	get hasAudibleAudioLayers(): boolean {
		return this.audioLayers.some((layer) => isAudioLayerAudible(this.doc, layer));
	}

	/** The timeline's flattened, top-to-bottom layer list (groups expanded). */
	get timelineLayers(): LayerRow[] {
		return flattenLayersTopFirst(this.doc.layers);
	}

	/** True when deleting the selected layers would leave a drawable layer behind. */
	get canDeleteSelectedLayers(): boolean {
		const layers = this.doc.layers;
		const selected = new Set(this.layerSelection);
		if (!layers.some((layer) => selected.has(layer.id))) return false;
		return layers.some(
			(layer) => !isGroupLayer(layer) && !selected.has(layer.id),
		);
	}

	/** True when at least one selected layer belongs to a group. */
	get canOutdentSelectedLayers(): boolean {
		return this.layerSelection.some((id) => {
			const layer = this.doc.layers.find((item) => item.id === id);
			return !!layer?.parentId;
		});
	}

	/** True when at least one layer (including groups) is visible. */
	get anyLayerVisible(): boolean {
		return this.doc.layers.some((layer) => layer.visible);
	}

	/** True when at least one layer or group is not locked. */
	get anyLayerUnlocked(): boolean {
		return this.doc.layers.some((layer) => !layer.locked);
	}

	/** True when at least one drawable layer links its newly added cels. */
	get anyLayerContinuous(): boolean {
		return this.doc.layers.some(
			(layer) => !isGroupLayer(layer) && layer.continuous === true,
		);
	}

	/** Project palettes stored on the active document. */
	get palettes(): Palette[] {
		if (!this.doc.palettes || this.doc.palettes.length === 0) {
			const palette = createDefaultPalette();
			this.doc.palettes = [palette];
			this.doc.activePaletteId = palette.id;
		}
		return this.doc.palettes;
	}

	set palettes(value: Palette[]) {
		this.doc.palettes = value;
	}

	get activePaletteId(): string {
		const palettes = this.palettes;
		return palettes.some((palette) => palette.id === this.doc.activePaletteId)
			? this.doc.activePaletteId!
			: palettes[0]!.id;
	}

	set activePaletteId(value: string) {
		this.doc.activePaletteId = value;
	}

	/** Restricts color picking to the active palette and blocks palette edits. */
	get paletteLocked(): boolean {
		return this.doc.paletteLocked === true;
	}

	set paletteLocked(value: boolean) {
		if (value) this.doc.paletteLocked = true;
		else delete this.doc.paletteLocked;
	}

	get activePalette(): Palette {
		return (
			this.palettes.find((palette) => palette.id === this.activePaletteId) ??
			this.palettes[0]!
		);
	}

	/** Animation tags stored on the active document. */
	get tags(): AnimationTag[] {
		return this.doc.tags ?? [];
	}

	get activeTag(): AnimationTag | null {
		return this.activeTagId
			? (this.tags.find((tag) => tag.id === this.activeTagId) ?? null)
			: null;
	}

	/** The active palette can be edited while the palette is unlocked. */
	get paletteEditable(): boolean {
		return !this.paletteLocked;
	}

	/**
	 * The last remaining palette cannot be deleted while it is still the
	 * untouched default palette, since it would be recreated immediately.
	 */
	get canDeleteActivePalette(): boolean {
		if (this.paletteLocked) return false;
		if (this.palettes.length > 1) return true;
		return !isUnmodifiedDefaultPalette(this.activePalette);
	}

	/** The active document's color workflow (`rgba` when unset). */
	get colorMode(): ColorMode {
		return this.doc.colorMode === "indexed" ? "indexed" : "rgba";
	}

	/** True when the active document enforces the active palette. */
	get indexedMode(): boolean {
		return this.colorMode === "indexed";
	}

	/** Active workspace brush. */
	get activeBrush(): BrushPreset {
		return activeBrushPreset();
	}

	/** The footprint stamped at the current brush size. */
	get activeBrushMask(): PixelMask {
		return brushMaskFor(this.activeBrush, this.brushSize);
	}

	/** Longest side of the current footprint, for cursor previews. */
	get brushFootprintSize(): number {
		const mask = this.activeBrushMask;
		return Math.max(mask.width, mask.height);
	}

	/** Ink alpha in 0–255 for the paint pipeline. */
	get brushOpacityValue(): number {
		return Math.max(0, Math.min(255, Math.round(this.brushOpacity * 2.55)));
	}

	get activeDitherPattern(): DitherPattern {
		return activeDitherPatternPreset();
	}

	/** Whether live dither ink is enabled for a tool. */
	ditherEnabledFor(tool: ToolId): boolean {
		return usesDither(tool) && this.ditherEnabledByTool[tool] === true;
	}

	setDitherEnabled(tool: ToolId, enabled: boolean): void {
		if (!usesDither(tool)) return;
		this.ditherEnabledByTool = {
			...this.ditherEnabledByTool,
			[tool]: enabled,
		};
	}

	toggleDither(tool: ToolId = this.tool): void {
		this.setDitherEnabled(tool, !this.ditherEnabledFor(tool));
	}

	/** Snapshot object for one stroke/fill, or null when dither ink is off. */
	ditherSamplerFor(tool: ToolId): DitherSampler | null {
		if (!this.ditherEnabledFor(tool)) return null;
		return {
			pattern: this.activeDitherPattern,
			offsetX: Math.round(this.ditherOffsetX),
			offsetY: Math.round(this.ditherOffsetY),
			// Flood fill has no brush-local coordinate system; it is always
			// anchored to the artwork.
			align: tool === "fill" ? "canvas" : this.ditherAlign,
		};
	}

	setDitherOffset(x: number, y: number): void {
		if (Number.isFinite(x)) this.ditherOffsetX = Math.round(x);
		if (Number.isFinite(y)) this.ditherOffsetY = Math.round(y);
	}

	/**
	 * In indexed mode, snaps the whole active cel to the active palette. Used by
	 * tools that interpolate colors, such as the gradient tool.
	 */
	snapActiveCelToPalette(): boolean {
		if (!this.indexedMode) return false;
		const cel = this.activeLayer?.cels[this.activeFrame];
		if (!cel) return false;
		const next = snapPixelsToPalette(cel.pixels, this.activePalette.colors);
		if (next === cel.pixels) return false;
		cel.pixels.set(next);
		this.touch();
		return true;
	}

	/**
	 * In indexed mode, snaps a disk of the active cel to the active palette.
	 * Used by tools that synthesize colors, such as the blur tool.
	 */
	snapActiveCelRegionToPalette(
		centerX: number,
		centerY: number,
		radius: number,
	): boolean {
		if (!this.indexedMode) return false;
		const cel = this.activeLayer?.cels[this.activeFrame];
		if (!cel) return false;
		const width = this.doc.width;
		const height = this.doc.height;
		const full = celToCanvas(cel, width, height);
		const changed = snapRegionToPalette(
			full,
			width,
			height,
			centerX,
			centerY,
			radius,
			this.activePalette.colors,
		);
		if (!changed) return false;
		const x0 = Math.max(0, cel.x);
		const y0 = Math.max(0, cel.y);
		const x1 = Math.min(width, cel.x + cel.width);
		const y1 = Math.min(height, cel.y + cel.height);
		for (let y = y0; y < y1; y++) {
			const celRow = (y - cel.y) * cel.width + (x0 - cel.x);
			const fullRow = y * width + x0;
			for (let x = 0; x < x1 - x0; x++) {
				cel.pixels[celRow + x] = full[fullRow + x] ?? 0;
			}
		}
		this.touch();
		return true;
	}

	/** Selects a brush and optionally loads its saved size/opacity defaults. */
	selectBrush(id: string, applyDefaults = true): boolean {
		const preset = findBrush(id);
		if (!preset || !setActiveBrush(id)) return false;
		if (applyDefaults) {
			this.brushSize = Math.max(1, Math.min(64, preset.defaultSize));
			this.brushOpacity = Math.max(1, Math.min(100, preset.defaultOpacity));
		}
		return true;
	}

	setBrushSize(size: number): void {
		if (!Number.isFinite(size)) return;
		this.brushSize = Math.max(1, Math.min(64, Math.round(size)));
	}

	setBrushOpacity(opacity: number): void {
		if (!Number.isFinite(opacity)) return;
		this.brushOpacity = Math.max(1, Math.min(100, Math.round(opacity)));
	}

	/** Creates a custom brush from the current selection and selects it. */
	createBrushFromSelection(): BrushPreset | null {
		const mask = this.selection;
		if (!mask) return null;
		const preset = createBrushFromSelection(
			mask,
			this.doc.width,
			this.doc.height,
			`Selection brush ${brushLibrary.custom.length + 1}`,
		);
		if (preset) this.selectBrush(preset.id);
		return preset;
	}

	/** Imports a decoded image as a custom brush and selects it. */
	importBrushPixels(
		pixels: Uint32Array,
		width: number,
		height: number,
		name: string,
	): BrushPreset | null {
		const preset = createBrushFromImportedPixels(
			pixels,
			width,
			height,
			name,
		);
		if (preset) this.selectBrush(preset.id);
		return preset;
	}

	selectDitherPattern(id: string): boolean {
		return setActiveDitherPattern(id);
	}

	/** Opens the shared library on one tab, optionally editing an item. */
	openMaskLibrary(
		tab: "brush" | "pattern" = "brush",
		editId: string | null = null,
	): void {
		this.maskLibraryTab = tab;
		this.maskLibraryEditId = editId;
		this.maskLibraryOpen = true;
	}

	/**
	 * The inclusive palette range used by the Color Cycles dialog. Single-swatch
	 * or out-of-date values are widened to the nearest valid two-color span so
	 * the dialog always has a usable range.
	 */
	get paletteCycleRange(): PaletteCycleRange | null {
		const total = this.activePalette.colors.length;
		if (total < 2) return null;

		let start = clamp(
			Math.min(this.paletteCycleStart, this.paletteCycleEnd),
			0,
			total - 1,
		);
		let end = clamp(
			Math.max(this.paletteCycleStart, this.paletteCycleEnd),
			0,
			total - 1,
		);
		if (start === end) {
			if (end < total - 1) end++;
			else start--;
		}
		return { start, end };
	}

	get canUndo(): boolean {
		return this.undoCount > 0;
	}

	get canRedo(): boolean {
		return this.redoCount > 0;
	}

	/** Number of applied actions; also the index of the current history row. */
	get historyPosition(): number {
		return this.undoCount;
	}

	/** Applied plus redoable actions. */
	get historyTotal(): number {
		return this.undoCount + this.redoCount;
	}

	/** Approximate memory held by undo and redo snapshots, in bytes. */
	get historyBytes(): number {
		// The reactive counters invalidate this getter when history changes;
		// the byte totals themselves live outside the reactive graph.
		void this.undoCount;
		void this.redoCount;
		return this.#undoBytes + this.#redoBytes;
	}

	/** Bytes needed to store one single-cel pixel patch at the current size. */
	get historyStepBytes(): number {
		return this.doc.width * this.doc.height * 4;
	}

	/** Bytes needed for one full-document structural snapshot. */
	get historySnapshotBytes(): number {
		return (
			this.doc.width *
			this.doc.height *
			4 *
			Math.max(1, this.doc.frames.length) *
			Math.max(1, this.doc.layers.length)
		);
	}

	/**
	 * Changes the workspace-wide saved-step count, persists it, and trims the
	 * active project plus every inactive snapshot so the new limit applies
	 * immediately.
	 */
	setHistoryLimit(value: number): void {
		const next = Math.max(
			HISTORY_LIMIT_MIN,
			Math.min(HISTORY_LIMIT_MAX, Math.round(value)),
		);
		if (next === this.historyLimit) return;
		this.historyLimit = next;
		saveHistoryLimit(next);
		this.#trimHistory();
		// Duplicate views share one undo array, so trim and recount each unique
		// stack once instead of once per tab.
		const seen = new Set<HistoryEntry[]>();
		for (const snapshot of this.#states.values()) {
			if (seen.has(snapshot.undo)) continue;
			seen.add(snapshot.undo);
			while (snapshot.undo.length > next) {
				const removed = snapshot.undo.shift();
				if (!removed) break;
			}
			snapshot.undoBytes = snapshot.undo.reduce(
				(total, entry) => total + this.#entryBytes(entry),
				0,
			);
		}
		this.undoCount = this.#undo.length;
		this.redoCount = this.#redo.length;
	}

	/**
	 * Builds an export-ready document whose frames replay the retained history
	 * of the active animation frame. Does not modify the document or history.
	 */
	buildTimelapse(): TimelapseBuild {
		return buildTimelapseDoc(this.doc, this.#undo, this.activeFrame);
	}

	/**
	 * Linear list of history states for the history dialog: the oldest state
	 * first, then one row per applied action, then the redoable states.
	 */
	get historyRows(): HistoryRow[] {
		// Read the reactive counters so the row list refreshes after every push,
		// undo, redo, and project switch.
		const current = this.undoCount;
		const redoCount = this.redoCount;
		const undo = this.#undo;
		const redo = this.#redo;

		const rows: HistoryRow[] = [
			{
				id: "history-base",
				label: "Initial state",
				detail: "Earliest retained state",
				position: 0,
				cells: 0,
				current: current === 0,
				redoable: current !== 0,
			},
		];

		undo.forEach((entry, index) => {
			const position = index + 1;
			rows.push({
				id: entry.id,
				label: entry.label,
				detail: entry.detail ?? "",
				position,
				cells: entry.kind === "cels" ? entry.patches.length : 0,
				current: position === current,
				redoable: false,
			});
		});

		// The redo stack is last-in-first-out, so walk it backwards to show the
		// states in the order they would be restored.
		for (let index = redo.length - 1; index >= 0; index--) {
			const entry = redo[index]!;
			rows.push({
				id: entry.id,
				label: entry.label,
				detail: entry.detail ?? "",
				position: current + (redoCount - index),
				cells: entry.kind === "cels" ? entry.patches.length : 0,
				current: false,
				redoable: true,
			});
		}

		return rows;
	}

	get frameCount(): number {
		return this.doc.frames.length;
	}

	/** Selected frame indices in timeline order. */
	get selectedFrameIndices(): number[] {
		const selected = new Set(this.frameSelection);
		const indices: number[] = [];
		this.doc.frames.forEach((frame, index) => {
			if (selected.has(frame.id)) indices.push(index);
		});
		return indices;
	}

	get selectedFrameCount(): number {
		return this.selectedFrameIndices.length;
	}

	/** True when exactly one frame is selected (the Tweening requirement). */
	get singleFrameSelected(): boolean {
		return this.selectedFrameIndices.length === 1;
	}

	get selectedLayerCount(): number {
		return this.layerSelection.length;
	}

	/** Whether a layer row is part of the timeline selection. */
	isLayerSelected(id: string): boolean {
		return this.layerSelection.includes(id);
	}

	/** Playback order of the animation. */
	get animationMode(): AnimationMode {
		return normalizeAnimationMode(this.doc.animationMode);
	}

	/** Whether playback repeats after the sequence ends. */
	get animationLoop(): boolean {
		return this.doc.animationLoop !== false;
	}

	/**
	 * Frames included in the animation. A selected tag restricts playback and
	 * export to its range; otherwise a single selected frame means the whole
	 * timeline, and two or more selected frames restrict it to the selection.
	 */
	get animationFrameIndices(): number[] {
		const tag = this.activeTag;
		if (tag) {
			const last = this.doc.frames.length - 1;
			const from = Math.max(0, Math.min(last, tag.from));
			const to = Math.max(0, Math.min(last, tag.to));
			const frames: number[] = [];
			for (let index = from; index <= to; index++) frames.push(index);
			if (frames.length > 0) return frames;
		}
		const selected = this.selectedFrameIndices;
		if (selected.length >= 2) return selected;
		return this.doc.frames.map((_, index) => index);
	}

	/** Frame order the playback timer walks, including tag direction/repeat. */
	get animationSequence(): number[] {
		const tag = this.activeTag;
		if (tag) {
			const direction: TagDirection =
				tag.direction ??
				(this.animationMode === "backward" ? "reverse" : this.animationMode);
			const loop = tag.repeat ? false : this.animationLoop;
			const sequence = tagPlaybackSequence(
				this.animationFrameIndices,
				direction,
				loop,
			);
			return repeatTagSequence(sequence, tag.repeat);
		}
		return animationSequence(
			this.animationFrameIndices,
			this.animationMode,
			this.animationLoop,
		);
	}

	/** Frame order used by animation/video export (honors active tag direction/repeat). */
	get exportFrameIndices(): number[] {
		return this.activeTag ? this.animationSequence : this.animationFrameIndices;
	}

	/** Neighboring frames drawn as onion skins around the active frame. */
	get onionSkins(): {
		frame: number;
		direction: "previous" | "next";
		distance: number;
	}[] {
		if (!this.onionEnabled || this.playing || this.doc.frames.length <= 1) {
			return [];
		}

		const skins: {
			frame: number;
			direction: "previous" | "next";
			distance: number;
		}[] = [];
		const seen = new Set<number>([this.activeFrame]);
		const frameCount = this.doc.frames.length;

		const walk = (direction: "previous" | "next"): void => {
			if (direction === "previous" && !this.onionShowPrevious) return;
			if (direction === "next" && !this.onionShowNext) return;

			let index = this.activeFrame;
			for (let distance = 1; distance <= this.onionRange; distance++) {
				index =
					direction === "previous"
						? (index - 1 + frameCount) % frameCount
						: (index + 1) % frameCount;
				if (seen.has(index)) break;
				seen.add(index);
				skins.push({ frame: index, direction, distance });
			}
		};

		walk("previous");
		walk("next");
		return skins;
	}

	get hasSelection(): boolean {
		return this.selection !== null;
	}

	get canCopySelection(): boolean {
		if (this.activeTilemapLayer || this.active3dLayer) return false;
		return this.hasSelection;
	}

	get canPasteSelection(): boolean {
		if (this.activeTilemapLayer || this.active3dLayer) return false;
		return this.hasClipboard;
	}

	get canDeleteSelection(): boolean {
		if (this.activeTilemapLayer || this.active3dLayer) return false;
		return this.hasSelection;
	}

	get mirrorAxes(): MirrorAxis[] {
		const width = this.doc.width;
		const height = this.doc.height;
		const axes: MirrorAxis[] = [];

		// X axis mirrors across the horizontal axis; Y axis across the vertical axis.
		if (this.mirrorX) {
			axes.push({
				kind: "x",
				position: clamp(height / 2 + this.mirrorXOffset, 0, height),
			});
		}
		if (this.mirrorY) {
			axes.push({
				kind: "y",
				position: clamp(width / 2 + this.mirrorYOffset, 0, width),
			});
		}
		if (this.mirrorDiagonalDown) {
			axes.push({
				kind: "diagonal-down",
				position: clamp(
					(height - width) / 2 + this.mirrorDiagonalDownOffset,
					-width,
					height,
				),
			});
		}
		if (this.mirrorDiagonalUp) {
			axes.push({
				kind: "diagonal-up",
				position: clamp(
					(width + height) / 2 + this.mirrorDiagonalUpOffset,
					0,
					width + height,
				),
			});
		}

		return axes;
	}

	get radialSymmetry(): RadialSymmetry | null {
		if (!this.radialEnabled) return null;
		return {
			count: clamp(
				Math.round(this.radialCount),
				RADIAL_SYMMETRY_MIN,
				RADIAL_SYMMETRY_MAX,
			),
			centerX: clamp(
				this.doc.width / 2 + this.radialCenterX,
				0,
				this.doc.width,
			),
			centerY: clamp(
				this.doc.height / 2 + this.radialCenterY,
				0,
				this.doc.height,
			),
		};
	}

	get currentColor(): number {
		return packColor(this.#indexedHex(this.primaryColor), this.alpha);
	}

	get secondaryCurrentColor(): number {
		return packColor(this.#indexedHex(this.secondaryColor), this.secondaryAlpha);
	}

	/**
	 * Resolves a color slot to a paintable hex. Indexed documents snap to the
	 * active palette so no tool can introduce an off-palette color.
	 */
	#indexedHex(hex: string): string {
		if (!this.indexedMode) return hex;
		return snapHexToPalette(this.activePalette.colors, hex);
	}

	/** In indexed mode, snaps a pixel buffer to the active palette. */
	#indexedPixels(pixels: Uint32Array): Uint32Array {
		if (!this.indexedMode) return pixels;
		return snapPixelsToPalette(pixels, this.activePalette.colors);
	}

	get fitZoom(): number {
		const availableWidth = Math.max(0, this.viewport.w - 64);
		const availableHeight = Math.max(0, this.viewport.h - 112);
		const radians = (this.rotation * Math.PI) / 180;
		const cosine = Math.abs(Math.cos(radians));
		const sine = Math.abs(Math.sin(radians));
		const rotatedWidth = this.doc.width * cosine + this.doc.height * sine;
		const rotatedHeight = this.doc.width * sine + this.doc.height * cosine;
		const fit = Math.floor(
			Math.min(availableWidth / rotatedWidth, availableHeight / rotatedHeight),
		);
		return clamp(Number.isFinite(fit) ? fit : 1, MIN_ZOOM, MAX_ZOOM);
	}

	get effectiveZoom(): number {
		return this.zoom ?? this.fitZoom;
	}

	setTool(tool: ToolId): void {
		this.tool = tool;
		if (this.doubleToolEnabled) {
			// Keyboard and command-palette activation target the left (primary) slot.
			this.leftTool = tool;
			this.activeToolSlot = "left";
		}
		this.#syncActiveSlice();
	}

	/** Assigns a tool to the left mouse button and shows its options. */
	setLeftTool(tool: ToolId): void {
		this.tool = tool;
		this.leftTool = tool;
		this.activeToolSlot = "left";
		this.#syncActiveSlice();
	}

	/** Assigns a tool to the right mouse button and shows its options. */
	setRightTool(tool: ToolId): void {
		this.tool = tool;
		this.rightTool = tool;
		this.activeToolSlot = "right";
		this.#syncActiveSlice();
	}

	/** Slice selection and crop area only exist while their tool is active. */
	#syncActiveSlice(): void {
		if (this.tool !== "slice") this.activeSliceId = null;
		if (this.tool !== "crop") this.cropRect = null;
	}

	/** Whether one tool has an action bound to the Enter key right now. */
	toolHasEnterAction(tool: ToolId): boolean {
		return (
			(tool === "slice" && this.activeSlice !== null) ||
			(tool === "crop" && this.cropRect !== null)
		);
	}

	/** True when any active tool (or either slot in double tool mode) can act on Enter. */
	get hasEnterAction(): boolean {
		if (this.doubleToolEnabled) {
			return (
				this.toolHasEnterAction(this.leftTool) ||
				this.toolHasEnterAction(this.rightTool)
			);
		}
		return this.toolHasEnterAction(this.tool);
	}

	/**
	 * In double tool mode, two different active tools may both have an Enter
	 * action. Enter is intentionally ignored in that ambiguous case.
	 */
	get enterActionConflict(): boolean {
		if (!this.doubleToolEnabled || this.leftTool === this.rightTool) return false;
		return (
			this.toolHasEnterAction(this.leftTool) &&
			this.toolHasEnterAction(this.rightTool)
		);
	}

	#runToolEnterAction(tool: ToolId): boolean {
		if (tool === "slice" && this.activeSlice) {
			this.slicePropertiesOpen = true;
			return true;
		}
		if (tool === "crop" && this.cropRect) {
			this.applyCropSelection();
			return true;
		}
		return false;
	}

	/** Runs the active tool's Enter action, ignoring double-tool conflicts. */
	runEnterAction(): boolean {
		if (this.doubleToolEnabled) {
			const left = this.toolHasEnterAction(this.leftTool);
			const right = this.toolHasEnterAction(this.rightTool);
			if (this.leftTool !== this.rightTool && left && right) return false;
			if (left) return this.#runToolEnterAction(this.leftTool);
			if (right) return this.#runToolEnterAction(this.rightTool);
			return false;
		}
		return this.#runToolEnterAction(this.tool);
	}

	/** The tool that runs for a pointer button in the current mode. */
	toolForButton(button: 0 | 2): ToolId {
		if (!this.doubleToolEnabled) return this.tool;
		return button === 2 ? this.rightTool : this.leftTool;
	}

	/**
	 * The tool a pointer button would run without a held temporary-tool
	 * modifier. Selection gestures use this so Ctrl-click still subtracts
	 * or skews a selection instead of switching to Move.
	 */
	baseToolForButton(button: 0 | 2): ToolId {
		const restore = this.#temporaryToolRestore;
		if (!restore) return this.toolForButton(button);
		if (restore.doubleTool) {
			return button === 2 ? restore.rightTool : restore.leftTool;
		}
		return restore.tool;
	}

	/**
	 * Forces a tool while a modifier key is held. In double tool mode the left
	 * mouse button becomes the temporary tool while the right keeps its own.
	 * Returns false when another temporary tool already owns the modifier.
	 */
	beginTemporaryTool(tool: ToolId): boolean {
		if (this.#temporaryToolRestore || this.selectionTransformActive) return false;
		if (
			tool === "move" &&
			(isSelectionTool(this.tool) ||
				(this.doubleToolEnabled &&
					(isSelectionTool(this.leftTool) || isSelectionTool(this.rightTool))))
		) {
			return false;
		}
		this.#temporaryToolRestore = {
			tool: this.tool,
			leftTool: this.leftTool,
			rightTool: this.rightTool,
			activeToolSlot: this.activeToolSlot,
			doubleTool: this.doubleToolEnabled,
		};
		this.temporaryTool = tool;
		if (this.doubleToolEnabled) {
			this.leftTool = tool;
			if (this.activeToolSlot === "left") this.tool = tool;
		} else {
			this.tool = tool;
		}
		this.#syncActiveSlice();
		return true;
	}

	/** Restores the previously selected tool for this temporary tool. */
	endTemporaryTool(tool: ToolId): void {
		if (this.temporaryTool !== tool) return;
		this.#restoreTemporaryTool();
	}

	/** Drops a held temporary tool, e.g. when the window loses focus. */
	cancelTemporaryTools(): void {
		this.#restoreTemporaryTool();
	}

	#restoreTemporaryTool(): void {
		const restore = this.#temporaryToolRestore;
		if (!restore) return;
		const temporary = this.temporaryTool;
		this.#temporaryToolRestore = null;
		this.temporaryTool = null;
		if (this.doubleToolEnabled) {
			// Leave a slot alone if the user already assigned a different tool.
			if (temporary && this.leftTool === temporary) {
				this.leftTool = restore.leftTool;
			}
			if (temporary && this.rightTool === temporary) {
				this.rightTool = restore.rightTool;
			}
			this.activeToolSlot = restore.activeToolSlot;
			this.tool =
				this.activeToolSlot === "left" ? this.leftTool : this.rightTool;
		} else if (temporary && this.tool === temporary) {
			this.tool = restore.tool;
		}
		this.#syncActiveSlice();
	}

	/** Shows the tool options for the other mouse slot. */
	showOtherToolOptions(): void {
		if (!this.doubleToolEnabled) return;
		this.activeToolSlot = this.activeToolSlot === "left" ? "right" : "left";
		this.tool = this.activeToolSlot === "left" ? this.leftTool : this.rightTool;
		this.#syncActiveSlice();
	}

	toggleDoubleToolMode(): void {
		this.doubleToolEnabled = !this.doubleToolEnabled;
		if (this.doubleToolEnabled) {
			// Start both buttons from the current tool until the user changes one.
			this.leftTool = this.tool;
			this.rightTool = this.tool;
			this.activeToolSlot = "left";
		}
	}

	/** Moves the active tool slots off tools that the user hid in the strip. */
	ensureEnabledTool(): void {
		const fallback = toolLayout.firstEnabled();
		if (!fallback) return;
		if (!toolLayout.isEnabled(this.tool) && !isTilesetTool(this.tool) && !is3dTool(this.tool)) {
			this.tool = fallback;
		}
		if (!toolLayout.isEnabled(this.leftTool) && !isTilesetTool(this.leftTool) && !is3dTool(this.leftTool)) {
			this.leftTool = fallback;
		}
		if (!toolLayout.isEnabled(this.rightTool) && !isTilesetTool(this.rightTool) && !is3dTool(this.rightTool)) {
			this.rightTool = fallback;
		}
		if (this.doubleToolEnabled) {
			this.tool =
				this.activeToolSlot === "right" ? this.rightTool : this.leftTool;
		}
		this.#syncActiveSlice();
	}

	/** Whether the tool has a pixel-perfect option and it is enabled. */
	pixelPerfectFor(tool: ToolId): boolean {
		return usesPixelPerfect(tool) && !!this.pixelPerfectByTool[tool];
	}

	setPixelPerfect(tool: ToolId, enabled: boolean): void {
		if (!usesPixelPerfect(tool)) return;
		this.pixelPerfectByTool[tool] = enabled;
	}

	setSelection(mask: Uint8Array | null, keepFloating = false): void {
		if (!keepFloating && this.floating) this.commitFloatingSelection();
		this.selection = mask;
		this.selectionRevision++;
	}

	clearSelection(): void {
		if (this.floating) this.commitFloatingSelection();
		if (!this.selection) return;
		this.selection = null;
		this.selectionRevision++;
	}

	selectAll(): void {
		const mask = new Uint8Array(this.doc.width * this.doc.height);
		mask.fill(1);
		this.setSelection(mask);
	}

	/** Builds a clipboard-style snapshot of the current selection. */
	#captureSelection(): SelectionClipboard | null {
		const mask = this.selection;
		if (!mask) return null;

		const floating = this.floating;
		if (
			floating &&
			floating.layerId === this.activeLayer?.id &&
			floating.frame === this.activeFrame
		) {
			return {
				originX: floating.originX,
				originY: floating.originY,
				width: floating.width,
				height: floating.height,
				pixels: new Uint32Array(floating.pixels),
				mask: new Uint8Array(floating.mask),
			};
		}

		const cel = this.activeLayer?.cels[this.activeFrame];
		if (!cel) return null;

		const bounds = selectionBounds(mask, this.doc.width, this.doc.height);
		if (!bounds) return null;

		const pixels = new Uint32Array(bounds.width * bounds.height);
		const clipMask = new Uint8Array(bounds.width * bounds.height);

		for (let y = 0; y < bounds.height; y++) {
			const sourceY = bounds.y + y;
			const targetRow = y * bounds.width;
			for (let x = 0; x < bounds.width; x++) {
				const sourceX = bounds.x + x;
				const sourceIndex = sourceY * this.doc.width + sourceX;
				if (!mask[sourceIndex]) continue;
				clipMask[targetRow + x] = 1;

				const value = celPixelAt(cel, sourceX, sourceY);
				// Transparent pixels are ignored so they can never erase a
				// destination pixel when the content is applied.
				if (!isTransparent(value)) pixels[targetRow + x] = value;
			}
		}

		return {
			originX: bounds.x,
			originY: bounds.y,
			width: bounds.width,
			height: bounds.height,
			pixels,
			mask: clipMask,
		};
	}

	/** Copies the selected pixels of the active cel into the internal clipboard. */
	copySelection(): boolean {
		if (this.activeTilemapLayer || this.active3dLayer) return false;
		const data = this.#captureSelection();
		if (!data) return false;
		this.#clipboard = data;
		this.hasClipboard = true;
		return true;
	}

	/**
	 * Creates floating content from the current selection without changing the
	 * cel. The caller moves it and commits it when the drag ends.
	 */
	createFloatingSelection(): FloatingSelection | null {
		const layer = this.activeLayer;
		const cel = layer?.cels[this.activeFrame];
		if (!layer || !cel) return null;

		const data = this.#captureSelection();
		if (!data) return null;

		return {
			layerId: layer.id,
			frame: this.activeFrame,
			originX: data.originX,
			originY: data.originY,
			width: data.width,
			height: data.height,
			pixels: data.pixels,
			mask: data.mask,
			historyPushed: false,
		};
	}

	/**
	 * Captures the whole active cel as floating content for the Move tool. Unlike
	 * `createFloatingSelection` it ignores the current selection, so a drag moves
	 * every pixel on the canvas without requiring a marquee first. Returns null
	 * when the cel holds nothing but transparency.
	 */
	createFloatingCanvas(): FloatingSelection | null {
		const layer = this.activeLayer;
		const cel = layer?.cels[this.activeFrame];
		if (!layer || !cel) return null;

		if (!cel.pixels.some((value) => value >>> 24 !== 0)) return null;
		const mask = new Uint8Array(cel.width * cel.height);
		mask.fill(1);

		return {
			layerId: layer.id,
			frame: this.activeFrame,
			originX: cel.x,
			originY: cel.y,
			width: cel.width,
			height: cel.height,
			pixels: new Uint32Array(cel.pixels),
			mask,
			historyPushed: false,
		};
	}

	/**
	 * Starts moving an existing selection: pushes one history entry, removes the
	 * source pixels, and places the content in the floating layer.
	 */
	beginFloatingMove(
		floating: FloatingSelection,
		targetX: number,
		targetY: number,
		label = "Move selection",
	): boolean {
		const layer = this.doc.layers.find((item) => item.id === floating.layerId);
		const cel = layer?.cels[floating.frame];
		if (!layer) return false;

		this.pushHistoryCel(floating.layerId, floating.frame, label);

		if (cel) {
			const sourceX = floating.originX;
			const sourceY = floating.originY;
			for (let y = 0; y < floating.height; y++) {
				const pixelY = sourceY + y;
				if (pixelY < cel.y || pixelY >= cel.y + cel.height) continue;
				for (let x = 0; x < floating.width; x++) {
					if (!floating.mask[y * floating.width + x]) continue;
					const pixelX = sourceX + x;
					if (pixelX < cel.x || pixelX >= cel.x + cel.width) continue;
					cel.pixels[
						(pixelY - cel.y) * cel.width + (pixelX - cel.x)
					] = 0;
				}
			}
			tightenCelInPlace(cel);
		}

		floating.historyPushed = true;
		floating.originX = targetX;
		floating.originY = targetY;
		this.floating = floating;
		this.#syncFloatingMask();
		this.revision++;
		return true;
	}

	/** Moves the current floating content without applying it. */
	moveFloatingSelection(x: number, y: number): void {
		const floating = this.floating;
		if (!floating) return;
		floating.originX = x;
		floating.originY = y;
		this.#syncFloatingMask();
	}

	#syncFloatingMask(): void {
		const floating = this.floating;
		if (!floating) return;

		const width = this.doc.width;
		const height = this.doc.height;
		const mask = new Uint8Array(width * height);

		for (let y = 0; y < floating.height; y++) {
			const destY = floating.originY + y;
			if (destY < 0 || destY >= height) continue;
			for (let x = 0; x < floating.width; x++) {
				const destX = floating.originX + x;
				if (destX < 0 || destX >= width) continue;
				if (floating.mask[y * floating.width + x]) {
					mask[destY * width + destX] = 1;
				}
			}
		}

		this.selection = mask;
		this.selectionRevision++;
	}

	/**
	 * Applies floating content to its original layer and frame. Transparent
	 * floating pixels leave the destination untouched.
	 */
	commitFloatingSelection(): boolean {
		const floating = this.floating;
		if (!floating) return false;

		// Detach first so the history push below cannot re-enter this method.
		this.floating = null;

		const layer = this.doc.layers.find((item) => item.id === floating.layerId);
		if (!layer) {
			this.selectionRevision++;
			return false;
		}
		const cel = layer.cels[floating.frame] ?? null;
		// Pasted/transformed content may carry off-palette colors into an
		// indexed document; snap once so the destination stays palette-only.
		const pixels = this.#indexedPixels(floating.pixels);
		let changed = false;

		for (let y = 0; y < floating.height && !changed; y++) {
			const destY = floating.originY + y;
			for (let x = 0; x < floating.width; x++) {
				const value = pixels[y * floating.width + x]!;
				if (isTransparent(value)) continue;
				const destX = floating.originX + x;
				if (!cel || celPixelAt(cel, destX, destY) !== value) {
					changed = true;
					break;
				}
			}
		}

		if (changed) {
			if (!floating.historyPushed) {
				this.pushHistoryCel(
					floating.layerId,
					floating.frame,
					"Place selection",
				);
			}
			let minX = Infinity;
			let minY = Infinity;
			let maxX = -Infinity;
			let maxY = -Infinity;
			const include = (x: number, y: number) => {
				if (x < minX) minX = x;
				if (y < minY) minY = y;
				if (x > maxX) maxX = x;
				if (y > maxY) maxY = y;
			};
			if (cel) {
				const bounds = celContentBounds(cel);
				if (bounds) {
					include(bounds.x, bounds.y);
					include(
						bounds.x + bounds.width - 1,
						bounds.y + bounds.height - 1,
					);
				}
			}
			for (let y = 0; y < floating.height; y++) {
				const destY = floating.originY + y;
				for (let x = 0; x < floating.width; x++) {
					const value = pixels[y * floating.width + x]!;
					if (isTransparent(value)) continue;
					include(floating.originX + x, destY);
				}
			}
			if (maxX < minX || maxY < minY) {
				if (cel) tightenCelInPlace(cel);
				else layer.cels[floating.frame] = createEmptyCel();
			} else {
				const width = maxX - minX + 1;
				const height = maxY - minY + 1;
				const next = new Uint32Array(width * height);
				if (cel) {
					const x0 = Math.max(minX, cel.x);
					const y0 = Math.max(minY, cel.y);
					const x1 = Math.min(maxX + 1, cel.x + cel.width);
					const y1 = Math.min(maxY + 1, cel.y + cel.height);
					if (x1 > x0 && y1 > y0) {
						const copyWidth = x1 - x0;
						for (let y = y0; y < y1; y++) {
							const sourceStart =
								(y - cel.y) * cel.width + (x0 - cel.x);
							const targetStart = (y - minY) * width + (x0 - minX);
							next.set(
								cel.pixels.subarray(sourceStart, sourceStart + copyWidth),
								targetStart,
							);
						}
					}
				}
				for (let y = 0; y < floating.height; y++) {
					const destY = floating.originY + y;
					for (let x = 0; x < floating.width; x++) {
						const value = pixels[y * floating.width + x]!;
						if (isTransparent(value)) continue;
						const destX = floating.originX + x;
						next[(destY - minY) * width + (destX - minX)] = value;
					}
				}
				if (cel) {
					cel.pixels = next;
					cel.width = width;
					cel.height = height;
					cel.x = minX;
					cel.y = minY;
					tightenCelInPlace(cel);
				} else {
					const nextCel = createCel(next, width, height, minX, minY);
					tightenCelInPlace(nextCel);
					layer.cels[floating.frame] = nextCel;
				}
			}
			this.touch();
		}

		this.selectionRevision++;
		return changed;
	}

	/**
	 * Captures the current selection into floating content, clears its source
	 * pixels, and records one history entry. Used as the entry point for the
	 * selection's scale/rotate/flip/skew transform: the returned floating holds
	 * the untransformed source, and `setFloatingTransform` replaces it with the
	 * transformed buffer as the handle drag progresses.
	 */
	beginFloatingTransform(): FloatingSelection | null {
		const floating = this.createFloatingSelection();
		if (!floating) return null;
		this.beginFloatingMove(floating, floating.originX, floating.originY);
		return floating;
	}

	/**
	 * Replaces the floating content with a transformed buffer and refreshes the
	 * selection mask. The cel is not recomposited here (its source region is
	 * already cleared), so this only bumps the selection revision — not the
	 * pixel revision — keeping handle drags cheap.
	 */
	setFloatingTransform(
		floating: FloatingSelection,
		pixels: Uint32Array,
		mask: Uint8Array,
		originX: number,
		originY: number,
		width: number,
		height: number,
	): void {
		floating.pixels = pixels;
		floating.mask = mask;
		floating.originX = originX;
		floating.originY = originY;
		floating.width = width;
		floating.height = height;
		this.floating = floating;
		this.#syncFloatingMask();
	}

	/**
	 * Pastes the internal clipboard as floating content. It is not written into
	 * the cel until the user deselects or starts another selection.
	 */
	pasteSelection(): boolean {
		if (this.activeTilemapLayer || this.active3dLayer) return false;
		const clipboard = this.#clipboard;
		if (!clipboard) return false;

		const layer = this.activeLayer;
		if (!layer || layer.locked || !layer.visible) return false;

		if (this.floating) this.commitFloatingSelection();

		const targetBounds = selectionBounds(
			this.selection,
			this.doc.width,
			this.doc.height,
		);
		const targetX = targetBounds ? targetBounds.x : clipboard.originX;
		const targetY = targetBounds ? targetBounds.y : clipboard.originY;

		this.floating = {
			layerId: layer.id,
			frame: this.activeFrame,
			originX: targetX,
			originY: targetY,
			width: clipboard.width,
			height: clipboard.height,
			pixels: this.#indexedPixels(new Uint32Array(clipboard.pixels)),
			mask: new Uint8Array(clipboard.mask),
			historyPushed: false,
		};
		this.#syncFloatingMask();
		return true;
	}

	toggleMirror(kind: MirrorKind): void {
		if (kind === "x") {
			this.mirrorX = !this.mirrorX;
			if (!this.mirrorX) this.mirrorXOffset = 0;
		} else if (kind === "y") {
			this.mirrorY = !this.mirrorY;
			if (!this.mirrorY) this.mirrorYOffset = 0;
		} else if (kind === "diagonal-down") {
			this.mirrorDiagonalDown = !this.mirrorDiagonalDown;
			if (!this.mirrorDiagonalDown) this.mirrorDiagonalDownOffset = 0;
		} else {
			this.mirrorDiagonalUp = !this.mirrorDiagonalUp;
			if (!this.mirrorDiagonalUp) this.mirrorDiagonalUpOffset = 0;
		}
		// Mirror guides have their own overlay; the sprite pixels do not change.
	}

	toggleRadial(): void {
		this.radialEnabled = !this.radialEnabled;
		if (!this.radialEnabled) {
			// A disabled radial guide always restarts at the canvas center.
			this.radialCenterX = 0;
			this.radialCenterY = 0;
		}
	}

	setRadialCount(count: number): void {
		if (!Number.isFinite(count)) return;
		this.radialCount = clamp(
			Math.round(count),
			RADIAL_SYMMETRY_MIN,
			RADIAL_SYMMETRY_MAX,
		);
	}

	setRadialCenter(x: number, y: number): void {
		if (!Number.isFinite(x) || !Number.isFinite(y)) return;
		this.radialCenterX = clamp(x, 0, this.doc.width) - this.doc.width / 2;
		this.radialCenterY = clamp(y, 0, this.doc.height) - this.doc.height / 2;
	}

	setMirrorPosition(kind: MirrorKind, position: number): void {
		const width = this.doc.width;
		const height = this.doc.height;

		if (kind === "x") {
			this.mirrorXOffset = clamp(position, 0, height) - height / 2;
		} else if (kind === "y") {
			this.mirrorYOffset = clamp(position, 0, width) - width / 2;
		} else if (kind === "diagonal-down") {
			this.mirrorDiagonalDownOffset =
				clamp(position, -width, height) - (height - width) / 2;
		} else {
			this.mirrorDiagonalUpOffset =
				clamp(position, 0, width + height) - (width + height) / 2;
		}
	}

	/** Project-level ruler guides. */
	get guides(): Guide[] {
		return this.doc.guides ?? [];
	}

	/** Adds a guide at a half-pixel document coordinate. */
	addGuide(orientation: GuideOrientation, position: number): string | null {
		if (!Number.isFinite(position)) return null;
		if (this.guides.length >= MAX_GUIDES) return null;
		const limit = guideLimit(orientation, this.doc.width, this.doc.height);
		const snapped = snapGuidePosition(position);
		if (!isGuidePositionInBounds(orientation, snapped, this.doc.width, this.doc.height)) {
			return null;
		}
		this.pushHistory("Add ruler guide");
		const guide: Guide = {
			id: uid("guide"),
			orientation,
			position: clamp(snapped, 0, limit),
		};
		if (!this.doc.guides) this.doc.guides = [];
		this.doc.guides.push(guide);
		return guide.id;
	}

	/** Moves an existing guide in half-pixel steps. Guide moves are
	 * presentation-only and do not create history entries, matching the mirror
	 * guide behavior. */
	setGuidePosition(id: string, position: number): void {
		const guide = this.doc.guides?.find((item) => item.id === id);
		if (!guide || !Number.isFinite(position)) return;
		const limit = guideLimit(guide.orientation, this.doc.width, this.doc.height);
		const snapped = snapGuidePosition(clamp(position, 0, limit));
		if (guide.position === snapped) return;
		guide.position = snapped;
		this.dirty = true;
		this.modified = true;
	}

	removeGuide(id: string): void {
		const guides = this.doc.guides;
		const index = guides?.findIndex((guide) => guide.id === id) ?? -1;
		if (!guides || index < 0) return;
		this.pushHistory("Remove ruler guide");
		guides.splice(index, 1);
	}

	persistRulerSettings(): void {
		saveRulerSettings({ enabled: this.showRulers });
	}

	persistMouseGuideSettings(): void {
		saveMouseGuideSettings({ enabled: this.showMouseGuides });
	}

	persistShowSlices(): void {
		savePanelFlag(SHOW_SLICES_KEY, this.showSlices);
	}

	setPrimaryColor(hex: string): void {
		this.setColor("primary", hex);
	}

	setSecondaryColor(hex: string): void {
		this.setColor("secondary", hex);
	}

	setColor(slot: ColorSlot, hex: string): void {
		const normalized = normalizeHex(hex);
		if (!normalized) return;
		if (slot === "secondary") this.secondaryColor = normalized;
		else this.primaryColor = normalized;
	}

	setColorAlpha(slot: ColorSlot, alpha: number): void {
		if (!Number.isFinite(alpha)) return;
		const value = clamp(Math.round(alpha), 0, 255);
		if (slot === "secondary") this.secondaryAlpha = value;
		else this.alpha = value;
	}

	setColorFromPacked(value: number, slot: ColorSlot = "primary"): void {
		const { r, g, b, a } = unpackColor(value);
		if (a === 0) return;
		const picked = rgbToHex(r, g, b);
		const hex =
			this.paletteLocked || this.indexedMode
				? (nearestPaletteColor(this.activePalette.colors, picked) ?? picked)
				: picked;
		this.setColor(slot, hex);
		this.setColorAlpha(slot, a);
	}

	swapColors(): void {
		const primaryColor = this.primaryColor;
		const primaryAlpha = this.alpha;
		this.primaryColor = this.secondaryColor;
		this.alpha = this.secondaryAlpha;
		this.secondaryColor = primaryColor;
		this.secondaryAlpha = primaryAlpha;
	}

	/**
	 * Steps the primary color through the active palette, wrapping at the
	 * ends. Palette colors are opaque, so the alpha resets like a swatch click.
	 */
	stepPrimaryPaletteColor(direction: 1 | -1): void {
		const colors = this.activePalette.colors;
		if (colors.length === 0) return;
		const current = normalizeHex(this.primaryColor);
		const index = colors.findIndex(
			(color) => normalizeHex(color) === current,
		);
		const nextIndex =
			index < 0
				? direction > 0
					? 0
					: colors.length - 1
				: (index + direction + colors.length) % colors.length;
		const next = colors[nextIndex];
		if (!next) return;
		this.setColor("primary", next);
		this.setColorAlpha("primary", 255);
	}

	/** Locks color picking to the active palette and blocks palette edits. */
	togglePaletteLock(): void {
		const next = !this.paletteLocked;
		this.pushHistory(next ? "Lock palette" : "Unlock palette");
		this.paletteLocked = next;
	}

	/**
	 * Snaps a color slot to the nearest palette entry. Called when a picker is
	 * released (or an eyedropper click lands), not while the user is dragging.
	 */
	snapColorToPalette(slot: ColorSlot = "primary"): void {
		if (!this.paletteLocked) return;
		const current =
			slot === "secondary" ? this.secondaryColor : this.primaryColor;
		const nearest = nearestPaletteColor(
			this.activePalette.colors,
			current,
		);
		if (nearest && nearest !== current) this.setColor(slot, nearest);
	}

	/** Normalizes and stores the palette range used by the Color Cycles dialog. */
	setPaletteCycleRange(start: number, end: number): void {
		const total = this.activePalette.colors.length;
		if (total < 2) return;
		if (!Number.isFinite(start) || !Number.isFinite(end)) return;
		let lo = clamp(Math.round(start), 0, total - 1);
		let hi = clamp(Math.round(end), 0, total - 1);
		if (lo > hi) [lo, hi] = [hi, lo];
		if (lo === hi) {
			if (hi < total - 1) hi++;
			else lo--;
		}
		this.paletteCycleStart = lo;
		this.paletteCycleEnd = hi;
	}

	setPaletteCycleMs(value: number): void {
		if (!Number.isFinite(value)) return;
		this.paletteCycleMs = clamp(Math.round(value), 40, 2000);
	}

	setPaletteCycleDirection(direction: PaletteCycleDirection): void {
		this.paletteCycleDirection = direction;
	}

	/** Writes one cycle phase into the visible layers of the active frame. */
	bakePaletteCycle(
		shift: number,
		frames: readonly number[] = [this.activeFrame],
	): number {
		const range = this.paletteCycleRange;
		if (!range) return 0;
		const length = range.end - range.start + 1;
		const resolved = ((Math.round(shift) % length) + length) % length;
		const map = buildPaletteCycleMap(
			this.activePalette.colors,
			range,
			resolved,
		);
		if (!map) return 0;

		const targets = frames.filter(
			(index) => index >= 0 && index < this.doc.frames.length,
		);
		const layers = this.doc.layers.filter(
			(layer) => !isGroupLayer(layer) && !isAudioLayer(layer) && layer.visible,
		);
		if (targets.length === 0 || layers.length === 0) return 0;

		const patches: { layerId: string; frame: number }[] = [];
		for (const frame of targets) {
			for (const layer of layers) patches.push({ layerId: layer.id, frame });
		}
		this.pushHistoryCels(patches, "Bake color cycle");

		const seenCels = new Set<Cel>();
		for (const frame of targets) {
			for (const layer of layers) {
				const cel = layer.cels[frame];
				if (!cel || seenCels.has(cel)) continue;
				seenCels.add(cel);
				const next = remapPalettePixels(cel.pixels, map);
				if (next !== cel.pixels) cel.pixels = next;
			}
		}
		// Baking edits every visible layer of the affected frames, so this is a
		// structural-level pixel change (full recomposite + thumbnail refresh),
		// not a single-layer edit.
		this.structureRevision++;
		this.revision++;
		return targets.length;
	}

	/**
	 * Inserts one full palette-cycle pass as new frames after the active frame.
	 * Every frame gets its own rotated copy of the active frame's cels, plus the
	 * requested duration and tag, so PNG, spritesheet, and GIF export animate
	 * without needing to store cycling metadata. The generated frames become the
	 * current selection, which also makes them the animation range. Returns the
	 * inserted count.
	 */
	generatePaletteCycleAnimation(options: {
		steps: number;
		durationMs?: number;
		tag?: string;
	}): number {
		const range = this.paletteCycleRange;
		if (!range) return 0;
		const colors = this.activePalette.colors;
		const length = range.end - range.start + 1;
		const period = paletteCyclePeriod(length, this.paletteCycleDirection);
		if (period < 2) return 0;

		const count = clamp(Math.round(options.steps), 2, period);
		if (this.doc.frames.length + count > MAX_PROJECT_FRAMES) return 0;

		const sourceIndex = this.activeFrame;
		const insertAt = sourceIndex + 1;
		const duration = clamp(
			Math.round(options.durationMs ?? this.paletteCycleMs),
			MIN_FRAME_DURATION,
			MAX_FRAME_DURATION,
		);
		const tagName = options.tag?.trim().slice(0, MAX_TAG_NAME) || undefined;

		this.pushHistory("Generate color cycle");
		this.doc.tags = shiftTagsForInsert(this.tags, insertAt, count);
		if (tagName && this.tags.length < MAX_TAGS) {
			const generatedTag = createAnimationTag(
				{ name: tagName, from: insertAt, to: insertAt + count - 1 },
				this.tags.length,
			);
			this.doc.tags = [...this.tags, generatedTag];
		}

		const inserted: Frame[] = [];
		for (let step = 0; step < count; step++) {
			const frame: Frame = {
				id: uid("frame"),
				duration,
			};
			inserted.push(frame);
			const target = insertAt + step;
			const shift = paletteShiftForStep(
				step,
				length,
				this.paletteCycleDirection,
			);
			const map = buildPaletteCycleMap(colors, range, shift);

			this.doc.frames.splice(target, 0, frame);
			for (const layer of this.doc.layers) {
				if (isGroupLayer(layer)) continue;
				if (isAudioLayer(layer)) {
					layer.cels.splice(target, 0, null);
					continue;
				}
				const source = layer.cels[sourceIndex];
				if (!source) {
					layer.cels.splice(target, 0, createEmptyCel());
					continue;
				}
				const pixels = map
					? remapPalettePixels(source.pixels, map)
					: new Uint32Array(source.pixels);
				layer.cels.splice(
					target,
					0,
					createCel(
						pixels,
						source.width,
						source.height,
						source.x,
						source.y,
					),
				);
			}
		}

		this.activeTagId = null;
		this.activeFrame = insertAt;
		this.frameSelection = inserted.map((frame) => frame.id);
		this.#frameAnchorId = inserted[0]!.id;
		this.structureRevision++;
		this.revision++;
		return count;
	}

	/**
	 * Appends a generated ramp to the active palette. Existing colors are
	 * skipped, the sort mode resets to the add/import order so the ramp stays
	 * contiguous, and the palette can optionally be locked afterwards.
	 */
	addPaletteRamp(colors: string[], lockAfter = false): number {
		const palette = this.activePalette;
		if (!this.paletteEditable) return 0;

		const next = [...(palette.originalColors ?? palette.colors)];
		let added = 0;
		for (const color of colors) {
			const normalized = normalizeHex(color);
			if (!normalized) continue;
			if (next.includes(normalized)) continue;
			if (next.length >= MAX_PALETTE_COLORS) break;
			next.push(normalized);
			added++;
		}

		if (added === 0 && !lockAfter) return 0;
		this.pushHistory("Add palette ramp");
		if (added > 0) {
			palette.originalColors = next;
			palette.colors = [...next];
			palette.sortMode = "original";
		}
		if (lockAfter) this.paletteLocked = true;
		return added;
	}

	#nextPaletteName(): string {
		const names = new Set(this.palettes.map((palette) => palette.name.toLowerCase()));
		let index = 1;
		while (names.has(`palette ${index}`)) index++;
		return `Palette ${index}`;
	}

	selectPalette(id: string): void {
		if (!this.palettes.some((palette) => palette.id === id)) return;
		if (this.activePaletteId === id) return;
		this.pushHistory("Select palette");
		this.activePaletteId = id;
		// Indexed documents must always resolve against the active palette.
		this.#enforceIndexedPalette();
	}

	createPalette(): string {
		const palette: Palette = {
			id: uid("palette"),
			name: this.#nextPaletteName(),
			colors: [],
			originalColors: [],
			sortMode: "original",
		};
		this.pushHistory("Create palette");
		this.palettes.push(palette);
		this.activePaletteId = palette.id;
		return palette.id;
	}

	deletePalette(id: string): void {
		const index = this.palettes.findIndex((palette) => palette.id === id);
		if (index < 0) return;
		if (this.paletteLocked) return;
		const palette = this.palettes[index]!;
		if (this.palettes.length === 1 && isUnmodifiedDefaultPalette(palette)) {
			return;
		}

		const wasActive = this.activePaletteId === id;
		this.pushHistory("Delete palette");
		this.palettes.splice(index, 1);
		if (this.palettes.length === 0) {
			const fallback = createDefaultPalette();
			this.palettes.push(fallback);
			this.activePaletteId = fallback.id;
		} else if (wasActive) {
			this.activePaletteId = this.palettes[
				Math.min(index, this.palettes.length - 1)
			]!.id;
		}
		if (wasActive) this.#enforceIndexedPalette();
	}

	renamePalette(id: string, name: string): void {
		const palette = this.palettes.find((item) => item.id === id);
		if (!palette || this.paletteLocked) return;
		const trimmed = name.trim().slice(0, 40);
		if (!trimmed || trimmed === palette.name) return;
		this.pushHistory("Rename palette");
		palette.name = trimmed;
	}

	/**
	 * Appends a color to the active palette. Duplicates are allowed (the palette
	 * tools can remove them). Returns false when the palette is locked or full.
	 */
	addPaletteColor(color: string = this.primaryColor): boolean {
		if (this.paletteLocked) return false;
		const normalized = normalizeHex(color);
		if (!normalized) return false;

		const palette = this.activePalette;
		if (palette.colors.length >= MAX_PALETTE_COLORS) return false;

		this.pushHistory("Add palette color");
		palette.colors.push(normalized);
		if (palette.originalColors) {
			palette.originalColors.push(normalized);
		} else {
			palette.originalColors = [...palette.colors];
		}
		if (palette.sortMode && palette.sortMode !== "original") {
			palette.colors = sortPaletteColors(
				palette.originalColors,
				palette.sortMode,
			);
		}
		return true;
	}

	removePaletteColor(index: number): void {
		const palette = this.activePalette;
		if (!this.paletteEditable) return;
		if (index < 0 || index >= palette.colors.length) return;
		this.#removePaletteColorAt(palette, index);
	}

	removeLastPaletteColor(): void {
		const palette = this.activePalette;
		if (!this.paletteEditable || palette.colors.length === 0) return;
		this.#removePaletteColorAt(palette, palette.colors.length - 1);
	}

	/**
	 * Moves a palette swatch into a new gap. A manual arrangement becomes the
	 * palette's original order and clears any active sort mode.
	 */
	movePaletteColor(from: number, insertAt: number): boolean {
		const palette = this.activePalette;
		if (!this.paletteEditable) return false;

		const colors = reorderPaletteColor(palette.colors, from, insertAt);
		if (colors.every((color, index) => color === palette.colors[index])) {
			return false;
		}

		this.pushHistory("Reorder palette colors");
		palette.colors = colors;
		palette.originalColors = [...colors];
		palette.sortMode = "original";
		return true;
	}

	#removePaletteColorAt(palette: Palette, index: number): void {
		if (index < 0 || index >= palette.colors.length) return;
		this.pushHistory("Remove palette color");
		const [removed] = palette.colors.splice(index, 1);
		if (removed === undefined) return;

		const originalColors = palette.originalColors ?? [...palette.colors];
		const originalIndex = originalColors.indexOf(removed);
		if (originalIndex >= 0) originalColors.splice(originalIndex, 1);
		palette.originalColors = originalColors;

		if (palette.sortMode && palette.sortMode !== "original") {
			palette.colors = sortPaletteColors(originalColors, palette.sortMode);
		}
		// The removed color may still be painted on the canvas in indexed mode.
		this.#enforceIndexedPalette();
	}

	/** Sorts a palette without losing its original add/import order. */
	sortPalette(id: string, mode: PaletteSortMode): void {
		const palette = this.palettes.find((item) => item.id === id);
		if (!palette || this.paletteLocked) return;
		if ((palette.sortMode ?? "original") === mode) return;

		const original = palette.originalColors ?? palette.colors;
		this.pushHistory("Sort palette");
		palette.originalColors = [...original];
		palette.colors = sortPaletteColors(original, mode);
		palette.sortMode = mode;
	}

	/** Removes duplicate colors from a palette and its original order. */
	dedupePalette(id: string): void {
		const palette = this.palettes.find((item) => item.id === id);
		if (!palette || this.paletteLocked) return;

		const colors = [...new Set(palette.colors)];
		const originalColors = [
			...new Set(palette.originalColors ?? palette.colors),
		];
		const unchanged =
			colors.length === palette.colors.length &&
			originalColors.length ===
				(palette.originalColors?.length ?? palette.colors.length);
		if (unchanged) return;

		this.pushHistory("Remove duplicate palette colors");
		palette.originalColors = originalColors;
		palette.colors =
			palette.sortMode && palette.sortMode !== "original"
				? sortPaletteColors(originalColors, palette.sortMode)
				: colors;
	}

	/** Measures palette usage against every layer of the active document. */
	analyzePaletteCoverage(colors: readonly string[] = this.activePalette.colors) {
		return analyzePaletteCoverage(this.doc, colors);
	}

	/**
	 * Removes palette entries that no layer uses in any frame. Locked palettes
	 * are never touched. Returns the number of removed colors.
	 */
	removeUnusedPaletteColors(): number {
		const palette = this.activePalette;
		if (!this.paletteEditable) return 0;

		const unused = unusedPaletteColors(this.doc, palette.colors);
		if (unused.length === 0) return 0;
		this.pushHistory("Remove unused palette colors");
		const removed = new Set(unused);
		const originalColors = (palette.originalColors ?? palette.colors).filter(
			(color) => !removed.has(color),
		);
		palette.originalColors = originalColors;
		palette.colors =
			palette.sortMode && palette.sortMode !== "original"
				? sortPaletteColors(originalColors, palette.sortMode)
				: palette.colors.filter((color) => !removed.has(color));
		return unused.length;
	}

	/** Adds an imported palette, makes it active, and returns its id. */
	importPalette(name: string, colors: string[]): string | null {
		const unique: string[] = [];
		for (const color of colors) {
			const normalized = normalizeHex(color);
			if (!normalized || unique.includes(normalized)) continue;
			unique.push(normalized);
			if (unique.length >= MAX_PALETTE_COLORS) break;
		}
		if (unique.length === 0) return null;

		const baseName = (name.trim() || "Imported palette").slice(0, 40);
		const usedNames = new Set(this.palettes.map((palette) => palette.name.toLowerCase()));
		let paletteName = baseName;
		let suffixIndex = 2;
		while (usedNames.has(paletteName.toLowerCase())) {
			const suffix = ` (${suffixIndex})`;
			paletteName = `${baseName.slice(0, Math.max(1, 40 - suffix.length))}${suffix}`;
			suffixIndex++;
		}

		const palette: Palette = {
			id: uid("palette"),
			name: paletteName,
			colors: unique,
			originalColors: [...unique],
			sortMode: "original",
		};
		this.pushHistory("Import palette");
		this.palettes.push(palette);
		this.activePaletteId = palette.id;
		this.#enforceIndexedPalette();
		return palette.id;
	}

	/**
	 * Switches the document between RGBA and indexed color. Both directions are
	 * undoable. Converting to indexed records history first, then snaps every
	 * normal-layer cel to the active palette; converting back keeps the pixels.
	 */
	setColorMode(mode: ColorMode): boolean {
		if (mode !== "indexed" && mode !== "rgba") return false;
		if (mode === this.colorMode) return false;

		if (mode === "indexed") {
			this.pushHistory("Switch to indexed color");
			this.doc.colorMode = "indexed";
			snapDocToPalette(this.doc, this.activePalette.colors);
			this.#snapTilesetsToPalette();
		} else {
			this.pushHistory("Switch to RGBA color");
			this.doc.colorMode = "rgba";
		}

		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return true;
	}

	/**
	 * Snaps existing artwork to the active palette when the document is indexed.
	 * Used after palette edits that can orphan canvas colors (removing a swatch,
	 * switching or importing a palette). Palette changes record their own history
	 * entry, so this pixel conversion is part of that same undo step.
	 * Returns the number of changed pixels.
	 */
	#enforceIndexedPalette(): number {
		if (!this.indexedMode) return 0;
		let changed = snapDocToPalette(this.doc, this.activePalette.colors);
		changed += this.#snapTilesetsToPalette();
		if (changed > 0) {
			this.structureRevision++;
			this.revision++;
			this.dirty = true;
			this.modified = true;
		}
		return changed;
	}

	/** Snaps every tileset tile image to the active palette (indexed mode). */
	#snapTilesetsToPalette(): number {
		if (!this.indexedMode) return 0;
		let changed = 0;
		for (const tileset of this.tilesets) {
			for (const tile of tileset.tiles) {
				const snapped = snapPixelsToPalette(
					tile.pixels,
					this.activePalette.colors,
				);
				if (snapped !== tile.pixels) {
					tile.pixels = snapped;
					changed++;
				}
			}
		}
		if (changed > 0) {
			for (const layer of this.doc.layers) {
				if (isTilemapLayer(layer)) this.refreshTilemapLayer(layer.id);
			}
		}
		return changed;
	}

	/** Active workspace theme mode, backed by the preferences store. */
	get theme(): ThemeMode {
		return preferences.themeMode;
	}

	set theme(value: ThemeMode) {
		preferences.setThemeMode(value);
	}

	/** True when the resolved theme (light, dark, or custom) is dark. */
	get darkTheme(): boolean {
		return preferences.darkTheme;
	}

	/** Reactive fingerprint used by canvas overlays to follow custom themes. */
	get themeSignature(): string {
		return preferences.themeSignature;
	}

	toggleTheme(): void {
		preferences.setThemeMode(preferences.darkTheme ? "light" : "dark");
	}

	zoomIn(): void {
		this.zoom = clamp(this.effectiveZoom + 1, MIN_ZOOM, MAX_ZOOM);
	}

	zoomOut(): void {
		this.zoom = clamp(this.effectiveZoom - 1, MIN_ZOOM, MAX_ZOOM);
	}

	/** Sets an exact zoom factor, used by the number-key zoom shortcuts. */
	setZoomLevel(level: number): void {
		if (!Number.isFinite(level)) return;
		this.zoom = clamp(Math.round(level), MIN_ZOOM, MAX_ZOOM);
	}

	setGridWidth(size: number): void {
		this.gridWidth = normalizeGridSize(size, this.gridWidth);
	}

	setGridHeight(size: number): void {
		this.gridHeight = normalizeGridSize(size, this.gridHeight);
	}

	/** Set both directions at once; used by the pill's square presets. */
	setGridSize(size: number): void {
		const next = normalizeGridSize(size, this.gridWidth);
		this.gridWidth = next;
		this.gridHeight = next;
	}

	setGridOffsetX(offset: number): void {
		this.gridOffsetX = normalizeGridOffset(offset, this.gridOffsetX);
	}

	setGridOffsetY(offset: number): void {
		this.gridOffsetY = normalizeGridOffset(offset, this.gridOffsetY);
	}

	setGridColor(color: string): void {
		this.gridColor = normalizeGridColor(color, this.gridColor);
	}

	setGridAlpha(alpha: number): void {
		this.gridAlpha = normalizeGridAlpha(alpha, this.gridAlpha);
	}

	setPixelGridColor(color: string): void {
		this.pixelGridColor = normalizeGridColor(color, this.pixelGridColor);
	}

	setPixelGridAlpha(alpha: number): void {
		this.pixelGridAlpha = normalizeGridAlpha(alpha, this.pixelGridAlpha);
	}

	gridSnapshot(): GridSettings {
		return {
			enabled: this.showGrid,
			pixelEnabled: this.showPixelGrid,
			gridColor: this.gridColor,
			gridAlpha: this.gridAlpha,
			pixelGridColor: this.pixelGridColor,
			pixelGridAlpha: this.pixelGridAlpha,
			mode: this.gridMode,
			width: this.gridWidth,
			height: this.gridHeight,
			offsetX: this.gridOffsetX,
			offsetY: this.gridOffsetY,
			hexOrientation: this.gridHexOrientation,
		};
	}

	persistGridSettings(): void {
		saveGridSettings(this.gridSnapshot());
	}

	resetGridSettings(): void {
		this.showGrid = DEFAULT_GRID_SETTINGS.enabled;
		this.showPixelGrid = DEFAULT_GRID_SETTINGS.pixelEnabled;
		this.gridColor = DEFAULT_GRID_SETTINGS.gridColor;
		this.gridAlpha = DEFAULT_GRID_SETTINGS.gridAlpha;
		this.pixelGridColor = DEFAULT_GRID_SETTINGS.pixelGridColor;
		this.pixelGridAlpha = DEFAULT_GRID_SETTINGS.pixelGridAlpha;
		this.gridMode = DEFAULT_GRID_SETTINGS.mode;
		this.gridWidth = DEFAULT_GRID_SETTINGS.width;
		this.gridHeight = DEFAULT_GRID_SETTINGS.height;
		this.gridOffsetX = DEFAULT_GRID_SETTINGS.offsetX;
		this.gridOffsetY = DEFAULT_GRID_SETTINGS.offsetY;
		this.gridHexOrientation = DEFAULT_GRID_SETTINGS.hexOrientation;
	}

	setTextContent(value: string): void {
		this.textContent = value.replace(/\r\n?/g, "\n").slice(0, TEXT_MAX_LENGTH);
	}

	setTextFont(id: string): void {
		this.textFontId = id || DEFAULT_TEXT_FONT_ID;
	}

	setTextSize(value: number): void {
		this.textFontSize = normalizeTextSize(value, this.textFontSize);
	}

	setTextLineHeight(value: number): void {
		this.textLineHeight = normalizeTextLineHeight(value, this.textLineHeight);
	}

	persistTextSettings(): void {
		saveTextSettings({
			content: this.textContent,
			fontId: this.textFontId,
			fontSize: this.textFontSize,
			lineHeight: this.textLineHeight,
			antialias: this.textAntialias,
		});
	}

	setRotation(degrees: number): void {
		if (!Number.isFinite(degrees)) return;
		const snapped = Math.round(degrees / 15) * 15;
		this.rotation = clamp(snapped, -180, 180);
	}

	rotateBy(degrees: number): void {
		if (!Number.isFinite(degrees)) return;
		this.rotation = clamp(this.rotation + degrees, -180, 180);
	}

	fitToWindow(): void {
		this.zoom = null;
		this.panX = 0;
		this.panY = 0;
	}

	touch(): void {
		this.revision++;
		this.dirty = true;
		this.modified = true;
		// Editing a linked cel writes through to every frame in its link set, so
		// those thumbnails and composite caches must refresh too (including
		// non-adjacent explicit link groups).
		const layer = this.doc.layers.find((item) => item.id === this.activeLayerId);
		const cel = layer?.cels[this.activeFrame] ?? null;
		if (layer && cel && isCelLinked(layer, cel)) {
			this.structureRevision++;
		}
	}

	#autosaveRecord(
		id: string,
		doc: PixelDoc,
		name: string,
		activeFrame: number,
		activeLayerId: string,
		active: boolean,
		position: number,
		filePath?: string | null,
	): AutosaveRecord | null {
		try {
			return {
				id,
				name,
				bytes: serializeProject(
					doc,
					name,
					activeFrame,
					activeLayerId,
				),
				active,
				position,
				savedAt: Date.now(),
				...(filePath ? { filePath } : {}),
			};
		} catch {
			// Documents that are too large for the project format remain fully
			// editable; they simply cannot be written to the recovery store.
			return null;
		}
	}

	#autosaveActiveProject(active: boolean): AutosaveRecord | null {
		if (!this.dirty) return null;
		const record = this.#autosaveRecord(
			this.#activeSharedId(),
			this.doc,
			this.name,
			this.activeFrame,
			this.activeLayerId,
			active,
			Math.max(
				0,
				this.projects.findIndex(
					(project) =>
						this.#sharedIdOf(project) === this.#activeSharedId(),
				),
			),
			this.activeFilePath,
		);
		if (record) void writeAutosave(record);
		return record;
	}

	/**
	 * Mirrors a recovery snapshot into the project file when the desktop app is
	 * running with autosave enabled. The browser never writes project files on
	 * its own, so this stays opt-in and desktop-only.
	 */
	#writeDesktopAutosave(record: AutosaveRecord | null): void {
		const api = desktopApi();
		const filePath = this.activeFilePath;
		if (!record || !api || !filePath || !this.desktopAutosave) return;
		const sharedId = this.#activeSharedId();
		const projectName = this.name;
		const revision = this.revision;
		const structureRevision = this.structureRevision;
		void api
			.writeProjectFile(filePath, record.bytes, this.name, false)
			.then((result) => {
				if (!result.ok) return;
				if (this.#activeSharedId() !== sharedId) return;
				if (
					this.revision !== revision ||
					this.structureRevision !== structureRevision ||
					this.name !== projectName ||
					this.activeFilePath !== filePath ||
					!this.dirty
				) {
					return;
				}
				this.markSaved();
			})
			.catch(() => {
				// Disk autosave is best-effort; explicit Save reports its errors.
			});
	}

	/**
	 * Writes a recovery snapshot for the active project. Autosaves are kept in
	 * IndexedDB so unsaved tabs survive a crash or reload.
	 */
	autosaveNow(): void {
		const record = this.#autosaveActiveProject(true);
		this.#writeDesktopAutosave(record);
		if (record) {
			this.#writeLastProject(
				record.name,
				record.bytes,
				record.filePath ?? null,
			);
		}
	}

	/**
	 * Writes a snapshot for every dirty tab, including inactive ones. Used after
	 * restoring a workspace so a second crash cannot drop the other tabs.
	 */
	autosaveAll(): void {
		const record = this.#autosaveActiveProject(true);
		this.#writeDesktopAutosave(record);
		const written = new Set<string>([this.#activeSharedId()]);
		for (const project of this.projects) {
			if (project.id === this.activeProjectId) continue;
			const sharedId = this.#sharedIdOf(project);
			if (written.has(sharedId)) continue;
			written.add(sharedId);
			const snapshot = this.#states.get(project.id);
			if (!snapshot || !project.dirty) continue;
			const record = this.#autosaveRecord(
				sharedId,
				snapshot.doc,
				project.name,
				snapshot.activeFrame,
				snapshot.activeLayerId,
				false,
				Math.max(
					0,
					this.projects.findIndex(
						(item) => this.#sharedIdOf(item) === sharedId,
					),
				),
				project.filePath,
			);
			if (record) void writeAutosave(record);
		}
	}

	#entryBytes(entry: HistoryEntry): number {
		if (entry.kind === "cels") {
			let bytes = 0;
			for (const patch of entry.patches) {
				bytes += patch.cel?.pixels.byteLength ?? 0;
			}
			return bytes;
		}
		let bytes = celDocumentBytes(entry.doc);
		for (const tileset of entry.doc.tilesets ?? []) {
			bytes += tileset.tileWidth * tileset.tileHeight * 4 * tileset.tiles.length;
		}
		for (const layer of entry.doc.layers) {
			for (const grid of layer.tilemaps ?? []) {
				bytes += grid.cells.byteLength + (grid.transforms?.byteLength ?? 0);
			}
		}
		return bytes;
	}

	/** Pushes a labeled entry and clears the redo stack. */
	#recordHistory(entry: HistoryEntry): void {
		this.#undo.push(entry);
		this.#undoBytes += this.#entryBytes(entry);
		this.#trimHistory();
		this.#redo = [];
		this.#redoBytes = 0;
		this.undoCount = this.#undo.length;
		this.redoCount = 0;
		this.dirty = true;
		this.modified = true;
	}

	/** Human-readable context for a cel patch, shown in the history dialog. */
	#celDetail(patches: readonly CelPatch[]): string {
		if (patches.length === 0) return "";
		const frames = new Set(patches.map((patch) => patch.frame));
		const layerIds = new Set(patches.map((patch) => patch.layerId));
		const first = patches[0]!;

		if (layerIds.size === 1) {
			const layer = this.doc.layers.find((item) => item.id === first.layerId);
			const name = layer?.name ?? "Layer";
			return frames.size === 1
				? `${name} · Frame ${first.frame + 1}`
				: `${name} · ${frames.size} frames`;
		}
		if (frames.size === 1) {
			return `${layerIds.size} layers · Frame ${first.frame + 1}`;
		}
		return `${patches.length} cels`;
	}

	/** Records a full document snapshot. Used for structural edits. */
	pushHistory(label = "Edit document"): void {
		// Any new edit implicitly applies content that is still floating.
		if (this.floating) this.commitFloatingSelection();
		this.#recordHistory({
			kind: "full",
			doc: cloneDoc(this.doc),
			id: uid("history"),
			label,
		});
	}

	/**
	 * Records only the active cel before a pixel edit. This is the hot path for
	 * drawing, so it must not clone every layer and frame in the document.
	 */
	pushHistoryCel(
		layerId: string = this.activeLayerId,
		frame: number = this.activeFrame,
		label = "Pixel edit",
	): void {
		if (this.floating) this.commitFloatingSelection();
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer) return;
		const cel = layer.cels[frame] ?? null;
		const patches: CelPatch[] = [
			{ layerId, frame, cel: cel ? cloneCel(cel) : null },
		];
		this.#recordHistory({
			kind: "cels",
			patches,
			id: uid("history"),
			label,
			detail: this.#celDetail(patches),
		});
	}

	/** Records several cels at once (for example, clearing a whole frame). */
	pushHistoryCels(
		patches: { layerId: string; frame: number }[],
		label = "Pixel edit",
	): void {
		if (this.floating) this.commitFloatingSelection();
		const captured: CelPatch[] = [];
		for (const patch of patches) {
			const layer = this.doc.layers.find((item) => item.id === patch.layerId);
			if (!layer) continue;
			const cel = layer.cels[patch.frame] ?? null;
			captured.push({
				layerId: patch.layerId,
				frame: patch.frame,
				cel: cel ? cloneCel(cel) : null,
			});
		}
		if (captured.length === 0) return;
		this.#recordHistory({
			kind: "cels",
			patches: captured,
			id: uid("history"),
			label,
			detail: this.#celDetail(captured),
		});
	}

	#trimHistory(): void {
		while (
			this.#undo.length > this.historyLimit ||
			(this.#undo.length > 1 && this.#undoBytes > HISTORY_BYTE_LIMIT)
		) {
			const removed = this.#undo.shift();
			if (!removed) break;
			this.#undoBytes -= this.#entryBytes(removed);
		}
		if (this.#undoBytes < 0) this.#undoBytes = 0;
	}

	/** Captures the current state of the cels an entry will overwrite. */
	#captureHistoryEntry(entry: HistoryEntry): HistoryEntry {
		if (entry.kind === "full") {
			return {
				kind: "full",
				doc: cloneDoc(this.doc),
				id: entry.id,
				label: entry.label,
				detail: entry.detail,
			};
		}
		const patches: CelPatch[] = [];
		for (const patch of entry.patches) {
			const layer = this.doc.layers.find((item) => item.id === patch.layerId);
			const cel = layer?.cels[patch.frame] ?? null;
			patches.push({
				layerId: patch.layerId,
				frame: patch.frame,
				cel: cel ? cloneCel(cel) : null,
			});
		}
		return {
			kind: "cels",
			patches,
			id: entry.id,
			label: entry.label,
			detail: entry.detail,
		};
	}

	#applyHistoryEntry(entry: HistoryEntry): void {
		if (entry.kind === "full") {
			this.doc = entry.doc;
			return;
		}
		for (const patch of entry.patches) {
			const layer = this.doc.layers.find((item) => item.id === patch.layerId);
			if (!layer) continue;
			const current = layer.cels[patch.frame] ?? null;
			if (!patch.cel) {
				layer.cels[patch.frame] = null;
			} else if (current) {
				copyCelInto(current, patch.cel, { keepLinkSetId: true });
			} else {
				layer.cels[patch.frame] = cloneCel(patch.cel);
			}
		}
	}

	undo(): void {
		if (this.floating) this.commitFloatingSelection();
		const previous = this.#undo.pop();
		if (!previous) return;
		this.#undoBytes -= this.#entryBytes(previous);
		const redoEntry = this.#captureHistoryEntry(previous);
		this.#redo.push(redoEntry);
		this.#redoBytes += this.#entryBytes(redoEntry);
		this.#applyHistoryEntry(previous);
		this.#afterHistoryRestore();
		this.undoCount = this.#undo.length;
		this.redoCount = this.#redo.length;
	}

	redo(): void {
		if (this.floating) this.commitFloatingSelection();
		const next = this.#redo.pop();
		if (!next) return;
		this.#redoBytes -= this.#entryBytes(next);
		const undoEntry = this.#captureHistoryEntry(next);
		this.#undo.push(undoEntry);
		this.#undoBytes += this.#entryBytes(undoEntry);
		this.#trimHistory();
		this.#applyHistoryEntry(next);
		this.#afterHistoryRestore();
		this.undoCount = this.#undo.length;
		this.redoCount = this.#redo.length;
	}

	/**
	 * Jumps to a history position (see `historyRows`). Position 0 is the oldest
	 * recorded state and `historyPosition` is the current one; later positions
	 * are redoable states. Each step reuses `undo`/`redo` so selection restore,
	 * labels, and byte accounting stay consistent.
	 */
	jumpToHistory(position: number): void {
		if (this.floating) this.commitFloatingSelection();
		const total = this.#undo.length + this.#redo.length;
		const target = clamp(Math.round(position), 0, total);
		let current = this.#undo.length;

		while (current > target) {
			this.undo();
			if (this.#undo.length === current) break;
			current = this.#undo.length;
		}
		while (current < target) {
			this.redo();
			if (this.#undo.length === current) break;
			current = this.#undo.length;
		}
	}

	/** Undoes until the document matches the earliest retained state. */
	revertHistory(): void {
		this.jumpToHistory(0);
	}

	#afterHistoryRestore(): void {
		if (!this.doc.layers.some((layer) => layer.id === this.activeLayerId)) {
			this.activeLayerId = this.doc.layers[this.doc.layers.length - 1]!.id;
		}
		this.#restoreLayerSelection(this.layerSelection, this.#layerAnchorId);
		if (
			this.activeReferenceId &&
			!this.doc.references.some(
				(reference) => reference.id === this.activeReferenceId,
			)
		) {
			this.activeReferenceId = null;
		}
		if (
			this.activeSliceId &&
			!this.doc.slices?.some((slice) => slice.id === this.activeSliceId)
		) {
			this.activeSliceId = null;
		}
		if (
			this.activeTagId &&
			!this.doc.tags?.some((tag) => tag.id === this.activeTagId)
		) {
			this.activeTagId = null;
		}
		this.activeFrame = clamp(this.activeFrame, 0, this.doc.frames.length - 1);
		this.#restoreFrameSelection(this.frameSelection, this.#frameAnchorId);
		this.#resetTilesetWorkspace();
		this.heal3dSelection();
		this.playing = false;
		this.floating = null;
		this.cropRect = null;
		// The selection may no longer match the restored pixels.
		this.selection = null;
		this.selectionRevision++;
		this.stopPlaybackAudio();
		this.structureRevision++;
		this.historyActionRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
	}

	#restoreLayerSelection(ids: string[], anchorId: string | null): void {
		const valid = new Set(this.doc.layers.map((layer) => layer.id));
		const selection = (Array.isArray(ids) ? ids : []).filter((id) =>
			valid.has(id),
		);
		const activeId = valid.has(this.activeLayerId)
			? this.activeLayerId
			: this.doc.layers[this.doc.layers.length - 1]?.id;
		if (activeId && this.activeLayerId !== activeId) {
			this.activeLayerId = activeId;
		}
		if (activeId && !selection.includes(activeId)) selection.push(activeId);
		this.layerSelection =
			selection.length > 0 ? selection : activeId ? [activeId] : [];
		this.#layerAnchorId =
			anchorId && valid.has(anchorId) ? anchorId : (activeId ?? null);
	}

	#restoreFrameSelection(ids: string[], anchorId: string | null): void {
		const valid = new Set(this.doc.frames.map((frame) => frame.id));
		const selection = (Array.isArray(ids) ? ids : []).filter((id) =>
			valid.has(id),
		);
		const activeId = this.doc.frames[this.activeFrame]?.id;
		if (activeId && !selection.includes(activeId)) selection.push(activeId);
		this.frameSelection =
			selection.length > 0 ? selection : activeId ? [activeId] : [];
		this.#frameAnchorId =
			anchorId && valid.has(anchorId) ? anchorId : (activeId ?? null);
	}

	/** Underlying project id shared by duplicate views of the same document. */
	#sharedIdOf(project: ProjectTab): string {
		return project.sharedId ?? project.id;
	}

	/** Shared project id of the active view. */
	#activeSharedId(): string {
		const tab = this.projects.find(
			(project) => project.id === this.activeProjectId,
		);
		return tab ? this.#sharedIdOf(tab) : this.activeProjectId;
	}

	/** Copies live name/dirty/path metadata to every view of one project. */
	#propagateTabMetadata(sharedId: string): void {
		for (const tab of this.projects) {
			if (this.#sharedIdOf(tab) !== sharedId) continue;
			tab.name = this.name;
			tab.dirty = this.dirty;
			tab.modified = this.modified;
			tab.filePath = this.activeFilePath ?? undefined;
		}
	}

	/** Number of tabs that show one underlying project (at least one). */
	projectViewCount(id: string): number {
		const tab = this.projects.find((project) => project.id === id);
		if (!tab) return 0;
		const sharedId = this.#sharedIdOf(tab);
		return this.projects.filter(
			(project) => this.#sharedIdOf(project) === sharedId,
		).length;
	}

	/** True when closing this tab closes the project's last remaining view. */
	isLastViewOfProject(id: string): boolean {
		return this.projectViewCount(id) <= 1;
	}

	#syncActiveProject(): void {
		if (this.floating) this.commitFloatingSelection();

		const tab = this.projects.find((project) => project.id === this.activeProjectId);
		const snapshot = this.#states.get(this.activeProjectId);
		if (!tab || !snapshot) return;

		// Persist the outgoing tab before its live fields are replaced. This is
		// skipped when the tab was already removed (for example, when closing
		// the last project), so a discarded autosave cannot be resurrected.
		this.#autosaveActiveProject(false);

		const sharedId = this.#sharedIdOf(tab);
		this.#propagateTabMetadata(sharedId);

		// Duplicate views share one document, history, and pixel selection, so
		// every sibling snapshot receives the live values before the active view
		// changes. View-only fields stay untouched on the inactive siblings.
		for (const sibling of this.projects) {
			if (this.#sharedIdOf(sibling) !== sharedId) continue;
			const state = this.#states.get(sibling.id);
			if (!state) continue;
			state.doc = this.doc;
			state.undo = this.#undo;
			state.redo = this.#redo;
			state.undoBytes = this.#undoBytes;
			state.redoBytes = this.#redoBytes;
			state.selection = this.selection;
			state.activeTagId = this.activeTagId;
			state.activeReferenceId = this.activeReferenceId;
			state.activeSliceId = this.activeSliceId;
			state.active3dObjectId = this.active3dObjectId;
			state.activeTilesetId = this.activeTilesetId;
			state.tileSelection = this.tileSelection;
		}

		snapshot.activeLayerId = this.activeLayerId;
		snapshot.activeFrame = this.activeFrame;
		snapshot.activeTagId = this.activeTagId;
		snapshot.layerSelection = this.layerSelection;
		snapshot.layerAnchorId = this.#layerAnchorId;
		snapshot.frameSelection = this.frameSelection;
		snapshot.frameAnchorId = this.#frameAnchorId;
		snapshot.zoom = this.zoom;
		snapshot.panX = this.panX;
		snapshot.panY = this.panY;
		snapshot.rotation = this.rotation;
	}

	#activateProject(id: string): void {
		const tab = this.projects.find((project) => project.id === id);
		const snapshot = this.#states.get(id);
		if (!tab || !snapshot) return;

		this.stopPlaybackAudio();
		this.activeProjectId = id;
		this.doc = snapshot.doc;
		this.activeLayerId = snapshot.activeLayerId;
		// A duplicate view can outlive frames that were deleted in another view.
		this.activeFrame = clamp(snapshot.activeFrame, 0, this.doc.frames.length - 1);
		this.activeTagId =
			snapshot.activeTagId &&
			this.doc.tags?.some((tag) => tag.id === snapshot.activeTagId)
				? snapshot.activeTagId
				: null;
		this.activeReferenceId = snapshot.activeReferenceId;
		this.active3dObjectId = snapshot.active3dObjectId;
		this.activeSliceId =
			this.tool === "slice" &&
			snapshot.activeSliceId &&
			this.doc.slices?.some((slice) => slice.id === snapshot.activeSliceId)
				? snapshot.activeSliceId
				: null;
		this.activeTilesetId = snapshot.activeTilesetId;
		this.tileSelection = [...snapshot.tileSelection];
		this.#resetTilesetWorkspace();
		this.#restoreLayerSelection(snapshot.layerSelection, snapshot.layerAnchorId);
		this.#restoreFrameSelection(snapshot.frameSelection, snapshot.frameAnchorId);
		this.zoom = snapshot.zoom;
		this.panX = snapshot.panX;
		this.panY = snapshot.panY;
		this.rotation = snapshot.rotation;
		this.heal3dSelection();
		this.floating = null;
		this.cropRect = null;
		this.selection = snapshot.selection;
		this.selectionRevision++;
		this.name = tab.name;
		this.dirty = tab.dirty;
		this.modified = tab.modified;
		this.activeFilePath = tab.filePath ?? null;
		this.#undo = snapshot.undo;
		this.#redo = snapshot.redo;
		this.#undoBytes = snapshot.undoBytes;
		this.#redoBytes = snapshot.redoBytes;
		this.undoCount = snapshot.undo.length;
		this.redoCount = snapshot.redo.length;
		this.cursor = null;
		this.playing = false;
		this.structureRevision++;
		this.revision++;
	}

	/**
	 * Clamps tile-related workspace state to the active document after a project
	 * switch, undo, or history jump.
	 */
	#resetTilesetWorkspace(): void {
		const tilesets = this.doc.tilesets ?? [];
		if (!tilesets.some((tileset) => tileset.id === this.activeTilesetId)) {
			this.activeTilesetId = tilesets[0]?.id ?? "";
		}
		const tileset = this.activeTileset;
		if (!tileset) {
			this.tileSelection = [];
			return;
		}
		this.tileSelection = this.tileSelection
			.filter((index) => index >= 0 && index < tileset.tiles.length)
			.slice(0, 256);
		if (this.tileSelection.length === 0) this.tileSelection = [0];
	}

	#nextUntitledName(): string {
		const names = new Set(
			this.projects.map((project) =>
				project.id === this.activeProjectId ? this.name : project.name,
			),
		);
		if (!names.has("Untitled")) return "Untitled";
		let index = 2;
		while (names.has(`Untitled ${index}`)) index++;
		return `Untitled ${index}`;
	}

	isProjectDirty(id: string): boolean {
		if (id === this.activeProjectId) return this.dirty;
		const tab = this.projects.find((project) => project.id === id);
		if (!tab) return false;
		// Duplicate views report the live state of the shared project.
		if (this.#sharedIdOf(tab) === this.#activeSharedId()) return this.dirty;
		return tab.dirty;
	}

	isProjectModified(id: string): boolean {
		if (id === this.activeProjectId) return this.modified;
		const tab = this.projects.find((project) => project.id === id);
		if (!tab) return false;
		if (this.#sharedIdOf(tab) === this.#activeSharedId()) return this.modified;
		return tab.modified;
	}

	projectName(id: string): string {
		if (id === this.activeProjectId) return this.name;
		const tab = this.projects.find((project) => project.id === id);
		if (!tab) return "Untitled";
		if (this.#sharedIdOf(tab) === this.#activeSharedId()) return this.name;
		return tab.name;
	}

	/** Desktop project path for a tab, or null when it has never been saved. */
	projectFilePath(id: string): string | null {
		if (id === this.activeProjectId) return this.activeFilePath;
		const tab = this.projects.find((project) => project.id === id);
		if (!tab) return null;
		if (this.#sharedIdOf(tab) === this.#activeSharedId()) return this.activeFilePath;
		return tab.filePath ?? null;
	}

	/** Associates the active tab with a desktop file path. */
	setActiveFilePath(filePath: string | null): void {
		this.activeFilePath = filePath;
		const sharedId = this.#activeSharedId();
		for (const tab of this.projects) {
			if (this.#sharedIdOf(tab) === sharedId) {
				tab.filePath = filePath ?? undefined;
			}
		}
	}

	setDesktopAutosave(enabled: boolean): void {
		this.desktopAutosave = enabled;
		try {
			localStorage.setItem("pixel-spell-desktop-autosave", String(enabled));
		} catch {
			// Preferences are best-effort in restricted storage contexts.
		}
	}

	toggleDesktopAutosave(): void {
		this.setDesktopAutosave(!this.desktopAutosave);
	}

	/** Renames the active project tab and marks the project as unsaved. */
	renameProject(name: string): boolean {
		const trimmed = name.trim().slice(0, 60);
		if (!trimmed || trimmed === this.name) return false;

		this.name = trimmed;
		this.dirty = true;
		this.modified = true;
		this.#propagateTabMetadata(this.#activeSharedId());
		return true;
	}

	selectProject(id: string): void {
		if (id === this.activeProjectId) return;
		if (!this.projects.some((project) => project.id === id)) return;
		this.#syncActiveProject();
		this.#activateProject(id);
		this.#rememberActiveProject();
	}

	/**
	 * Opens another view of the same underlying project. The new tab shares the
	 * document, history, and unsaved state, while zoom, pan, rotation, and the
	 * timeline frame/layer selection stay independent per view.
	 */
	duplicateView(id: string = this.activeProjectId): string | null {
		if (!this.projects.some((project) => project.id === id)) return null;
		this.#syncActiveProject();

		const source = this.projects.find((project) => project.id === id);
		const sourceState = this.#states.get(id);
		if (!source || !sourceState) return null;

		const viewId = uid("project");
		const sharedId = this.#sharedIdOf(source);
		this.#states.set(viewId, {
			doc: sourceState.doc,
			activeLayerId: sourceState.activeLayerId,
			activeFrame: sourceState.activeFrame,
			activeTagId: sourceState.activeTagId,
			activeReferenceId: sourceState.activeReferenceId,
			activeSliceId: sourceState.activeSliceId,
			active3dObjectId: sourceState.active3dObjectId,
			layerSelection: [...sourceState.layerSelection],
			layerAnchorId: sourceState.layerAnchorId,
			frameSelection: [...sourceState.frameSelection],
			frameAnchorId: sourceState.frameAnchorId,
			activeTilesetId: sourceState.activeTilesetId,
			tileSelection: [...sourceState.tileSelection],
			zoom: sourceState.zoom,
			panX: sourceState.panX,
			panY: sourceState.panY,
			rotation: sourceState.rotation,
			selection: sourceState.selection,
			undo: sourceState.undo,
			redo: sourceState.redo,
			undoBytes: sourceState.undoBytes,
			redoBytes: sourceState.redoBytes,
		});

		const index = this.projects.findIndex((project) => project.id === id);
		this.projects.splice(index + 1, 0, {
			id: viewId,
			name: source.name,
			dirty: source.dirty,
			modified: source.modified,
			sharedId,
			...(source.filePath ? { filePath: source.filePath } : {}),
		});
		this.#activateProject(viewId);
		return viewId;
	}

	/**
	 * Moves a project tab to a gap in the current strip order. `insertAt` is a
	 * gap index (0…projects.length) in the pre-move order, so dropping just
	 * after the dragged tab is a no-op. Tab order is workspace-only: it is not
	 * undoable, saved in project files, or part of the dirty state.
	 */
	moveProject(id: string, insertAt: number): void {
		const from = this.projects.findIndex((project) => project.id === id);
		if (from < 0) return;
		const gap = Math.max(
			0,
			Math.min(this.projects.length, Math.round(insertAt)),
		);
		if (gap === from || gap === from + 1) return;
		const [tab] = this.projects.splice(from, 1);
		if (!tab) return;
		this.projects.splice(gap > from ? gap - 1 : gap, 0, tab);
	}

	closeProject(id: string): void {
		const index = this.projects.findIndex((project) => project.id === id);
		if (index < 0) return;
		if (this.projects.length === 1 && !this.isProjectModified(id)) return;

		const wasActive = id === this.activeProjectId;
		const closing = this.projects[index]!;
		const sharedId = this.#sharedIdOf(closing);
		// Closing the last view discards the whole project; closing one of
		// several views leaves the shared document untouched.
		const lastView = this.isLastViewOfProject(id);

		// Propagate the live document/history to the sibling views before the
		// active snapshot disappears.
		if (wasActive) this.#syncActiveProject();

		this.projects.splice(index, 1);
		this.#states.delete(id);
		if (lastView) {
			// Closing without saving explicitly discards the recoverable work.
			void deleteAutosave(sharedId);
		}

		if (this.projects.length === 0) {
			this.newProject(32, 32);
			void clearLastProject();
			return;
		}

		if (wasActive) {
			const next = this.projects[Math.min(index, this.projects.length - 1)]!;
			this.#activateProject(next.id);
			this.#rememberOrClearActiveProject();
		} else {
			this.revision++;
		}
	}

	newProject(
		width: number,
		height: number,
		options: {
			name?: string;
			background?: BackgroundKind;
			colorMode?: ColorMode;
		} = {},
	): void {
		const w = clamp(Math.round(width) || 32, MIN_CANVAS_SIZE, MAX_CANVAS_SIZE);
		const h = clamp(Math.round(height) || 32, MIN_CANVAS_SIZE, MAX_CANVAS_SIZE);
		const colorMode: ColorMode =
			options.colorMode === "indexed" ? "indexed" : "rgba";
		const doc = createDoc(w, h, options.background ?? "transparent", colorMode);
		// A white or black starter fill must also obey an indexed document.
		if (colorMode === "indexed") {
			snapDocToPalette(doc, doc.palettes?.[0]?.colors ?? []);
		}
		const requestedName = options.name?.trim().slice(0, 60);
		const name = requestedName || this.#nextUntitledName();

		this.#syncActiveProject();
		const id = uid("project");
		this.#states.set(id, {
			doc,
			activeLayerId: doc.layers[0].id,
			activeFrame: 0,
			activeTagId: null,
			activeReferenceId: null,
			activeSliceId: null,
			active3dObjectId: null,
			layerSelection: [doc.layers[0].id],
			layerAnchorId: doc.layers[0].id,
			frameSelection: [doc.frames[0]!.id],
			frameAnchorId: doc.frames[0]!.id,
			activeTilesetId: "",
			tileSelection: [0],
			zoom: null,
			panX: 0,
			panY: 0,
			rotation: 0,
			selection: null,
			undo: [],
			redo: [],
			undoBytes: 0,
			redoBytes: 0,
		});
		this.projects.push({ id, name, dirty: false, modified: false, sharedId: id });
		this.#activateProject(id);
	}

	openProject(
		project: LoadedProject,
		options: { dirty?: boolean; filePath?: string } = {},
	): string {
		const doc = project.doc;
		const activeLayerId = doc.layers.some((layer) => layer.id === project.activeLayerId)
			? project.activeLayerId
			: doc.layers[doc.layers.length - 1]!.id;
		const activeFrame = clamp(project.activeFrame ?? 0, 0, doc.frames.length - 1);
		const name = project.name?.trim() || this.#nextUntitledName();

		this.#syncActiveProject();
		const id = uid("project");
		this.#states.set(id, {
			doc,
			activeLayerId,
			activeFrame,
			activeTagId: null,
			activeReferenceId: null,
			activeSliceId: null,
			active3dObjectId: null,
			layerSelection: [activeLayerId],
			layerAnchorId: activeLayerId,
			frameSelection: [doc.frames[activeFrame]!.id],
			frameAnchorId: doc.frames[activeFrame]!.id,
			activeTilesetId: "",
			tileSelection: [0],
			zoom: null,
			panX: 0,
			panY: 0,
			rotation: 0,
			selection: null,
			undo: [],
			redo: [],
			undoBytes: 0,
			redoBytes: 0,
		});
		this.projects.push({
			id,
			name,
			dirty: options.dirty === true,
			modified: true,
			sharedId: id,
			...(options.filePath ? { filePath: options.filePath } : {}),
		});
		this.#activateProject(id);
		this.#rememberActiveProject();
		return id;
	}

	/** Creates a new, unsaved project tab from an imported image. */
	importImageProject(image: {
		name: string;
		width: number;
		height: number;
		pixels: Uint32Array;
	}): void {
		const width = clamp(Math.round(image.width) || 1, MIN_CANVAS_SIZE, MAX_CANVAS_SIZE);
		const height = clamp(Math.round(image.height) || 1, MIN_CANVAS_SIZE, MAX_CANVAS_SIZE);
		const pixels = new Uint32Array(width * height);
		pixels.set(image.pixels.subarray(0, Math.min(image.pixels.length, pixels.length)));

		const defaultPalette = createDefaultPalette();
		const importedCel = celFromCanvas(pixels, width, height, {
			trim: true,
			keepEmpty: true,
		});
		const doc: PixelDoc = {
			width,
			height,
			fps: 12,
			frames: [{ id: uid("frame") }],
			tags: [],
			palettes: [defaultPalette],
			activePaletteId: DEFAULT_PALETTE_ID,
			layers: [
				{
					id: uid("layer"),
					name: "Imported image",
					visible: true,
					locked: false,
					opacity: 1,
					cels: [importedCel],
				},
			],
			references: [],
		};

		const requestedName = image.name.trim().slice(0, 60);
		const name = requestedName || this.#nextUntitledName();

		this.#syncActiveProject();
		const id = uid("project");
		this.#states.set(id, {
			doc,
			activeLayerId: doc.layers[0]!.id,
			activeFrame: 0,
			activeTagId: null,
			activeReferenceId: null,
			activeSliceId: null,
			active3dObjectId: null,
			layerSelection: [doc.layers[0]!.id],
			layerAnchorId: doc.layers[0]!.id,
			frameSelection: [doc.frames[0]!.id],
			frameAnchorId: doc.frames[0]!.id,
			activeTilesetId: "",
			tileSelection: [0],
			zoom: null,
			panX: 0,
			panY: 0,
			rotation: 0,
			selection: null,
			undo: [],
			redo: [],
			undoBytes: 0,
			redoBytes: 0,
		});
		this.projects.push({ id, name, dirty: true, modified: true, sharedId: id });
		this.#activateProject(id);
		this.#rememberActiveProject();
	}

	/** Adds an imported image as a new normal layer on the active frame. */
	importImageLayer(image: {
		name: string;
		width: number;
		height: number;
		pixels: Uint32Array;
	}): void {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return;
		const imageWidth = Math.max(1, Math.round(image.width));
		const imageHeight = Math.max(1, Math.round(image.height));
		if (image.pixels.length === 0) return;

		this.pushHistory("Import layer");
		const layer = createLayer(
			image.name.trim().slice(0, 60) || "Imported layer",
			this.doc.width,
			this.doc.height,
			this.doc.frames.length,
		);
		const imported = this.#indexedPixels(
			cropPixelsToCanvas(
				image.pixels,
				imageWidth,
				imageHeight,
				this.doc.width,
				this.doc.height,
			),
		);
		layer.cels[this.activeFrame] = celFromCanvas(
			imported,
			this.doc.width,
			this.doc.height,
			{ trim: true, keepEmpty: true },
		);
		this.doc.layers.push(layer);
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/** Adds an imported image as a new frame on a normal layer. */
	importImageFrame(image: {
		name: string;
		width: number;
		height: number;
		pixels: Uint32Array;
	}): void {
		if (this.doc.frames.length >= MAX_PROJECT_FRAMES) return;
		const imageWidth = Math.max(1, Math.round(image.width));
		const imageHeight = Math.max(1, Math.round(image.height));
		if (image.pixels.length === 0) return;

		const active = this.activeLayer;
		let target =
			active &&
			!active.locked &&
			!is3dLayer(active) &&
			!isTilemapLayer(active) &&
			!isAudioLayer(active)
				? active
				: null;
		if (!target) {
			for (let index = this.doc.layers.length - 1; index >= 0; index--) {
				const layer = this.doc.layers[index]!;
				if (
					!layer.locked &&
					layer.visible &&
					!isGroupLayer(layer) &&
					!is3dLayer(layer) &&
					!isTilemapLayer(layer) &&
					!isAudioLayer(layer)
				) {
					target = layer;
					break;
				}
			}
		}

		if (!target && this.doc.layers.length >= MAX_PROJECT_LAYERS) return;
		this.pushHistory("Import frame");
		if (!target) {
			target = createLayer(
				image.name.trim().slice(0, 60) || "Imported frame",
				this.doc.width,
				this.doc.height,
				this.doc.frames.length,
			);
			this.doc.layers.push(target);
		}

		const index = this.activeFrame + 1;
		const sourceFrame = this.doc.frames[this.activeFrame]!;
		const frame: Frame = {
			id: uid("frame"),
			...(sourceFrame.duration !== undefined
				? { duration: sourceFrame.duration }
				: {}),
		};
		this.doc.tags = shiftTagsForInsert(this.tags, index, 1);
		this.doc.frames.splice(index, 0, frame);
		for (const layer of this.doc.layers) {
			if (isGroupLayer(layer)) continue;
			if (isAudioLayer(layer)) {
				layer.cels.splice(index, 0, null);
				continue;
			}
			layer.cels.splice(index, 0, createEmptyCel());
			if (isTilemapLayer(layer)) {
				const sourceGrid = layer.tilemaps?.[this.activeFrame];
				if (!layer.tilemaps) layer.tilemaps = [];
				layer.tilemaps.splice(
					index,
					0,
					createTilemapCel(
						sourceGrid?.cols ?? 1,
						sourceGrid?.rows ?? 1,
					),
				);
			}
		}

		const imported = this.#indexedPixels(
			cropPixelsToCanvas(
				image.pixels,
				imageWidth,
				imageHeight,
				this.doc.width,
				this.doc.height,
			),
		);
		target.cels[index] = celFromCanvas(
			imported,
			this.doc.width,
			this.doc.height,
			{ trim: true, keepEmpty: true },
		);
		for (const layer of this.doc.layers) {
			if (is3dLayer(layer)) this.#refresh3dLayerFrames(layer, [index]);
		}
		const targetFrame = this.doc.frames[index];
		if (targetFrame) {
			this.activeTagId = null;
			this.frameSelection = [targetFrame.id];
			this.#frameAnchorId = targetFrame.id;
		}
		this.activeFrame = index;
		this.#setActiveLayer(target.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/** Adds an image to the project-level reference board. */
	addReferenceImage(image: {
		name: string;
		bytes: Uint8Array;
		mime: string;
		imageWidth: number;
		imageHeight: number;
	}): string | null {
		if (this.doc.references.length >= MAX_REFERENCE_COUNT) return null;
		if (image.bytes.length === 0) return null;
		const imageWidth = Math.max(1, Math.round(image.imageWidth));
		const imageHeight = Math.max(1, Math.round(image.imageHeight));

		this.pushHistory("Add board reference");
		const placement = defaultReferencePlacement(
			this.doc.width,
			this.doc.height,
			imageWidth,
			imageHeight,
			this.doc.references,
		);
		const reference: ReferenceImage = {
			id: uid("reference"),
			name: image.name.trim().slice(0, 60) || "Reference",
			bytes: image.bytes,
			mime: image.mime || "image/png",
			imageWidth,
			imageHeight,
			x: placement.x,
			y: placement.y,
			width: placement.width,
			height: placement.height,
			rotation: 0,
			opacity: 1,
			visible: true,
			locked: false,
		};
		this.doc.references.push(reference);
		this.activeReferenceId = reference.id;
		this.showReferenceBoard = true;
		this.structureRevision++;
		return reference.id;
	}

	removeReferenceImage(id: string): void {
		const index = this.doc.references.findIndex(
			(reference) => reference.id === id,
		);
		if (index < 0) return;
		this.pushHistory("Remove board reference");
		this.doc.references.splice(index, 1);
		if (this.activeReferenceId === id) this.activeReferenceId = null;
		this.structureRevision++;
	}

	moveReferenceImage(id: string, x: number, y: number): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference || reference.locked || !Number.isFinite(x) || !Number.isFinite(y)) {
			return;
		}
		reference.x = x;
		reference.y = y;
		this.dirty = true;
		this.modified = true;
	}

	setReferenceSize(id: string, width: number): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference || !Number.isFinite(width)) return;
		const nextWidth = clamp(Math.round(width), 1, 8192);
		const ratio = reference.imageHeight / Math.max(1, reference.imageWidth);
		const nextHeight = clamp(Math.round(nextWidth * ratio), 1, 8192);
		this.#resizeReferenceAroundCenter(reference, nextWidth, nextHeight);
	}

	setReferenceZoom(id: string, zoom: number): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference || !Number.isFinite(zoom)) return;
		const nextZoom = clamp(zoom, 0.01, 4);
		const nextWidth = clamp(
			Math.round(reference.imageWidth * nextZoom),
			1,
			16384,
		);
		const nextHeight = clamp(
			Math.round(reference.imageHeight * nextZoom),
			1,
			16384,
		);
		this.#resizeReferenceAroundCenter(reference, nextWidth, nextHeight);
	}

	#resizeReferenceAroundCenter(
		reference: ReferenceImage,
		width: number,
		height: number,
	): void {
		const centerX = reference.x + reference.width / 2;
		const centerY = reference.y + reference.height / 2;
		reference.width = width;
		reference.height = height;
		reference.x = centerX - width / 2;
		reference.y = centerY - height / 2;
		this.dirty = true;
		this.modified = true;
	}

	setReferenceRotation(id: string, rotation: number): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference || !Number.isFinite(rotation)) return;
		reference.rotation = clamp(rotation, -180, 180);
		this.dirty = true;
		this.modified = true;
	}

	setReferenceOpacity(id: string, opacity: number): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference || !Number.isFinite(opacity)) return;
		reference.opacity = clamp(opacity, 0, 1);
		this.dirty = true;
		this.modified = true;
	}

	renameReference(id: string, name: string): void {
		const reference = this.doc.references.find((item) => item.id === id);
		const trimmed = name.trim();
		if (!reference || !trimmed) return;
		reference.name = trimmed.slice(0, 60);
		this.dirty = true;
		this.modified = true;
	}

	toggleReferenceVisibility(id: string): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference) return;
		reference.visible = !reference.visible;
		this.dirty = true;
		this.modified = true;
	}

	toggleReferenceLock(id: string): void {
		const reference = this.doc.references.find((item) => item.id === id);
		if (!reference) return;
		reference.locked = !reference.locked;
		this.dirty = true;
		this.modified = true;
	}

	/** Selects a slice while the Slice tool is active, or clears the selection. */
	selectSlice(id: string | null): void {
		if (id === null) {
			this.activeSliceId = null;
			return;
		}
		this.activeSliceId = this.doc.slices?.some((slice) => slice.id === id)
			? id
			: null;
	}

	/** Creates a slice inside the canvas and selects it. Slices may overlap/escape. */
	addSlice(
		rect: { x: number; y: number; width: number; height: number },
		options: {
			name?: string;
			color?: string | null;
			userData?: string | null;
			properties?: SliceProperties | null;
		} = {},
	): Slice | null {
		const candidate = {
			x: Math.round(rect.x),
			y: Math.round(rect.y),
			width: Math.round(rect.width),
			height: Math.round(rect.height),
		};
		const slices = this.doc.slices ?? [];
		if (validateSliceRect(slices, candidate) !== null) {
			return null;
		}
		const requestedName = options.name?.trim().slice(0, MAX_SLICE_NAME);
		const color = options.color ? normalizeSliceColor(options.color) : undefined;
		const userData = options.userData
			? normalizeUserData(options.userData)
			: undefined;
		const properties = options.properties
			? normalizeSliceProperties(options.properties)
			: undefined;
		this.pushHistory("Create slice");
		const slice: Slice = {
			id: uid("slice"),
			name: requestedName || nextSliceName(slices),
			...candidate,
			...(color ? { color } : {}),
			...(userData ? { userData } : {}),
			...(properties ? { properties } : {}),
		};
		if (!this.doc.slices) this.doc.slices = [];
		this.doc.slices.push(slice);
		this.activeSliceId = slice.id;
		return slice;
	}

	/**
	 * Updates a slice's properties and its geometry at `frame` (the active frame
	 * by default). Geometry edits on later frames create or update a slice key;
	 * name, color, user data, and properties apply to the whole slice. Returns
	 * an error message when validation fails, or null on success.
	 */
	updateSlice(
		id: string,
		patch: SlicePatch,
		label = "Edit slice",
		frame = this.activeFrame,
	): string | null {
		const slices = this.doc.slices;
		const index = slices?.findIndex((slice) => slice.id === id) ?? -1;
		const current = slices && index >= 0 ? slices[index]! : null;
		if (!slices || !current) return "Slice not found.";

		const currentGeometry = sliceGeometryAt(current, frame);
		const nextX = patch.x ?? currentGeometry.x;
		const nextY = patch.y ?? currentGeometry.y;
		const nextWidth = patch.width ?? currentGeometry.width;
		const nextHeight = patch.height ?? currentGeometry.height;
		if (
			![nextX, nextY, nextWidth, nextHeight].every((value) =>
				Number.isFinite(value),
			)
		) {
			return "Slice bounds must be whole pixel values.";
		}
		const rect = {
			x: Math.round(nextX),
			y: Math.round(nextY),
			width: Math.round(nextWidth),
			height: Math.round(nextHeight),
		};
		const geometryError = validateSliceRect(slices, rect, undefined, undefined, id);
		if (geometryError) return geometryError;

		let name = current.name;
		if (patch.name !== undefined) {
			const trimmed = patch.name.trim().slice(0, MAX_SLICE_NAME);
			if (!trimmed) return "Slice name cannot be empty.";
			name = trimmed;
		}

		let color = current.color;
		if (patch.color !== undefined) {
			if (patch.color === null) color = undefined;
			else {
				const normalized = normalizeSliceColor(patch.color);
				if (!normalized) return "Color must be a #rrggbb or #rrggbbaa hex value.";
				color = normalized;
			}
		}

		let nineSlice = currentGeometry.nineSlice
			? { ...currentGeometry.nineSlice }
			: undefined;
		if (patch.nineSlice !== undefined) {
			if (patch.nineSlice === null) nineSlice = undefined;
			else {
				const error = validateNineSlice(
					patch.nineSlice,
					rect.width,
					rect.height,
				);
				if (error) return error;
				nineSlice = { ...patch.nineSlice };
			}
		} else if (
			nineSlice &&
			(rect.width !== currentGeometry.width || rect.height !== currentGeometry.height)
		) {
			nineSlice = clampNineSlice(nineSlice, rect.width, rect.height);
		}

		let pivot = currentGeometry.pivot
			? { ...currentGeometry.pivot }
			: undefined;
		if (patch.pivot !== undefined) {
			if (patch.pivot === null) pivot = undefined;
			else {
				const error = validatePivot(patch.pivot);
				if (error) return error;
				pivot = { ...patch.pivot };
			}
		}

		let userData = current.userData;
		if (patch.userData !== undefined) {
			userData =
				patch.userData === null
					? undefined
					: normalizeUserData(patch.userData);
		}

		let properties = current.properties
			? { ...current.properties }
			: undefined;
		if (patch.properties !== undefined) {
			if (patch.properties === null) properties = undefined;
			else properties = normalizeSliceProperties(patch.properties);
		}

		const nextGeometry: SliceGeometry = {
			...rect,
			...(nineSlice ? { nineSlice } : {}),
			...(pivot ? { pivot } : {}),
		};
		const geometryChanged = !sameSliceGeometry(currentGeometry, nextGeometry);

		let next = cloneSlice(current);
		next.name = name;
		if (color) next.color = color;
		else delete next.color;
		if (userData) next.userData = userData;
		else delete next.userData;
		if (properties) next.properties = properties;
		else delete next.properties;
		if (geometryChanged) {
			next = withSliceGeometryAtFrame(next, frame, nextGeometry);
		}

		const unchanged =
			current.name === next.name &&
			(current.color ?? null) === (next.color ?? null) &&
			(current.userData ?? null) === (next.userData ?? null) &&
			JSON.stringify(current.properties ?? null) ===
				JSON.stringify(next.properties ?? null) &&
			current.x === next.x &&
			current.y === next.y &&
			current.width === next.width &&
			current.height === next.height &&
			JSON.stringify(current.nineSlice ?? null) ===
				JSON.stringify(next.nineSlice ?? null) &&
			JSON.stringify(current.pivot ?? null) ===
				JSON.stringify(next.pivot ?? null) &&
			JSON.stringify(current.keys ?? null) === JSON.stringify(next.keys ?? null);
		if (unchanged) return null;

		this.pushHistory(label);
		slices[index] = next;
		return null;
	}

	/** Adds an explicit key at a later frame with the currently resolved geometry. */
	addSliceKey(id: string, frame = this.activeFrame): boolean {
		const slices = this.doc.slices;
		const index = slices?.findIndex((slice) => slice.id === id) ?? -1;
		const current = slices && index >= 0 ? slices[index]! : null;
		if (!slices || !current || frame <= 0 || sliceHasKey(current, frame)) {
			return false;
		}
		const geometry = sliceGeometryAt(current, frame);
		this.pushHistory("Add slice key");
		slices[index] = withSliceGeometryAtFrame(current, frame, geometry);
		this.revision++;
		return true;
	}

	/** Removes a per-frame key override (frame 0 cannot be removed). */
	removeSliceKey(id: string, frame = this.activeFrame): boolean {
		const slices = this.doc.slices;
		const index = slices?.findIndex((slice) => slice.id === id) ?? -1;
		const current = slices && index >= 0 ? slices[index]! : null;
		if (!slices || !current || frame <= 0 || !sliceHasKey(current, frame)) {
			return false;
		}
		this.pushHistory("Remove slice key");
		slices[index] = withoutSliceKey(current, frame);
		this.revision++;
		return true;
	}

	deleteSlice(id: string): boolean {
		const slices = this.doc.slices;
		const index = slices?.findIndex((slice) => slice.id === id) ?? -1;
		if (!slices || index < 0) {
			if (this.activeSliceId === id) this.activeSliceId = null;
			return false;
		}
		this.pushHistory("Delete slice");
		slices.splice(index, 1);
		if (this.activeSliceId === id) this.activeSliceId = null;
		return true;
	}

	deleteActiveSlice(): boolean {
		if (!this.activeSliceId) return false;
		return this.deleteSlice(this.activeSliceId);
	}

	setProjectUserData(value: string): void {
		const next = normalizeUserData(value);
		if ((this.doc.userData ?? undefined) === next) return;
		if (next) this.doc.userData = next;
		else delete this.doc.userData;
		this.dirty = true;
		this.modified = true;
	}

	setLayerUserData(layerId: string, value: string): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer) return;
		const next = normalizeUserData(value);
		if ((layer.userData ?? undefined) === next) return;
		if (next) layer.userData = next;
		else delete layer.userData;
		this.dirty = true;
		this.modified = true;
	}

	setFrameUserData(value: string): void {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return;
		const next = normalizeUserData(value);
		if (
			indices.every(
				(index) => (this.doc.frames[index]!.userData ?? undefined) === next,
			)
		) {
			return;
		}
		this.pushHistory("Frame user data");
		for (const index of indices) {
			const frame = this.doc.frames[index]!;
			if (next) frame.userData = next;
			else delete frame.userData;
		}
	}

	setCelUserData(
		layerId: string,
		frameIndex: number,
		value: string,
	): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const frame = this.doc.frames[frameIndex];
		if (!layer || isGroupLayer(layer) || isAudioLayer(layer) || !frame) return;
		const next = normalizeUserData(value);
		const key = celKey(layerId, frame.id);
		const entry = this.doc.celProps?.[key];
		if ((entry?.userData ?? undefined) === next) return;
		const celProps = this.doc.celProps ?? (this.doc.celProps = {});
		if (next) (celProps[key] ?? (celProps[key] = {})).userData = next;
		else if (celProps[key]) delete celProps[key]!.userData;
		this.#pruneCelPropsEntry(celProps, key);
		this.dirty = true;
		this.modified = true;
	}

	markSaved(): void {
		this.dirty = false;
		this.modified = true;
		// A saved project no longer needs a crash-recovery snapshot.
		void deleteAutosave(this.#activeSharedId());
		this.#syncActiveProject();
		this.#rememberActiveProject();
	}

	#writeLastProject(
		name: string,
		bytes: Uint8Array,
		filePath: string | null,
	): void {
		void writeLastProject({
			name,
			bytes,
			...(filePath ? { filePath } : {}),
			savedAt: Date.now(),
		});
	}

	#rememberActiveProject(): void {
		if (!this.modified && !this.activeFilePath) return;
		try {
			this.#writeLastProject(
				this.name,
				this.#serializeActiveProject(),
				this.activeFilePath,
			);
		} catch {
			// Oversized documents cannot be written to startup storage.
		}
	}

	#rememberOrClearActiveProject(): void {
		if (this.modified || this.activeFilePath) {
			this.#rememberActiveProject();
		} else {
			void clearLastProject();
		}
	}

	#serializeActiveProject(): Uint8Array<ArrayBuffer> {
		return serializeProject(
			this.doc,
			this.name,
			this.activeFrame,
			this.activeLayerId,
		);
	}

	#reportSaveError(error: unknown): void {
		window.alert(
			error instanceof Error
				? error.message
				: "The project could not be saved.",
		);
	}

	/**
	 * Saves the active project. The browser downloads a file; the desktop app
	 * writes in place when the tab already has a path and otherwise opens the
	 * native Save dialog.
	 */
	async saveToFile(options: { saveAs?: boolean } = {}): Promise<void> {
		if (this.floating) this.commitFloatingSelection();

		const api = desktopApi();
		if (!api) {
			try {
				saveProjectFile(
					this.doc,
					this.name,
					this.activeFrame,
					this.activeLayerId,
				);
				this.markSaved();
			} catch (error) {
				this.#reportSaveError(error);
			}
			return;
		}

		try {
			const bytes = this.#serializeActiveProject();
			if (!options.saveAs && this.activeFilePath) {
				const result = await api.writeProjectFile(
					this.activeFilePath,
					bytes,
					this.name,
					true,
				);
				if (!result.ok) {
					throw new Error(result.error ?? "The project could not be saved.");
				}
				this.setActiveFilePath(result.path ?? this.activeFilePath);
			} else {
				const result = await api.saveProjectDialog(
					bytes,
					this.name,
					this.activeFilePath,
				);
				if (result.canceled) return;
				if (!result.ok || !result.path) {
					throw new Error(result.error ?? "The project could not be saved.");
				}
				const savedPath = result.path;
				this.setActiveFilePath(savedPath);
				if (result.name && result.name !== this.name) {
					this.name = result.name.slice(0, 60);
					this.#propagateTabMetadata(this.#activeSharedId());
					// The dialog wrote the old metadata name; rewrite so reopening the
					// file matches the renamed tab.
					const renamed = await api.writeProjectFile(
						savedPath,
						this.#serializeActiveProject(),
						this.name,
						true,
					);
					if (!renamed.ok) {
						throw new Error(
							renamed.error ?? "The project could not be saved.",
						);
					}
				}
			}
			this.markSaved();
		} catch (error) {
			this.#reportSaveError(error);
		}
	}

	/** Opens a project from a desktop path, returning the new tab id. */
	async openProjectFromPath(filePath: string): Promise<string | null> {
		const api = desktopApi();
		if (!api) return null;
		const read = await api.readProjectFile(filePath);
		if (!read.ok || !read.data) {
			window.alert(read.error ?? "That project could not be opened.");
			return null;
		}
		const project = parseProject(read.data);
		if (!project) {
			window.alert("That file could not be opened as a Pixel Spell project.");
			return null;
		}
		if (/^Untitled( \d+)?$/.test(project.name) && read.name) {
			project.name = read.name;
		}
		return this.openProject(project, { filePath: read.path ?? filePath });
	}

	selectLayer(id: string, options: { preserveSelection?: boolean } = {}): void {
		if (!this.doc.layers.some((layer) => layer.id === id)) return;
		if (this.floating) this.commitFloatingSelection();
		this.activeReferenceId = null;

		if (options.preserveSelection) {
			if (!this.layerSelection.includes(id)) {
				this.layerSelection = [...this.layerSelection, id];
			}
			this.activeLayerId = id;
			this.heal3dSelection();
			return;
		}

		this.activeLayerId = id;
		this.layerSelection = [id];
		this.#layerAnchorId = id;
		this.heal3dSelection();
	}

	/** Selects a single layer without disturbing multi-frame selection. */
	#setActiveLayer(id: string): void {
		this.activeLayerId = id;
		this.layerSelection = [id];
		this.#layerAnchorId = id;
		this.heal3dSelection();
	}

	#layerRange(fromId: string, toId: string): string[] {
		const layers = this.doc.layers;
		const a = layers.findIndex((layer) => layer.id === fromId);
		const b = layers.findIndex((layer) => layer.id === toId);
		if (a < 0 || b < 0) return [toId];
		const start = Math.min(a, b);
		const end = Math.max(a, b);
		return layers.slice(start, end + 1).map((layer) => layer.id);
	}

	/** Extends the layer selection from the last anchor to `id` (Shift+click). */
	extendLayerSelection(id: string): void {
		const layers = this.doc.layers;
		if (!layers.some((layer) => layer.id === id)) return;
		if (this.floating) this.commitFloatingSelection();
		this.activeReferenceId = null;
		const anchorId = this.#layerAnchorId ?? this.activeLayerId;
		this.activeLayerId = id;
		this.layerSelection = this.#layerRange(anchorId, id);
		this.heal3dSelection();
	}

	/** Selects one timeline cel (collapses both selections). */
	selectCel(layerId: string, frameIndex: number): void {
		this.selectLayer(layerId);
		this.selectFrame(frameIndex);
	}

	/** Shift+click on a cel: extends the layer and frame selections together. */
	extendCelSelection(layerId: string, frameIndex: number): void {
		const layers = this.doc.layers;
		if (!layers.some((layer) => layer.id === layerId)) return;
		const next = clamp(Math.round(frameIndex), 0, this.doc.frames.length - 1);
		if (this.floating) this.commitFloatingSelection();
		this.activeReferenceId = null;

		const layerAnchorId = this.#layerAnchorId ?? this.activeLayerId;
		const frameAnchorIndex = this.#frameAnchorId
			? this.doc.frames.findIndex((frame) => frame.id === this.#frameAnchorId)
			: this.activeFrame;
		const fromFrame = frameAnchorIndex >= 0 ? frameAnchorIndex : this.activeFrame;

		this.activeLayerId = layerId;
		this.layerSelection = this.#layerRange(layerAnchorId, layerId);
		this.activeFrame = next;
		this.frameSelection = this.#frameIdsBetween(fromFrame, next);
		this.heal3dSelection();
		this.#previewSelectedAudio();
	}

	/**
	 * Selects the rectangular block of frames and layers between two cels.
	 * The end cel becomes the active layer/frame, so the main canvas shows it.
	 */
	selectCelRange(
		fromLayerId: string,
		fromFrame: number,
		toLayerId: string,
		toFrame: number,
	): void {
		const layers = this.doc.layers;
		if (!layers.some((layer) => layer.id === fromLayerId)) return;
		if (!layers.some((layer) => layer.id === toLayerId)) return;
		const lastFrame = clamp(
			Math.round(toFrame),
			0,
			this.doc.frames.length - 1,
		);
		const firstFrame = clamp(
			Math.round(fromFrame),
			0,
			this.doc.frames.length - 1,
		);
		if (this.floating) this.commitFloatingSelection();
		this.activeReferenceId = null;

		this.activeLayerId = toLayerId;
		this.layerSelection = this.#layerRange(fromLayerId, toLayerId);
		this.activeFrame = lastFrame;
		this.frameSelection = this.#frameIdsBetween(firstFrame, lastFrame);
		this.#previewSelectedAudio();
	}

	#frameIdsBetween(a: number, b: number): string[] {
		const start = Math.min(a, b);
		const end = Math.max(a, b);
		return this.doc.frames.slice(start, end + 1).map((frame) => frame.id);
	}

	selectReferenceImage(id: string | null): void {
		if (
			id !== null &&
			!this.doc.references.some((reference) => reference.id === id)
		) {
			return;
		}
		this.activeReferenceId = id;
	}

	clearReferenceSelection(): void {
		this.activeReferenceId = null;
	}

	toggleLayerVisibility(id: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		const visible = !layer.visible;
		// Groups show or hide their whole subtree, mirroring the group lock
		// toggle and the timeline-header bulk visibility button.
		const subtree = isGroupLayer(layer)
			? this.layerSubtreeIds(layer.id)
			: null;
		let changed = false;
		const mutedLayerIds: string[] = [];
		for (const item of this.doc.layers) {
			if (subtree ? !subtree.has(item.id) : item !== layer) continue;
			if (item.visible === visible) continue;
			item.visible = visible;
			changed = true;
			if (!visible && isAudioLayer(item)) mutedLayerIds.push(item.id);
		}
		if (!changed) return;
		if (mutedLayerIds.length > 0) this.#stopAudioLayers(mutedLayerIds);
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	toggleLayerLock(id: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		const locked = !layer.locked;
		// Groups lock and unlock their whole subtree, like the timeline-header
		// bulk toggle.
		const subtree = isGroupLayer(layer)
			? this.layerSubtreeIds(layer.id)
			: null;
		let changed = false;
		for (const item of this.doc.layers) {
			if (subtree ? !subtree.has(item.id) : item !== layer) continue;
			if (item.locked === locked) continue;
			item.locked = locked;
			changed = true;
		}
		if (!changed) return;
		this.dirty = true;
		this.modified = true;
	}

	/** Shows or hides every layer in one step. */
	setAllLayersVisible(visible: boolean): void {
		let changed = false;
		for (const layer of this.doc.layers) {
			if (layer.visible === visible) continue;
			layer.visible = visible;
			changed = true;
		}
		if (!changed) return;
		if (!visible) {
			stopAudioPlayback();
			this.audioPlayheadTime = null;
		}
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	/** Locks or unlocks every layer and group. */
	setAllLayersLocked(locked: boolean): void {
		let changed = false;
		for (const layer of this.doc.layers) {
			if (layer.locked === locked) continue;
			layer.locked = locked;
			changed = true;
		}
		if (!changed) return;
		this.dirty = true;
		this.modified = true;
	}

	/** Links or unlinks newly added cels on every layer; groups are skipped. */
	setAllLayersContinuous(continuous: boolean): void {
		let changed = false;
		for (const layer of this.doc.layers) {
			if (isGroupLayer(layer) || isAudioLayer(layer)) continue;
			if ((layer.continuous === true) === continuous) continue;
			if (continuous) layer.continuous = true;
			else delete layer.continuous;
			changed = true;
		}
		if (!changed) return;
		this.dirty = true;
		this.modified = true;
	}

	renameLayer(id: string, name: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		const trimmed = name.trim();
		if (!layer || !trimmed) return;
		layer.name = trimmed;
		this.dirty = true;
		this.modified = true;
	}

	/**
	 * Sets or clears a layer's timeline identity tint. This is presentation
	 * metadata only, so it is not undoable and does not touch pixel revisions.
	 */
	setLayerColor(id: string, color: string | null): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		if (color === null) {
			if (!layer.color) return;
			delete layer.color;
		} else {
			const next = normalizeLayerColor(color);
			if (!next || next === layer.color) return;
			layer.color = next;
		}
		this.dirty = true;
		this.modified = true;
	}

	setLayerOpacity(id: string, opacity: number): void {
		if (!Number.isFinite(opacity)) return;
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		layer.opacity = clamp(opacity, 0, 1);
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	/**
	 * Toggles a layer's "continuous" flag. Continuous layers link each newly
	 * added cel to the active frame so repeated content stays in sync.
	 */
	toggleLayerContinuous(id: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer || isGroupLayer(layer)) return;
		if (layer.continuous) delete layer.continuous;
		else layer.continuous = true;
		this.dirty = true;
		this.modified = true;
	}

	/** Returns a layer's cel at a frame, or null when sparse/missing. */
	getCel(layerId: string, frameIndex: number): Cel | null {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		return layer?.cels[frameIndex] ?? null;
	}

	/** Returns a cel's current bounds, or null when the cel is sparse/empty. */
	getCelBounds(layerId: string, frameIndex: number): PixelBounds | null {
		const cel = this.getCel(layerId, frameIndex);
		if (!cel) return null;
		return { x: cel.x, y: cel.y, width: cel.width, height: cel.height };
	}

	/** Tight opaque bounds of a cel in document coordinates, or null. */
	getCelContentBounds(
		layerId: string,
		frameIndex: number,
	): PixelBounds | null {
		const cel = this.getCel(layerId, frameIndex);
		return cel ? celContentBounds(cel) : null;
	}

	/** Whether a cel shares its pixels/identity with its `direction` neighbor. */
	isCelLinkedTo(
		layerId: string,
		frameIndex: number,
		direction: -1 | 1,
	): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer) return false;
		const cel = layer.cels[frameIndex] ?? null;
		const other = layer.cels[frameIndex + direction] ?? null;
		if (!cel || !other) return false;
		if (cel === other) return true;
		return (
			!!cel.linkSetId &&
			cel.linkSetId === other.linkSetId
		);
	}

	/** Explicit link set id for a cel when it belongs to a multi-cel link set. */
	getCelLinkSetId(layerId: string, frameIndex: number): string | undefined {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const cel = layer?.cels[frameIndex] ?? null;
		if (!layer || !cel || !isCelLinked(layer, cel)) return undefined;
		return cel.linkSetId;
	}

	/** Frame indices that belong to the same explicit link set as a cel. */
	getCelLinkMembers(layerId: string, frameIndex: number): number[] {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const cel = layer?.cels[frameIndex] ?? null;
		if (!layer || !cel) return [];
		const members: number[] = [];
		layer.cels.forEach((item, index) => {
			if (
				item === cel ||
				(cel.linkSetId && item?.linkSetId === cel.linkSetId)
			) {
				members.push(index);
			}
		});
		return members.length > 1 ? members : [];
	}

	/** Timeline link-group presentation info for a cel, or null. */
	getCelLinkInfo(
		layerId: string,
		frameIndex: number,
	): { id: string; color: string; members: number[] } | null {
		const id = this.getCelLinkSetId(layerId, frameIndex);
		const members = this.getCelLinkMembers(layerId, frameIndex);
		if (!id || members.length < 2) return null;
		return { id, color: linkSetColor(id), members };
	}

	/** Returns the cel's stored properties, or undefined when none are set. */
	getCelProps(layerId: string, frameIndex: number): CelProps | undefined {
		const frame = this.doc.frames[frameIndex];
		if (!frame) return undefined;
		return celPropsOf(this.doc, layerId, frame.id);
	}

	/** Whether the current cel selection can be linked. */
	#hasLinkableSelectedLayer(): boolean {
		const selected = new Set(this.layerSelection);
		return this.doc.layers.some(
			(layer) =>
				selected.has(layer.id) &&
				!isGroupLayer(layer) &&
				!is3dLayer(layer) &&
				!isAudioLayer(layer),
		);
	}

	get canLinkSelectedCels(): boolean {
		return this.selectedFrameCount >= 2 && this.#hasLinkableSelectedLayer();
	}

	/** Unlinking works for any cel selection, including a single cel. */
	get canUnlinkSelectedCels(): boolean {
		return this.selectedFrameCount >= 1 && this.#hasLinkableSelectedLayer();
	}

	/** Recomputes explicit link-set ids after membership changes. */
	#normalizeLayerLinkSets(layer: Layer): void {
		const counts = new Map<string, number>();
		for (const cel of layer.cels) {
			if (!cel?.linkSetId) continue;
			counts.set(cel.linkSetId, (counts.get(cel.linkSetId) ?? 0) + 1);
		}
		const seen = new Set<Cel>();
		for (const cel of layer.cels) {
			if (!cel || seen.has(cel)) continue;
			seen.add(cel);
			if (cel.linkSetId && (counts.get(cel.linkSetId) ?? 0) < 2) {
				delete cel.linkSetId;
			}
		}
	}

	/** Selected layers that own cels; group nodes have no pixels. */
	#selectedCelLayers(): Layer[] {
		const selected = new Set(this.layerSelection);
		return this.doc.layers.filter(
			(layer) =>
				selected.has(layer.id) &&
				!isGroupLayer(layer) &&
				!is3dLayer(layer) &&
				!isAudioLayer(layer),
		);
	}

	#linkPlan(
		layer: Layer,
		frames: readonly number[],
		selectedFrames: Set<number>,
	): {
		layer: Layer;
		source: Cel | null;
		alreadyLinked: boolean;
	} {
		const preferred = selectedFrames.has(this.activeFrame)
			? this.activeFrame
			: frames[0]!;
		const sourceFrame = layer.cels[preferred]
			? preferred
			: frames.find((frame) => layer.cels[frame]);
		const source =
			sourceFrame === undefined ? null : (layer.cels[sourceFrame] ?? null);
		const alreadyLinked =
			!!source &&
			frames.every((frame) => layer.cels[frame] === source) &&
			layer.cels.every(
				(cel, index) => selectedFrames.has(index) || cel !== source,
			);
		return { layer, source, alreadyLinked };
	}

	#applyLinkPlan(
		plan: { layer: Layer; source: Cel | null },
		frames: readonly number[],
		selectedFrames: Set<number>,
	): void {
		const nextLinkSetId = uid("linkset");
		const shared = plan.source
			? cloneCel(plan.source)
			: createEmptyCel(nextLinkSetId);
		shared.linkSetId = nextLinkSetId;
		for (const frame of frames) plan.layer.cels[frame] = shared;
		if (isTilemapLayer(plan.layer) && plan.layer.tilemaps) {
			const preferred = selectedFrames.has(this.activeFrame)
				? this.activeFrame
				: frames[0]!;
			const sourceGrid =
				plan.layer.tilemaps[preferred] ??
				frames
					.map((frame) => plan.layer.tilemaps?.[frame])
					.find((grid) => !!grid);
			if (sourceGrid) {
				for (const frame of frames) {
					plan.layer.tilemaps[frame] = sourceGrid;
				}
			}
		}
		this.#normalizeLayerLinkSets(plan.layer);
	}

	/**
	 * Links every selected cel on each selected layer to one shared cel.
	 * The active frame's pixels overwrite the rest of the selected cels.
	 */
	linkSelectedCels(): void {
		const frames = this.selectedFrameIndices;
		if (frames.length < 2) return;
		const layers = this.#selectedCelLayers();
		if (layers.length === 0) return;

		const selectedFrames = new Set(frames);
		const plans = layers.map((layer) =>
			this.#linkPlan(layer, frames, selectedFrames),
		);
		if (plans.every((plan) => plan.alreadyLinked)) return;

		this.pushHistory("Link cels");
		for (const plan of plans) {
			if (plan.alreadyLinked) continue;
			this.#applyLinkPlan(plan, frames, selectedFrames);
		}
		this.structureRevision++;
		this.revision++;
	}

	/**
	 * Links an arbitrary set of frame indices on one layer into one explicit
	 * link set (non-contiguous groups are supported).
	 */
	linkCels(layerId: string, frameIndices: readonly number[]): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer) || is3dLayer(layer) || isAudioLayer(layer)) return false;
		const frames = [...new Set(frameIndices)]
			.filter(
				(frame) =>
					Number.isInteger(frame) &&
					frame >= 0 &&
					frame < this.doc.frames.length,
			)
			.sort((a, b) => a - b);
		if (frames.length < 2) return false;
		const selectedFrames = new Set(frames);
		const plan = this.#linkPlan(layer, frames, selectedFrames);
		if (plan.alreadyLinked) return false;
		this.pushHistory("Link cels");
		this.#applyLinkPlan(plan, frames, selectedFrames);
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/**
	 * Gives every selected cel its own cel, breaking its links to any other
	 * cel on the same layer. The operation runs for every selected layer.
	 */
	unlinkSelectedCels(): void {
		const frames = this.selectedFrameIndices;
		if (frames.length === 0) return;
		const layers = this.#selectedCelLayers();
		if (layers.length === 0) return;

		const plans = layers.map((layer) => {
			const targets = frames.filter((frame) => {
				const cel = layer.cels[frame] ?? null;
				if (!cel) return false;
				if (isCelLinked(layer, cel)) return true;
				return false;
			});
			return { layer, targets };
		});
		if (plans.every((plan) => plan.targets.length === 0)) return;

		this.pushHistory("Unlink cels");
		for (const plan of plans) {
			for (const frame of plan.targets) {
				const cel = plan.layer.cels[frame];
				if (cel) plan.layer.cels[frame] = cloneCel(cel, null);
				const grid = plan.layer.tilemaps?.[frame];
				if (grid) plan.layer.tilemaps![frame] = cloneTilemapCel(grid);
			}
			this.#normalizeLayerLinkSets(plan.layer);
		}
		this.structureRevision++;
		this.revision++;
	}

	/** Unlinks an arbitrary set of frame indices on one layer. */
	unlinkCels(layerId: string, frameIndices: readonly number[]): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer) || is3dLayer(layer) || isAudioLayer(layer)) return false;
		const frames = [...new Set(frameIndices)].filter(
			(frame) =>
				Number.isInteger(frame) &&
				frame >= 0 &&
				frame < this.doc.frames.length,
		);
		const targets = frames.filter((frame) => {
			const cel = layer.cels[frame] ?? null;
			return !!cel && isCelLinked(layer, cel);
		});
		if (targets.length === 0) return false;
		this.pushHistory("Unlink cels");
		for (const frame of targets) {
			const cel = layer.cels[frame];
			if (cel) layer.cels[frame] = cloneCel(cel, null);
			const grid = layer.tilemaps?.[frame];
			if (grid) layer.tilemaps![frame] = cloneTilemapCel(grid);
		}
		this.#normalizeLayerLinkSets(layer);
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/**
	 * Tightens a cel in place to the minimum rectangle containing its painted
	 * pixels. Linked cels share the Cel object, so all members update together.
	 */
	tightenCel(layerId: string, frameIndex: number): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer) || isAudioLayer(layer)) return false;
		const cel = layer.cels[frameIndex] ?? null;
		if (!cel) return false;
		return tightenCelInPlace(cel);
	}

	/** Tightens the active paint cel; tilemap raster cels are rebuilt instead. */
	tightenActiveCel(): boolean {
		const layer = this.activeLayer;
		if (!layer || isGroupLayer(layer) || isTilemapLayer(layer) || is3dLayer(layer) || isAudioLayer(layer)) return false;
		const cel = layer.cels[this.activeFrame] ?? null;
		if (!cel) return false;
		return tightenCelInPlace(cel);
	}

	/** Snapshots a cel's pixels that currently sit outside the canvas. */
	celOutsideCanvas(layerId: string, frameIndex: number): Cel | null {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer) || isTilemapLayer(layer) || is3dLayer(layer) || isAudioLayer(layer)) return null;
		const cel = layer.cels[frameIndex] ?? null;
		if (!cel) return null;
		return extractCelOutsideCanvas(cel, this.doc.width, this.doc.height);
	}

	/** Snapshots the active cel's pixels that currently sit outside the canvas. */
	activeCelOutsideCanvas(): Cel | null {
		return this.celOutsideCanvas(this.activeLayerId, this.activeFrame);
	}

	/**
	 * Restores an off-canvas snapshot into a cel and tightens it. Used after
	 * canvas-indexed drawing/effects that materialized the cel.
	 */
	mergeCelOutside(
		layerId: string,
		frameIndex: number,
		outside: Cel | null,
	): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer) || isTilemapLayer(layer) || isAudioLayer(layer)) return false;
		let cel = layer.cels[frameIndex] ?? null;
		if (!cel) {
			if (!outside) return false;
			cel = cloneCel(outside);
			layer.cels[frameIndex] = cel;
			return true;
		}
		if (!outside) return tightenCelInPlace(cel);
		return mergeCelWithOutside(
			cel,
			outside,
			this.doc.width,
			this.doc.height,
		);
	}

	/** Restores an off-canvas snapshot into the active cel and tightens it. */
	mergeActiveCelOutside(outside: Cel | null): boolean {
		return this.mergeCelOutside(this.activeLayerId, this.activeFrame, outside);
	}

	/** Deletes a cel from its frame, making the cell sparse/empty. */
	deleteCel(layerId: string, frameIndex: number): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const frame = this.doc.frames[frameIndex];
		if (
			!layer ||
			isGroupLayer(layer) ||
			isTilemapLayer(layer) ||
			isAudioLayer(layer) ||
			!frame
		) {
			return false;
		}
		const cel = layer.cels[frameIndex] ?? null;
		if (!cel) return false;
		this.pushHistory("Delete cel");
		layer.cels[frameIndex] = null;
		this.#normalizeLayerLinkSets(layer);
		const key = celKey(layer.id, frame.id);
		const props = this.doc.celProps;
		if (props?.[key]) {
			const remaining = { ...props[key] };
			delete remaining.opacity;
			delete remaining.zIndex;
			delete remaining.userData;
			if (Object.keys(remaining).length === 0) delete props[key];
		}
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/** Ensures a cel exists for direct editing and returns it. */
	ensureCel(layerId: string, frameIndex: number): Cel | null {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (
			!layer ||
			isGroupLayer(layer) ||
			isAudioLayer(layer) ||
			frameIndex < 0 ||
			frameIndex >= this.doc.frames.length
		) {
			return null;
		}
		let cel = layer.cels[frameIndex] ?? null;
		if (!cel) {
			cel = createEmptyCel();
			layer.cels[frameIndex] = cel;
		}
		return cel;
	}

	/**
	 * Materializes a cel into a full-canvas working buffer. Used by canvas
	 * tools so offset/sparse cels edit through the same coordinates as
	 * full-canvas cels; returns a zeroed buffer when the cel is sparse.
	 */
	celCanvasPixels(layerId: string, frameIndex: number): Uint32Array {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const cel =
			layer && !isGroupLayer(layer) && !isAudioLayer(layer)
				? (layer.cels[frameIndex] ?? null)
				: null;
		const width = this.doc.width;
		const height = this.doc.height;
		return cel
			? celToCanvas(cel, width, height)
			: new Uint32Array(width * height);
	}

	activeCelCanvasPixels(): Uint32Array {
		return this.celCanvasPixels(this.activeLayerId, this.activeFrame);
	}

	/**
	 * Writes a full-canvas working buffer back into a cel. Mutates the
	 * existing Cel object in place so linked cels stay linked; creates a cel
	 * when the cell was sparse.
	 */
	syncCelCanvas(
		layerId: string,
		frameIndex: number,
		pixels: Uint32Array,
	): Cel | null {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (
			!layer ||
			isGroupLayer(layer) ||
			isAudioLayer(layer) ||
			frameIndex < 0 ||
			frameIndex >= this.doc.frames.length
		) {
			return null;
		}
		const width = this.doc.width;
		const height = this.doc.height;
		let cel = layer.cels[frameIndex] ?? null;
		if (!cel) {
			cel = createCel(pixels, width, height);
			layer.cels[frameIndex] = cel;
		} else {
			setCelFullCanvas(cel, pixels, width, height);
		}
		return cel;
	}

	syncActiveCelCanvas(pixels: Uint32Array): Cel | null {
		return this.syncCelCanvas(this.activeLayerId, this.activeFrame, pixels);
	}

	/** Sets or clears a cel's custom opacity (null or >= 1 clears it). */
	setCelOpacity(
		layerId: string,
		frameIndex: number,
		opacity: number | null,
	): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const frame = this.doc.frames[frameIndex];
		if (!layer || isGroupLayer(layer) || isAudioLayer(layer) || !frame) return;

		const value =
			opacity === null || !Number.isFinite(opacity)
				? undefined
				: clamp(opacity, 0, 1);
		const normalized = value === undefined || value >= 1 ? undefined : value;

		const celProps = this.doc.celProps ?? (this.doc.celProps = {});
		const key = celKey(layerId, frame.id);
		const entry = celProps[key];
		if ((entry?.opacity ?? undefined) === normalized) return;

		if (normalized === undefined) {
			if (entry) delete entry.opacity;
		} else {
			(celProps[key] ?? (celProps[key] = {})).opacity = normalized;
		}

		this.#pruneCelPropsEntry(celProps, key);
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	/** Sets or clears a cel's custom z-index (null or 0 clears it). */
	setCelZIndex(
		layerId: string,
		frameIndex: number,
		zIndex: number | null,
	): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const frame = this.doc.frames[frameIndex];
		if (!layer || isGroupLayer(layer) || isAudioLayer(layer) || !frame) return;

		const value =
			zIndex === null || !Number.isFinite(zIndex)
				? undefined
				: Math.round(zIndex);
		const normalized = value === undefined || value === 0 ? undefined : value;

		const celProps = this.doc.celProps ?? (this.doc.celProps = {});
		const key = celKey(layerId, frame.id);
		const entry = celProps[key];
		if ((entry?.zIndex ?? undefined) === normalized) return;

		if (normalized === undefined) {
			if (entry) delete entry.zIndex;
		} else {
			(celProps[key] ?? (celProps[key] = {})).zIndex = normalized;
		}

		this.#pruneCelPropsEntry(celProps, key);
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	#pruneCelPropsEntry(
		celProps: Record<string, CelProps>,
		key: string,
	): void {
		const current = celProps[key];
		if (
			current &&
			current.opacity === undefined &&
			current.zIndex === undefined &&
			current.userData === undefined
		) {
			delete celProps[key];
		}
	}

	/** Drops cel metadata for removed layers and/or frames. */
	#pruneCelMeta(
		removedLayerIds?: Set<string>,
		removedFrameIds?: Set<string>,
	): void {
		const celProps = this.doc.celProps;
		if (!celProps) return;
		const next: Record<string, CelProps> = {};
		let changed = false;
		for (const [key, value] of Object.entries(celProps)) {
			const separator = key.lastIndexOf(":");
			const layerId = key.slice(0, separator);
			const frameId = key.slice(separator + 1);
			if (removedLayerIds?.has(layerId)) {
				changed = true;
				continue;
			}
			if (removedFrameIds?.has(frameId)) {
				changed = true;
				continue;
			}
			next[key] = value;
		}
		if (changed) this.doc.celProps = next;
	}

	/** Adds an empty layer at the bottom of the stack and makes it active. */
	addLayer(): void {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return;
		this.pushHistory("Add layer");
		const layer = createLayer(
			this.#nextLayerName(),
			this.doc.width,
			this.doc.height,
			this.doc.frames.length,
		);
		this.doc.layers.unshift(layer);
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	#nextLayerName(): string {
		const names = new Set(this.doc.layers.map((layer) => layer.name.toLowerCase()));
		let index = 1;
		while (names.has(`layer ${index}`)) index++;
		return `Layer ${index}`;
	}

	#nextGroupName(): string {
		const names = new Set(this.doc.layers.map((layer) => layer.name.toLowerCase()));
		let index = 1;
		while (names.has(`group ${index}`)) index++;
		return `Group ${index}`;
	}

	/** Adds a new empty group at the bottom of the stack. */
	addGroup(): void {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return;
		this.pushHistory("Add group");
		const group = createGroup(this.#nextGroupName());
		this.doc.layers.unshift(group);
		this.#setActiveLayer(group.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	#nextTilesetName(): string {
		const names = new Set(this.tilesets.map((tileset) => tileset.name.toLowerCase()));
		let index = 1;
		while (names.has(`tileset ${index}`)) index++;
		return `Tileset ${index}`;
	}

	#nextTilemapName(): string {
		const names = new Set(this.doc.layers.map((layer) => layer.name.toLowerCase()));
		let index = 1;
		while (names.has(`tilemap ${index}`)) index++;
		return `Tilemap ${index}`;
	}

	/** Appends a tileset to the document without recording undo history. */
	#createTilesetEntry(
		name: string,
		tileWidth: number,
		tileHeight: number,
		shape: TileShape = "square",
		hexOrientation: TileHexOrientation = "pointy",
	): Tileset {
		const tileset = createTileset(
			name,
			tileWidth,
			tileHeight,
			shape,
			hexOrientation,
		);
		this.doc.tilesets = [...this.tilesets, tileset];
		this.activeTilesetId = tileset.id;
		this.tileSelection = [0];
		return tileset;
	}

	/** Creates a tileset and records an undo step. */
	addTileset(
		name: string,
		tileWidth: number,
		tileHeight: number,
		shape: TileShape = "square",
		hexOrientation: TileHexOrientation = "pointy",
	): Tileset {
		this.pushHistory("Add tileset");
		const tileset = this.#createTilesetEntry(
			name,
			tileWidth,
			tileHeight,
			shape,
			hexOrientation,
		);
		this.dirty = true;
		this.modified = true;
		this.revision++;
		return tileset;
	}

	/** Duplicates a tileset (tiles and geometry) under a new id. */
	duplicateTileset(id: string): Tileset | null {
		const source = this.tilesets.find((tileset) => tileset.id === id);
		if (!source) return null;
		if (this.tilesets.length >= 64) return null;
		this.pushHistory("Duplicate tileset");
		const clone = cloneTileset(source);
		clone.id = uid("tileset");
		clone.name = `${source.name} copy`;
		this.doc.tilesets = [...this.tilesets, clone];
		this.activeTilesetId = clone.id;
		this.tileSelection = [0];
		this.dirty = true;
		this.modified = true;
		this.revision++;
		return clone;
	}

	/** Deletes an unused tileset. Tilesets used by a tilemap layer are kept. */
	deleteTileset(id: string): boolean {
		if (!this.tilesets.some((tileset) => tileset.id === id)) return false;
		if (this.doc.layers.some((layer) => layer.tilesetId === id)) return false;
		this.pushHistory("Delete tileset");
		this.doc.tilesets = this.tilesets.filter((tileset) => tileset.id !== id);
		if (this.activeTilesetId === id) {
			this.activeTilesetId = this.tilesets[0]?.id ?? "";
			this.tileSelection = [0];
		}
		this.dirty = true;
		this.modified = true;
		this.revision++;
		return true;
	}

	/** Renames a tileset. Like layer renaming, this is not undoable. */
	renameTileset(id: string, name: string): void {
		const tileset = this.tilesets.find((entry) => entry.id === id);
		const trimmed = name.trim().slice(0, 60);
		if (!tileset || !trimmed || tileset.name === trimmed) return;
		tileset.name = trimmed;
		this.dirty = true;
		this.modified = true;
	}

	setActiveTileset(id: string): void {
		if (!this.tilesets.some((tileset) => tileset.id === id)) return;
		this.activeTilesetId = id;
		this.tileSelection = [0];
	}

	/** Selects one or more tiles in the tileset panel. */
	selectTile(index: number, mode: "replace" | "add" | "toggle" = "replace"): void {
		const tileset = this.activeTileset;
		if (!tileset || index < 0 || index >= tileset.tiles.length) return;
		if (mode === "replace") {
			this.tileSelection = [index];
			return;
		}
		const selected = new Set(this.tileSelection);
		if (mode === "toggle" && selected.has(index)) selected.delete(index);
		else selected.add(index);
		if (selected.size === 0) selected.add(index);
		this.tileSelection = [...selected].sort((a, b) => a - b);
	}

	setTileTransform(orientation: number): void {
		this.tileTransform = orientation & 15;
	}

	toggleTileFlip(axis: "horizontal" | "vertical"): void {
		this.tileTransform ^= axis === "horizontal" ? 1 : 2;
	}

	/**
	 * Shows a tilemap layer and the tileset panel. Creates a tileset when the
	 * project does not have one yet.
	 */
	addTilemap(tilesetId?: string): boolean {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return false;
		const chosen = tilesetId
			? this.tilesets.find((tileset) => tileset.id === tilesetId)
			: this.activeTileset;
		this.pushHistory("Add tilemap layer");
		const tileset =
			chosen ??
			this.#createTilesetEntry(this.#nextTilesetName(), 16, 16, "square");
		const geometry = geometryFor(tileset);
		const size = tileGridSize(geometry, this.doc.width, this.doc.height);
		const frameCount = this.doc.frames.length;
		const layer: Layer = {
			id: uid("layer"),
			name: this.#nextTilemapName(),
			visible: true,
			locked: false,
			opacity: 1,
			cels: Array.from({ length: frameCount }, () => createEmptyCel()),
			isTilemap: true,
			tilesetId: tileset.id,
			tilemaps: Array.from({ length: frameCount }, () =>
				createTilemapCel(size.cols, size.rows),
			),
			continuous: true,
		};
		this.doc.layers.unshift(layer);
		this.activeTilesetId = tileset.id;
		this.tileSelection = [0];
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.active3dObjectId = null;
		this.show3dObjects = false;
		savePanelFlag(SHOW_3D_OBJECTS_KEY, false);
		this.showTileset = true;
		savePanelFlag(SHOW_TILESET_KEY, true);
		this.structureRevision++;
		this.revision++;
		return true;
	}

	setShowTileset(value: boolean): void {
		this.showTileset = value;
		if (value && this.show3dObjects) {
			this.show3dObjects = false;
			savePanelFlag(SHOW_3D_OBJECTS_KEY, false);
		}
		savePanelFlag(SHOW_TILESET_KEY, value);
	}

	setShow3dObjects(value: boolean): void {
		this.show3dObjects = value;
		if (value && this.showTileset) {
			this.showTileset = false;
			savePanelFlag(SHOW_TILESET_KEY, false);
		}
		savePanelFlag(SHOW_3D_OBJECTS_KEY, value);
	}

	setShowTimeline(value: boolean): void {
		this.showTimeline = value;
		savePanelFlag(SHOW_TIMELINE_KEY, value);
	}

	/** Adds a 3D layer with a fresh scene and opens the 3D Objects panel. */
	add3dLayer(): boolean {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return false;
		this.pushHistory("Add 3D layer");
		const names = new Set(this.doc.layers.map((layer) => layer.name.toLowerCase()));
		let index = 1;
		while (names.has(`3d layer ${index}`)) index++;
		const scene = createScene3d();
		const layer: Layer = {
			id: uid("layer"),
			name: `3D Layer ${index}`,
			visible: true,
			locked: false,
			opacity: 1,
			cels: this.doc.frames.map(() => createEmptyCel()),
			is3d: true,
			scene3d: scene,
		};
		this.doc.layers.unshift(layer);
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.active3dObjectId = null;
		this.hovered3dObjectId = null;
		this.showTileset = false;
		savePanelFlag(SHOW_TILESET_KEY, false);
		this.show3dObjects = true;
		savePanelFlag(SHOW_3D_OBJECTS_KEY, true);
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, frame) => frame));
		this.structureRevision++;
		this.revision++;
		return true;
	}

	#nextAudioLayerName(): string {
		const names = new Set(
			this.doc.layers.map((layer) => layer.name.toLowerCase()),
		);
		let index = 1;
		while (names.has(`audio layer ${index}`)) index++;
		return `Audio Layer ${index}`;
	}

	/** Adds an empty audio layer at the bottom of the stack. */
	addAudioLayer(): boolean {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return false;
		this.pushHistory("Add audio layer");
		const layer = createAudioLayer(
			this.#nextAudioLayerName(),
			this.doc.frames.length,
		);
		this.doc.layers.unshift(layer);
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.active3dObjectId = null;
		this.hovered3dObjectId = null;
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/**
	 * Adds a decoded audio clip as a new audio layer. Used by the import
	 * dialog and drag-and-drop audio imports.
	 */
	importAudioLayer(
		source: AudioSource,
		options: { name?: string } = {},
	): string | null {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return null;
		this.pushHistory("Import audio layer");
		const layer = createAudioLayer(
			options.name?.trim().slice(0, 60) || this.#nextAudioLayerName(),
			this.doc.frames.length,
		);
		layer.audio = source;
		this.doc.layers.unshift(layer);
		this.#setActiveLayer(layer.id);
		this.activeReferenceId = null;
		this.active3dObjectId = null;
		this.hovered3dObjectId = null;
		this.structureRevision++;
		this.revision++;
		return layer.id;
	}

	/** Assigns or clears the audio file on an existing audio layer. */
	setAudioSource(layerId: string, source: AudioSource | null): boolean {
		return this.updateAudioLayer(layerId, { audio: source });
	}

	/** Updates any audio layer properties in one undoable document edit. */
	updateAudioLayer(
		layerId: string,
		patch: {
			audio?: AudioSource | null;
			audioStartFrame?: number;
			audioGain?: number;
			audioPan?: number;
			audioSpeed?: number;
		},
	): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || !isAudioLayer(layer)) return false;
		const lastFrame = Math.max(0, this.doc.frames.length - 1);
		const currentStart = Math.max(
			0,
			Math.min(
				lastFrame,
				Number.isFinite(Number(layer.audioStartFrame ?? 0))
					? Math.round(Number(layer.audioStartFrame ?? 0))
					: 0,
			),
		);
		const nextStart =
			patch.audioStartFrame !== undefined &&
			Number.isFinite(patch.audioStartFrame)
				? Math.max(0, Math.min(lastFrame, Math.round(patch.audioStartFrame)))
				: currentStart;
		const currentGain = audioLayerGain(layer);
		const nextGain =
			patch.audioGain !== undefined && Number.isFinite(patch.audioGain)
				? Math.max(0, Math.min(2, patch.audioGain))
				: currentGain;
		const currentPan = audioLayerPan(layer);
		const nextPan =
			patch.audioPan !== undefined && Number.isFinite(patch.audioPan)
				? Math.max(-1, Math.min(1, patch.audioPan))
				: currentPan;
		const currentSpeed = audioLayerSpeed(layer);
		const nextSpeed =
			patch.audioSpeed !== undefined && Number.isFinite(patch.audioSpeed)
				? Math.max(0.25, Math.min(4, patch.audioSpeed))
				: currentSpeed;
		const currentAudio = layer.audio ?? null;
		const nextAudio =
			patch.audio === undefined ? currentAudio : patch.audio;
		const sourceChanged = nextAudio !== currentAudio;
		const startChanged = nextStart !== currentStart;
		const gainChanged = nextGain !== currentGain;
		const panChanged = nextPan !== currentPan;
		const speedChanged = nextSpeed !== currentSpeed;
		if (
			!sourceChanged &&
			!startChanged &&
			!gainChanged &&
			!panChanged &&
			!speedChanged
		) {
			return false;
		}

		this.pushHistory("Edit audio layer");
		if (sourceChanged) {
			if (nextAudio) layer.audio = nextAudio;
			else delete layer.audio;
		}
		if (nextStart === 0) delete layer.audioStartFrame;
		else if (startChanged) layer.audioStartFrame = nextStart;
		if (nextGain === 1) delete layer.audioGain;
		else if (gainChanged) layer.audioGain = nextGain;
		if (nextPan === 0) delete layer.audioPan;
		else if (panChanged) layer.audioPan = nextPan;
		if (nextSpeed === 1) delete layer.audioSpeed;
		else if (speedChanged) layer.audioSpeed = nextSpeed;
		// Changing an audio layer stops any stale preview and refreshes the row.
		this.#clearAudioPreview();
		if (sourceChanged || startChanged) this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return true;
	}

	/** Convenience setters for audio layer properties (undoable). */
	setAudioStartFrame(layerId: string, frame: number): boolean {
		return this.updateAudioLayer(layerId, { audioStartFrame: frame });
	}

	setAudioGain(layerId: string, gain: number): boolean {
		return this.updateAudioLayer(layerId, { audioGain: gain });
	}

	setAudioPan(layerId: string, pan: number): boolean {
		return this.updateAudioLayer(layerId, { audioPan: pan });
	}

	setAudioSpeed(layerId: string, speed: number): boolean {
		return this.updateAudioLayer(layerId, { audioSpeed: speed });
	}

	/** Re-renders one or all frames of a 3D layer into its existing raster cels. */
	refresh3dLayer(layerId?: string, frame?: number): void {
		const layer = layerId
			? this.doc.layers.find((item) => item.id === layerId)
			: this.active3dLayer;
		if (!layer || !is3dLayer(layer) || !layer.scene3d) return;
		const frames =
			frame !== undefined
				? [Math.max(0, Math.min(this.doc.frames.length - 1, frame))]
				: this.doc.frames.map((_, index) => index);
		this.#refresh3dLayerFrames(layer, frames);
	}

	#refresh3dLayerFrames(layer: Layer, frames: readonly number[]): void {
		if (!layer.scene3d) return;
		const width = this.doc.width;
		const height = this.doc.height;
		for (const frame of frames) {
			const rendered = renderScene3dFrame(
				layer.scene3d,
				frame,
				width,
				height,
			);
			const pixels = this.#indexedPixels(rendered);
			const existing = layer.cels[frame] ?? null;
			const tight =
				celFromCanvas(pixels, width, height, {
					trim: true,
					keepEmpty: true,
					linkSetId: existing?.linkSetId,
				}) ?? createEmptyCel(existing?.linkSetId);
			if (existing) {
				existing.pixels = tight.pixels;
				existing.width = tight.width;
				existing.height = tight.height;
				existing.x = tight.x;
				existing.y = tight.y;
			} else {
				layer.cels[frame] = tight;
			}
		}
	}

	/** Resolves a material (primitive, text, or one custom surface) at a frame. */
	resolved3dMaterial(
		objectId: string,
		surfaceIndex: number | null,
		frame = this.activeFrame,
	): Material3D | null {
		const scene = this.active3dScene;
		if (!scene) return null;
		const object = scene.objects.find((entry) => entry.id === objectId);
		if (!object) return null;
		const resolved = resolveObject3d(scene, object, frame);
		if (surfaceIndex === null) return resolved.material ?? null;
		return resolved.surfaces?.[surfaceIndex]?.material ?? null;
	}

	/** Adds one object to the active 3D scene, selects it, and renders all frames. */
	add3dObject(
		type: Object3DType,
		options: {
			name?: string;
			surfaces?: SceneObject3D["surfaces"];
			position?: [number, number, number];
		} = {},
	): string | null {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return null;
		if (scene.objects.length >= MAX_SCENE3D_OBJECTS) return null;
		this.pushHistory("Add 3D object");
		const object = createObject3d(
			type,
			options.name ?? uniqueObjectName(scene, this.#defaultObjectBaseName(type)),
		);
		object.name = uniqueObjectName(scene, object.name);
		if (options.surfaces) object.surfaces = options.surfaces;
		if (options.position) object.position = [...options.position];
		scene.objects.push(object);
		this.active3dObjectId = object.id;
		this.hovered3dObjectId = null;
		this.showTileset = false;
		savePanelFlag(SHOW_TILESET_KEY, false);
		this.show3dObjects = true;
		savePanelFlag(SHOW_3D_OBJECTS_KEY, true);
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, frame) => frame));
		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return object.id;
	}

	#defaultObjectBaseName(type: Object3DType): string {
		switch (type) {
			case "box":
				return "BoxMesh";
			case "sphere":
				return "SphereMesh";
			case "capsule":
				return "CapsuleMesh";
			case "cylinder":
				return "CylinderMesh";
			case "prism":
				return "PrismMesh";
			case "torus":
				return "TorusMesh";
			case "plane":
				return "PlaneMesh";
			case "text":
				return "TextMesh";
			case "mesh":
				return "CustomMesh";
			case "directional-light":
				return "DirectionalLight";
			case "spot-light":
				return "SpotLight";
			case "omni-light":
				return "OmniLight";
		}
	}

	/** Removes a 3D object and its descendants, plus their animation tracks. */
	remove3dObject(objectId: string): boolean {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return false;
		if (!scene.objects.some((object) => object.id === objectId)) return false;
		this.pushHistory("Remove 3D object");
		const removed = new Set<string>();
		const collect = (id: string): void => {
			removed.add(id);
			for (const child of scene.objects) {
				if (child.parentId === id && !removed.has(child.id)) collect(child.id);
			}
		};
		collect(objectId);
		scene.objects = scene.objects.filter((object) => !removed.has(object.id));
		for (const id of removed) removeTargetTracks(scene, id);
		if (this.active3dObjectId && removed.has(this.active3dObjectId)) {
			this.active3dObjectId = null;
		}
		if (this.hovered3dObjectId && removed.has(this.hovered3dObjectId)) {
			this.hovered3dObjectId = null;
		}
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, frame) => frame));
		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return true;
	}

	/**
	 * Immutable update of one 3D property. By default the value is keyed on the
	 * active frame and recorded as one undo step.
	 */
	set3dProperty(
		targetId: string,
		path: string,
		value: unknown,
		options: {
			frame?: number;
			recordHistory?: boolean;
			label?: string;
			allFrames?: boolean;
		} = {},
	): boolean {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return false;
		if (targetId !== "camera" && targetId !== "environment") {
			if (!scene.objects.some((object) => object.id === targetId)) return false;
		}
		const frame = Math.max(
			0,
			Math.min(this.doc.frames.length - 1, options.frame ?? this.activeFrame),
		);
		if (!isValidTargetProperty(scene, targetId, path)) return false;
		// Non-animatable display name updates the base object directly.
		if (
			path === "name" &&
			targetId !== "camera" &&
			targetId !== "environment"
		) {
			const object = scene.objects.find((entry) => entry.id === targetId);
			if (!object) return false;
			const name = String(value ?? "").trim().slice(0, 60);
			if (!name || object.name === name) return false;
			if (options.recordHistory !== false) this.pushHistory("Rename 3D object");
			object.name = name;
			this.dirty = true;
			this.modified = true;
			this.revision++;
			return true;
		}
		const current = resolveTargetProperty(scene, targetId, path, frame);
		if (sceneValuesEqual(current, value)) return false;
		if (options.recordHistory !== false) {
			this.pushHistory(options.label ?? "Edit 3D object property");
		}
		if (options.allFrames) {
			// Set a base value on the object and clear the entire track for this path.
			setSceneBaseProperty(scene, targetId, path, value);
			removePropertyTrack(scene, targetId, path);
		} else {
			setTrackValue(scene, targetId, path, frame, value);
		}
		this.dirty = true;
		this.modified = true;
		if (options.recordHistory === false) {
			this.#refresh3dLayerFrames(layer, [frame]);
		} else {
			this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, index) => index));
			this.structureRevision++;
		}
		this.touch();
		return true;
	}

	/** Reads the active-frame value of a 3D property (with key fallback). */
	get3dProperty(targetId: string, path: string, frame = this.activeFrame): unknown {
		const scene = this.active3dScene;
		if (!scene) return undefined;
		return resolveTargetProperty(scene, targetId, path, frame);
	}

	has3dKey(targetId: string, path: string, frame = this.activeFrame): boolean {
		const scene = this.active3dScene;
		return scene ? hasExplicitTrackKey(scene, targetId, path, frame) : false;
	}

	has3dTrack(targetId: string, path: string): boolean {
		const scene = this.active3dScene;
		return scene ? hasAnyTrackKey(scene, targetId, path) : false;
	}

	/** Adds or removes the active-frame key for a 3D property. */
	toggle3dKey(targetId: string, path: string): boolean {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return false;
		const frame = this.activeFrame;
		if (hasExplicitTrackKey(scene, targetId, path, frame)) {
			this.pushHistory("Remove 3D keyframe");
			clearTrackValue(scene, targetId, path, frame);
		} else {
			const value = resolveTargetProperty(scene, targetId, path, frame);
			if (value === undefined) return false;
			this.pushHistory("Key 3D property");
			setTrackValue(scene, targetId, path, frame, value);
		}
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, index) => index));
		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return true;
	}

	/**
	 * Writes per-frame transform keys during a gizmo drag without recording
	 * history (the caller pushes one snapshot at drag start).
	 */
	set3dTransform(
		objectId: string,
		transform: { position?: [number, number, number]; rotation?: [number, number, number]; scale?: [number, number, number] },
		frame = this.activeFrame,
	): void {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return;
		const object = scene.objects.find((entry) => entry.id === objectId);
		if (!object) return;
		let changed = false;
		if (
			transform.position &&
			!sceneValuesEqual(resolveTargetProperty(scene, objectId, "position", frame), transform.position)
		) {
			setTrackValue(scene, objectId, "position", frame, transform.position);
			changed = true;
		}
		if (
			transform.rotation &&
			!sceneValuesEqual(resolveTargetProperty(scene, objectId, "rotation", frame), transform.rotation)
		) {
			setTrackValue(scene, objectId, "rotation", frame, transform.rotation);
			changed = true;
		}
		if (
			transform.scale &&
			!sceneValuesEqual(resolveTargetProperty(scene, objectId, "scale", frame), transform.scale)
		) {
			setTrackValue(scene, objectId, "scale", frame, transform.scale);
			changed = true;
		}
		if (!changed) return;
		this.#refresh3dLayerFrames(layer, [frame]);
		this.dirty = true;
		this.modified = true;
		this.touch();
	}

	/** Refreshes every frame after an interactive 3D edit finishes. */
	commit3dEdit(layerId?: string): void {
		const layer = layerId
			? this.doc.layers.find((item) => item.id === layerId)
			: this.active3dLayer;
		if (!layer || !is3dLayer(layer) || !layer.scene3d) return;
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, index) => index));
		this.structureRevision++;
		this.revision++;
	}

	/** Sets a material's albedo texture for the active frame (undoable). */
	set3dMaterialTexture(
		objectId: string,
		surfaceIndex: number | null,
		texture: Texture3D | null,
		options: {
			frame?: number;
			recordHistory?: boolean;
			label?: string;
		} = {},
	): boolean {
		const path =
			surfaceIndex === null
				? "mesh:material:albedo_texture"
				: `mesh:surface_${surfaceIndex}/material:albedo_texture`;
		return this.set3dProperty(objectId, path, texture, {
			frame: options.frame ?? this.activeFrame,
			recordHistory: options.recordHistory !== false,
			label: options.label ?? "Change 3D texture",
		});
	}

	/** Opens the pixel texture editor for a material on the active frame. */
	openTextureEditor(objectId: string, surfaceIndex: number | null): void {
		const layer = this.active3dLayer;
		if (!layer || !layer.scene3d) return;
		if (!layer.scene3d.objects.some((object) => object.id === objectId)) return;
		this.textureEditorTarget = {
			layerId: layer.id,
			objectId,
			surfaceIndex,
		};
		this.textureEditorOpen = true;
	}

	/** Raycasts the active 3D layer at a document-space point. */
	raycast3d(docX: number, docY: number, frame = this.activeFrame): Raycast3DHit | null {
		const layer = this.active3dLayer;
		if (!layer?.scene3d) return null;
		return raycastScene3d(
			layer.scene3d,
			frame,
			this.doc.width,
			this.doc.height,
			docX,
			docY,
		);
	}

	/**
	 * Stamps the current color onto the active object's albedo texture.
	 * Returns false when the cursor does not hit a mesh.
	 */
	paint3dTextureAt(
		docX: number,
		docY: number,
		color: number,
		brushSize: number,
		drafts: Map<string, Texture3D>,
		frame = this.activeFrame,
	): { hit: Raycast3DHit; texture: Texture3D; changed: boolean } | null {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return null;
		const hit = raycastScene3d(
			scene,
			frame,
			this.doc.width,
			this.doc.height,
			docX,
			docY,
		);
		if (!hit) return null;
		const key = `${hit.objectId}:${hit.surfaceIndex}`;
		const baseMaterial = this.resolved3dMaterial(hit.objectId, hit.surfaceIndex, frame);
		const baseTexture =
			drafts.get(key) ??
			baseMaterial?.albedoTexture ??
			createSolidTexture3d(64, 64, "#ffffffff");
		const stamp = stampTextureAtUV(
			baseTexture,
			hit.u,
			hit.v,
			color,
			brushSize,
			false,
		);
		if (stamp.changed) {
			drafts.set(key, stamp.texture);
			this.set3dMaterialTexture(hit.objectId, hit.surfaceIndex, stamp.texture, {
				frame,
				recordHistory: false,
			});
		}
		return { hit, texture: stamp.texture, changed: stamp.changed };
	}

	/** Loads OBJ/GLTF/GLB files into the active 3D layer (one undo step). */
	async import3dModelFiles(files: File[]): Promise<number> {
		const layer = this.active3dLayer;
		const scene = layer?.scene3d;
		if (!layer || !scene) return 0;
		const result = await loadModel3DFiles(files);
		if (result.errors.length > 0) {
			throw new Error(result.errors.join("\n"));
		}
		const drafts: SceneObject3D[] = [];
		for (const model of result.models) {
			for (const object of model.objects) drafts.push(object);
		}
		if (drafts.length === 0) return 0;
		const space = MAX_SCENE3D_OBJECTS - scene.objects.length;
		if (space <= 0) throw new Error("This 3D layer already has the maximum number of objects.");
		const accepted = drafts.slice(0, space);
		this.pushHistory("Import 3D model");
		const ids: string[] = [];
		for (const draft of accepted) {
			const clone = cloneObject3d(draft);
			clone.id = uid("object3d");
			clone.name = uniqueObjectName(scene, clone.name);
			delete clone.parentId;
			scene.objects.push(clone);
			ids.push(clone.id);
		}
		this.active3dObjectId = ids[0] ?? this.active3dObjectId;
		this.hovered3dObjectId = null;
		this.showTileset = false;
		savePanelFlag(SHOW_TILESET_KEY, false);
		this.show3dObjects = true;
		savePanelFlag(SHOW_3D_OBJECTS_KEY, true);
		this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, index) => index));
		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return ids.length;
	}

	/** Applies the tool best suited to the new active layer type. */
	handleActiveLayerKindChange(
		_previous: "pixel" | "group" | "tilemap" | "3d" | "audio",
		current: "pixel" | "group" | "tilemap" | "3d" | "audio",
	): void {
		if (current === "3d") {
			const scene = this.active3dScene;
			if (
				this.active3dObjectId &&
				!scene?.objects.some((object) => object.id === this.active3dObjectId)
			) {
				this.active3dObjectId = null;
			}
			this.hovered3dObjectId = null;
			if (!this.doubleToolEnabled) {
				if (this.tool !== "pan" && this.tool !== "zoom" && this.tool !== "eyedropper") {
					this.tool = "3d-shape-edit";
				}
			} else {
				if (this.leftTool !== "pencil" && this.leftTool !== "pan" && this.leftTool !== "eyedropper") {
					this.leftTool = "3d-shape-edit";
				}
				if (this.rightTool === "eraser" || this.rightTool === "move") {
					this.rightTool = "pan";
				}
				this.tool = this.activeToolSlot === "right" ? this.rightTool : this.leftTool;
			}
		} else {
			this.active3dObjectId = null;
			this.hovered3dObjectId = null;
			if (this.tool === "3d-shape-edit") this.tool = "pencil";
			if (this.leftTool === "3d-shape-edit") this.leftTool = "pencil";
			if (this.rightTool === "3d-shape-edit") this.rightTool = "eyedropper";
		}
		this.#syncActiveSlice();
	}

	heal3dSelection(): void {
		const scene = this.active3dScene;
		if (!scene) {
			this.active3dObjectId = null;
			this.hovered3dObjectId = null;
			return;
		}
		if (
			this.active3dObjectId &&
			!scene.objects.some((object) => object.id === this.active3dObjectId)
		) {
			this.active3dObjectId = null;
		}
		if (
			this.hovered3dObjectId &&
			!scene.objects.some((object) => object.id === this.hovered3dObjectId)
		) {
			this.hovered3dObjectId = null;
		}
	}

	/** Lists 3D objects in top-down hierarchy order for the panel. */
	get object3dTree(): { object: SceneObject3D; depth: number }[] {
		const scene = this.active3dScene;
		if (!scene) return [];
		const children = new Map<string | undefined, SceneObject3D[]>();
		for (const object of scene.objects) {
			const parent = object.parentId && scene.objects.some((entry) => entry.id === object.parentId)
				? object.parentId
				: undefined;
			const list = children.get(parent) ?? [];
			list.push(object);
			children.set(parent, list);
		}
		const rows: { object: SceneObject3D; depth: number }[] = [];
		const visit = (object: SceneObject3D, depth: number): void => {
			rows.push({ object, depth });
			for (const child of children.get(object.id) ?? []) visit(child, depth + 1);
		};
		for (const root of children.get(undefined) ?? []) visit(root, 0);
		return rows;
	}

	object3dPropertyDescriptorsFor(object: SceneObject3D) {
		return objectPropertyDescriptors(object);
	}

	/** Geometry for a tilemap layer, or null for ordinary paint layers. */
	tileGeometryFor(layer: Layer): TileGeometry | null {
		if (!isTilemapLayer(layer)) return null;
		const tileset = layerTileset(this.doc, layer);
		return tileset ? geometryFor(tileset, layer) : null;
	}

	tileCellAtPoint(
		layer: Layer,
		x: number,
		y: number,
	): { col: number; row: number } | null {
		const geometry = this.tileGeometryFor(layer);
		return geometry ? tileCellAt(geometry, x, y) : null;
	}

	/** Current tile index at a grid cell of the active tilemap layer. */
	tilemapTileAtCell(col: number, row: number): number {
		return tilemapTileAt(this.activeTilemapGrid ?? undefined, col, row);
	}

	/**
	 * Writes one tile cell. With autotiling enabled the chosen tile is resolved
	 * against its neighbors, and the neighboring tiles are reflowed too.
	 */
	paintTilemapCell(
		col: number,
		row: number,
		options: {
			tileIndex?: number;
			transform?: number;
			erase?: boolean;
			autotile?: boolean;
		} = {},
	): boolean {
		const layer = this.activeTilemapLayer;
		if (!layer) return false;
		const tileset = layerTileset(this.doc, layer);
		const grid = layer.tilemaps?.[this.activeFrame];
		if (!tileset || !grid) return false;
		const index = tilemapCellIndex(grid, col, row);
		if (index < 0) return false;

		const erase = options.erase === true;
		let value = erase
			? -1
			: (options.tileIndex ??
				chooseWeightedTile(tileset, this.tileSelection));
		if (!erase && (value < 0 || value >= tileset.tiles.length)) return false;
		const transform = erase
			? 0
			: (options.transform ?? this.tileTransform) & 15;
		const previous = grid.cells[index] ?? -1;
		if (previous === value && (grid.transforms?.[index] ?? 0) === transform) {
			return false;
		}
		if (!erase && options.autotile !== false && this.tileAutotile) {
			grid.cells[index] = value;
			value = autotileTileAt(tileset, grid, col, row, value);
		}
		grid.cells[index] = value;
		if (transform === 0) {
			if (grid.transforms) grid.transforms[index] = 0;
		} else {
			if (!grid.transforms) {
				grid.transforms = new Uint8Array(grid.cols * grid.rows);
			}
			grid.transforms[index] = transform;
		}
		if (this.tileAutotile && options.autotile !== false) {
			reflowAutotileNeighbors(tileset, grid, col, row);
		}
		return true;
	}

	eraseTilemapCell(col: number, row: number): boolean {
		return this.paintTilemapCell(col, row, { erase: true });
	}

	/** Re-rasterizes one tilemap frame into its existing cel buffer. */
	refreshTilemapFrame(layer: Layer, frameIndex: number): void {
		const tileset = layerTileset(this.doc, layer);
		if (!tileset) return;
		const width = this.doc.width;
		const height = this.doc.height;
		const raster = new Uint32Array(width * height);
		rasterizeTilemap(layer, frameIndex, tileset, width, height, raster);
		const existing = layer.cels[frameIndex] ?? null;
		const tight =
			celFromCanvas(raster, width, height, {
				trim: true,
				keepEmpty: true,
				linkSetId: existing?.linkSetId,
			}) ?? createEmptyCel(existing?.linkSetId);
		if (existing) {
			existing.pixels = tight.pixels;
			existing.width = tight.width;
			existing.height = tight.height;
			existing.x = tight.x;
			existing.y = tight.y;
		} else {
			layer.cels[frameIndex] = tight;
		}
	}

	refreshTilemapLayer(layerId: string, frameIndex?: number): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || !isTilemapLayer(layer)) return;
		if (frameIndex !== undefined) {
			this.refreshTilemapFrame(layer, frameIndex);
			return;
		}
		for (let frame = 0; frame < this.doc.frames.length; frame++) {
			this.refreshTilemapFrame(layer, frame);
		}
	}

	refreshActiveTilemap(): void {
		const layer = this.activeTilemapLayer;
		if (!layer) return;
		this.refreshTilemapFrame(layer, this.activeFrame);
		this.touch();
	}

	/** Re-rasterizes every tilemap layer using a tileset after tile edits. */
	refreshTilemapsUsingTileset(tilesetId: string): void {
		for (const layer of this.doc.layers) {
			if (!isTilemapLayer(layer) || layer.tilesetId !== tilesetId) continue;
			this.refreshTilemapLayer(layer.id);
		}
	}

	/**
	 * Records a pixel-edit history step. Tilemap layers need a full snapshot
	 * because editing their raster also rewrites tileset pixels and tile grids.
	 */
	pushPaintHistory(
		layerId: string = this.activeLayerId,
		frame: number = this.activeFrame,
		label = "Pixel edit",
	): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (isTilemapLayer(layer)) {
			this.pushHistory(label);
			return;
		}
		this.pushHistoryCel(layerId, frame, label);
	}

	/**
	 * Converts the difference between a tilemap layer's previous raster and its
	 * painted raster into tile pixel edits. Cells with no tile (or with a fully
	 * transparent tile) receive a fresh tile; other cells edit their existing
	 * tile in place, so every placed instance updates together.
	 */
	commitTilemapPixelEdit(
		layerId: string,
		frameIndex: number,
		before: Uint32Array,
	): number {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const tileset = layer ? layerTileset(this.doc, layer) : null;
		const grid = layer?.tilemaps?.[frameIndex];
		const cel = layer?.cels[frameIndex];
		if (!layer || !isTilemapLayer(layer) || !tileset || !grid || !cel) {
			return 0;
		}
		const geometry = geometryFor(tileset, layer);
		const width = this.doc.width;
		const height = this.doc.height;
		if (before.length !== width * height) return 0;
		const painted = celToCanvas(cel, width, height);
		const blankTiles = new Map<number, boolean>();
		const modifiedTiles = new Set<number>();
		let changed = 0;

		const isBlankTile = (index: number): boolean => {
			const cached = blankTiles.get(index);
			if (cached !== undefined) return cached;
			const tile = tileset.tiles[index];
			let blank = true;
			if (tile) {
				for (const value of tile.pixels) {
					if ((value >>> 24) !== 0) {
						blank = false;
						break;
					}
				}
			}
			blankTiles.set(index, blank);
			return blank;
		};

		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const index = y * width + x;
				const next = painted[index] ?? 0;
				if (next === (before[index] ?? 0)) continue;
				const cell = tileCellAt(geometry, x, y);
				const cellIndex = tilemapCellIndex(grid, cell.col, cell.row);
				if (cellIndex < 0) continue;
				const origin = tileCellOrigin(geometry, cell.col, cell.row);
				const localX = x - origin.x;
				const localY = y - origin.y;
				if (
					localX < 0 ||
					localY < 0 ||
					localX >= geometry.tileWidth ||
					localY >= geometry.tileHeight
				) {
					continue;
				}
				const transform = grid.transforms?.[cellIndex] ?? 0;
				const source = inverseTileTransformPixel(
					transform,
					localX,
					localY,
					geometry.tileWidth,
					geometry.tileHeight,
				);
				if (!source) continue;
				let tileIndex = grid.cells[cellIndex] ?? -1;
				if (tileIndex < 0 || isBlankTile(tileIndex)) {
					if (tileset.tiles.length >= MAX_TILESET_TILES) continue;
					const tile = createTile(tileset.tileWidth, tileset.tileHeight);
					const previous = tileset.tiles[tileIndex];
					if (previous) {
						if (previous.probability !== undefined) {
							tile.probability = previous.probability;
						}
						if (previous.peering !== undefined) {
							tile.peering = previous.peering;
						}
					}
					tileset.tiles.push(tile);
					tileIndex = tileset.tiles.length - 1;
					grid.cells[cellIndex] = tileIndex;
					blankTiles.set(tileIndex, false);
				}
				const tile = tileset.tiles[tileIndex];
				if (!tile) continue;
				tile.pixels[source.y * geometry.tileWidth + source.x] = next;
				modifiedTiles.add(tileIndex);
				changed++;
			}
		}

		if (changed === 0) return 0;
		for (const index of modifiedTiles) {
			const tile = tileset.tiles[index];
			if (!tile) continue;
			tile.pixels = this.#indexedPixels(tile.pixels);
		}
		this.refreshTilemapLayer(layerId, frameIndex);
		this.touch();
		return changed;
	}

	/** Duplicates a tile and appends the copy to the tileset. */
	duplicateTile(tilesetId: string, tileIndex: number): number | null {
		const tileset = this.tilesets.find((entry) => entry.id === tilesetId);
		const source = tileset?.tiles[tileIndex];
		if (!tileset || !source || tileset.tiles.length >= MAX_TILESET_TILES) {
			return null;
		}
		this.pushHistory("Duplicate tile");
		const index = tileset.tiles.length;
		tileset.tiles.push({
			pixels: new Uint32Array(source.pixels),
			...(source.probability !== undefined
				? { probability: source.probability }
				: {}),
			...(source.peering !== undefined ? { peering: source.peering } : {}),
		});
		this.tileSelection = [index];
		this.dirty = true;
		this.modified = true;
		this.revision++;
		return index;
	}

	/**
	 * Deletes tiles from a tileset and remaps every grid that references it.
	 * Cells using a deleted tile are cleared. At least one tile is kept.
	 */
	deleteTiles(tilesetId: string, indices: number[]): number {
		const tileset = this.tilesets.find((entry) => entry.id === tilesetId);
		if (!tileset) return 0;
		const unique = [...new Set(indices)]
			.filter(
				(index) =>
					Number.isInteger(index) && index >= 0 && index < tileset.tiles.length,
			)
			.sort((a, b) => a - b);
		if (unique.length === 0) return 0;
		if (tileset.tiles.length - unique.length < 1) return 0;
		this.pushHistory(unique.length === 1 ? "Delete tile" : "Delete tiles");
		const removed = new Set(unique);
		const remap = new Int32Array(tileset.tiles.length);
		let next = 0;
		for (let index = 0; index < tileset.tiles.length; index++) {
			remap[index] = removed.has(index) ? -1 : next++;
		}
		const keep = tileset.tiles.filter((_tile, index) => !removed.has(index));
		tileset.tiles.splice(0, tileset.tiles.length, ...keep);
		const seen = new Set<TilemapCel>();
		for (const layer of this.doc.layers) {
			if (!isTilemapLayer(layer) || layer.tilesetId !== tilesetId) continue;
			for (const grid of layer.tilemaps ?? []) {
				// Continuous layers share one grid across frames; remap it once.
				if (seen.has(grid)) continue;
				seen.add(grid);
				for (let cell = 0; cell < grid.cells.length; cell++) {
					const value = grid.cells[cell] ?? -1;
					if (value < 0 || value >= remap.length) continue;
					const mapped = remap[value] ?? -1;
					if (mapped !== value) grid.cells[cell] = mapped;
				}
			}
			this.refreshTilemapLayer(layer.id);
		}
		this.tileSelection = [Math.max(0, Math.min(unique[0], tileset.tiles.length - 1))];
		this.structureRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
		return unique.length;
	}

	updateTileProperties(
		tileIndex: number,
		patch: { probability?: number; peering?: number },
	): void {
		const tileset = this.activeTileset;
		const tile = tileset?.tiles[tileIndex];
		if (!tileset || !tile) return;
		if (patch.probability !== undefined) {
			const value = clamp(patch.probability, 0, 100);
			tile.probability = value === 1 ? undefined : value;
		}
		if (patch.peering !== undefined) {
			const value = Math.round(patch.peering) & 0xff;
			tile.peering = value === 0 ? undefined : value;
		}
		this.dirty = true;
		this.modified = true;
	}

	/** Changes a tilemap layer's tileset and re-grids its existing cells. */
	setLayerTileset(layerId: string, tilesetId: string): boolean {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		const tileset = this.tilesets.find((entry) => entry.id === tilesetId);
		if (!layer || !isTilemapLayer(layer) || !tileset) return false;
		if (layer.tilesetId === tilesetId) return false;
		this.pushHistory("Change tilemap tileset");
		layer.tilesetId = tilesetId;
		this.activeTilesetId = tilesetId;
		this.#regridTilemapLayer(layer);
		this.activeTilesetId = tilesetId;
		this.tileSelection = [0];
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/** Enables or disables place-only mode and its per-layer grid overrides. */
	setTilemapPlaceOnly(
		layerId: string,
		enabled: boolean,
		options: {
			tileWidth?: number;
			tileHeight?: number;
			shape?: TileShape;
			hexOrientation?: TileHexOrientation;
		} = {},
	): void {
		const layer = this.doc.layers.find((item) => item.id === layerId);
		if (!layer || !isTilemapLayer(layer)) return;
		this.pushHistory(enabled ? "Enable place-only mode" : "Disable place-only mode");
		layer.tilePlaceOnly = enabled || undefined;
		if (enabled) {
			const tileset = layerTileset(this.doc, layer);
			layer.tileWidth = clamp(
				Math.round(options.tileWidth ?? tileset?.tileWidth ?? 16),
				1,
				2048,
			);
			layer.tileHeight = clamp(
				Math.round(options.tileHeight ?? tileset?.tileHeight ?? 16),
				1,
				2048,
			);
			layer.tileShape = options.shape ?? tileset?.shape ?? "square";
			layer.tileHexOrientation =
				layer.tileShape === "hexagonal"
					? (options.hexOrientation ??
						tileset?.hexOrientation ??
						"pointy")
					: undefined;
		} else {
			layer.tileWidth = undefined;
			layer.tileHeight = undefined;
			layer.tileShape = undefined;
			layer.tileHexOrientation = undefined;
		}
		this.#regridTilemapLayer(layer);
		this.structureRevision++;
		this.revision++;
	}

	/** Resizes every frame grid of a tilemap layer to its current geometry. */
	#regridTilemapLayer(layer: Layer): void {
		if (!isTilemapLayer(layer)) return;
		const geometry = this.tileGeometryFor(layer);
		if (!geometry) return;
		const size = tileGridSize(geometry, this.doc.width, this.doc.height);
		const next: TilemapCel[] = [];
		for (let frame = 0; frame < this.doc.frames.length; frame++) {
			const source = layer.tilemaps?.[frame];
			const grid = createTilemapCel(size.cols, size.rows);
			if (source) {
				const cols = Math.min(source.cols, grid.cols);
				const rows = Math.min(source.rows, grid.rows);
				for (let row = 0; row < rows; row++) {
					for (let col = 0; col < cols; col++) {
						const from = row * source.cols + col;
						const to = row * grid.cols + col;
						grid.cells[to] = source.cells[from] ?? -1;
						if (source.transforms?.[from]) {
							if (!grid.transforms) {
								grid.transforms = new Uint8Array(grid.cols * grid.rows);
							}
							grid.transforms[to] = source.transforms[from]!;
						}
					}
				}
			}
			next.push(grid);
		}
		layer.tilemaps = next;
		this.refreshTilemapLayer(layer.id);
	}

	/** Sets a tileset's geometry and re-grids every layer that uses it. */
	setTilesetGeometry(
		id: string,
		tileWidth: number,
		tileHeight: number,
		shape: TileShape,
		hexOrientation: TileHexOrientation = "pointy",
	): boolean {
		const tileset = this.tilesets.find((entry) => entry.id === id);
		if (!tileset) return false;
		const width = clamp(Math.round(tileWidth) || 1, 1, 2048);
		const height = clamp(Math.round(tileHeight) || 1, 1, 2048);
		if (
			tileset.tileWidth === width &&
			tileset.tileHeight === height &&
			tileset.shape === shape &&
			(tileset.hexOrientation ?? "pointy") === hexOrientation
		) {
			return false;
		}
		this.pushHistory("Change tileset geometry");
		const oldWidth = tileset.tileWidth;
		const oldHeight = tileset.tileHeight;
		tileset.tileWidth = width;
		tileset.tileHeight = height;
		tileset.shape = shape;
		tileset.hexOrientation =
			shape === "hexagonal" ? hexOrientation : undefined;
		for (const tile of tileset.tiles) {
			tile.pixels = scalePixelsNearest(
				tile.pixels,
				oldWidth,
				oldHeight,
				width,
				height,
			);
		}
		for (const layer of this.doc.layers) {
			if (layer.tilesetId !== id) continue;
			this.#regridTilemapLayer(layer);
		}
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/** Adds imported tile images to a tileset. */
	appendTiles(tilesetId: string, tiles: TileDef[]): number {
		const tileset = this.tilesets.find((entry) => entry.id === tilesetId);
		if (!tileset || tiles.length === 0) return 0;
		this.pushHistory("Import tiles");
		const room = Math.max(0, 4096 - tileset.tiles.length);
		const accepted = tiles.slice(0, room).map((tile) => ({
			pixels: this.#indexedPixels(
				fitTilePixels(tile.pixels, tileset.tileWidth * tileset.tileHeight),
			),
			...(tile.probability !== undefined
				? { probability: tile.probability }
				: {}),
			...(tile.peering !== undefined ? { peering: tile.peering } : {}),
		}));
		tileset.tiles.push(...accepted);
		this.activeTilesetId = tilesetId;
		this.tileSelection = [Math.max(0, tileset.tiles.length - accepted.length)];
		this.dirty = true;
		this.modified = true;
		this.revision++;
		return accepted.length;
	}

	/** Wraps every selected layer in a new group at the topmost selection. */
	groupSelectedLayers(): void {
		const layers = this.doc.layers;
		const selected = new Set(this.layerSelection);
		if (layers.length >= MAX_PROJECT_LAYERS) return;
		if (!layers.some((layer) => selected.has(layer.id))) return;

		const parentById = new Map(
			layers.map((layer) => [layer.id, layer.parentId]),
		);
		const hasSelectedAncestor = (id: string): boolean => {
			let parentId = parentById.get(id);
			while (parentId) {
				if (selected.has(parentId)) return true;
				parentId = parentById.get(parentId);
			}
			return false;
		};

		// Nested selections are represented by their topmost selected ancestor.
		const roots = layers.filter(
			(layer) => selected.has(layer.id) && !hasSelectedAncestor(layer.id),
		);
		if (roots.length === 0) return;

		this.pushHistory("Group layers");
		const topmost = roots[roots.length - 1]!;
		const parentId = topmost.parentId;
		const removedIds = new Set<string>();
		const blocks: Layer[][] = [];
		for (const root of roots) {
			const index = layers.findIndex((layer) => layer.id === root.id);
			if (index < 0) continue;
			const { end } = subtreeRange(layers, index);
			const block = layers.slice(index, end);
			blocks.push(block);
			for (const item of block) removedIds.add(item.id);
		}

		const remaining = layers.filter((layer) => !removedIds.has(layer.id));
		const group = createGroup(this.#nextGroupName(), parentId);
		for (const block of blocks) block[0]!.parentId = group.id;

		let insertAt = remaining.length;
		if (parentId) {
			const parentIndex = remaining.findIndex(
				(layer) => layer.id === parentId,
			);
			if (parentIndex >= 0) {
				insertAt = subtreeRange(remaining, parentIndex).end;
			}
		} else {
			// Keep the group where the topmost selected block was.
			const topmostIndex = layers.findIndex(
				(layer) => layer.id === topmost.id,
			);
			let anchorId: string | undefined;
			for (let index = topmostIndex - 1; index >= 0; index--) {
				const candidate = layers[index]!;
				if (!removedIds.has(candidate.id)) {
					anchorId = candidate.id;
					break;
				}
			}
			if (anchorId) {
				const anchorIndex = remaining.findIndex(
					(layer) => layer.id === anchorId,
				);
				if (anchorIndex >= 0) {
					insertAt = subtreeRange(remaining, anchorIndex).end;
				}
			} else {
				insertAt = 0;
			}
		}

		remaining.splice(insertAt, 0, group, ...blocks.flat());
		layers.splice(0, layers.length, ...remaining);
		this.#setActiveLayer(group.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/** Moves the active layer into the group immediately above it, if any. */
	indentActiveLayer(): void {
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === this.activeLayerId);
		if (index < 0) return;
		const depths = layerDepths(layers);
		const depth = depths[index]!;
		let blockEnd = index + 1;
		while (blockEnd < layers.length && depths[blockEnd]! > depth) blockEnd++;

		// Only indent when the very next sibling above is a group.
		const target = layers[blockEnd];
		if (!target || depths[blockEnd]! !== depth || !isGroupLayer(target)) return;
		this.pushHistory("Indent layer");
		this.#reparentActiveBlock(target.id, target.id);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/** Moves the active layer out of its group, above that group. */
	outdentActiveLayer(): void {
		this.#outdentLayers([this.activeLayerId]);
	}

	/** Moves every selected layer one level out of its group. */
	outdentSelectedLayers(): void {
		this.#outdentLayers(this.layerSelection);
	}

	#outdentLayers(ids: readonly string[]): void {
		const layers = this.doc.layers;
		const moving = layers.filter(
			(layer) => ids.includes(layer.id) && layer.parentId !== undefined,
		);
		if (moving.length === 0) return;
		this.pushHistory("Outdent layers");
		// Move topmost layers first so sibling order survives the moves.
		for (const source of moving.reverse()) {
			const index = layers.findIndex((layer) => layer.id === source.id);
			if (index < 0) continue;
			const layer = layers[index]!;
			const parent = layers.find((item) => item.id === layer.parentId);
			if (!parent) continue;
			const { end } = subtreeRange(layers, index);
			const block = layers.splice(index, end - index);
			block[0]!.parentId = parent.parentId;
			const parentIndex = layers.findIndex((item) => item.id === parent.id);
			if (parentIndex < 0) {
				layers.push(...block);
				continue;
			}
			// Land above the whole group so the flat list stays contiguous.
			const insertAt = subtreeRange(layers, parentIndex).end;
			layers.splice(insertAt, 0, ...block);
		}
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/**
	 * Re-parents the active layer's subtree to `parentId`, placing it right
	 * after the node `placeAfterId` (or at the top when that is undefined).
	 */
	#reparentActiveBlock(
		parentId: string | undefined,
		placeAfterId?: string,
	): void {
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === this.activeLayerId);
		if (index < 0) return;
		const { end } = subtreeRange(layers, index);
		const block = layers.splice(index, end - index);
		block[0]!.parentId = parentId;
		const afterIndex =
			placeAfterId !== undefined
				? layers.findIndex((layer) => layer.id === placeAfterId)
				: -1;
		const insertAt = afterIndex >= 0 ? afterIndex + 1 : layers.length;
		layers.splice(insertAt, 0, ...block);
	}

	duplicateLayer(): void {
		if (this.doc.layers.length >= MAX_PROJECT_LAYERS) return;
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === this.activeLayerId);
		if (index < 0) return;
		const source = layers[index]!;
		const { end } = subtreeRange(layers, index);
		const block = layers.slice(index, end);
		if (layers.length + block.length > MAX_PROJECT_LAYERS) return;

		this.pushHistory("Duplicate layer");
		const idMap = new Map<string, string>();
		for (const item of block) {
			idMap.set(item.id, uid(isGroupLayer(item) ? "group" : "layer"));
		}
		const clones = block.map((item) => {
			const nextId = idMap.get(item.id)!;
			const nextParentId = item.parentId
				? (idMap.get(item.parentId) ?? item.parentId)
				: item.parentId;
			let cels: (Cel | null)[] = [];
			if (!isGroupLayer(item)) {
				const celClones = new Map<Cel, Cel>();
				const linkClones = new Map<string, string>();
				cels = item.cels.map((cel) => {
					if (!cel) return null;
					let clone = celClones.get(cel);
					if (!clone) {
						let nextLink: string | undefined;
						if (cel.linkSetId) {
							nextLink = linkClones.get(cel.linkSetId);
							if (!nextLink) {
								nextLink = uid("linkset");
								linkClones.set(cel.linkSetId, nextLink);
							}
						}
						clone = cloneCel(cel, nextLink ?? null);
						celClones.set(cel, clone);
					}
					return clone;
				});
			}
			const grids = new Map<TilemapCel, TilemapCel>();
			return {
				...item,
				id: nextId,
				name: item.id === source.id ? `${item.name} copy` : item.name,
				cels,
				...(item.scene3d
					? { scene3d: cloneScene3d(item.scene3d) }
					: {}),
				...(item.tilemaps
					? {
							tilemaps: item.tilemaps.map((grid) => {
								let clone = grids.get(grid);
								if (!clone) {
									clone = cloneTilemapCel(grid);
									grids.set(grid, clone);
								}
								return clone;
							}),
						}
					: {}),
				...(nextParentId ? { parentId: nextParentId } : {}),
			};
		});
		layers.splice(end, 0, ...clones);
		this.#setActiveLayer(idMap.get(source.id)!);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	/**
	 * Deletes every selected layer. A selected group is dissolved instead:
	 * its children are promoted one level and only the group node is removed.
	 */
	deleteSelectedLayers(): void {
		if (!this.canDeleteSelectedLayers) return;
		const layers = this.doc.layers;
		const selected = new Set(this.layerSelection);
		const anchorIndex = Math.max(
			0,
			layers.findIndex((layer) => selected.has(layer.id)),
		);
		this.pushHistory("Delete layers");

		const groupIds = layers
			.filter((layer) => selected.has(layer.id) && isGroupLayer(layer))
			.map((layer) => layer.id);
		const removedLayerIds = new Set<string>();
		for (const id of groupIds.reverse()) {
			const index = layers.findIndex((layer) => layer.id === id);
			if (index < 0) continue;
			const group = layers[index]!;
			for (const child of layers) {
				if (child.parentId === group.id) child.parentId = group.parentId;
			}
			removedLayerIds.add(group.id);
			layers.splice(index, 1);
		}

		const deleteIds = layers
			.filter((layer) => selected.has(layer.id) && !isGroupLayer(layer))
			.map((layer) => layer.id);
		for (const id of deleteIds.reverse()) {
			const index = layers.findIndex((layer) => layer.id === id);
			if (index < 0) continue;
			const { end } = subtreeRange(layers, index);
			for (let position = index; position < end; position++) {
				removedLayerIds.add(layers[position]!.id);
			}
			layers.splice(index, end - index);
		}
		this.#pruneCelMeta(removedLayerIds, undefined);
		if (removedLayerIds.size > 0) this.#stopAudioLayers(removedLayerIds);

		if (layers.length > 0) {
			this.#setActiveLayer(
				layers[Math.min(anchorIndex, layers.length - 1)]!.id,
			);
		}
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	#moveActiveBlock(direction: 1 | -1): void {
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === this.activeLayerId);
		if (index < 0) return;
		const depths = layerDepths(layers);
		const depth = depths[index]!;
		const blocks = siblingBlocks(layers, depth);
		const blockIndex = blocks.findIndex(
			(block) => block.start <= index && index < block.end,
		);
		if (blockIndex < 0) return;
		const target = blockIndex + direction;
		if (target < 0 || target >= blocks.length) return;

		this.pushHistory("Reorder layer");
		const a = blocks[blockIndex]!;
		const b = blocks[target]!;
		const aLayers = layers.slice(a.start, a.end);
		const bLayers = layers.slice(b.start, b.end);
		const minStart = Math.min(a.start, b.start);
		const maxEnd = Math.max(a.end, b.end);
		const replacement =
			a.start < b.start ? [...bLayers, ...aLayers] : [...aLayers, ...bLayers];
		layers.splice(minStart, maxEnd - minStart, ...replacement);
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
	}

	moveLayerUp(): void {
		this.#moveActiveBlock(1);
	}

	moveLayerDown(): void {
		this.#moveActiveBlock(-1);
	}

	/**
	 * Moves a layer (and its subtree) to a drop position produced by timeline
	 * drag-and-drop. `before`/`after` reorder the block as a sibling of the
	 * reference node; `into` nests it as the last child of a group.
	 */
	moveLayerTo(
		id: string,
		spec:
			| { kind: "before" | "after"; refId: string }
			| { kind: "into"; groupId: string },
	): boolean {
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === id);
		if (index < 0) return false;
		const { start, end } = subtreeRange(layers, index);
		const block = layers.slice(start, end);
		const root = block[0]!;

		let newParentId: string | undefined;
		let anchorId: string;
		let anchorBefore: boolean;

		if (spec.kind === "into") {
			const groupIndex = layers.findIndex(
				(layer) => layer.id === spec.groupId,
			);
			if (groupIndex < 0 || !isGroupLayer(layers[groupIndex]!)) return false;
			if (groupIndex >= start && groupIndex < end) return false;
			newParentId = spec.groupId;
			anchorId = layers[subtreeRange(layers, groupIndex).end - 1]!.id;
			anchorBefore = false;
		} else {
			const refIndex = layers.findIndex((layer) => layer.id === spec.refId);
			if (refIndex < 0) return false;
			if (refIndex >= start && refIndex < end) return false;
			newParentId = layers[refIndex]!.parentId;
			if (spec.kind === "before") {
				// Above the reference in display order = after its subtree in the
				// bottom-to-top flat array.
				anchorId = layers[subtreeRange(layers, refIndex).end - 1]!.id;
				anchorBefore = false;
			} else {
				// Below the reference in display order = before it in flat.
				anchorId = layers[refIndex]!.id;
				anchorBefore = true;
			}
		}

		// Build the desired final order and skip a no-op move.
		const rest = [...layers.slice(0, start), ...layers.slice(end)];
		const anchorIndex = rest.findIndex((layer) => layer.id === anchorId);
		const insertAt = anchorBefore ? anchorIndex : anchorIndex + 1;
		const desired = [
			...rest.slice(0, insertAt),
			...block,
			...rest.slice(insertAt),
		];
		if (
			root.parentId === newParentId &&
			desired.every((layer, layerIndex) => layer.id === layers[layerIndex]!.id)
		) {
			return false;
		}

		this.pushHistory("Move layer");
		layers.splice(0, layers.length, ...desired);
		if (newParentId) root.parentId = newParentId;
		else delete root.parentId;
		this.activeReferenceId = null;
		this.structureRevision++;
		this.revision++;
		return true;
	}

	/**
	 * Returns the ids of a layer's subtree (itself included), or null when the
	 * id is unknown. Used by timeline drag-and-drop to reject dropping a node
	 * onto itself or one of its own descendants.
	 */
	layerSubtreeIds(id: string): Set<string> | null {
		const layers = this.doc.layers;
		const index = layers.findIndex((layer) => layer.id === id);
		if (index < 0) return null;
		const { start, end } = subtreeRange(layers, index);
		const ids = new Set<string>();
		for (let position = start; position < end; position++) {
			ids.add(layers[position]!.id);
		}
		return ids;
	}

	setLayerBlendMode(id: string, mode: BlendMode): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		const next = normalizeBlendMode(mode);
		if ((layer.blendMode ?? "normal") === next) return;
		if (next === "normal") delete layer.blendMode;
		else layer.blendMode = next;
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	toggleLayerClipping(id: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer) return;
		const next = layer.clipping !== true;
		if (next) layer.clipping = true;
		else delete layer.clipping;
		this.dirty = true;
		this.modified = true;
		this.revision++;
		this.layerAppearanceRevision++;
	}

	toggleGroupCollapsed(id: string): void {
		const layer = this.doc.layers.find((item) => item.id === id);
		if (!layer || !isGroupLayer(layer)) return;
		const next = layer.collapsed !== true;
		if (next) layer.collapsed = true;
		else delete layer.collapsed;
		this.dirty = true;
		this.modified = true;
	}

	/** Marks a group effect stack change for the composite and thumbnails. */
	#afterGroupEffectChange(): void {
		this.structureRevision++;
		this.layerAppearanceRevision++;
		this.revision++;
		this.dirty = true;
		this.modified = true;
	}

	#groupEffectTarget(
		layerId: string,
		effectId: string,
	): { group: Layer; effect: GroupEffect; index: number } | null {
		const group = this.doc.layers.find((layer) => layer.id === layerId);
		if (!group || !isGroupLayer(group)) return null;
		const index = group.effects?.findIndex((effect) => effect.id === effectId) ?? -1;
		if (index < 0) return null;
		return { group, effect: group.effects![index]!, index };
	}

	/** Appends a new effect block to a group and returns its id. */
	addGroupEffect(layerId: string, kind: GroupEffectKind): string | null {
		const group = this.doc.layers.find((layer) => layer.id === layerId);
		if (!group || !isGroupLayer(group)) return null;
		if ((group.effects?.length ?? 0) >= MAX_GROUP_EFFECTS) return null;
		this.pushHistory("Add group effect");
		const effect = createGroupEffect(kind, this.activePalette.colors);
		group.effects = [...(group.effects ?? []), effect];
		this.#afterGroupEffectChange();
		return effect.id;
	}

	/** Replaces one effect's options. Returns false when nothing changed. */
	updateGroupEffect(
		layerId: string,
		effectId: string,
		options: GroupEffectOptions,
	): boolean {
		const target = this.#groupEffectTarget(layerId, effectId);
		if (!target) return false;
		const next: GroupEffectOptions = cloneGroupEffectOptions(options);
		if (JSON.stringify(target.effect.options) === JSON.stringify(next)) {
			return false;
		}
		this.pushHistory("Edit group effect");
		target.effect.options = next;
		this.#afterGroupEffectChange();
		return true;
	}

	toggleGroupEffect(layerId: string, effectId: string): void {
		const target = this.#groupEffectTarget(layerId, effectId);
		if (!target) return;
		this.pushHistory(
			target.effect.enabled ? "Disable group effect" : "Enable group effect",
		);
		target.effect.enabled = !target.effect.enabled;
		this.#afterGroupEffectChange();
	}

	removeGroupEffect(layerId: string, effectId: string): void {
		const target = this.#groupEffectTarget(layerId, effectId);
		if (!target) return;
		this.pushHistory("Remove group effect");
		const next = (target.group.effects ?? []).filter(
			(effect) => effect.id !== effectId,
		);
		if (next.length > 0) target.group.effects = next;
		else delete target.group.effects;
		this.#afterGroupEffectChange();
	}

	/** Moves an effect block before or after another block in the same group. */
	moveGroupEffect(
		layerId: string,
		effectId: string,
		targetId: string,
		side: "before" | "after",
	): void {
		const target = this.#groupEffectTarget(layerId, targetId);
		if (!target || effectId === targetId) return;
		const effects = target.group.effects;
		if (!effects) return;
		const from = effects.findIndex((effect) => effect.id === effectId);
		if (from < 0) return;
		const next = [...effects];
		const [moved] = next.splice(from, 1);
		if (!moved) return;
		let to = next.findIndex((effect) => effect.id === targetId);
		if (to < 0) return;
		if (side === "after") to++;
		this.pushHistory("Reorder group effects");
		next.splice(to, 0, moved);
		target.group.effects = next;
		this.#afterGroupEffectChange();
	}

	/** Composites the active frame with a staged effect on one group. */
	previewGroupEffect(
		layerId: string,
		effectId: string,
		draft: GroupEffect,
	): Uint32Array {
		const layers = this.doc.layers.map((layer) => {
			if (layer.id !== layerId) return layer;
			const effects = (layer.effects ?? []).map((effect) =>
				effect.id === effectId
					? {
							...draft,
							options: cloneGroupEffectOptions(draft.options),
						}
					: effect,
			);
			if (!effects.some((effect) => effect.id === effectId)) {
				effects.push(draft);
			}
			return { ...layer, effects };
		});
		return compositeFrame({ ...this.doc, layers }, this.activeFrame);
	}

	/**
	 * Writes one effect into every paint-layer cel inside the group (all frames)
	 * and removes the block. Linked cels stay linked because each distinct buffer
	 * is only transformed once. Returns the number of buffers that changed.
	 */
	bakeGroupEffect(
		layerId: string,
		effectId: string,
		options?: GroupEffectOptions,
	): number {
		const layers = this.doc.layers;
		const groupIndex = layers.findIndex((layer) => layer.id === layerId);
		if (groupIndex < 0) return 0;
		const group = layers[groupIndex]!;
		if (!isGroupLayer(group)) return 0;
		const effect = group.effects?.find((entry) => entry.id === effectId);
		if (!effect) return 0;

		const { start, end } = subtreeRange(layers, groupIndex);
		const targets = layers
			.slice(start + 1, end)
			.filter(
				(layer) =>
					!isGroupLayer(layer) &&
					!isTilemapLayer(layer) &&
					!is3dLayer(layer) &&
					layer.visible &&
					layer.opacity > 0,
			);
		if (targets.length === 0) return 0;

		const bakeEffect: GroupEffect = {
			...effect,
			enabled: true,
			options: cloneGroupEffectOptions({
				...effect.options,
				...options,
			}),
		};

		this.pushHistory("Bake group effect");
		let changed = 0;
		const width = this.doc.width;
		const height = this.doc.height;
		for (const layer of targets) {
			const seen = new Set<Cel>();
			layer.cels = layer.cels.map((cel) => {
				if (!cel) return null;
				if (seen.has(cel)) return cel;
				seen.add(cel);
				const outside = extractCelOutsideCanvas(cel, width, height);
				const full = celToCanvas(cel, width, height);
				const next = this.#indexedPixels(
					applyGroupEffect(full, width, height, bakeEffect),
				);
				if (this.#sameCelPixels(full, next)) return cel;
				writeCelFromCanvas(cel, next, width, height, {
					trim: true,
					keepEmpty: true,
				});
				if (outside) {
					mergeCelWithOutside(cel, outside, width, height);
				}
				changed++;
				return cel;
			});
		}

		const remaining = (group.effects ?? []).filter(
			(entry) => entry.id !== effectId,
		);
		if (remaining.length > 0) group.effects = remaining;
		else delete group.effects;
		this.#afterGroupEffectChange();
		return changed;
	}

	deleteSelection(): void {
		if (this.activeTilemapLayer || this.active3dLayer) return;
		if (this.floating) {
			// Deleting a floating selection discards its unapplied content.
			this.floating = null;
			this.selection = null;
			this.selectionRevision++;
			this.revision++;
			return;
		}

		const mask = this.selection;
		if (!mask) return;

		const layer = this.activeLayer;
		if (!layer || layer.locked || !layer.visible) return;
		const cel = layer.cels[this.activeFrame] ?? null;
		if (!cel) return;
		const width = this.doc.width;
		const height = this.doc.height;
		const x0 = Math.max(0, cel.x);
		const y0 = Math.max(0, cel.y);
		const x1 = Math.min(width, cel.x + cel.width);
		const y1 = Math.min(height, cel.y + cel.height);
		let changed = false;
		for (let y = y0; y < y1 && !changed; y++) {
			const docRow = y * width;
			const celRow = (y - cel.y) * cel.width;
			for (let x = x0; x < x1; x++) {
				if (mask[docRow + x] && cel.pixels[celRow + (x - cel.x)] !== 0) {
					changed = true;
					break;
				}
			}
		}
		if (!changed) return;

		this.pushHistoryCel(layer.id, this.activeFrame, "Delete selection");
		for (let y = y0; y < y1; y++) {
			const docRow = y * width;
			const celRow = (y - cel.y) * cel.width;
			for (let x = x0; x < x1; x++) {
				if (mask[docRow + x]) cel.pixels[celRow + (x - cel.x)] = 0;
			}
		}
		tightenCelInPlace(cel);
		this.touch();
	}

	clearLayer(): void {
		const layer = this.activeLayer;
		if (!layer || isGroupLayer(layer) || isAudioLayer(layer)) return;
		if (is3dLayer(layer)) {
			if (!layer.scene3d || layer.scene3d.objects.length === 0) return;
			this.pushHistory("Clear layer");
			layer.scene3d.objects = [];
			delete layer.scene3d.tracks;
			this.active3dObjectId = null;
			this.hovered3dObjectId = null;
			this.#refresh3dLayerFrames(layer, this.doc.frames.map((_, index) => index));
			this.touch();
			return;
		}
		if (isTilemapLayer(layer)) {
			this.pushHistory("Clear layer");
			const grid = layer.tilemaps?.[this.activeFrame];
			if (grid) {
				grid.cells.fill(-1);
				grid.transforms?.fill(0);
			}
			this.refreshTilemapLayer(layer.id, this.activeFrame);
			this.touch();
			return;
		}
		const cel = layer.cels[this.activeFrame] ?? null;
		if (!cel) return;
		this.pushHistoryCel(layer.id, this.activeFrame, "Clear layer");
		this.#clearCel(cel);
		tightenCelInPlace(cel);
		this.revision++;
	}

	clearFrame(): void {
		const frame = this.activeFrame;
		const editableLayers = this.doc.layers.filter(
			(layer) =>
				!isGroupLayer(layer) && !is3dLayer(layer) && !isAudioLayer(layer),
		);
		const hasTilemap = editableLayers.some((layer) => isTilemapLayer(layer));
		if (hasTilemap) {
			this.pushHistory("Clear frame");
			for (const layer of editableLayers) {
				const cel = layer.cels[frame];
				if (cel) {
					this.#clearCel(cel);
					tightenCelInPlace(cel);
				}
				if (isTilemapLayer(layer)) {
					const grid = layer.tilemaps?.[frame];
					if (grid) {
						grid.cells.fill(-1);
						grid.transforms?.fill(0);
					}
				}
			}
		} else {
			this.pushHistoryCels(
				editableLayers.map((layer) => ({ layerId: layer.id, frame })),
				"Clear frame",
			);
			for (const layer of editableLayers) {
				const cel = layer.cels[frame];
				if (cel) {
					this.#clearCel(cel);
					tightenCelInPlace(cel);
				}
			}
		}
		this.structureRevision++;
		this.revision++;
	}

	#clearCel(cel: Cel): void {
		const mask = this.selection;
		if (!mask) {
			cel.pixels.fill(0);
			return;
		}
		const width = this.doc.width;
		const height = this.doc.height;
		const x0 = Math.max(0, cel.x);
		const y0 = Math.max(0, cel.y);
		const x1 = Math.min(width, cel.x + cel.width);
		const y1 = Math.min(height, cel.y + cel.height);
		for (let y = y0; y < y1; y++) {
			const docRow = y * width;
			const celRow = (y - cel.y) * cel.width;
			for (let x = x0; x < x1; x++) {
				if (mask[docRow + x]) cel.pixels[celRow + (x - cel.x)] = 0;
			}
		}
	}

	/** Opens the shared destructive dialog for one effect kind. */
	openEffectFx(kind: GroupEffectKind): void {
		this.effectFxKind = kind;
		this.effectFxOpen = true;
	}

	/**
	 * Cels an effect may rewrite in the active frame. The active-cel scope
	 * requires a visible, unlocked paint layer; the visible-layers scope skips
	 * groups, hidden layers, and locked layers.
	 */
	effectTargetLayers(scope: EffectScope): Layer[] {
		if (scope === "active-cel") {
			const layer = this.activeLayer;
			if (
				!layer ||
				isGroupLayer(layer) ||
				isTilemapLayer(layer) ||
				is3dLayer(layer) ||
				isAudioLayer(layer) ||
				layer.locked ||
				!layer.visible
			) {
				return [];
			}
			return [layer];
		}

		return this.doc.layers.filter(
			(layer) =>
				!isGroupLayer(layer) &&
				!isTilemapLayer(layer) &&
				!is3dLayer(layer) &&
				!isAudioLayer(layer) &&
				layer.visible &&
				!layer.locked,
		);
	}

	#sameCelPixels(a: Uint32Array, b: Uint32Array): boolean {
		if (a.length !== b.length) return false;
		for (let index = 0; index < a.length; index++) {
			if (a[index] !== b[index]) return false;
		}
		return true;
	}

	/**
	 * Runs a pure pixel filter over the scope's cels and records one undoable
	 * history entry. The filter result is written into the existing buffers so
	 * linked cels stay linked (and undo restores every linked frame at once).
	 * Returns the number of cels that actually changed.
	 */
	applyEffect(
		scope: EffectScope,
		transform: (pixels: Uint32Array) => Uint32Array,
		label = "Apply effect",
	): number {
		if (this.floating) this.commitFloatingSelection();

		const frame = this.activeFrame;
		const width = this.doc.width;
		const height = this.doc.height;
		const pending: {
			layer: Layer;
			cel: Cel;
			next: Uint32Array;
			outside: Cel | null;
		}[] = [];
		const seen = new Set<Cel>();
		for (const layer of this.effectTargetLayers(scope)) {
			const cel = layer.cels[frame] ?? null;
			if (!cel || seen.has(cel)) continue;
			seen.add(cel);
			const outside = extractCelOutsideCanvas(cel, width, height);
			const full = celToCanvas(cel, width, height);
			const next = this.#indexedPixels(transform(full));
			if (next === full || this.#sameCelPixels(full, next)) continue;
			pending.push({ layer, cel, next, outside });
		}
		if (pending.length === 0) return 0;

		this.pushHistoryCels(
			pending.map((entry) => ({ layerId: entry.layer.id, frame })),
			label,
		);
		for (const entry of pending) {
			writeCelFromCanvas(entry.cel, entry.next, width, height, {
				trim: true,
				keepEmpty: true,
			});
			if (entry.outside) {
				mergeCelWithOutside(entry.cel, entry.outside, width, height);
			}
		}
		// An effect can rewrite every visible layer at once, so every cel
		// thumbnail needs a refresh, not just the active one.
		this.structureRevision++;
		this.touch();
		return pending.length;
	}

	/**
	 * Composites the active frame with an effect applied in memory. Only the
	 * active frame's target cels are transformed, so the preview stays cheap.
	 */
	previewEffect(
		scope: EffectScope,
		transform: (pixels: Uint32Array) => Uint32Array,
	): Uint32Array {
		const frame = this.activeFrame;
		const width = this.doc.width;
		const height = this.doc.height;
		const targetIds = new Set(
			this.effectTargetLayers(scope).map((layer) => layer.id),
		);
		const layers = this.doc.layers.map((layer) => {
			if (!targetIds.has(layer.id)) return layer;
			const cel = layer.cels[frame] ?? null;
			if (!cel) return layer;
			const full = celToCanvas(cel, width, height);
			const next = this.#indexedPixels(transform(full));
			const previewCel =
				next === full
					? cloneCel(cel)
					: celFromCanvas(next, width, height, {
							trim: true,
							keepEmpty: true,
							linkSetId: cel.linkSetId,
						}) ?? createCanvasCel(width, height);
			return {
				...layer,
				cels: layer.cels.map((item, index) =>
					index === frame ? previewCel : item,
				),
			};
		});
		const previewDoc: PixelDoc = { ...this.doc, layers };
		return compositeFrame(previewDoc, frame);
	}

	/**
	 * Layers tweening may modify: selected paint layers that are visible and
	 * unlocked. Groups, tilemaps, hidden layers, and locked layers are skipped.
	 */
	tweenTargetLayers(): Layer[] {
		const selected = new Set(this.layerSelection);
		return this.doc.layers.filter(
			(layer) =>
				selected.has(layer.id) &&
				!isGroupLayer(layer) &&
				!isTilemapLayer(layer) &&
				!is3dLayer(layer) &&
				!isAudioLayer(layer) &&
				layer.visible &&
				!layer.locked,
		);
	}

	/**
	 * Composites the tween animation preview without touching the document.
	 * Returns one frame buffer per animation frame in timeline order.
	 */
	previewTween(rawOptions: TweenOptions): Uint32Array[] {
		const selected = this.selectedFrameIndices;
		if (selected.length !== 1) return [];
		const frameIndex = selected[0]!;
		const options = normalizeTweenOptions(rawOptions);
		const layers = this.tweenTargetLayers();
		if (layers.length === 0) return [];

		const doc = this.doc;
		const targetIds = new Set(layers.map((layer) => layer.id));
		const sourceCels = new Map<string, Cel | null>();
		for (const layer of layers) {
			sourceCels.set(layer.id, layer.cels[frameIndex] ?? null);
		}
		const rect = computeTweenSourceRect([...sourceCels.values()]);
		const poses = tweenPoses(options);

		const compositeVirtual = (
			frame: Frame,
			celForLayer: (layer: Layer) => Cel | null,
		): Uint32Array => {
			const previewLayers = doc.layers.map((layer) =>
				isGroupLayer(layer)
					? layer
					: { ...layer, cels: [celForLayer(layer)] },
			);
			const previewDoc: PixelDoc = {
				...doc,
				frames: [frame],
				layers: previewLayers,
			};
			return compositeFrame(previewDoc, 0);
		};

		const output: Uint32Array[] = [];
		if (options.placement === "future") {
			output.push(compositeFrame(doc, frameIndex));
			for (const [step, pose] of poses.entries()) {
				const targetIndex = frameIndex + 1 + step;
				const exists = targetIndex < doc.frames.length;
				const frame: Frame = exists
					? doc.frames[targetIndex]!
					: { id: `tween-preview-frame-${step}` };
				const transformed = new Map<string, Cel>();
				for (const layer of layers) {
					const overlayCel = transformCelForTween(
						sourceCels.get(layer.id) ?? null,
						rect,
						pose,
					);
					if (exists) {
						const base = layer.cels[targetIndex] ?? null;
						const merged = overlayTweenCel(base, overlayCel);
						if (merged.cel) transformed.set(layer.id, merged.cel);
					} else {
						transformed.set(layer.id, overlayCel);
					}
				}
				output.push(
					compositeVirtual(frame, (layer) => {
						if (isGroupLayer(layer)) return null;
						const next = transformed.get(layer.id);
						if (next) return next;
						if (exists) return layer.cels[targetIndex] ?? null;
						return layer.cels[frameIndex] ?? null;
					}),
				);
			}
			return output;
		}

		for (const [step, pose] of poses.entries()) {
			const transformed = new Map<string, Cel>();
			for (const layer of layers) {
				transformed.set(
					layer.id,
					transformCelForTween(
						sourceCels.get(layer.id) ?? null,
						rect,
						pose,
					),
				);
			}
			output.push(
				compositeVirtual(
					{ id: `tween-preview-frame-${step}` },
					(layer) => {
						if (isGroupLayer(layer)) return null;
						const next = transformed.get(layer.id);
						if (next) return next;
						return layer.cels[frameIndex] ?? null;
					},
				),
			);
		}
		output.push(compositeFrame(doc, frameIndex));
		return output;
	}

	/**
	 * Applies a tween to the selected layers of the single selected frame.
	 *
	 * `future` placement overwrites the non-transparent transformed pixels onto
	 * future frames (creating frames at the end when needed). `before` placement
	 * inserts new frames before the selected frame so the current frame remains
	 * the final pose. Returns the number of generated frames, or 0 if nothing
	 * could be applied.
	 */
	applyTween(rawOptions: TweenOptions): number {
		if (this.floating) this.commitFloatingSelection();
		const selected = this.selectedFrameIndices;
		if (selected.length !== 1) return 0;
		const frameIndex = selected[0]!;
		const options = normalizeTweenOptions(rawOptions);
		const generatedCount = options.frames - 1;
		const layers = this.tweenTargetLayers();
		if (generatedCount < 1 || layers.length === 0) return 0;

		const doc = this.doc;
		const before = options.placement === "before";
		if (before) {
			if (doc.frames.length + generatedCount > MAX_PROJECT_FRAMES) return 0;
		} else {
			const requiredFrames = Math.max(
				doc.frames.length,
				frameIndex + 1 + generatedCount,
			);
			if (requiredFrames > MAX_PROJECT_FRAMES) return 0;
		}

		const targetIds = new Set(layers.map((layer) => layer.id));
		const sourceCels = new Map<string, Cel | null>();
		for (const layer of layers) {
			sourceCels.set(layer.id, layer.cels[frameIndex] ?? null);
		}
		const rect = computeTweenSourceRect([...sourceCels.values()]);
		const poses = tweenPoses(options);
		const sourceFrame = doc.frames[frameIndex]!;
		const sourceDuration = sourceFrame.duration;

		this.pushHistory("Tweening");

		if (before) {
			for (const layer of doc.layers) {
				if (is3dLayer(layer) && layer.scene3d) {
					shiftScene3dTracksForInsert(
						layer.scene3d,
						frameIndex,
						generatedCount,
						new Array<number | null>(generatedCount).fill(null),
					);
				}
			}
			const oldFrameCount = doc.frames.length;
			const mapping: number[] = [];
			for (let index = 0; index < oldFrameCount + generatedCount; index++) {
				if (index < frameIndex) mapping.push(index);
				else if (index < frameIndex + generatedCount) mapping.push(frameIndex);
				else mapping.push(index - generatedCount);
			}
			const nextSlices = remapSlicesForFrameMapping(doc.slices, mapping);
			if (doc.slices?.length) doc.slices = nextSlices;
			doc.tags = shiftTagsForInsert(this.tags, frameIndex, generatedCount);

			const allSourceCels = new Map<string, Cel | null>();
			const allSourceGrids = new Map<string, TilemapCel | null>();
			for (const layer of doc.layers) {
				if (isGroupLayer(layer) || isAudioLayer(layer)) continue;
				allSourceCels.set(layer.id, layer.cels[frameIndex] ?? null);
				if (isTilemapLayer(layer)) {
					allSourceGrids.set(
						layer.id,
						layer.tilemaps?.[frameIndex] ?? null,
					);
				}
			}

			for (let step = 0; step < generatedCount; step++) {
				const frame: Frame = {
					id: uid("frame"),
					...(sourceDuration !== undefined
						? { duration: sourceDuration }
						: {}),
				};
				doc.frames.splice(frameIndex + step, 0, frame);
			}

			for (const layer of doc.layers) {
				if (isGroupLayer(layer)) continue;
				if (isAudioLayer(layer)) {
					layer.cels.splice(
						frameIndex,
						0,
						...Array.from({ length: generatedCount }, () => null),
					);
					continue;
				}
				const sourceCel = allSourceCels.get(layer.id) ?? null;
				const insertedCels: Cel[] = [];
				if (targetIds.has(layer.id)) {
					for (const pose of poses) {
						insertedCels.push(transformCelForTween(sourceCel, rect, pose));
					}
				} else {
					for (let step = 0; step < generatedCount; step++) {
						insertedCels.push(
							sourceCel
								? cloneCel(sourceCel, null)
								: createEmptyCel(),
						);
					}
				}
				layer.cels.splice(frameIndex, 0, ...insertedCels);
				if (isTilemapLayer(layer)) {
					const sourceGrid = allSourceGrids.get(layer.id) ?? null;
					const insertedGrids: TilemapCel[] = [];
					for (let step = 0; step < generatedCount; step++) {
						insertedGrids.push(
							sourceGrid
								? cloneTilemapCel(sourceGrid)
								: createTilemapCel(
										layer.tilemaps?.[0]?.cols ?? 1,
										layer.tilemaps?.[0]?.rows ?? 1,
									),
						);
					}
					if (!layer.tilemaps) layer.tilemaps = [];
					layer.tilemaps.splice(frameIndex, 0, ...insertedGrids);
				}
				if (is3dLayer(layer)) {
					this.#refresh3dLayerFrames(
						layer,
						Array.from(
							{ length: generatedCount },
							(_, step) => frameIndex + step,
						),
					);
				}
			}
		} else {
			const oldFrameCount = doc.frames.length;
			const requiredTotal = Math.max(
				oldFrameCount,
				frameIndex + 1 + generatedCount,
			);
			const appendCount = requiredTotal - oldFrameCount;
			if (appendCount > 0) {
				const mapping = [
					...Array.from({ length: oldFrameCount }, (_, index) => index),
					...Array.from(
						{ length: appendCount },
						() => Math.max(0, oldFrameCount - 1),
					),
				];
				const nextSlices = remapSlicesForFrameMapping(doc.slices, mapping);
				if (doc.slices?.length) doc.slices = nextSlices;
				for (let extra = 0; extra < appendCount; extra++) {
					const frame: Frame = {
						id: uid("frame"),
						...(sourceDuration !== undefined
							? { duration: sourceDuration }
							: {}),
					};
					doc.frames.push(frame);
				}
				for (const layer of doc.layers) {
					if (isGroupLayer(layer)) continue;
					if (isAudioLayer(layer)) {
						for (let extra = 0; extra < appendCount; extra++) layer.cels.push(null);
						continue;
					}
					const currentCel = layer.cels[frameIndex] ?? null;
					const isTarget = targetIds.has(layer.id);
					for (let extra = 0; extra < appendCount; extra++) {
						layer.cels.push(
							isTarget
								? createEmptyCel()
								: currentCel
									? cloneCel(currentCel, null)
									: createEmptyCel(),
						);
					}
					if (isTilemapLayer(layer)) {
						const currentGrid = layer.tilemaps?.[frameIndex] ?? null;
						if (!layer.tilemaps) layer.tilemaps = [];
						for (let extra = 0; extra < appendCount; extra++) {
							layer.tilemaps.push(
								currentGrid
									? cloneTilemapCel(currentGrid)
									: createTilemapCel(1, 1),
							);
						}
					}
				}
				for (const layer of doc.layers) {
					if (is3dLayer(layer)) {
						this.#refresh3dLayerFrames(
							layer,
							Array.from(
								{ length: appendCount },
								(_, extra) => oldFrameCount + extra,
							),
						);
					}
				}
			}

			for (const [step, pose] of poses.entries()) {
				const targetIndex = frameIndex + 1 + step;
				for (const layer of layers) {
					const overlayCel = transformCelForTween(
						sourceCels.get(layer.id) ?? null,
						rect,
						pose,
					);
					const existing = layer.cels[targetIndex] ?? null;
					const merged = overlayTweenCel(existing, overlayCel);
					if (merged.changed) {
						layer.cels[targetIndex] = merged.cel ?? createEmptyCel();
					}
				}
			}
		}

		const rangeIds = doc.frames
			.slice(frameIndex, frameIndex + generatedCount + 1)
			.map((frame) => frame.id);
		this.activeTagId = null;
		this.activeFrame = frameIndex;
		this.frameSelection = rangeIds;
		this.#frameAnchorId = rangeIds[0] ?? null;
		this.structureRevision++;
		this.revision++;
		return generatedCount;
	}

	/** Tight bounds of painted pixels across all frames and layers. */
	findContentBounds(): PixelBounds | null {
		return contentBoundsOf(this.doc);
	}

	/** Bounds of the current pixel selection, or null when nothing is selected. */
	selectionCropBounds(): PixelBounds | null {
		return selectionBounds(this.selection, this.doc.width, this.doc.height);
	}

	#applyCanvasTransform(
		width: number,
		height: number,
		transform: (cel: Cel) => Cel | null,
		label: string,
		tilemapTransform?: (grid: TilemapCel, layer: Layer) => TilemapCel,
		sliceTransform?: (
			slices: readonly Slice[],
			oldWidth: number,
			oldHeight: number,
			newWidth: number,
			newHeight: number,
		) => Slice[],
	): void {
		const oldWidth = this.doc.width;
		const oldHeight = this.doc.height;
		this.pushHistory(label);
		for (const layer of this.doc.layers) {
			if (isAudioLayer(layer)) continue;
			if (is3dLayer(layer)) {
				// 3D layers re-render from their scene after the canvas changes;
				// resampling their cached raster would double-resample them.
				continue;
			}
			// Transform each distinct cel once so linked cels stay linked.
			const transformed = new Map<Cel, Cel | null>();
			layer.cels = layer.cels.map((cel) => {
				if (!cel) return null;
				if (transformed.has(cel)) return transformed.get(cel) ?? null;
				const result = transform(cel);
				transformed.set(cel, result);
				return result;
			});
			if (tilemapTransform && isTilemapLayer(layer)) {
				const grids = new Map<TilemapCel, TilemapCel>();
				layer.tilemaps = (layer.tilemaps ?? []).map((grid) => {
					let result = grids.get(grid);
					if (!result) {
						result = tilemapTransform(grid, layer);
						grids.set(grid, result);
					}
					return result;
				});
			}
		}
		this.doc.width = width;
		this.doc.height = height;
		if (sliceTransform && this.doc.slices?.length) {
			const nextSlices = sliceTransform(
				this.doc.slices,
				oldWidth,
				oldHeight,
				width,
				height,
			);
			if (nextSlices.length > 0) this.doc.slices = nextSlices;
			else delete this.doc.slices;
			if (
				this.activeSliceId &&
				!nextSlices.some((slice) => slice.id === this.activeSliceId)
			) {
				this.activeSliceId = null;
			}
		}
		// Tilemap layers are rebuilt from their grids so the raster and indices
		// stay consistent after the canvas size changes.
		for (const layer of this.doc.layers) {
			if (isTilemapLayer(layer)) this.refreshTilemapLayer(layer.id);
			if (is3dLayer(layer) && layer.scene3d) {
				this.#refresh3dLayerFrames(
					layer,
					this.doc.frames.map((_, index) => index),
				);
			}
		}
		// The old mask and floating content no longer match the document size.
		this.cropRect = null;
		this.selection = null;
		this.selectionRevision++;
		this.structureRevision++;
		this.revision++;
	}

	/** Resamples every cel to the new dimensions with nearest-neighbor scaling. */
	scaleCanvas(width: number, height: number): boolean {
		const nextWidth = clamp(
			Number.isFinite(width) ? Math.round(width) : MIN_CANVAS_SIZE,
			MIN_CANVAS_SIZE,
			MAX_CANVAS_SIZE,
		);
		const nextHeight = clamp(
			Number.isFinite(height) ? Math.round(height) : MIN_CANVAS_SIZE,
			MIN_CANVAS_SIZE,
			MAX_CANVAS_SIZE,
		);
		if (nextWidth === this.doc.width && nextHeight === this.doc.height) {
			return false;
		}

		const oldWidth = this.doc.width;
		const oldHeight = this.doc.height;
		this.#applyCanvasTransform(
			nextWidth,
			nextHeight,
			(cel) =>
				scaleCelToCanvas(
					cel,
					oldWidth,
					oldHeight,
					nextWidth,
					nextHeight,
				),
			"Scale canvas",
			(grid, layer) => {
				const geometry = this.tileGeometryFor(layer);
				if (!geometry) return cloneTilemapCel(grid);
				return resampleTilemap(grid, geometry, {
					oldWidth,
					oldHeight,
					newWidth: nextWidth,
					newHeight: nextHeight,
					scaleX: nextWidth / oldWidth,
					scaleY: nextHeight / oldHeight,
				});
			},
			(slices, oldW, oldH, newW, newH) =>
				scaleSlicesForCanvas(slices, oldW, oldH, newW, newH),
		);
		return true;
	}

	/**
	 * Grows or crops every cel around an anchor. Anchor values are 0, 0.5, or 1
	 * on each axis. New pixels are transparent.
	 */
	resizeCanvas(
		width: number,
		height: number,
		anchorX = 0.5,
		anchorY = 0.5,
	): boolean {
		const nextWidth = clamp(
			Number.isFinite(width) ? Math.round(width) : MIN_CANVAS_SIZE,
			MIN_CANVAS_SIZE,
			MAX_CANVAS_SIZE,
		);
		const nextHeight = clamp(
			Number.isFinite(height) ? Math.round(height) : MIN_CANVAS_SIZE,
			MIN_CANVAS_SIZE,
			MAX_CANVAS_SIZE,
		);
		if (nextWidth === this.doc.width && nextHeight === this.doc.height) {
			return false;
		}

		const oldWidth = this.doc.width;
		const oldHeight = this.doc.height;
		const offsetX = Math.round(
			(nextWidth - oldWidth) * clamp(anchorX, 0, 1),
		);
		const offsetY = Math.round(
			(nextHeight - oldHeight) * clamp(anchorY, 0, 1),
		);
		this.#applyCanvasTransform(
			nextWidth,
			nextHeight,
			(cel) =>
				resizeCelToCanvas(
					cel,
					oldWidth,
					oldHeight,
					nextWidth,
					nextHeight,
					offsetX,
					offsetY,
				),
			"Resize canvas",
			(grid, layer) => {
				const geometry = this.tileGeometryFor(layer);
				if (!geometry) return cloneTilemapCel(grid);
				return resampleTilemap(grid, geometry, {
					oldWidth,
					oldHeight,
					newWidth: nextWidth,
					newHeight: nextHeight,
					offsetX,
					offsetY,
				});
			},
			(slices, _oldW, _oldH, newW, newH) =>
				offsetSlicesForCanvas(slices, offsetX, offsetY, newW, newH),
		);
		return true;
	}

	/** Crops every cel to an explicit rectangle in the current canvas. */
	cropCanvasTo(
		x: number,
		y: number,
		width: number,
		height: number,
		label = "Crop canvas",
	): boolean {
		const oldWidth = this.doc.width;
		const oldHeight = this.doc.height;
		const cropX = clamp(
			Number.isFinite(x) ? Math.round(x) : 0,
			0,
			oldWidth - 1,
		);
		const cropY = clamp(
			Number.isFinite(y) ? Math.round(y) : 0,
			0,
			oldHeight - 1,
		);
		const cropWidth = clamp(
			Number.isFinite(width) ? Math.round(width) : 1,
			1,
			oldWidth - cropX,
		);
		const cropHeight = clamp(
			Number.isFinite(height) ? Math.round(height) : 1,
			1,
			oldHeight - cropY,
		);
		if (
			cropX === 0 &&
			cropY === 0 &&
			cropWidth === oldWidth &&
			cropHeight === oldHeight
		) {
			return false;
		}

		this.#applyCanvasTransform(
			cropWidth,
			cropHeight,
			(cel) =>
				resizeCelToCanvas(
					cel,
					oldWidth,
					oldHeight,
					cropWidth,
					cropHeight,
					-cropX,
					-cropY,
				),
			label,
			(grid, layer) => {
				const geometry = this.tileGeometryFor(layer);
				if (!geometry) return cloneTilemapCel(grid);
				return resampleTilemap(grid, geometry, {
					oldWidth,
					oldHeight,
					newWidth: cropWidth,
					newHeight: cropHeight,
					offsetX: -cropX,
					offsetY: -cropY,
				});
			},
			(slices, _oldW, _oldH, newW, newH) =>
				offsetSlicesForCanvas(slices, -cropX, -cropY, newW, newH),
		);
		return true;
	}

	/** Trims transparent borders around all painted content. */
	cropToContent(): boolean {
		const bounds = this.findContentBounds();
		if (!bounds) return false;
		return this.cropCanvasTo(
			bounds.x,
			bounds.y,
			bounds.width,
			bounds.height,
			"Crop to content",
		);
	}

	/** Crops to the smallest rectangle containing the selected pixels. */
	cropToSelection(): boolean {
		const bounds = this.selectionCropBounds();
		if (!bounds) return false;
		return this.cropCanvasTo(
			bounds.x,
			bounds.y,
			bounds.width,
			bounds.height,
			"Crop to selection",
		);
	}

	/** Stops any audio selection preview or animation audio playback. */
	stopPlaybackAudio(): void {
		this.#audioPreviewToken++;
		stopAudioPlayback();
		this.audioPlayheadTime = null;
		this.audioPlayheadBackward = false;
	}

	/** Animation playback direction, honoring an active tag's direction/repeat. */
	#audioPlaybackDirection(): AudioPlaybackDirection {
		const tag = this.activeTag;
		if (tag) {
			const direction =
				tag.direction ??
				(this.animationMode === "backward"
					? "reverse"
					: this.animationMode);
			switch (direction) {
				case "reverse":
					return "backward";
				case "ping-pong":
					return "ping-pong";
				case "ping-pong-reverse":
					return "ping-pong-reverse";
				default:
					return "forward";
			}
		}
		if (this.animationMode === "backward") return "backward";
		if (this.animationMode === "ping-pong") return "ping-pong";
		return "forward";
	}

	/** Stops preview voices for a set of layers (used when muting) without clearing time. */
	#stopAudioLayers(ids: Iterable<string>): void {
		stopAudioLayers(ids);
	}

	#clearAudioPreview(): void {
		this.stopPlaybackAudio();
	}

	/**
	 * Plays unmuted audio layers over the currently selected frame range. Called
	 * automatically whenever a new frame selection is made.
	 */
	playSelectionAudio(): boolean {
		if (this.playing) return false;
		this.#audioPreviewToken++;
		const range = audioSelectionTimeRange(
			this.doc,
			this.selectedFrameIndices,
		);
		if (!range) {
			stopAudioPlayback();
			this.audioPlayheadTime = null;
			return false;
		}
		const token = this.#audioPreviewToken;
		const started = playAudioRange(this.doc, range.start, range.end, {
			direction: this.#audioPlaybackDirection(),
			onTime: (time, direction) => {
				if (token !== this.#audioPreviewToken) return;
				this.audioPlayheadTime = time;
				if (time === null) this.audioPlayheadBackward = false;
				else if (direction) this.audioPlayheadBackward = direction === "backward";
			},
		});
		if (!started) {
			this.audioPlayheadTime = null;
			this.audioPlayheadBackward = false;
			return false;
		}
		return true;
	}

	#previewSelectedAudio(): void {
		if (this.playing) return;
		this.playSelectionAudio();
	}

	/** Starts audio playback in sync with the running animation sequence. */
	#startPlaybackAudio(): void {
		this.#audioPreviewToken++;
		const token = this.#audioPreviewToken;
		const frames = this.animationFrameIndices;
		if (frames.length === 0 || this.doc.frames.length === 0) {
			stopAudioPlayback();
			this.audioPlayheadTime = null;
			this.audioPlayheadBackward = false;
			return;
		}
		const sorted = [...frames].sort((a, b) => a - b);
		const direction = this.#audioPlaybackDirection();
		const activeClamped = Math.max(
			sorted[0]!,
			Math.min(sorted[sorted.length - 1]!, this.activeFrame),
		);
		const rangeStart = audioFrameTime(this.doc, sorted[0]!);
		const rangeEnd = audioFrameTime(
			this.doc,
			sorted[sorted.length - 1]! + 1,
		);
		const backwardStart =
			direction === "backward" || direction === "ping-pong-reverse";
		const startTime = backwardStart
			? Math.min(rangeEnd, audioFrameTime(this.doc, activeClamped + 1))
			: Math.min(rangeEnd, audioFrameTime(this.doc, activeClamped));
		const started = playAudioRange(this.doc, rangeStart, rangeEnd, {
			direction,
			loop: this.animationLoop || Boolean(this.activeTag?.repeat),
			loopStart: rangeStart,
			startTime,
			onTime: (time, phaseDirection) => {
				if (token !== this.#audioPreviewToken) return;
				this.audioPlayheadTime = time;
				if (time === null) this.audioPlayheadBackward = false;
				else if (phaseDirection) {
					this.audioPlayheadBackward = phaseDirection === "backward";
				}
			},
		});
		if (!started) {
			this.audioPlayheadTime = null;
			this.audioPlayheadBackward = false;
		}
	}

	selectFrame(
		index: number,
		options: { extend?: boolean; preserveSelection?: boolean } = {},
	): void {
		const next = clamp(Math.round(index), 0, this.doc.frames.length - 1);
		const nextId = this.doc.frames[next]!.id;
		if (this.floating) this.commitFloatingSelection();

		if (options.extend) {
			this.activeTagId = null;
			const anchorIndex = this.#frameAnchorId
				? this.doc.frames.findIndex(
						(frame) => frame.id === this.#frameAnchorId,
					)
				: this.activeFrame;
			const from = anchorIndex >= 0 ? anchorIndex : this.activeFrame;
			const start = Math.min(from, next);
			const end = Math.max(from, next);
			this.activeFrame = next;
			this.frameSelection = this.doc.frames
				.slice(start, end + 1)
				.map((frame) => frame.id);
			this.#previewSelectedAudio();
			return;
		}

		if (options.preserveSelection) {
			this.activeFrame = next;
			return;
		}

		if (
			next === this.activeFrame &&
			this.frameSelection.length === 1 &&
			this.frameSelection[0] === nextId &&
			!this.activeTagId
		) {
			return;
		}
		this.activeTagId = null;
		this.activeFrame = next;
		this.frameSelection = [nextId];
		this.#frameAnchorId = nextId;
		this.#previewSelectedAudio();
	}

	selectFrameRange(start: number, end: number): void {
		const last = this.doc.frames.length - 1;
		const a = clamp(Math.round(start), 0, last);
		const b = clamp(Math.round(end), 0, last);
		const from = Math.min(a, b);
		const to = Math.max(a, b);
		if (this.floating) this.commitFloatingSelection();
		this.activeTagId = null;
		this.activeFrame = b;
		this.frameSelection = this.doc.frames
			.slice(from, to + 1)
			.map((frame) => frame.id);
		this.#frameAnchorId = this.doc.frames[from]!.id;
		this.#previewSelectedAudio();
	}

	selectAllFrames(): void {
		this.activeTagId = null;
		this.frameSelection = this.doc.frames.map((frame) => frame.id);
		this.#frameAnchorId = this.doc.frames[0]?.id ?? null;
		this.#previewSelectedAudio();
	}

	isFrameSelected(index: number): boolean {
		const frame = this.doc.frames[index];
		return !!frame && this.frameSelection.includes(frame.id);
	}

	nextFrame(): void {
		this.selectFrame((this.activeFrame + 1) % this.doc.frames.length);
	}

	previousFrame(): void {
		this.selectFrame(
			(this.activeFrame - 1 + this.doc.frames.length) % this.doc.frames.length,
		);
	}

	frameDurationAt(index: number = this.activeFrame): number {
		return frameDurationMs(this.doc, index);
	}

	copyFrames(): boolean {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return false;
		const first = indices[0]!;
		const last = indices[indices.length - 1]!;
		const celClones = new Map<Cel, Cel>();
		const tilemapClones = new Map<TilemapCel, TilemapCel>();

		const sliceGeometries = indices.map((index) => {
			const snapshot: Record<string, SliceGeometry> = {};
			for (const slice of this.doc.slices ?? []) {
				snapshot[slice.id] = sliceGeometryAt(slice, index);
			}
			return snapshot;
		});
		this.#frameClipboard = {
			frames: indices.map((index) => {
				const frame = this.doc.frames[index]!;
				const cels = new Map<string, Cel | null>();
				const tilemaps = new Map<string, TilemapCel>();
				for (const layer of this.doc.layers) {
					const cel = layer.cels[index] ?? null;
					if (cel) {
						let clone = celClones.get(cel);
						if (!clone) {
							clone = cloneCel(cel);
							celClones.set(cel, clone);
						}
						cels.set(layer.id, clone);
					} else {
						cels.set(layer.id, null);
					}
					const grid = layer.tilemaps?.[index];
					if (grid) {
						let clone = tilemapClones.get(grid);
						if (!clone) {
							clone = cloneTilemapCel(grid);
							tilemapClones.set(grid, clone);
						}
						tilemaps.set(layer.id, clone);
					}
				}
				return {
					...(frame.duration !== undefined
						? { duration: frame.duration }
						: {}),
					...(frame.userData ? { userData: frame.userData } : {}),
					cels,
					tilemaps,
				};
			}),
			tags: cloneTagsForRange(this.tags, first, last, 0),
			sliceGeometries,
		};
		this.hasFrameClipboard = true;
		return true;
	}

	pasteFrames(): boolean {
		const clipboard = this.#frameClipboard;
		if (!clipboard || clipboard.frames.length === 0) return false;
		if (
			this.doc.frames.length + clipboard.frames.length >
			MAX_PROJECT_FRAMES
		) {
			return false;
		}

		const selected = this.selectedFrameIndices;
		const insertAt =
			(selected.length > 0
				? selected[selected.length - 1]!
				: this.activeFrame) + 1;
		const oldFrameCount = this.doc.frames.length;
		const insertedCount = clipboard.frames.length;
		const oldSlices = this.doc.slices ?? [];
		const nextSlices = oldSlices.map((slice) => {
			const geometries: SliceGeometry[] = [];
			let previous = sliceGeometryAt(slice, 0);
			for (let index = 0; index < oldFrameCount + insertedCount; index++) {
				let geometry: SliceGeometry;
				if (index >= insertAt && index < insertAt + insertedCount) {
					const copied = clipboard.sliceGeometries[index - insertAt]?.[slice.id];
					geometry = copied
						? cloneSliceGeometry(copied)
						: cloneSliceGeometry(previous);
				} else {
					const oldIndex = index < insertAt ? index : index - insertedCount;
					geometry = sliceGeometryAt(slice, oldIndex);
				}
				geometries.push(geometry);
				previous = geometry;
			}
			return sliceWithFrameGeometries(slice, geometries);
		});
		this.pushHistory("Paste frames");
		if (oldSlices.length > 0) this.doc.slices = nextSlices;
		for (const layer of this.doc.layers) {
			if (is3dLayer(layer) && layer.scene3d) {
				shiftScene3dTracksForInsert(
					layer.scene3d,
					insertAt,
					insertedCount,
					new Array<number | null>(insertedCount).fill(null),
				);
			}
		}
		this.doc.tags = shiftTagsForInsert(
			this.tags,
			insertAt,
			clipboard.frames.length,
		);
		const pastedTags = cloneTagsForRange(
			clipboard.tags,
			0,
			clipboard.frames.length - 1,
			insertAt,
		);
		if (pastedTags.length > 0) {
			this.doc.tags = [...this.tags, ...pastedTags].slice(0, MAX_TAGS);
		}
		const pasted: Frame[] = [];
		const pastedCelClones = new Map<Cel, Cel>();
		const linkIdMap = new Map<string, string>();
		for (const [offset, source] of clipboard.frames.entries()) {
			const target = insertAt + offset;
			const frame: Frame = {
				id: uid("frame"),
				...(source.duration !== undefined
					? { duration: source.duration }
					: {}),
				...(source.userData ? { userData: source.userData } : {}),
			};
			pasted.push(frame);
			this.doc.frames.splice(target, 0, frame);
			for (const layer of this.doc.layers) {
				if (isGroupLayer(layer)) continue;
				if (isAudioLayer(layer)) {
					layer.cels.splice(target, 0, null);
					continue;
				}
				const sourceCel = source.cels.get(layer.id) ?? null;
				let cel: Cel = createEmptyCel();
				if (sourceCel) {
					const cached = pastedCelClones.get(sourceCel);
					if (cached) {
						cel = cached;
					} else {
						let nextLinkId: string | undefined;
						if (sourceCel.linkSetId) {
							nextLinkId = linkIdMap.get(sourceCel.linkSetId);
							if (!nextLinkId) {
								nextLinkId = uid("linkset");
								linkIdMap.set(sourceCel.linkSetId, nextLinkId);
							}
						}
						cel = cloneCel(sourceCel, nextLinkId ?? null);
						cel.pixels = this.#indexedPixels(cel.pixels);
						pastedCelClones.set(sourceCel, cel);
					}
				}
				layer.cels.splice(target, 0, cel);
				if (isTilemapLayer(layer)) {
					const sourceGrid = source.tilemaps.get(layer.id);
					const grid = sourceGrid
						? cloneTilemapCel(sourceGrid)
						: createTilemapCel(
								layer.tilemaps?.[0]?.cols ?? 1,
								layer.tilemaps?.[0]?.rows ?? 1,
							);
					if (!layer.tilemaps) layer.tilemaps = [];
					layer.tilemaps.splice(target, 0, grid);
				}
			}
		}

		for (const layer of this.doc.layers) {
			if (is3dLayer(layer)) {
				this.#refresh3dLayerFrames(
					layer,
					clipboard.frames.map((_, offset) => insertAt + offset),
				);
			}
		}
		this.activeTagId = null;
		this.activeFrame = insertAt;
		this.frameSelection = pasted.map((frame) => frame.id);
		this.#frameAnchorId = pasted[0]!.id;
		this.structureRevision++;
		this.revision++;
		return true;
	}

	duplicateFrame(): void {
		this.duplicateFrames(0, 0);
	}

	duplicateFrames(
		offsetX = 0,
		offsetY = 0,
	): boolean {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return false;
		if (
			this.doc.frames.length + indices.length >
			MAX_PROJECT_FRAMES
		) {
			return false;
		}

		const insertAt = indices[indices.length - 1]! + 1;
		const dx = Number.isFinite(offsetX) ? Math.round(offsetX) : 0;
		const dy = Number.isFinite(offsetY) ? Math.round(offsetY) : 0;

		const oldFrameCount = this.doc.frames.length;
		const mapping: (number | null)[] = [];
		for (let index = 0; index < oldFrameCount + indices.length; index++) {
			if (index < insertAt) mapping.push(index);
			else if (index < insertAt + indices.length) {
				mapping.push(indices[index - insertAt]!);
			} else mapping.push(index - indices.length);
		}
		const nextSlices = remapSlicesForFrameMapping(this.doc.slices, mapping);
		this.pushHistory("Duplicate frames");
		if (this.doc.slices?.length) this.doc.slices = nextSlices;
		for (const layer of this.doc.layers) {
			if (is3dLayer(layer) && layer.scene3d) {
				shiftScene3dTracksForInsert(
					layer.scene3d,
					insertAt,
					indices.length,
					indices,
				);
			}
		}
		const duplicatedTags = cloneTagsForRange(
			this.tags,
			indices[0]!,
			indices[indices.length - 1]!,
			insertAt,
		);
		this.doc.tags = shiftTagsForInsert(
			this.tags,
			insertAt,
			indices.length,
		);
		if (duplicatedTags.length > 0) {
			this.doc.tags = [...this.tags, ...duplicatedTags].slice(0, MAX_TAGS);
		}
		const duplicated: Frame[] = [];
		for (const [offset, sourceIndex] of indices.entries()) {
			const source = this.doc.frames[sourceIndex]!;
			const target = insertAt + offset;
			const frame: Frame = {
				id: uid("frame"),
				...(source.duration !== undefined
					? { duration: source.duration }
					: {}),
				...(source.userData ? { userData: source.userData } : {}),
			};
			duplicated.push(frame);
			this.doc.frames.splice(target, 0, frame);
			for (const layer of this.doc.layers) {
				if (isGroupLayer(layer)) continue;
				if (isAudioLayer(layer)) {
					layer.cels.splice(target, 0, null);
					continue;
				}
				const sourceCel = layer.cels[sourceIndex] ?? null;
				layer.cels.splice(
					target,
					0,
					sourceCel
						? duplicateCelWithOffset(sourceCel, dx, dy)
						: createEmptyCel(),
				);

				if (isTilemapLayer(layer)) {
					const sourceGrid = layer.tilemaps?.[sourceIndex];
					const geometry = this.tileGeometryFor(layer);
					const fallbackGrid = layer.tilemaps?.[0];
					const grid = sourceGrid
						? geometry
							? resampleTilemap(sourceGrid, geometry, {
									oldWidth: this.doc.width,
									oldHeight: this.doc.height,
									newWidth: this.doc.width,
									newHeight: this.doc.height,
									offsetX: dx,
									offsetY: dy,
								})
							: cloneTilemapCel(sourceGrid)
						: createTilemapCel(
								fallbackGrid?.cols ?? 1,
								fallbackGrid?.rows ?? 1,
							);
					if (!layer.tilemaps) layer.tilemaps = [];
					layer.tilemaps.splice(target, 0, grid);
				}
			}
		}
		for (const layer of this.doc.layers) {
			if (is3dLayer(layer)) {
				this.#refresh3dLayerFrames(
					layer,
					indices.map((_, offset) => insertAt + offset),
				);
			}
		}

		this.activeTagId = null;
		this.activeFrame = insertAt;
		this.frameSelection = duplicated.map((frame) => frame.id);
		this.#frameAnchorId = duplicated[0]!.id;
		this.structureRevision++;
		this.revision++;
		return true;
	}

	deleteFrame(): void {
		this.deleteSelectedFrames();
	}

	deleteSelectedFrames(): void {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return;
		if (indices.length >= this.doc.frames.length) return;

		const activeId = this.doc.frames[this.activeFrame]?.id;
		const oldFrameCount = this.doc.frames.length;
		const removedIndices = new Set(indices);
		const frameMapping: (number | null)[] = [];
		for (let index = 0; index < oldFrameCount; index++) {
			if (!removedIndices.has(index)) frameMapping.push(index);
		}
		const nextSlices = remapSlicesForFrameMapping(this.doc.slices, frameMapping);
		this.pushHistory("Delete frames");
		if (this.doc.slices?.length) this.doc.slices = nextSlices;
		this.doc.tags = tagsAfterDelete(this.tags, indices, oldFrameCount);
		const sceneFrameMapping: (number | null)[] = [];
		let nextFrameIndex = 0;
		for (let index = 0; index < oldFrameCount; index++) {
			if (removedIndices.has(index)) sceneFrameMapping.push(null);
			else sceneFrameMapping.push(nextFrameIndex++);
		}
		const removedFrameIds = new Set<string>();
		for (let position = indices.length - 1; position >= 0; position--) {
			const index = indices[position]!;
			removedFrameIds.add(this.doc.frames[index]!.id);
			this.doc.frames.splice(index, 1);
			for (const layer of this.doc.layers) {
				if (isGroupLayer(layer)) continue;
				layer.cels.splice(index, 1);
				layer.tilemaps?.splice(index, 1);
			}
		}
		this.#pruneCelMeta(undefined, removedFrameIds);
		for (const layer of this.doc.layers) {
			if (!is3dLayer(layer) || !layer.scene3d) continue;
			remapScene3dFrames(layer.scene3d, sceneFrameMapping);
			this.#refresh3dLayerFrames(
				layer,
				this.doc.frames.map((_, index) => index),
			);
		}
		if (
			this.activeTagId &&
			!this.doc.tags?.some((tag) => tag.id === this.activeTagId)
		) {
			this.activeTagId = null;
		}

		const nextIndex = clamp(indices[0]!, 0, this.doc.frames.length - 1);
		this.activeFrame =
			activeId && !indices.includes(this.activeFrame)
				? clamp(
						this.doc.frames.findIndex((frame) => frame.id === activeId),
						0,
						this.doc.frames.length - 1,
					)
				: nextIndex;
		const frame = this.doc.frames[this.activeFrame]!;
		this.frameSelection = [frame.id];
		this.#frameAnchorId = frame.id;
		this.structureRevision++;
		this.revision++;
	}

	moveSelectedFrames(direction: -1 | 1): void {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return;
		if (direction < 0) {
			const first = indices[0]!;
			if (first <= 0) return;
			this.moveFramesTo(first - 1);
		} else {
			const last = indices[indices.length - 1]!;
			if (last >= this.doc.frames.length - 1) return;
			this.moveFramesTo(last + 2);
		}
	}

	/**
	 * Moves the selected frames so they are inserted before `targetIndex`.
	 * Frames and every layer's cels move together.
	 */
	moveFramesTo(targetIndex: number, frameIds: readonly string[] = this.frameSelection): void {
		const count = this.doc.frames.length;
		const selectedSet = new Set(frameIds);
		const selectedIndices: number[] = [];
		this.doc.frames.forEach((frame, index) => {
			if (selectedSet.has(frame.id)) selectedIndices.push(index);
		});
		if (selectedIndices.length === 0 || selectedIndices.length >= count) {
			return;
		}

		let insertion = clamp(Math.round(targetIndex), 0, count);
		for (const index of selectedIndices) {
			if (index < insertion) insertion--;
		}
		insertion = clamp(insertion, 0, count - selectedIndices.length);

		const order: number[] = [];
		for (let index = 0; index < count; index++) {
			if (!selectedIndices.includes(index)) order.push(index);
		}
		for (const [offset, index] of selectedIndices.entries()) {
			order.splice(insertion + offset, 0, index);
		}
		if (order.every((value, index) => value === index)) return;

		const activeId = this.doc.frames[this.activeFrame]!.id;
		this.pushHistory("Reorder frames");
		this.doc.tags = tagsAfterReorder(this.tags, order);
		if (this.doc.slices?.length) {
			this.doc.slices = remapSlicesForFrameMapping(this.doc.slices, order);
		}
		const inverseOrder: number[] = new Array(order.length).fill(0);
		order.forEach((oldIndex, newIndex) => {
			inverseOrder[oldIndex] = newIndex;
		});
		for (const layer of this.doc.layers) {
			if (is3dLayer(layer) && layer.scene3d) {
				remapScene3dFrames(layer.scene3d, inverseOrder);
			}
		}

		const frames = this.doc.frames.slice();
		this.doc.frames.splice(
			0,
			this.doc.frames.length,
			...order.map((index) => frames[index]!),
		);
		for (const layer of this.doc.layers) {
			if (isGroupLayer(layer)) continue;
			const cels = layer.cels.slice();
			layer.cels.splice(
				0,
				layer.cels.length,
				...order.map((index) => cels[index]!),
			);
			if (layer.tilemaps) {
				const grids = layer.tilemaps.slice();
				layer.tilemaps.splice(
					0,
					layer.tilemaps.length,
					...order.map((index) => grids[index]!),
				);
			}
		}

		this.activeFrame = clamp(
			this.doc.frames.findIndex((frame) => frame.id === activeId),
			0,
			this.doc.frames.length - 1,
		);
		if (
			this.activeTagId &&
			!this.doc.tags?.some((tag) => tag.id === this.activeTagId)
		) {
			this.activeTagId = null;
		}
		this.structureRevision++;
		this.revision++;
	}

	setFrameDuration(duration: number | null): void {
		const indices = this.selectedFrameIndices;
		if (indices.length === 0) return;
		const value =
			duration === null || !Number.isFinite(duration)
				? undefined
				: clamp(
						Math.round(duration),
						MIN_FRAME_DURATION,
						MAX_FRAME_DURATION,
					);
		if (indices.every((index) => this.doc.frames[index]!.duration === value)) {
			return;
		}
		this.pushHistory("Frame duration");
		for (const index of indices) {
			this.doc.frames[index]!.duration = value;
		}
	}

	/** Creates a tag over the selected frame range (or the active frame). */
	addTag(
		options: {
			name?: string;
			from?: number;
			to?: number;
			color?: string;
			direction?: TagDirection;
			repeat?: number;
			userData?: string;
		} = {},
	): AnimationTag | null {
		if (this.tags.length >= MAX_TAGS) return null;
		const last = this.doc.frames.length - 1;
		const selected = this.selectedFrameIndices;
		const defaultStart = selected.length > 0 ? selected[0]! : this.activeFrame;
		const defaultEnd =
			selected.length > 0 ? selected[selected.length - 1]! : this.activeFrame;
		const rawFrom = options.from ?? defaultStart;
		const rawTo = options.to ?? defaultEnd;
		const from = clamp(Math.min(rawFrom, rawTo), 0, last);
		const to = clamp(Math.max(rawFrom, rawTo), 0, last);
		const tag = createAnimationTag(
			{
				...options,
				name: options.name?.trim().slice(0, MAX_TAG_NAME),
				from,
				to,
				color: options.color ? (normalizeTagColor(options.color) ?? undefined) : undefined,
				direction: normalizeTagDirection(options.direction),
				repeat: normalizeTagRepeat(options.repeat),
				userData: options.userData,
			},
			this.tags.length,
		);
		this.pushHistory("Add tag");
		this.doc.tags = [...this.tags, tag];
		return tag;
	}

	updateTag(
		id: string,
		patch: {
			name?: string;
			from?: number;
			to?: number;
			color?: string | null;
			direction?: TagDirection | null;
			repeat?: number | null;
			userData?: string | null;
		},
	): boolean {
		const index = this.tags.findIndex((tag) => tag.id === id);
		const current = index >= 0 ? this.tags[index]! : null;
		if (!current) return false;
		const last = this.doc.frames.length - 1;
		const name =
			patch.name !== undefined
				? patch.name.trim().slice(0, MAX_TAG_NAME)
				: current.name;
		if (!name) return false;
		const rawFrom = patch.from !== undefined ? patch.from : current.from;
		const rawTo = patch.to !== undefined ? patch.to : current.to;
		if (!Number.isFinite(rawFrom) || !Number.isFinite(rawTo)) return false;
		const from = clamp(Math.min(rawFrom, rawTo), 0, last);
		const to = clamp(Math.max(rawFrom, rawTo), 0, last);
		const color =
			patch.color === undefined
				? current.color
				: patch.color === null
					? undefined
					: (normalizeTagColor(patch.color) ?? current.color);
		const direction =
			patch.direction === undefined
				? current.direction
				: (normalizeTagDirection(patch.direction) ?? undefined);
		const repeat =
			patch.repeat === undefined
				? current.repeat
				: (normalizeTagRepeat(patch.repeat) ?? undefined);
		const userData =
			patch.userData === undefined
				? current.userData
				: (normalizeUserData(patch.userData) ?? undefined);
		const next: AnimationTag = {
			id: current.id,
			name,
			from,
			to,
			...(color ? { color } : {}),
			...(direction ? { direction } : {}),
			...(repeat !== undefined ? { repeat } : {}),
			...(userData ? { userData } : {}),
		};
		if (
			current.name === next.name &&
			current.from === next.from &&
			current.to === next.to &&
			current.color === next.color &&
			current.direction === next.direction &&
			current.repeat === next.repeat &&
			current.userData === next.userData
		) {
			return false;
		}
		this.pushHistory("Edit tag");
		const tags = [...this.tags];
		tags[index] = next;
		this.doc.tags = tags;
		return true;
	}

	deleteTag(id: string): boolean {
		if (!this.tags.some((tag) => tag.id === id)) return false;
		this.pushHistory("Delete tag");
		this.doc.tags = this.tags.filter((tag) => tag.id !== id);
		if (this.activeTagId === id) this.activeTagId = null;
		return true;
	}

	/** Selects a tag's frame range and makes it the playback/export range. */
	selectTag(id: string): boolean {
		const tag = this.tags.find((item) => item.id === id);
		if (!tag) return false;
		const last = this.doc.frames.length - 1;
		const from = clamp(tag.from, 0, last);
		const to = clamp(tag.to, 0, last);
		this.selectFrameRange(from, to);
		this.activeTagId = id;
		return true;
	}

	tagsAtFrame(frameIndex: number): AnimationTag[] {
		return tagsCoveringFrame(this.tags, frameIndex);
	}

	setAnimationMode(mode: AnimationMode): void {
		const next = normalizeAnimationMode(mode);
		if (this.animationMode === next) return;
		this.doc.animationMode = next;
		this.dirty = true;
		this.modified = true;
	}

	setAnimationLoop(loop: boolean): void {
		if (this.animationLoop === loop) return;
		this.doc.animationLoop = loop;
		this.dirty = true;
		this.modified = true;
	}

	/**
	 * Rebuilds the playback cursor from the current selection, mode, and loop
	 * setting. Called when playback starts and whenever those inputs change.
	 */
	preparePlayback(): void {
		const tag = this.activeTag;
		this.#playbackLoop = tag?.repeat ? false : this.animationLoop;
		this.#playbackSequence = this.animationSequence;
		this.#playbackCursor = this.#playbackSequence.indexOf(this.activeFrame);
	}

	/**
	 * Advances the playback cursor. Returns `null` when a non-looping animation
	 * reaches the end of its single pass.
	 */
	nextPlaybackFrame(): number | null {
		let sequence = this.#playbackSequence;
		if (sequence.length === 0) {
			this.preparePlayback();
			sequence = this.#playbackSequence;
			if (sequence.length === 0) return null;
		}

		if (this.#playbackCursor < 0) {
			this.#playbackCursor = 0;
			return sequence[0]!;
		}

		const next = this.#playbackCursor + 1;
		if (next < sequence.length) {
			this.#playbackCursor = next;
			return sequence[next]!;
		}
		if (!this.#playbackLoop) return null;
		this.#playbackCursor = 0;
		return sequence[0]!;
	}

	/** Adds an empty frame at the end of the timeline and makes it active. */
	addFrame(): void {
		if (this.doc.frames.length >= MAX_PROJECT_FRAMES) return;
		const oldFrameCount = this.doc.frames.length;
		const mapping = [
			...Array.from({ length: oldFrameCount }, (_, index) => index),
			oldFrameCount - 1,
		];
		const nextSlices = remapSlicesForFrameMapping(this.doc.slices, mapping);
		this.pushHistory("Add frame");
		if (this.doc.slices?.length) this.doc.slices = nextSlices;
		const index = this.doc.frames.length;
		const sourceIndex = this.activeFrame;
		const sourceFrame = this.doc.frames[sourceIndex]!;
		const frame: Frame = {
			id: uid("frame"),
			...(sourceFrame.duration !== undefined
				? { duration: sourceFrame.duration }
				: {}),
		};
		this.doc.frames.splice(index, 0, frame);
		for (const layer of this.doc.layers) {
			if (isGroupLayer(layer)) continue;
			if (isAudioLayer(layer)) {
				layer.cels.splice(index, 0, null);
				continue;
			}
			// A continuous layer links its new cel to the active frame so the two
			// stay in sync. If both cells were sparse, create one shared empty cel.
			const continuous = layer.continuous === true;
			if (continuous) {
				let source = layer.cels[sourceIndex] ?? null;
				if (!source) {
					source = createEmptyCel();
					layer.cels[sourceIndex] = source;
				}
				if (!source.linkSetId) source.linkSetId = uid("linkset");
				layer.cels.splice(index, 0, source);
			} else {
				layer.cels.splice(index, 0, createEmptyCel());
			}
			if (isTilemapLayer(layer)) {
				const sourceGrid = layer.tilemaps?.[sourceIndex];
				const grid = continuous && sourceGrid
					? sourceGrid
					: createTilemapCel(
							sourceGrid?.cols ?? 1,
							sourceGrid?.rows ?? 1,
						);
				if (!layer.tilemaps) layer.tilemaps = [];
				layer.tilemaps.splice(index, 0, grid);
			}
			if (is3dLayer(layer)) this.#refresh3dLayerFrames(layer, [index]);
		}
		this.activeTagId = null;
		this.activeFrame = index;
		this.frameSelection = [frame.id];
		this.#frameAnchorId = frame.id;
		this.structureRevision++;
		this.revision++;
	}

	setFps(value: number): void {
		if (!Number.isFinite(value)) return;
		this.doc.fps = clamp(Math.round(value), 1, 60);
		this.dirty = true;
		this.modified = true;
	}

	toggleOnion(): void {
		this.onionEnabled = !this.onionEnabled;
	}

	setOnionRange(value: number): void {
		if (!Number.isFinite(value)) return;
		this.onionRange = clamp(Math.round(value), 1, 3);
	}

	setOnionOpacity(value: number): void {
		if (!Number.isFinite(value)) return;
		this.onionOpacity = clamp(value, 0.05, 1);
	}

	setOnionTint(direction: "previous" | "next", hex: string): void {
		const color = normalizeHex(hex);
		if (!color) return;
		if (direction === "previous") this.onionTintPrevious = color;
		else this.onionTintNext = color;
	}

	stopPlayback(): void {
		if (!this.playing) return;
		this.playing = false;
		this.#playbackSequence = [];
		this.#playbackCursor = -1;
		this.#playbackLoop = true;
		this.stopPlaybackAudio();
	}

	togglePlayback(): void {
		if (this.playing) {
			this.stopPlayback();
			return;
		}

		const sequence = this.animationSequence;
		if (sequence.length === 0) return;
		if (!sequence.includes(this.activeFrame)) {
			this.selectFrame(sequence[0]!, { preserveSelection: true });
		}
		this.preparePlayback();
		this.playing = true;
		this.#startPlaybackAudio();
	}
}

export const editor = new EditorState();
