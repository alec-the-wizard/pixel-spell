import {
	hexToRgb,
	hsvToRgb,
	oklabToRgb,
	rgbToHex,
	rgbToHsv,
	rgbToOklab,
	type Rgb,
} from "./color.js";

/**
 * Extra color models used by the color picker dialog. These are selection
 * helpers only: the document always stores packed 8-bit RGBA, so every model
 * converts to and from sRGB on the way in and out of the picker.
 *
 * Definitions:
 * - HSL/HSV are the classic CSS-style models.
 * - HSI uses intensity `(R + G + B) / 3` and saturation `1 - min / intensity`.
 * - HSY' keeps HSV hue/saturation but replaces value with Rec. 709 luma
 *   (`0.2126 R + 0.7152 G + 0.0722 B`), so brightness editing matches
 *   perceived lightness instead of the brightest channel.
 * - OKLab/OKLCh are the perceptual models already used for palette matching.
 * - CMYK is the naive subtractive model (no ICC profile); K is derived from
 *   the darkest channel.
 */

export type ColorModelId =
	| "rgb"
	| "hsl"
	| "hsv"
	| "hsi"
	| "hsy"
	| "oklab"
	| "oklch"
	| "cmyk";

/** One editable channel, expressed in the model's display units. */
export interface ColorChannel {
	id: string;
	/** Short row label, e.g. "H". */
	label: string;
	/** Full accessible name, e.g. "Hue". */
	name: string;
	min: number;
	max: number;
	step: number;
	/** Decimal places shown in the numeric field. */
	precision: number;
}

export interface ColorModel {
	id: ColorModelId;
	/** Segmented-control label, e.g. "OKLCH". */
	label: string;
	channels: ColorChannel[];
	/** Channel index of the hue angle, when the model has one. */
	hueChannel: number | null;
	/**
	 * Reads display-unit channel values from a hex color. `hueFallback` keeps
	 * the last picked hue when the color itself is achromatic.
	 */
	fromHex(hex: string, hueFallback?: number): number[];
	/** Converts display-unit channel values back to a normalized hex color. */
	toHex(values: number[]): string;
}

const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const wrapHue = (value: number) => ((value % 360) + 360) % 360;
const normalized = ({ r, g, b }: Rgb) => ({
	r: r / 255,
	g: g / 255,
	b: b / 255,
});

/** Attributes HSY' brightness across the whole RGB range. */
export function rgbLuma({ r, g, b }: Rgb): number {
	return (LUMA_R * r + LUMA_G * g + LUMA_B * b) / 255;
}

function hslFromRgb(rgb: Rgb, hueFallback: number): number[] {
	const hsv = rgbToHsv(rgb);
	const lightness = hsv.v * (1 - hsv.s / 2);
	const saturation =
		lightness === 0 || lightness === 1
			? 0
			: (hsv.v - lightness) / Math.min(lightness, 1 - lightness);
	return [
		hsv.s === 0 ? wrapHue(hueFallback) : hsv.h,
		saturation * 100,
		lightness * 100,
	];
}

function hslToRgb([h, s, l]: number[]): Rgb {
	const saturation = clamp01(s! / 100);
	const lightness = clamp01(l! / 100);
	const value = lightness + saturation * Math.min(lightness, 1 - lightness);
	const hsvSaturation = value === 0 ? 0 : 2 * (1 - lightness / value);
	return hsvToRgb(h!, hsvSaturation, value);
}

function hsiFromRgb(rgb: Rgb, hueFallback: number): number[] {
	const { r, g, b } = normalized(rgb);
	const intensity = (r + g + b) / 3;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	if (max === min) {
		return [wrapHue(hueFallback), 0, intensity * 100];
	}
	const saturation = intensity === 0 ? 0 : 1 - min / intensity;
	return [rgbToHsv(rgb).h, saturation * 100, intensity * 100];
}

function hsiToRgb([h, s, i]: number[]): Rgb {
	const hue = wrapHue(h!);
	const saturation = clamp01(s! / 100);
	const intensity = clamp01(i! / 100);
	const sector = Math.PI / 3;
	const factor = (angle: number) =>
		(intensity * (1 + (saturation * Math.cos(angle)) / Math.cos(sector - angle)));
	const angle = (hue * Math.PI) / 180;

	if (hue < 120) {
		const blue = intensity * (1 - saturation);
		const red = factor(angle);
		const green = 3 * intensity - (red + blue);
		return { r: red * 255, g: green * 255, b: blue * 255 };
	}
	if (hue < 240) {
		const local = ((hue - 120) * Math.PI) / 180;
		const red = intensity * (1 - saturation);
		const green = factor(local);
		const blue = 3 * intensity - (red + green);
		return { r: red * 255, g: green * 255, b: blue * 255 };
	}
	const local = ((hue - 240) * Math.PI) / 180;
	const green = intensity * (1 - saturation);
	const blue = factor(local);
	const red = 3 * intensity - (green + blue);
	return { r: red * 255, g: green * 255, b: blue * 255 };
}

function hsyFromRgb(rgb: Rgb, hueFallback: number): number[] {
	const hsv = rgbToHsv(rgb);
	return [
		hsv.s === 0 ? wrapHue(hueFallback) : hsv.h,
		hsv.s * 100,
		rgbLuma(rgb) * 100,
	];
}

function hsyToRgb([h, s, y]: number[]): Rgb {
	const saturation = clamp01(s! / 100);
	const brightness = clamp01(y! / 100);
	// The pure-hue color at full value gives the luma contributed by each
	// channel; dividing the target luma by it recovers the HSV value.
	const full = hsvToRgb(h!, saturation, 1);
	const luma = (LUMA_R * full.r + LUMA_G * full.g + LUMA_B * full.b) / 255;
	const value = luma <= 0 ? 0 : clamp01(brightness / luma);
	return hsvToRgb(h!, saturation, value);
}

function oklabFromRgb(rgb: Rgb): number[] {
	const { l, a, b } = rgbToOklab(rgb);
	return [l, a, b];
}

function oklabToRgbValues([l, a, b]: number[]): Rgb {
	return oklabToRgb({ l: l!, a: a!, b: b! });
}

function oklchFromRgb(rgb: Rgb, hueFallback: number): number[] {
	const { l, a, b } = rgbToOklab(rgb);
	const chroma = Math.hypot(a, b);
	const hue = chroma < 1e-6 ? wrapHue(hueFallback) : wrapHue((Math.atan2(b, a) * 180) / Math.PI);
	return [l, chroma, hue];
}

function oklchToRgb([l, c, h]: number[]): Rgb {
	const chroma = Math.max(0, c!);
	const hue = (h! * Math.PI) / 180;
	return oklabToRgb({
		l: l!,
		a: chroma * Math.cos(hue),
		b: chroma * Math.sin(hue),
	});
}

function cmykFromRgb(rgb: Rgb): number[] {
	const { r, g, b } = normalized(rgb);
	const key = 1 - Math.max(r, g, b);
	if (key >= 1) return [0, 0, 0, 100];
	return [
		((1 - r - key) / (1 - key)) * 100,
		((1 - g - key) / (1 - key)) * 100,
		((1 - b - key) / (1 - key)) * 100,
		key * 100,
	];
}

function cmykToRgb([c, m, y, k]: number[]): Rgb {
	const key = 1 - clamp01(k! / 100);
	return {
		r: (1 - clamp01(c! / 100)) * key * 255,
		g: (1 - clamp01(m! / 100)) * key * 255,
		b: (1 - clamp01(y! / 100)) * key * 255,
	};
}

function percentageChannel(id: string, label: string, name: string): ColorChannel {
	return { id, label, name, min: 0, max: 100, step: 1, precision: 0 };
}

function hueChannelDef(): ColorChannel {
	return { id: "h", label: "H", name: "Hue", min: 0, max: 359, step: 1, precision: 0 };
}

/** Wraps the model-specific converters in the shared hex-in/hex-out shape. */
function defineModel(
	id: ColorModelId,
	label: string,
	channels: ColorChannel[],
	fromRgb: (rgb: Rgb, hueFallback: number) => number[],
	toRgb: (values: number[]) => Rgb,
	hueChannel: number | null = channels.findIndex((channel) => channel.id === "h"),
): ColorModel {
	return {
		id,
		label,
		channels,
		hueChannel: hueChannel === -1 ? null : hueChannel,
		fromHex: (hex, hueFallback = 0) => fromRgb(hexToRgb(hex), hueFallback),
		toHex: (values) => {
			const { r, g, b } = toRgb(values);
			return rgbToHex(r, g, b);
		},
	};
}

/** Every color model offered by the picker, in menu order. */
export const COLOR_MODELS: ColorModel[] = [
	defineModel(
		"rgb",
		"RGB",
		[
			{ id: "r", label: "R", name: "Red", min: 0, max: 255, step: 1, precision: 0 },
			{ id: "g", label: "G", name: "Green", min: 0, max: 255, step: 1, precision: 0 },
			{ id: "b", label: "B", name: "Blue", min: 0, max: 255, step: 1, precision: 0 },
		],
		(rgb) => [rgb.r, rgb.g, rgb.b],
		([r, g, b]) => ({ r: r!, g: g!, b: b! }),
		null,
	),
	defineModel(
		"hsl",
		"HSL",
		[hueChannelDef(), percentageChannel("s", "S", "Saturation"), percentageChannel("l", "L", "Lightness")],
		hslFromRgb,
		hslToRgb,
	),
	defineModel(
		"hsv",
		"HSV",
		[hueChannelDef(), percentageChannel("s", "S", "Saturation"), percentageChannel("v", "V", "Value")],
		(rgb, hueFallback) => {
			const hsv = rgbToHsv(rgb);
			return [hsv.s === 0 ? wrapHue(hueFallback) : hsv.h, hsv.s * 100, hsv.v * 100];
		},
		([h, s, v]) => hsvToRgb(h!, clamp01(s! / 100), clamp01(v! / 100)),
	),
	defineModel(
		"hsi",
		"HSI",
		[hueChannelDef(), percentageChannel("s", "S", "Saturation"), percentageChannel("i", "I", "Intensity")],
		hsiFromRgb,
		hsiToRgb,
	),
	defineModel(
		"hsy",
		"HSY′",
		[hueChannelDef(), percentageChannel("s", "S", "Saturation"), percentageChannel("y", "Y", "Luma")],
		hsyFromRgb,
		hsyToRgb,
	),
	defineModel(
		"oklab",
		"OKLab",
		[
			{ id: "l", label: "L", name: "Lightness", min: 0, max: 1, step: 0.001, precision: 3 },
			{ id: "a", label: "a", name: "a axis", min: -0.4, max: 0.4, step: 0.001, precision: 3 },
			{ id: "b", label: "b", name: "b axis", min: -0.4, max: 0.4, step: 0.001, precision: 3 },
		],
		oklabFromRgb,
		oklabToRgbValues,
		null,
	),
	defineModel(
		"oklch",
		"OKLCH",
		[
			{ id: "l", label: "L", name: "Lightness", min: 0, max: 1, step: 0.001, precision: 3 },
			{ id: "c", label: "C", name: "Chroma", min: 0, max: 0.4, step: 0.001, precision: 3 },
			hueChannelDef(),
		],
		oklchFromRgb,
		oklchToRgb,
	),
	defineModel(
		"cmyk",
		"CMYK",
		[
			percentageChannel("c", "C", "Cyan"),
			percentageChannel("m", "M", "Magenta"),
			percentageChannel("y", "Y", "Yellow"),
			percentageChannel("k", "K", "Key"),
		],
		cmykFromRgb,
		cmykToRgb,
		null,
	),
];

/** Looks up a model by id; unknown ids fall back to RGB. */
export function colorModel(id: ColorModelId): ColorModel {
	return COLOR_MODELS.find((model) => model.id === id) ?? COLOR_MODELS[0]!;
}

const HUE_TRACK =
	"linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

const TRACK_SAMPLES = 13;

/**
 * Builds a CSS gradient that previews one channel: it samples the current
 * color while sweeping that channel from its minimum to its maximum.
 */
export function channelTrack(
	model: ColorModel,
	values: number[],
	index: number,
): string {
	const channel = model.channels[index];
	if (!channel) return HUE_TRACK;
	if (channel.id === "h") return HUE_TRACK;

	const stops: string[] = [];
	for (let sample = 0; sample < TRACK_SAMPLES; sample++) {
		const t = sample / (TRACK_SAMPLES - 1);
		const next = [...values];
		next[index] = channel.min + (channel.max - channel.min) * t;
		const percent = Math.round(t * 1000) / 10;
		stops.push(`${model.toHex(next)} ${percent}%`);
	}
	return `linear-gradient(to right, ${stops.join(", ")})`;
}

/** Formats a channel value for the numeric field. */
export function formatChannelValue(channel: ColorChannel, value: number): string {
	if (channel.precision === 0) return String(Math.round(value));
	const fixed = value.toFixed(channel.precision);
	// Avoid "-0.000" for values that rounded away from zero.
	return Number(fixed) === 0 ? (0).toFixed(channel.precision) : fixed;
}
