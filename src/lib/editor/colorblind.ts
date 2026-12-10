/**
 * Color-vision deficiency simulation helpers.
 *
 * These are presentation/conversion filters, not a document color mode: the
 * same packed RGBA cels are transformed on demand by the preview window, the
 * palette preview, the destructive effect, and group effect blocks.
 *
 * Protanopia, deuteranopia, and tritanopia use the Machado et al. (2009)
 * full-severity matrices in linear-light RGB. Intensity blends the simulated
 * result back toward the original color, so 0% is a no-op and 100% is the full
 * simulation. Grayscale uses the shared perceptual luminance helper. Alpha is
 * always preserved and transparent pixels stay transparent.
 */

import { packColor, rgbToHex, unpackColor } from "./color.js";
import { grayscalePixel } from "./grayscale.js";

/** A color-vision simulation available to the preview, palette, and effects. */
export type ColorVisionType =
	| "none"
	| "grayscale"
	| "protanopia"
	| "deuteranopia"
	| "tritanopia";

/** The simulated deficiencies; `none` is only meaningful for previews. */
export type ColorBlindnessType = Exclude<ColorVisionType, "none">;

export interface ColorVisionOption {
	id: ColorVisionType;
	label: string;
	description: string;
}

/** Deficiency choices shared by the palette preview and the effects. */
export const COLOR_BLINDNESS_OPTIONS: {
	id: ColorBlindnessType;
	label: string;
	description: string;
}[] = [
	{
		id: "grayscale",
		label: "Grayscale",
		description: "Removes all color while keeping perceptual brightness.",
	},
	{
		id: "protanopia",
		label: "Protanopia",
		description: "Simulates reduced red-sensitive cone response.",
	},
	{
		id: "deuteranopia",
		label: "Deuteranopia",
		description: "Simulates reduced green-sensitive cone response.",
	},
	{
		id: "tritanopia",
		label: "Tritanopia",
		description: "Simulates reduced blue-sensitive cone response.",
	},
];

/** Preview choices add an unsimulated “Normal” option above grayscale. */
export const COLOR_VISION_OPTIONS: ColorVisionOption[] = [
	{ id: "none", label: "Normal", description: "No color-vision simulation." },
	...COLOR_BLINDNESS_OPTIONS,
];

const COLOR_VISION_IDS = new Set<string>(
	COLOR_VISION_OPTIONS.map((option) => option.id),
);
const COLOR_BLINDNESS_IDS = new Set<string>(
	COLOR_BLINDNESS_OPTIONS.map((option) => option.id),
);

/** Full-severity Machado matrices, row-major, applied to linear RGB. */
const CVD_MATRICES: Record<
	Exclude<ColorBlindnessType, "grayscale">,
	readonly number[]
> = {
	protanopia: [
		0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882,
		-0.048116, 1.051998,
	],
	deuteranopia: [
		0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182,
		0.04294, 0.968881,
	],
	tritanopia: [
		1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733,
		0.691367, 0.3039,
	],
};

/** sRGB byte to linear-light 0..1 lookup. */
const SRGB_TO_LINEAR = new Float64Array(256);
for (let index = 0; index < 256; index++) {
	const value = index / 255;
	SRGB_TO_LINEAR[index] =
		value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Normalizes a preview type; unknown values fall back to `none`. */
export function normalizeColorVisionType(
	value: unknown,
	fallback: ColorVisionType = "none",
): ColorVisionType {
	return typeof value === "string" && COLOR_VISION_IDS.has(value)
		? (value as ColorVisionType)
		: fallback;
}

/** Normalizes an effect type; unknown or `none` values fall back to deuteranopia. */
export function normalizeColorBlindnessType(
	value: unknown,
	fallback: ColorBlindnessType = "deuteranopia",
): ColorBlindnessType {
	return typeof value === "string" && COLOR_BLINDNESS_IDS.has(value)
		? (value as ColorBlindnessType)
		: fallback;
}

/** Normalizes filter intensity to an integer percentage, clamped to 0–100. */
export function normalizeColorVisionIntensity(
	value: unknown,
	fallback = 100,
): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	return Math.max(0, Math.min(100, Math.round(number)));
}

/** Human-readable label for a preview or effect type. */
export function colorVisionLabel(type: ColorVisionType): string {
	return (
		COLOR_VISION_OPTIONS.find((option) => option.id === type)?.label ?? "Normal"
	);
}

function linearToByte(value: number): number {
	const clamped = Math.max(0, Math.min(1, value));
	const encoded =
		clamped <= 0.0031308
			? clamped * 12.92
			: 1.055 * clamped ** (1 / 2.4) - 0.055;
	return Math.max(0, Math.min(255, Math.round(encoded * 255)));
}

function blendByte(original: number, simulated: number, amount: number): number {
	return Math.max(
		0,
		Math.min(255, Math.round(original + (simulated - original) * amount)),
	);
}

/**
 * Simulates one packed RGBA pixel. `none` returns the input unchanged, and
 * intensity 0 leaves every pixel untouched.
 */
export function simulateColorVisionPixel(
	value: number,
	type: ColorVisionType = "none",
	intensity = 100,
): number {
	const alpha = value >>> 24;
	if (alpha === 0) return 0;
	const normalizedType = normalizeColorVisionType(type);
	if (normalizedType === "none") return value >>> 0;
	const amount = normalizeColorVisionIntensity(intensity) / 100;
	if (amount <= 0) return value >>> 0;

	const r = value & 0xff;
	const g = (value >>> 8) & 0xff;
	const b = (value >>> 16) & 0xff;

	if (normalizedType === "grayscale") {
		const gray = grayscalePixel(value, 8) & 0xff;
		return (
			((alpha << 24) |
				(blendByte(b, gray, amount) << 16) |
				(blendByte(g, gray, amount) << 8) |
				blendByte(r, gray, amount)) >>>
			0
		);
	}

	const matrix = CVD_MATRICES[normalizedType];
	const lr = SRGB_TO_LINEAR[r]!;
	const lg = SRGB_TO_LINEAR[g]!;
	const lb = SRGB_TO_LINEAR[b]!;
	const sr = matrix[0]! * lr + matrix[1]! * lg + matrix[2]! * lb;
	const sg = matrix[3]! * lr + matrix[4]! * lg + matrix[5]! * lb;
	const sb = matrix[6]! * lr + matrix[7]! * lg + matrix[8]! * lb;

	return (
		((alpha << 24) |
			(linearToByte(lb + (sb - lb) * amount) << 16) |
			(linearToByte(lg + (sg - lg) * amount) << 8) |
			linearToByte(lr + (sr - lr) * amount)) >>>
		0
	);
}

export interface ColorVisionOptions {
	/** Simulation to apply. Missing means `none`. */
	type?: ColorVisionType;
	/** Simulation strength as a percentage, 0–100. Missing means 100. */
	intensity?: number;
	/** Optional selection mask; only masked pixels are written. */
	mask?: Uint8Array | null;
}

/**
 * Returns a new buffer with the selected color-vision simulation applied.
 * Pixels outside a selection mask keep their original color.
 */
export function simulateColorVisionPixels(
	pixels: Uint32Array,
	width: number,
	height: number,
	options: ColorVisionOptions = {},
): Uint32Array {
	const result = new Uint32Array(pixels);
	const type = normalizeColorVisionType(options.type);
	const amount = normalizeColorVisionIntensity(options.intensity) / 100;
	if (type === "none" || amount <= 0) return result;

	const count = Math.min(pixels.length, Math.max(0, width * height));
	const mask =
		options.mask && options.mask.length >= count ? options.mask : null;

	if (type === "grayscale") {
		for (let index = 0; index < count; index++) {
			if (mask && !mask[index]) continue;
			const value = pixels[index]!;
			const alpha = value >>> 24;
			if (alpha === 0) continue;
			const gray = grayscalePixel(value, 8) & 0xff;
			const r = value & 0xff;
			const g = (value >>> 8) & 0xff;
			const b = (value >>> 16) & 0xff;
			result[index] =
				((alpha << 24) |
					(blendByte(b, gray, amount) << 16) |
					(blendByte(g, gray, amount) << 8) |
					blendByte(r, gray, amount)) >>>
				0;
		}
		return result;
	}

	const matrix = CVD_MATRICES[type];
	for (let index = 0; index < count; index++) {
		if (mask && !mask[index]) continue;
		const value = pixels[index]!;
		const alpha = value >>> 24;
		if (alpha === 0) continue;
		const r = value & 0xff;
		const g = (value >>> 8) & 0xff;
		const b = (value >>> 16) & 0xff;
		const lr = SRGB_TO_LINEAR[r]!;
		const lg = SRGB_TO_LINEAR[g]!;
		const lb = SRGB_TO_LINEAR[b]!;
		const sr = matrix[0]! * lr + matrix[1]! * lg + matrix[2]! * lb;
		const sg = matrix[3]! * lr + matrix[4]! * lg + matrix[5]! * lb;
		const sb = matrix[6]! * lr + matrix[7]! * lg + matrix[8]! * lb;
		result[index] =
			((alpha << 24) |
				(linearToByte(lb + (sb - lb) * amount) << 16) |
				(linearToByte(lg + (sg - lg) * amount) << 8) |
				linearToByte(lr + (sr - lr) * amount)) >>>
			0;
	}

	return result;
}

/** Simulates one `#rrggbb` color, used by the palette preview. */
export function simulateColorVisionHex(
	hex: string,
	type: ColorVisionType = "none",
	intensity = 100,
): string {
	const result = simulateColorVisionPixel(packColor(hex), type, intensity);
	const { r, g, b } = unpackColor(result);
	return rgbToHex(r, g, b);
}
