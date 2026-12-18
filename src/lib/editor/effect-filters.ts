/**
 * Pure pixel filters for the additional Pixelorama-style non-destructive
 * effects (transform, blur, procedural and color layers).
 *
 * Every helper returns a new buffer and never mutates its input. Pixels use
 * the editor's packed little-endian RGBA format. Alpha is preserved unless an
 * effect explicitly changes it.
 */

import {
	hexToRgb,
	hsvToRgb,
	normalizeHex,
	packColor,
	rgbToHsv,
	type Rgb,
} from "./color.js";
import { BAYER_THRESHOLDS } from "./dither.js";
import {
	buildGradientLut,
	normalizeGradientSpace,
	normalizeGradientStops,
	type GradientMapSpace,
} from "./gradient-map.js";
import { createPaletteMatcher } from "./indexed.js";
import type {
	ColorCurveKey,
	ColorCurves,
	CurvePoint,
	GaussianBlurType,
	GradientStop,
} from "./types.js";

export const MAX_SCALE = 100;
export const MIN_SCALE = 0.05;
export const MAX_CORNER_COORD = 3;
export const MIN_CORNER_COORD = -2;
export const MAX_ISO_ORIGIN = 2048;
export const MAX_ISO_STEP = 16;
export const MAX_ISO_DEADZONE = 16;
export const MAX_KERNEL_VALUE = 100;
export const MAX_BLUR_AMOUNT = 64;
export const MAX_BLUR_RADIUS = 100;
export const MAX_BLUR_DIRECTION = 10;
export const MAX_PIXEL_SIZE = 64;
export const MAX_POSTERIZE_COLORS = 255;
export const MAX_POSTERIZE_DITHER = 0.5;
export const MAX_CURVE_POINTS = 16;
export const MAX_INDEX_MAP_DIMENSION = 512;

export const COLOR_CURVE_KEYS: ColorCurveKey[] = [
	"rgb",
	"red",
	"green",
	"blue",
	"alpha",
	"hue",
	"sat",
	"value",
];

export const COLOR_CURVE_LABELS: Record<ColorCurveKey, string> = {
	rgb: "RGB master",
	red: "Red",
	green: "Green",
	blue: "Blue",
	alpha: "Alpha",
	hue: "Hue",
	sat: "Saturation",
	value: "Value",
};

function clamp(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
	return clamp(value, 0, 1);
}

function clamp255(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

function packRgba(r: number, g: number, b: number, a: number): number {
	return (
		((clamp255(a) << 24) |
			(clamp255(b) << 16) |
			(clamp255(g) << 8) |
			clamp255(r)) >>>
		0
	);
}

/**
 * Restricts a filter result to an optional selection mask. Pixels outside the
 * mask are restored from the original buffer. Returns the result unchanged
 * when no mask is active or nothing needed restoring.
 */
export function maskEffectResult(
	original: Uint32Array,
	result: Uint32Array,
	mask: Uint8Array | null | undefined,
): Uint32Array {
	if (!mask || mask.length < original.length) return result;
	if (result === original) return result;
	let output: Uint32Array | null = null;
	const count = Math.min(original.length, result.length);
	for (let index = 0; index < count; index++) {
		if (!mask[index] && result[index] !== original[index]) {
			if (!output) output = new Uint32Array(result);
			output[index] = original[index]!;
		}
	}
	return output ?? result;
}

function positiveMod(value: number, modulus: number): number {
	const result = value % modulus;
	return result < 0 ? result + modulus : result;
}

function positiveFract(value: number): number {
	return value - Math.floor(value);
}

function alphaOf(value: number): number {
	return value >>> 24;
}

function rgbOf(value: number): Rgb {
	return {
		r: value & 0xff,
		g: (value >>> 8) & 0xff,
		b: (value >>> 16) & 0xff,
	};
}

function srgbToLinearChannel(channel: number): number {
	const value = clamp(channel, 0, 1);
	return value < 0.04045
		? value / 12.92
		: ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgbChannel(channel: number): number {
	const value = Math.max(0, Math.min(1, channel));
	return value <= 0.0031308
		? value * 12.92
		: 1.055 * value ** (1 / 2.4) - 0.055;
}

// ---------------------------------------------------------------------------
// Color curves helpers
// ---------------------------------------------------------------------------

export function createIdentityCurve(): CurvePoint[] {
	return [
		{ x: 0, y: 0 },
		{ x: 1, y: 1 },
	];
}

export function defaultColorCurves(): ColorCurves {
	return {
		rgb: createIdentityCurve(),
		red: createIdentityCurve(),
		green: createIdentityCurve(),
		blue: createIdentityCurve(),
		alpha: createIdentityCurve(),
		hue: createIdentityCurve(),
		sat: createIdentityCurve(),
		value: createIdentityCurve(),
	};
}

export function normalizeColorCurve(value: unknown): CurvePoint[] {
	if (!Array.isArray(value)) return createIdentityCurve();
	const points: CurvePoint[] = [];
	for (const entry of value) {
		if (!entry || typeof entry !== "object") continue;
		const raw = entry as Record<string, unknown>;
		const x = typeof raw.x === "number" ? raw.x : Number(raw.x);
		const y = typeof raw.y === "number" ? raw.y : Number(raw.y);
		if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
		points.push({ x: clamp01(x), y: clamp01(y) });
		if (points.length >= MAX_CURVE_POINTS) break;
	}
	if (points.length === 0) return createIdentityCurve();
	points.sort((a, b) => a.x - b.x);
	// Coalesce duplicate x values, keeping the later point.
	const deduped: CurvePoint[] = [];
	for (const point of points) {
		const last = deduped[deduped.length - 1];
		if (last && Math.abs(last.x - point.x) < 1e-6) {
			last.y = point.y;
		} else {
			deduped.push({ ...point });
		}
	}
	if (deduped.length === 1) {
		const y = deduped[0]!.y;
		return [
			{ x: 0, y },
			{ x: 1, y },
		];
	}
	if (deduped[0]!.x > 0) {
		deduped.unshift({ x: 0, y: deduped[0]!.y });
	}
	if (deduped[deduped.length - 1]!.x < 1) {
		const last = deduped[deduped.length - 1]!;
		deduped.push({ x: 1, y: last.y });
	}
	return deduped.slice(0, MAX_CURVE_POINTS);
}

export function normalizeColorCurves(value: unknown): ColorCurves {
	const raw =
		value && typeof value === "object"
			? (value as Record<string, unknown>)
			: {};
	const curves = defaultColorCurves();
	for (const key of COLOR_CURVE_KEYS) {
		if (raw[key] !== undefined) curves[key] = normalizeColorCurve(raw[key]);
	}
	return curves;
}

export function cloneColorCurves(curves: ColorCurves): ColorCurves {
	const result = defaultColorCurves();
	for (const key of COLOR_CURVE_KEYS) {
		result[key] = (curves[key] ?? createIdentityCurve()).map((point) => ({
			x: point.x,
			y: point.y,
		}));
	}
	return result;
}

export function evaluateCurve(
	points: readonly CurvePoint[],
	x: number,
): number {
	const normalized = clamp01(x);
	if (points.length === 0) return normalized;
	if (normalized <= points[0]!.x) return clamp01(points[0]!.y);
	const last = points[points.length - 1]!;
	if (normalized >= last.x) return clamp01(last.y);
	for (let index = 0; index < points.length - 1; index++) {
		const from = points[index]!;
		const to = points[index + 1]!;
		if (normalized > to.x) continue;
		const span = to.x - from.x;
		if (span <= 0) return clamp01(to.y);
		const ratio = (normalized - from.x) / span;
		return clamp01(from.y + (to.y - from.y) * ratio);
	}
	return clamp01(last.y);
}

export function isIdentityCurve(points: readonly CurvePoint[]): boolean {
	if (points.length < 2) return false;
	const first = points[0]!;
	const last = points[points.length - 1]!;
	if (Math.abs(first.x) > 1e-6 || Math.abs(first.y) > 1e-6) return false;
	if (Math.abs(last.x - 1) > 1e-6 || Math.abs(last.y - 1) > 1e-6) return false;
	for (const point of points) {
		if (Math.abs(point.y - point.x) > 1e-6) return false;
	}
	return true;
}

function buildCurveLut(points: readonly CurvePoint[]): Float32Array {
	const lut = new Float32Array(256);
	for (let index = 0; index < 256; index++) {
		lut[index] = evaluateCurve(points, index / 255);
	}
	return lut;
}

function sampleCurveLut(lut: Float32Array, value: number): number {
	const scaled = clamp(value, 0, 1) * 255;
	const index = Math.round(scaled);
	return lut[index < 0 ? 0 : index > 255 ? 255 : index]!;
}

// ---------------------------------------------------------------------------
// Offset & Scale
// ---------------------------------------------------------------------------

export interface OffsetScaleOptions {
	offsetX: number;
	offsetY: number;
	scale: number;
	wrapAround: boolean;
}

export function offsetScalePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: OffsetScaleOptions,
): Uint32Array {
	const result = new Uint32Array(pixels.length);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const scale = clamp(options.scale, MIN_SCALE, MAX_SCALE);
	const offsetX = Math.round(options.offsetX);
	const offsetY = Math.round(options.offsetY);
	const wrap = options.wrapAround === true;

	for (let y = 0; y < height; y++) {
		const v = (y + 0.5 - offsetY) / height;
		let zoomedV = (v - 0.5) / scale + 0.5;
		if (wrap) zoomedV = positiveFract(zoomedV);
		if (zoomedV < 0 || zoomedV >= 1) continue;
		const sy = Math.min(height - 1, Math.floor(zoomedV * height));
		for (let x = 0; x < width; x++) {
			const u = (x + 0.5 - offsetX) / width;
			let zoomedU = (u - 0.5) / scale + 0.5;
			if (wrap) zoomedU = positiveFract(zoomedU);
			if (zoomedU < 0 || zoomedU >= 1) continue;
			const sx = Math.min(width - 1, Math.floor(zoomedU * width));
			result[y * width + x] = pixels[sy * width + sx]!;
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Corner Pin
// ---------------------------------------------------------------------------

export interface CornerPinOptions {
	topLeftX: number;
	topLeftY: number;
	topRightX: number;
	topRightY: number;
	bottomLeftX: number;
	bottomLeftY: number;
	bottomRightX: number;
	bottomRightY: number;
}

interface Point2 {
	x: number;
	y: number;
}

function cross2(a: Point2, b: Point2): number {
	return a.x * b.y - a.y * b.x;
}

function sub2(a: Point2, b: Point2): Point2 {
	return { x: a.x - b.x, y: a.y - b.y };
}

function add2(a: Point2, b: Point2): Point2 {
	return { x: a.x + b.x, y: a.y + b.y };
}

function scale2(a: Point2, factor: number): Point2 {
	return { x: a.x * factor, y: a.y * factor };
}

/** Solves the bilinear map for the source coordinate that lands on `p`. */
function inverseDeform(
	p: Point2,
	tl: Point2,
	tr: Point2,
	bl: Point2,
	br: Point2,
): Point2 | null {
	const a = cross2(sub2(tr, tl), sub2(bl, tl));
	const bVec: Point2 = sub2(tr, tl);
	const cVec: Point2 = sub2(bl, tl);
	const dVec: Point2 = sub2(add2(sub2(tl, tr), br), bl);
	const q: Point2 = sub2(p, tl);
	const BxC = cross2(bVec, cVec);
	const DxC = cross2(dVec, cVec);

	const quadraticA = cross2(cVec, dVec);
	const quadraticB = cross2(cVec, bVec) - cross2(q, dVec);
	const quadraticC = -cross2(q, bVec);

	const solveX = (y: number): number | null => {
		const denominator = BxC + y * DxC;
		if (Math.abs(denominator) < 1e-6) return null;
		return cross2(q, cVec) / denominator;
	};

	if (Math.abs(quadraticA) < 0.001) {
		if (Math.abs(quadraticB) < 0.001) return null;
		const y = -quadraticC / quadraticB;
		const x = solveX(y);
		if (x === null) return null;
		return { x, y };
	}

	const discriminant =
		quadraticB * quadraticB - 4 * quadraticA * quadraticC;
	if (discriminant < 0) return null;
	const root = Math.sqrt(discriminant);
	const y0 = (-quadraticB + root) / (2 * quadraticA);
	const y1 = (-quadraticB - root) / (2 * quadraticA);
	let y: number;
	if (y0 >= 0 && y0 <= 1) y = y0;
	else if (y1 >= 0 && y1 <= 1) y = y1;
	else return null;

	const x = solveX(y);
	if (x === null) return null;
	return { x, y };
}

export function cornerPinPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: CornerPinOptions,
): Uint32Array {
	const result = new Uint32Array(pixels.length);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const tl: Point2 = { x: options.topLeftX, y: options.topLeftY };
	const tr: Point2 = { x: options.topRightX, y: options.topRightY };
	const bl: Point2 = { x: options.bottomLeftX, y: options.bottomLeftY };
	const br: Point2 = { x: options.bottomRightX, y: options.bottomRightY };
	// Avoid the degenerate all-zero corner solution.
	if (Math.abs(cross2(sub2(tr, tl), sub2(bl, tl))) < 1e-6) {
		const span =
			Math.abs(tr.x - tl.x) +
			Math.abs(bl.y - tl.y) +
			Math.abs(br.x - tl.x) +
			Math.abs(br.y - tl.y);
		if (span < 1e-6) return result;
	}
	for (let y = 0; y < height; y++) {
		const v = (y + 0.5) / height;
		for (let x = 0; x < width; x++) {
			const u = (x + 0.5) / width;
			const source = inverseDeform({ x: u, y: v }, tl, tr, bl, br);
			if (!source) continue;
			if (
				source.x < 0 ||
				source.x > 1 ||
				source.y < 0 ||
				source.y > 1
			) {
				continue;
			}
			const sx = Math.min(width - 1, Math.floor(source.x * width));
			const sy = Math.min(height - 1, Math.floor(source.y * height));
			result[y * width + x] = pixels[sy * width + sx]!;
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Flat to Isometric
// ---------------------------------------------------------------------------

export interface FlatToIsometricOptions {
	origin: number;
	isoStep: number;
	deadzone: number;
}

export function flatToIsometricPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: FlatToIsometricOptions,
): Uint32Array {
	const result = new Uint32Array(pixels.length);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const isoStep = clamp(Math.round(options.isoStep), 0, MAX_ISO_STEP);
	if (isoStep === 0) {
		result.set(pixels);
		return result;
	}
	const originNorm = options.origin / width;
	const deadNorm = Math.max(0, options.deadzone) / width;
	const ratio = width / height;

	for (let y = 0; y < height; y++) {
		const v = (y + 0.5) / height;
		for (let x = 0; x < width; x++) {
			const u = (x + 0.5) / width;
			const dist = Math.abs(u - originNorm);
			const shifted = Math.max(0, dist - deadNorm);
			const sourceV = v + (shifted / isoStep) * ratio;
			if (sourceV < 0 || sourceV >= 1) continue;
			const sx = Math.min(width - 1, Math.floor(u * width));
			const sy = Math.min(height - 1, Math.floor(sourceV * height));
			result[y * width + x] = pixels[sy * width + sx]!;
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Convolution Matrix
// ---------------------------------------------------------------------------

export interface ConvolutionMatrixOptions {
	kernel: readonly number[];
	normalization: number;
}

export function convolutionMatrixPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: ConvolutionMatrixOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const kernel =
		options.kernel.length >= 9 ? options.kernel.slice(0, 9) : null;
	if (!kernel) return result;
	const normalization =
		Math.abs(options.normalization) < 1e-6
			? 1
			: options.normalization;

	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const index = y * width + x;
			const original = pixels[index]!;
			const alpha = alphaOf(original);
			if (alpha === 0) {
				result[index] = 0;
				continue;
			}
			let sumR = 0;
			let sumG = 0;
			let sumB = 0;
			let k = 0;
			for (let dy = -1; dy <= 1; dy++) {
				const sy = Math.max(0, Math.min(height - 1, y + dy));
				for (let dx = -1; dx <= 1; dx++) {
					const sx = Math.max(0, Math.min(width - 1, x + dx));
					const weight = kernel[k++]!;
					if (weight !== 0) {
						const sample = pixels[sy * width + sx]!;
						sumR += (sample & 0xff) * weight;
						sumG += ((sample >>> 8) & 0xff) * weight;
						sumB += ((sample >>> 16) & 0xff) * weight;
					}
				}
			}
			result[index] = packRgba(
				sumR / normalization,
				sumG / normalization,
				sumB / normalization,
				alpha,
			);
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Invert Colors / Desaturate / Luma
// ---------------------------------------------------------------------------

export interface InvertColorsOptions {
	red: boolean;
	green: boolean;
	blue: boolean;
	alpha: boolean;
}

export function invertColorsPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: InvertColorsOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const r = value & 0xff;
		const g = (value >>> 8) & 0xff;
		const b = (value >>> 16) & 0xff;
		const a = value >>> 24;
		const nextR = options.red ? 255 - r : r;
		const nextG = options.green ? 255 - g : g;
		const nextB = options.blue ? 255 - b : b;
		const nextA = options.alpha ? 255 - a : a;
		result[index] = nextA === 0 ? 0 : packRgba(nextR, nextG, nextB, nextA);
	}
	return result;
}

export interface DesaturateOptions {
	red: boolean;
	green: boolean;
	blue: boolean;
	alpha: boolean;
}

export function desaturatePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: DesaturateOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0 && !options.alpha) {
			result[index] = 0;
			continue;
		}
		const r = srgbToLinearChannel((value & 0xff) / 255);
		const g = srgbToLinearChannel(((value >>> 8) & 0xff) / 255);
		const b = srgbToLinearChannel(((value >>> 16) & 0xff) / 255);
		const lum = 0.21264935 * r + 0.71516913 * g + 0.07218152 * b;
		const dr = linearToSrgbChannel(options.red ? lum : r);
		const dg = linearToSrgbChannel(options.green ? lum : g);
		const db = linearToSrgbChannel(options.blue ? lum : b);
		const nextAlpha = options.alpha
			? linearToSrgbChannel(lum)
			: alpha / 255;
		const alphaByte = Math.round(clamp01(nextAlpha) * 255);
		result[index] =
			alphaByte === 0
				? 0
				: packRgba(dr * 255, dg * 255, db * 255, alphaByte);
	}
	return result;
}

export function lumaPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0) {
			result[index] = 0;
			continue;
		}
		const r = value & 0xff;
		const g = (value >>> 8) & 0xff;
		const b = (value >>> 16) & 0xff;
		const gray = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
		result[index] = packRgba(gray, gray, gray, alpha);
	}
	return result;
}

// ---------------------------------------------------------------------------
// Hue / Saturation / Value
// ---------------------------------------------------------------------------

export interface HsvOptions {
	hue: number;
	saturation: number;
	value: number;
	wrapOverflowing: boolean;
}

export function hsvPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: HsvOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const hueShift = Math.round(options.hue);
	const satShift = Math.round(options.saturation);
	const valShift = Math.round(options.value);
	if (hueShift === 0 && satShift === 0 && valShift === 0) {
		result.set(pixels);
		return result;
	}
	const wrap = options.wrapOverflowing === true;

	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0) {
			result[index] = 0;
			continue;
		}
		const r = value & 0xff;
		const g = (value >>> 8) & 0xff;
		const b = (value >>> 16) & 0xff;
		const hsv = rgbToHsv({ r, g, b });
		let h = Math.round((hsv.h / 360) * 360);
		let s = Math.round(hsv.s * 100);
		let v = Math.round(hsv.v * 100);
		const grey =
			Math.abs(r / 255 - g / 255) <= 0.0001 &&
			Math.abs(g / 255 - b / 255) <= 0.0001;
		if (!grey && hueShift !== 0) {
			const shifted = h + hueShift;
			if (wrap && (shifted > 360 || shifted < 0)) {
				h = positiveMod(shifted, 360);
			} else {
				h = Math.max(0, Math.min(360, shifted));
			}
		}
		if (satShift !== 0) {
			const shifted = s + satShift;
			if (wrap && (shifted > 100 || shifted < 0)) {
				s = positiveMod(shifted, 100);
			} else {
				s = Math.max(0, Math.min(100, shifted));
			}
		}
		if (valShift !== 0) {
			const shifted = v + valShift;
			if (wrap && (shifted > 100 || shifted < 0)) {
				v = positiveMod(shifted, 100);
			} else {
				v = Math.max(0, Math.min(100, shifted));
			}
		}
		const rgb = hsvToRgb((h / 360) * 360, s / 100, v / 100);
		result[index] = packRgba(rgb.r, rgb.g, rgb.b, alpha);
	}
	return result;
}

// ---------------------------------------------------------------------------
// Brightness / Contrast (with saturation, channel shift, and tint)
// ---------------------------------------------------------------------------

export interface BrightnessContrastOptions {
	brightness: number;
	contrast: number;
	saturation: number;
	redValue: number;
	greenValue: number;
	blueValue: number;
	redShift: number;
	greenShift: number;
	blueShift: number;
	tintColor: string;
	tintFactor: number;
	wrapOverflowing: boolean;
}

export function brightnessContrastPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: BrightnessContrastOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const widthFactor = options.wrapOverflowing ? 1 : 0;
	const shiftChannel = (value: number, shift: number): number => {
		if (shift === 0) return value;
		const next = value + shift;
		if (widthFactor && (next > 1 || next < 0)) return positiveMod(next, 1);
		return clamp01(next);
	};
	const tint = hexToRgb(normalizeHex(options.tintColor) ?? "#ffffff");
	const tintR = tint.r / 255;
	const tintG = tint.g / 255;
	const tintB = tint.b / 255;
	const tintFactor = clamp01(options.tintFactor);
	const oneMinusSat = 1 - options.saturation;
	const lumR = 0.3086;
	const lumG = 0.6094;
	const lumB = 0.082;
	const brightness = options.brightness;
	const contrast = options.contrast;
	const contrastOffset = (1 - contrast) / 2;
	const sat = options.saturation;
	const rv = options.redValue;
	const gv = options.greenValue;
	const bv = options.blueValue;

	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0) {
			result[index] = 0;
			continue;
		}
		let r = shiftChannel((value & 0xff) / 255, options.redShift);
		let g = shiftChannel(((value >>> 8) & 0xff) / 255, options.greenShift);
		let b = shiftChannel(((value >>> 16) & 0xff) / 255, options.blueShift);

		if (tintFactor > 0) {
			r *= 1 - tintFactor + tintR * tintFactor;
			g *= 1 - tintFactor + tintG * tintFactor;
			b *= 1 - tintFactor + tintB * tintFactor;
		}

		const sr =
			(lumR * oneMinusSat + sat * rv) * r +
			lumG * oneMinusSat * g +
			lumB * oneMinusSat * b;
		const sg =
			lumR * oneMinusSat * r +
			(lumG * oneMinusSat + sat * gv) * g +
			lumB * oneMinusSat * b;
		const sb =
			lumR * oneMinusSat * r +
			lumG * oneMinusSat * g +
			(lumB * oneMinusSat + sat * bv) * b;

		const mr = sr * contrast + contrastOffset + brightness;
		const mg = sg * contrast + contrastOffset + brightness;
		const mb = sb * contrast + contrastOffset + brightness;

		result[index] = packRgba(mr * 255, mg * 255, mb * 255, alpha);
	}
	return result;
}

// ---------------------------------------------------------------------------
// Color Curves
// ---------------------------------------------------------------------------

export function colorCurvesPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: { curves: ColorCurves },
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const curves = normalizeColorCurves(options.curves);
	const identity = COLOR_CURVE_KEYS.every((key) =>
		isIdentityCurve(curves[key]),
	);
	if (identity) return result;

	const needRgb = !isIdentityCurve(curves.red);
	const needGreen = !isIdentityCurve(curves.green);
	const needBlue = !isIdentityCurve(curves.blue);
	const needAlpha = !isIdentityCurve(curves.alpha);
	const needHsv =
		!isIdentityCurve(curves.hue) ||
		!isIdentityCurve(curves.sat) ||
		!isIdentityCurve(curves.value);
	const needMaster = !isIdentityCurve(curves.rgb);
	const redLut = buildCurveLut(curves.red);
	const greenLut = buildCurveLut(curves.green);
	const blueLut = buildCurveLut(curves.blue);
	const alphaLut = buildCurveLut(curves.alpha);
	const hueLut = buildCurveLut(curves.hue);
	const satLut = buildCurveLut(curves.sat);
	const valueLut = buildCurveLut(curves.value);
	const masterLut = buildCurveLut(curves.rgb);

	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0 && !needAlpha) {
			result[index] = 0;
			continue;
		}
		let r = (value & 0xff) / 255;
		let g = ((value >>> 8) & 0xff) / 255;
		let b = ((value >>> 16) & 0xff) / 255;
		let a = alpha / 255;

		if (needRgb) r = sampleCurveLut(redLut, r);
		if (needGreen) g = sampleCurveLut(greenLut, g);
		if (needBlue) b = sampleCurveLut(blueLut, b);
		if (needAlpha) a = sampleCurveLut(alphaLut, a);

		if (needHsv) {
			const hsv = rgbToHsv({ r: r * 255, g: g * 255, b: b * 255 });
			const h = sampleCurveLut(hueLut, hsv.h / 360);
			const s = sampleCurveLut(satLut, hsv.s);
			const v = sampleCurveLut(valueLut, hsv.v);
			const rgb = hsvToRgb(h * 360, s, v);
			r = rgb.r / 255;
			g = rgb.g / 255;
			b = rgb.b / 255;
		}

		if (needMaster) {
			r = sampleCurveLut(masterLut, r);
			g = sampleCurveLut(masterLut, g);
			b = sampleCurveLut(masterLut, b);
		}

		const alphaByte = Math.round(clamp01(a) * 255);
		result[index] =
			alphaByte === 0 ? 0 : packRgba(r * 255, g * 255, b * 255, alphaByte);
	}
	return result;
}

// ---------------------------------------------------------------------------
// Posterize
// ---------------------------------------------------------------------------

export interface PosterizeOptions {
	colors: number;
	dither: number;
}

export function posterizePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: PosterizeOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const colors = clamp(Math.round(options.colors), 1, MAX_POSTERIZE_COLORS);
	const dither = clamp(options.dither, 0, MAX_POSTERIZE_DITHER);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const index = y * width + x;
			const value = pixels[index]!;
			const alpha = value >>> 24;
			if (alpha === 0) {
				result[index] = 0;
				continue;
			}
			const checker = ((x & 1) + (y & 1)) & 1;
			const quantize = (channel: number): number => {
				const normalized = channel / 255;
				const a =
					Math.round(normalized * colors + dither) / colors;
				const b =
					Math.round(normalized * colors - dither) / colors;
				return (checker === 1 ? a : b) * 255;
			};
			result[index] = packRgba(
				quantize(value & 0xff),
				quantize((value >>> 8) & 0xff),
				quantize((value >>> 16) & 0xff),
				alpha,
			);
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Palettize
// ---------------------------------------------------------------------------

export function palettizePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: { palette: readonly string[] },
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const matcher = createPaletteMatcher(options.palette);
	if (matcher.empty) return result;
	for (let index = 0; index < count; index++) {
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0) continue;
		const key = value & 0x00ffffff;
		if (matcher.has(key)) continue;
		const nearest = matcher.nearestKey(key);
		if (nearest < 0) continue;
		result[index] = ((alpha << 24) | nearest) >>> 0;
	}
	return result;
}

// ---------------------------------------------------------------------------
// Pixelize
// ---------------------------------------------------------------------------

export interface PixelizeOptions {
	pixelSizeX: number;
	pixelSizeY: number;
}

export function pixelizePixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: PixelizeOptions,
): Uint32Array {
	const result = new Uint32Array(pixels.length);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const sizeX = clamp(Math.round(options.pixelSizeX), 1, MAX_PIXEL_SIZE);
	const sizeY = clamp(Math.round(options.pixelSizeY), 1, MAX_PIXEL_SIZE);
	if (sizeX <= 1 && sizeY <= 1) {
		result.set(pixels);
		return result;
	}
	for (let y = 0; y < height; y++) {
		const blockY = Math.floor(y / sizeY) * sizeY;
		const sy = Math.min(height - 1, blockY + Math.floor(sizeY / 2));
		for (let x = 0; x < width; x++) {
			const blockX = Math.floor(x / sizeX) * sizeX;
			const sx = Math.min(width - 1, blockX + Math.floor(sizeX / 2));
			result[y * width + x] = pixels[sy * width + sx]!;
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Gaussian Blur (four Pixelorama blur styles)
// ---------------------------------------------------------------------------

export interface GaussianBlurOptions {
	type: GaussianBlurType;
	amount: number;
	radius: number;
	directionX: number;
	directionY: number;
}

interface Sample {
	r: number;
	g: number;
	b: number;
	a: number;
}

function samplePixel(
	pixels: Uint32Array,
	width: number,
	height: number,
	x: number,
	y: number,
): Sample {
	if (x < 0 || x >= width || y < 0 || y >= height) {
		return { r: 0, g: 0, b: 0, a: 0 };
	}
	const value = pixels[y * width + x]!;
	return {
		r: value & 0xff,
		g: (value >>> 8) & 0xff,
		b: (value >>> 16) & 0xff,
		a: value >>> 24,
	};
}

interface Accumulator {
	r: number;
	g: number;
	b: number;
	alpha: number;
	weight: number;
}

function addSample(
	acc: Accumulator,
	sample: Sample,
	weight: number,
): void {
	const alphaNorm = sample.a / 255;
	acc.r += sample.r * alphaNorm * weight;
	acc.g += sample.g * alphaNorm * weight;
	acc.b += sample.b * alphaNorm * weight;
	acc.alpha += alphaNorm * weight;
	acc.weight += weight;
}

function finishAccumulator(acc: Accumulator): number {
	if (acc.alpha <= 0 || acc.weight <= 0) return 0;
	return packRgba(
		acc.r / acc.alpha,
		acc.g / acc.alpha,
		acc.b / acc.alpha,
		(acc.alpha / acc.weight) * 255,
	);
}

function gaussian1D(
	pixels: Uint32Array,
	width: number,
	height: number,
	stepX: number,
	stepY: number,
	radius: number,
): Uint32Array {
	const result = new Uint32Array(pixels.length);
	if (radius <= 0) {
		result.set(pixels);
		return result;
	}
	const r = Math.min(MAX_BLUR_AMOUNT, Math.round(radius));
	const weights: number[] = [];
	let weightSum = 0;
	for (let d = -r; d <= r; d++) {
		const weight = Math.exp(-0.5 * (d / radius) * (d / radius));
		weights.push(weight);
		weightSum += weight;
	}
	for (let index = 0; index < weights.length; index++) {
		weights[index] = weights[index]! / weightSum;
	}
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			let colorR = 0;
			let colorG = 0;
			let colorB = 0;
			let alphaSum = 0;
			let weightSum = 0;
			let wi = 0;
			for (let d = -r; d <= r; d++) {
				const weight = weights[wi++]!;
				weightSum += weight;
				const sx = Math.round(x + stepX * d);
				const sy = Math.round(y + stepY * d);
				if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue;
				const sample = pixels[sy * width + sx]!;
				const sampleAlpha = (sample >>> 24) / 255;
				if (sampleAlpha <= 0) continue;
				const premulWeight = weight * sampleAlpha;
				colorR += (sample & 0xff) * premulWeight;
				colorG += ((sample >>> 8) & 0xff) * premulWeight;
				colorB += ((sample >>> 16) & 0xff) * premulWeight;
				alphaSum += premulWeight;
			}
			result[y * width + x] =
				alphaSum <= 0 || weightSum <= 0
					? 0
					: packRgba(
							colorR / alphaSum,
							colorG / alphaSum,
							colorB / alphaSum,
							(alphaSum / weightSum) * 255,
						);
		}
	}
	return result;
}

function blurXor(
	pixels: Uint32Array,
	width: number,
	height: number,
	amount: number,
): Uint32Array {
	const radius = clamp(amount, 0, MAX_BLUR_AMOUNT);
	if (radius <= 0) return new Uint32Array(pixels);
	const horizontal = gaussian1D(pixels, width, height, 1, 0, radius);
	return gaussian1D(horizontal, width, height, 0, 1, radius);
}

function blurMonk(
	pixels: Uint32Array,
	width: number,
	height: number,
	amount: number,
	dirX: number,
	dirY: number,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const iterations = clamp(Math.round(amount), 0, MAX_BLUR_AMOUNT);
	if (iterations <= 0) return result;
	const offsets = [
		{ factor: 1.3846153846, weight: 0.3162162162 },
		{ factor: -1.3846153846, weight: 0.3162162162 },
		{ factor: 3.2307692308, weight: 0.0702702703 },
		{ factor: -3.2307692308, weight: 0.0702702703 },
	];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const acc: Accumulator = { r: 0, g: 0, b: 0, alpha: 0, weight: 0 };
			for (let i = 0; i < iterations; i++) {
				const size = iterations - i;
				const scaleWeight = Math.exp(
					-(i * i) / Math.max(1, iterations * 0.8),
				);
				const centerWeight = 0.227027027 * scaleWeight;
				addSample(
					acc,
					samplePixel(pixels, width, height, x, y),
					centerWeight,
				);
				for (const offset of offsets) {
					const sx = Math.round(x + offset.factor * size * dirX);
					const sy = Math.round(y + offset.factor * size * dirY);
					addSample(
						acc,
						samplePixel(pixels, width, height, sx, sy),
						offset.weight * scaleWeight,
					);
				}
			}
			result[y * width + x] = finishAccumulator(acc);
		}
	}
	return result;
}

function blurNoDevSingle(
	pixels: Uint32Array,
	width: number,
	height: number,
	amount: number,
	radius: number,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const blurriness = clamp(Math.round(amount), 0, MAX_BLUR_AMOUNT);
	if (blurriness <= 0) return result;
	const sigma = Math.max(1, blurriness * 0.7);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const acc: Accumulator = { r: 0, g: 0, b: 0, alpha: 0, weight: 0 };
			for (let i = -blurriness; i <= blurriness; i++) {
				const d = i / Math.PI;
				const anchorX = Math.cos(d) * radius * i;
				const anchorY = Math.sin(d) * radius * i;
				const weight = Math.exp(
					-(i * i) / (2 * sigma * sigma),
				);
				addSample(
					acc,
					samplePixel(
						pixels,
						width,
						height,
						Math.round(x + anchorX),
						Math.round(y + anchorY),
					),
					weight,
				);
			}
			result[y * width + x] = finishAccumulator(acc);
		}
	}
	return result;
}

function blurNoDevMulti(
	pixels: Uint32Array,
	width: number,
	height: number,
	amount: number,
	dirX: number,
	dirY: number,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const blurriness = clamp(Math.round(amount), 0, MAX_BLUR_AMOUNT);
	if (blurriness <= 0) return result;
	const sigma = Math.max(1, blurriness * 0.7);
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const acc: Accumulator = { r: 0, g: 0, b: 0, alpha: 0, weight: 0 };
			for (let i = -blurriness; i <= blurriness; i++) {
				const weight = Math.exp(
					-(i * i) / (2 * sigma * sigma),
				);
				addSample(
					acc,
					samplePixel(
						pixels,
						width,
						height,
						Math.round(x + dirX * i),
						Math.round(y + dirY * i),
					),
					weight,
				);
			}
			result[y * width + x] = finishAccumulator(acc);
		}
	}
	return result;
}

export function gaussianBlurPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: GaussianBlurOptions,
): Uint32Array {
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) {
		return new Uint32Array(pixels);
	}
	const amount = clamp(options.amount, 0, MAX_BLUR_AMOUNT);
	const radius = clamp(options.radius, 0, MAX_BLUR_RADIUS);
	const dirX = clamp(options.directionX, -MAX_BLUR_DIRECTION, MAX_BLUR_DIRECTION);
	const dirY = clamp(options.directionY, -MAX_BLUR_DIRECTION, MAX_BLUR_DIRECTION);
	switch (options.type) {
		case "monk":
			return blurMonk(pixels, width, height, amount, dirX, dirY);
		case "nodev-single":
			return blurNoDevSingle(pixels, width, height, amount, radius);
		case "nodev-multi":
			return blurNoDevMulti(pixels, width, height, amount, dirX, dirY);
		case "xor":
		default:
			return blurXor(pixels, width, height, amount);
	}
}

// ---------------------------------------------------------------------------
// Gradient
// ---------------------------------------------------------------------------

export interface GradientEffectOptions {
	stops: readonly GradientStop[];
	space: GradientMapSpace;
	shape: "linear" | "radial";
	repeat: "none" | "repeat" | "mirrored" | "truncate";
	dither: boolean;
	position: number;
	size: number;
	angle: number;
	pivotX: number;
	pivotY: number;
	centerX: number;
	centerY: number;
	radiusX: number;
	radiusY: number;
	maskEnabled: boolean;
	maskColor: string;
	maskTolerance: number;
}

function mirrorFract(value: number): number {
	const period = positiveMod(value, 2);
	return period <= 1 ? period : 2 - period;
}

function gradientModifiedUv(
	u: number,
	v: number,
	options: GradientEffectOptions,
): number {
	if (options.shape === "radial") {
		const radiusX = Math.abs(options.radiusX) < 0.01 ? 0.01 : options.radiusX;
		const radiusY = Math.abs(options.radiusY) < 0.01 ? 0.01 : options.radiusY;
		const x = (u * 2 - 1 - (options.centerX * 2 - 1)) / radiusX;
		const y = (v * 2 - 1 - (options.centerY * 2 - 1)) / radiusY;
		return Math.hypot(x, y);
	}
	const size = Math.abs(options.size) < 0.01 ? 0.01 : options.size;
	const radians = (options.angle * Math.PI) / 180;
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	const dx = u - options.pivotX;
	const dy = v - options.pivotY;
	let modified = dx * cos - dy * sin;
	const denom = Math.abs(cos) + Math.abs(sin);
	if (denom > 1e-6) modified /= denom;
	modified /= size;
	modified -= options.position / size - 0.5;
	return modified;
}

function similarGradientColor(
	original: number,
	maskColor: number,
	tolerance: number,
): boolean {
	const threshold = clamp01(tolerance) * 255;
	const oa = original >>> 24;
	const ma = maskColor >>> 24;
	if (Math.abs(oa - ma) > threshold) return false;
	return (
		Math.abs((original & 0xff) - (maskColor & 0xff)) <= threshold &&
		Math.abs(((original >>> 8) & 0xff) - ((maskColor >>> 8) & 0xff)) <=
			threshold &&
		Math.abs(((original >>> 16) & 0xff) - ((maskColor >>> 16) & 0xff)) <=
			threshold
	);
}

export function gradientEffectPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: GradientEffectOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const stops = normalizeGradientStops(options.stops);
	const freeStopColors = stops.map((stop) => hexToRgb(stop.color));
	const lut = buildGradientLut(stops, normalizeGradientSpace(options.space));
	const lastLut = lut.length - 1;
	const maskPacked = packColor(
		normalizeHex(options.maskColor) ?? "#000000",
	);
	const ditherThresholds = BAYER_THRESHOLDS.bayer4;
	const repeat = options.repeat;
	const dither = options.dither === true;

	const sampleGradient = (
		t: number,
		x: number,
		y: number,
	): Rgb => {
		if (!dither) {
			const clamped = clamp01(t);
			const packed = lut[Math.round(clamped * lastLut)]!;
			return {
				r: packed & 0xff,
				g: (packed >>> 8) & 0xff,
				b: (packed >>> 16) & 0xff,
			};
		}
		const clamped = clamp01(t);
		// Dithering picks between the two stops bordering t with a Bayer
		// threshold instead of blending them, matching the shader's
		// non-interpolated gradient texture.
		let fromIndex = 0;
		let toIndex = stops.length - 1;
		for (let index = 0; index < stops.length - 1; index++) {
			const a = stops[index]!;
			const b = stops[index + 1]!;
			if (clamped >= a.position && clamped <= b.position) {
				fromIndex = index;
				toIndex = index + 1;
				break;
			}
		}
		const from = stops[fromIndex]!;
		const to = stops[toIndex]!;
		const span = to.position - from.position;
		const local = span <= 0 ? 1 : clamp01((clamped - from.position) / span);
		const threshold =
			ditherThresholds[((y & 3) << 2) | (x & 3)] ?? 0.5;
		const pickTo = local > threshold;
		const rgb = freeStopColors[pickTo ? toIndex : fromIndex]!;
		return {
			r: Math.round(rgb.r),
			g: Math.round(rgb.g),
			b: Math.round(rgb.b),
		};
	};

	for (let y = 0; y < height; y++) {
		const v = (y + 0.5) / height;
		for (let x = 0; x < width; x++) {
			const index = y * width + x;
			const original = pixels[index]!;
			const u = (x + 0.5) / width;
			let modified = gradientModifiedUv(u, v, options);
			let inside = modified >= 0 && modified <= 1;
			if (repeat === "repeat") {
				modified = positiveFract(modified);
				inside = true;
			} else if (repeat === "mirrored") {
				modified = mirrorFract(modified);
				inside = true;
			}
			if (repeat === "truncate" && !inside) {
				result[index] = original;
				continue;
			}
			if (
				options.maskEnabled &&
				!similarGradientColor(
					original,
					maskPacked,
					options.maskTolerance / 100,
				)
			) {
				result[index] = original;
				continue;
			}
			const rgb = sampleGradient(modified, x, y);
			result[index] = packRgba(rgb.r, rgb.g, rgb.b, 255);
		}
	}
	return result;
}

// ---------------------------------------------------------------------------
// Index Map
// ---------------------------------------------------------------------------

export interface IndexMapOptions {
	pixelsBase64: string;
	width: number;
	height: number;
	wrapAround: boolean;
	includeAlpha: boolean;
	pixelPositionDefault: boolean;
	showIntermediate: boolean;
	offsetX: number;
	offsetY: number;
	scaleX: number;
	scaleY: number;
}

interface DecodedIndexMap {
	pixels: Uint32Array;
}

const indexMapCache = new Map<string, DecodedIndexMap>();
const BASE64_ALPHABET =
	"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64_LOOKUP = (() => {
	const table = new Int16Array(128).fill(-1);
	for (let index = 0; index < BASE64_ALPHABET.length; index++) {
		table[BASE64_ALPHABET.charCodeAt(index)] = index;
	}
	return table;
})();

function decodeBase64(input: string): Uint8Array {
	const clean = input.replace(/[^A-Za-z0-9+/]/g, "");
	const length = Math.floor((clean.length * 3) / 4);
	const bytes = new Uint8Array(length);
	let byteIndex = 0;
	let buffer = 0;
	let bits = 0;
	for (let index = 0; index < clean.length; index++) {
		const code = clean.charCodeAt(index);
		const value = code < 128 ? BASE64_LOOKUP[code]! : -1;
		if (value < 0) continue;
		buffer = (buffer << 6) | value;
		bits += 6;
		if (bits >= 8) {
			bits -= 8;
			bytes[byteIndex++] = (buffer >>> bits) & 0xff;
			buffer &= (1 << bits) - 1;
		}
	}
	return byteIndex === bytes.length ? bytes : bytes.subarray(0, byteIndex);
}

function decodeIndexMapTexture(
	options: IndexMapOptions,
): Uint32Array | null {
	const mapWidth = Math.round(options.width);
	const mapHeight = Math.round(options.height);
	if (
		!options.pixelsBase64 ||
		mapWidth <= 0 ||
		mapHeight <= 0 ||
		mapWidth > MAX_INDEX_MAP_DIMENSION * 2 ||
		mapHeight > MAX_INDEX_MAP_DIMENSION * 2
	) {
		return null;
	}
	const key = `${mapWidth}x${mapHeight}:${options.pixelsBase64}`;
	const cached = indexMapCache.get(key);
	if (cached) return cached.pixels;
	const bytes = decodeBase64(options.pixelsBase64);
	const count = mapWidth * mapHeight;
	if (bytes.length < count * 4) return null;
	const mapPixels = new Uint32Array(count);
	for (let index = 0; index < count; index++) {
		const offset = index * 4;
		mapPixels[index] = packRgba(
			bytes[offset]!,
			bytes[offset + 1]!,
			bytes[offset + 2]!,
			bytes[offset + 3]!,
		);
	}
	if (indexMapCache.size >= 4) {
		const firstKey = indexMapCache.keys().next().value;
		if (firstKey !== undefined) indexMapCache.delete(firstKey);
	}
	const decoded = { pixels: mapPixels };
	indexMapCache.set(key, decoded);
	return mapPixels;
}

export function indexMapPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: IndexMapOptions,
): Uint32Array {
	const result = new Uint32Array(pixels);
	const count = width * height;
	if (width <= 0 || height <= 0 || count <= 0) return result;
	const mapWidth = Math.round(options.width);
	const mapHeight = Math.round(options.height);
	const mapPixels = decodeIndexMapTexture(options);
	if (!mapPixels) return result;
	const offsetX = Math.round(options.offsetX);
	const offsetY = Math.round(options.offsetY);
	const scaleX = Math.abs(options.scaleX) < 0.01 ? 0.01 : options.scaleX;
	const scaleY = Math.abs(options.scaleY) < 0.01 ? 0.01 : options.scaleY;
	const zoomCenterX = 0.5 * (width / mapWidth) - offsetX / mapWidth;
	const zoomCenterY = 0.5 * (height / mapHeight) - offsetY / mapHeight;

	for (let y = 0; y < height; y++) {
		const v = (y + 0.5) / height;
		for (let x = 0; x < width; x++) {
			const index = y * width + x;
			const original = pixels[index]!;
			const alpha = original >>> 24;
			const usePixelPosition =
				options.pixelPositionDefault && alpha < 0.0001 * 255;
			const shouldImportAlpha =
				options.includeAlpha || usePixelPosition;
			let lookupPixelX: number;
			let lookupPixelY: number;
			if (usePixelPosition) {
				lookupPixelX = (x + 0.5) - offsetX;
				lookupPixelY = (y + 0.5) - offsetY;
			} else {
				lookupPixelX = (original & 0xff) + 0.5 - offsetX;
				lookupPixelY = ((original >>> 8) & 0xff) + 0.5 - offsetY;
			}
			const lookupU = lookupPixelX / mapWidth;
			const lookupV = lookupPixelY / mapHeight;
			let zoomedU =
				(lookupU - zoomCenterX) / scaleX + zoomCenterX;
			let zoomedV =
				(lookupV - zoomCenterY) / scaleY + zoomCenterY;
			if (options.wrapAround) {
				zoomedU = positiveFract(zoomedU);
				zoomedV = positiveFract(zoomedV);
			}
			if (options.showIntermediate) {
				const normalizedX = (zoomedU * mapWidth) / 255;
				const normalizedY = (zoomedV * mapHeight) / 255;
				if (
					normalizedX < 0 ||
					normalizedX > 1 ||
					normalizedY < 0 ||
					normalizedY > 1
				) {
					result[index] = 0;
					continue;
				}
				const outAlpha = usePixelPosition ? 255 : alpha;
				result[index] = packRgba(
					normalizedX * 255,
					normalizedY * 255,
					0,
					outAlpha,
				);
				continue;
			}
			let sx = Math.floor(zoomedU * mapWidth);
			let sy = Math.floor(zoomedV * mapHeight);
			if (options.wrapAround) {
				sx = positiveMod(sx, mapWidth);
				sy = positiveMod(sy, mapHeight);
			} else {
				sx = Math.max(0, Math.min(mapWidth - 1, sx));
				sy = Math.max(0, Math.min(mapHeight - 1, sy));
			}
			const mapColor = mapPixels[sy * mapWidth + sx]!;
			const outAlpha = shouldImportAlpha
				? mapColor >>> 24
				: alpha;
			result[index] =
				outAlpha === 0
					? 0
					: ((outAlpha << 24) | (mapColor & 0x00ffffff)) >>> 0;
		}
	}
	return result;
}
