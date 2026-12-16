import { unpackColor, type Rgba } from "./color.js";
import type { IsoBoxEdgeMode, ShadingMode } from "./types.js";

/** Interaction states of the isometric box tool, ported from Pixelorama. */
export const ISO_BOX_STATE = {
	SIDE_A: 0,
	SIDE_GAP: 1,
	SIDE_B: 2,
	HEIGHT: 3,
	READY: 4,
} as const;

export type IsoBoxState = (typeof ISO_BOX_STATE)[keyof typeof ISO_BOX_STATE];

export interface IsoPoint {
	x: number;
	y: number;
}

/** Edge polylines grouped by which faces meet along them. */
export interface IsoBoxEdges {
	edgeUp: IsoPoint[];
	edgeDownLeft: IsoPoint[];
	edgeDownRight: IsoPoint[];
	edgeLeft: IsoPoint[];
	edgeRight: IsoPoint[];
	edgeTopLeft: IsoPoint[];
	edgeTopRight: IsoPoint[];
	edgeCenter: IsoPoint[];
}

/** A rendered filled box in local bitmap coordinates. Empty cells are 0. */
export interface IsoBoxBitmap {
	width: number;
	height: number;
	/** Document-space coordinates of the bitmap's top-left pixel. */
	x: number;
	y: number;
	pixels: Uint32Array;
}

export interface IsoBoxFillOptions {
	origin: IsoPoint;
	/** Four placed basis points: side A, gap end, side B, height. */
	controls: readonly [IsoPoint, IsoPoint, IsoPoint, IsoPoint];
	thickness: number;
	/** Top face color. */
	topColor: number;
	leftColor: number;
	rightColor: number;
	/** Color used by the "tool" edge mode. */
	edgeColor: number;
	edgeMode: IsoBoxEdgeMode;
}

const UP: IsoPoint = { x: 0, y: -1 };

function add(a: IsoPoint, b: IsoPoint): IsoPoint {
	return { x: a.x + b.x, y: a.y + b.y };
}

function sub(a: IsoPoint, b: IsoPoint): IsoPoint {
	return { x: a.x - b.x, y: a.y - b.y };
}

function neg(a: IsoPoint): IsoPoint {
	return { x: -a.x, y: -a.y };
}

function offset(a: IsoPoint, dx: number, dy: number): IsoPoint {
	return { x: a.x + dx, y: a.y + dy };
}

function angle(from: IsoPoint, to: IsoPoint): number {
	return Math.atan2(to.y - from.y, to.x - from.x);
}

function clampThickness(thickness: number): number {
	return Math.max(1, Math.round(thickness));
}

/** Standard Bresenham line, including both endpoints. */
export function isoBresenham(from: IsoPoint, to: IsoPoint): IsoPoint[] {
	const points: IsoPoint[] = [];
	let x = Math.round(from.x);
	let y = Math.round(from.y);
	const endX = Math.round(to.x);
	const endY = Math.round(to.y);
	const dx = Math.abs(endX - x);
	const dy = -Math.abs(endY - y);
	const stepX = x < endX ? 1 : -1;
	const stepY = y < endY ? 1 : -1;
	let error = dx + dy;

	while (true) {
		points.push({ x, y });
		if (x === endX && y === endY) break;
		const doubled = 2 * error;
		if (doubled >= dy) {
			error += dy;
			x += stepX;
		}
		if (doubled <= dx) {
			error += dx;
			y += stepY;
		}
	}
	return points;
}

/** Bresenham line stamped with a square footprint, matching Pixelorama. */
export function isoLineWithThickness(
	from: IsoPoint,
	to: IsoPoint,
	thickness: number,
): IsoPoint[] {
	const size = clampThickness(thickness);
	const half = size >> 1;
	const points: IsoPoint[] = [];
	for (const pixel of isoBresenham(from, to)) {
		const startX = pixel.x - half;
		const startY = pixel.y - half;
		for (let yy = 0; yy < size; yy++) {
			for (let xx = 0; xx < size; xx++) {
				points.push({ x: startX + xx, y: startY + yy });
			}
		}
	}
	return points;
}

/**
 * Angle snapping for the next basis point (Shift). Integer 22.5-degree steps
 * use true rotation; the remaining steps fall back to the nearest 2:1 / 1:2
 * pixel slope, like Pixelorama's isometric angle constraint.
 */
export function constrainIsoBoxAngle(
	point: IsoPoint,
	snap: boolean,
	state: IsoBoxState,
	origin: IsoPoint,
	controls: readonly IsoPoint[],
): IsoPoint {
	if (!snap || state >= ISO_BOX_STATE.HEIGHT) return { ...point };
	const previous =
		controls.length > 0 ? controls[controls.length - 1]! : origin;
	const rawAngle = (angle(previous, point) * 180) / Math.PI;
	const snapped = Math.round(rawAngle / 22.5) * 22.5;
	const distance = Math.hypot(point.x - previous.x, point.y - previous.y);

	if (!Number.isInteger(snapped)) {
		const diff = sub(point, previous);
		const ratio =
			Math.abs(diff.x) > Math.abs(diff.y)
				? { x: 2, y: 1 }
				: { x: 1, y: 2 };
		const dirX = Math.sign(diff.x);
		const dirY = Math.sign(diff.y);
		const axis = { x: dirX * ratio.x, y: dirY * ratio.y };
		const lengthSquared = axis.x * axis.x + axis.y * axis.y;
		const projection = (diff.x * axis.x + diff.y * axis.y) / lengthSquared;
		const projected = {
			x: Math.round(Math.abs(projection * axis.x)),
			y: Math.round(Math.abs(projection * axis.y)),
		};
		const factor =
			Math.abs(diff.x) > Math.abs(diff.y) ? projected.y : projected.x;
		return {
			x: Math.round(previous.x + dirX * ratio.x * factor - dirX),
			y: Math.round(previous.y + dirY * ratio.y * factor - dirY),
		};
	}

	const radians = (snapped * Math.PI) / 180;
	return {
		x: Math.round(previous.x + Math.cos(radians) * distance),
		y: Math.round(previous.y + Math.sin(radians) * distance),
	};
}

/** Stage-dependent restriction for the next basis point. */
export function constrainIsoBoxPoint(
	oldPoint: IsoPoint,
	point: IsoPoint,
	state: IsoBoxState,
	origin: IsoPoint,
	controls: readonly IsoPoint[],
): IsoPoint {
	const next = { ...point };

	if (state === ISO_BOX_STATE.SIDE_A) {
		next.x = Math.max(origin.x, next.x);
	} else if (state === ISO_BOX_STATE.SIDE_GAP) {
		const first = controls[0];
		if (!first) return next;
		next.x = Math.max(first.x, next.x);
		if (angle(origin, next) > angle(origin, first)) return { ...oldPoint };
	} else if (state === ISO_BOX_STATE.SIDE_B) {
		const first = controls[0];
		const second = controls[1];
		if (!first || !second) return next;
		next.x = Math.max(second.x, next.x);
		if (angle(first, next) > angle(first, second)) return { ...oldPoint };
	} else if (state === ISO_BOX_STATE.HEIGHT) {
		const third = controls[2];
		if (!third) return next;
		next.x = third.x;
		// Once x is aligned, the distance to the base is the vertical offset.
		next.y = third.y - Math.abs(Math.floor(next.y - third.y));
	}
	return next;
}

function makePolygon(first: IsoPoint, steps: readonly IsoPoint[]): IsoPoint[] {
	const polygon: IsoPoint[] = [{ ...first }];
	let current = { ...first };
	for (const step of steps) {
		current = add(current, step);
		polygon.push(current);
	}
	return polygon;
}

function pointOnSegment(
	px: number,
	py: number,
	a: IsoPoint,
	b: IsoPoint,
): boolean {
	const cross = (px - a.x) * (b.y - a.y) - (py - a.y) * (b.x - a.x);
	if (cross !== 0) return false;
	return (
		px >= Math.min(a.x, b.x) &&
		px <= Math.max(a.x, b.x) &&
		py >= Math.min(a.y, b.y) &&
		py <= Math.max(a.y, b.y)
	);
}

/** Even-odd polygon inclusion test with boundary points included. */
export function pointInPolygon(x: number, y: number, polygon: readonly IsoPoint[]): boolean {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const a = polygon[i]!;
		const b = polygon[j]!;
		if (pointOnSegment(x, y, a, b)) return true;
		const intersects =
			a.y > y !== b.y > y &&
			x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
		if (intersects) inside = !inside;
	}
	return inside;
}

/**
 * Builds the outline edges for a draft or finished box. When `state` is below
 * READY, `cursor` is appended as the provisional next point, so the preview
 * grows from a single line to a top face and finally a full box.
 */
export function isoBoxEdges(
	origin: IsoPoint,
	controls: readonly IsoPoint[],
	state: IsoBoxState,
	cursor: IsoPoint | null,
	thickness: number,
): IsoBoxEdges {
	const rest = controls.map((control) => ({ ...control }));
	if (state < ISO_BOX_STATE.READY) rest.push({ ...(cursor ?? origin) });

	const edges: IsoBoxEdges = {
		edgeUp: [],
		edgeDownLeft: [],
		edgeDownRight: [],
		edgeLeft: [],
		edgeRight: [],
		edgeTopLeft: [],
		edgeTopRight: [],
		edgeCenter: [],
	};
	if (rest.length < 1) return edges;

	const t = clampThickness(thickness);
	edges.edgeTopLeft = isoLineWithThickness(origin, rest[0]!, t);
	if (rest.length < 2) return edges;

	const gap = sub(rest[1]!, rest[0]!);
	let pointB = rest[1]!;
	const gapPoints = isoLineWithThickness(rest[0]!, add(rest[0]!, gap), t);
	if (rest.length < 4) edges.edgeCenter = gapPoints;

	if (rest.length >= 3) {
		pointB = rest[2]!;
		edges.edgeTopRight = isoLineWithThickness(
			add(rest[0]!, gap),
			pointB,
			t,
		);
	}

	const upperA = offset(add(sub(pointB, rest[1]!), origin), UP.x, UP.y);
	const roofEnd = add(upperA, gap);
	const arc = [
		...isoLineWithThickness(add(pointB, UP), roofEnd, t),
		...isoLineWithThickness(roofEnd, upperA, t),
		...isoLineWithThickness(upperA, add(origin, UP), t),
	];

	if (rest.length < 4) {
		edges.edgeUp = arc;
		return edges;
	}

	const height: IsoPoint = {
		x: 0,
		y: -Math.abs(rest[3]!.y - rest[2]!.y),
	};
	edges.edgeTopLeft = edges.edgeTopLeft.map((p) => add(p, height));
	edges.edgeTopRight = edges.edgeTopRight.map((p) => add(p, height));
	edges.edgeUp = arc.map((p) => add(p, height));
	edges.edgeDownLeft = isoLineWithThickness(origin, rest[0]!, t);
	edges.edgeDownRight = isoLineWithThickness(
		add(rest[0]!, gap),
		pointB,
		t,
	);
	edges.edgeLeft = isoLineWithThickness(origin, add(origin, height), t);
	edges.edgeRight = isoLineWithThickness(pointB, add(pointB, height), t);

	const center: IsoPoint[] = [];
	for (const point of gapPoints) {
		const end = add(point, height);
		end.y = Math.min(point.y, end.y);
		center.push(...isoBresenham(point, end));
	}
	edges.edgeCenter = center;
	return edges;
}

/** Deduplicated union of all edge pixel lists, preserving order. */
export function isoBoxEdgePoints(edges: IsoBoxEdges): IsoPoint[] {
	const unique = new Map<string, IsoPoint>();
	for (const list of [
		edges.edgeUp,
		edges.edgeDownLeft,
		edges.edgeDownRight,
		edges.edgeLeft,
		edges.edgeRight,
		edges.edgeTopLeft,
		edges.edgeTopRight,
		edges.edgeCenter,
	]) {
		for (const point of list) {
			const key = `${point.x},${point.y}`;
			if (!unique.has(key)) unique.set(key, point);
		}
	}
	return [...unique.values()];
}

function edgeSet(points: readonly IsoPoint[]): Set<string> {
	const set = new Set<string>();
	for (const point of points) set.add(`${point.x},${point.y}`);
	return set;
}

function rgbaAverage(
	colors: readonly Rgba[],
): { r: number; g: number; b: number; a: number } {
	const total = { r: 0, g: 0, b: 0, a: 0 };
	for (const color of colors) {
		total.r += color.r;
		total.g += color.g;
		total.b += color.b;
		total.a += color.a;
	}
	const count = Math.max(1, colors.length);
	return {
		r: Math.round(total.r / count),
		g: Math.round(total.g / count),
		b: Math.round(total.b / count),
		a: Math.round(total.a / count),
	};
}

function colorsEqual(a: Rgba, b: Rgba): boolean {
	return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function packRgba(color: Rgba): number {
	return (
		(((color.a & 0xff) << 24) |
			((color.b & 0xff) << 16) |
			((color.g & 0xff) << 8) |
			(color.r & 0xff)) >>>
		0
	);
}

/** Pixelorama's Color.darkened/lightened: RGB moves toward black or white. */
export function shadeIsoBoxColor(
	color: number,
	mode: ShadingMode,
	amount: number,
): number {
	const source = unpackColor(color);
	const clamped = Math.max(0, Math.min(1, amount));
	const target = mode === "darken" ? 0 : 255;
	const mix = (channel: number) =>
		Math.max(0, Math.min(255, Math.round(channel + (target - channel) * clamped)));
	return packRgba({
		r: mix(source.r),
		g: mix(source.g),
		b: mix(source.b),
		a: source.a,
	});
}

/**
 * Renders a filled isometric box as an RGBA bitmap, following Pixelorama's
 * edge ordering, face fills, edge color modes and shading.
 */
export function generateIsometricBox(
	options: IsoBoxFillOptions,
): IsoBoxBitmap | null {
	const { origin, controls, edgeMode } = options;
	const thickness = clampThickness(options.thickness);
	const topRaw = unpackColor(options.topColor);
	const leftRaw = unpackColor(options.leftColor);
	const rightRaw = unpackColor(options.rightColor);
	const toolEdgeRaw = unpackColor(options.edgeColor);

	const p1 = controls[0];
	const p2 = controls[1];
	const p3 = controls[2];
	const p4 = controls[3];
	const a = sub(p1, origin);
	const gap = sub(p2, p1);
	const b = sub(p3, p2);
	const boxHeight = Math.abs(p4.y - p3.y);
	const h: IsoPoint = { x: 0, y: boxHeight };

	const allY = [
		0,
		a.y,
		a.y + gap.y,
		b.y,
		b.y + gap.y,
		a.y + b.y + gap.y,
	];
	const minY = Math.min(...allY);
	const maxY = Math.max(...allY);
	const width = a.x + gap.x + b.x + thickness;
	const height = maxY - minY + Math.abs(boxHeight + thickness + 1);
	if (width <= 0 || height <= 0) return null;

	const half = Math.floor(thickness / 2);
	const uSt: IsoPoint = {
		x: half,
		y: Math.abs(minY) + 1 + half,
	};
	const bSt = add(uSt, h);

	const topPoly = makePolygon(uSt, [a, gap, b, UP, neg(a), neg(gap), neg(b)]);
	const bLeftPoly = makePolygon(bSt, [a, neg(h), neg(a)]);
	const bRightPoly = makePolygon(add(add(bSt, a), gap), [b, neg(h), neg(b)]);
	const localPoly = makePolygon(bSt, [a, gap, b, neg(h)]);

	// Reuse the outline builder on the local outline (origin = b_st, then the
	// four following local points), exactly as Pixelorama does.
	const localOrigin = localPoly[0]!;
	const localControls = localPoly.slice(1);
	const edgePoints = isoBoxEdges(
		localOrigin,
		localControls,
		ISO_BOX_STATE.READY,
		null,
		thickness,
	);
	const edgeTopLeft = edgeSet(edgePoints.edgeTopLeft);
	const edgeTopRight = edgeSet(edgePoints.edgeTopRight);
	const edgeCenterPoints = edgePoints.edgeCenter;
	const edgeCenter = edgeSet(edgeCenterPoints);
	const edgeUp = edgeSet(edgePoints.edgeUp);
	const edgeLeft = edgeSet(edgePoints.edgeLeft);
	const edgeDownLeft = edgeSet(edgePoints.edgeDownLeft);
	const edgeRight = edgeSet(edgePoints.edgeRight);
	const edgeDownRight = edgeSet(edgePoints.edgeDownRight);

	let centerMinX = Infinity;
	let centerMaxX = -Infinity;
	for (const point of edgeCenterPoints) {
		centerMinX = Math.min(centerMinX, point.x);
		centerMaxX = Math.max(centerMaxX, point.x);
	}
	const centerSplit =
		Number.isFinite(centerMinX) && Number.isFinite(centerMaxX)
			? centerMinX + Math.floor((centerMaxX - centerMinX) / 2)
			: Infinity;

	const blendColor = (
		face: Rgba,
		interfaceColor: Rgba,
	): { r: number; g: number; b: number; a: number } => {
		if (edgeMode === "tool") return toolEdgeRaw;
		if (edgeMode === "interface") return rgbaAverage([face, interfaceColor]);
		return face;
	};

	const adjustedAverage = (): Rgba => {
		const average = rgbaAverage([topRaw, leftRaw, rightRaw]);
		if (colorsEqual(average, topRaw)) {
			const darkened = unpackColor(
				shadeIsoBoxColor(packRgba(average), "darken", 0.5),
			);
			if (!colorsEqual(darkened, topRaw)) return darkened;
			return unpackColor(shadeIsoBoxColor(packRgba(average), "lighten", 0.5));
		}
		return average;
	};
	const averageEdge = adjustedAverage();

	const pixels = new Uint32Array(width * height);
	for (let x = 0; x < width; x++) {
		let topStarted = false;
		let middleEdgeOffset = Infinity;
		for (let y = 0; y < height; y++) {
			const key = `${x},${y}`;
			let edgeColor: Rgba | null = null;

			if (edgeTopLeft.has(key)) {
				edgeColor = blendColor(topRaw, leftRaw);
				topStarted = false;
			} else if (edgeTopRight.has(key)) {
				edgeColor = blendColor(topRaw, rightRaw);
				topStarted = false;
			} else if (edgeCenter.has(key)) {
				if (middleEdgeOffset === Infinity) {
					middleEdgeOffset = y + thickness;
				}
				if (
					topStarted &&
					edgeMode === "none" &&
					y < middleEdgeOffset
				) {
					// Kept for parity with the source's top-face seam handling.
					if (topRaw.a > 0) pixels[y * width + x] = options.topColor;
					continue;
				}
				edgeColor =
					x <= centerSplit
						? blendColor(leftRaw, rightRaw)
						: blendColor(rightRaw, leftRaw);
				topStarted = false;
			} else if (edgeUp.has(key)) {
				edgeColor = blendColor(topRaw, topRaw);
			} else if (edgeLeft.has(key) || edgeDownLeft.has(key)) {
				edgeColor = blendColor(leftRaw, leftRaw);
			} else if (edgeRight.has(key) || edgeDownRight.has(key)) {
				edgeColor = blendColor(rightRaw, rightRaw);
			}

			if (edgeColor) {
				let finalColor: Rgba = edgeColor;
				if (edgeMode === "average") {
					finalColor = averageEdge;
				}
				if (boxHeight <= 0) {
					finalColor = topRaw;
				}
				if (finalColor.a > 0) {
					pixels[y * width + x] = packRgba(finalColor);
				}
				continue;
			}

			if (pointInPolygon(x, y, topPoly)) {
				topStarted = true;
				if (topRaw.a > 0) pixels[y * width + x] = options.topColor;
			} else if (pointInPolygon(x, y, bLeftPoly)) {
				if (leftRaw.a > 0) pixels[y * width + x] = options.leftColor;
			} else if (pointInPolygon(x, y, bRightPoly)) {
				if (rightRaw.a > 0) pixels[y * width + x] = options.rightColor;
			}
		}
	}

	return {
		width,
		height,
		x: origin.x - half,
		y: origin.y - boxHeight + minY - 1,
		pixels,
	};
}

