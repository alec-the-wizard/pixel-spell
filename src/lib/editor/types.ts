import type { ColorBlindnessType } from "./colorblind.js";
import type { Scene3DData } from "./scene3d.js";

/** How the color list is ordered. `original` is the add/import order. */
export type PaletteSortMode = "original" | "hue" | "saturation" | "lightness";

export interface Palette {
	id: string;
	name: string;
	colors: string[];
	/** Original add/import order, used by the "Original order" sort option. */
	originalColors?: string[];
	/** Last applied sort mode; missing means original order. */
	sortMode?: PaletteSortMode;
}

/** Playback direction stored on an animation tag. */
export type TagDirection =
	| "forward"
	| "reverse"
	| "ping-pong"
	| "ping-pong-reverse";

/** A named animation range above the timeline. */
export interface AnimationTag {
	id: string;
	name: string;
	/** Inclusive zero-based first frame. */
	from: number;
	/** Inclusive zero-based last frame. */
	to: number;
	/** Optional `#rrggbb` tag tint. */
	color?: string;
	/** Playback direction; missing uses the document animation mode. */
	direction?: TagDirection;
	/** 0 or missing means unspecified/default; N plays the range N times. */
	repeat?: number;
	/** Optional single-line user metadata. */
	userData?: string;
}

export type ToolId =
	| "pan"
	| "zoom"
	| "magic-wand"
	| "shape-select"
	| "lasso"
	| "select-color"
	| "move"
	| "pencil"
	| "spray"
	| "eraser"
	| "line"
	| "curve"
	| "isometric-box"
	| "shape"
	| "text"
	| "fill"
	| "gradient"
	| "eyedropper"
	| "blur"
	| "jumble"
	| "shading"
	| "tile-pencil"
	| "tile-eraser"
	| "tile-picker"
	| "3d-shape-edit"
	| "slice"
	| "crop";

/** Raster shapes available to the shape and shape-selection tools. */
export type ShapeKind = "rectangle" | "ellipse" | "star" | "heart";

/** Gradient direction shapes. */
export type GradientShape = "linear" | "radial";

/** Bayer matrices available to the gradient tool. */
export type GradientDither = "none" | "bayer2" | "bayer4" | "bayer8";

/** Which cels an effect modifies: the active cel or every visible layer. */
export type EffectScope = "active-cel" | "visible-layers";

/** Initial canvas fill chosen when a project is created. */
export type BackgroundKind = "transparent" | "white" | "black";

/** Which mouse button a color is assigned to. */
export type ColorSlot = "primary" | "secondary";

/** Direction of the Shading tool's brightness adjustment. */
export type ShadingMode = "lighten" | "darken";

/** Edge coloring strategies for the filled isometric box. */
export type IsoBoxEdgeMode = "tool" | "average" | "interface" | "none";

export type MirrorKind = "x" | "y" | "diagonal-down" | "diagonal-up";

export interface MirrorAxis {
	kind: MirrorKind;
	/** Axis position in canvas boundary coordinates. */
	position: number;
}

/** A horizontal or vertical ruler guide placed in document pixel space. */
export type GuideOrientation = "horizontal" | "vertical";

export interface Guide {
	id: string;
	orientation: GuideOrientation;
	/** Position in document pixels; half-pixel steps are allowed. */
	position: number;
}

/** Rotational symmetry that duplicates each painted point around a center. */
export interface RadialSymmetry {
	/** Number of rotational copies, including the original point (2–16). */
	count: number;
	/** Rotation origin in document pixel coordinates. */
	centerX: number;
	centerY: number;
}

export interface Frame {
	id: string;
	/** Custom display duration in milliseconds; missing uses the document fps. */
	duration?: number;
	/** Optional single-line user metadata. */
	userData?: string;
}

/** Nine-slice insets, measured in pixels from each slice edge. */
export interface SliceNineSlice {
	left: number;
	top: number;
	right: number;
	bottom: number;
}

/** Slice pivot, measured in pixels from the slice's top-left corner. */
export interface SlicePivot {
	x: number;
	y: number;
}

/** A rectangular geometry plus 9-patch/pivot state for one slice key. */
export interface SliceGeometry {
	x: number;
	y: number;
	width: number;
	height: number;
	nineSlice?: SliceNineSlice;
	pivot?: SlicePivot;
}

/** A per-frame slice key override. Frame 0 is the slice's base geometry. */
export interface SliceKey extends SliceGeometry {
	frame: number;
}

/** Simple Aseprite-compatible user properties stored on a slice. */
export type SlicePropertyValue = string | number | boolean;
export type SliceProperties = Record<string, SlicePropertyValue>;

/**
 * A rectangular metadata region on the canvas. Slices are independent of
 * layers and frames, may overlap one another, and may extend outside the
 * canvas. Per-frame geometry overrides live in `keys` (frame 0 is the base
 * geometry); name, color, user data, and properties apply to every frame.
 */
export interface Slice extends SliceGeometry {
	id: string;
	name: string;
	/** Optional RGBA preview tint as `#rrggbb` or `#rrggbbaa`. */
	color?: string;
	userData?: string;
	properties?: SliceProperties;
	keys?: SliceKey[];
}

/** Non-destructive effects that can be attached to a group node. */
export type GroupEffectKind =
	| "outline"
	| "drop-shadow"
	| "offset-scale"
	| "corner-pin"
	| "flat-to-isometric"
	| "convolution-matrix"
	| "gaussian-blur"
	| "pixelize"
	| "gradient"
	| "invert-colors"
	| "desaturate"
	| "hsv"
	| "brightness-contrast"
	| "color-curves"
	| "luma"
	| "palettize"
	| "posterize"
	| "color-replace"
	| "dither"
	| "gradient-map"
	| "grayscale"
	| "color-blindness"
	| "index-map"
	| "custom-shader";

/** One color stop in a gradient map; position is 0..1. */
export interface GradientStop {
	position: number;
	color: string;
}

/** One control point of a color-curves channel; x and y are 0..1. */
export interface CurvePoint {
	x: number;
	y: number;
}

export type ColorCurveKey =
	| "rgb"
	| "red"
	| "green"
	| "blue"
	| "alpha"
	| "hue"
	| "sat"
	| "value";

export type ColorCurves = Record<ColorCurveKey, CurvePoint[]>;

export type GaussianBlurType =
	| "xor"
	| "monk"
	| "nodev-single"
	| "nodev-multi";

/**
 * Options for one group effect. Fields are only meaningful for the matching
 * `GroupEffect.kind`; the rest keep their defaults.
 */
export interface GroupEffectOptions {
	// Outline
	thickness?: number;
	color?: string;
	placement?: "outside" | "inside";
	diagonals?: boolean;
	// Drop shadow / offset & scale
	offsetX?: number;
	offsetY?: number;
	spread?: number;
	opacity?: number;
	scale?: number;
	wrapAround?: boolean;
	// Corner pin (normalized 0..1 corners)
	cornerTopLeftX?: number;
	cornerTopLeftY?: number;
	cornerTopRightX?: number;
	cornerTopRightY?: number;
	cornerBottomLeftX?: number;
	cornerBottomLeftY?: number;
	cornerBottomRightX?: number;
	cornerBottomRightY?: number;
	// Flat to isometric
	isoOrigin?: number;
	isoStep?: number;
	isoDeadzone?: number;
	// Convolution matrix
	/** Row-major 3×3 kernel. */
	kernel?: number[];
	kernelNormalization?: number;
	// Invert colors
	invertRed?: boolean;
	invertGreen?: boolean;
	invertBlue?: boolean;
	invertAlpha?: boolean;
	// Desaturate
	desatRed?: boolean;
	desatGreen?: boolean;
	desatBlue?: boolean;
	desatAlpha?: boolean;
	// Hue / saturation / value
	hueShift?: number;
	saturationShift?: number;
	valueShift?: number;
	hsvWrap?: boolean;
	// Brightness / contrast
	bcBrightness?: number;
	bcContrast?: number;
	bcSaturation?: number;
	bcRedValue?: number;
	bcGreenValue?: number;
	bcBlueValue?: number;
	bcRedShift?: number;
	bcGreenShift?: number;
	bcBlueShift?: number;
	bcTintColor?: string;
	bcTintFactor?: number;
	bcWrap?: boolean;
	// Color curves
	curves?: ColorCurves;
	// Posterize
	posterizeColors?: number;
	posterizeDither?: number;
	// Gaussian blur
	blurType?: GaussianBlurType;
	blurAmount?: number;
	blurRadius?: number;
	blurDirectionX?: number;
	blurDirectionY?: number;
	// Pixelize
	pixelSizeX?: number;
	pixelSizeY?: number;
	// Gradient
	gradientShape?: "linear" | "radial";
	gradientRepeat?: "none" | "repeat" | "mirrored" | "truncate";
	gradientDither?: boolean;
	gradientPosition?: number;
	gradientSize?: number;
	gradientAngle?: number;
	gradientPivotX?: number;
	gradientPivotY?: number;
	gradientCenterX?: number;
	gradientCenterY?: number;
	gradientRadiusX?: number;
	gradientRadiusY?: number;
	gradientMaskEnabled?: boolean;
	gradientMaskColor?: string;
	gradientMaskTolerance?: number;
	// Index map
	/** Base64-encoded RGBA pixels of the lookup texture. */
	indexMapPixels?: string;
	indexMapWidth?: number;
	indexMapHeight?: number;
	indexMapWrap?: boolean;
	indexMapIncludeAlpha?: boolean;
	indexMapPixelDefault?: boolean;
	indexMapIntermediate?: boolean;
	indexMapOffsetX?: number;
	indexMapOffsetY?: number;
	indexMapScaleX?: number;
	indexMapScaleY?: number;
	// Color replace
	from?: string;
	to?: string;
	tolerance?: number;
	preserveAlpha?: boolean;
	// Dither
	method?: "ordered" | "diffusion";
	matrix?: "bayer2" | "bayer4" | "bayer8";
	serpentine?: boolean;
	target?: "two-color" | "palette";
	lightColor?: string;
	darkColor?: string;
	/** Palette snapshot used by palette-target dithering and palettize. */
	palette?: string[];
	// Gradient / Gradient map
	/** Multi-stop gradient, sorted from the darkest to the brightest input. */
	gradient?: GradientStop[];
	gradientSpace?: "rgb" | "oklab";
	gradientSource?: "luminance" | "average";
	gradientInvert?: boolean;
	// Grayscale
	/** Bits per pixel color: 1, 2, 4, or 8. */
	bits?: number;
	// Color-blindness simulation
	colorBlindness?: ColorBlindnessType;
	/** Simulation strength as a percentage, 0–100. */
	intensity?: number;
	// Custom shader
	/** Complete WebGL 2 fragment shader source. */
	shader?: string;
}

/**
 * One effect block on a group. Effects run left-to-right on the group's
 * composited contents; nested groups run before their ancestors.
 */
export interface GroupEffect {
	id: string;
	kind: GroupEffectKind;
	enabled: boolean;
	options: GroupEffectOptions;
}

/** How a layer (or group) blends with the content already composited below it. */
export type BlendMode =
	| "normal"
	| "multiply"
	| "screen"
	| "overlay"
	| "darken"
	| "lighten"
	| "color-dodge"
	| "color-burn"
	| "hard-light"
	| "soft-light"
	| "difference"
	| "exclusion"
	| "add"
	| "subtract"
	| "divide"
	| "linear-burn"
	| "hue"
	| "saturation"
	| "color"
	| "luminosity"
	| "erase"
	| "intersection"
	| "match-colors"
	| "pass-through";

/** Shape of a tileset's cells. */
export type TileShape = "square" | "isometric" | "hexagonal";

/** Hex grid orientation; pointy-top rows stagger, flat-top columns stagger. */
export type TileHexOrientation = "pointy" | "flat";

/** One tile image in a tileset. Pixels use the shared packed RGBA format. */
export interface TileDef {
	pixels: Uint32Array;
	/** Relative chance of being picked when several tiles are selected (0–1+). */
	probability?: number;
	/**
	 * Autotiling peering bits, clockwise from north: N, NE, E, SE, S, SW, W, NW.
	 * A set bit means the tile connects to that neighbor.
	 */
	peering?: number;
}

/** A collection of equally sized tile images plus its grid geometry. */
export interface Tileset {
	id: string;
	name: string;
	tileWidth: number;
	tileHeight: number;
	shape: TileShape;
	/** Only meaningful for hexagonal tilesets. */
	hexOrientation?: TileHexOrientation;
	tiles: TileDef[];
}

/** One frame of tile indices for a tilemap layer. */
export interface TilemapCel {
	/** Number of tile columns in the grid. */
	cols: number;
	/** Number of tile rows in the grid. */
	rows: number;
	/** Tile index per cell; -1 is empty. */
	cells: Int32Array;
	/** Optional dihedral transform per cell (0 means untransformed). */
	transforms?: Uint8Array;
}

/**
 * One layer/frame cel. Cels may be sparse (a missing entry in `Layer.cels`),
 * and their pixel buffer covers only `width × height` pixels placed at
 * `x, y` in document coordinates. Linked cels share one `Cel` object (and
 * therefore their pixels and bounds) and carry an explicit link set id.
 */
export interface Cel {
	/** Packed RGBA pixels, row-major, `width × height`. */
	pixels: Uint32Array;
	/** Cell width in pixels (at least 1). */
	width: number;
	/** Cell height in pixels (at least 1). */
	height: number;
	/** Top-left X offset in document pixels; may be negative. */
	x: number;
	/** Top-left Y offset in document pixels; may be negative. */
	y: number;
	/** Explicit link-group identity, shared by all linked cels on a layer. */
	linkSetId?: string;
}

/**
 * One imported audio clip attached to an audio layer. Encoded bytes and peaks
 * are immutable and shared across history snapshots, project saves, and file
 * undo entries.
 */
export interface AudioSource {
	/** Original file name, shown in the audio layer properties dialog. */
	name: string;
	mime: string;
	/** Original compressed/container bytes embedded in the project file. */
	bytes: Uint8Array;
	/** Clip length in seconds. */
	duration: number;
	/** Normalized 0..1 waveform peaks sampled across the clip. */
	peaks: number[];
	/** Source sample rate when known. */
	sampleRate?: number;
	/** Source channel count when known. */
	channels?: number;
}

export interface Layer {
	id: string;
	name: string;
	visible: boolean;
	locked: boolean;
	/** 0..1 */
	opacity: number;
	/** One cel per animation frame; null is a sparse/empty cel. Empty for groups. */
	cels: (Cel | null)[];
	/** Optional timeline identity tint, stored as a normalized `#rrggbb` hex. */
	color?: string;
	/** Optional single-line user metadata. */
	userData?: string;
	/** True when this node is a group container rather than a paint layer. */
	isGroup?: boolean;
	/** Parent group id; missing means a top-level node. */
	parentId?: string;
	/** Blend mode applied when this node composites onto the content below. */
	blendMode?: BlendMode;
	/** Clips this node's pixels to the composited content below it. */
	clipping?: boolean;
	/** Timeline-only collapse state for groups. */
	collapsed?: boolean;
	/** Continuous layers auto-link newly added cels to the active frame. */
	continuous?: boolean;
	/** Non-destructive effect stack for a group node (missing means none). */
	effects?: GroupEffect[];
	/** True when this layer stores tile indices instead of free pixels. */
	isTilemap?: boolean;
	/** Tileset used by this tilemap layer. */
	tilesetId?: string;
	/** One tile grid per animation frame. Empty for non-tilemap layers. */
	tilemaps?: TilemapCel[];
	/**
	 * Place-only mode keeps the layer's own grid size/shape instead of the
	 * tileset's, so isometric tiles can extend past their grid cell.
	 */
	tilePlaceOnly?: boolean;
	/** Per-layer grid overrides used by place-only mode. */
	tileWidth?: number;
	tileHeight?: number;
	tileShape?: TileShape;
	tileHexOrientation?: TileHexOrientation;
	/** True when this layer renders a shared 3D scene into its raster cels. */
	is3d?: boolean;
	/** Shared 3D scene for a 3D layer (camera, environment, objects, tracks). */
	scene3d?: Scene3DData;
	/** True when this layer plays an audio clip in sync with the timeline. */
	isAudio?: boolean;
	/** Imported audio clip; an audio layer may be empty (no sound set yet). */
	audio?: AudioSource;
	/** Zero-based frame where the clip starts. Missing means frame 0. */
	audioStartFrame?: number;
	/** Playback gain multiplier (0–2). Missing means 1. */
	audioGain?: number;
	/** Stereo pan from -1 (left) to 1 (right). Missing means centered. */
	audioPan?: number;
	/** Playback speed multiplier (0.25–4). Missing means 1. */
	audioSpeed?: number;
}

/** Per-cel presentation properties (opacity and stacking order). */
export interface CelProps {
	/** 0..1 opacity multiplier, layered on top of the layer opacity. */
	opacity?: number;
	/** Stacking order within a frame; higher composites later (on top). */
	zIndex?: number;
	/** Optional single-line user metadata. */
	userData?: string;
}

/**
 * An image on the project-level reference board. Board images are independent
 * of layers and frames and can sit outside the canvas.
 */
export interface ReferenceImage {
	id: string;
	name: string;
	/** Original compressed source bytes (PNG/JPEG/WebP/SVG/…). */
	bytes: Uint8Array;
	mime: string;
	/** Natural source dimensions. */
	imageWidth: number;
	imageHeight: number;
	/** Display bounds in document pixels. */
	x: number;
	y: number;
	width: number;
	height: number;
	/** Rotation in degrees around the image center. */
	rotation: number;
	/** 0..1 */
	opacity: number;
	visible: boolean;
	locked: boolean;
}

/** Order the animation is played in. */
export type AnimationMode = "forward" | "backward" | "ping-pong";

/**
 * How a document treats color. Indexed mode keeps cels in RGBA form but
 * enforces the active palette: painted colors, imports, filters, and palette
 * edits are snapped to the nearest palette entry.
 */
export type ColorMode = "rgba" | "indexed";

export interface PixelDoc {
	width: number;
	height: number;
	fps: number;
	frames: Frame[];
	/** Named animation ranges. Ranges may overlap. */
	tags?: AnimationTag[];
	/** Project palettes saved with the document. */
	palettes?: Palette[];
	/** Active palette id; missing or invalid falls back to the first palette. */
	activePaletteId?: string;
	/** Locks color picking to the active palette and blocks palette edits. */
	paletteLocked?: boolean;
	/** Ordered bottom-to-top. */
	layers: Layer[];
	/** Project-level reference board images. */
	references: ReferenceImage[];
	/** Project-level ruler guides (only shown while rulers are enabled). */
	guides?: Guide[];
	/** Playback order; missing means forward. */
	animationMode?: AnimationMode;
	/** Whether playback repeats; missing means true. */
	animationLoop?: boolean;
	/** Color workflow; missing means RGBA. */
	colorMode?: ColorMode;
	/** Per-cel properties keyed by `${layerId}:${frameId}`. */
	celProps?: Record<string, CelProps>;
	/** Project tilesets. Tilemap layers reference one by id. */
	tilesets?: Tileset[];
	/** Rectangular metadata regions on the canvas. */
	slices?: Slice[];
	/** Optional single-line project user metadata. */
	userData?: string;
}

export interface ProjectTab {
	id: string;
	name: string;
	dirty: boolean;
	modified: boolean;
	/** Absolute project path in the desktop app; missing for browser tabs. */
	filePath?: string;
	/**
	 * Underlying project shared by duplicate views. Tabs with the same
	 * `sharedId` show one document and history with independent view state.
	 * Missing means the tab is its own project (its id is the shared id).
	 */
	sharedId?: string;
}

export interface Point {
	x: number;
	y: number;
}

/** Rectangular canvas crop area used by the Crop tool. */
export interface CropRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface ViewportSize {
	w: number;
	h: number;
}
