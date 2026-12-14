import { hexToRgb, normalizeHex, rgbToHsv, rgbToOklab } from "./color.js";
import { uid } from "./doc.js";

/**
 * A compact 32-color palette based on PICO-8 plus a handful of useful
 * low-saturation tones for UI-friendly pixel work.
 */
export const DEFAULT_PALETTE = [
	"#000000",
	"#1d2b53",
	"#7e2553",
	"#008751",
	"#ab5236",
	"#5f574f",
	"#c2c3c7",
	"#fff1e8",
	"#ff004d",
	"#ffa300",
	"#ffec27",
	"#00e436",
	"#29adff",
	"#83769c",
	"#ff77a8",
	"#ffccaa",
	"#291814",
	"#111d35",
	"#422136",
	"#125359",
	"#742f29",
	"#49333b",
	"#a28879",
	"#f3ef7d",
	"#be1250",
	"#ff6c24",
	"#a8e72e",
	"#00b543",
	"#065ab5",
	"#754665",
	"#ff6e59",
	"#ff9d81",
];

export const MAX_PALETTE_COLORS = 256;
export const DEFAULT_PALETTE_ID = "default";
const STORAGE_KEY = "pixel-spell-palettes";
const STORAGE_VERSION = 2;

/**
 * Finds the perceptually closest palette entry. Used when the palette is
 * locked so the color picker can snap to an available color without changing
 * the hue ordering of the palette itself.
 */
export function nearestPaletteColor(
	colors: string[],
	hex: string,
): string | null {
	if (colors.length === 0) return null;
	const target = rgbToOklab(hexToRgb(hex));
	let best: string | null = null;
	let bestDistance = Infinity;

	for (const color of colors) {
		const candidate = rgbToOklab(hexToRgb(color));
		const dl = candidate.l - target.l;
		const da = candidate.a - target.a;
		const db = candidate.b - target.b;
		const distance = dl * dl + da * da + db * db;
		if (distance < bestDistance) {
			bestDistance = distance;
			best = color;
		}
	}
	return best;
}

/** How the color list is ordered. `original` is the add/import order. */
export type PaletteSortMode = "original" | "hue" | "saturation" | "lightness";

export interface Palette {
	id: string;
	name: string;
	colors: string[];
	/** Original add/import order, used by the "Original order" sort option. */
	originalColors?: string[];
	/** Last applied sort mode; missing means original order. */
	sortMode?: PaletteSortMode;
}

export function createDefaultPalette(): Palette {
	return {
		id: DEFAULT_PALETTE_ID,
		name: "Default",
		colors: [...DEFAULT_PALETTE],
		originalColors: [...DEFAULT_PALETTE],
		sortMode: "original",
	};
}

/**
 * True when a palette is still the untouched default palette. The last palette
 * cannot be deleted in that state, since deleting it would recreate the same
 * palette immediately.
 */
export function isUnmodifiedDefaultPalette(palette: Palette): boolean {
	if (palette.id !== DEFAULT_PALETTE_ID) return false;
	if (palette.name !== "Default") return false;
	if ((palette.sortMode ?? "original") !== "original") return false;
	return (
		palette.colors.length === DEFAULT_PALETTE.length &&
		palette.colors.every((color, index) => color === DEFAULT_PALETTE[index])
	);
}

export function isPaletteSortMode(value: unknown): value is PaletteSortMode {
	return (
		value === "original" ||
		value === "hue" ||
		value === "saturation" ||
		value === "lightness"
	);
}

/**
 * Returns a sorted copy of a palette. Sorting is always based on the original
 * add/import order, so choosing another mode does not depend on the previous
 * sort. `original` simply returns a copy of that order.
 */
export function sortPaletteColors(
	colors: string[],
	mode: PaletteSortMode,
): string[] {
	if (mode === "original") return [...colors];

	return colors
		.map((color, index) => {
			const hsv = rgbToHsv(hexToRgb(color));
			const key: [number, number, number] =
				mode === "hue"
					? [hsv.h, hsv.s, hsv.v]
					: mode === "saturation"
						? [hsv.s, hsv.h, hsv.v]
						: [hsv.v, hsv.h, hsv.s];
			return { color, index, key };
		})
		.sort(
			(a, b) =>
				a.key[0] - b.key[0] ||
				a.key[1] - b.key[1] ||
				a.key[2] - b.key[2] ||
				a.index - b.index,
		)
		.map((entry) => entry.color);
}

/**
 * Moves one palette entry to an insertion index in the visible order and
 * returns a new array. `insertAt` is a gap index (0..colors.length), so
 * dropping an entry into the gap before the following color lands it there.
 */
export function reorderPaletteColor(
	colors: readonly string[],
	from: number,
	insertAt: number,
): string[] {
	const next = [...colors];
	if (!Number.isInteger(from) || from < 0 || from >= next.length) return next;

	const [moved] = next.splice(from, 1);
	if (moved === undefined) return next;

	const clamped = Math.max(
		0,
		Math.min(Math.round(insertAt), colors.length),
	);
	const target = Math.max(
		0,
		Math.min(clamped - (from < clamped ? 1 : 0), next.length),
	);
	next.splice(target, 0, moved);
	return next;
}

/** True when both arrays contain the same colors, including duplicates. */
function sameColorSet(a: string[], b: string[]): boolean {
	if (a.length !== b.length) return false;
	const counts = new Map<string, number>();
	for (const color of a) counts.set(color, (counts.get(color) ?? 0) + 1);
	for (const color of b) {
		const count = counts.get(color);
		if (!count) return false;
		counts.set(color, count - 1);
	}
	return true;
}

function normalizePaletteColors(value: unknown): string[] {
	if (!Array.isArray(value)) return [];
	const colors: string[] = [];
	for (const entry of value) {
		if (typeof entry !== "string") continue;
		const normalized = normalizeHex(entry);
		if (!normalized) continue;
		colors.push(normalized);
		if (colors.length >= MAX_PALETTE_COLORS) break;
	}
	return colors;
}

function fallbackPaletteState(): {
	palettes: Palette[];
	activeId: string;
	locked: boolean;
} {
	const defaultPalette = createDefaultPalette();
	return {
		palettes: [defaultPalette],
		activeId: defaultPalette.id,
		locked: false,
	};
}

/** Loads workspace palettes from localStorage. */
export function loadPaletteState(): {
	palettes: Palette[];
	activeId: string;
	locked: boolean;
} {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return fallbackPaletteState();

		const parsed = JSON.parse(raw) as {
			version?: unknown;
			palettes?: unknown;
			activeId?: unknown;
			locked?: unknown;
		};
		const palettes: Palette[] = [];
		const usedIds = new Set<string>();

		if (Array.isArray(parsed.palettes)) {
			for (const entry of parsed.palettes) {
				if (palettes.length >= 100) break;
				if (!entry || typeof entry !== "object") continue;
				const rawPalette = entry as Partial<Palette>;
				const id =
					typeof rawPalette.id === "string" &&
					rawPalette.id &&
					!usedIds.has(rawPalette.id)
						? rawPalette.id
						: uid("palette");
				if (usedIds.has(id)) continue;
				usedIds.add(id);

				const name =
					typeof rawPalette.name === "string" && rawPalette.name.trim()
						? rawPalette.name.trim().slice(0, 40)
						: `Palette ${palettes.length + 1}`;
				const colors = normalizePaletteColors(rawPalette.colors);
				const savedOriginal = normalizePaletteColors(
					rawPalette.originalColors,
				);
				const originalColors = sameColorSet(colors, savedOriginal)
					? savedOriginal
					: [...colors];
				const sortMode = isPaletteSortMode(rawPalette.sortMode)
					? rawPalette.sortMode
					: "original";
				palettes.push({
					id,
					name,
					colors,
					originalColors,
					sortMode,
				});
			}
		}

		// Older records only persisted custom palettes, so add a pristine default
		// once while upgrading. Newer records keep the user's palette list,
		// including a deleted default palette.
		const legacy = parsed.version !== STORAGE_VERSION;
		if (
			legacy &&
			!palettes.some((palette) => palette.id === DEFAULT_PALETTE_ID)
		) {
			palettes.unshift(createDefaultPalette());
		}
		if (palettes.length === 0) {
			palettes.push(createDefaultPalette());
		}

		const storedActive =
			typeof parsed.activeId === "string" &&
			palettes.some((palette) => palette.id === parsed.activeId)
				? parsed.activeId
				: null;
		return {
			palettes,
			activeId: storedActive ?? palettes[0]!.id,
			locked: parsed.locked === true,
		};
	} catch {
		return fallbackPaletteState();
	}
}

/** Persists every workspace palette, including the editable default palette. */
export function savePaletteState(
	palettes: Palette[],
	activeId: string,
	locked = false,
): void {
	try {
		const stored = palettes.map((palette) => ({
			id: palette.id,
			name: palette.name,
			colors: [...palette.colors],
			originalColors: [...(palette.originalColors ?? palette.colors)],
			sortMode: palette.sortMode ?? "original",
		}));
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				version: STORAGE_VERSION,
				palettes: stored,
				activeId,
				locked,
			}),
		);
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}
