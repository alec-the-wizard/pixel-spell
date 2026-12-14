import { desktopApi } from "../desktop/desktop.js";
import m3x6Url from "./assets/fonts/m3x6.ttf?url";
import m5x7Url from "./assets/fonts/m5x7.ttf?url";
import { cssFontFamily } from "./text.js";

export type TextFontSource = "builtin" | "custom" | "system";

export interface TextFont {
	id: string;
	name: string;
	/** CSS/canvas font family name used to draw and preview this font. */
	family: string;
	source: TextFontSource;
	credit?: string;
	license?: string;
}

export const DEFAULT_TEXT_FONT_ID = "m3x6";
export const MAX_CUSTOM_FONTS = 64;
export const MAX_CUSTOM_FONT_BYTES = 20 * 1024 * 1024;
export const FONT_FILE_ACCEPT = ".ttf,.otf,.ttc,.otc,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2";

const CUSTOM_FONT_PREFIX = "custom-";
const SYSTEM_FONT_PREFIX = "system:";
const FONT_EXTENSIONS = new Set([".ttf", ".otf", ".ttc", ".otc", ".woff", ".woff2"]);
const BUILTIN_URLS: Record<string, string> = {
	m3x6: m3x6Url,
	m5x7: m5x7Url,
};

export const BUILTIN_TEXT_FONTS: readonly TextFont[] = [
	{
		id: "m3x6",
		name: "m3x6",
		family: "Pixel Spell m3x6",
		source: "builtin",
		credit: "Daniel Linssen",
		license: "CC0",
	},
	{
		id: "m5x7",
		name: "m5x7",
		family: "Pixel Spell m5x7",
		source: "builtin",
		credit: "Daniel Linssen",
		license: "CC0",
	},
];

export const fontLibrary = $state<{
	custom: TextFont[];
	system: TextFont[];
	customLoaded: boolean;
	systemLoaded: boolean;
	systemLoading: boolean;
	systemError: string;
	revision: number;
}>({
	custom: [],
	system: [],
	customLoaded: false,
	systemLoaded: false,
	systemLoading: false,
	systemError: "",
	revision: 0,
});

const loadedFontIds = new Set<string>();
const loadingFonts = new Map<string, Promise<boolean>>();
const loadedFaces = new Map<string, FontFace>();
const customBytes = new Map<string, Uint8Array>();
let idCounter = 0;

/* --------------------------------------------------------------------------
   IndexedDB persistence for user-added font files
   -------------------------------------------------------------------------- */

const DB_NAME = "pixel-spell-fonts";
const DB_VERSION = 1;
const STORE_NAME = "fonts";

interface StoredCustomFont {
	id: string;
	name: string;
	bytes: Uint8Array;
	addedAt: number;
}

let databasePromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
	if (databasePromise) return databasePromise;
	databasePromise = new Promise((resolve) => {
		if (typeof indexedDB === "undefined") {
			resolve(null);
			return;
		}
		try {
			const request = indexedDB.open(DB_NAME, DB_VERSION);
			request.onupgradeneeded = () => {
				const database = request.result;
				if (!database.objectStoreNames.contains(STORE_NAME)) {
					database.createObjectStore(STORE_NAME, { keyPath: "id" });
				}
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => resolve(null);
			request.onblocked = () => resolve(null);
		} catch {
			resolve(null);
		}
	});
	return databasePromise;
}

function isStoredCustomFont(value: unknown): value is StoredCustomFont {
	if (!value || typeof value !== "object") return false;
	const record = value as Partial<StoredCustomFont>;
	return (
		typeof record.id === "string" &&
		record.id.length > 0 &&
		typeof record.name === "string" &&
		record.bytes instanceof Uint8Array &&
		record.bytes.length > 0
	);
}

function readStoredFonts(): Promise<StoredCustomFont[]> {
	return openDatabase().then(
		(database) =>
			new Promise((resolve) => {
				if (!database) {
					resolve([]);
					return;
				}
				try {
					const transaction = database.transaction(STORE_NAME, "readonly");
					const request = transaction.objectStore(STORE_NAME).getAll();
					request.onsuccess = () => {
						const records = Array.isArray(request.result) ? request.result : [];
						resolve(records.filter(isStoredCustomFont));
					};
					request.onerror = () => resolve([]);
					transaction.onabort = () => resolve([]);
				} catch {
					resolve([]);
				}
			}),
	);
}

async function writeStoredFont(record: StoredCustomFont): Promise<void> {
	const database = await openDatabase();
	if (!database) return;
	await new Promise<void>((resolve) => {
		try {
			const transaction = database.transaction(STORE_NAME, "readwrite");
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => resolve();
			transaction.onabort = () => resolve();
			transaction.objectStore(STORE_NAME).put(record);
		} catch {
			resolve();
		}
	});
}

async function deleteStoredFont(id: string): Promise<void> {
	const database = await openDatabase();
	if (!database) return;
	await new Promise<void>((resolve) => {
		try {
			const transaction = database.transaction(STORE_NAME, "readwrite");
			transaction.oncomplete = () => resolve();
			transaction.onerror = () => resolve();
			transaction.onabort = () => resolve();
			transaction.objectStore(STORE_NAME).delete(id);
		} catch {
			resolve();
		}
	});
}

let customLibraryPromise: Promise<void> | null = null;

/** Loads user-added font files from IndexedDB once per session. */
export function ensureCustomFontLibraryLoaded(): Promise<void> {
	if (customLibraryPromise) return customLibraryPromise;
	customLibraryPromise = (async () => {
		const records = await readStoredFonts();
		records.sort((a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0));
		const seenIds = new Set<string>();
		const names = new Set<string>();
		const custom: TextFont[] = [];
		for (const record of records.slice(0, MAX_CUSTOM_FONTS)) {
			if (record.id.startsWith(CUSTOM_FONT_PREFIX) === false) continue;
			if (seenIds.has(record.id)) continue;
			seenIds.add(record.id);
			let name = normalizeFontName(record.name, "Custom font");
			let unique = 2;
			const base = name;
			while (names.has(name.toLowerCase())) name = `${base} ${unique++}`;
			names.add(name.toLowerCase());
			custom.push({
				id: record.id,
				name,
				family: customFamily(record.id),
				source: "custom",
			});
			customBytes.set(record.id, record.bytes);
		}
		if (custom.length > 0 || !fontLibrary.customLoaded) {
			fontLibrary.custom = custom;
			fontLibrary.customLoaded = true;
			fontLibrary.revision++;
		}
	})();
	return customLibraryPromise;
}

/* --------------------------------------------------------------------------
   Font lookup and loading
   -------------------------------------------------------------------------- */

function normalizeFontName(value: string, fallback: string): string {
	const name = value.trim().replace(/\s+/g, " ");
	return name || fallback;
}

function customFamily(id: string): string {
	return `Pixel Spell Custom ${id}`;
}

function systemFontFromId(id: string): TextFont | null {
	if (!id.startsWith(SYSTEM_FONT_PREFIX)) return null;
	const name = id.slice(SYSTEM_FONT_PREFIX.length).trim();
	if (!name) return null;
	return { id, name, family: name, source: "system" };
}

export function allTextFonts(): TextFont[] {
	return [...BUILTIN_TEXT_FONTS, ...fontLibrary.custom, ...fontLibrary.system];
}

export function findTextFont(id: string): TextFont | undefined {
	return (
		BUILTIN_TEXT_FONTS.find((font) => font.id === id) ??
		fontLibrary.custom.find((font) => font.id === id) ??
		fontLibrary.system.find((font) => font.id === id) ??
		systemFontFromId(id) ??
		undefined
	);
}

export function isTextFontLoaded(id: string): boolean {
	const font = findTextFont(id);
	if (!font) return false;
	if (font.source === "system") return true;
	return loadedFontIds.has(id);
}

/** Loads a built-in or user-added font face so canvas text can draw with it. */
export function ensureTextFontLoaded(id: string): Promise<boolean> {
	if (id.startsWith(CUSTOM_FONT_PREFIX)) {
		return ensureCustomFontLibraryLoaded().then(() => loadFontFace(id));
	}
	return loadFontFace(id);
}

function loadFontFace(id: string): Promise<boolean> {
	const font = findTextFont(id);
	if (!font) return Promise.resolve(false);
	if (font.source === "system" || loadedFontIds.has(id)) {
		return Promise.resolve(true);
	}
	const pending = loadingFonts.get(id);
	if (pending) return pending;

	const task = (async () => {
		if (
			typeof FontFace === "undefined" ||
			typeof document === "undefined" ||
			!document.fonts
		) {
			return false;
		}
		try {
			let source: string | ArrayBuffer;
			if (font.source === "builtin") {
				const url = BUILTIN_URLS[id];
				if (!url) return false;
				source = `url(${JSON.stringify(url)})`;
			} else {
				const bytes = customBytes.get(id);
				if (!bytes) return false;
				source = bytes.buffer.slice(
					bytes.byteOffset,
					bytes.byteOffset + bytes.byteLength,
				) as ArrayBuffer;
			}
			const face = new FontFace(font.family, source);
			await face.load();
			document.fonts.add(face);
			loadedFaces.set(id, face);
			loadedFontIds.add(id);
			fontLibrary.revision++;
			return true;
		} catch {
			return false;
		}
	})();

	loadingFonts.set(id, task);
	return task.finally(() => {
		loadingFonts.delete(id);
	});
}

/** Adds a user-selected font file to the workspace library and loads it. */
export async function addCustomFont(file: File): Promise<TextFont> {
	await ensureCustomFontLibraryLoaded();
	if (fontLibrary.custom.length >= MAX_CUSTOM_FONTS) {
		throw new Error(`You can keep up to ${MAX_CUSTOM_FONTS} custom fonts.`);
	}
	const dot = file.name.lastIndexOf(".");
	const extension = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
	if (!FONT_EXTENSIONS.has(extension)) {
		throw new Error("Choose a TTF, OTF, TTC, OTC, WOFF, or WOFF2 font file.");
	}
	if (file.size <= 0) throw new Error("That font file is empty.");
	if (file.size > MAX_CUSTOM_FONT_BYTES) {
		throw new Error(
			`Font files are limited to ${Math.round(MAX_CUSTOM_FONT_BYTES / (1024 * 1024))} MB.`,
		);
	}
	if (
		typeof FontFace === "undefined" ||
		typeof document === "undefined" ||
		!document.fonts
	) {
		throw new Error("This environment cannot load font files.");
	}

	const bytes = new Uint8Array(await file.arrayBuffer());
	idCounter++;
	const id = `${CUSTOM_FONT_PREFIX}${Date.now().toString(36)}-${idCounter.toString(36)}`;
	const family = customFamily(id);
	let face: FontFace;
	try {
		face = new FontFace(family, bytes.buffer.slice(0) as ArrayBuffer);
		await face.load();
	} catch {
		throw new Error("That file could not be loaded as a font.");
	}

	const baseName = normalizeFontName(
		dot >= 0 ? file.name.slice(0, dot).replace(/[_]+/g, " ") : file.name,
		"Custom font",
	);
	const names = new Set(fontLibrary.custom.map((font) => font.name.toLowerCase()));
	let name = baseName;
	let suffix = 2;
	while (names.has(name.toLowerCase())) name = `${baseName} ${suffix++}`;

	const font: TextFont = { id, name, family, source: "custom" };
	document.fonts.add(face);
	loadedFaces.set(id, face);
	loadedFontIds.add(id);
	customBytes.set(id, bytes);
	fontLibrary.custom = [...fontLibrary.custom, font];
	fontLibrary.revision++;
	await writeStoredFont({ id, name, bytes, addedAt: Date.now() });
	return font;
}

export function deleteCustomFont(id: string): boolean {
	const font = fontLibrary.custom.find((entry) => entry.id === id);
	if (!font) return false;
	const face = loadedFaces.get(id);
	if (face) {
		try {
			document.fonts.delete(face);
		} catch {
			// Face may already be gone after a hot reload.
		}
	}
	loadedFaces.delete(id);
	loadedFontIds.delete(id);
	customBytes.delete(id);
	fontLibrary.custom = fontLibrary.custom.filter((entry) => entry.id !== id);
	fontLibrary.revision++;
	void deleteStoredFont(id);
	return true;
}

/* --------------------------------------------------------------------------
   Desktop system font enumeration
   -------------------------------------------------------------------------- */

let systemFontsPromise: Promise<void> | null = null;

/** Loads installed font families in the Electron desktop app. */
export function loadSystemFonts(): Promise<void> {
	if (systemFontsPromise) return systemFontsPromise;
	if (fontLibrary.systemLoaded) return Promise.resolve();
	const api = desktopApi();
	if (!api) {
		fontLibrary.systemLoaded = true;
		return Promise.resolve();
	}
	fontLibrary.systemLoading = true;
	fontLibrary.systemError = "";
	systemFontsPromise = (async () => {
		try {
			const names = await api.listSystemFonts();
			fontLibrary.system = names.map((name) => ({
				id: `${SYSTEM_FONT_PREFIX}${name}`,
				name,
				family: name,
				source: "system",
			}));
			fontLibrary.systemLoaded = true;
		} catch {
			fontLibrary.systemError = "Installed fonts could not be listed.";
		} finally {
			fontLibrary.systemLoading = false;
			fontLibrary.revision++;
			systemFontsPromise = null;
		}
	})();
	return systemFontsPromise;
}

/** Style helper for previewing a font in HTML. */
export function fontFamilyStyle(font: TextFont): string {
	return `font-family: ${cssFontFamily(font.family)};`;
}

// Start loading user fonts immediately so a previously selected custom font is
// available as soon as the text tool opens.
void ensureCustomFontLibraryLoaded();
