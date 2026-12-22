/**
 * Frame tweening helpers.
 *
 * Tweening generates intermediate frames from the selected frame's layers by
 * interpolating an affine transform (movement, scale, rotation, skew) through
 * the existing selection-transform pipeline. Rotation therefore uses RotSprite
 * (Scale2x upscale, nearest-neighbor rotation, nearest downscale), matching
 * the canvas selection handles.
 */

import { celContentBounds, createCel, createEmptyCel, tightenCel } from "./cel.js";
import { transformSelection, type SelectionTransform } from "./transform.js";
import type { Cel } from "./types.js";

export const TWEEN_MIN_FRAMES = 2;
export const TWEEN_MAX_FRAMES = 120;
export const TWEEN_MIN_MOVE = -2048;
export const TWEEN_MAX_MOVE = 2048;
export const TWEEN_MIN_SCALE = 10;
export const TWEEN_MAX_SCALE = 400;
export const TWEEN_MIN_ROTATION = -360;
export const TWEEN_MAX_ROTATION = 360;
export const TWEEN_MIN_SKEW = -60;
export const TWEEN_MAX_SKEW = 60;

export type TweenPlacement = "future" | "before";
export type TweenEasingFamily =
	| "linear"
	| "sine"
	| "quad"
	| "cubic"
	| "quart"
	| "quint"
	| "expo"
	| "circ";
export type TweenEasingDirection = "in" | "out" | "in-out" | "out-in";
export type TweenEasing =
	| "linear"
	| `${Exclude<TweenEasingFamily, "linear">}-${TweenEasingDirection}`
	| "ease-in"
	| "ease-out"
	| "ease-in-out"
	| "ease-out-in";

export interface TweenOptions {
	/** Total frames in the tweened animation, including the current frame. */
	frames?: number;
	moveX?: number;
	moveY?: number;
	/** Final scale percentage; 100 keeps the original size. */
	scaleX?: number;
	scaleY?: number;
	/** Rotation in degrees. */
	rotation?: number;
	/** Horizontal/vertical skew in degrees. */
	skewX?: number;
	skewY?: number;
	easing?: TweenEasing;
	/** Overwrite future frames (default) or insert new frames before current. */
	placement?: TweenPlacement;
}

export interface NormalizedTweenOptions {
	frames: number;
	moveX: number;
	moveY: number;
	scaleX: number;
	scaleY: number;
	rotation: number;
	skewX: number;
	skewY: number;
	easing: TweenEasing;
	placement: TweenPlacement;
}

export interface TweenPose {
	moveX: number;
	moveY: number;
	transform: SelectionTransform;
}

export interface TweenSourceRect {
	x: number;
	y: number;
	width: number;
	height: number;
	/** Center of the source rect; scaling and rotation pivot around it. */
	pivotX: number;
	pivotY: number;
}

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

function normalizeNumber(
	value: unknown,
	fallback: number,
	min: number,
	max: number,
	integer: boolean,
): number {
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) return fallback;
	const clamped = clamp(parsed, min, max);
	return integer ? Math.round(clamped) : clamped;
}

const EASING_FAMILIES = new Set<TweenEasingFamily>([
	"linear",
	"sine",
	"quad",
	"cubic",
	"quart",
	"quint",
	"expo",
	"circ",
]);

const LEGACY_EASINGS: Record<
	string,
	{ family: TweenEasingFamily; direction: TweenEasingDirection }
> = {
	"ease-in": { family: "quad", direction: "in" },
	"ease-out": { family: "quad", direction: "out" },
	"ease-in-out": { family: "quad", direction: "in-out" },
	"ease-out-in": { family: "quad", direction: "out-in" },
};

/** Builds the canonical easing id for a curve family and direction. */
export function tweenEasingId(
	family: TweenEasingFamily,
	direction: TweenEasingDirection,
): TweenEasing {
	return family === "linear"
		? "linear"
		: (`${family}-${direction}` as TweenEasing);
}

/** Splits an easing id into its curve family and direction. */
export function parseTweenEasing(easing: string): {
	family: TweenEasingFamily;
	direction: TweenEasingDirection;
} {
	const value = easing.trim().toLowerCase();
	const legacy = LEGACY_EASINGS[value];
	if (legacy) return { ...legacy };
	if (value === "linear") return { family: "linear", direction: "in-out" };

	let direction: TweenEasingDirection | null = null;
	let familyText = "";
	if (value.endsWith("-in-out")) {
		direction = "in-out";
		familyText = value.slice(0, -7);
	} else if (value.endsWith("-out-in")) {
		direction = "out-in";
		familyText = value.slice(0, -7);
	} else if (value.endsWith("-out")) {
		direction = "out";
		familyText = value.slice(0, -4);
	} else if (value.endsWith("-in")) {
		direction = "in";
		familyText = value.slice(0, -3);
	}
	const family = familyText as TweenEasingFamily;
	if (!direction || !EASING_FAMILIES.has(family) || family === "linear") {
		return { family: "linear", direction: "in-out" };
	}
	return { family, direction };
}

function normalizeEasing(value: unknown): TweenEasing {
	if (typeof value !== "string") return "linear";
	const parsed = parseTweenEasing(value);
	return tweenEasingId(parsed.family, parsed.direction);
}

function normalizePlacement(value: unknown): TweenPlacement {
	return value === "before" ? "before" : "future";
}

export function defaultTweenOptions(): NormalizedTweenOptions {
	return {
		frames: 4,
		moveX: 0,
		moveY: 0,
		scaleX: 100,
		scaleY: 100,
		rotation: 0,
		skewX: 0,
		skewY: 0,
		easing: "linear",
		placement: "future",
	};
}

export function normalizeTweenOptions(
	value: TweenOptions | undefined,
): NormalizedTweenOptions {
	const raw = value ?? {};
	return {
		frames: normalizeNumber(
			raw.frames,
			4,
			TWEEN_MIN_FRAMES,
			TWEEN_MAX_FRAMES,
			true,
		),
		moveX: normalizeNumber(raw.moveX, 0, TWEEN_MIN_MOVE, TWEEN_MAX_MOVE, true),
		moveY: normalizeNumber(raw.moveY, 0, TWEEN_MIN_MOVE, TWEEN_MAX_MOVE, true),
		scaleX: normalizeNumber(
			raw.scaleX,
			100,
			TWEEN_MIN_SCALE,
			TWEEN_MAX_SCALE,
			false,
		),
		scaleY: normalizeNumber(
			raw.scaleY,
			100,
			TWEEN_MIN_SCALE,
			TWEEN_MAX_SCALE,
			false,
		),
		rotation: normalizeNumber(
			raw.rotation,
			0,
			TWEEN_MIN_ROTATION,
			TWEEN_MAX_ROTATION,
			false,
		),
		skewX: normalizeNumber(raw.skewX, 0, TWEEN_MIN_SKEW, TWEEN_MAX_SKEW, false),
		skewY: normalizeNumber(raw.skewY, 0, TWEEN_MIN_SKEW, TWEEN_MAX_SKEW, false),
		easing: normalizeEasing(raw.easing),
		placement: normalizePlacement(raw.placement),
	};
}

function easeCurveIn(family: TweenEasingFamily, t: number): number {
	switch (family) {
		case "sine":
			return 1 - Math.cos((t * Math.PI) / 2);
		case "quad":
			return t * t;
		case "cubic":
			return t * t * t;
		case "quart":
			return t * t * t * t;
		case "quint":
			return t * t * t * t * t;
		case "expo":
			return t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
		case "circ":
			return 1 - Math.sqrt(Math.max(0, 1 - t * t));
		default:
			return t;
	}
}

function applyEasingDirection(
	family: TweenEasingFamily,
	direction: TweenEasingDirection,
	time: number,
): number {
	if (family === "linear") return time;
	switch (direction) {
		case "in":
			return easeCurveIn(family, time);
		case "out":
			return 1 - easeCurveIn(family, 1 - time);
		case "in-out":
			return time < 0.5
				? easeCurveIn(family, time * 2) / 2
				: 1 - easeCurveIn(family, (1 - time) * 2) / 2;
		case "out-in":
			return time < 0.5
				? (1 - easeCurveIn(family, 1 - time * 2)) / 2
				: (1 + easeCurveIn(family, time * 2 - 1)) / 2;
	}
}

/** Applies the selected easing curve and direction to a 0..1 time value. */
export function tweenEasedProgress(easing: TweenEasing, t: number): number {
	const time = clamp(t, 0, 1);
	const { family, direction } = parseTweenEasing(easing);
	return clamp(applyEasingDirection(family, direction, time), 0, 1);
}

/** Converts a 0..1 progress value into the transform pose for that progress. */
export function tweenPoseAt(
	progress: number,
	options: NormalizedTweenOptions,
): TweenPose {
	const p = clamp(progress, 0, 1);
	const scaleX = 1 + (options.scaleX / 100 - 1) * p;
	const scaleY = 1 + (options.scaleY / 100 - 1) * p;
	const skewX = clamp(
		Math.tan((options.skewX * Math.PI) / 180),
		-2,
		2,
	) * p;
	const skewY = clamp(
		Math.tan((options.skewY * Math.PI) / 180),
		-2,
		2,
	) * p;
	return {
		moveX: options.moveX * p,
		moveY: options.moveY * p,
		transform: {
			scaleX,
			scaleY,
			skewX,
			skewY,
			angle: ((options.rotation * Math.PI) / 180) * p,
		},
	};
}

/**
 * Poses for the generated frames in timeline order.
 *
 * `future` mode generates frames after the current one, progressing from the
 * untransformed current frame toward the full transform. `before` mode
 * generates frames before the current one, starting at the full transform and
 * approaching the untouched current frame at the end.
 */
export function tweenPoses(options: NormalizedTweenOptions): TweenPose[] {
	const count = options.frames - 1;
	if (count <= 0) return [];
	const poses: TweenPose[] = [];
	for (let index = 0; index < count; index++) {
		const time = (index + 1) / count;
		const progress =
			options.placement === "before"
				? 1 - tweenEasedProgress(options.easing, (index) / count)
				: tweenEasedProgress(options.easing, time);
		poses.push(tweenPoseAt(progress, options));
	}
	return poses;
}

/**
 * Common source rectangle for transforming the selected layers together.
 * The pivot is the center of their combined painted content, so scaling or
 * rotation keeps multi-layer sprites aligned around the artwork rather than
 * an arbitrary canvas corner.
 */
export function computeTweenSourceRect(
	cels: readonly (Cel | null | undefined)[],
): TweenSourceRect {
	let minX = Infinity;
	let minY = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	for (const cel of cels) {
		if (!cel) continue;
		const bounds = celContentBounds(cel);
		if (!bounds) continue;
		minX = Math.min(minX, bounds.x);
		minY = Math.min(minY, bounds.y);
		maxX = Math.max(maxX, bounds.x + bounds.width);
		maxY = Math.max(maxY, bounds.y + bounds.height);
	}
	if (!Number.isFinite(minX) || !Number.isFinite(minY)) {
		return { x: 0, y: 0, width: 1, height: 1, pivotX: 0.5, pivotY: 0.5 };
	}
	const width = Math.max(1, maxX - minX);
	const height = Math.max(1, maxY - minY);
	return {
		x: minX,
		y: minY,
		width,
		height,
		pivotX: minX + width / 2,
		pivotY: minY + height / 2,
	};
}

function copyCelIntoBuffer(
	cel: Cel,
	rect: TweenSourceRect,
	buffer: Uint32Array,
): void {
	const x0 = Math.max(rect.x, cel.x);
	const y0 = Math.max(rect.y, cel.y);
	const x1 = Math.min(rect.x + rect.width, cel.x + cel.width);
	const y1 = Math.min(rect.y + rect.height, cel.y + cel.height);
	if (x1 <= x0 || y1 <= y0) return;
	for (let y = y0; y < y1; y++) {
		const sourceRow = (y - cel.y) * cel.width + (x0 - cel.x);
		const targetRow = (y - rect.y) * rect.width + (x0 - rect.x);
		const count = x1 - x0;
		buffer.set(cel.pixels.subarray(sourceRow, sourceRow + count), targetRow);
	}
}

/**
 * Transforms one source cel for a tween pose using the selection transform
 * pipeline and returns a fresh tightened cel in document coordinates.
 */
export function transformCelForTween(
	cel: Cel | null | undefined,
	rect: TweenSourceRect,
	pose: TweenPose,
): Cel {
	if (!cel || !celContentBounds(cel)) return createEmptyCel();

	const { transform } = pose;
	const identityTransform =
		Math.abs(transform.scaleX - 1) < 1e-9 &&
		Math.abs(transform.scaleY - 1) < 1e-9 &&
		Math.abs(transform.skewX) < 1e-9 &&
		Math.abs(transform.skewY) < 1e-9 &&
		Math.abs(transform.angle) < 1e-9;
	if (identityTransform) {
		const shifted = createCel(
			cel.pixels,
			cel.width,
			cel.height,
			cel.x + Math.round(pose.moveX),
			cel.y + Math.round(pose.moveY),
		);
		return tightenCel(shifted, true) ?? createEmptyCel();
	}

	const pixels = new Uint32Array(rect.width * rect.height);
	copyCelIntoBuffer(cel, rect, pixels);
	const mask = new Uint8Array(rect.width * rect.height);
	mask.fill(1);
	const result = transformSelection(
		{ pixels, mask, width: rect.width, height: rect.height },
		transform,
	);
	if (result.width <= 0 || result.height <= 0) return createEmptyCel();

	const x = Math.round(rect.pivotX - result.width / 2 + pose.moveX);
	const y = Math.round(rect.pivotY - result.height / 2 + pose.moveY);
	const created = createCel(result.pixels, result.width, result.height, x, y);
	return tightenCel(created, true) ?? createEmptyCel();
}

/**
 * Overlays the non-transparent pixels of `overlay` onto `base`. Fully
 * transparent overlay pixels leave the destination untouched. Returns the
 * original cel unchanged when the overlay is empty; otherwise a fresh
 * independent cel (breaking any link set on the destination frame).
 */
export function overlayTweenCel(
	base: Cel | null,
	overlay: Cel,
): { cel: Cel | null; changed: boolean } {
	if (!celContentBounds(overlay)) return { cel: base, changed: false };
	if (!base || !celContentBounds(base)) {
		return { cel: overlay, changed: true };
	}

	const minX = Math.min(base.x, overlay.x);
	const minY = Math.min(base.y, overlay.y);
	const maxX = Math.max(base.x + base.width, overlay.x + overlay.width);
	const maxY = Math.max(base.y + base.height, overlay.y + overlay.height);
	const width = maxX - minX;
	const height = maxY - minY;
	const pixels = new Uint32Array(width * height);

	for (let y = 0; y < base.height; y++) {
		const targetRow = (base.y + y - minY) * width + (base.x - minX);
		pixels.set(
			base.pixels.subarray(y * base.width, (y + 1) * base.width),
			targetRow,
		);
	}
	for (let y = 0; y < overlay.height; y++) {
		const row = y * overlay.width;
		const targetRow = (overlay.y + y - minY) * width + (overlay.x - minX);
		for (let x = 0; x < overlay.width; x++) {
			const value = overlay.pixels[row + x]!;
			if ((value >>> 24) === 0) continue;
			pixels[targetRow + x] = value;
		}
	}

	const merged = tightenCel(
		createCel(pixels, width, height, minX, minY),
		true,
	);
	return { cel: merged ?? createEmptyCel(), changed: true };
}
