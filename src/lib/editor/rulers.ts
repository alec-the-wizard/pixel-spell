/**
 * Workspace guide preferences and project-level ruler guide helpers.
 *
 * Rulers and mouse guides are workspace view preferences (both disabled by
 * default), while ruler guides belong to the document and survive save/open
 * and project switches. Guide positions use document pixel coordinates and may
 * sit on half pixels.
 */

import { uid } from "./doc.js";
import type { Guide, GuideOrientation } from "./types.js";

/** Height/width of the ruler bands in CSS pixels. */
export const RULER_SIZE = 22;
/** A guide must be this close (screen pixels) to be draggable. */
export const GUIDE_HIT_TOLERANCE = 6;
/** Guides snap to half document pixels, matching the mirror axes. */
export const GUIDE_STEP = 0.5;
/** Guard against pathological guide lists in project metadata. */
export const MAX_GUIDES = 256;

export const RULER_STORAGE_KEY = "pixel-spell-rulers";
/** Purple guide stroke, matching the mirror guide dash pattern. */
export const GUIDE_COLOR = "rgba(168, 85, 247, 0.95)";
/** Green crosshair lines that follow the pointer. */
export const MOUSE_GUIDE_COLOR = "rgba(34, 197, 94, 0.95)";
export const MOUSE_GUIDE_STORAGE_KEY = "pixel-spell-mouse-guides";

export interface RulerSettings {
	enabled: boolean;
}

export const DEFAULT_RULER_SETTINGS: RulerSettings = {
	enabled: false,
};

export interface MouseGuideSettings {
	enabled: boolean;
}

export const DEFAULT_MOUSE_GUIDE_SETTINGS: MouseGuideSettings = {
	enabled: false,
};

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

/** Rounds a document coordinate to the nearest half pixel. */
export function snapGuidePosition(value: number): number {
	return Math.round(value / GUIDE_STEP) * GUIDE_STEP;
}

/** Maximum valid guide position for an orientation. */
export function guideLimit(
	orientation: GuideOrientation,
	width: number,
	height: number,
): number {
	return orientation === "vertical" ? width : height;
}

/** True when a guide position still lies on the canvas. */
export function isGuidePositionInBounds(
	orientation: GuideOrientation,
	position: number,
	width: number,
	height: number,
): boolean {
	const limit = guideLimit(orientation, width, height);
	return Number.isFinite(position) && position >= 0 && position <= limit;
}

/** Coerces an unknown value to a valid ruler preference object. */
export function normalizeRulerSettings(value: unknown): RulerSettings {
	const source =
		value && typeof value === "object"
			? (value as Partial<Record<keyof RulerSettings, unknown>>)
			: {};
	return {
		enabled:
			typeof source.enabled === "boolean"
				? source.enabled
				: DEFAULT_RULER_SETTINGS.enabled,
	};
}

/** Reads the workspace ruler preference from local storage. */
export function loadRulerSettings(): RulerSettings {
	try {
		const raw = localStorage.getItem(RULER_STORAGE_KEY);
		if (!raw) return { ...DEFAULT_RULER_SETTINGS };
		return normalizeRulerSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_RULER_SETTINGS };
	}
}

/** Persists the workspace ruler preference. Storage failures are non-fatal. */
export function saveRulerSettings(settings: RulerSettings): void {
	try {
		localStorage.setItem(RULER_STORAGE_KEY, JSON.stringify(settings));
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

/** Coerces an unknown value to a valid mouse guide preference object. */
export function normalizeMouseGuideSettings(value: unknown): MouseGuideSettings {
	const source =
		value && typeof value === "object"
			? (value as Partial<Record<keyof MouseGuideSettings, unknown>>)
			: {};
	return {
		enabled:
			typeof source.enabled === "boolean"
				? source.enabled
				: DEFAULT_MOUSE_GUIDE_SETTINGS.enabled,
	};
}

/** Reads the workspace mouse guide preference from local storage. */
export function loadMouseGuideSettings(): MouseGuideSettings {
	try {
		const raw = localStorage.getItem(MOUSE_GUIDE_STORAGE_KEY);
		if (!raw) return { ...DEFAULT_MOUSE_GUIDE_SETTINGS };
		return normalizeMouseGuideSettings(JSON.parse(raw));
	} catch {
		return { ...DEFAULT_MOUSE_GUIDE_SETTINGS };
	}
}

/** Persists the workspace mouse guide preference. Storage failures are non-fatal. */
export function saveMouseGuideSettings(settings: MouseGuideSettings): void {
	try {
		localStorage.setItem(MOUSE_GUIDE_STORAGE_KEY, JSON.stringify(settings));
	} catch {
		// Storage can be unavailable in private browsing contexts.
	}
}

/** Normalizes parsed guide metadata, dropping malformed or off-canvas entries. */
export function normalizeGuides(
	value: unknown,
	width: number,
	height: number,
): Guide[] {
	if (!Array.isArray(value)) return [];
	const guides: Guide[] = [];
	for (const entry of value) {
		if (guides.length >= MAX_GUIDES) break;
		if (!entry || typeof entry !== "object") continue;
		const raw = entry as Partial<Record<keyof Guide, unknown>>;
		const orientation =
			raw.orientation === "horizontal" || raw.orientation === "vertical"
				? raw.orientation
				: null;
		const position = Number(raw.position);
		if (!orientation || !Number.isFinite(position)) continue;
		if (!isGuidePositionInBounds(orientation, position, width, height)) continue;
		guides.push({
			id: uid("guide"),
			orientation,
			position: snapGuidePosition(clamp(position, 0, guideLimit(orientation, width, height))),
		});
	}
	return guides;
}
