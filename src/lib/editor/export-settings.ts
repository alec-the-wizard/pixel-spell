import {
	EXPORT_FORMATS,
	ICON_FORMATS,
	SHEET_METADATA_FORMATS,
	SLICE_METADATA_FORMATS,
	VIDEO_FORMATS,
	type ExportBackground,
	type ExportFormat,
	type ExportLayerScope,
	type ExportTabId,
	type IconFormat,
	type SheetLayout,
	type SheetMetadataChoice,
	type SliceMetadataChoice,
	type VideoFormat,
} from "./export.js";
import {
	IniFile,
	decodeIniList,
	encodeIniList,
	writeIni,
} from "./ini.js";

export type ExportAreaScope = "canvas" | "selection" | "slices";

export const EXPORT_SETTINGS_FILENAME = "pixelspell_export.ini";
export const EXPORT_SETTINGS_STORAGE_KEY = "pixel-spell-export-settings";
export const EXPORT_SETTINGS_SECTIONS = [
	"export",
	"image",
	"spritesheet",
	"video",
	"icon",
] as const;

export interface ExportConfig {
	tab: ExportTabId;
	layerScope: ExportLayerScope;
	/** Selected layer names; missing names are ignored on import. */
	layers: string[];
	areaScope: ExportAreaScope;
	/** Selected slice names; missing names are ignored on import. */
	slices: string[];
	/** Animation/video frame order, or null to use the timeline selection. */
	frames: number[] | null;
	imageFrame: number;
	imageScale: number;
	imageFormat: ExportFormat;
	imageBackground: ExportBackground;
	imageQuality: number;
	imageFileName: string;
	imageGrayscale: boolean;
	imageIndexed: boolean;
	sliceMetadataFormat: SliceMetadataChoice;
	sliceStretchPreview: boolean;
	sheetScale: number;
	sheetLayout: SheetLayout;
	sheetColumns: number;
	sheetSpacing: number;
	sheetFormat: ExportFormat;
	sheetBackground: ExportBackground;
	sheetQuality: number;
	sheetFileName: string;
	sheetGrayscale: boolean;
	sheetIndexed: boolean;
	sheetMetadataFormat: SheetMetadataChoice;
	sheetPivotX: number;
	sheetPivotY: number;
	videoFormat: VideoFormat;
	videoScale: number;
	videoFps: number;
	videoLoop: boolean;
	videoBackground: ExportBackground;
	videoQuality: number;
	videoFileName: string;
	videoIncludeAudio: boolean;
	iconFormat: IconFormat;
	iconFrame: number;
	iconBackground: ExportBackground;
	iconFileName: string;
}

export type PartialExportConfig = Partial<ExportConfig>;

/** Document-independent defaults used when exporting settings before a dialog open. */
export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
	tab: "image",
	layerScope: "all",
	layers: [],
	areaScope: "canvas",
	slices: [],
	frames: null,
	imageFrame: 0,
	imageScale: 1,
	imageFormat: "png",
	imageBackground: "transparent",
	imageQuality: 90,
	imageFileName: "pixel-spell-frame-1.png",
	imageGrayscale: false,
	imageIndexed: false,
	sliceMetadataFormat: "none",
	sliceStretchPreview: false,
	sheetScale: 1,
	sheetLayout: "horizontal",
	sheetColumns: 1,
	sheetSpacing: 0,
	sheetFormat: "png",
	sheetBackground: "transparent",
	sheetQuality: 90,
	sheetFileName: "pixel-spell-spritesheet.png",
	sheetGrayscale: false,
	sheetIndexed: false,
	sheetMetadataFormat: "none",
	sheetPivotX: 50,
	sheetPivotY: 50,
	videoFormat: "gif",
	videoScale: 1,
	videoFps: 12,
	videoLoop: true,
	videoBackground: "transparent",
	videoQuality: 90,
	videoFileName: "pixel-spell.gif",
	videoIncludeAudio: false,
	iconFormat: "ico",
	iconFrame: 0,
	iconBackground: "transparent",
	iconFileName: "pixel-spell.ico",
};

/** Resolves a stored partial export configuration against the defaults. */
export function resolveExportConfig(
	partial: PartialExportConfig,
): ExportConfig {
	return { ...DEFAULT_EXPORT_CONFIG, ...partial };
}

const TABS: readonly ExportTabId[] = ["image", "spritesheet", "video", "icon"];
const LAYER_SCOPES: readonly ExportLayerScope[] = ["all", "selected"];
const AREA_SCOPES: readonly ExportAreaScope[] = ["canvas", "selection", "slices"];
const BACKGROUNDS: readonly ExportBackground[] = ["transparent", "white", "black"];
const LAYOUTS: readonly SheetLayout[] = ["horizontal", "vertical", "grid"];
const EXPORT_FORMAT_IDS = EXPORT_FORMATS.map((entry) => entry.id);
const SHEET_METADATA_IDS = SHEET_METADATA_FORMATS.map((entry) => entry.id);
const SLICE_METADATA_IDS = SLICE_METADATA_FORMATS.map((entry) => entry.id);
const VIDEO_FORMAT_IDS = VIDEO_FORMATS.map((entry) => entry.id);
const ICON_FORMAT_IDS = ICON_FORMATS.map((entry) => entry.id);

function readString(value: unknown): string | null {
	if (typeof value !== "string") return null;
	return value;
}

function readNumber(value: unknown): number | null {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (typeof value !== "string" || !value.trim()) return null;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

function readInt(
	value: unknown,
	min: number,
	max: number,
): number | null {
	const number = readNumber(value);
	if (number === null) return null;
	return Math.max(min, Math.min(max, Math.round(number)));
}

function readClamped(value: unknown, min: number, max: number): number | null {
	const number = readNumber(value);
	if (number === null) return null;
	return Math.max(min, Math.min(max, number));
}

function readBool(value: unknown): boolean | null {
	if (typeof value === "boolean") return value;
	if (typeof value === "number") {
		if (value === 1) return true;
		if (value === 0) return false;
		return null;
	}
	if (typeof value !== "string") return null;
	const normalized = value.trim().toLowerCase();
	if (["true", "1", "yes", "on"].includes(normalized)) return true;
	if (["false", "0", "no", "off"].includes(normalized)) return false;
	return null;
}

function readEnum<T extends string>(
	value: unknown,
	allowed: readonly T[],
): T | null {
	if (typeof value !== "string") return null;
	const normalized = value.trim().toLowerCase();
	return (allowed as readonly string[]).includes(normalized)
		? (normalized as T)
		: null;
}

function readStringList(value: unknown): string[] | null {
	if (Array.isArray(value)) {
		const entries: string[] = [];
		for (const entry of value) {
			if (
				typeof entry !== "string" &&
				typeof entry !== "number" &&
				typeof entry !== "boolean"
			) {
				continue;
			}
			const normalized = String(entry).trim();
			if (normalized) entries.push(normalized.slice(0, 120));
		}
		return entries;
	}
	if (typeof value !== "string") return null;
	return decodeIniList(value)
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0)
		.map((entry) => entry.slice(0, 120));
}

function readNumberList(value: unknown): number[] | null {
	let entries: unknown[];
	if (Array.isArray(value)) {
		entries = value;
	} else if (typeof value === "string") {
		entries = decodeIniList(value);
	} else {
		return null;
	}
	const numbers: number[] = [];
	for (const entry of entries) {
		const parsed = readNumber(entry);
		if (parsed === null) continue;
		const rounded = Math.round(parsed);
		if (rounded < 0 || rounded > 1_000_000) continue;
		numbers.push(rounded);
	}
	return numbers;
}

/**
 * Validates a partial export configuration from either storage JSON or INI
 * values. Unknown or malformed entries are dropped so they leave the current
 * setting untouched.
 */
export function sanitizeExportConfigPartial(
	source: Record<string, unknown>,
): PartialExportConfig {
	const result: PartialExportConfig = {};
	const set = <K extends keyof ExportConfig>(
		key: K,
		value: ExportConfig[K] | null,
	): void => {
		if (value !== null) result[key] = value;
	};

	if ("tab" in source) set("tab", readEnum(source.tab, TABS));
	if ("layerScope" in source) {
		set("layerScope", readEnum(source.layerScope, LAYER_SCOPES));
	}
	if ("layers" in source) set("layers", readStringList(source.layers));
	if ("areaScope" in source) {
		set("areaScope", readEnum(source.areaScope, AREA_SCOPES));
	}
	if ("slices" in source) set("slices", readStringList(source.slices));
	if ("frames" in source) {
		const frames = readNumberList(source.frames);
		if (frames && frames.length > 0) set("frames", frames);
	}

	if ("imageFrame" in source) {
		set("imageFrame", readInt(source.imageFrame, 0, 1_000_000));
	}
	if ("imageScale" in source) set("imageScale", readInt(source.imageScale, 1, 10));
	if ("imageFormat" in source) {
		set("imageFormat", readEnum(source.imageFormat, EXPORT_FORMAT_IDS));
	}
	if ("imageBackground" in source) {
		set(
			"imageBackground",
			readEnum(source.imageBackground, BACKGROUNDS),
		);
	}
	if ("imageQuality" in source) {
		set("imageQuality", readInt(source.imageQuality, 1, 100));
	}
	if ("imageFileName" in source) {
		const name = readString(source.imageFileName);
		if (name !== null) {
			set("imageFileName", name.replace(/[\r\n]/g, " ").slice(0, 120));
		}
	}
	if ("imageGrayscale" in source) {
		set("imageGrayscale", readBool(source.imageGrayscale));
	}
	if ("imageIndexed" in source) {
		set("imageIndexed", readBool(source.imageIndexed));
	}
	if ("sliceMetadataFormat" in source) {
		set(
			"sliceMetadataFormat",
			readEnum(source.sliceMetadataFormat, SLICE_METADATA_IDS),
		);
	}
	if ("sliceStretchPreview" in source) {
		set("sliceStretchPreview", readBool(source.sliceStretchPreview));
	}

	if ("sheetScale" in source) set("sheetScale", readInt(source.sheetScale, 1, 10));
	if ("sheetLayout" in source) {
		set("sheetLayout", readEnum(source.sheetLayout, LAYOUTS));
	}
	if ("sheetColumns" in source) {
		set("sheetColumns", readInt(source.sheetColumns, 1, 4096));
	}
	if ("sheetSpacing" in source) {
		set("sheetSpacing", readInt(source.sheetSpacing, 0, 32));
	}
	if ("sheetFormat" in source) {
		set("sheetFormat", readEnum(source.sheetFormat, EXPORT_FORMAT_IDS));
	}
	if ("sheetBackground" in source) {
		set(
			"sheetBackground",
			readEnum(source.sheetBackground, BACKGROUNDS),
		);
	}
	if ("sheetQuality" in source) {
		set("sheetQuality", readInt(source.sheetQuality, 1, 100));
	}
	if ("sheetFileName" in source) {
		const name = readString(source.sheetFileName);
		if (name !== null) {
			set("sheetFileName", name.replace(/[\r\n]/g, " ").slice(0, 120));
		}
	}
	if ("sheetGrayscale" in source) {
		set("sheetGrayscale", readBool(source.sheetGrayscale));
	}
	if ("sheetIndexed" in source) {
		set("sheetIndexed", readBool(source.sheetIndexed));
	}
	if ("sheetMetadataFormat" in source) {
		set(
			"sheetMetadataFormat",
			readEnum(source.sheetMetadataFormat, SHEET_METADATA_IDS),
		);
	}
	if ("sheetPivotX" in source) {
		set("sheetPivotX", readClamped(source.sheetPivotX, 0, 100));
	}
	if ("sheetPivotY" in source) {
		set("sheetPivotY", readClamped(source.sheetPivotY, 0, 100));
	}

	if ("videoFormat" in source) {
		set("videoFormat", readEnum(source.videoFormat, VIDEO_FORMAT_IDS));
	}
	if ("videoScale" in source) set("videoScale", readInt(source.videoScale, 1, 10));
	if ("videoFps" in source) set("videoFps", readInt(source.videoFps, 1, 60));
	if ("videoLoop" in source) set("videoLoop", readBool(source.videoLoop));
	if ("videoBackground" in source) {
		set(
			"videoBackground",
			readEnum(source.videoBackground, BACKGROUNDS),
		);
	}
	if ("videoQuality" in source) {
		set("videoQuality", readInt(source.videoQuality, 1, 100));
	}
	if ("videoFileName" in source) {
		const name = readString(source.videoFileName);
		if (name !== null) {
			set("videoFileName", name.replace(/[\r\n]/g, " ").slice(0, 120));
		}
	}
	if ("videoIncludeAudio" in source) {
		set("videoIncludeAudio", readBool(source.videoIncludeAudio));
	}

	if ("iconFormat" in source) {
		set("iconFormat", readEnum(source.iconFormat, ICON_FORMAT_IDS));
	}
	if ("iconFrame" in source) {
		set("iconFrame", readInt(source.iconFrame, 0, 1_000_000));
	}
	if ("iconBackground" in source) {
		set("iconBackground", readEnum(source.iconBackground, BACKGROUNDS));
	}
	if ("iconFileName" in source) {
		const name = readString(source.iconFileName);
		if (name !== null) {
			set("iconFileName", name.replace(/[\r\n]/g, " ").slice(0, 120));
		}
	}

	return result;
}

/** Parses only the export sections of an INI file into a partial config. */
export function parseExportSettingsIni(text: string): PartialExportConfig {
	const ini = new IniFile(text);
	const raw: Record<string, unknown> = {};

	const pick = (
		section: string,
		keys: readonly string[],
		target: string,
	): void => {
		for (const key of keys) {
			if (ini.has(section, key)) {
				raw[target] = ini.get(section, key);
				return;
			}
		}
	};

	pick("export", ["tab"], "tab");
	pick("export", ["layerScope"], "layerScope");
	pick("export", ["layers"], "layers");
	pick("export", ["areaScope"], "areaScope");
	pick("export", ["slices"], "slices");
	pick("export", ["frames"], "frames");

	pick("image", ["frame"], "imageFrame");
	pick("image", ["scale"], "imageScale");
	pick("image", ["format"], "imageFormat");
	pick("image", ["background"], "imageBackground");
	pick("image", ["quality"], "imageQuality");
	pick("image", ["fileName"], "imageFileName");
	pick("image", ["grayscale"], "imageGrayscale");
	pick("image", ["indexed"], "imageIndexed");
	pick("image", ["sliceMetadata", "sliceMetadataFormat"], "sliceMetadataFormat");
	pick("image", ["sliceStretchPreview"], "sliceStretchPreview");

	pick("spritesheet", ["scale"], "sheetScale");
	pick("spritesheet", ["layout"], "sheetLayout");
	pick("spritesheet", ["columns"], "sheetColumns");
	pick("spritesheet", ["spacing"], "sheetSpacing");
	pick("spritesheet", ["format"], "sheetFormat");
	pick("spritesheet", ["background"], "sheetBackground");
	pick("spritesheet", ["quality"], "sheetQuality");
	pick("spritesheet", ["fileName"], "sheetFileName");
	pick("spritesheet", ["grayscale"], "sheetGrayscale");
	pick("spritesheet", ["indexed"], "sheetIndexed");
	pick("spritesheet", ["metadata", "metadataFormat"], "sheetMetadataFormat");
	pick("spritesheet", ["pivotX"], "sheetPivotX");
	pick("spritesheet", ["pivotY"], "sheetPivotY");

	pick("video", ["format"], "videoFormat");
	pick("video", ["scale"], "videoScale");
	pick("video", ["fps"], "videoFps");
	pick("video", ["loop"], "videoLoop");
	pick("video", ["background"], "videoBackground");
	pick("video", ["quality"], "videoQuality");
	pick("video", ["fileName"], "videoFileName");
	pick("video", ["includeAudio"], "videoIncludeAudio");

	pick("icon", ["format"], "iconFormat");
	pick("icon", ["frame"], "iconFrame");
	pick("icon", ["background"], "iconBackground");
	pick("icon", ["fileName"], "iconFileName");

	return sanitizeExportConfigPartial(raw);
}

/** Serializes all export settings into the portable `pixelspell_export.ini` format. */
export function serializeExportConfig(config: ExportConfig): string {
	const partial = sanitizeExportConfigPartial(
		config as unknown as Record<string, unknown>,
	);
	const full: ExportConfig = {
		...config,
		...partial,
	};
	return writeIni(
		[
			{
				name: "pixelspell",
				entries: [["type", "export"]],
			},
			{
				name: "export",
				entries: [
					["tab", full.tab],
					["layerScope", full.layerScope],
					["layers", encodeIniList(full.layers)],
					["areaScope", full.areaScope],
					["slices", encodeIniList(full.slices)],
					[
						"frames",
						full.frames && full.frames.length > 0
							? full.frames.join(",")
							: "",
					],
				],
			},
			{
				name: "image",
				entries: [
					["frame", full.imageFrame],
					["scale", full.imageScale],
					["format", full.imageFormat],
					["background", full.imageBackground],
					["quality", full.imageQuality],
					["fileName", full.imageFileName],
					["grayscale", full.imageGrayscale],
					["indexed", full.imageIndexed],
					["sliceMetadata", full.sliceMetadataFormat],
					["sliceStretchPreview", full.sliceStretchPreview],
				],
			},
			{
				name: "spritesheet",
				entries: [
					["scale", full.sheetScale],
					["layout", full.sheetLayout],
					["columns", full.sheetColumns],
					["spacing", full.sheetSpacing],
					["format", full.sheetFormat],
					["background", full.sheetBackground],
					["quality", full.sheetQuality],
					["fileName", full.sheetFileName],
					["grayscale", full.sheetGrayscale],
					["indexed", full.sheetIndexed],
					["metadata", full.sheetMetadataFormat],
					["pivotX", full.sheetPivotX],
					["pivotY", full.sheetPivotY],
				],
			},
			{
				name: "video",
				entries: [
					["format", full.videoFormat],
					["scale", full.videoScale],
					["fps", full.videoFps],
					["loop", full.videoLoop],
					["background", full.videoBackground],
					["quality", full.videoQuality],
					["fileName", full.videoFileName],
					["includeAudio", full.videoIncludeAudio],
				],
			},
			{
				name: "icon",
				entries: [
					["format", full.iconFormat],
					["frame", full.iconFrame],
					["background", full.iconBackground],
					["fileName", full.iconFileName],
				],
			},
		],
		"Pixel Spell export settings\nOnly the export settings present in this file are applied; missing frames, layers, and slices are ignored.",
	);
}

/** Loads the globally saved last-used export configuration as a partial config. */
export function loadStoredExportConfig(): PartialExportConfig {
	try {
		const raw = localStorage.getItem(EXPORT_SETTINGS_STORAGE_KEY);
		if (!raw) return {};
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return {};
		}
		return sanitizeExportConfigPartial(parsed as Record<string, unknown>);
	} catch {
		return {};
	}
}

/** Persists a partial or complete export configuration globally. */
export function saveStoredExportConfig(config: PartialExportConfig): void {
	try {
		localStorage.setItem(EXPORT_SETTINGS_STORAGE_KEY, JSON.stringify(config));
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

export function mergeExportConfigs(
	base: PartialExportConfig,
	patch: PartialExportConfig,
): PartialExportConfig {
	return { ...base, ...patch };
}
