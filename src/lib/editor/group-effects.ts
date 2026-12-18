/**
 * Non-destructive group effect stacks.
 *
 * Effects are attached to group nodes and run on the group's composited
 * contents at render/export time. The pure helpers here are shared by the
 * compositor, the project file format, and the timeline editor.
 */

import { normalizeHex, packColor } from "./color.js";
import {
	colorVisionLabel,
	normalizeColorBlindnessType,
	normalizeColorVisionIntensity,
	simulateColorVisionPixels,
	type ColorBlindnessType,
} from "./colorblind.js";
import { ditherPixels } from "./dither-filter.js";
import {
	COLOR_CURVE_KEYS,
	COLOR_CURVE_LABELS,
	MAX_BLUR_AMOUNT,
	MAX_BLUR_DIRECTION,
	MAX_BLUR_RADIUS,
	MAX_CORNER_COORD,
	MAX_INDEX_MAP_DIMENSION,
	MAX_ISO_DEADZONE,
	MAX_ISO_ORIGIN,
	MAX_ISO_STEP,
	MAX_KERNEL_VALUE,
	MAX_PIXEL_SIZE,
	MAX_POSTERIZE_COLORS,
	MAX_POSTERIZE_DITHER,
	MAX_SCALE,
	MIN_CORNER_COORD,
	MIN_SCALE,
	brightnessContrastPixels,
	colorCurvesPixels,
	convolutionMatrixPixels,
	cornerPinPixels,
	defaultColorCurves,
	desaturatePixels,
	flatToIsometricPixels,
	gaussianBlurPixels,
	gradientEffectPixels,
	hsvPixels,
	indexMapPixels,
	invertColorsPixels,
	isIdentityCurve,
	lumaPixels,
	normalizeColorCurves,
	offsetScalePixels,
	palettizePixels,
	pixelizePixels,
	posterizePixels,
} from "./effect-filters.js";
import {
	MAX_EFFECT_THICKNESS,
	MAX_SHADOW_OFFSET,
	dropShadowPixels,
	outlinePixels,
	replaceColorPixels,
} from "./filters.js";
import {
	defaultGradientStops,
	gradientMapPixels,
	normalizeGradientSource,
	normalizeGradientSpace,
	normalizeGradientStops,
} from "./gradient-map.js";
import {
	grayscalePixels,
	normalizeGrayscaleBits,
	type GrayscaleBits,
} from "./grayscale.js";
import {
	DEFAULT_SHADER_SOURCE,
	MAX_SHADER_SOURCE_LENGTH,
	renderShaderPixels,
} from "./shader.js";
import type {
	GaussianBlurType,
	GroupEffect,
	GroupEffectKind,
	GroupEffectOptions,
} from "./types.js";

export type GroupEffectCategory =
	| "procedural"
	| "transform"
	| "color"
	| "blur";

export interface GroupEffectKindDefinition {
	id: GroupEffectKind;
	label: string;
	/** Menu grouping; `null` keeps the effect at the top level. */
	category: GroupEffectCategory | null;
}

export const GROUP_EFFECT_CATEGORIES: {
	id: GroupEffectCategory;
	label: string;
}[] = [
	{ id: "procedural", label: "Procedural" },
	{ id: "transform", label: "Transform" },
	{ id: "color", label: "Color" },
	{ id: "blur", label: "Blur" },
];

export const GROUP_EFFECT_KINDS: GroupEffectKindDefinition[] = [
	{ id: "outline", label: "Outline", category: "procedural" },
	{ id: "drop-shadow", label: "Drop shadow", category: "procedural" },
	{ id: "gradient", label: "Gradient", category: "procedural" },
	{ id: "offset-scale", label: "Offset & Scale", category: "transform" },
	{ id: "corner-pin", label: "Corner Pin", category: "transform" },
	{
		id: "flat-to-isometric",
		label: "Flat to Isometric",
		category: "transform",
	},
	{
		id: "convolution-matrix",
		label: "Convolution Matrix",
		category: "color",
	},
	{
		id: "invert-colors",
		label: "Invert Colors",
		category: "color",
	},
	{ id: "desaturate", label: "Desaturation", category: "color" },
	{
		id: "hsv",
		label: "Adjust Hue/Saturation/Value",
		category: "color",
	},
	{
		id: "brightness-contrast",
		label: "Adjust Brightness/Contrast",
		category: "color",
	},
	{ id: "color-curves", label: "Color Curves", category: "color" },
	{ id: "luma", label: "Luma", category: "color" },
	{ id: "palettize", label: "Palettize", category: "color" },
	{ id: "posterize", label: "Posterize", category: "color" },
	{ id: "gradient-map", label: "Gradient map", category: "color" },
	{ id: "color-replace", label: "Color replace", category: "color" },
	{ id: "dither", label: "Dither", category: "color" },
	{ id: "grayscale", label: "Grayscale", category: "color" },
	{ id: "color-blindness", label: "Color-blindness", category: "color" },
	{ id: "index-map", label: "Index Map", category: "color" },
	{ id: "gaussian-blur", label: "Gaussian Blur", category: "blur" },
	{ id: "pixelize", label: "Pixelize", category: "blur" },
	{ id: "custom-shader", label: "Custom shader", category: null },
];

export const GROUP_EFFECT_LABELS: Record<GroupEffectKind, string> = {
	outline: "Outline",
	"drop-shadow": "Drop shadow",
	gradient: "Gradient",
	"offset-scale": "Offset & Scale",
	"corner-pin": "Corner Pin",
	"flat-to-isometric": "Flat to Isometric",
	"convolution-matrix": "Convolution Matrix",
	"invert-colors": "Invert Colors",
	desaturate: "Desaturation",
	hsv: "Adjust Hue/Saturation/Value",
	"brightness-contrast": "Adjust Brightness/Contrast",
	"color-curves": "Color Curves",
	luma: "Luma",
	palettize: "Palettize",
	posterize: "Posterize",
	"gradient-map": "Gradient map",
	"color-replace": "Color replace",
	dither: "Dither",
	grayscale: "Grayscale",
	"color-blindness": "Color-blindness",
	"index-map": "Index Map",
	"gaussian-blur": "Gaussian Blur",
	pixelize: "Pixelize",
	"custom-shader": "Custom shader",
};

export const MAX_GROUP_EFFECTS = 32;

let effectCounter = 0;

function nextEffectId(): string {
	effectCounter = (effectCounter + 1) % 1_000_000;
	return `effect-${Date.now().toString(36)}-${effectCounter.toString(36)}`;
}

const clamp = (value: number, min: number, max: number): number =>
	Math.max(min, Math.min(max, value));

function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	return clamp(Math.round(number), min, max);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	return clamp(number, min, max);
}

function enumOr<T extends string>(
	value: unknown,
	values: readonly T[],
	fallback: T,
): T {
	return typeof value === "string" && (values as readonly string[]).includes(value)
		? (value as T)
		: fallback;
}

function normalizeKernel(value: unknown): number[] {
	const fallback = [0, 0, 0, 0, 1, 0, 0, 0, 0];
	if (!Array.isArray(value)) return fallback;
	const kernel: number[] = [];
	for (let index = 0; index < 9; index++) {
		const raw = value[index];
		const number = typeof raw === "number" ? raw : Number(raw);
		kernel.push(
			Number.isFinite(number)
				? clamp(number, -MAX_KERNEL_VALUE, MAX_KERNEL_VALUE)
				: fallback[index]!,
		);
	}
	return kernel;
}

function normalizeCurveMap(value: unknown) {
	return value === undefined
		? defaultColorCurves()
		: normalizeColorCurves(value);
}

function normalizeOptionalText(value: unknown, maxLength: number): string {
	return typeof value === "string" ? value.slice(0, maxLength) : "";
}

function hexOr(value: unknown, fallback: string): string {
	return typeof value === "string" ? (normalizeHex(value) ?? fallback) : fallback;
}

function boolOr(value: unknown, fallback: boolean): boolean {
	return typeof value === "boolean" ? value : fallback;
}

function normalizePalette(value: unknown): string[] | undefined {
	if (!Array.isArray(value)) return undefined;
	const palette: string[] = [];
	for (const entry of value) {
		const color = typeof entry === "string" ? normalizeHex(entry) : null;
		if (!color || palette.includes(color)) continue;
		palette.push(color);
		if (palette.length >= 256) break;
	}
	return palette;
}

/** Default options for a newly added effect block. */
export function defaultGroupEffectOptions(
	kind: GroupEffectKind,
	paletteColors: readonly string[] = [],
): GroupEffectOptions {
	switch (kind) {
		case "outline":
			return {
				thickness: 1,
				color: "#000000",
				placement: "outside",
				diagonals: true,
			};
		case "drop-shadow":
			return {
				offsetX: 1,
				offsetY: 1,
				spread: 0,
				color: "#000000",
				opacity: 50,
			};
		case "gradient":
			return {
				gradient: defaultGradientStops(),
				gradientSpace: "rgb",
				gradientShape: "linear",
				gradientRepeat: "none",
				gradientDither: false,
				gradientPosition: 0,
				gradientSize: 1,
				gradientAngle: 0,
				gradientPivotX: 0.5,
				gradientPivotY: 0.5,
				gradientCenterX: 0.5,
				gradientCenterY: 0.5,
				gradientRadiusX: 1,
				gradientRadiusY: 1,
				gradientMaskEnabled: false,
				gradientMaskColor: "#000000",
				gradientMaskTolerance: 0,
			};
		case "offset-scale":
			return {
				offsetX: 0,
				offsetY: 0,
				scale: 1,
				wrapAround: false,
			};
		case "corner-pin":
			return {
				cornerTopLeftX: 0,
				cornerTopLeftY: 0,
				cornerTopRightX: 1,
				cornerTopRightY: 0,
				cornerBottomLeftX: 0,
				cornerBottomLeftY: 1,
				cornerBottomRightX: 1,
				cornerBottomRightY: 1,
			};
		case "flat-to-isometric":
			return {
				isoOrigin: 32,
				isoStep: 2,
				isoDeadzone: 0,
			};
		case "convolution-matrix":
			return {
				kernel: [0, 0, 0, 0, 1, 0, 0, 0, 0],
				kernelNormalization: 1,
			};
		case "invert-colors":
			return {
				invertRed: true,
				invertGreen: true,
				invertBlue: true,
				invertAlpha: false,
			};
		case "desaturate":
			return {
				desatRed: true,
				desatGreen: true,
				desatBlue: true,
				desatAlpha: false,
			};
		case "hsv":
			return {
				hueShift: 0,
				saturationShift: 0,
				valueShift: 0,
				hsvWrap: false,
			};
		case "brightness-contrast":
			return {
				bcBrightness: 0,
				bcContrast: 1,
				bcSaturation: 1,
				bcRedValue: 1,
				bcGreenValue: 1,
				bcBlueValue: 1,
				bcRedShift: 0,
				bcGreenShift: 0,
				bcBlueShift: 0,
				bcTintColor: "#ffffff",
				bcTintFactor: 0,
				bcWrap: false,
			};
		case "color-curves":
			return { curves: defaultColorCurves() };
		case "luma":
			return {};
		case "palettize":
			return { palette: normalizePalette(paletteColors) ?? [] };
		case "posterize":
			return { posterizeColors: 2, posterizeDither: 0 };
		case "gaussian-blur":
			return {
				blurType: "xor",
				blurAmount: 4,
				blurRadius: 1,
				blurDirectionX: 1,
				blurDirectionY: 1,
			};
		case "pixelize":
			return { pixelSizeX: 4, pixelSizeY: 4 };
		case "index-map":
			return {
				indexMapPixels: "",
				indexMapWidth: 0,
				indexMapHeight: 0,
				indexMapWrap: false,
				indexMapIncludeAlpha: false,
				indexMapPixelDefault: false,
				indexMapIntermediate: false,
				indexMapOffsetX: 0,
				indexMapOffsetY: 0,
				indexMapScaleX: 1,
				indexMapScaleY: 1,
			};
		case "color-replace":
			return {
				from: "#000000",
				to: "#ffffff",
				tolerance: 0,
				preserveAlpha: true,
			};
		case "dither":
			return {
				method: "ordered",
				matrix: "bayer4",
				serpentine: true,
				target: "two-color",
				lightColor: "#ffffff",
				darkColor: "#000000",
				palette: normalizePalette(paletteColors) ?? [],
			};
		case "gradient-map":
			return {
				gradient: defaultGradientStops(),
				gradientSpace: "rgb",
				gradientSource: "luminance",
				gradientInvert: false,
			};
		case "grayscale":
			return { bits: 8 };
		case "color-blindness":
			return { colorBlindness: "deuteranopia", intensity: 100 };
		case "custom-shader":
			return { shader: DEFAULT_SHADER_SOURCE };
	}
}

export function createGroupEffect(
	kind: GroupEffectKind,
	paletteColors: readonly string[] = [],
): GroupEffect {
	return {
		id: nextEffectId(),
		kind,
		enabled: true,
		options: defaultGroupEffectOptions(kind, paletteColors),
	};
}

export function cloneGroupEffectOptions(
	options: GroupEffectOptions,
): GroupEffectOptions {
	const curves = options.curves
		? (Object.fromEntries(
				Object.entries(options.curves).map(([key, points]) => [
					key,
					(points ?? []).map((point) => ({ ...point })),
				]),
			) as unknown as GroupEffectOptions["curves"])
		: undefined;
	return {
		...options,
		...(options.palette ? { palette: [...options.palette] } : {}),
		...(options.gradient
			? {
					gradient: options.gradient.map((stop) => ({
						...stop,
					})),
				}
			: {}),
		...(options.kernel ? { kernel: [...options.kernel] } : {}),
		...(curves ? { curves } : {}),
	};
}

export function cloneGroupEffect(effect: GroupEffect): GroupEffect {
	return {
		id: effect.id,
		kind: effect.kind,
		enabled: effect.enabled,
		options: cloneGroupEffectOptions(effect.options),
	};
}

export function cloneGroupEffects(
	effects: readonly GroupEffect[],
): GroupEffect[] {
	return effects.map(cloneGroupEffect);
}

export function normalizeGroupEffectOptions(
	kind: GroupEffectKind,
	value: unknown,
	paletteColors: readonly string[] = [],
): GroupEffectOptions {
	const raw = (value ?? {}) as Record<string, unknown>;
	const defaults = defaultGroupEffectOptions(kind, paletteColors);

	switch (kind) {
		case "outline":
			return {
				thickness: clampInteger(
					raw.thickness,
					1,
					MAX_EFFECT_THICKNESS,
					defaults.thickness ?? 1,
				),
				color: hexOr(raw.color, defaults.color ?? "#000000"),
				placement:
					raw.placement === "inside" ? "inside" : "outside",
				diagonals: boolOr(raw.diagonals, true),
			};
		case "drop-shadow":
			return {
				offsetX: clampInteger(
					raw.offsetX,
					-MAX_SHADOW_OFFSET,
					MAX_SHADOW_OFFSET,
					defaults.offsetX ?? 1,
				),
				offsetY: clampInteger(
					raw.offsetY,
					-MAX_SHADOW_OFFSET,
					MAX_SHADOW_OFFSET,
					defaults.offsetY ?? 1,
				),
				spread: clampInteger(
					raw.spread,
					0,
					MAX_EFFECT_THICKNESS,
					defaults.spread ?? 0,
				),
				color: hexOr(raw.color, defaults.color ?? "#000000"),
				opacity: clampInteger(raw.opacity, 0, 100, defaults.opacity ?? 50),
			};
		case "gradient":
			return {
				gradient: normalizeGradientStops(
					raw.gradient,
					defaults.gradient ?? defaultGradientStops(),
				),
				gradientSpace: normalizeGradientSpace(raw.gradientSpace),
				gradientShape: enumOr(
					raw.gradientShape,
					["linear", "radial"] as const,
					"linear",
				),
				gradientRepeat: enumOr(
					raw.gradientRepeat,
					["none", "repeat", "mirrored", "truncate"] as const,
					"none",
				),
				gradientDither: boolOr(raw.gradientDither, false),
				gradientPosition: clampNumber(
					raw.gradientPosition,
					-0.5,
					0.5,
					0,
				),
				gradientSize: clampNumber(raw.gradientSize, 0.01, 2, 1),
				gradientAngle: clampNumber(raw.gradientAngle, 0, 360, 0),
				gradientPivotX: clampNumber(raw.gradientPivotX, -2, 3, 0.5),
				gradientPivotY: clampNumber(raw.gradientPivotY, -2, 3, 0.5),
				gradientCenterX: clampNumber(raw.gradientCenterX, -2, 3, 0.5),
				gradientCenterY: clampNumber(raw.gradientCenterY, -2, 3, 0.5),
				gradientRadiusX: clampNumber(raw.gradientRadiusX, 0.01, 4, 1),
				gradientRadiusY: clampNumber(raw.gradientRadiusY, 0.01, 4, 1),
				gradientMaskEnabled: boolOr(raw.gradientMaskEnabled, false),
				gradientMaskColor: hexOr(raw.gradientMaskColor, "#000000"),
				gradientMaskTolerance: clampInteger(
					raw.gradientMaskTolerance,
					0,
					100,
					0,
				),
			};
		case "offset-scale":
			return {
				offsetX: clampInteger(
					raw.offsetX,
					-MAX_INDEX_MAP_DIMENSION * 4,
					MAX_INDEX_MAP_DIMENSION * 4,
					defaults.offsetX ?? 0,
				),
				offsetY: clampInteger(
					raw.offsetY,
					-MAX_INDEX_MAP_DIMENSION * 4,
					MAX_INDEX_MAP_DIMENSION * 4,
					defaults.offsetY ?? 0,
				),
				scale: clampNumber(
					raw.scale,
					MIN_SCALE,
					MAX_SCALE,
					defaults.scale ?? 1,
				),
				wrapAround: boolOr(raw.wrapAround, false),
			};
		case "corner-pin":
			return {
				cornerTopLeftX: clampNumber(
					raw.cornerTopLeftX,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					0,
				),
				cornerTopLeftY: clampNumber(
					raw.cornerTopLeftY,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					0,
				),
				cornerTopRightX: clampNumber(
					raw.cornerTopRightX,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					1,
				),
				cornerTopRightY: clampNumber(
					raw.cornerTopRightY,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					0,
				),
				cornerBottomLeftX: clampNumber(
					raw.cornerBottomLeftX,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					0,
				),
				cornerBottomLeftY: clampNumber(
					raw.cornerBottomLeftY,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					1,
				),
				cornerBottomRightX: clampNumber(
					raw.cornerBottomRightX,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					1,
				),
				cornerBottomRightY: clampNumber(
					raw.cornerBottomRightY,
					MIN_CORNER_COORD,
					MAX_CORNER_COORD,
					1,
				),
			};
		case "flat-to-isometric":
			return {
				isoOrigin: clampInteger(raw.isoOrigin, 0, MAX_ISO_ORIGIN, 32),
				isoStep: clampInteger(raw.isoStep, 0, MAX_ISO_STEP, 2),
				isoDeadzone: clampInteger(
					raw.isoDeadzone,
					0,
					MAX_ISO_DEADZONE,
					0,
				),
			};
		case "convolution-matrix": {
			const normalization = clampNumber(
				raw.kernelNormalization,
				-MAX_KERNEL_VALUE,
				MAX_KERNEL_VALUE,
				1,
			);
			return {
				kernel: normalizeKernel(raw.kernel),
				kernelNormalization:
					Math.abs(normalization) < 1e-6 ? 1 : normalization,
			};
		}
		case "invert-colors":
			return {
				invertRed: boolOr(raw.invertRed, true),
				invertGreen: boolOr(raw.invertGreen, true),
				invertBlue: boolOr(raw.invertBlue, true),
				invertAlpha: boolOr(raw.invertAlpha, false),
			};
		case "desaturate":
			return {
				desatRed: boolOr(raw.desatRed, true),
				desatGreen: boolOr(raw.desatGreen, true),
				desatBlue: boolOr(raw.desatBlue, true),
				desatAlpha: boolOr(raw.desatAlpha, false),
			};
		case "hsv":
			return {
				hueShift: clampInteger(raw.hueShift, -180, 180, 0),
				saturationShift: clampInteger(
					raw.saturationShift,
					-100,
					100,
					0,
				),
				valueShift: clampInteger(raw.valueShift, -100, 100, 0),
				hsvWrap: boolOr(raw.hsvWrap, false),
			};
		case "brightness-contrast":
			return {
				bcBrightness: clampNumber(raw.bcBrightness, -1, 1, 0),
				bcContrast: clampNumber(raw.bcContrast, 0, 3, 1),
				bcSaturation: clampNumber(raw.bcSaturation, 0, 3, 1),
				bcRedValue: clampNumber(raw.bcRedValue, 0, 1, 1),
				bcGreenValue: clampNumber(raw.bcGreenValue, 0, 1, 1),
				bcBlueValue: clampNumber(raw.bcBlueValue, 0, 1, 1),
				bcRedShift: clampNumber(raw.bcRedShift, -1, 1, 0),
				bcGreenShift: clampNumber(raw.bcGreenShift, -1, 1, 0),
				bcBlueShift: clampNumber(raw.bcBlueShift, -1, 1, 0),
				bcTintColor: hexOr(raw.bcTintColor, "#ffffff"),
				bcTintFactor: clampNumber(raw.bcTintFactor, 0, 1, 0),
				bcWrap: boolOr(raw.bcWrap, false),
			};
		case "color-curves":
			return { curves: normalizeCurveMap(raw.curves) };
		case "luma":
			return {};
		case "palettize":
			return {
				palette:
					normalizePalette(raw.palette) ??
					normalizePalette(paletteColors) ??
					[],
			};
		case "posterize":
			return {
				posterizeColors: clampInteger(
					raw.posterizeColors,
					1,
					MAX_POSTERIZE_COLORS,
					2,
				),
				posterizeDither: clampNumber(
					raw.posterizeDither,
					0,
					MAX_POSTERIZE_DITHER,
					0,
				),
			};
		case "gaussian-blur":
			return {
				blurType: enumOr(
					raw.blurType,
					[
						"xor",
						"monk",
						"nodev-single",
						"nodev-multi",
					] as const,
					"xor",
				) as GaussianBlurType,
				blurAmount: clampInteger(
					raw.blurAmount,
					0,
					MAX_BLUR_AMOUNT,
					4,
				),
				blurRadius: clampNumber(raw.blurRadius, 0, MAX_BLUR_RADIUS, 1),
				blurDirectionX: clampNumber(
					raw.blurDirectionX,
					-MAX_BLUR_DIRECTION,
					MAX_BLUR_DIRECTION,
					1,
				),
				blurDirectionY: clampNumber(
					raw.blurDirectionY,
					-MAX_BLUR_DIRECTION,
					MAX_BLUR_DIRECTION,
					1,
				),
			};
		case "pixelize":
			return {
				pixelSizeX: clampInteger(
					raw.pixelSizeX,
					1,
					MAX_PIXEL_SIZE,
					4,
				),
				pixelSizeY: clampInteger(
					raw.pixelSizeY,
					1,
					MAX_PIXEL_SIZE,
					4,
				),
			};
		case "index-map": {
			const pixels = normalizeOptionalText(raw.indexMapPixels, 16_000_000);
			const mapWidth = clampInteger(
				raw.indexMapWidth,
				0,
				MAX_INDEX_MAP_DIMENSION * 2,
				0,
			);
			const mapHeight = clampInteger(
				raw.indexMapHeight,
				0,
				MAX_INDEX_MAP_DIMENSION * 2,
				0,
			);
			const scaleX = clampNumber(raw.indexMapScaleX, -100, 100, 1);
			const scaleY = clampNumber(raw.indexMapScaleY, -100, 100, 1);
			return {
				indexMapPixels: pixels,
				indexMapWidth: mapWidth,
				indexMapHeight: mapHeight,
				indexMapWrap: boolOr(raw.indexMapWrap, false),
				indexMapIncludeAlpha: boolOr(raw.indexMapIncludeAlpha, false),
				indexMapPixelDefault: boolOr(raw.indexMapPixelDefault, false),
				indexMapIntermediate: boolOr(raw.indexMapIntermediate, false),
				indexMapOffsetX: clampInteger(
					raw.indexMapOffsetX,
					-MAX_INDEX_MAP_DIMENSION * 4,
					MAX_INDEX_MAP_DIMENSION * 4,
					0,
				),
				indexMapOffsetY: clampInteger(
					raw.indexMapOffsetY,
					-MAX_INDEX_MAP_DIMENSION * 4,
					MAX_INDEX_MAP_DIMENSION * 4,
					0,
				),
				indexMapScaleX: Math.abs(scaleX) < 0.01 ? 1 : scaleX,
				indexMapScaleY: Math.abs(scaleY) < 0.01 ? 1 : scaleY,
			};
		}
		case "color-replace":
			return {
				from: hexOr(raw.from, defaults.from ?? "#000000"),
				to: hexOr(raw.to, defaults.to ?? "#ffffff"),
				tolerance: clampInteger(raw.tolerance, 0, 100, 0),
				preserveAlpha: boolOr(raw.preserveAlpha, true),
			};
		case "dither":
			return {
				method: raw.method === "diffusion" ? "diffusion" : "ordered",
				matrix:
					raw.matrix === "bayer2" || raw.matrix === "bayer8"
						? raw.matrix
						: "bayer4",
				serpentine: boolOr(raw.serpentine, true),
				target: raw.target === "palette" ? "palette" : "two-color",
				lightColor: hexOr(raw.lightColor, defaults.lightColor ?? "#ffffff"),
				darkColor: hexOr(raw.darkColor, defaults.darkColor ?? "#000000"),
				palette:
					normalizePalette(raw.palette) ??
					normalizePalette(paletteColors) ??
					[],
			};
		case "gradient-map":
			return {
				gradient: normalizeGradientStops(
					raw.gradient,
					defaults.gradient ?? defaultGradientStops(),
				),
				gradientSpace: normalizeGradientSpace(raw.gradientSpace),
				gradientSource: normalizeGradientSource(raw.gradientSource),
				gradientInvert: boolOr(raw.gradientInvert, false),
			};
		case "grayscale":
			return { bits: normalizeGrayscaleBits(raw.bits) };
		case "color-blindness":
			return {
				colorBlindness: normalizeColorBlindnessType(raw.colorBlindness),
				intensity: normalizeColorVisionIntensity(raw.intensity),
			};
		case "custom-shader": {
			const shader =
				typeof raw.shader === "string" && raw.shader.trim()
					? raw.shader.slice(0, MAX_SHADER_SOURCE_LENGTH)
					: defaults.shader ?? DEFAULT_SHADER_SOURCE;
			return { shader };
		}
	}
}

function isGroupEffectKind(value: unknown): value is GroupEffectKind {
	return GROUP_EFFECT_KINDS.some((entry) => entry.id === value);
}

/** Validates one effect from a project file or an in-memory patch. */
export function normalizeGroupEffect(
	value: unknown,
	paletteColors: readonly string[] = [],
): GroupEffect | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as Record<string, unknown>;
	if (!isGroupEffectKind(raw.kind)) return null;
	const kind = raw.kind;
	return {
		id:
			typeof raw.id === "string" && raw.id.trim()
				? raw.id
				: nextEffectId(),
		kind,
		enabled: raw.enabled !== false,
		options: normalizeGroupEffectOptions(kind, raw.options, paletteColors),
	};
}

/** Validates an effect list, dropping invalid entries and duplicate ids. */
export function normalizeGroupEffects(
	value: unknown,
	paletteColors: readonly string[] = [],
): GroupEffect[] {
	if (!Array.isArray(value)) return [];
	const effects: GroupEffect[] = [];
	const ids = new Set<string>();
	for (const entry of value) {
		const effect = normalizeGroupEffect(entry, paletteColors);
		if (!effect) continue;
		if (ids.has(effect.id)) effect.id = nextEffectId();
		ids.add(effect.id);
		effects.push(effect);
		if (effects.length >= MAX_GROUP_EFFECTS) break;
	}
	return effects;
}

/** Applies one effect to a pixel buffer. Disabled effects are a no-op. */
export function applyGroupEffect(
	pixels: Uint32Array,
	width: number,
	height: number,
	effect: GroupEffect,
): Uint32Array {
	if (!effect.enabled) return pixels;
	const options = effect.options;

	switch (effect.kind) {
		case "outline":
			return outlinePixels(pixels, width, height, {
				thickness: options.thickness ?? 1,
				color: packColor(options.color ?? "#000000"),
				placement: options.placement === "inside" ? "inside" : "outside",
				diagonals: options.diagonals !== false,
			});
		case "drop-shadow":
			return dropShadowPixels(pixels, width, height, {
				offsetX: options.offsetX ?? 1,
				offsetY: options.offsetY ?? 1,
				spread: options.spread ?? 0,
				color: packColor(
					options.color ?? "#000000",
					Math.round(((options.opacity ?? 50) / 100) * 255),
				),
			});
		case "gradient":
			return gradientEffectPixels(pixels, width, height, {
				stops: options.gradient ?? defaultGradientStops(),
				space: normalizeGradientSpace(options.gradientSpace),
				shape: options.gradientShape === "radial" ? "radial" : "linear",
				repeat:
					options.gradientRepeat === "repeat" ||
					options.gradientRepeat === "mirrored" ||
					options.gradientRepeat === "truncate"
						? options.gradientRepeat
						: "none",
				dither: options.gradientDither === true,
				position: options.gradientPosition ?? 0,
				size: options.gradientSize ?? 1,
				angle: options.gradientAngle ?? 0,
				pivotX: options.gradientPivotX ?? 0.5,
				pivotY: options.gradientPivotY ?? 0.5,
				centerX: options.gradientCenterX ?? 0.5,
				centerY: options.gradientCenterY ?? 0.5,
				radiusX: options.gradientRadiusX ?? 1,
				radiusY: options.gradientRadiusY ?? 1,
				maskEnabled: options.gradientMaskEnabled === true,
				maskColor: options.gradientMaskColor ?? "#000000",
				maskTolerance: options.gradientMaskTolerance ?? 0,
			});
		case "offset-scale":
			return offsetScalePixels(pixels, width, height, {
				offsetX: options.offsetX ?? 0,
				offsetY: options.offsetY ?? 0,
				scale: options.scale ?? 1,
				wrapAround: options.wrapAround === true,
			});
		case "corner-pin":
			return cornerPinPixels(pixels, width, height, {
				topLeftX: options.cornerTopLeftX ?? 0,
				topLeftY: options.cornerTopLeftY ?? 0,
				topRightX: options.cornerTopRightX ?? 1,
				topRightY: options.cornerTopRightY ?? 0,
				bottomLeftX: options.cornerBottomLeftX ?? 0,
				bottomLeftY: options.cornerBottomLeftY ?? 1,
				bottomRightX: options.cornerBottomRightX ?? 1,
				bottomRightY: options.cornerBottomRightY ?? 1,
			});
		case "flat-to-isometric":
			return flatToIsometricPixels(pixels, width, height, {
				origin: options.isoOrigin ?? 32,
				isoStep: options.isoStep ?? 2,
				deadzone: options.isoDeadzone ?? 0,
			});
		case "convolution-matrix":
			return convolutionMatrixPixels(pixels, width, height, {
				kernel: options.kernel ?? [0, 0, 0, 0, 1, 0, 0, 0, 0],
				normalization: options.kernelNormalization ?? 1,
			});
		case "invert-colors":
			return invertColorsPixels(pixels, width, height, {
				red: options.invertRed !== false,
				green: options.invertGreen !== false,
				blue: options.invertBlue !== false,
				alpha: options.invertAlpha === true,
			});
		case "desaturate":
			return desaturatePixels(pixels, width, height, {
				red: options.desatRed !== false,
				green: options.desatGreen !== false,
				blue: options.desatBlue !== false,
				alpha: options.desatAlpha === true,
			});
		case "hsv":
			return hsvPixels(pixels, width, height, {
				hue: options.hueShift ?? 0,
				saturation: options.saturationShift ?? 0,
				value: options.valueShift ?? 0,
				wrapOverflowing: options.hsvWrap === true,
			});
		case "brightness-contrast":
			return brightnessContrastPixels(pixels, width, height, {
				brightness: options.bcBrightness ?? 0,
				contrast: options.bcContrast ?? 1,
				saturation: options.bcSaturation ?? 1,
				redValue: options.bcRedValue ?? 1,
				greenValue: options.bcGreenValue ?? 1,
				blueValue: options.bcBlueValue ?? 1,
				redShift: options.bcRedShift ?? 0,
				greenShift: options.bcGreenShift ?? 0,
				blueShift: options.bcBlueShift ?? 0,
				tintColor: options.bcTintColor ?? "#ffffff",
				tintFactor: options.bcTintFactor ?? 0,
				wrapOverflowing: options.bcWrap === true,
			});
		case "color-curves":
			return colorCurvesPixels(pixels, width, height, {
				curves: normalizeColorCurves(options.curves),
			});
		case "luma":
			return lumaPixels(pixels, width, height);
		case "palettize":
			return palettizePixels(pixels, width, height, {
				palette: options.palette ?? [],
			});
		case "posterize":
			return posterizePixels(pixels, width, height, {
				colors: options.posterizeColors ?? 2,
				dither: options.posterizeDither ?? 0,
			});
		case "gaussian-blur":
			return gaussianBlurPixels(pixels, width, height, {
				type: options.blurType ?? "xor",
				amount: options.blurAmount ?? 4,
				radius: options.blurRadius ?? 1,
				directionX: options.blurDirectionX ?? 1,
				directionY: options.blurDirectionY ?? 1,
			});
		case "pixelize":
			return pixelizePixels(pixels, width, height, {
				pixelSizeX: options.pixelSizeX ?? 4,
				pixelSizeY: options.pixelSizeY ?? 4,
			});
		case "index-map":
			return indexMapPixels(pixels, width, height, {
				pixelsBase64: options.indexMapPixels ?? "",
				width: options.indexMapWidth ?? 0,
				height: options.indexMapHeight ?? 0,
				wrapAround: options.indexMapWrap === true,
				includeAlpha: options.indexMapIncludeAlpha === true,
				pixelPositionDefault:
					options.indexMapPixelDefault === true,
				showIntermediate: options.indexMapIntermediate === true,
				offsetX: options.indexMapOffsetX ?? 0,
				offsetY: options.indexMapOffsetY ?? 0,
				scaleX: options.indexMapScaleX ?? 1,
				scaleY: options.indexMapScaleY ?? 1,
			});
		case "color-replace":
			return replaceColorPixels(pixels, width, height, {
				from: packColor(options.from ?? "#000000"),
				to: packColor(options.to ?? "#ffffff"),
				tolerance: options.tolerance ?? 0,
				preserveAlpha: options.preserveAlpha !== false,
			});
		case "dither": {
			const palette = (options.palette ?? []).map((color) => packColor(color));
			const target =
				options.target === "palette" && palette.length >= 2
					? "palette"
					: "two-color";
			return ditherPixels(pixels, width, height, {
				method: options.method === "diffusion" ? "diffusion" : "ordered",
				matrix: options.matrix ?? "bayer4",
				diffusion: "floyd-steinberg",
				serpentine: options.serpentine !== false,
				target,
				lightColor: packColor(options.lightColor ?? "#ffffff"),
				darkColor: packColor(options.darkColor ?? "#000000"),
				palette,
			});
		}
		case "gradient-map":
			return gradientMapPixels(pixels, width, height, {
				stops: options.gradient ?? defaultGradientStops(),
				space: normalizeGradientSpace(options.gradientSpace),
				source: normalizeGradientSource(options.gradientSource),
				invert: options.gradientInvert === true,
			});
		case "grayscale":
			return grayscalePixels(pixels, width, height, {
				bits: normalizeGrayscaleBits(options.bits),
			});
		case "color-blindness":
			return simulateColorVisionPixels(pixels, width, height, {
				type: normalizeColorBlindnessType(options.colorBlindness),
				intensity: normalizeColorVisionIntensity(options.intensity),
			});
		case "custom-shader": {
			const result = renderShaderPixels(
				pixels,
				width,
				height,
				options.shader ?? DEFAULT_SHADER_SOURCE,
			);
			return result.pixels ?? pixels;
		}
	}
}

/** Runs an effect stack left-to-right on a group's composited buffer. */
export function applyGroupEffectChain(
	pixels: Uint32Array,
	width: number,
	height: number,
	effects: readonly GroupEffect[] | undefined,
): Uint32Array {
	if (!effects || effects.length === 0) return pixels;
	let result = pixels;
	for (const effect of effects) {
		if (!effect.enabled) continue;
		result = applyGroupEffect(result, width, height, effect);
	}
	return result;
}

/** Short human-readable detail for a block tooltip. */
export function groupEffectSummary(effect: GroupEffect): string {
	const options = effect.options;
	switch (effect.kind) {
		case "outline":
			return `${options.thickness ?? 1} px ${options.placement === "inside" ? "inside" : "outside"}`;
		case "drop-shadow":
			return `${options.offsetX ?? 1}, ${options.offsetY ?? 1} · ${options.opacity ?? 50}%`;
		case "gradient": {
			const shape = options.gradientShape === "radial" ? "Radial" : "Linear";
			const stops = normalizeGradientStops(options.gradient);
			const repeat =
				options.gradientRepeat && options.gradientRepeat !== "none"
					? ` · ${options.gradientRepeat}`
					: "";
			return `${shape}${repeat} · ${stops.length} stops`;
		}
		case "offset-scale":
			return `${options.offsetX ?? 0}, ${options.offsetY ?? 0} · ${(options.scale ?? 1).toFixed(2)}×`;
		case "corner-pin":
			return `${(options.cornerTopLeftX ?? 0).toFixed(2)}, ${(options.cornerTopLeftY ?? 0).toFixed(2)} → ${(options.cornerBottomRightX ?? 1).toFixed(2)}, ${(options.cornerBottomRightY ?? 1).toFixed(2)}`;
		case "flat-to-isometric":
			return `origin ${options.isoOrigin ?? 32} · step ${options.isoStep ?? 2}`;
		case "convolution-matrix": {
			const kernel = options.kernel ?? [];
			const active = kernel.filter((value) => Math.abs(value) > 1e-6).length;
			return `${active} weights · norm ${options.kernelNormalization ?? 1}`;
		}
		case "invert-colors": {
			const channels = [
				options.invertRed !== false ? "R" : "",
				options.invertGreen !== false ? "G" : "",
				options.invertBlue !== false ? "B" : "",
				options.invertAlpha === true ? "A" : "",
			]
				.filter(Boolean)
				.join("");
			return channels ? `Invert ${channels}` : "No channels";
		}
		case "desaturate": {
			const channels = [
				options.desatRed !== false ? "R" : "",
				options.desatGreen !== false ? "G" : "",
				options.desatBlue !== false ? "B" : "",
				options.desatAlpha === true ? "A" : "",
			]
				.filter(Boolean)
				.join("");
			return channels ? `Desaturate ${channels}` : "No channels";
		}
		case "hsv":
			return `H ${options.hueShift ?? 0}° · S ${options.saturationShift ?? 0} · V ${options.valueShift ?? 0}`;
		case "brightness-contrast":
			return `B ${((options.bcBrightness ?? 0) * 100).toFixed(0)}% · C ${(options.bcContrast ?? 1).toFixed(2)}`;
		case "color-curves": {
			const curves = normalizeColorCurves(options.curves);
			const edited = COLOR_CURVE_KEYS.filter(
				(key) => !isIdentityCurve(curves[key]),
			);
			return edited.length > 0
				? edited.map((key) => COLOR_CURVE_LABELS[key]).join(", ")
				: "Identity";
		}
		case "luma":
			return "Rec. 709 luminance";
		case "palettize":
			return `${options.palette?.length ?? 0} palette colors`;
		case "posterize":
			return `${options.posterizeColors ?? 2} levels · dither ${(options.posterizeDither ?? 0).toFixed(2)}`;
		case "gaussian-blur":
			return `${options.blurType ?? "xor"} · ${options.blurAmount ?? 4} px`;
		case "pixelize":
			return `${options.pixelSizeX ?? 4}×${options.pixelSizeY ?? 4} px`;
		case "index-map": {
			const width = options.indexMapWidth ?? 0;
			const height = options.indexMapHeight ?? 0;
			return width > 0 && height > 0 && options.indexMapPixels
				? `${width}×${height} map`
				: "No map";
		}
		case "color-replace":
			return `${options.from ?? "#000000"} → ${options.to ?? "#ffffff"}`;
		case "dither":
			return options.method === "diffusion"
				? "Error diffusion"
				: `Ordered · ${options.matrix ?? "bayer4"}`;
		case "gradient-map": {
			const stops = normalizeGradientStops(options.gradient);
			const space = normalizeGradientSpace(options.gradientSpace);
			return `${stops.length} stops · ${space === "oklab" ? "OKLab" : "RGB"}`;
		}
		case "grayscale": {
			const bits: GrayscaleBits = normalizeGrayscaleBits(options.bits);
			return `${bits}-bit · ${1 << bits} levels`;
		}
		case "color-blindness": {
			const type: ColorBlindnessType = normalizeColorBlindnessType(
				options.colorBlindness,
			);
			const intensity = normalizeColorVisionIntensity(options.intensity);
			return `${colorVisionLabel(type)} · ${intensity}%`;
		}
		case "custom-shader": {
			const source = options.shader ?? DEFAULT_SHADER_SOURCE;
			const lines = Math.max(1, source.split("\n").length);
			return `WebGL 2 · ${lines} lines`;
		}
	}
}
