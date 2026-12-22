import type { PixelBounds } from "./canvas.js";
import type { Cel, Layer, PixelDoc } from "./types.js";

/** Largest cel buffer edge accepted by the editor and project parser. */
export const MAX_CEL_DIMENSION = 8192;
/** Cel offsets match Aseprite's signed 16-bit cel position range. */
export const MIN_CEL_OFFSET = -32768;
export const MAX_CEL_OFFSET = 32767;
/** Upper bound for a single cel's pixel storage. */
export const MAX_CEL_PIXELS = 64 * 1024 * 1024;

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

/** Clamps a cel offset to the portable signed-16-bit coordinate range. */
export function normalizeCelOffset(value: number, fallback = 0): number {
	if (!Number.isFinite(value)) return fallback;
	return clamp(Math.round(value), MIN_CEL_OFFSET, MAX_CEL_OFFSET);
}

/** Clamps a cel width/height and guarantees a valid buffer size. */
export function normalizeCelDimension(value: number, fallback = 1): number {
	if (!Number.isFinite(value)) return fallback;
	return clamp(Math.round(value), 1, MAX_CEL_DIMENSION);
}

/** Validates and normalizes a cel rectangle. */
export function normalizeCelBounds(
	patch: Partial<PixelBounds>,
	fallback: PixelBounds = { x: 0, y: 0, width: 1, height: 1 },
): PixelBounds {
	const width = normalizeCelDimension(
		patch.width ?? fallback.width,
		fallback.width,
	);
	const height = normalizeCelDimension(
		patch.height ?? fallback.height,
		fallback.height,
	);
	const x = normalizeCelOffset(patch.x ?? fallback.x, fallback.x);
	const y = normalizeCelOffset(patch.y ?? fallback.y, fallback.y);
	return { x, y, width, height };
}

function fitPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
): Uint32Array {
	const length = width * height;
	if (pixels.length === length && pixels.buffer instanceof ArrayBuffer) {
		return pixels;
	}
	const fitted = new Uint32Array(length);
	fitted.set(pixels.subarray(0, Math.min(length, pixels.length)));
	return fitted;
}

/** Creates a cel owning the provided pixel buffer (or a fitted copy). */
export function createCel(
	pixels: Uint32Array,
	width: number,
	height: number,
	x = 0,
	y = 0,
	linkSetId?: string,
): Cel {
	const w = normalizeCelDimension(width);
	const h = normalizeCelDimension(height);
	return {
		pixels: fitPixels(pixels, w, h),
		width: w,
		height: h,
		x: normalizeCelOffset(x),
		y: normalizeCelOffset(y),
		...(linkSetId ? { linkSetId } : {}),
	};
}

/** Creates a transparent cel covering the whole document canvas. */
export function createCanvasCel(
	docWidth: number,
	docHeight: number,
	x = 0,
	y = 0,
	linkSetId?: string,
): Cel {
	return createCel(
		new Uint32Array(docWidth * docHeight),
		docWidth,
		docHeight,
		x,
		y,
		linkSetId,
	);
}

/** Deep-clones one cel, preserving its bounds and explicit link identity. */
export function cloneCel(
	cel: Cel,
	linkSetOverride?: string | null,
): Cel {
	const linkSetId =
		linkSetOverride === undefined ? cel.linkSetId : linkSetOverride ?? undefined;
	return {
		pixels: new Uint32Array(cel.pixels),
		width: cel.width,
		height: cel.height,
		x: cel.x,
		y: cel.y,
		...(linkSetId ? { linkSetId } : {}),
	};
}

/** Copies a cel snapshot into another cel object in place (preserving links). */
export function copyCelInto(
	target: Cel,
	source: Cel,
	options: { keepLinkSetId?: boolean } = {},
): void {
	target.pixels = new Uint32Array(source.pixels);
	target.width = source.width;
	target.height = source.height;
	target.x = source.x;
	target.y = source.y;
	if (options.keepLinkSetId !== true) {
		if (source.linkSetId) target.linkSetId = source.linkSetId;
		else delete target.linkSetId;
	}
}

/** Makes `target` a full-canvas cel; takes ownership of `pixels`. */
export function setCelFullCanvas(
	target: Cel,
	pixels: Uint32Array,
	docWidth: number,
	docHeight: number,
): void {
	target.pixels =
		pixels.length === docWidth * docHeight
			? pixels
			: fitPixels(pixels, docWidth, docHeight);
	target.width = docWidth;
	target.height = docHeight;
	target.x = 0;
	target.y = 0;
}

/** Returns the pixel under a document coordinate, or 0 outside the cel. */
export function celPixelAt(cel: Cel, x: number, y: number): number {
	const localX = x - cel.x;
	const localY = y - cel.y;
	if (
		localX < 0 ||
		localY < 0 ||
		localX >= cel.width ||
		localY >= cel.height
	) {
		return 0;
	}
	return cel.pixels[localY * cel.width + localX] ?? 0;
}

/** Writes a pixel at a document coordinate when it falls inside the cel. */
export function setCelPixelAt(
	cel: Cel,
	x: number,
	y: number,
	value: number,
): boolean {
	const localX = x - cel.x;
	const localY = y - cel.y;
	if (
		localX < 0 ||
		localY < 0 ||
		localX >= cel.width ||
		localY >= cel.height
	) {
		return false;
	}
	cel.pixels[localY * cel.width + localX] = value;
	return true;
}

/** Copies a cel into a full-canvas pixel buffer, clipping to the canvas. */
export function celToCanvas(
	cel: Cel,
	docWidth: number,
	docHeight: number,
	target?: Uint32Array,
): Uint32Array {
	const output =
		target && target.length === docWidth * docHeight
			? target
			: new Uint32Array(docWidth * docHeight);
	output.fill(0);
	const x0 = Math.max(0, cel.x);
	const y0 = Math.max(0, cel.y);
	const x1 = Math.min(docWidth, cel.x + cel.width);
	const y1 = Math.min(docHeight, cel.y + cel.height);
	if (x1 <= x0 || y1 <= y0) return output;
	const width = x1 - x0;
	for (let y = y0; y < y1; y++) {
		const sourceStart = (y - cel.y) * cel.width + (x0 - cel.x);
		output.set(
			cel.pixels.subarray(sourceStart, sourceStart + width),
			y * docWidth + x0,
		);
	}
	return output;
}

/** Finds the tight non-transparent bounds inside a rectangle of pixels. */
function opaqueBoundsInRect(
	pixels: Uint32Array,
	width: number,
	height: number,
	rectX: number,
	rectY: number,
	rectWidth: number,
	rectHeight: number,
): PixelBounds | null {
	const x0 = Math.max(0, rectX);
	const y0 = Math.max(0, rectY);
	const x1 = Math.min(width, rectX + rectWidth);
	const y1 = Math.min(height, rectY + rectHeight);
	if (x1 <= x0 || y1 <= y0) return null;
	let minX = x1;
	let minY = y1;
	let maxX = x0 - 1;
	let maxY = y0 - 1;
	for (let y = y0; y < y1; y++) {
		const row = y * width;
		for (let x = x0; x < x1; x++) {
			if ((pixels[row + x]! >>> 24) === 0) continue;
			if (x < minX) minX = x;
			if (x > maxX) maxX = x;
			if (y < minY) minY = y;
			if (y > maxY) maxY = y;
		}
	}
	if (maxX < minX || maxY < minY) return null;
	return {
		x: minX,
		y: minY,
		width: maxX - minX + 1,
		height: maxY - minY + 1,
	};
}

/** Tight non-transparent bounds of a cel in document coordinates. */
export function celContentBounds(cel: Cel): PixelBounds | null {
	const local = opaqueBoundsInRect(
		cel.pixels,
		cel.width,
		cel.height,
		0,
		0,
		cel.width,
		cel.height,
	);
	if (!local) return null;
	return {
		x: cel.x + local.x,
		y: cel.y + local.y,
		width: local.width,
		height: local.height,
	};
}

/** Tight non-transparent bounds of a cel clipped to the document canvas. */
export function celContentBoundsInCanvas(
	cel: Cel,
	docWidth: number,
	docHeight: number,
): PixelBounds | null {
	const local = opaqueBoundsInRect(
		cel.pixels,
		cel.width,
		cel.height,
		-cel.x,
		-cel.y,
		docWidth,
		docHeight,
	);
	if (!local) return null;
	return {
		x: cel.x + local.x,
		y: cel.y + local.y,
		width: local.width,
		height: local.height,
	};
}

/** Crops a rectangle out of a full-canvas buffer into a cel. */
export function cropCanvasToCel(
	pixels: Uint32Array,
	width: number,
	height: number,
	rect: PixelBounds,
	options: {
		trim?: boolean;
		keepEmpty?: boolean;
		linkSetId?: string;
	} = {},
): Cel | null {
	const normalized = normalizeCelBounds(rect);
	const x0 = Math.max(0, normalized.x);
	const y0 = Math.max(0, normalized.y);
	const x1 = Math.min(width, normalized.x + normalized.width);
	const y1 = Math.min(height, normalized.y + normalized.height);
	const regionPixels = new Uint32Array(normalized.width * normalized.height);
	if (x1 > x0 && y1 > y0) {
		const copyWidth = x1 - x0;
		for (let y = y0; y < y1; y++) {
			const sourceStart = y * width + x0;
			const targetStart =
				(y - normalized.y) * normalized.width + (x0 - normalized.x);
			regionPixels.set(
				pixels.subarray(sourceStart, sourceStart + copyWidth),
				targetStart,
			);
		}
	}
	if (!options.trim) {
		const cel = createCel(
			regionPixels,
			normalized.width,
			normalized.height,
			normalized.x,
			normalized.y,
			options.linkSetId,
		);
		return cel;
	}
	const bounds = opaqueBoundsInRect(
		regionPixels,
		normalized.width,
		normalized.height,
		0,
		0,
		normalized.width,
		normalized.height,
	);
	if (!bounds) {
		if (!options.keepEmpty) return null;
		return createCel(
			new Uint32Array(1),
			1,
			1,
			normalized.x,
			normalized.y,
			options.linkSetId,
		);
	}
	const cropped = new Uint32Array(bounds.width * bounds.height);
	for (let y = 0; y < bounds.height; y++) {
		const sourceStart = (bounds.y + y) * normalized.width + bounds.x;
		cropped.set(
			regionPixels.subarray(sourceStart, sourceStart + bounds.width),
			y * bounds.width,
		);
	}
	return createCel(
		cropped,
		bounds.width,
		bounds.height,
		normalized.x + bounds.x,
		normalized.y + bounds.y,
		options.linkSetId,
	);
}

/** Builds a cel from a full-canvas pixel buffer. */
export function celFromCanvas(
	pixels: Uint32Array,
	docWidth: number,
	docHeight: number,
	options: {
		trim?: boolean;
		keepEmpty?: boolean;
		linkSetId?: string;
	} = {},
): Cel | null {
	return cropCanvasToCel(
		pixels,
		docWidth,
		docHeight,
		{ x: 0, y: 0, width: docWidth, height: docHeight },
		options,
	);
}

/**
 * Replaces a cel's contents with a full-canvas buffer. With `trim`, the cel
 * is tightened to its opaque bounds so offset/sparse geometry is preserved.
 */
export function writeCelFromCanvas(
	cel: Cel,
	pixels: Uint32Array,
	docWidth: number,
	docHeight: number,
	options: { trim?: boolean; keepEmpty?: boolean } = {},
): void {
	if (!options.trim) {
		setCelFullCanvas(cel, pixels, docWidth, docHeight);
		return;
	}
	const next = celFromCanvas(pixels, docWidth, docHeight, {
		trim: true,
		keepEmpty: options.keepEmpty !== false,
	});
	if (!next) {
		cel.pixels = new Uint32Array(1);
		cel.width = 1;
		cel.height = 1;
		cel.x = 0;
		cel.y = 0;
		return;
	}
	cel.pixels = next.pixels;
	cel.width = next.width;
	cel.height = next.height;
	cel.x = next.x;
	cel.y = next.y;
}

/** Replaces a cel from a new cel object while keeping its link identity. */
export function replaceCel(
	layer: Layer,
	previous: Cel | null,
	next: Cel | null,
): void {
	for (let index = 0; index < layer.cels.length; index++) {
		if (layer.cels[index] === previous) layer.cels[index] = next;
	}
}

/** Returns the frame indices on a layer that share one cel object. */
export function celFrames(layer: Layer, target: Cel | null): number[] {
	if (!target) return [];
	const frames: number[] = [];
	layer.cels.forEach((cel, index) => {
		if (cel === target) frames.push(index);
	});
	return frames;
}

/** Returns the frame indices belonging to a cel's explicit link set. */
export function celLinkFrames(layer: Layer, linkSetId: string): number[] {
	const frames: number[] = [];
	layer.cels.forEach((cel, index) => {
		if (cel?.linkSetId === linkSetId) frames.push(index);
	});
	return frames;
}

/** True when the cel's link set id is shared by at least two frames. */
export function isCelLinked(layer: Layer, cel: Cel | null): boolean {
	if (!cel) return false;
	const frames = celFrames(layer, cel);
	if (frames.length > 1) return true;
	if (!cel.linkSetId) return false;
	let count = 0;
	for (const item of layer.cels) {
		if (item?.linkSetId === cel.linkSetId) count++;
		if (count > 1) return true;
	}
	return false;
}

/** Resizes or repositions a cel preserving the document-space overlap. */
export function resizeCelBounds(cel: Cel, bounds: Partial<PixelBounds>): Cel {
	const next = normalizeCelBounds(bounds, {
		x: cel.x,
		y: cel.y,
		width: cel.width,
		height: cel.height,
	});
	const pixels = new Uint32Array(next.width * next.height);
	const srcX0 = Math.max(cel.x, next.x);
	const srcY0 = Math.max(cel.y, next.y);
	const srcX1 = Math.min(cel.x + cel.width, next.x + next.width);
	const srcY1 = Math.min(cel.y + cel.height, next.y + next.height);
	if (srcX1 > srcX0 && srcY1 > srcY0) {
		const width = srcX1 - srcX0;
		for (let y = srcY0; y < srcY1; y++) {
			const sourceStart = (y - cel.y) * cel.width + (srcX0 - cel.x);
			const targetStart = (y - next.y) * next.width + (srcX0 - next.x);
			pixels.set(
				cel.pixels.subarray(sourceStart, sourceStart + width),
				targetStart,
			);
		}
	}
	return {
		pixels,
		width: next.width,
		height: next.height,
		x: next.x,
		y: next.y,
		...(cel.linkSetId ? { linkSetId: cel.linkSetId } : {}),
	};
}

/** Shifts a cel's offset without reallocating its pixel buffer. */
export function shiftCel(cel: Cel, dx: number, dy: number): Cel {
	const copy = cloneCel(cel, null);
	copy.x = normalizeCelOffset(cel.x + dx);
	copy.y = normalizeCelOffset(cel.y + dy);
	return copy;
}

/** Duplicates a cel with independent pixels, shifted by a pixel offset. */
export function duplicateCelWithOffset(
	cel: Cel,
	dx: number,
	dy: number,
): Cel {
	return shiftCel(cel, dx, dy);
}

/**
 * Scales a sparse cel with nearest-neighbor sampling in document space. The
 * cel rectangle scales with the canvas while off-canvas content is retained up
 * to the portable offset range.
 */
export function scaleCelToCanvas(
	cel: Cel,
	oldWidth: number,
	oldHeight: number,
	newWidth: number,
	newHeight: number,
): Cel {
	if (
		oldWidth <= 0 ||
		oldHeight <= 0 ||
		newWidth <= 0 ||
		newHeight <= 0
	) {
		return createCel(new Uint32Array(1), 1, 1, 0, 0, cel.linkSetId);
	}
	const scaleX = newWidth / oldWidth;
	const scaleY = newHeight / oldHeight;
	const x0 = Math.floor(cel.x * scaleX);
	const y0 = Math.floor(cel.y * scaleY);
	const x1 = Math.ceil((cel.x + cel.width) * scaleX);
	const y1 = Math.ceil((cel.y + cel.height) * scaleY);
	const width = Math.max(1, x1 - x0);
	const height = Math.max(1, y1 - y0);
	const pixels = new Uint32Array(width * height);
	for (let y = 0; y < height; y++) {
		const docY = y0 + y;
		const sourceY = Math.floor((docY * oldHeight) / newHeight);
		if (sourceY < cel.y || sourceY >= cel.y + cel.height) continue;
		const sourceRow = (sourceY - cel.y) * cel.width;
		const targetRow = y * width;
		for (let x = 0; x < width; x++) {
			const docX = x0 + x;
			const sourceX = Math.floor((docX * oldWidth) / newWidth);
			if (sourceX < cel.x || sourceX >= cel.x + cel.width) continue;
			pixels[targetRow + x] =
				cel.pixels[sourceRow + (sourceX - cel.x)] ?? 0;
		}
	}
	return createCel(
		pixels,
		width,
		height,
		x0,
		y0,
		cel.linkSetId,
	);
}

/**
 * Applies canvas resize/crop offsets to a cel, clipping it to the new canvas
 * bounds. Returns null when the cel no longer intersects the canvas.
 */
export function resizeCelToCanvas(
	cel: Cel,
	oldWidth: number,
	oldHeight: number,
	newWidth: number,
	newHeight: number,
	offsetX: number,
	offsetY: number,
): Cel | null {
	const nextX = cel.x + offsetX;
	const nextY = cel.y + offsetY;
	const x0 = Math.max(0, nextX);
	const y0 = Math.max(0, nextY);
	const x1 = Math.min(newWidth, nextX + cel.width);
	const y1 = Math.min(newHeight, nextY + cel.height);
	if (x1 <= x0 || y1 <= y0) return null;
	const width = x1 - x0;
	const height = y1 - y0;
	const pixels = new Uint32Array(width * height);
	for (let y = 0; y < height; y++) {
		const sourceStart =
			(y0 + y - cel.y) * cel.width + (x0 - cel.x);
		pixels.set(
			cel.pixels.subarray(sourceStart, sourceStart + width),
			y * width,
		);
	}
	return createCel(
		pixels,
		width,
		height,
		x0,
		y0,
		cel.linkSetId,
	);
}

/** Returns true when a cel has no pixels with non-zero alpha. */
export function isCelEmpty(cel: Cel): boolean {
	for (let index = 0; index < cel.pixels.length; index++) {
		if ((cel.pixels[index]! >>> 24) !== 0) return false;
	}
	return true;
}

/** Deterministic color used to mark an explicit link set in the timeline. */
export function linkSetColor(linkSetId: string): string {
	let hash = 0;
	for (let index = 0; index < linkSetId.length; index++) {
		hash = (hash * 31 + linkSetId.charCodeAt(index)) >>> 0;
	}
	const hue = hash % 360;
	return `hsl(${hue} 70% 55%)`;
}

/** Total bytes used by distinct cel buffers in a document. */
export function celDocumentBytes(doc: PixelDoc): number {
	const seen = new Set<Uint32Array>();
	let bytes = 0;
	for (const layer of doc.layers) {
		for (const cel of layer.cels) {
			if (!cel || seen.has(cel.pixels)) continue;
			seen.add(cel.pixels);
			bytes += cel.pixels.byteLength;
		}
	}
	return bytes;
}
