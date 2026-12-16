export type LayoutPreset = "default" | "mirrored" | "a" | "b" | "c";

export interface LayoutPresetOption {
	id: LayoutPreset;
	label: string;
}

export const LAYOUT_PRESETS: readonly LayoutPresetOption[] = [
	{ id: "default", label: "Default" },
	{ id: "mirrored", label: "Mirrored" },
	{ id: "a", label: "A" },
	{ id: "b", label: "B" },
	{ id: "c", label: "C" },
];

export const LAYOUT_STORAGE_KEY = "pixel-spell-layout";

export function normalizeLayoutPreset(value: unknown): LayoutPreset {
	return value === "mirrored" || value === "a" || value === "b" || value === "c"
		? value
		: "default";
}

function loadLayoutPreset(): LayoutPreset {
	try {
		const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
		if (raw === null) return "default";
		return normalizeLayoutPreset(JSON.parse(raw));
	} catch {
		// Storage can be unavailable in private browsing contexts.
		return "default";
	}
}

class LayoutState {
	preset = $state<LayoutPreset>("default");

	constructor() {
		this.preset = loadLayoutPreset();
	}

	setPreset(value: LayoutPreset | string): void {
		const next = normalizeLayoutPreset(value);
		if (next === this.preset) return;
		this.preset = next;
		try {
			localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(next));
		} catch {
			// Ignore storage restrictions.
		}
	}
}

export const layout = new LayoutState();
