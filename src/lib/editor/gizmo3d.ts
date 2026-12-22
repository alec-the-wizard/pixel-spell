import {
	DEG_TO_RAD,
	type Vec3,
	v3Cross,
	v3Dot,
	v3Normalize,
	v3Scale,
	v3Sub,
} from "./math3d.js";
import {
	createCameraSetup,
	computeWorldMatrices,
	objectWorldCorners,
	projectPoint3d,
	screenRay3d,
	type ProjectedPoint3D,
} from "./render3d.js";
import {
	isLightType,
	isMeshObjectType,
	resolveScene3d,
	type Camera3DData,
	type Scene3DData,
} from "./scene3d.js";

export type Gizmo3DHandle =
	| "none"
	| "x-pos"
	| "y-pos"
	| "z-pos"
	| "x-rot"
	| "y-rot"
	| "z-rot"
	| "x-scale"
	| "y-scale"
	| "z-scale";

export interface GizmoPoint {
	x: number;
	y: number;
}

const AXIS_COLORS = ["#ef4444", "#22c55e", "#3b82f6"] as const;
const AXIS_NAMES = ["X", "Y", "Z"] as const;

const BOX_EDGES: readonly [number, number][] = [
	[0, 1],
	[0, 2],
	[1, 3],
	[2, 3],
	[4, 5],
	[4, 6],
	[5, 7],
	[6, 7],
	[0, 4],
	[1, 5],
	[2, 6],
	[3, 7],
];

export interface Gizmo3DArrow {
	handle: Gizmo3DHandle;
	axis: 0 | 1 | 2;
	color: string;
	label: string;
	from: GizmoPoint;
	to: GizmoPoint;
	head: GizmoPoint[];
}

export interface Gizmo3DScale {
	handle: Gizmo3DHandle;
	axis: 0 | 1 | 2;
	color: string;
	label: string;
	center: GizmoPoint;
	radius: number;
}

export interface Gizmo3DRotation {
	handle: Gizmo3DHandle;
	axis: 0 | 1 | 2;
	color: string;
	points: GizmoPoint[];
}

export interface Gizmo3DBounds {
	objectId: string;
	selected: boolean;
	edges: [GizmoPoint, GizmoPoint][];
}

export interface Gizmo3DLight {
	objectId: string;
	type: "directional-light" | "spot-light" | "omni-light";
	position: GizmoPoint;
	color: string;
	radius: number;
	arrow?: { from: GizmoPoint; to: GizmoPoint; head: GizmoPoint[] };
}

export interface Gizmo3DGeometry {
	origin: GizmoPoint | null;
	selectedId: string | null;
	hoveredId: string | null;
	arrows: Gizmo3DArrow[];
	scales: Gizmo3DScale[];
	rotations: Gizmo3DRotation[];
	bounds: Gizmo3DBounds[];
	lights: Gizmo3DLight[];
	zoom: number;
	unit: number;
}

export function gizmoGeometryIsEmpty(geometry: Gizmo3DGeometry): boolean {
	return (
		!geometry.origin &&
		geometry.bounds.length === 0 &&
		geometry.lights.length === 0
	);
}

/** Projects the world point onto the camera-facing plane through `planePoint`. */
export function unprojectToCameraPlane(
	camera: Camera3DData,
	width: number,
	height: number,
	docX: number,
	docY: number,
	planePoint: Vec3,
): Vec3 {
	const setup = createCameraSetup(camera, Math.max(1, width), Math.max(1, height));
	const ray = screenRay3d(setup, docX, docY);
	const denominator = v3Dot(ray.direction, setup.forward);
	if (Math.abs(denominator) < 1e-7) return planePoint;
	const t =
		v3Dot(v3Sub(planePoint, ray.origin), setup.forward) / denominator;
	return [
		ray.origin[0] + ray.direction[0] * t,
		ray.origin[1] + ray.direction[1] * t,
		ray.origin[2] + ray.direction[2] * t,
	];
}

const WORLD_AXES: Vec3[] = [
	[1, 0, 0],
	[0, 1, 0],
	[0, 0, 1],
];

function worldAxisColumns(matrix: number[]): [Vec3, Vec3, Vec3] {
	return [
		v3Normalize([matrix[0]!, matrix[1]!, matrix[2]!]),
		v3Normalize([matrix[4]!, matrix[5]!, matrix[6]!]),
		v3Normalize([matrix[8]!, matrix[9]!, matrix[10]!]),
	];
}

export function buildGizmoGeometry(
	scene: Scene3DData,
	frame: number,
	width: number,
	height: number,
	zoom: number,
	selectedId: string | null,
	hoveredId: string | null,
): Gizmo3DGeometry {
	const safeZoom = Math.max(0.01, zoom);
	const px = (screenPx: number): number => screenPx / safeZoom;
	const safeWidth = Math.max(1, width);
	const safeHeight = Math.max(1, height);
	const resolved = resolveScene3d(scene, frame);
	const setup = createCameraSetup(resolved.camera, safeWidth, safeHeight);
	const worlds = computeWorldMatrices(resolved.objects);
	const geometry: Gizmo3DGeometry = {
		origin: null,
		selectedId,
		hoveredId,
		arrows: [],
		scales: [],
		rotations: [],
		bounds: [],
		lights: [],
		zoom: safeZoom,
		unit: px(1),
	};

	const boundsIds = new Set<string>();
	if (selectedId) boundsIds.add(selectedId);
	if (hoveredId) boundsIds.add(hoveredId);
	for (const object of resolved.objects) {
		if (!object.visible) continue;
		const world = worlds.get(object.id);
		if (!world) continue;
		if (isLightType(object.type)) {
			const position = projectPoint3d(setup, [
				world[12]!,
				world[13]!,
				world[14]!,
			]);
			if (!position.visible) continue;
			const light: Gizmo3DLight = {
				objectId: object.id,
				type: object.type as Gizmo3DLight["type"],
				position: { x: position.x, y: position.y },
				color: object.lightColor ?? "#ffffff",
				radius: px(8),
			};
			if (object.type === "directional-light") {
				const shine = v3Normalize([-world[8]!, -world[9]!, -world[10]!]);
				const endWorld: Vec3 = [
					world[12]! + shine[0],
					world[13]! + shine[1],
					world[14]! + shine[2],
				];
				const end = projectPoint3d(setup, endWorld);
				if (end.visible) {
					const dx = end.x - position.x;
					const dy = end.y - position.y;
					const length = Math.hypot(dx, dy);
					if (length > 0.05) {
						const dirX = dx / length;
						const dirY = dy / length;
						const arrowLength = px(26);
						const tip = {
							x: position.x + dirX * arrowLength,
							y: position.y + dirY * arrowLength,
						};
						const perpX = -dirY;
						const perpY = dirX;
						const base = {
							x: tip.x - dirX * px(7),
							y: tip.y - dirY * px(7),
						};
						light.arrow = {
							from: { x: position.x, y: position.y },
							to: tip,
							head: [
								tip,
								{
									x: base.x + perpX * px(3.5),
									y: base.y + perpY * px(3.5),
								},
								{
									x: base.x - perpX * px(3.5),
									y: base.y - perpY * px(3.5),
								},
							],
						};
					}
				}
			}
			geometry.lights.push(light);
			continue;
		}
		if (!isMeshObjectType(object.type)) continue;
		if (boundsIds.has(object.id)) {
			const corners = objectWorldCorners(object, world);
			if (corners) {
				const projected = corners.map((corner) =>
					projectPoint3d(setup, corner),
				);
				const edges: [GizmoPoint, GizmoPoint][] = [];
				for (const [from, to] of BOX_EDGES) {
					const a = projected[from];
					const b = projected[to];
					if (!a || !b || !a.visible || !b.visible) continue;
					edges.push([
						{ x: a.x, y: a.y },
						{ x: b.x, y: b.y },
					]);
				}
				geometry.bounds.push({
					objectId: object.id,
					selected: object.id === selectedId,
					edges,
				});
			}
		}
	}

	const selected = selectedId
		? resolved.objects.find((object) => object.id === selectedId)
		: null;
	if (!selected || !selected.visible) {
		return geometry;
	}
	const world = worlds.get(selected.id);
	if (!world) return geometry;
	const originWorld: Vec3 = [world[12]!, world[13]!, world[14]!];
	const origin = projectPoint3d(setup, originWorld);
	if (!origin.visible) return geometry;
	geometry.origin = { x: origin.x, y: origin.y };
	const columns = worldAxisColumns(world);
	const rawDeltas: { x: number; y: number; length: number }[] = [];
	for (let axis = 0; axis < 3; axis++) {
		const axisWorld = columns[axis]!;
		const end = projectPoint3d(setup, [
			originWorld[0] + axisWorld[0],
			originWorld[1] + axisWorld[1],
			originWorld[2] + axisWorld[2],
		]);
		if (!end.visible) {
			rawDeltas.push({ x: 0, y: 0, length: 0 });
			continue;
		}
		const dx = end.x - origin.x;
		const dy = end.y - origin.y;
		rawDeltas.push({ x: dx, y: dy, length: Math.hypot(dx, dy) });
	}

	for (let axis = 0; axis < 3; axis++) {
		const delta = rawDeltas[axis]!;
		if (delta.length <= 0.05) continue;
		const dirX = delta.x / delta.length;
		const dirY = delta.y / delta.length;
		const perpX = -dirY;
		const perpY = dirX;
		const axisWorld = columns[axis]!;
		const depth = Math.abs(v3Dot(axisWorld, setup.forward));
		const width = px(1.2 + (1 - depth) * 1.2);
		const arrowLength = px(42);
		const tip = {
			x: origin.x + dirX * arrowLength,
			y: origin.y + dirY * arrowLength,
		};
		const base = {
			x: tip.x - dirX * px(9),
			y: tip.y - dirY * px(9),
		};
		geometry.arrows.push({
			handle: `${AXIS_NAMES[axis]!.toLowerCase()}-pos` as Gizmo3DHandle,
			axis: axis as 0 | 1 | 2,
			color: AXIS_COLORS[axis]!,
			label: AXIS_NAMES[axis]!,
			from: { x: origin.x, y: origin.y },
			to: tip,
			head: [
				tip,
				{
					x: base.x + perpX * px(4.5),
					y: base.y + perpY * px(4.5),
				},
				{
					x: base.x - perpX * px(4.5),
					y: base.y - perpY * px(4.5),
				},
			],
		});
		void width;
		geometry.scales.push({
			handle: `${AXIS_NAMES[axis]!.toLowerCase()}-scale` as Gizmo3DHandle,
			axis: axis as 0 | 1 | 2,
			color: AXIS_COLORS[axis]!,
			label: AXIS_NAMES[axis]!,
			center: {
				x: origin.x + dirX * px(11),
				y: origin.y + dirY * px(11),
			},
			radius: px(4.5),
		});
	}

	for (let axis = 0; axis < 3; axis++) {
		const axisWorld = columns[axis]!;
		const first = columns[(axis + 1) % 3]!;
		const second = columns[(axis + 2) % 3]!;
		const firstDelta = rawDeltas[(axis + 1) % 3]!;
		const secondDelta = rawDeltas[(axis + 2) % 3]!;
		const maxProjected = Math.max(firstDelta.length, secondDelta.length);
		if (maxProjected <= 1e-4 && axis !== 2) continue;
		// A ring whose plane faces the camera still has a usable basis even when
		// both reference axes collide with the look direction in extreme cases.
		const radiusWorld = px(15) / Math.max(maxProjected, 1e-4);
		const points: GizmoPoint[] = [];
		const segments = 32;
		for (let step = 0; step <= segments; step++) {
			const angle = (step / segments) * Math.PI * 2;
			const c = Math.cos(angle) * radiusWorld;
			const s = Math.sin(angle) * radiusWorld;
			const worldPoint: Vec3 = [
				originWorld[0] + first[0] * c + second[0] * s,
				originWorld[1] + first[1] * c + second[1] * s,
				originWorld[2] + first[2] * c + second[2] * s,
			];
			const projected = projectPoint3d(setup, worldPoint);
			if (!projected.visible) {
				points.length = 0;
				break;
			}
			points.push({ x: projected.x, y: projected.y });
		}
		if (points.length >= 2) {
			geometry.rotations.push({
				handle: `${AXIS_NAMES[axis]!.toLowerCase()}-rot` as Gizmo3DHandle,
				axis: axis as 0 | 1 | 2,
				color: AXIS_COLORS[axis]!,
				points,
			});
		}
	}

	return geometry;
}

function distanceToSegment(
	px: number,
	py: number,
	ax: number,
	ay: number,
	bx: number,
	by: number,
): number {
	const dx = bx - ax;
	const dy = by - ay;
	const lengthSq = dx * dx + dy * dy;
	if (lengthSq <= 1e-12) return Math.hypot(px - ax, py - ay);
	let t = ((px - ax) * dx + (py - ay) * dy) / lengthSq;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

function pointInTriangle(
	px: number,
	py: number,
	a: GizmoPoint,
	b: GizmoPoint,
	c: GizmoPoint,
): boolean {
	const sign = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) =>
		(ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
	const d1 = sign(px, py, a.x, a.y, b.x, b.y);
	const d2 = sign(px, py, b.x, b.y, c.x, c.y);
	const d3 = sign(px, py, c.x, c.y, a.x, a.y);
	const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
	const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
	return !(hasNeg && hasPos);
}

/** Hit-tests the selected object's gizmo handles in document coordinates. */
export function hitTestGizmo(
	geometry: Gizmo3DGeometry,
	docX: number,
	docY: number,
): Gizmo3DHandle {
	if (!geometry.origin) return "none";
	const zoom = Math.max(0.01, geometry.zoom);
	const tolerance = 7 / zoom;
	// Scale circles are drawn on top of the axis lines; test them first.
	for (const scale of geometry.scales) {
		if (
			Math.hypot(docX - scale.center.x, docY - scale.center.y) <=
			scale.radius + tolerance
		) {
			return scale.handle;
		}
	}
	for (const arrow of geometry.arrows) {
		if (pointInTriangle(docX, docY, arrow.head[0]!, arrow.head[1]!, arrow.head[2]!)) {
			return arrow.handle;
		}
		if (
			distanceToSegment(
				docX,
				docY,
				arrow.from.x,
				arrow.from.y,
				arrow.to.x,
				arrow.to.y,
			) <= tolerance
		) {
			return arrow.handle;
		}
	}
	let bestRotation: Gizmo3DHandle = "none";
	let bestRotationDistance = Infinity;
	const rotationTolerance = 4 / zoom;
	for (const rotation of geometry.rotations) {
		for (let index = 0; index + 1 < rotation.points.length; index++) {
			const a = rotation.points[index]!;
			const b = rotation.points[index + 1]!;
			const distance = distanceToSegment(
				docX,
				docY,
				a.x,
				a.y,
				b.x,
				b.y,
			);
			if (distance <= rotationTolerance && distance < bestRotationDistance) {
				bestRotationDistance = distance;
				bestRotation = rotation.handle;
			}
		}
	}
	return bestRotation;
}

/** Hit-tests light icons (doc coords). */
export function hitTestGizmoLight(
	geometry: Gizmo3DGeometry,
	docX: number,
	docY: number,
): string | null {
	let best: { id: string; distance: number } | null = null;
	for (const light of geometry.lights) {
		const distance = Math.hypot(
			docX - light.position.x,
			docY - light.position.y,
		);
		if (distance > light.radius + 3 / Math.max(0.01, geometry.zoom)) continue;
		if (!best || distance < best.distance) {
			best = { id: light.objectId, distance };
		}
	}
	return best?.id ?? null;
}

/** Projects a resolved light icon position for hover tests outside gizmo geometry. */
export function projectLightIcon(
	camera: Camera3DData,
	worldMatrix: number[],
	width: number,
	height: number,
): ProjectedPoint3D {
	const setup = createCameraSetup(camera, Math.max(1, width), Math.max(1, height));
	return projectPoint3d(setup, [
		worldMatrix[12]!,
		worldMatrix[13]!,
		worldMatrix[14]!,
	]);
}

export function normalizeAngleDegrees(value: number): number {
	let result = value % 360;
	if (result > 180) result -= 360;
	if (result <= -180) result += 360;
	return result;
}

/** Signed angle (radians) to rotate around `axisWorld` from a to b. */
export function rotationAngleAroundAxis(
	a: Vec3,
	b: Vec3,
	axisWorld: Vec3,
): number {
	const cross = v3Cross(a, b);
	const sine = v3Dot(cross, axisWorld);
	const cosine = v3Dot(a, b);
	return Math.atan2(sine, cosine);
}

export { DEG_TO_RAD, WORLD_AXES };
