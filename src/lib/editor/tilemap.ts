import { uid } from "./doc.js";
import type {
	Layer,
	PixelDoc,
	TileDef,
	TileHexOrientation,
	TilemapCel,
	TileShape,
	Tileset,
	ToolId,
} from "./types.js";

/** Tools that operate on tilemap cells instead of individual pixels. */
export const TILESET_TOOL_IDS = new Set<ToolId>([
	"tile-pencil",
	"tile-eraser",
	"tile-fill",
	"tile-picker",
	"tile-line",
	"tile-rect",
	"tile-select",
]);

export function isTilesetTool(tool: ToolId): boolean {
	return TILESET_TOOL_IDS.has(tool);
}

export function isTilemapLayer(layer: Layer | null | undefined): boolean {
	return !!layer && layer.isTilemap === true;
}

export const TILE_SHAPES: { id: TileShape; label: string }[] = [
	{ id: "square", label: "Square" },
	{ id: "isometric", label: "Isometric" },
	{ id: "hexagonal", label: "Hexagonal" },
];

export const TILE_HEX_ORIENTATIONS: {
	id: TileHexOrientation;
	label: string;
}[] = [
	{ id: "pointy", label: "Pointy top" },
	{ id: "flat", label: "Flat top" },
];

/** 8-neighbor offsets clockwise from north. */
export const TILE_NEIGHBOR_OFFSETS: readonly [number, number][] = [
	[0, -1],
	[1, -1],
	[1, 0],
	[1, 1],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[-1, -1],
];

export const TILE_DIRECTION_LABELS = [
	"N",
	"NE",
	"E",
	"SE",
	"S",
	"SW",
	"W",
	"NW",
];

export const MAX_TILESET_TILES = 4096;
export const MAX_TILESET_DIMENSION = 2048;

export function createTile(tileWidth: number, tileHeight: number): TileDef {
	return {
		pixels: new Uint32Array(Math.max(1, tileWidth * tileHeight)),
	};
}

export function createTileset(
	name: string,
	tileWidth: number,
	tileHeight: number,
	shape: TileShape = "square",
	hexOrientation: TileHexOrientation = "pointy",
): Tileset {
	const width = clampInt(tileWidth, 1, MAX_TILESET_DIMENSION);
	const height = clampInt(tileHeight, 1, MAX_TILESET_DIMENSION);
	return {
		id: uid("tileset"),
		name: name.trim() || "Tileset",
		tileWidth: width,
		tileHeight: height,
		shape,
		...(shape === "hexagonal" ? { hexOrientation } : {}),
		// A new tileset starts with one blank tile so the tile editor has a
		// target and the panel is never empty.
		tiles: [createTile(width, height)],
	};
}

export function createTilemapCel(
	cols: number,
	rows: number,
	cells?: Int32Array,
	transforms?: Uint8Array,
): TilemapCel {
	const width = Math.max(1, Math.round(cols));
	const height = Math.max(1, Math.round(rows));
	const count = width * height;
	const data = cells && cells.length === count ? cells : new Int32Array(count);
	if (!cells) data.fill(-1);
	return {
		cols: width,
		rows: height,
		cells: data,
		...(transforms && transforms.length === count
			? { transforms }
			: {}),
	};
}

export function cloneTileset(tileset: Tileset): Tileset {
	return {
		id: tileset.id,
		name: tileset.name,
		tileWidth: tileset.tileWidth,
		tileHeight: tileset.tileHeight,
		shape: tileset.shape,
		...(tileset.hexOrientation
			? { hexOrientation: tileset.hexOrientation }
			: {}),
		tiles: tileset.tiles.map((tile) => ({
			pixels: new Uint32Array(tile.pixels),
			...(tile.probability !== undefined
				? { probability: tile.probability }
				: {}),
			...(tile.peering !== undefined ? { peering: tile.peering } : {}),
		})),
	};
}

export function cloneTilemapCel(grid: TilemapCel): TilemapCel {
	return {
		cols: grid.cols,
		rows: grid.rows,
		cells: new Int32Array(grid.cells),
		...(grid.transforms
			? { transforms: new Uint8Array(grid.transforms) }
			: {}),
	};
}

export function tilesetById(
	doc: PixelDoc,
	id: string | undefined | null,
): Tileset | null {
	if (!doc.tilesets) return null;
	if (id) {
		const found = doc.tilesets.find((tileset) => tileset.id === id);
		if (found) return found;
	}
	return doc.tilesets[0] ?? null;
}

export function layerTileset(doc: PixelDoc, layer: Layer): Tileset | null {
	return tilesetById(doc, layer.tilesetId);
}

/** Cell geometry for a tileset, optionally overridden by a place-only layer. */
export interface TileGeometry {
	tileWidth: number;
	tileHeight: number;
	shape: TileShape;
	hexOrientation: TileHexOrientation;
	/** Horizontal distance between cells. */
	stepX: number;
	/** Vertical distance between cells. */
	stepY: number;
	/** Extra X offset applied to odd rows. */
	rowOffset: number;
	/** Extra Y offset applied to odd columns. */
	columnOffset: number;
}

export function geometryFor(
	tileset: Tileset,
	layer?: Layer | null,
): TileGeometry {
	const placeOnly = layer?.tilePlaceOnly === true;
	const tileWidth = Math.max(
		1,
		Math.round(
			placeOnly && layer?.tileWidth ? layer.tileWidth : tileset.tileWidth,
		),
	);
	const tileHeight = Math.max(
		1,
		Math.round(
			placeOnly && layer?.tileHeight ? layer.tileHeight : tileset.tileHeight,
		),
	);
	const shape: TileShape =
		placeOnly && layer?.tileShape ? layer.tileShape : tileset.shape;
	const hexOrientation: TileHexOrientation =
		(placeOnly && layer?.tileHexOrientation) ||
		tileset.hexOrientation ||
		"pointy";

	if (shape === "isometric") {
		return {
			tileWidth,
			tileHeight,
			shape,
			hexOrientation,
			stepX: tileWidth,
			stepY: Math.max(1, Math.round(tileHeight / 2)),
			rowOffset: Math.round(tileWidth / 2),
			columnOffset: 0,
		};
	}
	if (shape === "hexagonal") {
		if (hexOrientation === "flat") {
			return {
				tileWidth,
				tileHeight,
				shape,
				hexOrientation,
				stepX: Math.max(1, Math.round(tileWidth * 0.75)),
				stepY: tileHeight,
				rowOffset: 0,
				columnOffset: Math.round(tileHeight / 2),
			};
		}
		return {
			tileWidth,
			tileHeight,
			shape,
			hexOrientation,
			stepX: tileWidth,
			stepY: Math.max(1, Math.round(tileHeight * 0.75)),
			rowOffset: Math.round(tileWidth / 2),
			columnOffset: 0,
		};
	}
	return {
		tileWidth,
		tileHeight,
		shape: "square",
		hexOrientation,
		stepX: tileWidth,
		stepY: tileHeight,
		rowOffset: 0,
		columnOffset: 0,
	};
}

export function tileGridSize(
	geometry: TileGeometry,
	docWidth: number,
	docHeight: number,
): { cols: number; rows: number } {
	const cols =
		Math.ceil((Math.max(1, docWidth) + geometry.rowOffset) / geometry.stepX) +
		1;
	const rows =
		Math.ceil((Math.max(1, docHeight) + geometry.columnOffset) / geometry.stepY) +
		1;
	return { cols: Math.max(1, cols), rows: Math.max(1, rows) };
}

/** Top-left pixel of a tile cell in document space. */
export function tileCellOrigin(
	geometry: TileGeometry,
	col: number,
	row: number,
): { x: number; y: number } {
	const rowShift = (Math.abs(row) % 2) * geometry.rowOffset;
	const colShift = (Math.abs(col) % 2) * geometry.columnOffset;
	return {
		x: col * geometry.stepX + rowShift,
		y: row * geometry.stepY + colShift,
	};
}

/** Grid cell containing a document pixel. */
export function tileCellAt(
	geometry: TileGeometry,
	x: number,
	y: number,
): { col: number; row: number } {
	if (geometry.shape === "square") {
		return {
			col: Math.floor(x / geometry.stepX),
			row: Math.floor(y / geometry.stepY),
		};
	}
	if (geometry.columnOffset > 0) {
		const col = Math.floor(x / geometry.stepX);
		const shift = (Math.abs(col) % 2) * geometry.columnOffset;
		return { col, row: Math.floor((y - shift) / geometry.stepY) };
	}
	const row = Math.floor(y / geometry.stepY);
	const shift = (Math.abs(row) % 2) * geometry.rowOffset;
	return { col: Math.floor((x - shift) / geometry.stepX), row };
}

export function tilemapCellIndex(
	grid: TilemapCel | undefined,
	col: number,
	row: number,
): number {
	if (!grid) return -1;
	if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return -1;
	return row * grid.cols + col;
}

export function tilemapTileAt(
	grid: TilemapCel | undefined,
	col: number,
	row: number,
): number {
	const index = tilemapCellIndex(grid, col, row);
	return index < 0 ? -1 : (grid!.cells[index] ?? -1);
}

/**
 * Returns the source pixel buffer for a grid cell, applying its optional
 * dihedral orientation. Identical tile/transform pairs are cached per call.
 */
export function transformedTilePixels(
	tileset: Tileset,
	tileIndex: number,
	transform: number,
	cache?: Map<string, Uint32Array>,
): Uint32Array | null {
	const tile = tileset.tiles[tileIndex];
	if (!tile) return null;
	const key = `${tileIndex}:${transform}`;
	const cached = cache?.get(key);
	if (cached) return cached;
	const pixels = transform === 0
		? tile.pixels
		: transformTilePixels(
				tile.pixels,
				tileset.tileWidth,
				tileset.tileHeight,
				transform,
			);
	cache?.set(key, pixels);
	return pixels;
}

/**
 * Applies one of 16 dihedral orientations to a tile image. Rotation is applied
 * first, then horizontal/vertical flips. Non-square tiles keep their dimensions;
 * rotation samples around the center and crops pixels that fall outside.
 */
/**
 * Maps a destination pixel in a transformed tile back to its source pixel.
 * Returns null when the inverse lands outside the tile.
 */
export function inverseTileTransformPixel(
	orientation: number,
	x: number,
	y: number,
	width: number,
	height: number,
): { x: number; y: number } | null {
	const value = orientation & 15;
	const flipH = (value & 1) !== 0;
	const flipV = (value & 2) !== 0;
	const rotations = (value >> 2) & 3;
	const cx = (width - 1) / 2;
	const cy = (height - 1) / 2;
	let sx = x;
	let sy = y;
	// Undo the clockwise rotation to find the source pixel.
	for (let step = 0; step < rotations; step++) {
		const dx = sx - cx;
		const dy = sy - cy;
		sx = Math.round(cx + dy);
		sy = Math.round(cy - dx);
	}
	if (flipH) sx = width - 1 - sx;
	if (flipV) sy = height - 1 - sy;
	if (sx < 0 || sy < 0 || sx >= width || sy >= height) return null;
	return { x: sx, y: sy };
}

export function transformTilePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	orientation: number,
): Uint32Array {
	const value = orientation & 15;
	if (value === 0) return pixels;
	const output = new Uint32Array(width * height);

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const source = inverseTileTransformPixel(value, x, y, width, height);
			if (!source) continue;
			output[y * width + x] = pixels[source.y * width + source.x]!;
		}
	}
	return output;
}

export function rotateTileTransform(orientation: number, direction: -1 | 1): number {
	const flipH = orientation & 1;
	const flipV = orientation & 2;
	let rotations = (orientation >> 2) & 3;
	rotations = (rotations + direction + 4) % 4;
	return flipH | flipV | (rotations << 2);
}

export function flipTileTransform(
	orientation: number,
	axis: "horizontal" | "vertical",
): number {
	return orientation ^ (axis === "horizontal" ? 1 : 2);
}

/** Draws a tile image over a document buffer with straight alpha blending. */
function blitTile(
	output: Uint32Array,
	docWidth: number,
	docHeight: number,
	originX: number,
	originY: number,
	pixels: Uint32Array,
	width: number,
	height: number,
): void {
	for (let y = 0; y < height; y++) {
		const targetY = originY + y;
		if (targetY < 0 || targetY >= docHeight) continue;
		for (let x = 0; x < width; x++) {
			const targetX = originX + x;
			if (targetX < 0 || targetX >= docWidth) continue;
			const source = pixels[y * width + x]!;
			if ((source >>> 24) === 0) continue;
			const target = targetY * docWidth + targetX;
			output[target] = blendOver(output[target]!, source);
		}
	}
}

function blendOver(destination: number, source: number): number {
	const sa = source >>> 24;
	if (sa === 255) return source >>> 0;
	if (sa === 0) return destination;
	const da = destination >>> 24;
	if (da === 0) return source >>> 0;
	const saF = sa / 255;
	const daF = da / 255;
	const oa = saF + daF * (1 - saF);
	if (oa <= 0) return destination;
	const inverse = 1 / oa;
	const sr = source & 0xff;
	const sg = (source >>> 8) & 0xff;
	const sb = (source >>> 16) & 0xff;
	const dr = destination & 0xff;
	const dg = (destination >>> 8) & 0xff;
	const db = (destination >>> 16) & 0xff;
	const r = Math.round((sr * saF + dr * daF * (1 - saF)) * inverse);
	const g = Math.round((sg * saF + dg * daF * (1 - saF)) * inverse);
	const b = Math.round((sb * saF + db * daF * (1 - saF)) * inverse);
	const a = Math.round(oa * 255);
	return (((a & 0xff) << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

/** Rasterizes one tilemap frame into a document-sized pixel buffer. */
export function rasterizeTilemap(
	layer: Layer,
	frameIndex: number,
	tileset: Tileset,
	docWidth: number,
	docHeight: number,
	target?: Uint32Array,
): Uint32Array {
	const count = docWidth * docHeight;
	const output =
		target && target.length === count ? target : new Uint32Array(count);
	output.fill(0);
	const grid = layer.tilemaps?.[frameIndex];
	if (!grid) return output;
	const geometry = geometryFor(tileset, layer);
	const cache = new Map<string, Uint32Array>();
	const cellCount = Math.min(grid.cells.length, grid.cols * grid.rows);
	for (let index = 0; index < cellCount; index++) {
		const tileIndex = grid.cells[index] ?? -1;
		if (tileIndex < 0) continue;
		const col = index % grid.cols;
		const row = Math.floor(index / grid.cols);
		const origin = tileCellOrigin(geometry, col, row);
		const transform = grid.transforms?.[index] ?? 0;
		const pixels = transformedTilePixels(tileset, tileIndex, transform, cache);
		if (!pixels) continue;
		blitTile(
			output,
			docWidth,
			docHeight,
			origin.x,
			origin.y,
			pixels,
			geometry.tileWidth,
			geometry.tileHeight,
		);
	}
	return output;
}

/** Chooses one tile from a multiple selection using per-tile probabilities. */
export function chooseWeightedTile(
	tileset: Tileset,
	indices: readonly number[],
	random: () => number = Math.random,
): number {
	const candidates = indices.filter(
		(index) => index >= 0 && index < tileset.tiles.length,
	);
	if (candidates.length === 0) return -1;
	if (candidates.length === 1) return candidates[0]!;
	let total = 0;
	for (const index of candidates) {
		const probability = tileset.tiles[index]?.probability ?? 1;
		if (probability > 0) total += probability;
	}
	if (total <= 0) return candidates[0]!;
	let roll = random() * total;
	for (const index of candidates) {
		const probability = tileset.tiles[index]?.probability ?? 1;
		if (probability <= 0) continue;
		roll -= probability;
		if (roll <= 0) return index;
	}
	return candidates[candidates.length - 1]!;
}

/** Peering bits expected for a cell based on its already-placed neighbors. */
export function expectedPeeringBits(
	tileset: Tileset,
	grid: TilemapCel,
	col: number,
	row: number,
): number {
	let bits = 0;
	for (let direction = 0; direction < TILE_NEIGHBOR_OFFSETS.length; direction++) {
		const [dx, dy] = TILE_NEIGHBOR_OFFSETS[direction]!;
		const neighborIndex = tilemapTileAt(grid, col + dx, row + dy);
		if (neighborIndex < 0) continue;
		const neighborPeering = tileset.tiles[neighborIndex]?.peering ?? 0;
		const oppositeBit = 1 << ((direction + 4) % 8);
		if ((neighborPeering & oppositeBit) !== 0) bits |= 1 << direction;
	}
	return bits;
}

/**
 * Guesses peering bits from opaque pixels along a tile's edges. Diagonal bits
 * use their corner quadrants; this is a starting point the user can refine.
 */
export function detectTilePeering(tileset: Tileset, tileIndex: number): number {
	const tile = tileset.tiles[tileIndex];
	if (!tile) return 0;
	const width = tileset.tileWidth;
	const height = tileset.tileHeight;
	const pixels = tile.pixels;
	const bandX = Math.max(1, Math.min(4, Math.floor(width / 4)));
	const bandY = Math.max(1, Math.min(4, Math.floor(height / 4)));
	const opaque = (x: number, y: number): boolean =>
		x >= 0 &&
		y >= 0 &&
		x < width &&
		y < height &&
		(pixels[y * width + x]! >>> 24) > 0;

	const anyOpaque = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
	): boolean => {
		for (let y = y0; y < y1; y++) {
			for (let x = x0; x < x1; x++) {
				if (opaque(x, y)) return true;
			}
		}
		return false;
	};

	const bits = [0, 0, 0, 0, 0, 0, 0, 0];
	if (anyOpaque(0, 0, width, bandY)) bits[0] = 1;
	if (anyOpaque(width - bandX, 0, width, bandY)) bits[1] = 1;
	if (anyOpaque(width - bandX, 0, width, height)) bits[2] = 1;
	if (anyOpaque(width - bandX, height - bandY, width, height)) bits[3] = 1;
	if (anyOpaque(0, height - bandY, width, height)) bits[4] = 1;
	if (anyOpaque(0, height - bandY, bandX, height)) bits[5] = 1;
	if (anyOpaque(0, 0, bandX, height)) bits[6] = 1;
	if (anyOpaque(0, 0, bandX, bandY)) bits[7] = 1;
	return bits.reduce((mask, value, index) => mask | (value << index), 0);
}

/**
 * Resolves the tile to place for a cell when autotiling is enabled. Only tiles
 * whose peering mask exactly matches the expected connections are candidates;
 * the fallback tile wins when it already matches.
 */
export function autotileTileAt(
	tileset: Tileset,
	grid: TilemapCel,
	col: number,
	row: number,
	fallback: number,
): number {
	const fallbackTile = tileset.tiles[fallback];
	if (!fallbackTile || !(fallbackTile.peering ?? 0)) return fallback;
	const expected = expectedPeeringBits(tileset, grid, col, row);
	if (!expected) return fallback;
	const matches: number[] = [];
	for (let index = 0; index < tileset.tiles.length; index++) {
		const tile = tileset.tiles[index]!;
		if ((tile.peering ?? 0) === expected) matches.push(index);
	}
	if (matches.length === 0) return fallback;
	if (matches.includes(fallback)) return fallback;
	return chooseWeightedTile(tileset, matches);
}

/** Re-resolves the immediate neighbors of a cell so autotile borders update. */
export function reflowAutotileNeighbors(
	tileset: Tileset,
	grid: TilemapCel,
	col: number,
	row: number,
): void {
	for (const [dx, dy] of TILE_NEIGHBOR_OFFSETS) {
		const neighborCol = col + dx;
		const neighborRow = row + dy;
		const index = tilemapCellIndex(grid, neighborCol, neighborRow);
		if (index < 0) continue;
		const current = grid.cells[index] ?? -1;
		if (current < 0) continue;
		const tile = tileset.tiles[current];
		if (!tile || !(tile.peering ?? 0)) continue;
		grid.cells[index] = autotileTileAt(
			tileset,
			grid,
			neighborCol,
			neighborRow,
			current,
		);
	}
}

/** Number of times each tile of a tileset is used across the document. */
export function tilesetUsage(doc: PixelDoc): Map<string, Map<number, number>> {
	const usage = new Map<string, Map<number, number>>();
	for (const layer of doc.layers) {
		if (!isTilemapLayer(layer) || !layer.tilesetId) continue;
		let counts = usage.get(layer.tilesetId);
		if (!counts) {
			counts = new Map();
			usage.set(layer.tilesetId, counts);
		}
		for (const grid of layer.tilemaps ?? []) {
			for (const value of grid.cells) {
				if (value < 0) continue;
				counts.set(value, (counts.get(value) ?? 0) + 1);
			}
		}
	}
	return usage;
}

/** Composes a tileset into a single image, row-major. */
export function composeTilesetSheet(
	tileset: Tileset,
	columns = 8,
	gap = 0,
): { width: number; height: number; pixels: Uint32Array } {
	const count = Math.max(1, tileset.tiles.length);
	const cols = Math.max(1, Math.min(count, Math.round(columns) || 8));
	const rows = Math.ceil(count / cols);
	const tileWidth = tileset.tileWidth;
	const tileHeight = tileset.tileHeight;
	const spacing = Math.max(0, Math.round(gap));
	const width = cols * tileWidth + Math.max(0, cols - 1) * spacing;
	const height = rows * tileHeight + Math.max(0, rows - 1) * spacing;
	const pixels = new Uint32Array(width * height);

	for (let index = 0; index < count; index++) {
		const tile = tileset.tiles[index];
		if (!tile) continue;
		const col = index % cols;
		const row = Math.floor(index / cols);
		const originX = col * (tileWidth + spacing);
		const originY = row * (tileHeight + spacing);
		for (let y = 0; y < tileHeight; y++) {
			const targetY = originY + y;
			for (let x = 0; x < tileWidth; x++) {
				const targetX = originX + x;
				pixels[targetY * width + targetX] =
					tile.pixels[y * tileWidth + x] ?? 0;
			}
		}
	}
	return { width, height, pixels };
}

/** Slices a flat image into tile images. Out-of-range cells are transparent. */
export function sliceTilesetImage(
	pixels: Uint32Array,
	imageWidth: number,
	imageHeight: number,
	tileWidth: number,
	tileHeight: number,
	columns: number,
	rows: number,
): TileDef[] {
	const tiles: TileDef[] = [];
	const cols = Math.max(1, Math.round(columns));
	const rowCount = Math.max(1, Math.round(rows));
	for (let row = 0; row < rowCount; row++) {
		for (let col = 0; col < cols; col++) {
			const tile = createTile(tileWidth, tileHeight);
			for (let y = 0; y < tileHeight; y++) {
				const sourceY = row * tileHeight + y;
				if (sourceY >= imageHeight) continue;
				for (let x = 0; x < tileWidth; x++) {
					const sourceX = col * tileWidth + x;
					if (sourceX >= imageWidth) continue;
					tile.pixels[y * tileWidth + x] =
						pixels[sourceY * imageWidth + sourceX] ?? 0;
				}
			}
			tiles.push(tile);
		}
	}
	return tiles;
}

/** Godot 4 TileSet resource text referencing an external PNG atlas. */
export function buildGodotTileset(
	tileset: Tileset,
	texturePath: string,
	columns = 8,
	gap = 0,
): string {
	const shape =
		tileset.shape === "isometric" ? 1 : tileset.shape === "hexagonal" ? 3 : 0;
	const width = tileset.tileWidth;
	const height = tileset.tileHeight;
	const cols = Math.max(1, Math.min(256, Math.round(columns) || 8));
	const spacing = Math.max(0, Math.min(64, Math.round(gap) || 0));
	const lines = [
		'[gd_resource type="TileSet" load_steps=2 format=3]',
		"",
		`[ext_resource type="Texture2D" path="${texturePath}" id="1_tiles"]`,
		"",
		'[sub_resource type="TileSetAtlasSource" id="TileSetAtlasSource_1"]',
		'texture = ExtResource("1_tiles")',
		`texture_region_size = Vector2i(${width}, ${height})`,
		`separation = Vector2i(${spacing}, ${spacing})`,
		"margins = Vector2i(0, 0)",
	];
	// One atlas coordinate per tile makes the imported resource usable without
	// requiring the user to create regions by hand in Godot.
	for (let index = 0; index < tileset.tiles.length; index++) {
		const col = index % cols;
		const row = Math.floor(index / cols);
		const probability = tileset.tiles[index]?.probability ?? 1;
		lines.push(
			`${col}:${row}/0 = 0`,
			`${col}:${row}/0/terrain_set = -1`,
			`${col}:${row}/0/custom_data_0 = ${tileset.tiles[index]?.peering ?? 0}`,
			`${col}:${row}/0/custom_data_1 = ${probability}`,
		);
	}
	lines.push(
		"",
		"[resource]",
		`tile_size = Vector2i(${width}, ${height})`,
		`tile_shape = ${shape}`,
		'tile_layout = 0',
		'custom_data_layer_0/name = "peering"',
		"custom_data_layer_0/type = 2",
		'custom_data_layer_1/name = "probability"',
		"custom_data_layer_1/type = 3",
		'sources/0 = SubResource("TileSetAtlasSource_1")',
		"",
	);
	return lines.join("\n");
}

/** Portable JSON export of every tilemap frame and its tileset metadata. */
export function buildTilemapJson(doc: PixelDoc): string {
	const tilesets = (doc.tilesets ?? []).map((tileset) => ({
		id: tileset.id,
		name: tileset.name,
		tileWidth: tileset.tileWidth,
		tileHeight: tileset.tileHeight,
		shape: tileset.shape,
		...(tileset.hexOrientation
			? { hexOrientation: tileset.hexOrientation }
			: {}),
		tileCount: tileset.tiles.length,
		tiles: tileset.tiles.map((tile, index) => ({
			index,
			probability: tile.probability ?? 1,
			peering: tile.peering ?? 0,
		})),
	}));

	const layers = doc.layers
		.filter((layer) => isTilemapLayer(layer))
		.map((layer) => ({
			id: layer.id,
			name: layer.name,
			tilesetId: layer.tilesetId ?? "",
			visible: layer.visible,
			opacity: layer.opacity,
			placeOnly: layer.tilePlaceOnly === true,
			...(layer.tilePlaceOnly
				? {
						tileWidth: layer.tileWidth,
						tileHeight: layer.tileHeight,
						shape: layer.tileShape,
						...(layer.tileHexOrientation
							? { hexOrientation: layer.tileHexOrientation }
							: {}),
					}
				: {}),
			frames: (layer.tilemaps ?? []).map((grid, frame) => ({
				frame,
				cols: grid.cols,
				rows: grid.rows,
				tiles: Array.from(grid.cells),
				...(grid.transforms?.some((value) => value !== 0)
					? { transforms: Array.from(grid.transforms) }
					: {}),
			})),
		}));

	return JSON.stringify(
		{
			format: "pixel-spell-tilemap",
			version: 1,
			width: doc.width,
			height: doc.height,
			tilesets,
			layers,
		},
		null,
		2,
	);
}

/** Offsets and/or scales a tile grid after a canvas transform. */
export function resampleTilemap(
	grid: TilemapCel,
	geometry: TileGeometry,
	options: {
		oldWidth: number;
		oldHeight: number;
		newWidth: number;
		newHeight: number;
		offsetX?: number;
		offsetY?: number;
		scaleX?: number;
		scaleY?: number;
	},
): TilemapCel {
	const scaleX = options.scaleX && options.scaleX > 0 ? options.scaleX : 1;
	const scaleY = options.scaleY && options.scaleY > 0 ? options.scaleY : 1;
	const offsetX = options.offsetX ?? 0;
	const offsetY = options.offsetY ?? 0;
	const size = tileGridSize(geometry, options.newWidth, options.newHeight);
	const output = createTilemapCel(size.cols, size.rows);
	const transforms = new Uint8Array(size.cols * size.rows);

	for (let row = 0; row < output.rows; row++) {
		for (let col = 0; col < output.cols; col++) {
			const origin = tileCellOrigin(geometry, col, row);
			const sourceX = (origin.x - offsetX) / scaleX;
			const sourceY = (origin.y - offsetY) / scaleY;
			const cell = tileCellAt(geometry, sourceX, sourceY);
			const sourceIndex = tilemapCellIndex(grid, cell.col, cell.row);
			if (sourceIndex < 0) continue;
			const value = grid.cells[sourceIndex] ?? -1;
			if (value < 0) continue;
			const target = row * output.cols + col;
			output.cells[target] = value;
			transforms[target] = grid.transforms?.[sourceIndex] ?? 0;
		}
	}
	if (transforms.some((value) => value !== 0)) output.transforms = transforms;
	return output;
}

function clampInt(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	return Math.max(min, Math.min(max, Math.round(value)));
}
