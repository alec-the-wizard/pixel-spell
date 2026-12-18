import { normalizeHex } from "./color.js";
import type { Slice, SliceNineSlice, SlicePivot } from "./types.js";

/** Color used to draw slices that do not specify their own tint. */
export const DEFAULT_SLICE_COLOR = "#facc15";
export const MAX_SLICE_NAME = 60;
export const MAX_USER_DATA_LENGTH = 500;
export const MAX_PROJECT_SLICES = 1024;

export interface SliceRect {
	x: number;
	y: number;
	width: number;
	height: number;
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

/** Normalizes a slice tint, dropping anything that is not `#rrggbb`. */
export function normalizeSliceColor(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	return normalizeHex(value) ?? undefined;
}

export function sliceColor(slice: Pick<Slice, "color">): string {
	return slice.color ?? DEFAULT_SLICE_COLOR;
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

export function cloneSlice(slice: Slice): Slice {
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
	};
}

/**
 * Validates slice geometry against the canvas and every other slice. Returns a
 * human-readable error, or null when the rectangle is valid.
 */
export function validateSliceRect(
	slices: readonly Pick<Slice, "id" | "x" | "y" | "width" | "height">[],
	candidate: SliceRect,
	docWidth: number,
	docHeight: number,
	ignoreId?: string,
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
		candidate.x < 0 ||
		candidate.y < 0 ||
		candidate.x + candidate.width > docWidth ||
		candidate.y + candidate.height > docHeight
	) {
		return "The slice must stay inside the canvas.";
	}
	for (const other of slices) {
		if (ignoreId !== undefined && other.id === ignoreId) continue;
		if (sliceRectsOverlap(candidate, other)) {
			return "Slices cannot share any pixels with each other.";
		}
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

export function validatePivot(
	pivot: SlicePivot,
	width: number,
	height: number,
): string | null {
	if (
		!Number.isFinite(pivot.x) ||
		!Number.isFinite(pivot.y) ||
		!Number.isInteger(pivot.x) ||
		!Number.isInteger(pivot.y)
	) {
		return "Pivot coordinates must be whole numbers.";
	}
	if (pivot.x < 0 || pivot.x > width || pivot.y < 0 || pivot.y > height) {
		return "The pivot must stay inside the slice bounds.";
	}
	return null;
}

export function clampPivot(
	pivot: SlicePivot,
	width: number,
	height: number,
): SlicePivot {
	return {
		x: Math.max(0, Math.min(Math.round(pivot.x) || 0, Math.max(0, width))),
		y: Math.max(0, Math.min(Math.round(pivot.y) || 0, Math.max(0, height))),
	};
}

/** Clamps a slice's 9-slice and pivot metadata to new bounds. */
export function refitSliceMeta(
	slice: Slice,
	width: number,
	height: number,
): Slice {
	const next = cloneSlice(slice);
	next.x = slice.x;
	next.y = slice.y;
	next.width = width;
	next.height = height;
	if (slice.nineSlice) {
		next.nineSlice = clampNineSlice(slice.nineSlice, width, height);
	}
	if (slice.pivot) {
		next.pivot = clampPivot(slice.pivot, width, height);
	}
	return next;
}

export function nextSliceName(slices: readonly Pick<Slice, "name">[]): string {
	const names = new Set(slices.map((slice) => slice.name.toLowerCase()));
	let index = 1;
	while (names.has(`slice ${index}`)) index++;
	return `Slice ${index}`;
}

/** Returns the slice containing the pixel at (x, y), if any. */
export function sliceAtPoint(
	slices: readonly Slice[] | undefined,
	x: number,
	y: number,
): Slice | null {
	if (!slices) return null;
	for (let index = slices.length - 1; index >= 0; index--) {
		const slice = slices[index]!;
		if (
			x >= slice.x &&
			y >= slice.y &&
			x < slice.x + slice.width &&
			y < slice.y + slice.height
		) {
			return slice;
		}
	}
	return null;
}

/** Builds a slice from untrusted stored metadata, returning null if invalid. */
export function parseStoredSlice(
	raw: unknown,
	docWidth: number,
	docHeight: number,
): Slice | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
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
	if (
		validateSliceRect([], rect, docWidth, docHeight) !== null
	) {
		return null;
	}
	const rawName = typeof entry.name === "string" ? entry.name.trim() : "";
	const slice: Slice = {
		id: typeof entry.id === "string" && entry.id ? entry.id : "",
		name: rawName ? rawName.slice(0, MAX_SLICE_NAME) : "Slice",
		...rect,
	};
	const color = normalizeSliceColor(entry.color);
	if (color) slice.color = color;
	const userData = normalizeUserData(entry.userData);
	if (userData) slice.userData = userData;

	if (entry.nineSlice && typeof entry.nineSlice === "object") {
		const nine = entry.nineSlice as Record<string, unknown>;
		const candidate: SliceNineSlice = {
			left: Number(nine.left),
			top: Number(nine.top),
			right: Number(nine.right),
			bottom: Number(nine.bottom),
		};
		if (validateNineSlice(candidate, rect.width, rect.height) === null) {
			slice.nineSlice = candidate;
		}
	}
	if (entry.pivot && typeof entry.pivot === "object") {
		const pivot = entry.pivot as Record<string, unknown>;
		const candidate: SlicePivot = {
			x: Number(pivot.x),
			y: Number(pivot.y),
		};
		if (validatePivot(candidate, rect.width, rect.height) === null) {
			slice.pivot = candidate;
		}
	}
	return slice;
}

/** Rescales slices when the canvas is scaled, keeping them disjoint. */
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
	const result: Slice[] = [];
	for (const slice of slices) {
		const left = Math.max(
			0,
			Math.min(newWidth - 1, Math.round(slice.x * scaleX)),
		);
		const right = Math.max(
			left + 1,
			Math.min(newWidth, Math.round((slice.x + slice.width) * scaleX)),
		);
		const top = Math.max(
			0,
			Math.min(newHeight - 1, Math.round(slice.y * scaleY)),
		);
		const bottom = Math.max(
			top + 1,
			Math.min(newHeight, Math.round((slice.y + slice.height) * scaleY)),
		);
		const candidate = refitSliceMeta(
			{ ...slice, x: left, y: top },
			right - left,
			bottom - top,
		);
		if (
			validateSliceRect(
				result,
				candidate,
				newWidth,
				newHeight,
			) === null
		) {
			result.push(candidate);
		}
	}
	return result;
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

/** Shifts and clips slices after a canvas resize/crop. */
export function offsetSlicesForCanvas(
	slices: readonly Slice[],
	offsetX: number,
	offsetY: number,
	newWidth: number,
	newHeight: number,
): Slice[] {
	if (slices.length === 0) return [];
	const result: Slice[] = [];
	for (const slice of slices) {
		const left = Math.max(0, slice.x + offsetX);
		const top = Math.max(0, slice.y + offsetY);
		const right = Math.min(newWidth, slice.x + offsetX + slice.width);
		const bottom = Math.min(newHeight, slice.y + offsetY + slice.height);
		if (right <= left || bottom <= top) continue;
		const candidate = refitSliceMeta(
			{ ...slice, x: left, y: top },
			right - left,
			bottom - top,
		);
		if (
			validateSliceRect(
				result,
				candidate,
				newWidth,
				newHeight,
			) === null
		) {
			result.push(candidate);
		}
	}
	return result;
}
