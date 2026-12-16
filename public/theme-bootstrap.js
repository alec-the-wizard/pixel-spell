try {
	const root = document.documentElement;
	const raw = localStorage.getItem("pixel-spell-preferences");
	let stored = null;
	try {
		stored = raw ? JSON.parse(raw) : null;
	} catch {
		stored = null;
	}
	const hex = /^#[0-9a-f]{6}$/i;
	const color = (value, fallback) =>
		typeof value === "string" && hex.test(value) ? value : fallback;
	const isDark = (value) => {
		const normalized = color(value, "#ffffff");
		const n = Number.parseInt(normalized.slice(1), 16);
		const channel = (v) => {
			const s = v / 255;
			return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
		};
		return (
			0.2126 * channel((n >> 16) & 255) +
				0.7152 * channel((n >> 8) & 255) +
				0.0722 * channel(n & 255) <
			0.22
		);
	};
	const themeMode =
		stored && (stored.themeMode === "light" || stored.themeMode === "dark" || stored.themeMode === "custom")
			? stored.themeMode
			: localStorage.getItem("pixel-spell-theme") === "dark"
				? "dark"
				: "light";
	const custom = stored && stored.customTheme && typeof stored.customTheme === "object" ? stored.customTheme : null;
	const background = color(custom && custom.background, "#fafafd");
	const dark =
		themeMode === "dark" || (themeMode === "custom" && isDark(background));
	root.classList.toggle("dark", dark);

	if (stored && typeof stored.uiScale === "number" && Number.isFinite(stored.uiScale)) {
		const scale = Math.max(100, Math.min(200, Math.round(stored.uiScale / 10) * 10));
		root.style.fontSize = `${(16 * scale) / 100}px`;
	}

	if (themeMode === "custom" && custom) {
		const foreground = color(custom.foreground, "#202020");
		const surface = color(custom.surface, "#ffffff");
		const panel = color(custom.panel, "#f2f2f5");
		const mutedText = color(custom.mutedText, "#606060");
		const primary = color(custom.primary, "#0069cc");
		const accent = color(custom.accent, "#e7e7ea");
		const border = color(custom.border, "#e4e5e6");
		const rgba = (value, alpha) => {
			const n = Number.parseInt(value.slice(1), 16);
			return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
		};
		const p = Number.parseInt(primary.slice(1), 16);
		const channel = (v) => {
			const s = v / 255;
			return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
		};
		const lum =
			0.2126 * channel((p >> 16) & 255) +
			0.7152 * channel((p >> 8) & 255) +
			0.0722 * channel(p & 255);
		const primaryText = lum > 0.35 ? "#0b0c0d" : "#ffffff";
		const vars = {
			"--background": background,
			"--foreground": foreground,
			"--card": surface,
			"--card-foreground": foreground,
			"--popover": surface,
			"--popover-foreground": foreground,
			"--primary": primary,
			"--primary-foreground": primaryText,
			"--secondary": panel,
			"--secondary-foreground": foreground,
			"--muted": panel,
			"--muted-foreground": mutedText,
			"--accent": accent,
			"--accent-foreground": foreground,
			"--destructive": dark ? "#f48771" : "#ad0707",
			"--border": border,
			"--input": border,
			"--ring": primary,
			"--sidebar": panel,
			"--sidebar-foreground": foreground,
			"--sidebar-primary": primary,
			"--sidebar-primary-foreground": primaryText,
			"--sidebar-accent": accent,
			"--sidebar-accent-foreground": foreground,
			"--sidebar-border": border,
			"--sidebar-ring": primary,
			"--grid-line": rgba(foreground, dark ? 0.13 : 0.16),
			"--pixel-grid-line": rgba(foreground, dark ? 0.06 : 0.07),
			"--canvas-dot": rgba(foreground, dark ? 0.1 : 0.13),
		};
		for (const [property, value] of Object.entries(vars)) {
			root.style.setProperty(property, value);
		}
	}

	if (stored) {
		root.style.setProperty(
			"--checker-light",
			color(stored.checkerLight, "#ffffff"),
		);
		root.style.setProperty(
			"--checker-dark",
			color(stored.checkerDark, "#eaeaea"),
		);
	}
} catch {
	// Ignore storage restrictions.
}
