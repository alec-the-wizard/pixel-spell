import type { ToolId } from "./types.js";

export interface ToolDef {
	id: ToolId;
	label: string;
	description: string;
	shortcut: string;
	/**
	 * Whether the tool appears in the tool strip until the user hides it.
	 * Defaults to true, so new tools stay visible unless they opt out.
	 */
	enabledByDefault?: boolean;
}

export const TOOLS: ToolDef[] = [
	{
		id: "pan",
		label: "Pan",
		description: "Drag the canvas to pan around",
		shortcut: "H",
	},
	{
		id: "zoom",
		label: "Zoom",
		description: "Left-click to zoom in, right-click to zoom out; the view moves halfway toward the clicked point",
		shortcut: "Z",
	},
	{
		id: "magic-wand",
		label: "Magic wand",
		description: "Select a connected area of matching pixels",
		shortcut: "W",
	},
	{
		id: "shape-select",
		label: "Shape select",
		description: "Select a rectangle, ellipse, star, or heart",
		shortcut: "M",
	},
	{
		id: "lasso",
		label: "Lasso",
		description: "Draw a freehand or polygonal selection",
		shortcut: "Q",
	},
	{
		id: "select-color",
		label: "Select by color",
		description: "Select every pixel matching the clicked color",
		shortcut: "C",
	},
	{
		id: "move",
		label: "Move",
		description: "Drag every pixel on the active layer to a new position",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "pencil",
		label: "Pencil",
		description: "Draw freehand pixels",
		shortcut: "B",
	},
	{
		id: "spray",
		label: "Spray",
		description: "Scatter random pixels in a round area",
		shortcut: "S",
	},
	{
		id: "eraser",
		label: "Eraser",
		description: "Erase pixels to transparency",
		shortcut: "E",
	},
	{
		id: "line",
		label: "Line",
		description: "Draw a straight line",
		shortcut: "L",
	},
	{
		id: "curve",
		label: "Curve",
		description: "Drag a base line, then click twice to bend it",
		shortcut: "U",
	},
	{
		id: "isometric-box",
		label: "Isometric Box",
		description:
			"Click basis points to build an isometric box: side A, gap, side B, then height",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "shape",
		label: "Shape",
		description: "Draw a rectangle, ellipse, star, or heart",
		shortcut: "R",
	},
	{
		id: "text",
		label: "Text",
		description: "Place crisp text using pixel, custom, or installed fonts",
		shortcut: "T",
		enabledByDefault: false,
	},
	{
		id: "fill",
		label: "Fill",
		description: "Fill a connected area with color",
		shortcut: "G",
	},
	{
		id: "gradient",
		label: "Gradient",
		description: "Fill an area with a linear or radial gradient",
		shortcut: "D",
	},
	{
		id: "eyedropper",
		label: "Eyedropper",
		description: "Pick a color from the canvas",
		shortcut: "I",
	},
	{
		id: "blur",
		label: "Blur",
		description: "Soften pixels in a round area",
		shortcut: "K",
	},
	{
		id: "jumble",
		label: "Jumble",
		description: "Scramble pixels in a round area",
		shortcut: "J",
	},
	{
		id: "shading",
		label: "Shading",
		description: "Lighten or darken pixels in a round area",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "slice",
		label: "Slice",
		description: "Create, move, and resize rectangular slices",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "crop",
		label: "Crop",
		description: "Drag a rectangle and crop the canvas to it",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "tile-pencil",
		label: "Tile pencil",
		description: "Paint the selected tile into the active tilemap layer",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "tile-eraser",
		label: "Tile eraser",
		description: "Remove tiles from the active tilemap layer",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "tile-picker",
		label: "Tile picker",
		description: "Pick a tile from the tilemap into the tileset selection",
		shortcut: "",
		enabledByDefault: false,
	},
	{
		id: "3d-shape-edit",
		label: "3D Shape Edit",
		description:
			"Select 3D objects and drag gizmos to move, rotate, and scale them",
		shortcut: "",
		enabledByDefault: false,
	},
];

/** Tools owned by layer-specific panels rather than the main tool strip. */
const LAYER_SPECIFIC_TOOL_IDS = new Set<ToolId>([
	"tile-pencil",
	"tile-eraser",
	"tile-picker",
	"3d-shape-edit",
]);

export function isLayerSpecificTool(tool: ToolId): boolean {
	return LAYER_SPECIFIC_TOOL_IDS.has(tool);
}

export function is3dTool(tool: ToolId): boolean {
	return tool === "3d-shape-edit";
}

export const TOOL_BY_ID = Object.fromEntries(
	TOOLS.map((tool) => [tool.id, tool]),
) as Record<ToolId, ToolDef>;

const SELECTION_TOOL_IDS = new Set<ToolId>([
	"magic-wand",
	"shape-select",
	"lasso",
	"select-color",
]);

export function isSelectionTool(tool: ToolId): boolean {
	return SELECTION_TOOL_IDS.has(tool);
}

const PIXEL_PERFECT_TOOLS = new Set<ToolId>([
	"pencil",
	"eraser",
	"curve",
	"shape",
]);

/** Tools whose strokes or outlines support pixel-perfect corner removal. */
export function usesPixelPerfect(tool: ToolId): boolean {
	return PIXEL_PERFECT_TOOLS.has(tool);
}

const BRUSH_TOOLS = new Set<ToolId>([
	"pencil",
	"eraser",
	"line",
	"curve",
	"shape",
]);

/** Tools that stamp a brush footprint. */
export function usesBrush(tool: ToolId): boolean {
	return BRUSH_TOOLS.has(tool);
}

const DITHER_TOOLS = new Set<ToolId>(["pencil", "eraser", "fill"]);

/** Tools that support live dither-pattern ink. */
export function usesDither(tool: ToolId): boolean {
	return DITHER_TOOLS.has(tool);
}
