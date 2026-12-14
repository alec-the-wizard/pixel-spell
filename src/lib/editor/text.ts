/**
 * Text tool settings and font rasterization helpers.
 *
 * Text is rendered through the browser's 2D canvas into an alpha coverage
 * bitmap (optionally thresholded to crisp 1-bit edges), then stamped into the
 * active cel through the normal packed-pixel paint path. Rendering stays
 * independent of the editor state so previews and commits always agree.
 */

export const TEXT_SETTINGS_STORAGE_KEY = "pixel-spell-text-tool";
export const TEXT_SIZE_MIN = 4;
export const TEXT_SIZE_MAX = 256;
export const TEXT_LINE_HEIGHT_MIN = 0.6;
export const TEXT_LINE_HEIGHT_MAX = 3;
export const TEXT_MAX_LENGTH = 4096;

export interface TextSettings {
	content: string;
	fontId: string;
	fontSize: number;
	lineHeight: number;
	antialias: boolean;
}

export const DEFAULT_TEXT_SETTINGS: TextSettings = {
	content: "Text",
	fontId: "m5x7",
	fontSize: 16,
	lineHeight: 1.25,
	antialias: false,
};

export function normalizeTextSize(value: unknown, fallback = 16): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	return Math.max(TEXT_SIZE_MIN, Math.min(TEXT_SIZE_MAX, Math.round(number)));
}

export function normalizeTextLineHeight(value: unknown, fallback = 1.25): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	const clamped = Math.max(
		TEXT_LINE_HEIGHT_MIN,
		Math.min(TEXT_LINE_HEIGHT_MAX, number),
	);
	return Math.round(clamped * 100) / 100;
}

export function normalizeTextSettings(value: unknown): TextSettings {
	const source =
		value && typeof value === "object"
			? (value as Partial<Record<keyof TextSettings, unknown>>)
			: {};
	const content =
		typeof source.content === "string"
			? source.content.replace(/\r\n?/g, "\n").slice(0, TEXT_MAX_LENGTH)
			: DEFAULT_TEXT_SETTINGS.content;
	// Migrate the removed m3x6 default from previously stored workspaces.
	const storedFontId =
		typeof source.fontId === "string" && source.fontId.trim()
			? source.fontId
			: DEFAULT_TEXT_SETTINGS.fontId;
	const fontId =
		storedFontId === "m3x6" ? DEFAULT_TEXT_SETTINGS.fontId : storedFontId;
	return {
		content,
		fontId,
		fontSize: normalizeTextSize(source.fontSize, DEFAULT_TEXT_SETTINGS.fontSize),
		lineHeight: normalizeTextLineHeight(
			source.lineHeight,
			DEFAULT_TEXT_SETTINGS.lineHeight,
		),
		antialias:
			typeof source.antialias === "boolean"
				? source.antialias
				: DEFAULT_TEXT_SETTINGS.antialias,
	};
}

export function loadTextSettings(): TextSettings {
	try {
		const raw = localStorage.getItem(TEXT_SETTINGS_STORAGE_KEY);
		if (!raw) return { ...DEFAULT_TEXT_SETTINGS };
		return normalizeTextSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_TEXT_SETTINGS };
	}
}

export function saveTextSettings(settings: TextSettings): void {
	try {
		localStorage.setItem(
			TEXT_SETTINGS_STORAGE_KEY,
			JSON.stringify(normalizeTextSettings(settings)),
		);
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

/** Quotes a family name for use in CSS and canvas `font` strings. */
export function cssFontFamily(family: string): string {
	return `"${family.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export interface TextBitmap {
	width: number;
	height: number;
	/** Per-pixel coverage, 0–255, row-major, cropped to the painted bounds. */
	coverage: Uint8Array;
}

export interface TextRenderOptions {
	text: string;
	fontFamily: string;
	fontSize: number;
	lineHeight: number;
	antialias: boolean;
}

const MAX_TEXTURE_SIDE = 8192;

/**
 * Rasterizes text into a tightly cropped coverage mask. The top-left of the
 * mask is the top-left ink pixel, so placing it at a clicked document pixel is
 * predictable for every font and size.
 */
export function renderTextBitmap(options: TextRenderOptions): TextBitmap | null {
	if (typeof document === "undefined") return null;
	const text = options.text.replace(/\r\n?/g, "\n");
	if (!text.trim()) return null;

	const fontSize = normalizeTextSize(options.fontSize);
	const lineHeight = normalizeTextLineHeight(options.lineHeight);
	const lines = text.split("\n");
	if (lines.length > 512) lines.length = 512;

	const measureCanvas = document.createElement("canvas");
	const measure = measureCanvas.getContext("2d");
	if (!measure) return null;
	const font = `${fontSize}px ${cssFontFamily(options.fontFamily)}`;
	measure.font = font;

	let maxWidth = 0;
	for (const line of lines) {
		if (!line) continue;
		maxWidth = Math.max(maxWidth, measure.measureText(line).width);
	}
	if (maxWidth <= 0) return null;

	const pad = Math.ceil(fontSize * 1.5) + 4;
	const lineStep = Math.max(1, Math.round(fontSize * lineHeight));
	const baselineStart = pad + Math.ceil(fontSize * 1.35);
	const width = Math.min(
		MAX_TEXTURE_SIDE,
		Math.max(1, Math.ceil(maxWidth) + pad * 2),
	);
	const height = Math.min(
		MAX_TEXTURE_SIDE,
		Math.max(
			1,
			baselineStart + Math.ceil(fontSize * 0.8) + (lines.length - 1) * lineStep + pad,
		),
	);
	if (width <= 0 || height <= 0) return null;

	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return null;

	context.clearRect(0, 0, width, height);
	context.font = font;
	context.textAlign = "left";
	context.textBaseline = "alphabetic";
	context.fillStyle = "#ffffff";
	for (let index = 0; index < lines.length; index++) {
		const line = lines[index]!;
		if (!line) continue;
		context.fillText(line, pad, baselineStart + index * lineStep);
	}

	const image = context.getImageData(0, 0, width, height).data;
	const threshold = options.antialias ? 1 : 128;
	let minX = width;
	let minY = height;
	let maxX = -1;
	let maxY = -1;

	for (let y = 0; y < height; y++) {
		const row = y * width;
		for (let x = 0; x < width; x++) {
			const alpha = image[(row + x) * 4 + 3]!;
			if (alpha < threshold) continue;
			if (x < minX) minX = x;
			if (x > maxX) maxX = x;
			if (y < minY) minY = y;
			if (y > maxY) maxY = y;
		}
	}
	if (maxX < minX || maxY < minY) return null;

	const outWidth = maxX - minX + 1;
	const outHeight = maxY - minY + 1;
	const coverage = new Uint8Array(outWidth * outHeight);
	for (let y = 0; y < outHeight; y++) {
		const sourceRow = (minY + y) * width + minX;
		const targetRow = y * outWidth;
		for (let x = 0; x < outWidth; x++) {
			const alpha = image[(sourceRow + x) * 4 + 3]!;
			coverage[targetRow + x] =
				alpha < threshold ? 0 : options.antialias ? alpha : 255;
		}
	}
	return { width: outWidth, height: outHeight, coverage };
}
