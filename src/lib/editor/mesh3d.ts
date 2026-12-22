import { packColor } from "./color.js";
import {
	clampNumber,
	type Vec2,
	type Vec3,
	vec3,
	v3Cross,
	v3Dot,
	v3Len,
	v3Normalize,
	v3Sub,
} from "./math3d.js";
import {
	cloneMaterial3d,
	createDefaultMaterial,
	isLightType,
	isTexture3d,
	normalizeColor3d,
	type Material3D,
	type Object3DType,
	type PrimitiveParams3D,
	type SceneObject3D,
	type Texture3D,
} from "./scene3d.js";
import { renderTextBitmap } from "./text.js";

/** A tessellated, renderer-ready surface in object-local coordinates. */
export interface BuiltSurface3D {
	positions: Float32Array;
	normals: Float32Array;
	uvs: Float32Array;
	indices: Uint32Array;
	material: Material3D;
}

type GeometryBuffers = {
	positions: number[];
	normals: number[];
	uvs: number[];
	indices: number[];
};

const TAU = Math.PI * 2;
const EPSILON = 1e-9;

function emptyGeometry(): GeometryBuffers {
	return { positions: [], normals: [], uvs: [], indices: [] };
}

function pushVertex(
	geometry: GeometryBuffers,
	position: Vec3,
	normal: Vec3,
	uv: Vec2,
): number {
	const index = geometry.positions.length / 3;
	geometry.positions.push(position[0], position[1], position[2]);
	geometry.normals.push(normal[0], normal[1], normal[2]);
	geometry.uvs.push(uv[0], uv[1]);
	return index;
}

function pushTriangle(
	geometry: GeometryBuffers,
	a: number,
	b: number,
	c: number,
): void {
	geometry.indices.push(a, b, c);
}

/** Adds a flat-shaded triangle oriented so its normal points along `normal`. */
function addFlatTriangle(
	geometry: GeometryBuffers,
	a: Vec3,
	b: Vec3,
	c: Vec3,
	normal: Vec3,
	ua: Vec2 = [0, 1],
	ub: Vec2 = [1, 1],
	uc: Vec2 = [0, 0],
): void {
	const face = v3Cross(v3Sub(b, a), v3Sub(c, a));
	let second = b;
	let secondUv = ub;
	let third = c;
	let thirdUv = uc;
	if (v3Dot(face, normal) < 0) {
		second = c;
		secondUv = uc;
		third = b;
		thirdUv = ub;
	}
	const ia = pushVertex(geometry, a, normal, ua);
	const ib = pushVertex(geometry, second, normal, secondUv);
	const ic = pushVertex(geometry, third, normal, thirdUv);
	pushTriangle(geometry, ia, ib, ic);
}

/** Adds a flat-shaded quad (p0-p1-p2-p3 in loop order). */
function addFlatQuad(
	geometry: GeometryBuffers,
	p0: Vec3,
	p1: Vec3,
	p2: Vec3,
	p3: Vec3,
	normal: Vec3,
	uvs: [Vec2, Vec2, Vec2, Vec2] = [
		[0, 1],
		[1, 1],
		[1, 0],
		[0, 0],
	],
): void {
	const face = v3Cross(v3Sub(p1, p0), v3Sub(p2, p0));
	let points: Vec3[] = [p0, p1, p2, p3];
	let coords: Vec2[] = [...uvs];
	if (v3Dot(face, normal) < 0) {
		points = [p0, p3, p2, p1];
		coords = [uvs[0], uvs[3], uvs[2], uvs[1]];
	}
	const indices = points.map((point, index) =>
		pushVertex(geometry, point, normal, coords[index]!),
	);
	pushTriangle(geometry, indices[0]!, indices[1]!, indices[2]!);
	pushTriangle(geometry, indices[0]!, indices[2]!, indices[3]!);
}

/**
 * Builds an indexed smooth grid surface. Rows run from 0..rows and columns
 * from 0..cols; triangles are ordered so the winding follows row×column.
 */
function buildGrid(
	rows: number,
	cols: number,
	vertex: (row: number, col: number) => { pos: Vec3; normal: Vec3; uv: Vec2 },
): GeometryBuffers {
	const geometry = emptyGeometry();
	const stride = cols + 1;
	for (let row = 0; row <= rows; row++) {
		for (let col = 0; col <= cols; col++) {
			const entry = vertex(row, col);
			pushVertex(geometry, entry.pos, entry.normal, entry.uv);
		}
	}
	for (let row = 0; row < rows; row++) {
		for (let col = 0; col < cols; col++) {
			const a = row * stride + col;
			const b = a + 1;
			const c = a + stride;
			const d = c + 1;
			pushTriangle(geometry, a, c, b);
			pushTriangle(geometry, b, c, d);
		}
	}
	return geometry;
}

function geometryToSurface(
	geometry: GeometryBuffers,
	material: Material3D,
): BuiltSurface3D {
	return {
		positions: new Float32Array(geometry.positions),
		normals: new Float32Array(geometry.normals),
		uvs: new Float32Array(geometry.uvs),
		indices: new Uint32Array(geometry.indices),
		material,
	};
}

/* -------------------------------------------------------------------------- */
/* Primitive mesh generation                                                  */
/* -------------------------------------------------------------------------- */

function buildBox(params: PrimitiveParams3D): GeometryBuffers {
	const [sx, sy, sz] = params.size ?? [1, 1, 1];
	const x = Math.abs(sx) / 2;
	const y = Math.abs(sy) / 2;
	const z = Math.abs(sz) / 2;
	const g = emptyGeometry();
	// +Z front
	addFlatQuad(g, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [0, 0, 1]);
	// -Z back
	addFlatQuad(g, [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z], [0, 0, -1]);
	// +X right
	addFlatQuad(g, [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z], [1, 0, 0]);
	// -X left
	addFlatQuad(g, [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z], [-1, 0, 0]);
	// +Y top
	addFlatQuad(g, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z], [0, 1, 0]);
	// -Y bottom
	addFlatQuad(g, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0]);
	return g;
}

function buildPlane(params: PrimitiveParams3D): GeometryBuffers {
	const [w, h] = params.planeSize ?? [2, 2];
	const offset = params.centerOffset ?? [0, 0, 0];
	const hw = Math.abs(w) / 2;
	const hh = Math.abs(h) / 2;
	let right: Vec3;
	let up: Vec3;
	let normal: Vec3;
	if (params.orientation === "x") {
		right = [0, 1, 0];
		up = [0, 0, 1];
		normal = [1, 0, 0];
	} else if (params.orientation === "y") {
		right = [1, 0, 0];
		up = [0, 0, -1];
		normal = [0, 1, 0];
	} else {
		right = [1, 0, 0];
		up = [0, 1, 0];
		normal = [0, 0, 1];
	}
	const corner = (u: number, v: number): Vec3 => {
		// u: -1..1 along right, v: -1..1 along up (v=+1 is top).
		return [
			offset[0] + right[0] * hw * u + up[0] * hh * v,
			offset[1] + right[1] * hw * u + up[1] * hh * v,
			offset[2] + right[2] * hw * u + up[2] * hh * v,
		];
	};
	const g = emptyGeometry();
	// Top-left, top-right, bottom-right, bottom-left with UVs matching.
	addFlatQuad(
		g,
		corner(-1, 1),
		corner(1, 1),
		corner(1, -1),
		corner(-1, -1),
		normal,
		[
			[0, 0],
			[1, 0],
			[1, 1],
			[0, 1],
		],
	);
	return g;
}

function buildSphere(params: PrimitiveParams3D): GeometryBuffers {
	const radius = Math.max(0.0001, params.radius ?? 0.5);
	const height = Math.max(0.0001, params.height ?? 1);
	const cols = Math.max(3, Math.round(params.radialSegments ?? 64));
	const rows = Math.max(2, Math.round(params.rings ?? 32));
	const hemisphere = params.isHemisphere === true;
	const halfHeight = hemisphere ? height : height / 2;
	const startLat = hemisphere ? 0 : -Math.PI / 2;
	const latSpan = hemisphere ? Math.PI / 2 : Math.PI;
	const baseY = hemisphere ? 0 : 0;
	return buildGrid(rows, cols, (row, col) => {
		const t = row / rows;
		const lat = startLat + t * latSpan;
		const lon = (col / cols) * TAU;
		const cosLat = Math.cos(lat);
		const sinLat = Math.sin(lat);
		const x = cosLat * Math.cos(lon) * radius;
		const z = cosLat * Math.sin(lon) * radius;
		const y = baseY + sinLat * halfHeight;
		let nx = x / (radius * radius);
		let ny = y / (halfHeight * halfHeight);
		let nz = z / (radius * radius);
		let length = Math.hypot(nx, ny, nz);
		if (length < 1e-9) {
			nx = 0;
			ny = sinLat >= 0 ? 1 : -1;
			nz = 0;
			length = 1;
		}
		return {
			pos: [x, y, z],
			normal: [nx / length, ny / length, nz / length],
			uv: [col / cols, 1 - t],
		};
	});
}

function buildCylinderSide(params: PrimitiveParams3D): GeometryBuffers {
	const topRadius = Math.max(0, params.topRadius ?? 1);
	const bottomRadius = Math.max(0, params.bottomRadius ?? 1);
	const height = Math.max(0.0001, params.height ?? 2);
	const cols = Math.max(3, Math.round(params.radialSegments ?? 64));
	const rows = Math.max(1, Math.round(params.rings ?? 4));
	const g = buildGrid(rows, cols, (row, col) => {
		const t = row / rows;
		const lon = (col / cols) * TAU;
		const radius = bottomRadius + (topRadius - bottomRadius) * t;
		const x = Math.cos(lon) * radius;
		const z = Math.sin(lon) * radius;
		const y = -height / 2 + t * height;
		const radial = radius > 1e-9 ? [x / radius, 0, z / radius] : [Math.cos(lon), 0, Math.sin(lon)];
		// Surface gradient of x²+z²-r(y)² with r' = (top-bottom)/height.
		const slope = (topRadius - bottomRadius) / height;
		const normal = v3Normalize([
			radial[0]!,
			-(radius * slope),
			radial[2]!,
		]);
		return {
			pos: [x, y, z],
			normal: normal[0] === 0 && normal[2] === 0 ? [radial[0]!, 1, radial[2]!] : normal,
			uv: [col / cols, 1 - t],
		};
	});
	return g;
}

function addDisc(
	geometry: GeometryBuffers,
	radius: number,
	halfHeight: number,
	segments: number,
	top: boolean,
): void {
	if (radius <= 1e-9) return;
	const normal: Vec3 = top ? [0, 1, 0] : [0, -1, 0];
	const y = top ? halfHeight : -halfHeight;
	const center = pushVertex(geometry, [0, y, 0], normal, [0.5, 0.5]);
	const ring: number[] = [];
	for (let index = 0; index <= segments; index++) {
		const lon = (index / segments) * TAU;
		const x = Math.cos(lon) * radius;
		const z = Math.sin(lon) * radius;
		ring.push(
			pushVertex(
				geometry,
				[x, y, z],
				normal,
				[0.5 + (x / radius) * 0.5, 0.5 + (z / radius) * 0.5],
			),
		);
	}
	for (let index = 0; index < segments; index++) {
		const current = ring[index]!;
		const next = ring[index + 1]!;
		if (top) pushTriangle(geometry, center, next, current);
		else pushTriangle(geometry, center, current, next);
	}
}

function buildCylinder(params: PrimitiveParams3D): GeometryBuffers {
	const topRadius = Math.max(0, params.topRadius ?? 1);
	const bottomRadius = Math.max(0, params.bottomRadius ?? 1);
	const height = Math.max(0.0001, params.height ?? 2);
	const segments = Math.max(3, Math.round(params.radialSegments ?? 64));
	const geometry =
		topRadius <= 1e-9 && bottomRadius <= 1e-9
			? emptyGeometry()
			: buildCylinderSide(params);
	const g: GeometryBuffers = geometry;
	if (params.capTop !== false && topRadius > 1e-9) {
		addDisc(g, topRadius, height / 2, segments, true);
	}
	if (params.capBottom !== false && bottomRadius > 1e-9) {
		addDisc(g, bottomRadius, height / 2, segments, false);
	}
	return g;
}

function buildCapsule(params: PrimitiveParams3D): GeometryBuffers {
	const height = Math.max(0.0002, params.height ?? 2);
	const radius = Math.max(
		0.0001,
		Math.min(params.radius ?? 0.5, height / 2),
	);
	const cols = Math.max(3, Math.round(params.radialSegments ?? 64));
	const capRings = Math.max(2, Math.floor(Math.max(2, params.rings ?? 32) / 2));
	const bottomCenter = -height / 2 + radius;
	const topCenter = height / 2 - radius;
	interface ProfileRow {
		y: number;
		radius: number;
		centerY: number | null;
	}
	const profile: ProfileRow[] = [];
	for (let index = 0; index <= capRings; index++) {
		const lat = -Math.PI / 2 + (index / capRings) * (Math.PI / 2);
		profile.push({
			y: bottomCenter + Math.sin(lat) * radius,
			radius: Math.cos(lat) * radius,
			centerY: bottomCenter,
		});
	}
	if (topCenter - bottomCenter > 1e-9) {
		profile.push({ y: topCenter, radius, centerY: null });
	}
	for (let index = 1; index <= capRings; index++) {
		const lat = (index / capRings) * (Math.PI / 2);
		profile.push({
			y: topCenter + Math.sin(lat) * radius,
			radius: Math.cos(lat) * radius,
			centerY: topCenter,
		});
	}
	const rows = profile.length - 1;
	const total = rows;
	return buildGrid(rows, cols, (row, col) => {
		const entry = profile[row]!;
		const t = row / total;
		const lon = (col / cols) * TAU;
		const x = Math.cos(lon) * entry.radius;
		const z = Math.sin(lon) * entry.radius;
		let normal: Vec3;
		if (entry.centerY !== null) {
			const ny = entry.y - entry.centerY;
			const length = Math.hypot(x, ny, z);
			normal = length > 1e-9 ? [x / length, ny / length, z / length] : [0, entry.centerY === bottomCenter ? -1 : 1, 0];
		} else {
			normal = [Math.cos(lon), 0, Math.sin(lon)];
		}
		return {
			pos: [x, entry.y, z],
			normal,
			uv: [col / cols, 1 - t],
		};
	});
}

function buildPrism(params: PrimitiveParams3D): GeometryBuffers {
	const [sx, sy, sz] = params.size ?? [1, 1, 1];
	const x = Math.abs(sx) / 2;
	const y = Math.abs(sy) / 2;
	const z = Math.abs(sz) / 2;
	const leftToRight = clampNumber(params.leftToRight ?? 0.5, 0, 1);
	const apexX = -x + 2 * x * leftToRight;
	const bl: Vec3 = [-x, -y, 0];
	const br: Vec3 = [x, -y, 0];
	const apex: Vec3 = [apexX, y, 0];
	const g = emptyGeometry();

	// Front (+Z) and back (-Z) triangles.
	const front: Vec3[] = [
		[bl[0], bl[1], z],
		[br[0], br[1], z],
		[apex[0], apex[1], z],
	];
	const back: Vec3[] = [
		[bl[0], bl[1], -z],
		[br[0], br[1], -z],
		[apex[0], apex[1], -z],
	];
	const toUv = (p: Vec3, originX: number, originY: number): Vec2 => [
		(p[0] - originX) / Math.max(1e-6, 2 * x),
		1 - (p[1] - originY) / Math.max(1e-6, 2 * y),
	];
	addFlatTriangle(
		g,
		front[0]!,
		front[1]!,
		front[2]!,
		[0, 0, 1],
		toUv(front[0]!, -x, -y),
		toUv(front[1]!, -x, -y),
		toUv(front[2]!, -x, -y),
	);
	addFlatTriangle(
		g,
		back[0]!,
		back[1]!,
		back[2]!,
		[0, 0, -1],
		toUv(back[0]!, -x, -y),
		toUv(back[1]!, -x, -y),
		toUv(back[2]!, -x, -y),
	);

	// Bottom face.
	addFlatQuad(
		g,
		[-x, -y, z],
		[x, -y, z],
		[x, -y, -z],
		[-x, -y, -z],
		[0, -1, 0],
	);
	// Two sloped side faces.
	const sidePairs: [Vec3, Vec3][] = [
		[br, apex],
		[apex, bl],
	];
	for (const [a, b] of sidePairs) {
		// BL -> BR -> apex is CCW; the outward normal is (edge.y, -edge.x).
		let nx = b[1] - a[1];
		let ny = -(b[0] - a[0]);
		const len = Math.hypot(nx, ny) || 1;
		nx /= len;
		ny /= len;
		const finalNormal: Vec3 = [nx, ny, 0];
		const a0: Vec3 = [a[0], a[1], z];
		const a1: Vec3 = [b[0], b[1], z];
		const a2: Vec3 = [b[0], b[1], -z];
		const a3: Vec3 = [a[0], a[1], -z];
		addFlatQuad(g, a0, a1, a2, a3, finalNormal, [
			[0, 1],
			[1, 1],
			[1, 0],
			[0, 0],
		]);
	}
	return g;
}

function buildTorus(params: PrimitiveParams3D): GeometryBuffers {
	const inner = Math.max(0, params.innerRadius ?? 0.5);
	const outer = Math.max(inner + 0.0001, params.outerRadius ?? 1);
	const rings = Math.max(3, Math.round(params.rings ?? 64));
	const ringSegments = Math.max(3, Math.round(params.ringSegments ?? 32));
	const tube = (outer - inner) / 2;
	const centerRadius = (outer + inner) / 2;
	// rows = tube angle (v), cols = main ring angle (u).
	return buildGrid(ringSegments, rings, (row, col) => {
		const v = (row / ringSegments) * TAU;
		const u = (col / rings) * TAU;
		const cosV = Math.cos(v);
		const sinV = Math.sin(v);
		const cosU = Math.cos(u);
		const sinU = Math.sin(u);
		const radius = centerRadius + tube * cosV;
		return {
			pos: [radius * cosU, tube * sinV, radius * sinU],
			normal: [cosV * cosU, sinV, cosV * sinU],
			uv: [col / rings, row / ringSegments],
		};
	});
}

const geometryCache = new Map<string, GeometryBuffers>();
const GEOMETRY_CACHE_LIMIT = 64;

function cachedGeometry(
	key: string,
	build: () => GeometryBuffers,
): GeometryBuffers {
	const existing = geometryCache.get(key);
	if (existing) return existing;
	const geometry = build();
	geometryCache.set(key, geometry);
	if (geometryCache.size > GEOMETRY_CACHE_LIMIT) {
		const oldest = geometryCache.keys().next().value;
		if (oldest !== undefined) geometryCache.delete(oldest);
	}
	return geometry;
}

function primitiveGeometry(object: SceneObject3D): GeometryBuffers | null {
	switch (object.type) {
		case "box":
			return cachedGeometry(`box:${JSON.stringify(object.params)}`, () =>
				buildBox(object.params),
			);
		case "plane":
			return cachedGeometry(`plane:${JSON.stringify(object.params)}`, () =>
				buildPlane(object.params),
			);
		case "sphere":
			return cachedGeometry(`sphere:${JSON.stringify(object.params)}`, () =>
				buildSphere(object.params),
			);
		case "cylinder":
			return cachedGeometry(`cylinder:${JSON.stringify(object.params)}`, () =>
				buildCylinder(object.params),
			);
		case "capsule":
			return cachedGeometry(`capsule:${JSON.stringify(object.params)}`, () =>
				buildCapsule(object.params),
			);
		case "prism":
			return cachedGeometry(`prism:${JSON.stringify(object.params)}`, () =>
				buildPrism(object.params),
			);
		case "torus":
			return cachedGeometry(`torus:${JSON.stringify(object.params)}`, () =>
				buildTorus(object.params),
			);
		default:
			return null;
	}
}

/* -------------------------------------------------------------------------- */
/* Text meshes                                                                */
/* -------------------------------------------------------------------------- */

function createTextTexture(
	width: number,
	height: number,
	coverage: Uint8Array,
): Texture3D {
	const pixels = new Uint32Array(width * height);
	for (let index = 0; index < pixels.length; index++) {
		const alpha = coverage[index] ?? 0;
		pixels[index] = alpha > 0 ? ((alpha << 24) | 0x00ffffff) >>> 0 : 0;
	}
	return { width, height, pixels };
}

function darkerMaterial(material: Material3D, factor: number): Material3D {
	const copy = cloneMaterial3d(material);
	const color = normalizeColor3d(material.albedoColor, "#ffffffff", true);
	const r = Math.round(Number.parseInt(color.slice(1, 3), 16) * factor);
	const g = Math.round(Number.parseInt(color.slice(3, 5), 16) * factor);
	const b = Math.round(Number.parseInt(color.slice(5, 7), 16) * factor);
	copy.albedoColor = `#${[r, g, b]
		.map((value) => clampNumber(value, 0, 255).toString(16).padStart(2, "0"))
		.join("")}ff`;
	return copy;
}

function buildTextSurfaces(object: SceneObject3D): BuiltSurface3D[] {
	const params = object.params;
	const text = params.text ?? "Text";
	const fontFamily = `${params.font ?? "Pixel Spell m5x7"}, monospace`;
	const fontSize = Math.max(4, Math.round(params.fontSize ?? 64));
	const pixelSize = Math.max(0.0001, params.pixelSize ?? 0.01);
	const lineSpacing = params.lineSpacing ?? 0;
	const depth = Math.max(0, params.depth ?? 0.1);
	const baseMaterial = object.material ?? null;
	const material = baseMaterial ? cloneMaterial3d(baseMaterial) : createDefaultMaterialForText();
	const bitmap = renderTextBitmap({
		text,
		fontFamily,
		fontSize,
		lineHeight: 1.25 + lineSpacing / Math.max(1, fontSize),
		antialias: false,
	});

	const widthPixels = bitmap?.width ?? Math.max(1, text.length * fontSize * 0.6);
	const heightPixels = bitmap?.height ?? Math.max(1, fontSize);
	const worldWidth = widthPixels * pixelSize;
	const worldHeight = heightPixels * pixelSize;
	const horizontal = params.horizontalAlignment ?? "center";
	const vertical = params.verticalAlignment ?? "center";
	let x0 = -worldWidth / 2;
	if (horizontal === "left") x0 = 0;
	else if (horizontal === "right") x0 = -worldWidth;
	let yTop = worldHeight / 2;
	if (vertical === "top") yTop = 0;
	else if (vertical === "bottom") yTop = worldHeight;
	const yBottom = yTop - worldHeight;

	const layers = Math.min(
		16,
		Math.max(1, Math.round(depth / Math.max(0.002, pixelSize * 4)) + 1),
	);
	const surfaces: BuiltSurface3D[] = [];

	if (!bitmap) {
		// Headless fallback (Node benchmarks without a DOM): solid textured-less quad.
		const side = baseMaterial ? cloneMaterial3d(baseMaterial) : createDefaultMaterialForText();
		side.transparency = "disabled";
		side.cullMode = "disabled";
		const g = emptyGeometry();
		addFlatQuad(
			g,
			[x0, yTop, 0],
			[x0 + worldWidth, yTop, 0],
			[x0 + worldWidth, yBottom, 0],
			[x0, yBottom, 0],
			[0, 0, 1],
			[
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1],
			],
		);
		return [geometryToSurface(g, side)];
	}

	const texture = createTextTexture(bitmap.width, bitmap.height, bitmap.coverage);
	const frontMaterial = cloneMaterial3d(material);
	frontMaterial.albedoTexture = texture;
	frontMaterial.transparency =
		frontMaterial.transparency === "disabled" ||
		frontMaterial.transparency === "depth_prepass"
			? "alpha"
			: frontMaterial.transparency;
	frontMaterial.cullMode = "disabled";
	const sideMaterial = darkerMaterial(frontMaterial, 0.72);
	sideMaterial.transparency = "alpha";
	sideMaterial.cullMode = "disabled";

	if (layers <= 1) {
		const g = emptyGeometry();
		const z = depth / 2;
		addFlatQuad(
			g,
			[x0, yTop, z],
			[x0 + worldWidth, yTop, z],
			[x0 + worldWidth, yBottom, z],
			[x0, yBottom, z],
			[0, 0, 1],
			[
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1],
			],
		);
		surfaces.push(geometryToSurface(g, frontMaterial));
		return surfaces;
	}
	for (let layer = layers - 1; layer >= 0; layer--) {
		const t = layer / (layers - 1);
		const z = depth / 2 - t * depth;
		const g = emptyGeometry();
		addFlatQuad(
			g,
			[x0, yTop, z],
			[x0 + worldWidth, yTop, z],
			[x0 + worldWidth, yBottom, z],
			[x0, yBottom, z],
			[0, 0, 1],
			[
				[0, 0],
				[1, 0],
				[1, 1],
				[0, 1],
			],
		);
		surfaces.push(
			geometryToSurface(g, layer === 0 ? frontMaterial : sideMaterial),
		);
	}
	return surfaces;
}

function createDefaultMaterialForText(): Material3D {
	return {
		...createDefaultMaterial(),
		transparency: "alpha",
		cullMode: "disabled",
	};
}

/* -------------------------------------------------------------------------- */
/* Custom surfaces                                                            */
/* -------------------------------------------------------------------------- */

const convertedPositions = new WeakMap<number[], Float32Array>();
const convertedIndices = new WeakMap<number[], Uint32Array>();

function computeNormalsFromPositions(
	positions: number[],
	indices: number[],
): Float32Array {
	const normals = new Float32Array(positions.length);
	for (let index = 0; index + 2 < indices.length; index += 3) {
		const ia = indices[index]! * 3;
		const ib = indices[index + 1]! * 3;
		const ic = indices[index + 2]! * 3;
		const a: Vec3 = [positions[ia]!, positions[ia + 1]!, positions[ia + 2]!];
		const b: Vec3 = [positions[ib]!, positions[ib + 1]!, positions[ib + 2]!];
		const c: Vec3 = [positions[ic]!, positions[ic + 1]!, positions[ic + 2]!];
		const face = v3Cross(v3Sub(b, a), v3Sub(c, a));
		for (const base of [ia, ib, ic]) {
			normals[base] = (normals[base] ?? 0) + face[0];
			normals[base + 1] = (normals[base + 1] ?? 0) + face[1];
			normals[base + 2] = (normals[base + 2] ?? 0) + face[2];
		}
	}
	for (let index = 0; index < normals.length; index += 3) {
		const x = normals[index]!;
		const y = normals[index + 1]!;
		const z = normals[index + 2]!;
		const length = Math.hypot(x, y, z);
		if (length > 1e-9) {
			normals[index] = x / length;
			normals[index + 1] = y / length;
			normals[index + 2] = z / length;
		} else {
			normals[index + 1] = 1;
		}
	}
	return normals;
}

function buildCustomSurface(surface: {
	positions: number[];
	normals?: number[];
	uvs?: number[];
	indices: number[];
	material: Material3D;
}): BuiltSurface3D {
	let positions = convertedPositions.get(surface.positions);
	if (!positions) {
		positions = new Float32Array(surface.positions);
		convertedPositions.set(surface.positions, positions);
	}
	let indices = convertedIndices.get(surface.indices);
	if (!indices) {
		indices = new Uint32Array(surface.indices);
		convertedIndices.set(surface.indices, indices);
	}
	const vertexCount = Math.floor(positions.length / 3);
	let normals: Float32Array;
	if (surface.normals && surface.normals.length >= vertexCount * 3) {
		normals = new Float32Array(vertexCount * 3);
		for (let index = 0; index < normals.length; index += 3) {
			const length = Math.hypot(
				surface.normals[index] ?? 0,
				surface.normals[index + 1] ?? 0,
				surface.normals[index + 2] ?? 0,
			);
			if (length > 1e-9) {
				normals[index] = (surface.normals[index] ?? 0) / length;
				normals[index + 1] = (surface.normals[index + 1] ?? 0) / length;
				normals[index + 2] = (surface.normals[index + 2] ?? 0) / length;
			} else {
				normals[index + 1] = 1;
			}
		}
	} else {
		normals = computeNormalsFromPositions(surface.positions, surface.indices);
	}
	const uvs = new Float32Array(vertexCount * 2);
	if (surface.uvs) {
		for (let index = 0; index < vertexCount * 2; index++) {
			uvs[index] = surface.uvs[index] ?? 0;
		}
	}
	return {
		positions,
		normals,
		uvs,
		indices,
		material: surface.material,
	};
}

/* -------------------------------------------------------------------------- */
/* Public surface builder                                                     */
/* -------------------------------------------------------------------------- */

/** Tessellates a resolved scene object into renderable surfaces. */
export function buildObjectSurfaces(object: SceneObject3D): BuiltSurface3D[] {
	if (!object.visible || isLightType(object.type)) return [];
	if (object.type === "text") return buildTextSurfaces(object);
	if (object.type === "mesh") {
		const surfaces = object.surfaces ?? [];
		return surfaces
			.filter((surface) => surface.indices.length >= 3)
			.map((surface) => buildCustomSurface(surface));
	}
	const geometry = primitiveGeometry(object);
	if (!geometry) return [];
	const material = object.material ?? createDefaultMaterialForText();
	return [geometryToSurface(geometry, material)];
}

export function objectTypeHasGeometry(type: Object3DType): boolean {
	return !isLightType(type);
}

/* -------------------------------------------------------------------------- */
/* Texture helpers                                                            */
/* -------------------------------------------------------------------------- */

export function createSolidTexture3d(
	width: number,
	height: number,
	color = "#ffffffff",
): Texture3D {
	const w = Math.max(1, Math.min(2048, Math.round(width)));
	const h = Math.max(1, Math.min(2048, Math.round(height)));
	const normalized = normalizeColor3d(color, "#ffffffff", true);
	const packed = packColor(normalized.slice(0, 7), Number.parseInt(normalized.slice(7, 9), 16));
	const pixels = new Uint32Array(w * h);
	pixels.fill(packed);
	return { width: w, height: h, pixels };
}

export function cloneTexture3d(texture: Texture3D): Texture3D {
	return {
		width: texture.width,
		height: texture.height,
		pixels: new Uint32Array(texture.pixels),
	};
}

/** Reads a pixel from a texture with wrapping, in packed RGBA format. */
export function sampleTexture3d(
	texture: Texture3D,
	u: number,
	v: number,
): number {
	const width = texture.width;
	const height = texture.height;
	if (width <= 0 || height <= 0) return 0;
	const wrappedU = u - Math.floor(u);
	const wrappedV = v - Math.floor(v);
	const x = Math.min(width - 1, Math.max(0, Math.floor(wrappedU * width)));
	const y = Math.min(height - 1, Math.max(0, Math.floor(wrappedV * height)));
	return texture.pixels[y * width + x] ?? 0;
}

/** Bilinear texture sampling for materials with a Linear texture filter. */
export function sampleTexture3dBilinear(
	texture: Texture3D,
	u: number,
	v: number,
): [number, number, number, number] {
	const width = texture.width;
	const height = texture.height;
	if (width <= 0 || height <= 0) return [0, 0, 0, 0];
	const wrappedU = u - Math.floor(u);
	const wrappedV = v - Math.floor(v);
	const fx = wrappedU * width - 0.5;
	const fy = wrappedV * height - 0.5;
	const x0 = Math.floor(fx);
	const y0 = Math.floor(fy);
	const tx = fx - x0;
	const ty = fy - y0;
	const sample = (x: number, y: number): number => {
		const wx = ((x % width) + width) % width;
		const wy = ((y % height) + height) % height;
		return texture.pixels[wy * width + wx] ?? 0;
	};
	const c00 = sample(x0, y0);
	const c10 = sample(x0 + 1, y0);
	const c01 = sample(x0, y0 + 1);
	const c11 = sample(x0 + 1, y0 + 1);
	const out: [number, number, number, number] = [0, 0, 0, 0];
	for (let channel = 0; channel < 4; channel++) {
		const shift = channel * 8;
		const a = ((c00 >>> shift) & 0xff) / 255;
		const b = ((c10 >>> shift) & 0xff) / 255;
		const c = ((c01 >>> shift) & 0xff) / 255;
		const d = ((c11 >>> shift) & 0xff) / 255;
		const top = a + (b - a) * tx;
		const bottom = c + (d - c) * tx;
		out[channel] = (top + (bottom - top) * ty) * 255;
	}
	return out;
}

export function textureHasTransparency(texture: Texture3D): boolean {
	const pixels = texture.pixels;
	for (let index = 0; index < pixels.length; index++) {
		if ((pixels[index]! >>> 24) !== 255) return true;
	}
	return false;
}

/**
 * Stamps a brush footprint into a texture at the given UV and returns a new
 * texture (copy-on-write so undo snapshots and other frames stay untouched).
 */
export function stampTextureAtUV(
	texture: Texture3D,
	u: number,
	v: number,
	color: number,
	brushSize = 1,
	erase = false,
): { texture: Texture3D; changed: boolean } {
	const next = cloneTexture3d(texture);
	const width = next.width;
	const height = next.height;
	const wrappedU = u - Math.floor(u);
	const wrappedV = v - Math.floor(v);
	const centerX = Math.min(width - 1, Math.max(0, Math.floor(wrappedU * width)));
	const centerY = Math.min(height - 1, Math.max(0, Math.floor(wrappedV * height)));
	const size = Math.max(1, Math.round(brushSize));
	const half = Math.floor(size / 2);
	const value = erase ? 0 : color >>> 0;
	let changed = false;
	for (let oy = -half; oy < size - half; oy++) {
		for (let ox = -half; ox < size - half; ox++) {
			// Round footprints for larger brushes keep texture stamps natural.
			if (size > 2) {
				const dx = ox + 0.5 - size / 2;
				const dy = oy + 0.5 - size / 2;
				if (dx * dx + dy * dy > (size / 2) * (size / 2)) continue;
			}
			const x = ((centerX + ox) % width + width) % width;
			const y = ((centerY + oy) % height + height) % height;
			const index = y * width + x;
			if (next.pixels[index] === value) continue;
			next.pixels[index] = value;
			changed = true;
		}
	}
	return { texture: next, changed };
}

export function fillTexture3d(texture: Texture3D, color: number): Texture3D {
	const next = cloneTexture3d(texture);
	next.pixels.fill(color >>> 0);
	return next;
}

export function resizeTexture3d(
	texture: Texture3D,
	width: number,
	height: number,
	background: number,
): Texture3D {
	const w = Math.max(1, Math.min(2048, Math.round(width)));
	const h = Math.max(1, Math.min(2048, Math.round(height)));
	if (w === texture.width && h === texture.height) return cloneTexture3d(texture);
	const pixels = new Uint32Array(w * h);
	pixels.fill(background >>> 0);
	for (let y = 0; y < Math.min(h, texture.height); y++) {
		for (let x = 0; x < Math.min(w, texture.width); x++) {
			pixels[y * w + x] = texture.pixels[y * texture.width + x] ?? 0;
		}
	}
	return { width: w, height: h, pixels };
}

export function setTexturePixel(
	texture: Texture3D,
	x: number,
	y: number,
	value: number,
): Texture3D {
	const next = cloneTexture3d(texture);
	if (x < 0 || y < 0 || x >= next.width || y >= next.height) return next;
	next.pixels[y * next.width + x] = value >>> 0;
	return next;
}

/** Browser-only helper: decodes an image File/Blob into a packed RGBA texture. */
export async function decodeImageToTexture3d(
	source: Blob,
	maxSide = 2048,
): Promise<Texture3D | null> {
	if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
		return null;
	}
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(source);
	} catch {
		return null;
	}
	try {
		const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
		const width = Math.max(1, Math.round(bitmap.width * scale));
		const height = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const context = canvas.getContext("2d", { willReadFrequently: true });
		if (!context) return null;
		context.imageSmoothingEnabled = false;
		context.drawImage(bitmap, 0, 0, width, height);
		const image = context.getImageData(0, 0, width, height);
		const pixels = new Uint32Array(width * height);
		new Uint8Array(pixels.buffer).set(image.data);
		return { width, height, pixels };
	} finally {
		bitmap.close();
	}
}

/** Converts a standalone texture into a data URL for previews. */
export function textureToDataUrl(texture: Texture3D): string | null {
	if (typeof document === "undefined") return null;
	const canvas = document.createElement("canvas");
	canvas.width = texture.width;
	canvas.height = texture.height;
	const context = canvas.getContext("2d");
	if (!context) return null;
	const image = context.createImageData(texture.width, texture.height);
	new Uint8Array(image.data.buffer).set(
		new Uint8Array(
			texture.pixels.buffer,
			texture.pixels.byteOffset,
			texture.width * texture.height * 4,
		),
	);
	context.putImageData(image, 0, 0);
	return canvas.toDataURL("image/png");
}

/** True when a value is a renderable material texture. */
export function isMaterialTexture(value: unknown): value is Texture3D {
	return isTexture3d(value);
}

/** Normals helper for imported surfaces (also used by model importers). */
export function computeSurfaceNormals(positions: number[], indices: number[]): number[] {
	return Array.from(computeNormalsFromPositions(positions, indices));
}

export function triangleNormal(
	a: readonly number[],
	b: readonly number[],
	c: readonly number[],
): Vec3 {
	return v3Normalize(
		v3Cross(
			[b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!],
			[c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!],
		),
	);
}

export function normalizeVec3(v: readonly number[]): Vec3 {
	const length = Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0);
	if (length <= EPSILON) return [0, 1, 0];
	return [(v[0] ?? 0) / length, (v[1] ?? 0) / length, (v[2] ?? 0) / length];
}

export { vec3 };
