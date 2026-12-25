import { COLOR_VISION_OPTIONS } from "./colorblind.js";
import { normalizeHex } from "./color.js";
import { COMMANDS } from "./commands.js";
import {
	editor,
	HISTORY_LIMIT_MAX,
	HISTORY_LIMIT_MIN,
	PREVIEW_ZOOM_MAX,
	PREVIEW_ZOOM_MIN,
} from "./editor.svelte.js";
import {
	EXPORT_SETTINGS_SECTIONS,
	type PartialExportConfig,
	parseExportSettingsIni,
} from "./export-settings.js";
import { IniFile, decodeIniList, encodeIniList, writeIni } from "./ini.js";
import { keybindings } from "./keybindings.svelte.js";
import { LAYOUT_PRESETS, layout } from "./layout.svelte.js";
import {
	CUSTOM_THEME_FIELDS,
	normalizeCheckerPixelSize,
	normalizeUiScale,
	preferences,
	type ThemeMode,
} from "./preferences.svelte.js";
import { toolLayout } from "./tool-layout.svelte.js";
import { TOOLS } from "./tools.js";
import type {
	GradientDither,
	GradientShape,
	IsoBoxEdgeMode,
	ShadingMode,
	ShapeKind,
	ToolId,
} from "./types.js";

export const GLOBAL_SETTINGS_FILENAME = "pixelspell.ini";

export interface GlobalSettingsImportResult {
	/** Number of recognized values that passed validation and were applied. */
	applied: number;
	/** True when the file contained at least one Pixel Spell settings section. */
	recognized: boolean;
}

const GLOBAL_SECTIONS = [
	"general",
	"theme",
	"canvas",
	"accessibility",
	"grid",
	"view",
	"tools",
	"tool-options",
	"keybindings",
	"text",
	"onion",
	"color",
	"history",
	"desktop",
] as const;

const TOOL_IDS = new Set<string>(TOOLS.map((tool) => tool.id));
const COLOR_VISION_IDS = new Set<string>(
	COLOR_VISION_OPTIONS.map((option) => option.id),
);
const LAYOUT_IDS = new Set<string>(LAYOUT_PRESETS.map((preset) => preset.id));

function parseBool(value: string | undefined): boolean | null {
	if (value === undefined) return null;
	const normalized = value.trim().toLowerCase();
	if (["true", "1", "yes", "on"].includes(normalized)) return true;
	if (["false", "0", "no", "off"].includes(normalized)) return false;
	return null;
}

function parseNumber(value: string | undefined): number | null {
	if (value === undefined || !value.trim()) return null;
	const number = Number(value);
	return Number.isFinite(number) ? number : null;
}

function parseEnum<T extends string>(
	value: string | undefined,
	allowed: readonly T[],
): T | null {
	if (value === undefined) return null;
	const normalized = value.trim().toLowerCase();
	return (allowed as readonly string[]).includes(normalized)
		? (normalized as T)
		: null;
}

function clampNumber(
	number: number,
	min: number,
	max: number,
	integer = false,
): number {
	const clamped = Math.max(min, Math.min(max, number));
	return integer ? Math.round(clamped) : clamped;
}

/** Serializes every workspace-wide setting into the portable `pixelspell.ini` format. */
export function serializeGlobalSettingsIni(): string {
	const theme = preferences.customTheme;
	const grid = editor.gridSnapshot();
	const toolEntries: [string, string | number | boolean][] = [
		["order", encodeIniList(toolLayout.order)],
	];
	for (const tool of TOOLS) {
		toolEntries.push([tool.id, toolLayout.isEnabled(tool.id)]);
	}
	toolEntries.push(
		["doubleTool", editor.doubleToolEnabled],
		["leftTool", editor.leftTool],
		["rightTool", editor.rightTool],
		["tool", editor.tool],
	);

	const keybindingEntries: [string, string | number | boolean][] = COMMANDS.map(
		(command) => [
			command.id,
			encodeIniList(keybindings.bindings[command.id] ?? []),
		],
	);

	return writeIni(
		[
			{
				name: "pixelspell",
				entries: [["type", "global"]],
			},
			{
				name: "general",
				entries: [
					["uiScale", preferences.uiScale],
					["openLastProjectOnStartup", preferences.openLastProjectOnStartup],
				],
			},
			{
				name: "theme",
				entries: [
					["mode", preferences.themeMode],
					...CUSTOM_THEME_FIELDS.map(
						(field) => [field.key, theme[field.key]] as [string, string],
					),
				],
			},
			{
				name: "canvas",
				entries: [
					["checkerMode", preferences.checkerMode],
					["checkerLight", preferences.checkerLight],
					["checkerDark", preferences.checkerDark],
					["checkerPixelWidth", preferences.checkerPixelWidth],
					["checkerPixelHeight", preferences.checkerPixelHeight],
				],
			},
			{
				name: "accessibility",
				entries: [["reducedMotion", preferences.reducedMotion]],
			},
			{
				name: "grid",
				entries: [
					["enabled", grid.enabled],
					["pixelEnabled", grid.pixelEnabled],
					["gridColor", grid.gridColor],
					["gridAlpha", grid.gridAlpha],
					["pixelGridColor", grid.pixelGridColor],
					["pixelGridAlpha", grid.pixelGridAlpha],
					["mode", grid.mode],
					["width", grid.width],
					["height", grid.height],
					["offsetX", grid.offsetX],
					["offsetY", grid.offsetY],
					["hexOrientation", grid.hexOrientation],
				],
			},
			{
				name: "view",
				entries: [
					["layout", layout.preset],
					["showRulers", editor.showRulers],
					["showMouseGuides", editor.showMouseGuides],
					["showSlices", editor.showSlices],
					["showTimeline", editor.showTimeline],
					["showTileset", editor.showTileset],
					["show3dObjects", editor.show3dObjects],
					["showPreview", editor.showPreview],
					["showReferenceBoard", editor.showReferenceBoard],
					["showBrushPreview", editor.showBrushPreview],
					["previewColorVision", editor.previewColorVision],
					["previewZoom", editor.previewZoom],
				],
			},
			{
				name: "tools",
				entries: toolEntries,
			},
			{
				name: "tool-options",
				entries: [
					["brushSize", editor.brushSize],
					["brushOpacity", editor.brushOpacity],
					["ditherAlign", editor.ditherAlign],
					["ditherOffsetX", editor.ditherOffsetX],
					["ditherOffsetY", editor.ditherOffsetY],
					["sprayRadius", editor.sprayRadius],
					["sprayRate", editor.sprayRate],
					["blurRadius", editor.blurRadius],
					["blurPower", editor.blurPower],
					["jumbleRadius", editor.jumbleRadius],
					["jumblePower", editor.jumblePower],
					["shadingRadius", editor.shadingRadius],
					["shadingPower", editor.shadingPower],
					["shadingMode", editor.shadingMode],
					["lockAlpha", editor.lockAlpha],
					["shapeFilled", editor.shapeFilled],
					["shapeKind", editor.shapeKind],
					["selectionShape", editor.selectionShape],
					["fillTolerance", editor.fillTolerance],
					["fillContiguous", editor.fillContiguous],
					["gradientTolerance", editor.gradientTolerance],
					["gradientContiguous", editor.gradientContiguous],
					["gradientShape", editor.gradientShape],
					["gradientDither", editor.gradientDither],
					["sampleAllLayers", editor.sampleAllLayers],
					["magicWandDiagonal", editor.magicWandDiagonal],
					["mirrorX", editor.mirrorX],
					["mirrorY", editor.mirrorY],
					["mirrorDiagonalDown", editor.mirrorDiagonalDown],
					["mirrorDiagonalUp", editor.mirrorDiagonalUp],
					["mirrorXOffset", editor.mirrorXOffset],
					["mirrorYOffset", editor.mirrorYOffset],
					["mirrorDiagonalDownOffset", editor.mirrorDiagonalDownOffset],
					["mirrorDiagonalUpOffset", editor.mirrorDiagonalUpOffset],
					["radialEnabled", editor.radialEnabled],
					["radialCount", editor.radialCount],
					["radialCenterX", editor.radialCenterX],
					["radialCenterY", editor.radialCenterY],
					["isometricBoxThickness", editor.isometricBoxThickness],
					["isometricBoxFilled", editor.isometricBoxFilled],
					["isometricBoxEdgeMode", editor.isometricBoxEdgeMode],
					["isometricBoxEdgeOtherColor", editor.isometricBoxEdgeOtherColor],
					["isometricBoxLeftShadeMode", editor.isometricBoxLeftShadeMode],
					["isometricBoxLeftShade", editor.isometricBoxLeftShade],
					["isometricBoxRightShadeMode", editor.isometricBoxRightShadeMode],
					["isometricBoxRightShade", editor.isometricBoxRightShade],
					["zoomDirection", editor.zoomDirection],
					["eyedropperTarget", editor.eyedropperTarget],
				],
			},
			{
				name: "keybindings",
				entries: keybindingEntries,
			},
			{
				name: "text",
				entries: [
					["content", editor.textContent],
					["fontId", editor.textFontId],
					["fontSize", editor.textFontSize],
					["lineHeight", editor.textLineHeight],
					["antialias", editor.textAntialias],
				],
			},
			{
				name: "onion",
				entries: [
					["enabled", editor.onionEnabled],
					["showPrevious", editor.onionShowPrevious],
					["showNext", editor.onionShowNext],
					["range", editor.onionRange],
					["opacity", editor.onionOpacity],
					["tintPrevious", editor.onionTintPrevious],
					["tintNext", editor.onionTintNext],
				],
			},
			{
				name: "color",
				entries: [
					["primary", editor.primaryColor],
					["primaryAlpha", editor.alpha],
					["secondary", editor.secondaryColor],
					["secondaryAlpha", editor.secondaryAlpha],
				],
			},
			{
				name: "history",
				entries: [["limit", editor.historyLimit]],
			},
			{
				name: "desktop",
				entries: [["autosaveToProjectFile", editor.desktopAutosave]],
			},
		],
		"Pixel Spell global settings\nOnly the settings present in this file are applied; everything else stays unchanged.",
	);
}

/**
 * Applies only the recognized settings present in an INI file. Unknown sections
 * and keys are ignored so global settings, export presets, and future settings
 * files can coexist or be merged.
 */
export function applyGlobalSettingsIni(text: string): GlobalSettingsImportResult {
	const ini = new IniFile(text);
	let applied = 0;
	let recognized = false;

	for (const section of GLOBAL_SECTIONS) {
		if (ini.hasSection(section)) {
			recognized = true;
			break;
		}
	}
	if (ini.get("pixelspell", "type") === "global") recognized = true;

	const boolValue = (
		section: string,
		key: string,
		apply: (value: boolean) => void,
	): void => {
		if (!ini.has(section, key)) return;
		const value = parseBool(ini.get(section, key));
		if (value === null) return;
		apply(value);
		applied++;
	};

	const numberValue = (
		section: string,
		key: string,
		apply: (value: number) => void,
		options: { min?: number; max?: number; integer?: boolean } = {},
	): void => {
		if (!ini.has(section, key)) return;
		const parsed = parseNumber(ini.get(section, key));
		if (parsed === null) return;
		const min = options.min ?? -Number.MAX_SAFE_INTEGER;
		const max = options.max ?? Number.MAX_SAFE_INTEGER;
		apply(clampNumber(parsed, min, max, options.integer === true));
		applied++;
	};

	const stringValue = (
		section: string,
		key: string,
		apply: (value: string) => void,
	): void => {
		if (!ini.has(section, key)) return;
		const value = ini.get(section, key);
		if (value === undefined) return;
		apply(value);
		applied++;
	};

	// General preferences.
	numberValue("general", "uiScale", (value) =>
		preferences.setUiScale(normalizeUiScale(value)), {
		min: 0,
		max: 1000,
	});
	boolValue("general", "openLastProjectOnStartup", (value) =>
		preferences.setOpenLastProjectOnStartup(value),
	);

	// Theme.
	if (ini.has("theme", "mode")) {
		const mode = parseEnum(ini.get("theme", "mode"), [
			"light",
			"dark",
			"custom",
		] as const);
		if (mode) {
			preferences.setThemeMode(mode as ThemeMode);
			applied++;
		}
	}
	for (const field of CUSTOM_THEME_FIELDS) {
		if (!ini.has("theme", field.key)) continue;
		const color = normalizeHex(ini.get("theme", field.key) ?? "");
		if (!color) continue;
		preferences.setCustomThemeColor(field.key, color);
		applied++;
	}

	// Canvas checkerboard preferences.
	if (ini.has("canvas", "checkerMode")) {
		const mode = parseEnum(ini.get("canvas", "checkerMode"), [
			"screen",
			"pixel",
		] as const);
		if (mode) {
			preferences.setCheckerMode(mode);
			applied++;
		}
	}
	for (const [key, apply] of [
		["checkerLight", preferences.setCheckerLight.bind(preferences)],
		["checkerDark", preferences.setCheckerDark.bind(preferences)],
	] as const) {
		if (!ini.has("canvas", key)) continue;
		const color = normalizeHex(ini.get("canvas", key) ?? "");
		if (!color) continue;
		apply(color);
		applied++;
	}
	numberValue(
		"canvas",
		"checkerPixelWidth",
		(value) =>
			preferences.setCheckerPixelWidth(
				normalizeCheckerPixelSize(value, preferences.checkerPixelWidth),
			),
		{ min: 0, max: 1000, integer: true },
	);
	numberValue(
		"canvas",
		"checkerPixelHeight",
		(value) =>
			preferences.setCheckerPixelHeight(
				normalizeCheckerPixelSize(value, preferences.checkerPixelHeight),
			),
		{ min: 0, max: 1000, integer: true },
	);

	// Accessibility preferences.
	boolValue("accessibility", "reducedMotion", (value) =>
		preferences.setReducedMotion(value),
	);

	// Grid.
	let gridChanged = false;
	const gridBool = (key: string, apply: (value: boolean) => void): void => {
		if (!ini.has("grid", key)) return;
		const value = parseBool(ini.get("grid", key));
		if (value === null) return;
		apply(value);
		applied++;
		gridChanged = true;
	};
	gridBool("enabled", (value) => (editor.showGrid = value));
	gridBool("pixelEnabled", (value) => (editor.showPixelGrid = value));
	if (ini.has("grid", "gridColor")) {
		const color = normalizeHex(ini.get("grid", "gridColor") ?? "");
		if (color) {
			editor.setGridColor(color);
			applied++;
			gridChanged = true;
		}
	}
	numberValue("grid", "gridAlpha", (value) => editor.setGridAlpha(value), {
		min: 0,
		max: 1,
	});
	if (ini.has("grid", "gridAlpha")) gridChanged = true;
	if (ini.has("grid", "pixelGridColor")) {
		const color = normalizeHex(ini.get("grid", "pixelGridColor") ?? "");
		if (color) {
			editor.setPixelGridColor(color);
			applied++;
			gridChanged = true;
		}
	}
	if (ini.has("grid", "pixelGridAlpha")) {
		const parsed = parseNumber(ini.get("grid", "pixelGridAlpha"));
		if (parsed !== null) {
			editor.setPixelGridAlpha(parsed);
			applied++;
			gridChanged = true;
		}
	}
	if (ini.has("grid", "mode")) {
		const mode = parseEnum(ini.get("grid", "mode"), [
			"square",
			"isometric",
			"hexagonal",
		] as const);
		if (mode) {
			editor.gridMode = mode;
			applied++;
			gridChanged = true;
		}
	}
	for (const key of ["width", "height"] as const) {
		if (!ini.has("grid", key)) continue;
		const parsed = parseNumber(ini.get("grid", key));
		if (parsed === null) continue;
		if (key === "width") editor.setGridWidth(parsed);
		else editor.setGridHeight(parsed);
		applied++;
		gridChanged = true;
	}
	for (const key of ["offsetX", "offsetY"] as const) {
		if (!ini.has("grid", key)) continue;
		const parsed = parseNumber(ini.get("grid", key));
		if (parsed === null) continue;
		if (key === "offsetX") editor.setGridOffsetX(parsed);
		else editor.setGridOffsetY(parsed);
		applied++;
		gridChanged = true;
	}
	if (ini.has("grid", "hexOrientation")) {
		const orientation = parseEnum(ini.get("grid", "hexOrientation"), [
			"pointy",
			"flat",
		] as const);
		if (orientation) {
			editor.gridHexOrientation = orientation;
			applied++;
			gridChanged = true;
		}
	}
	if (gridChanged) editor.persistGridSettings();

	// View and workspace layout.
	if (ini.has("view", "layout")) {
		const preset = ini.get("view", "layout")?.trim().toLowerCase() ?? "";
		if (LAYOUT_IDS.has(preset)) {
			layout.setPreset(preset);
			applied++;
		}
	}
	if (ini.has("view", "showRulers")) {
		const value = parseBool(ini.get("view", "showRulers"));
		if (value !== null) {
			editor.showRulers = value;
			editor.persistRulerSettings();
			applied++;
		}
	}
	if (ini.has("view", "showMouseGuides")) {
		const value = parseBool(ini.get("view", "showMouseGuides"));
		if (value !== null) {
			editor.showMouseGuides = value;
			editor.persistMouseGuideSettings();
			applied++;
		}
	}
	if (ini.has("view", "showSlices")) {
		const value = parseBool(ini.get("view", "showSlices"));
		if (value !== null) {
			editor.showSlices = value;
			editor.persistShowSlices();
			applied++;
		}
	}
	if (ini.has("view", "showTimeline")) {
		const value = parseBool(ini.get("view", "showTimeline"));
		if (value !== null) {
			editor.setShowTimeline(value);
			applied++;
		}
	}
	if (ini.has("view", "showTileset")) {
		const value = parseBool(ini.get("view", "showTileset"));
		if (value !== null) {
			editor.setShowTileset(value);
			applied++;
		}
	}
	if (ini.has("view", "show3dObjects")) {
		const value = parseBool(ini.get("view", "show3dObjects"));
		if (value !== null) {
			editor.setShow3dObjects(value);
			applied++;
		}
	}
	boolValue("view", "showPreview", (value) => (editor.showPreview = value));
	boolValue(
		"view",
		"showReferenceBoard",
		(value) => (editor.showReferenceBoard = value),
	);
	boolValue(
		"view",
		"showBrushPreview",
		(value) => (editor.showBrushPreview = value),
	);
	if (ini.has("view", "previewColorVision")) {
		const mode = ini.get("view", "previewColorVision")?.trim().toLowerCase() ?? "";
		if (COLOR_VISION_IDS.has(mode)) {
			editor.previewColorVision = mode as typeof editor.previewColorVision;
			applied++;
		}
	}
	numberValue(
		"view",
		"previewZoom",
		(value) => (editor.previewZoom = value),
		{ min: PREVIEW_ZOOM_MIN, max: PREVIEW_ZOOM_MAX, integer: true },
	);

	// Tool strip layout and active/double-tool assignments.
	const toolChanges: { order?: unknown; enabled?: Record<string, unknown> } = {};
	if (ini.has("tools", "order")) {
		toolChanges.order = decodeIniList(ini.get("tools", "order"));
		applied++;
	}
	const enabled: Record<string, unknown> = {};
	let hasEnabled = false;
	for (const tool of TOOLS) {
		if (!ini.has("tools", tool.id)) continue;
		const value = parseBool(ini.get("tools", tool.id));
		if (value === null) continue;
		enabled[tool.id] = value;
		hasEnabled = true;
		applied++;
	}
	if (hasEnabled) toolChanges.enabled = enabled;
	if (toolChanges.order !== undefined || toolChanges.enabled) {
		toolLayout.applyPartial(toolChanges);
	}
	if (ini.has("tools", "doubleTool")) {
		const value = parseBool(ini.get("tools", "doubleTool"));
		if (value !== null) {
			editor.doubleToolEnabled = value;
			applied++;
		}
	}
	for (const [key, apply] of [
		["leftTool", (tool: ToolId) => editor.setLeftTool(tool)],
		["rightTool", (tool: ToolId) => editor.setRightTool(tool)],
		["tool", (tool: ToolId) => editor.setTool(tool)],
	] as const) {
		if (!ini.has("tools", key)) continue;
		const id = ini.get("tools", key)?.trim() ?? "";
		if (!TOOL_IDS.has(id)) continue;
		apply(id as ToolId);
		applied++;
	}

	// Tool options.
	numberValue(
		"tool-options",
		"brushSize",
		(value) => editor.setBrushSize(value),
		{ min: 1, max: 64, integer: true },
	);
	numberValue(
		"tool-options",
		"brushOpacity",
		(value) => editor.setBrushOpacity(value),
		{ min: 1, max: 100, integer: true },
	);
	if (ini.has("tool-options", "ditherAlign")) {
		const align = parseEnum(ini.get("tool-options", "ditherAlign"), [
			"canvas",
			"brush",
		] as const);
		if (align) {
			editor.ditherAlign = align;
			applied++;
		}
	}
	numberValue("tool-options", "ditherOffsetX", (value) =>
		editor.setDitherOffset(value, editor.ditherOffsetY),
	);
	numberValue("tool-options", "ditherOffsetY", (value) =>
		editor.setDitherOffset(editor.ditherOffsetX, value),
	);
	const toolNumber = (
		key: string,
		apply: (value: number) => void,
		min: number,
		max: number,
		integer = true,
	): void => {
		numberValue("tool-options", key, apply, { min, max, integer });
	};
	toolNumber("sprayRadius", (value) => (editor.sprayRadius = value), 1, 64);
	toolNumber("sprayRate", (value) => (editor.sprayRate = value), 1, 100);
	toolNumber("blurRadius", (value) => (editor.blurRadius = value), 1, 64);
	toolNumber("blurPower", (value) => (editor.blurPower = value), 1, 100);
	toolNumber("jumbleRadius", (value) => (editor.jumbleRadius = value), 1, 64);
	toolNumber("jumblePower", (value) => (editor.jumblePower = value), 1, 100);
	toolNumber("shadingRadius", (value) => (editor.shadingRadius = value), 1, 64);
	toolNumber("shadingPower", (value) => (editor.shadingPower = value), 1, 100);
	if (ini.has("tool-options", "shadingMode")) {
		const mode = parseEnum(ini.get("tool-options", "shadingMode"), [
			"lighten",
			"darken",
		] as const);
		if (mode) {
			editor.shadingMode = mode as ShadingMode;
			applied++;
		}
	}
	const toolBool = (key: string, apply: (value: boolean) => void): void => {
		boolValue("tool-options", key, apply);
	};
	toolBool("lockAlpha", (value) => (editor.lockAlpha = value));
	toolBool("shapeFilled", (value) => (editor.shapeFilled = value));
	if (ini.has("tool-options", "shapeKind")) {
		const shape = parseEnum(ini.get("tool-options", "shapeKind"), [
			"rectangle",
			"ellipse",
			"star",
			"heart",
		] as const);
		if (shape) {
			editor.shapeKind = shape as ShapeKind;
			applied++;
		}
	}
	if (ini.has("tool-options", "selectionShape")) {
		const shape = parseEnum(ini.get("tool-options", "selectionShape"), [
			"rectangle",
			"ellipse",
			"star",
			"heart",
		] as const);
		if (shape) {
			editor.selectionShape = shape as ShapeKind;
			applied++;
		}
	}
	toolNumber("fillTolerance", (value) => (editor.fillTolerance = value), 0, 255);
	toolNumber(
		"gradientTolerance",
		(value) => (editor.gradientTolerance = value),
		0,
		255,
	);
	toolBool("fillContiguous", (value) => (editor.fillContiguous = value));
	toolBool("gradientContiguous", (value) => (editor.gradientContiguous = value));
	if (ini.has("tool-options", "gradientShape")) {
		const shape = parseEnum(ini.get("tool-options", "gradientShape"), [
			"linear",
			"radial",
		] as const);
		if (shape) {
			editor.gradientShape = shape as GradientShape;
			applied++;
		}
	}
	if (ini.has("tool-options", "gradientDither")) {
		const dither = parseEnum(ini.get("tool-options", "gradientDither"), [
			"none",
			"bayer2",
			"bayer4",
			"bayer8",
		] as const);
		if (dither) {
			editor.gradientDither = dither as GradientDither;
			applied++;
		}
	}
	toolBool("sampleAllLayers", (value) => (editor.sampleAllLayers = value));
	toolBool(
		"magicWandDiagonal",
		(value) => (editor.magicWandDiagonal = value),
	);
	toolBool("mirrorX", (value) => (editor.mirrorX = value));
	toolBool("mirrorY", (value) => (editor.mirrorY = value));
	toolBool(
		"mirrorDiagonalDown",
		(value) => (editor.mirrorDiagonalDown = value),
	);
	toolBool(
		"mirrorDiagonalUp",
		(value) => (editor.mirrorDiagonalUp = value),
	);
	toolNumber(
		"mirrorXOffset",
		(value) => (editor.mirrorXOffset = value),
		-4096,
		4096,
		false,
	);
	toolNumber(
		"mirrorYOffset",
		(value) => (editor.mirrorYOffset = value),
		-4096,
		4096,
		false,
	);
	toolNumber(
		"mirrorDiagonalDownOffset",
		(value) => (editor.mirrorDiagonalDownOffset = value),
		-4096,
		4096,
		false,
	);
	toolNumber(
		"mirrorDiagonalUpOffset",
		(value) => (editor.mirrorDiagonalUpOffset = value),
		-4096,
		4096,
		false,
	);
	toolBool("radialEnabled", (value) => (editor.radialEnabled = value));
	toolNumber(
		"radialCount",
		(value) => (editor.radialCount = value),
		2,
		16,
	);
	toolNumber(
		"radialCenterX",
		(value) => (editor.radialCenterX = value),
		-4096,
		4096,
		false,
	);
	toolNumber(
		"radialCenterY",
		(value) => (editor.radialCenterY = value),
		-4096,
		4096,
		false,
	);
	toolNumber(
		"isometricBoxThickness",
		(value) => (editor.isometricBoxThickness = value),
		1,
		64,
	);
	toolBool(
		"isometricBoxFilled",
		(value) => (editor.isometricBoxFilled = value),
	);
	if (ini.has("tool-options", "isometricBoxEdgeMode")) {
		const mode = parseEnum(ini.get("tool-options", "isometricBoxEdgeMode"), [
			"tool",
			"average",
			"interface",
			"none",
		] as const);
		if (mode) {
			editor.isometricBoxEdgeMode = mode as IsoBoxEdgeMode;
			applied++;
		}
	}
	toolBool(
		"isometricBoxEdgeOtherColor",
		(value) => (editor.isometricBoxEdgeOtherColor = value),
	);
	if (ini.has("tool-options", "isometricBoxLeftShadeMode")) {
		const mode = parseEnum(
			ini.get("tool-options", "isometricBoxLeftShadeMode"),
			["lighten", "darken"] as const,
		);
		if (mode) {
			editor.isometricBoxLeftShadeMode = mode as ShadingMode;
			applied++;
		}
	}
	toolNumber(
		"isometricBoxLeftShade",
		(value) => (editor.isometricBoxLeftShade = value),
		1,
		100,
	);
	if (ini.has("tool-options", "isometricBoxRightShadeMode")) {
		const mode = parseEnum(
			ini.get("tool-options", "isometricBoxRightShadeMode"),
			["lighten", "darken"] as const,
		);
		if (mode) {
			editor.isometricBoxRightShadeMode = mode as ShadingMode;
			applied++;
		}
	}
	toolNumber(
		"isometricBoxRightShade",
		(value) => (editor.isometricBoxRightShade = value),
		1,
		100,
	);
	if (ini.has("tool-options", "zoomDirection")) {
		const direction = parseNumber(ini.get("tool-options", "zoomDirection"));
		if (direction === 1 || direction === -1) {
			editor.zoomDirection = direction;
			applied++;
		}
	}
	if (ini.has("tool-options", "eyedropperTarget")) {
		const target = parseEnum(ini.get("tool-options", "eyedropperTarget"), [
			"primary",
			"secondary",
		] as const);
		if (target) {
			editor.eyedropperTarget = target;
			applied++;
		}
	}

	// Keybindings: only commands present in the file are changed.
	const partialBindings: Record<string, unknown> = {};
	for (const [commandId, rawValue] of ini.entries("keybindings")) {
		const command = COMMANDS.find(
			(entry) => entry.id.toLowerCase() === commandId,
		);
		if (!command) continue;
		partialBindings[command.id] = decodeIniList(rawValue);
		applied++;
	}
	if (Object.keys(partialBindings).length > 0) {
		keybindings.applyPartial(partialBindings);
	}

	// Text tool.
	stringValue("text", "content", (value) => editor.setTextContent(value));
	stringValue("text", "fontId", (value) => editor.setTextFont(value));
	numberValue(
		"text",
		"fontSize",
		(value) => editor.setTextSize(value),
		{ min: 1, max: 1000, integer: true },
	);
	numberValue(
		"text",
		"lineHeight",
		(value) => editor.setTextLineHeight(value),
		{ min: 0.1, max: 10 },
	);
	boolValue("text", "antialias", (value) => (editor.textAntialias = value));
	if (
		ini.hasSection("text")
	) {
		editor.persistTextSettings();
	}

	// Onion skin workspace state.
	boolValue("onion", "enabled", (value) => (editor.onionEnabled = value));
	boolValue(
		"onion",
		"showPrevious",
		(value) => (editor.onionShowPrevious = value),
	);
	boolValue("onion", "showNext", (value) => (editor.onionShowNext = value));
	numberValue(
		"onion",
		"range",
		(value) => editor.setOnionRange(value),
		{ min: 1, max: 3, integer: true },
	);
	numberValue(
		"onion",
		"opacity",
		(value) => editor.setOnionOpacity(value),
		{ min: 0.05, max: 1 },
	);
	for (const [key, direction] of [
		["tintPrevious", "previous"],
		["tintNext", "next"],
	] as const) {
		if (!ini.has("onion", key)) continue;
		const color = normalizeHex(ini.get("onion", key) ?? "");
		if (!color) continue;
		editor.setOnionTint(direction, color);
		applied++;
	}

	// Primary/secondary color slots.
	if (ini.has("color", "primary")) {
		const color = normalizeHex(ini.get("color", "primary") ?? "");
		if (color) {
			editor.setPrimaryColor(color);
			applied++;
		}
	}
	if (ini.has("color", "secondary")) {
		const color = normalizeHex(ini.get("color", "secondary") ?? "");
		if (color) {
			editor.setSecondaryColor(color);
			applied++;
		}
	}
	numberValue(
		"color",
		"primaryAlpha",
		(value) => editor.setColorAlpha("primary", value),
		{ min: 0, max: 255, integer: true },
	);
	numberValue(
		"color",
		"secondaryAlpha",
		(value) => editor.setColorAlpha("secondary", value),
		{ min: 0, max: 255, integer: true },
	);

	// History and desktop preferences.
	numberValue(
		"history",
		"limit",
		(value) => editor.setHistoryLimit(value),
		{ min: HISTORY_LIMIT_MIN, max: HISTORY_LIMIT_MAX, integer: true },
	);
	boolValue("desktop", "autosaveToProjectFile", (value) =>
		editor.setDesktopAutosave(value),
	);

	return { applied, recognized };
}

/** Identifies which settings file types are present in an INI file. */
export function detectIniSettingsTypes(text: string): {
	global: boolean;
	export: boolean;
} {
	const ini = new IniFile(text);
	const type = ini.get("pixelspell", "type")?.trim().toLowerCase();
	return {
		global:
			type === "global" ||
			GLOBAL_SECTIONS.some((section) => ini.hasSection(section)),
		export:
			type === "export" ||
			EXPORT_SETTINGS_SECTIONS.some((section) => ini.hasSection(section)),
	};
}

/** Parses an INI file for export preset values. */
export function parseExportSettingsFile(text: string): PartialExportConfig {
	return parseExportSettingsIni(text);
}
