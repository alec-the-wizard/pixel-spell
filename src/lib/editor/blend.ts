import type { BlendMode } from "./types.js";

/** Blend modes in a stable display order for menus. */
export const BLEND_MODES: BlendMode[] = [
	"normal",
	"multiply",
	"screen",
	"overlay",
	"darken",
	"lighten",
	"color-dodge",
	"color-burn",
	"linear-burn",
	"hard-light",
	"soft-light",
	"difference",
	"exclusion",
	"add",
	"subtract",
	"divide",
	"hue",
	"saturation",
	"color",
	"luminosity",
	"erase",
	"intersection",
	"match-colors",
	"pass-through",
];

export const BLEND_MODE_LABELS: Record<BlendMode, string> = {
	normal: "Normal",
	multiply: "Multiply",
	screen: "Screen",
	overlay: "Overlay",
	darken: "Darken",
	lighten: "Lighten",
	"color-dodge": "Color dodge",
	"color-burn": "Color burn",
	"linear-burn": "Linear burn",
	"hard-light": "Hard light",
	"soft-light": "Soft light",
	difference: "Difference",
	exclusion: "Exclusion",
	add: "Add",
	subtract: "Subtract",
	divide: "Divide",
	hue: "Hue",
	saturation: "Saturation",
	color: "Color",
	luminosity: "Luminosity",
	erase: "Erase",
	intersection: "Intersection",
	"match-colors": "Match colors",
	"pass-through": "Pass-through",
};

/** Coerces an unknown value to a known blend mode, defaulting to normal. */
export function normalizeBlendMode(value: unknown): BlendMode {
	return typeof value === "string" && (BLEND_MODES as string[]).includes(value)
		? (value as BlendMode)
		: "normal";
}

const clamp01 = (value: number): number =>
	value < 0 ? 0 : value > 1 ? 1 : value;
const clamp255 = (value: number): number =>
	value < 0 ? 0 : value > 255 ? 255 : value | 0;

/**
 * Separable blend functions `B(backdrop, source)` over normalized 0..1
 * channels, following the W3C compositing-and-blending definitions.
 */
type BlendFn = (backdrop: number, source: number) => number;

const multiply = (b: number, s: number) => b * s;
const screen = (b: number, s: number) => b + s - b * s;
const darken = (b: number, s: number) => Math.min(b, s);
const lighten = (b: number, s: number) => Math.max(b, s);

/** overlay(backdrop, source) == hardLight(source, backdrop). */
const overlay = (b: number, s: number) =>
	s <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);

const colorDodge = (b: number, s: number) =>
	s >= 1 ? 1 : Math.min(1, b / (1 - s));

const colorBurn = (b: number, s: number) =>
	s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s);

const linearBurn = (b: number, s: number) => Math.max(0, b + s - 1);

const hardLight = (b: number, s: number) =>
	s <= 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s);

const softLightD = (x: number) =>
	x <= 0.25 ? ((16 * x - 12) * x + 4) * x : Math.sqrt(x);

const softLight = (b: number, s: number) =>
	s <= 0.5
		? b - (1 - 2 * s) * b * (1 - b)
		: b + (2 * s - 1) * (softLightD(b) - b);

const difference = (b: number, s: number) => Math.abs(b - s);
const exclusion = (b: number, s: number) => b + s - 2 * b * s;
const add = (b: number, s: number) => Math.min(1, b + s);
const subtract = (b: number, s: number) => Math.max(0, b - s);
const divide = (b: number, s: number) => (s <= 0 ? 1 : Math.min(1, b / s));

const BLEND_FNS: Partial<Record<BlendMode, BlendFn>> = {
	normal: (_, s) => s,
	multiply,
	screen,
	overlay,
	darken,
	lighten,
	"color-dodge": colorDodge,
	"color-burn": colorBurn,
	"linear-burn": linearBurn,
	"hard-light": hardLight,
	"soft-light": softLight,
	difference,
	exclusion,
	add,
	subtract,
	divide,
	"pass-through": (_, s) => s,
};

type Rgb = [number, number, number];

/** W3C non-separable blend helpers (Lum, ClipColor, SetLum, Sat, SetSat). */
const lum = ([r, g, b]: Rgb): number => 0.3 * r + 0.59 * g + 0.11 * b;

function clipColor(color: Rgb): Rgb {
	const l = lum(color);
	const n = Math.min(color[0], color[1], color[2]);
	const x = Math.max(color[0], color[1], color[2]);
	let [r, g, b] = color;
	if (n < 0) {
		const d = l - n;
		r = l + ((r - l) * l) / d;
		g = l + ((g - l) * l) / d;
		b = l + ((b - l) * l) / d;
	}
	if (x > 1) {
		const d = x - l;
		r = l + ((r - l) * (1 - l)) / d;
		g = l + ((g - l) * (1 - l)) / d;
		b = l + ((b - l) * (1 - l)) / d;
	}
	return [clamp01(r), clamp01(g), clamp01(b)];
}

function setLum(color: Rgb, l: number): Rgb {
	const d = l - lum(color);
	return clipColor([color[0] + d, color[1] + d, color[2] + d]);
}

function sat([r, g, b]: Rgb): number {
	return Math.max(r, g, b) - Math.min(r, g, b);
}

function setSat(color: Rgb, s: number): Rgb {
	const indices = [0, 1, 2] as const;
	const sorted = [...indices].sort((a, b) => color[a]! - color[b]!);
	const min = color[sorted[0]!]!;
	const mid = color[sorted[1]!]!;
	const max = color[sorted[2]!]!;
	const out: Rgb = [0, 0, 0];
	if (max > min) {
		out[sorted[1]!] = ((mid - min) * s) / (max - min);
		out[sorted[2]!] = s;
	}
	return out;
}

function blendNonSeparable(
	mode: BlendMode,
	backdrop: Rgb,
	source: Rgb,
): Rgb {
	switch (mode) {
		case "hue":
			return setLum(setSat(source, sat(backdrop)), lum(backdrop));
		case "saturation":
			return setLum(setSat(backdrop, sat(source)), lum(backdrop));
		case "color":
			return setLum(source, lum(backdrop));
		case "luminosity":
			return setLum(backdrop, lum(source));
		default:
			return source;
	}
}

/**
 * Blends one packed RGBA source pixel over a destination pixel with the given
 * blend mode. `sa` is the effective source alpha (0..255), already scaled by
 * layer opacity and, when relevant, a clipping mask.
 *
 * Packed format is `(a << 24) | (b << 16) | (g << 8) | r`.
 */
export function blendPixelPacked(
	mode: BlendMode,
	source: number,
	destination: number,
	sa: number,
): number {
	if (sa <= 0) return destination;
	const da = destination >>> 24;

	// Pixelorama-specific special modes with alpha-dependent behavior.
	if (mode === "erase") {
		if (da === 0) return 0;
		const outA = Math.max(0, da - sa);
		if (outA === 0) return 0;
		return (((outA & 0xff) << 24) | (destination & 0x00ffffff)) >>> 0;
	}
	if (mode === "intersection") {
		if (da === 0) return 0;
		// Both pixels must exist; then composite source over destination.
		const as = sa / 255;
		const ab = da / 255;
		const ao = as + ab * (1 - as);
		const inverse = 1 / ao;
		const sr = source & 0xff;
		const sg = (source >>> 8) & 0xff;
		const sb = (source >>> 16) & 0xff;
		const dr = destination & 0xff;
		const dg = (destination >>> 8) & 0xff;
		const db = (destination >>> 16) & 0xff;
		const r = ((sr * as + dr * ab * (1 - as)) * inverse + 0.5) | 0;
		const g = ((sg * as + dg * ab * (1 - as)) * inverse + 0.5) | 0;
		const b = ((sb * as + db * ab * (1 - as)) * inverse + 0.5) | 0;
		const a = (ao * 255 + 0.5) | 0;
		return (((a & 0xff) << 24) | (b << 16) | (g << 8) | r) >>> 0;
	}
	if (mode === "match-colors") {
		if (da === 0) return 0;
		const matches =
			sa === da &&
			(source & 0x00ffffff) === (destination & 0x00ffffff);
		if (!matches) return 0;
		return ((sa << 24) | (source & 0x00ffffff)) >>> 0;
	}

	if (da === 0) {
		// No backdrop: every blend mode reduces to source-over onto transparency.
		return ((sa << 24) | (source & 0x00ffffff)) >>> 0;
	}

	const as = sa / 255;
	const ab = da / 255;

	const sr = (source & 0xff) / 255;
	const sg = ((source >>> 8) & 0xff) / 255;
	const sb = ((source >>> 16) & 0xff) / 255;
	const dr = (destination & 0xff) / 255;
	const dg = ((destination >>> 8) & 0xff) / 255;
	const db = ((destination >>> 16) & 0xff) / 255;

	let br: number;
	let bg: number;
	let bb: number;
	if (
		mode === "hue" ||
		mode === "saturation" ||
		mode === "color" ||
		mode === "luminosity"
	) {
		[br, bg, bb] = blendNonSeparable(mode, [dr, dg, db], [sr, sg, sb]);
	} else {
		const fn = BLEND_FNS[mode] ?? BLEND_FNS.normal!;
		br = fn(dr, sr);
		bg = fn(dg, sg);
		bb = fn(db, sb);
	}

	// W3C "source over with blending": premultiplied output color per channel is
	//   as * ((1 - ab) * s + ab * B(b, s)) + ab * (1 - as) * b
	// and the output alpha is as + ab * (1 - as).
	const ao = as + ab * (1 - as);
	const r = as * ((1 - ab) * sr + ab * br) + ab * (1 - as) * dr;
	const g = as * ((1 - ab) * sg + ab * bg) + ab * (1 - as) * dg;
	const b = as * ((1 - ab) * sb + ab * bb) + ab * (1 - as) * db;

	const outA = clamp255(ao * 255);
	if (outA === 0) return 0;
	return (
		((outA << 24) |
			(clamp255(b * 255) << 16) |
			(clamp255(g * 255) << 8) |
			clamp255(r * 255)) >>>
		0
	);
}
