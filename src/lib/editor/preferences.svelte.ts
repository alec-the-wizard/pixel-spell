import { hexToRgb, normalizeHex } from "./color.js";

export type ThemeMode = "light" | "dark" | "custom";
export type CheckerMode = "screen" | "pixel";

export interface CustomThemeColors {
	background: string;
	surface: string;
	panel: string;
	foreground: string;
	mutedText: string;
	primary: string;
	accent: string;
	border: string;
}

export const UI_SCALE_MIN = 100;
export const UI_SCALE_MAX = 200;
export const UI_SCALE_STEP = 10;
export const PREFERENCES_STORAGE_KEY = "pixel-spell-preferences";
export const DEFAULT_CHECKER_LIGHT = "#ffffff";
export const DEFAULT_CHECKER_DARK = "#eaeaea";
export const CHECKER_PIXEL_MIN = 1;
export const CHECKER_PIXEL_MAX = 64;
export const DEFAULT_CHECKER_PIXEL_WIDTH = 16;
export const DEFAULT_CHECKER_PIXEL_HEIGHT = 16;

export const DEFAULT_CUSTOM_THEME: CustomThemeColors = {
	background: "#fafafd",
	surface: "#ffffff",
	panel: "#f2f2f5",
	foreground: "#202020",
	mutedText: "#606060",
	primary: "#0069cc",
	accent: "#e7e7ea",
	border: "#e4e5e6",
};

export const CUSTOM_THEME_FIELDS: readonly {
	key: keyof CustomThemeColors;
	label: string;
	description: string;
}[] = [
	{
		key: "background",
		label: "Background",
		description: "Window chrome and canvas stage surroundings.",
	},
	{
		key: "surface",
		label: "Cards & dialogs",
		description: "Panels, dialogs, menus, and editor surfaces.",
	},
	{
		key: "panel",
		label: "Secondary panels",
		description: "Muted panels, secondary buttons, and controls.",
	},
	{
		key: "foreground",
		label: "Text",
		description: "Primary labels, values, and icons.",
	},
	{
		key: "mutedText",
		label: "Muted text",
		description: "Hints, captions, and secondary labels.",
	},
	{
		key: "primary",
		label: "Primary accent",
		description: "Focus rings, active tools, and highlights.",
	},
	{
		key: "accent",
		label: "Selection & hover",
		description: "Hovered rows, selected items, and secondary accents.",
	},
	{
		key: "border",
		label: "Borders",
		description: "Dividers, outlines, and input borders.",
	},
];

const CUSTOM_THEME_PROPERTIES = [
	"--background",
	"--foreground",
	"--card",
	"--card-foreground",
	"--popover",
	"--popover-foreground",
	"--primary",
	"--primary-foreground",
	"--secondary",
	"--secondary-foreground",
	"--muted",
	"--muted-foreground",
	"--accent",
	"--accent-foreground",
	"--destructive",
	"--border",
	"--input",
	"--ring",
	"--sidebar",
	"--sidebar-foreground",
	"--sidebar-primary",
	"--sidebar-primary-foreground",
	"--sidebar-accent",
	"--sidebar-accent-foreground",
	"--sidebar-border",
	"--sidebar-ring",
	"--grid-line",
	"--pixel-grid-line",
	"--canvas-dot",
];

function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function normalizeUiScale(value: unknown): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return UI_SCALE_MIN;
	const stepped = Math.round(number / UI_SCALE_STEP) * UI_SCALE_STEP;
	return clamp(stepped, UI_SCALE_MIN, UI_SCALE_MAX);
}

function normalizeHexColor(value: unknown, fallback: string): string {
	if (typeof value !== "string") return fallback;
	return normalizeHex(value) ?? fallback;
}

export function normalizeThemeMode(value: unknown): ThemeMode {
	return value === "dark" || value === "custom" ? value : "light";
}

export function normalizeCheckerMode(value: unknown): CheckerMode {
	return value === "pixel" ? "pixel" : "screen";
}

export function normalizeCheckerPixelSize(
	value: unknown,
	fallback: number,
): number {
	const number = typeof value === "number" ? value : Number(value);
	if (!Number.isFinite(number)) return fallback;
	return clamp(Math.round(number), CHECKER_PIXEL_MIN, CHECKER_PIXEL_MAX);
}

export function normalizeCustomTheme(value: unknown): CustomThemeColors {
	const source =
		value && typeof value === "object"
			? (value as Partial<Record<keyof CustomThemeColors, unknown>>)
			: {};
	return {
		background: normalizeHexColor(
			source.background,
			DEFAULT_CUSTOM_THEME.background,
		),
		surface: normalizeHexColor(source.surface, DEFAULT_CUSTOM_THEME.surface),
		panel: normalizeHexColor(source.panel, DEFAULT_CUSTOM_THEME.panel),
		foreground: normalizeHexColor(
			source.foreground,
			DEFAULT_CUSTOM_THEME.foreground,
		),
		mutedText: normalizeHexColor(
			source.mutedText,
			DEFAULT_CUSTOM_THEME.mutedText,
		),
		primary: normalizeHexColor(source.primary, DEFAULT_CUSTOM_THEME.primary),
		accent: normalizeHexColor(source.accent, DEFAULT_CUSTOM_THEME.accent),
		border: normalizeHexColor(source.border, DEFAULT_CUSTOM_THEME.border),
	};
}

function srgbChannel(value: number): number {
	const channel = value / 255;
	return channel <= 0.04045
		? channel / 12.92
		: ((channel + 0.055) / 1.055) ** 2.4;
}

export function colorLuminance(hex: string): number {
	const { r, g, b } = hexToRgb(hex);
	return (
		0.2126 * srgbChannel(r) +
		0.7152 * srgbChannel(g) +
		0.0722 * srgbChannel(b)
	);
}

export function isDarkHexColor(hex: string): boolean {
	return colorLuminance(hex) < 0.22;
}

function contrastTextColor(hex: string): string {
	return colorLuminance(hex) > 0.35 ? "#0b0c0d" : "#ffffff";
}

function rgbaFromHex(hex: string, alpha: number): string {
	const { r, g, b } = hexToRgb(hex);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** CSS custom properties for a custom theme, keyed by property name. */
export function customThemeCssVariables(
	theme: CustomThemeColors,
): Record<string, string> {
	const dark = isDarkHexColor(theme.background);
	const primaryText = contrastTextColor(theme.primary);
	return {
		"--background": theme.background,
		"--foreground": theme.foreground,
		"--card": theme.surface,
		"--card-foreground": theme.foreground,
		"--popover": theme.surface,
		"--popover-foreground": theme.foreground,
		"--primary": theme.primary,
		"--primary-foreground": primaryText,
		"--secondary": theme.panel,
		"--secondary-foreground": theme.foreground,
		"--muted": theme.panel,
		"--muted-foreground": theme.mutedText,
		"--accent": theme.accent,
		"--accent-foreground": theme.foreground,
		"--destructive": dark ? "#f48771" : "#ad0707",
		"--border": theme.border,
		"--input": theme.border,
		"--ring": theme.primary,
		"--sidebar": theme.panel,
		"--sidebar-foreground": theme.foreground,
		"--sidebar-primary": theme.primary,
		"--sidebar-primary-foreground": primaryText,
		"--sidebar-accent": theme.accent,
		"--sidebar-accent-foreground": theme.foreground,
		"--sidebar-border": theme.border,
		"--sidebar-ring": theme.primary,
		"--grid-line": rgbaFromHex(theme.foreground, dark ? 0.13 : 0.16),
		"--pixel-grid-line": rgbaFromHex(theme.foreground, dark ? 0.06 : 0.07),
		"--canvas-dot": rgbaFromHex(theme.foreground, dark ? 0.1 : 0.13),
	};
}

interface StoredPreferences {
	uiScale: number;
	openLastProjectOnStartup: boolean;
	themeMode: ThemeMode;
	customTheme: CustomThemeColors;
	checkerMode: CheckerMode;
	checkerLight: string;
	checkerDark: string;
	checkerPixelWidth: number;
	checkerPixelHeight: number;
	reducedMotion: boolean;
}

function legacyThemeMode(): ThemeMode {
	try {
		return localStorage.getItem("pixel-spell-theme") === "dark"
			? "dark"
			: "light";
	} catch {
		return "light";
	}
}

function loadPreferences(): StoredPreferences {
	const fallbackTheme = legacyThemeMode();
	const defaults: StoredPreferences = {
		uiScale: UI_SCALE_MIN,
		openLastProjectOnStartup: false,
		themeMode: fallbackTheme,
		customTheme: { ...DEFAULT_CUSTOM_THEME },
		checkerMode: "screen",
		checkerLight: DEFAULT_CHECKER_LIGHT,
		checkerDark: DEFAULT_CHECKER_DARK,
		checkerPixelWidth: DEFAULT_CHECKER_PIXEL_WIDTH,
		checkerPixelHeight: DEFAULT_CHECKER_PIXEL_HEIGHT,
		reducedMotion: false,
	};
	try {
		const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
		if (!raw) return defaults;
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
			return defaults;
		}
		const source = parsed as Partial<Record<keyof StoredPreferences, unknown>>;
		return {
			uiScale: normalizeUiScale(source.uiScale),
			openLastProjectOnStartup:
				typeof source.openLastProjectOnStartup === "boolean"
					? source.openLastProjectOnStartup
					: defaults.openLastProjectOnStartup,
			themeMode: source.themeMode === undefined
				? defaults.themeMode
				: normalizeThemeMode(source.themeMode),
			customTheme: normalizeCustomTheme(source.customTheme),
			checkerMode: normalizeCheckerMode(source.checkerMode),
			checkerLight: normalizeHexColor(
				source.checkerLight,
				DEFAULT_CHECKER_LIGHT,
			),
			checkerDark: normalizeHexColor(source.checkerDark, DEFAULT_CHECKER_DARK),
			checkerPixelWidth: normalizeCheckerPixelSize(
				source.checkerPixelWidth,
				DEFAULT_CHECKER_PIXEL_WIDTH,
			),
			checkerPixelHeight: normalizeCheckerPixelSize(
				source.checkerPixelHeight,
				DEFAULT_CHECKER_PIXEL_HEIGHT,
			),
			reducedMotion:
				typeof source.reducedMotion === "boolean"
					? source.reducedMotion
					: defaults.reducedMotion,
		};
	} catch {
		return defaults;
	}
}

class PreferencesState {
	uiScale = $state(UI_SCALE_MIN);
	openLastProjectOnStartup = $state(false);
	themeMode = $state<ThemeMode>("light");
	customTheme = $state<CustomThemeColors>({ ...DEFAULT_CUSTOM_THEME });
	checkerMode = $state<CheckerMode>("screen");
	checkerLight = $state(DEFAULT_CHECKER_LIGHT);
	checkerDark = $state(DEFAULT_CHECKER_DARK);
	checkerPixelWidth = $state(DEFAULT_CHECKER_PIXEL_WIDTH);
	checkerPixelHeight = $state(DEFAULT_CHECKER_PIXEL_HEIGHT);
	reducedMotion = $state(false);

	constructor() {
		const stored = loadPreferences();
		this.uiScale = stored.uiScale;
		this.openLastProjectOnStartup = stored.openLastProjectOnStartup;
		this.themeMode = stored.themeMode;
		this.customTheme = stored.customTheme;
		this.checkerMode = stored.checkerMode;
		this.checkerLight = stored.checkerLight;
		this.checkerDark = stored.checkerDark;
		this.checkerPixelWidth = stored.checkerPixelWidth;
		this.checkerPixelHeight = stored.checkerPixelHeight;
		this.reducedMotion = stored.reducedMotion;
	}

	/** Root font-size multiplier applied to the workspace. */
	get scale(): number {
		return this.uiScale / 100;
	}

	/** Whether the resolved UI theme uses dark styling. */
	get darkTheme(): boolean {
		if (this.themeMode === "dark") return true;
		if (this.themeMode === "light") return false;
		return isDarkHexColor(this.customTheme.background);
	}

	/** Reactive fingerprint of the active theme and its custom colors. */
	get themeSignature(): string {
		const theme = this.customTheme;
		return [
			this.themeMode,
			theme.background,
			theme.surface,
			theme.panel,
			theme.foreground,
			theme.mutedText,
			theme.primary,
			theme.accent,
			theme.border,
		].join("|");
	}

	get generalIsDefault(): boolean {
		return (
			this.uiScale === UI_SCALE_MIN &&
			!this.openLastProjectOnStartup
		);
	}

	get themeIsDefault(): boolean {
		return (
			this.themeMode === "light" &&
			CUSTOM_THEME_FIELDS.every(
				({ key }) =>
					this.customTheme[key] === DEFAULT_CUSTOM_THEME[key],
			)
		);
	}

	get canvasIsDefault(): boolean {
		return (
			this.checkerMode === "screen" &&
			this.checkerLight === DEFAULT_CHECKER_LIGHT &&
			this.checkerDark === DEFAULT_CHECKER_DARK &&
			this.checkerPixelWidth === DEFAULT_CHECKER_PIXEL_WIDTH &&
			this.checkerPixelHeight === DEFAULT_CHECKER_PIXEL_HEIGHT
		);
	}

	get accessibilityIsDefault(): boolean {
		return !this.reducedMotion;
	}

	get allDefault(): boolean {
		return (
			this.generalIsDefault &&
			this.themeIsDefault &&
			this.canvasIsDefault &&
			this.accessibilityIsDefault
		);
	}

	#persist(): void {
		const payload = {
			uiScale: this.uiScale,
			openLastProjectOnStartup: this.openLastProjectOnStartup,
			themeMode: this.themeMode,
			customTheme: { ...this.customTheme },
			checkerMode: this.checkerMode,
			checkerLight: this.checkerLight,
			checkerDark: this.checkerDark,
			checkerPixelWidth: this.checkerPixelWidth,
			checkerPixelHeight: this.checkerPixelHeight,
			reducedMotion: this.reducedMotion,
		};
		try {
			localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(payload));
			// Keep the legacy theme key in sync for early boot and older builds.
			localStorage.setItem(
				"pixel-spell-theme",
				this.darkTheme ? "dark" : "light",
			);
		} catch {
			// Storage can be unavailable in private browsing contexts.
		}
	}

	setUiScale(value: number): void {
		const next = normalizeUiScale(value);
		if (next === this.uiScale) return;
		this.uiScale = next;
		this.#persist();
	}

	setOpenLastProjectOnStartup(enabled: boolean): void {
		if (enabled === this.openLastProjectOnStartup) return;
		this.openLastProjectOnStartup = enabled;
		this.#persist();
	}

	setThemeMode(mode: ThemeMode): void {
		const next = normalizeThemeMode(mode);
		if (next === this.themeMode) return;
		this.themeMode = next;
		this.#persist();
	}

	setCustomThemeColor(key: keyof CustomThemeColors, value: string): void {
		const color = normalizeHex(value);
		if (!color || this.customTheme[key] === color) return;
		this.customTheme = { ...this.customTheme, [key]: color };
		this.#persist();
	}

	setCheckerMode(mode: CheckerMode): void {
		const next = normalizeCheckerMode(mode);
		if (next === this.checkerMode) return;
		this.checkerMode = next;
		this.#persist();
	}

	setCheckerLight(value: string): void {
		const color = normalizeHex(value);
		if (!color || color === this.checkerLight) return;
		this.checkerLight = color;
		this.#persist();
	}

	setCheckerDark(value: string): void {
		const color = normalizeHex(value);
		if (!color || color === this.checkerDark) return;
		this.checkerDark = color;
		this.#persist();
	}

	setCheckerPixelWidth(value: number): void {
		const next = normalizeCheckerPixelSize(
			value,
			this.checkerPixelWidth,
		);
		if (next === this.checkerPixelWidth) return;
		this.checkerPixelWidth = next;
		this.#persist();
	}

	setCheckerPixelHeight(value: number): void {
		const next = normalizeCheckerPixelSize(
			value,
			this.checkerPixelHeight,
		);
		if (next === this.checkerPixelHeight) return;
		this.checkerPixelHeight = next;
		this.#persist();
	}

	setReducedMotion(enabled: boolean): void {
		if (enabled === this.reducedMotion) return;
		this.reducedMotion = enabled;
		this.#persist();
	}

	swapCheckerColors(): void {
		if (this.checkerLight === this.checkerDark) return;
		const light = this.checkerLight;
		this.checkerLight = this.checkerDark;
		this.checkerDark = light;
		this.#persist();
	}

	resetGeneral(): void {
		this.uiScale = UI_SCALE_MIN;
		this.openLastProjectOnStartup = false;
		this.#persist();
	}

	resetTheme(): void {
		this.themeMode = "light";
		this.customTheme = { ...DEFAULT_CUSTOM_THEME };
		this.#persist();
	}

	resetCanvas(): void {
		this.checkerMode = "screen";
		this.checkerLight = DEFAULT_CHECKER_LIGHT;
		this.checkerDark = DEFAULT_CHECKER_DARK;
		this.checkerPixelWidth = DEFAULT_CHECKER_PIXEL_WIDTH;
		this.checkerPixelHeight = DEFAULT_CHECKER_PIXEL_HEIGHT;
		this.#persist();
	}

	resetAccessibility(): void {
		this.reducedMotion = false;
		this.#persist();
	}

	resetAll(): void {
		this.uiScale = UI_SCALE_MIN;
		this.openLastProjectOnStartup = false;
		this.themeMode = "light";
		this.customTheme = { ...DEFAULT_CUSTOM_THEME };
		this.checkerMode = "screen";
		this.checkerLight = DEFAULT_CHECKER_LIGHT;
		this.checkerDark = DEFAULT_CHECKER_DARK;
		this.checkerPixelWidth = DEFAULT_CHECKER_PIXEL_WIDTH;
		this.checkerPixelHeight = DEFAULT_CHECKER_PIXEL_HEIGHT;
		this.reducedMotion = false;
		this.#persist();
	}
}

export const preferences = new PreferencesState();

/** Applies workspace scale, theme tokens, and checkerboard colors to the DOM. */
export function applyPreferencesToDocument(): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	root.style.fontSize = `${16 * preferences.scale}px`;
	root.classList.toggle("dark", preferences.darkTheme);

	const custom =
		preferences.themeMode === "custom"
			? customThemeCssVariables(preferences.customTheme)
			: null;
	for (const property of CUSTOM_THEME_PROPERTIES) {
		const value = custom?.[property];
		if (value) root.style.setProperty(property, value);
		else root.style.removeProperty(property);
	}

	root.style.setProperty("--checker-light", preferences.checkerLight);
	root.style.setProperty("--checker-dark", preferences.checkerDark);
}
