import type {
	Slice,
	SliceGeometry,
	SliceKey,
	SliceNineSlice,
	SlicePivot,
	SliceProperties,
	SlicePropertyValue,
} from "./types.js";

/** Color used to draw slices that do not specify their own tint. */
export const DEFAULT_SLICE_COLOR = "#facc15";
export const MAX_SLICE_NAME = 60;
export const MAX_USER_DATA_LENGTH = 500;
export const MAX_PROJECT_SLICES = 1024;
export const MAX_SLICE_KEYS = 1024;
export const MAX_SLICE_PROPERTIES = 64;
export const MAX_SLICE_PROPERTY_NAME = 60;
export const MAX_SLICE_PROPERTY_STRING = 500;
/** Guard against absurd coordinates from untrusted metadata. */
const MAX_SLICE_COORD = 1_000_000;

export interface SliceRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

export interface SliceColorParts {
	r: number;
	g: number;
	b: number;
	a: number;
}

/**
 * Normalizes a single-line user-data string. Empty values clear the field.
 * Shared by cels, layers, frames, projects, and slices.
 */
export function normalizeUserData(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim().slice(0, MAX_USER_DATA_LENGTH);
	return trimmed || undefined;
}

const SLICE_COLOR_RE = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i;

/**
 * Normalizes a slice tint. Accepts `#rrggbb` or `#rrggbbaa` and canonicalizes
 * opaque colors to six digits. Anything else clears the color.
 */
export function normalizeSliceColor(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const match = value.trim().match(SLICE_COLOR_RE);
	if (!match) return undefined;
	const rgb = match[1]!.toLowerCase();
	const alpha = match[2]?.toLowerCase();
	return !alpha || alpha === "ff" ? `#${rgb}` : `#${rgb}${alpha}`;
}

export function sliceColor(slice: Pick<Slice, "color">): string {
	return slice.color ?? DEFAULT_SLICE_COLOR;
}

/** Resolves a slice tint, including optional alpha, to RGBA channel values. */
export function sliceColorParts(slice: Pick<Slice, "color">): SliceColorParts {
	const normalized = normalizeSliceColor(slice.color) ?? DEFAULT_SLICE_COLOR;
	const rgb = normalized.slice(1, 7);
	const value = Number.parseInt(rgb, 16);
	return {
		r: (value >> 16) & 0xff,
		g: (value >> 8) & 0xff,
		b: value & 0xff,
		a: normalized.length === 9 ? Number.parseInt(normalized.slice(7, 9), 16) : 255,
	};
}

/** CSS rgba string for drawing a slice overlay with an extra alpha multiplier. */
export function sliceColorWithAlpha(
	slice: Pick<Slice, "color">,
	alpha: number,
): string {
	const { r, g, b, a } = sliceColorParts(slice);
	const value = Math.max(0, Math.min(1, (a / 255) * alpha));
	return `rgba(${r}, ${g}, ${b}, ${value})`;
}

/** Aseprite-compatible RGBA color string (`#rrggbbaa`) when a color is set. */
export function sliceAsepriteColor(slice: Pick<Slice, "color">): string | undefined {
	const color = normalizeSliceColor(slice.color);
	if (!color) return undefined;
	return color.length === 7 ? `${color}ff` : color;
}

/** Applies a 0–255 alpha value to a slice color, preserving its RGB. */
export function withSliceColorAlpha(color: string, alpha: number): string {
	const normalized = normalizeSliceColor(color);
	if (!normalized) return DEFAULT_SLICE_COLOR;
	const rgb = normalized.slice(1, 7);
	const byte = Math.max(0, Math.min(255, Math.round(alpha)));
	return byte >= 255 ? `#${rgb}` : `#${rgb}${byte.toString(16).padStart(2, "0")}`;
}

/** Normalizes an Aseprite-style user-properties map. */
export function normalizeSliceProperties(value: unknown): SliceProperties | undefined {
	if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
	const result: SliceProperties = {};
	let count = 0;
	for (const [rawName, rawValue] of Object.entries(
		value as Record<string, unknown>,
	)) {
		if (count >= MAX_SLICE_PROPERTIES) break;
		const name = rawName.trim().slice(0, MAX_SLICE_PROPERTY_NAME);
		if (!name || name === "__proto__" || name === "prototype" || name === "constructor") {
			continue;
		}
		let next: SlicePropertyValue | undefined;
		if (typeof rawValue === "boolean") next = rawValue;
		else if (typeof rawValue === "number" && Number.isFinite(rawValue)) next = rawValue;
		else if (typeof rawValue === "string") {
			next = rawValue.slice(0, MAX_SLICE_PROPERTY_STRING);
		}
		if (next === undefined) continue;
		result[name] = next;
		count++;
	}
	return count > 0 ? result : undefined;
}

export function cloneSliceProperties(
	properties: SliceProperties | undefined,
): SliceProperties | undefined {
	if (!properties) return undefined;
	const copy: SliceProperties = {};
	for (const [key, value] of Object.entries(properties)) copy[key] = value;
	return Object.keys(copy).length > 0 ? copy : undefined;
}

/** Two pixel rectangles share pixels when their open interiors intersect. */
export function sliceRectsOverlap(a: SliceRect, b: SliceRect): boolean {
	return (
		a.x < b.x + b.width &&
		a.x + a.width > b.x &&
		a.y < b.y + b.height &&
		a.y + a.height > b.y
	);
}

export function cloneSliceGeometry(geometry: SliceGeometry): SliceGeometry {
	return {
		x: geometry.x,
		y: geometry.y,
		width: geometry.width,
		height: geometry.height,
		...(geometry.nineSlice ? { nineSlice: { ...geometry.nineSlice } } : {}),
		...(geometry.pivot ? { pivot: { ...geometry.pivot } } : {}),
	};
}

export function cloneSliceKey(key: SliceKey): SliceKey {
	return {
		frame: key.frame,
		...cloneSliceGeometry(key),
	};
}

export function cloneSlice(slice: Slice): Slice {
	const properties = cloneSliceProperties(slice.properties);
	return {
		id: slice.id,
		name: slice.name,
		x: slice.x,
		y: slice.y,
		width: slice.width,
		height: slice.height,
		...(slice.color ? { color: slice.color } : {}),
		...(slice.nineSlice ? { nineSlice: { ...slice.nineSlice } } : {}),
		...(slice.pivot ? { pivot: { ...slice.pivot } } : {}),
		...(slice.userData ? { userData: slice.userData } : {}),
		...(properties ? { properties } : {}),
		...(slice.keys?.length
			? {
					keys: [...slice.keys]
						.sort((a, b) => a.frame - b.frame)
						.map((key) => cloneSliceKey(key)),
				}
			: {}),
	};
}

export function sliceGeometryOf(
	slice: Pick<Slice, "x" | "y" | "width" | "height" | "nineSlice" | "pivot">,
): SliceGeometry {
	return cloneSliceGeometry(slice);
}

/** True when two geometries have identical bounds, 9-patch, and pivot. */
export function sameSliceGeometry(a: SliceGeometry, b: SliceGeometry): boolean {
	return (
		a.x === b.x &&
		a.y === b.y &&
		a.width === b.width &&
		a.height === b.height &&
		JSON.stringify(a.nineSlice ?? null) === JSON.stringify(b.nineSlice ?? null) &&
		JSON.stringify(a.pivot ?? null) === JSON.stringify(b.pivot ?? null)
	);
}

/**
 * Resolves the effective geometry at a frame. Keys are valid from their frame
 * until the next key, matching Aseprite's slice-key semantics.
 */
export function sliceGeometryAt(
	slice: Pick<Slice, "x" | "y" | "width" | "height" | "nineSlice" | "pivot" | "keys">,
	frame: number,
): SliceGeometry {
	let chosen: SliceGeometry | null = null;
	let chosenFrame = -1;
	for (const key of slice.keys ?? []) {
		if (key.frame <= frame && key.frame > chosenFrame) {
			chosen = key;
			chosenFrame = key.frame;
		}
	}
	return chosen ? cloneSliceGeometry(chosen) : sliceGeometryOf(slice);
}

/** Sorted key list including the frame-0 base geometry. */
export function sliceKeyList(
	slice: Pick<Slice, "x" | "y" | "width" | "height" | "nineSlice" | "pivot" | "keys">,
): SliceKey[] {
	const keys: SliceKey[] = [
		{ frame: 0, ...sliceGeometryOf(slice) },
		...(slice.keys ?? []).map((key) => cloneSliceKey(key)),
	];
	keys.sort((a, b) => a.frame - b.frame);
	return keys;
}

/** True when the frame has its own explicit key (frame 0 is always a key). */
export function sliceHasKey(
	slice: Pick<Slice, "keys">,
	frame: number,
): boolean {
	return frame <= 0 || (slice.keys ?? []).some((key) => key.frame === frame);
}

export function sliceKeyFrames(slice: Pick<Slice, "keys">): number[] {
	return [0, ...(slice.keys ?? []).map((key) => key.frame)].sort((a, b) => a - b);
}

/** Replaces or inserts one key override while preserving slice metadata. */
export function withSliceGeometryAtFrame(
	slice: Slice,
	frame: number,
	geometry: SliceGeometry,
): Slice {
	const next = cloneSlice(slice);
	const copy = cloneSliceGeometry(geometry);
	if (frame <= 0) {
		next.x = copy.x;
		next.y = copy.y;
		next.width = copy.width;
		next.height = copy.height;
		if (copy.nineSlice) next.nineSlice = copy.nineSlice;
		else delete next.nineSlice;
		if (copy.pivot) next.pivot = copy.pivot;
		else delete next.pivot;
		return next;
	}
	const keys = next.keys ? [...next.keys] : [];
	const index = keys.findIndex((key) => key.frame === frame);
	const key: SliceKey = { frame, ...copy };
	if (index >= 0) keys[index] = key;
	else keys.push(key);
	keys.sort((a, b) => a.frame - b.frame);
	next.keys = keys.slice(0, MAX_SLICE_KEYS);
	return next;
}

/** Removes an override key. Frame 0 (the base geometry) cannot be removed. */
export function withoutSliceKey(slice: Slice, frame: number): Slice {
	const next = cloneSlice(slice);
	if (frame <= 0) return next;
	const keys = (next.keys ?? []).filter((key) => key.frame !== frame);
	if (keys.length > 0) next.keys = keys;
	else delete next.keys;
	return next;
}

/**
 * Validates slice bounds. Slices may overlap and extend outside the canvas;
 * only whole-pixel geometry is required.
 */
export function validateSliceRect(
	_slices: readonly Pick<Slice, "id" | "x" | "y" | "width" | "height">[],
	candidate: SliceRect,
	_docWidth?: number,
	_docHeight?: number,
	_ignoreId?: string,
): string | null {
	if (
		!Number.isFinite(candidate.x) ||
		!Number.isFinite(candidate.y) ||
		!Number.isFinite(candidate.width) ||
		!Number.isFinite(candidate.height) ||
		!Number.isInteger(candidate.x) ||
		!Number.isInteger(candidate.y) ||
		!Number.isInteger(candidate.width) ||
		!Number.isInteger(candidate.height)
	) {
		return "Slice bounds must be whole pixel values.";
	}
	if (candidate.width < 1 || candidate.height < 1) {
		return "Width and height must be at least 1 pixel.";
	}
	if (
		Math.abs(candidate.x) > MAX_SLICE_COORD ||
		Math.abs(candidate.y) > MAX_SLICE_COORD ||
		candidate.width > MAX_SLICE_COORD ||
		candidate.height > MAX_SLICE_COORD
	) {
		return "Slice bounds are too large.";
	}
	return null;
}

export function validateNineSlice(
	nine: SliceNineSlice,
	width: number,
	height: number,
): string | null {
	const values = [nine.left, nine.top, nine.right, nine.bottom];
	if (
		values.some(
			(value) => !Number.isFinite(value) || !Number.isInteger(value) || value < 0,
		)
	) {
		return "9-slice insets must be whole numbers of 0 or more.";
	}
	if (nine.left + nine.right > width) {
		return "Left and right 9-slice insets cannot exceed the slice width.";
	}
	if (nine.top + nine.bottom > height) {
		return "Top and bottom 9-slice insets cannot exceed the slice height.";
	}
	return null;
}

export function clampNineSlice(
	nine: SliceNineSlice,
	width: number,
	height: number,
): SliceNineSlice {
	const safeWidth = Math.max(1, width);
	const safeHeight = Math.max(1, height);
	const left = Math.max(0, Math.min(Math.round(nine.left) || 0, safeWidth));
	const right = Math.max(
		0,
		Math.min(Math.round(nine.right) || 0, safeWidth - left),
	);
	const top = Math.max(0, Math.min(Math.round(nine.top) || 0, safeHeight));
	const bottom = Math.max(
		0,
		Math.min(Math.round(nine.bottom) || 0, safeHeight - top),
	);
	return { left, top, right, bottom };
}

/**
 * Validates pivot coordinates. Aseprite pivots are relative to the slice
 * origin and may lie outside the slice bounds.
 */
export function validatePivot(
	pivot: SlicePivot,
	_width?: number,
	_height?: number,
): string | null {
	if (
		!Number.isFinite(pivot.x) ||
		!Number.isFinite(pivot.y) ||
		!Number.isInteger(pivot.x) ||
		!Number.isInteger(pivot.y)
	) {
		return "Pivot coordinates must be whole numbers.";
	}
	if (
		Math.abs(pivot.x) > MAX_SLICE_COORD ||
		Math.abs(pivot.y) > MAX_SLICE_COORD
	) {
		return "Pivot coordinates are too large.";
	}
	return null;
}

/** Converts 9-slice insets to Aseprite's center rectangle (local coords). */
export function nineSliceToCenterRect(
	nine: SliceNineSlice,
	width: number,
	height: number,
): SliceRect {
	return {
		x: nine.left,
		y: nine.top,
		width: Math.max(0, width - nine.left - nine.right),
		height: Math.max(0, height - nine.top - nine.bottom),
	};
}

/** Converts an Aseprite center rectangle into 9-slice insets, if valid. */
export function centerRectToNineSlice(
	center: SliceRect,
	width: number,
	height: number,
): SliceNineSlice | null {
	const nine: SliceNineSlice = {
		left: center.x,
		top: center.y,
		right: width - center.x - center.width,
		bottom: height - center.y - center.height,
	};
	return validateNineSlice(nine, width, height) === null ? nine : null;
}

export function nextSliceName(slices: readonly Pick<Slice, "name">[]): string {
	const names = new Set(slices.map((slice) => slice.name.toLowerCase()));
	let index = 1;
	while (names.has(`slice ${index}`)) index++;
	return `Slice ${index}`;
}

/** Returns the slice containing the pixel at (x, y) for a frame, if any. */
export function sliceAtPoint(
	slices: readonly Slice[] | undefined,
	x: number,
	y: number,
	frame = 0,
): Slice | null {
	if (!slices) return null;
	for (let index = slices.length - 1; index >= 0; index--) {
		const slice = slices[index]!;
		const geometry = sliceGeometryAt(slice, frame);
		if (
			x >= geometry.x &&
			y >= geometry.y &&
			x < geometry.x + geometry.width &&
			y < geometry.y + geometry.height
		) {
			return slice;
		}
	}
	return null;
}

function parseStoredGeometry(entry: Record<string, unknown>): SliceGeometry | null {
	const x = Number(entry.x);
	const y = Number(entry.y);
	const width = Number(entry.width);
	const height = Number(entry.height);
	if (
		!Number.isFinite(x) ||
		!Number.isFinite(y) ||
		!Number.isFinite(width) ||
		!Number.isFinite(height)
	) {
		return null;
	}
	const rect = {
		x: Math.round(x),
		y: Math.round(y),
		width: Math.round(width),
		height: Math.round(height),
	};
	if (validateSliceRect([], rect) !== null) return null;
	const geometry: SliceGeometry = { ...rect };

	if (entry.nineSlice && typeof entry.nineSlice === "object") {
		const nine = entry.nineSlice as Record<string, unknown>;
		const candidate: SliceNineSlice = {
			left: Number(nine.left),
			top: Number(nine.top),
			right: Number(nine.right),
			bottom: Number(nine.bottom),
		};
		if (validateNineSlice(candidate, rect.width, rect.height) === null) {
			geometry.nineSlice = candidate;
		}
	}
	if (entry.pivot && typeof entry.pivot === "object") {
		const pivot = entry.pivot as Record<string, unknown>;
		const candidate: SlicePivot = {
			x: Number(pivot.x),
			y: Number(pivot.y),
		};
		if (validatePivot(candidate, rect.width, rect.height) === null) {
			geometry.pivot = candidate;
		}
	}
	return geometry;
}

/** Builds a slice from untrusted stored metadata, returning null if invalid. */
export function parseStoredSlice(
	raw: unknown,
	_docWidth?: number,
	_docHeight?: number,
	frameCount?: number,
): Slice | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
	const base = parseStoredGeometry(entry);
	if (!base) return null;
	const rawName = typeof entry.name === "string" ? entry.name.trim() : "";
	const slice: Slice = {
		id: typeof entry.id === "string" && entry.id ? entry.id : "",
		name: rawName ? rawName.slice(0, MAX_SLICE_NAME) : "Slice",
		...base,
	};
	const color = normalizeSliceColor(entry.color);
	if (color) slice.color = color;
	const userData = normalizeUserData(entry.userData);
	if (userData) slice.userData = userData;
	const properties = normalizeSliceProperties(entry.properties);
	if (properties) slice.properties = properties;

	const rawKeys = Array.isArray(entry.keys) ? entry.keys : [];
	const keysByFrame = new Map<number, SliceKey>();
	for (const rawKey of rawKeys) {
		if (!rawKey || typeof rawKey !== "object") continue;
		const keyEntry = rawKey as Record<string, unknown>;
		const frame = Number(keyEntry.frame);
		if (!Number.isInteger(frame) || frame < 1) continue;
		if (frameCount !== undefined && frame >= frameCount) continue;
		const geometry = parseStoredGeometry(keyEntry);
		if (!geometry) continue;
		keysByFrame.set(frame, { frame, ...geometry });
	}
	if (keysByFrame.size > 0) {
		slice.keys = [...keysByFrame.values()]
			.sort((a, b) => a.frame - b.frame)
			.slice(0, MAX_SLICE_KEYS);
	}
	return slice;
}

function scaleSliceGeometry(
	geometry: SliceGeometry,
	scaleX: number,
	scaleY: number,
): SliceGeometry {
	const left = Math.round(geometry.x * scaleX);
	const right = Math.max(left + 1, Math.round((geometry.x + geometry.width) * scaleX));
	const top = Math.round(geometry.y * scaleY);
	const bottom = Math.max(top + 1, Math.round((geometry.y + geometry.height) * scaleY));
	const width = right - left;
	const height = bottom - top;
	const next: SliceGeometry = { x: left, y: top, width, height };
	if (geometry.nineSlice) {
		const scaled = {
			left: Math.max(0, Math.round(geometry.nineSlice.left * scaleX)),
			top: Math.max(0, Math.round(geometry.nineSlice.top * scaleY)),
			right: Math.max(0, Math.round(geometry.nineSlice.right * scaleX)),
			bottom: Math.max(0, Math.round(geometry.nineSlice.bottom * scaleY)),
		};
		next.nineSlice = clampNineSlice(scaled, width, height);
	}
	if (geometry.pivot) {
		next.pivot = {
			x: Math.round(geometry.pivot.x * scaleX),
			y: Math.round(geometry.pivot.y * scaleY),
		};
	}
	return next;
}

/** Rescales slices and all their keys when the canvas is scaled. */
export function scaleSlicesForCanvas(
	slices: readonly Slice[],
	oldWidth: number,
	oldHeight: number,
	newWidth: number,
	newHeight: number,
): Slice[] {
	if (slices.length === 0) return [];
	const scaleX = newWidth / Math.max(1, oldWidth);
	const scaleY = newHeight / Math.max(1, oldHeight);
	return slices.map((slice) => {
		const next = cloneSlice(slice);
		const base = scaleSliceGeometry(slice, scaleX, scaleY);
		next.x = base.x;
		next.y = base.y;
		next.width = base.width;
		next.height = base.height;
		if (base.nineSlice) next.nineSlice = base.nineSlice;
		else delete next.nineSlice;
		if (base.pivot) next.pivot = base.pivot;
		else delete next.pivot;
		if (slice.keys?.length) {
			next.keys = slice.keys.map((key) => ({
				frame: key.frame,
				...scaleSliceGeometry(key, scaleX, scaleY),
			}));
		}
		return next;
	});
}

/** Maps destination pixels to source pixels for one nine-slice axis. */
function nineSliceAxisMap(
	sourceSize: number,
	startInset: number,
	endInset: number,
	targetSize: number,
): Int32Array {
	const map = new Int32Array(targetSize).fill(-1);
	const start = Math.max(0, Math.min(Math.round(startInset) || 0, sourceSize));
	const end = Math.max(
		0,
		Math.min(Math.round(endInset) || 0, sourceSize - start),
	);
	const sourceCenter = sourceSize - start - end;
	const left = Math.min(start, targetSize);
	const right = Math.min(end, Math.max(0, targetSize - left));
	const destCenter = Math.max(0, targetSize - left - right);

	for (let x = 0; x < targetSize; x++) {
		if (x < left) {
			map[x] = x;
		} else if (x >= targetSize - right) {
			const offset = x - (targetSize - right);
			map[x] = sourceSize - right + offset;
		} else if (sourceCenter > 0 && destCenter > 0) {
			const offset = x - left;
			map[x] =
				start +
				Math.min(
					sourceCenter - 1,
					Math.floor((offset * sourceCenter) / destCenter),
				);
		}
	}
	return map;
}

/**
 * Stretches a packed RGBA buffer using nine-slice insets. Corners keep their
 * source size, edges stretch along one axis, and the center stretches across
 * both axes with nearest-neighbor sampling. Pixels in a stretched center with
 * no source center column/row stay transparent.
 */
export function stretchNineSlicePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	nine: SliceNineSlice,
	targetWidth: number,
	targetHeight: number,
): Uint32Array {
	const sourceWidth = Math.max(0, Math.round(width) || 0);
	const sourceHeight = Math.max(0, Math.round(height) || 0);
	const outWidth = Math.max(1, Math.round(targetWidth) || 1);
	const outHeight = Math.max(1, Math.round(targetHeight) || 1);
	const output = new Uint32Array(outWidth * outHeight);
	if (
		sourceWidth === 0 ||
		sourceHeight === 0 ||
		pixels.length < sourceWidth * sourceHeight
	) {
		return output;
	}

	const xMap = nineSliceAxisMap(
		sourceWidth,
		nine.left,
		nine.right,
		outWidth,
	);
	const yMap = nineSliceAxisMap(
		sourceHeight,
		nine.top,
		nine.bottom,
		outHeight,
	);
	for (let y = 0; y < outHeight; y++) {
		const sourceY = yMap[y]!;
		if (sourceY < 0) continue;
		const outputRow = y * outWidth;
		const sourceRow = sourceY * sourceWidth;
		for (let x = 0; x < outWidth; x++) {
			const sourceX = xMap[x]!;
			if (sourceX < 0) continue;
			output[outputRow + x] = pixels[sourceRow + sourceX]!;
		}
	}
	return output;
}

/** Shifts slices and all their keys after a canvas resize/crop. */
export function offsetSlicesForCanvas(
	slices: readonly Slice[],
	offsetX: number,
	offsetY: number,
	_newWidth?: number,
	_newHeight?: number,
): Slice[] {
	if (slices.length === 0) return [];
	return slices.map((slice) => {
		const next = cloneSlice(slice);
		next.x = slice.x + offsetX;
		next.y = slice.y + offsetY;
		if (slice.keys?.length) {
			next.keys = slice.keys.map((key) => ({
				...cloneSliceKey(key),
				x: key.x + offsetX,
				y: key.y + offsetY,
			}));
		}
		return next;
	});
}

/**
 * Rebuilds a slice's sparse key list from a geometry snapshot for every frame.
 * Consecutive identical frames collapse into no new key.
 */
export function sliceWithFrameGeometries(
	slice: Slice,
	geometries: readonly SliceGeometry[],
): Slice {
	const next = cloneSlice(slice);
	delete next.keys;
	if (geometries.length === 0) return next;
	const first = cloneSliceGeometry(geometries[0]!);
	next.x = first.x;
	next.y = first.y;
	next.width = first.width;
	next.height = first.height;
	if (first.nineSlice) next.nineSlice = first.nineSlice;
	else delete next.nineSlice;
	if (first.pivot) next.pivot = first.pivot;
	else delete next.pivot;
	const keys: SliceKey[] = [];
	let previous = first;
	for (let frame = 1; frame < geometries.length; frame++) {
		const current = geometries[frame]!;
		if (!sameSliceGeometry(previous, current)) {
			keys.push({ frame, ...cloneSliceGeometry(current) });
		}
		previous = current;
	}
	if (keys.length > 0) next.keys = keys.slice(0, MAX_SLICE_KEYS);
	return next;
}

/**
 * Remaps slice keys through a new-frame -> old-frame mapping (or null for a
 * frame with no previous geometry, which inherits the prior frame).
 */
export function remapSlicesForFrameMapping(
	slices: readonly Slice[] | undefined,
	mapping: readonly (number | null)[],
): Slice[] {
	if (!slices || slices.length === 0) return [];
	const result: Slice[] = [];
	for (const slice of slices) {
		const geometries: SliceGeometry[] = [];
		let previous = sliceGeometryAt(slice, 0);
		for (const oldIndex of mapping) {
			const geometry =
				oldIndex !== null && oldIndex !== undefined
					? sliceGeometryAt(slice, oldIndex)
					: cloneSliceGeometry(previous);
			geometries.push(geometry);
			previous = geometry;
		}
		result.push(sliceWithFrameGeometries(slice, geometries));
	}
	return result;
}
