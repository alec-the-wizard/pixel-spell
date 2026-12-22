import {
	DEG_TO_RAD,
	type Mat4,
	type Vec3,
	clampNumber,
	mat4Compose,
	mat4Multiply,
	mat4TransformPoint,
	rotationMatrixYxz,
	v3Add,
	v3Cross,
	v3Dot,
	v3Len,
	v3Normalize,
	v3Scale,
	v3Sub,
} from "./math3d.js";
import {
	buildObjectSurfaces,
	sampleTexture3d,
	sampleTexture3dBilinear,
	type BuiltSurface3D,
} from "./mesh3d.js";
import {
	isLightType,
	isMeshObjectType,
	resolveScene3d,
	type Camera3DData,
	type Environment3DData,
	type Material3D,
	type ResolvedScene3D,
	type Scene3DData,
	type SceneObject3D,
} from "./scene3d.js";

const NEAR_EPSILON = 0.0001;

export interface CameraSetup {
	camera: Camera3DData;
	width: number;
	height: number;
	aspect: number;
	perspective: boolean;
	tanHalf: number;
	eye: Vec3;
	right: Vec3;
	up: Vec3;
	forward: Vec3;
	orthoHalfHeight: number;
	orthoHalfWidth: number;
}

export function createCameraSetup(
	camera: Camera3DData,
	width: number,
	height: number,
): CameraSetup {
	const r = rotationMatrixYxz(camera.rotation);
	const right: Vec3 = [r[0]!, r[1]!, r[2]!];
	const up: Vec3 = [r[3]!, r[4]!, r[5]!];
	const back: Vec3 = [r[6]!, r[7]!, r[8]!];
	const forward: Vec3 = [-back[0], -back[1], -back[2]];
	const perspective = camera.projection !== "orthogonal";
	const safeWidth = Math.max(1, width);
	const safeHeight = Math.max(1, height);
	const aspect = safeWidth / safeHeight;
	const eye: Vec3 = [
		camera.position[0] + right[0] * camera.hOffset + up[0] * camera.vOffset,
		camera.position[1] + right[1] * camera.hOffset + up[1] * camera.vOffset,
		camera.position[2] + right[2] * camera.hOffset + up[2] * camera.vOffset,
	];
	return {
		camera,
		width: safeWidth,
		height: safeHeight,
		aspect,
		perspective,
		tanHalf: Math.tan((clampNumber(camera.fov, 1, 179) * DEG_TO_RAD) / 2),
		eye,
		right,
		up,
		forward,
		orthoHalfHeight: Math.max(0.001, camera.size) / 2,
		orthoHalfWidth: (Math.max(0.001, camera.size) * aspect) / 2,
	};
}

export interface ProjectedPoint3D {
	x: number;
	y: number;
	/** Positive view-space distance in front of the camera. */
	depth: number;
	visible: boolean;
}

export function projectPoint3d(
	setup: CameraSetup,
	world: readonly number[],
): ProjectedPoint3D {
	const rx = world[0]! - setup.eye[0];
	const ry = world[1]! - setup.eye[1];
	const rz = world[2]! - setup.eye[2];
	const xv = rx * setup.right[0] + ry * setup.right[1] + rz * setup.right[2];
	const yv = rx * setup.up[0] + ry * setup.up[1] + rz * setup.up[2];
	const zv =
		rx * setup.forward[0] + ry * setup.forward[1] + rz * setup.forward[2];
	if (zv <= NEAR_EPSILON) {
		return { x: 0, y: 0, depth: zv, visible: false };
	}
	let ndcX: number;
	let ndcY: number;
	if (setup.perspective) {
		ndcX = xv / (zv * setup.tanHalf * setup.aspect);
		ndcY = yv / (zv * setup.tanHalf);
	} else {
		ndcX = xv / setup.orthoHalfWidth;
		ndcY = yv / setup.orthoHalfHeight;
	}
	return {
		x: (ndcX * 0.5 + 0.5) * setup.width,
		y: (1 - (ndcY * 0.5 + 0.5)) * setup.height,
		depth: zv,
		visible: true,
	};
}

export function screenRay3d(
	setup: CameraSetup,
	docX: number,
	docY: number,
): { origin: Vec3; direction: Vec3 } {
	const ndcX = (docX / setup.width) * 2 - 1;
	const ndcY = 1 - (docY / setup.height) * 2;
	if (setup.perspective) {
		const lx = ndcX * setup.tanHalf * setup.aspect;
		const ly = ndcY * setup.tanHalf;
		const direction = v3Normalize([
			setup.right[0] * lx + setup.up[0] * ly + setup.forward[0],
			setup.right[1] * lx + setup.up[1] * ly + setup.forward[1],
			setup.right[2] * lx + setup.up[2] * ly + setup.forward[2],
		]);
		return { origin: setup.eye, direction };
	}
	const origin = v3Add(
		setup.eye,
		v3Add(
			v3Scale(setup.right, ndcX * setup.orthoHalfWidth),
			v3Scale(setup.up, ndcY * setup.orthoHalfHeight),
		),
	);
	return { origin, direction: setup.forward };
}

/* -------------------------------------------------------------------------- */
/* World transforms and lights                                                */
/* -------------------------------------------------------------------------- */

export function computeWorldMatrices(
	objects: readonly SceneObject3D[],
): Map<string, Mat4> {
	const byId = new Map(objects.map((object) => [object.id, object]));
	const cache = new Map<string, Mat4>();
	const visiting = new Set<string>();
	const local = (object: SceneObject3D): Mat4 =>
		mat4Compose(object.position, object.rotation, object.scale);
	const worldOf = (object: SceneObject3D): Mat4 => {
		const cached = cache.get(object.id);
		if (cached) return cached;
		const own = local(object);
		const parent = object.parentId ? byId.get(object.parentId) : undefined;
		let world = own;
		if (parent && !visiting.has(object.id)) {
			visiting.add(object.id);
			world = mat4Multiply(worldOf(parent), own);
			visiting.delete(object.id);
		}
		cache.set(object.id, world);
		return world;
	};
	for (const object of objects) worldOf(object);
	return cache;
}

export interface ResolvedLight {
	type: "directional" | "omni" | "spot";
	position: Vec3;
	direction: Vec3;
	color: [number, number, number];
	energy: number;
	specular: number;
	range: number;
	attenuation: number;
	angleCos: number;
	angleAttenuation: number;
	skyMode: string;
}

interface ResolvedSceneGeometry {
	resolved: ResolvedScene3D;
	worldMatrices: Map<string, Mat4>;
	lights: ResolvedLight[];
}

function resolveGeometry(scene: Scene3DData, frame: number): ResolvedSceneGeometry {
	const resolved = resolveScene3d(scene, frame);
	const worldMatrices = computeWorldMatrices(resolved.objects);
	const lights: ResolvedLight[] = [];
	for (const object of resolved.objects) {
		if (!isLightType(object.type) || !object.visible) continue;
		const matrix = worldMatrices.get(object.id);
		if (!matrix) continue;
		const position: Vec3 = [matrix[12]!, matrix[13]!, matrix[14]!];
		const shineDir = v3Normalize([-matrix[8]!, -matrix[9]!, -matrix[10]!]);
		const color = parseHexColor(object.lightColor ?? "#ffffff");
		const base = {
			position,
			direction: shineDir,
			color,
			energy: Math.max(0, object.lightEnergy ?? 1),
			specular: clampNumber(object.lightSpecular ?? 0.5, 0, 1),
			skyMode: object.skyMode ?? "light-and-sky",
		};
		if (object.type === "directional-light") {
			lights.push({
				...base,
				type: "directional",
				range: 0,
				attenuation: 0,
				angleCos: -1,
				angleAttenuation: 0,
			});
		} else if (object.type === "omni-light") {
			lights.push({
				...base,
				type: "omni",
				range: Math.max(0.01, object.omniRange ?? 1),
				attenuation: Math.max(0, object.omniAttenuation ?? 1),
				angleCos: -1,
				angleAttenuation: 0,
			});
		} else {
			lights.push({
				...base,
				type: "spot",
				range: Math.max(0.01, object.spotRange ?? 5),
				attenuation: Math.max(0, object.spotAttenuation ?? 1),
				angleCos: Math.cos(
					clampNumber(object.spotAngle ?? 45, 0.5, 179.5) * DEG_TO_RAD,
				),
				angleAttenuation: Math.max(0, object.spotAngleAttenuation ?? 1),
			});
		}
	}
	return { resolved, worldMatrices, lights };
}

function parseHexColor(hex: string): [number, number, number] {
	const value = hex.replace(/^#/, "");
	if (value.length < 6) return [1, 1, 1];
	const r = Number.parseInt(value.slice(0, 2), 16);
	const g = Number.parseInt(value.slice(2, 4), 16);
	const b = Number.parseInt(value.slice(4, 6), 16);
	return [
		(Number.isFinite(r) ? r : 255) / 255,
		(Number.isFinite(g) ? g : 255) / 255,
		(Number.isFinite(b) ? b : 255) / 255,
	];
}

function parseHexColorAlpha(hex: string): [number, number, number, number] {
	const value = hex.replace(/^#/, "");
	if (value.length < 6) return [1, 1, 1, 1];
	const parse = (start: number, fallback: number): number => {
		const result = Number.parseInt(value.slice(start, start + 2), 16);
		return Number.isFinite(result) ? result / 255 : fallback;
	};
	return [
		parse(0, 1),
		parse(2, 1),
		parse(4, 1),
		value.length >= 8 ? parse(6, 1) : 1,
	];
}

function normalMatrixApply(matrix: Mat4, normal: Vec3): Vec3 {
	// Direction transform is accurate for rigid/uniform-scale transforms; it
	// stays well-behaved for the mild non-uniform scales typical of pixel art.
	return v3Normalize([
		matrix[0]! * normal[0] + matrix[4]! * normal[1] + matrix[8]! * normal[2],
		matrix[1]! * normal[0] + matrix[5]! * normal[1] + matrix[9]! * normal[2],
		matrix[2]! * normal[0] + matrix[6]! * normal[1] + matrix[10]! * normal[2],
	]);
}

function ambientColor(
	environment: Environment3DData,
	normal: Vec3,
): [number, number, number] {
	if (environment.ambientSource === "disabled" || environment.ambientSource === "bg") {
		return [0, 0, 0];
	}
	const color = parseHexColor(environment.ambientColor);
	let factor = Math.max(0, environment.ambientEnergy);
	if (environment.ambientSource === "sky") {
		factor *= 0.45 + 0.55 * Math.max(0, normal[1] * 0.5 + 0.5);
		factor *= 1 - clampNumber(environment.ambientSkyContribution, 0, 1) * 0.4;
	}
	return [color[0] * factor, color[1] * factor, color[2] * factor];
}

interface SurfaceLighting {
	diffuse: [number, number, number];
	specular: [number, number, number];
}

function computeLighting(
	position: Vec3,
	normal: Vec3,
	viewDir: Vec3,
	material: Material3D,
	lights: readonly ResolvedLight[],
	environment: Environment3DData,
): SurfaceLighting {
	const diffuse: [number, number, number] = [0, 0, 0];
	const specular: [number, number, number] = [0, 0, 0];
	if (material.shadingMode === "unshaded") return { diffuse, specular };
	const shininess = clampNumber(
		2 / Math.pow(Math.max(0.02, material.roughness), 4) - 2,
		1,
		2048,
	);
	const metallic = clampNumber(material.metallic, 0, 1);
	const specularStrength = clampNumber(material.metallicSpecular, 0, 1);
	const reflectColor: [number, number, number] = [1, 1, 1];
	for (const light of lights) {
		if (light.type === "directional" && light.skyMode === "sky-only") continue;
		let toLight: Vec3;
		let attenuation: number;
		if (light.type === "directional") {
			toLight = [-light.direction[0], -light.direction[1], -light.direction[2]];
			attenuation = 1;
		} else {
			const delta = v3Sub(light.position, position);
			const distance = v3Len(delta);
			if (distance <= 1e-6 || distance > light.range) continue;
			toLight = v3Scale(delta, 1 / distance);
			const falloff = Math.max(0, 1 - distance / light.range);
			attenuation = Math.pow(falloff, light.attenuation);
			if (light.type === "spot") {
				const fromLight = v3Scale(delta, -1 / distance);
				const cone = v3Dot(fromLight, light.direction);
				if (cone < light.angleCos) continue;
				const edge = Math.max(
					0,
					(cone - light.angleCos) / Math.max(1e-4, 1 - light.angleCos),
				);
				attenuation *= Math.pow(edge, light.angleAttenuation);
			}
		}
		attenuation *= light.energy;
		if (attenuation <= 0) continue;
		const rawNdl = v3Dot(normal, toLight);
		const backlightWrap = material.backlightEnabled ? 0.5 : 0;
		const ndl = Math.max(0, (rawNdl + backlightWrap) / (1 + backlightWrap));
		if (ndl > 0) {
			for (let channel = 0; channel < 3; channel++) {
				diffuse[channel]! +=
					light.color[channel]! * attenuation * ndl * (1 - metallic * 0.35);
			}
		}
		if (material.backlightEnabled && rawNdl < 0) {
			const backlight = parseHexColor(material.backlight);
			const amount = Math.min(1, -rawNdl) * attenuation * 0.35;
			for (let channel = 0; channel < 3; channel++) {
				diffuse[channel]! += backlight[channel]! * amount;
			}
		}
		if ((specularStrength > 0 || material.clearcoatEnabled) && ndl > 0) {
			const half = v3Normalize(v3Add(toLight, viewDir));
			const ndh = Math.max(0, v3Dot(normal, half));
			if (ndh > 0) {
				let spec = 0;
				if (specularStrength > 0) {
					spec += Math.pow(ndh, shininess) * specularStrength;
				}
				if (material.clearcoatEnabled && material.clearcoat > 0) {
					const coatShininess = clampNumber(
						2 / Math.pow(Math.max(0.02, material.clearcoatRoughness), 4) - 2,
						1,
						4096,
					);
					spec +=
						Math.pow(ndh, coatShininess) *
						clampNumber(material.clearcoat, 0, 1) *
						0.5;
				}
				if (spec > 0) {
					const finalSpec = spec * attenuation;
					for (let channel = 0; channel < 3; channel++) {
						specular[channel]! +=
							light.color[channel]! *
							finalSpec *
							reflectColor[channel]! *
							(0.4 + metallic * 0.6);
					}
				}
			}
		}
	}
	return { diffuse, specular };
}

function toneMapChannel(channel: number, environment: Environment3DData): number {
	let value = Math.max(0, channel);
	value *= Math.max(0, environment.tonemapExposure);
	if (environment.tonemapMode === "reinhard") {
		value = value / (1 + value);
	} else if (environment.tonemapMode === "filmic") {
		value = (value * (2.51 * value + 0.03)) / (value * (2.43 * value + 0.59) + 0.14);
	} else if (environment.tonemapMode === "aces") {
		const a = 2.51;
		const b = 0.03;
		const c = 2.43;
		const d = 0.59;
		const e = 0.14;
		value = clampNumber((value * (a * value + b)) / (value * (c * value + d) + e), 0, 1);
	}
	value = Math.max(0, Math.min(1, value));
	if (environment.adjustmentEnabled) {
		value *= Math.max(0, environment.adjustmentBrightness);
		value =
			(value - 0.5) * Math.max(0, environment.adjustmentContrast) + 0.5;
		value = Math.max(0, Math.min(1, value));
	}
	return value;
}

function applySaturation(
	rgb: [number, number, number],
	environment: Environment3DData,
): [number, number, number] {
	if (!environment.adjustmentEnabled) return rgb;
	const saturation = Math.max(0, environment.adjustmentSaturation);
	const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
	return [
		luminance + (rgb[0] - luminance) * saturation,
		luminance + (rgb[1] - luminance) * saturation,
		luminance + (rgb[2] - luminance) * saturation,
	];
}

function emissionColor(material: Material3D): [number, number, number] {
	if (!material.emissionEnabled) return [0, 0, 0];
	const color = parseHexColor(material.emission);
	const energy = Math.max(0, material.emissionEnergy);
	return [color[0] * energy, color[1] * energy, color[2] * energy];
}

/* -------------------------------------------------------------------------- */
/* Rasterizer                                                                 */
/* -------------------------------------------------------------------------- */

interface RenderVertex {
	world: Vec3;
	normal: Vec3;
	uv: [number, number];
	/** Pre-lit color for per-vertex shading (0..1 scale). */
	vertexColor: [number, number, number];
}

interface SurfaceDrawCall {
	object: SceneObject3D;
	world: Mat4;
	surface: BuiltSurface3D;
	transparent: boolean;
	noDepth: boolean;
	centerDepth: number;
}

const EDGE_EPSILON = 1e-7;

function edgeFunction(
	ax: number,
	ay: number,
	bx: number,
	by: number,
	px: number,
	py: number,
): number {
	return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
}

function isTopLeft(
	ax: number,
	ay: number,
	bx: number,
	by: number,
): boolean {
	return by > ay || (by === ay && bx < ax);
}

function clipPolygonNear(
	polygon: RenderVertex[],
	setup: CameraSetup,
): RenderVertex[] {
	const near = Math.max(NEAR_EPSILON, setup.camera.near);
	const depthOf = (vertex: RenderVertex): number => {
		const rx = vertex.world[0] - setup.eye[0];
		const ry = vertex.world[1] - setup.eye[1];
		const rz = vertex.world[2] - setup.eye[2];
		return (
			rx * setup.forward[0] + ry * setup.forward[1] + rz * setup.forward[2]
		);
	};
	const output: RenderVertex[] = [];
	for (let index = 0; index < polygon.length; index++) {
		const current = polygon[index]!;
		const next = polygon[(index + 1) % polygon.length]!;
		const currentDepth = depthOf(current);
		const nextDepth = depthOf(next);
		const currentInside = currentDepth >= near;
		const nextInside = nextDepth >= near;
		if (currentInside) output.push(current);
		if (currentInside !== nextInside) {
			const t = (near - currentDepth) / (nextDepth - currentDepth);
			output.push(interpolateVertex(current, next, t));
		}
	}
	return output;
}

function interpolateVertex(
	a: RenderVertex,
	b: RenderVertex,
	t: number,
): RenderVertex {
	const lerp = (x: number, y: number) => x + (y - x) * t;
	return {
		world: [
			lerp(a.world[0], b.world[0]),
			lerp(a.world[1], b.world[1]),
			lerp(a.world[2], b.world[2]),
		],
		normal: v3Normalize([
			lerp(a.normal[0], b.normal[0]),
			lerp(a.normal[1], b.normal[1]),
			lerp(a.normal[2], b.normal[2]),
		]),
		uv: [lerp(a.uv[0], b.uv[0]), lerp(a.uv[1], b.uv[1])],
		vertexColor: [
			lerp(a.vertexColor[0], b.vertexColor[0]),
			lerp(a.vertexColor[1], b.vertexColor[1]),
			lerp(a.vertexColor[2], b.vertexColor[2]),
		],
	};
}

interface RasterTarget {
	width: number;
	height: number;
	color: Uint32Array;
	depth: Float32Array;
	environment: Environment3DData;
	setup: CameraSetup;
	lights: readonly ResolvedLight[];
}

function blendPixelOver(
	target: Uint32Array,
	index: number,
	r: number,
	g: number,
	b: number,
	alpha: number,
): void {
	if (alpha <= 0) return;
	if (alpha >= 0.999) {
		target[index] =
			(((Math.round(clampNumber(b, 0, 1) * 255) & 0xff) << 16) |
				((Math.round(clampNumber(g, 0, 1) * 255) & 0xff) << 8) |
				(Math.round(clampNumber(r, 0, 1) * 255) & 0xff) |
				0xff000000) >>>
			0;
		return;
	}
	const destination = target[index]!;
	const da = (destination >>> 24) / 255;
	const outA = alpha + da * (1 - alpha);
	if (outA <= 0) {
		target[index] = 0;
		return;
	}
	const dr = (destination & 0xff) / 255;
	const dg = ((destination >>> 8) & 0xff) / 255;
	const db = ((destination >>> 16) & 0xff) / 255;
	const mix = (s: number, d: number) =>
		(s * alpha + d * da * (1 - alpha)) / outA;
	const outR = Math.round(clampNumber(mix(r, dr), 0, 1) * 255);
	const outG = Math.round(clampNumber(mix(g, dg), 0, 1) * 255);
	const outB = Math.round(clampNumber(mix(b, db), 0, 1) * 255);
	const outAlpha = Math.round(clampNumber(outA, 0, 1) * 255);
	target[index] =
		((outAlpha << 24) | (outB << 16) | (outG << 8) | outR) >>> 0;
}

function rasterizeTriangle(
	target: RasterTarget,
	draw: SurfaceDrawCall,
	a: RenderVertex,
	b: RenderVertex,
	c: RenderVertex,
	projectA: ProjectedPoint3D,
	projectB: ProjectedPoint3D,
	projectC: ProjectedPoint3D,
): void {
	const material = draw.surface.material;
	const perspective = target.setup.perspective;
	let p0 = projectA;
	let p1 = projectB;
	let p2 = projectC;
	let v0 = a;
	let v1 = b;
	let v2 = c;
	let area = edgeFunction(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y);
	// Y-down screen space: consistent rasterizer orientation regardless of sign.
	if (Math.abs(area) < 1e-9) return;
	if (area < 0) {
		[p1, p2] = [p2, p1];
		[v1, v2] = [v2, v1];
		area = -area;
	}
	const minX = Math.max(0, Math.floor(Math.min(p0.x, p1.x, p2.x)));
	const maxX = Math.min(
		target.width - 1,
		Math.ceil(Math.max(p0.x, p1.x, p2.x)),
	);
	const minY = Math.max(0, Math.floor(Math.min(p0.y, p1.y, p2.y)));
	const maxY = Math.min(
		target.height - 1,
		Math.ceil(Math.max(p0.y, p1.y, p2.y)),
	);
	if (maxX < minX || maxY < minY) return;

	const transparent = draw.transparent;
	const invW0 = perspective ? 1 / Math.max(NEAR_EPSILON, p0.depth) : 1;
	const invW1 = perspective ? 1 / Math.max(NEAR_EPSILON, p1.depth) : 1;
	const invW2 = perspective ? 1 / Math.max(NEAR_EPSILON, p2.depth) : 1;
	const albedo = parseHexColorAlpha(material.albedoColor);
	const texture = material.albedoTexture;
	const emission = emissionColor(material);
	const topLeft0 = isTopLeft(p1.x, p1.y, p2.x, p2.y);
	const topLeft1 = isTopLeft(p2.x, p2.y, p0.x, p0.y);
	const topLeft2 = isTopLeft(p0.x, p0.y, p1.x, p1.y);
	const unshaded = material.shadingMode === "unshaded";
	const perVertex = material.shadingMode === "per-vertex";
	const useDepth = !material.noDepthTest;

	for (let py = minY; py <= maxY; py++) {
		const sampleY = py + 0.5;
		for (let px = minX; px <= maxX; px++) {
			const sampleX = px + 0.5;
			const w0 = edgeFunction(p1.x, p1.y, p2.x, p2.y, sampleX, sampleY) / area;
			const w1 = edgeFunction(p2.x, p2.y, p0.x, p0.y, sampleX, sampleY) / area;
			const w2 = 1 - w0 - w1;
			if (w0 < -EDGE_EPSILON || w1 < -EDGE_EPSILON || w2 < -EDGE_EPSILON) continue;
			if (w0 === 0 && !topLeft0) continue;
			if (w1 === 0 && !topLeft1) continue;
			if (w2 === 0 && !topLeft2) continue;

			const index = py * target.width + px;
			let depth: number;
			let bw0 = w0;
			let bw1 = w1;
			let bw2 = w2;
			if (perspective) {
				const denominator = w0 * invW0 + w1 * invW1 + w2 * invW2;
				if (denominator <= 0) continue;
				depth = 1 / denominator;
				bw0 = (w0 * invW0) / denominator;
				bw1 = (w1 * invW1) / denominator;
				bw2 = (w2 * invW2) / denominator;
			} else {
				depth = w0 * p0.depth + w1 * p1.depth + w2 * p2.depth;
			}
			if (depth <= 0) continue;
			if (useDepth && depth >= target.depth[index]!) continue;

			const u = bw0 * v0.uv[0] + bw1 * v1.uv[0] + bw2 * v2.uv[0];
			const v = bw0 * v0.uv[1] + bw1 * v1.uv[1] + bw2 * v2.uv[1];
			let sr = albedo[0];
			let sg = albedo[1];
			let sb = albedo[2];
			let alpha = albedo[3];
			if (texture) {
				if (material.textureFilter === "linear") {
					const [tr, tg, tb, ta] = sampleTexture3dBilinear(texture, u, v);
					sr *= tr / 255;
					sg *= tg / 255;
					sb *= tb / 255;
					alpha *= ta / 255;
				} else {
					const texel = sampleTexture3d(texture, u, v);
					const tr = (texel & 0xff) / 255;
					const tg = ((texel >>> 8) & 0xff) / 255;
					const tb = ((texel >>> 16) & 0xff) / 255;
					const ta = (texel >>> 24) / 255;
					sr *= tr;
					sg *= tg;
					sb *= tb;
					alpha *= ta;
				}
			}
			if (material.transparency === "disabled") alpha = 1;
			if (material.transparency === "alpha_hash") {
				if (alpha < 0.5) continue;
				alpha = 1;
			}
			if (alpha <= 0.0001) continue;

			let r: number;
			let g: number;
			let b: number;
			if (unshaded) {
				r = sr + emission[0];
				g = sg + emission[1];
				b = sb + emission[2];
			} else if (perVertex) {
				const vr =
					bw0 * v0.vertexColor[0] + bw1 * v1.vertexColor[0] + bw2 * v2.vertexColor[0];
				const vg =
					bw0 * v0.vertexColor[1] + bw1 * v1.vertexColor[1] + bw2 * v2.vertexColor[1];
				const vb =
					bw0 * v0.vertexColor[2] + bw1 * v1.vertexColor[2] + bw2 * v2.vertexColor[2];
				r = sr * vr + emission[0];
				g = sg * vg + emission[1];
				b = sb * vb + emission[2];
			} else {
				const normal = v3Normalize([
					bw0 * v0.normal[0] + bw1 * v1.normal[0] + bw2 * v2.normal[0],
					bw0 * v0.normal[1] + bw1 * v1.normal[1] + bw2 * v2.normal[1],
					bw0 * v0.normal[2] + bw1 * v1.normal[2] + bw2 * v2.normal[2],
				]);
				const worldPos: Vec3 = [
					bw0 * v0.world[0] + bw1 * v1.world[0] + bw2 * v2.world[0],
					bw0 * v0.world[1] + bw1 * v1.world[1] + bw2 * v2.world[1],
					bw0 * v0.world[2] + bw1 * v1.world[2] + bw2 * v2.world[2],
				];
				let viewDir = v3Normalize(v3Sub(target.setup.eye, worldPos));
				let shadedNormal = normal;
				if (material.cullMode === "disabled" && v3Dot(normal, viewDir) < 0) {
					shadedNormal = [-normal[0], -normal[1], -normal[2]];
				}
				const ambient = material.disableAmbientLight
					? [0, 0, 0]
					: ambientColor(target.environment, shadedNormal);
				const lighting = computeLighting(
					worldPos,
					shadedNormal,
					viewDir,
					material,
					target.lights,
					target.environment,
				);
				const metallic = clampNumber(material.metallic, 0, 1);
				const diffR = ambient[0] + lighting.diffuse[0];
				const diffG = ambient[1] + lighting.diffuse[1];
				const diffB = ambient[2] + lighting.diffuse[2];
				const specR = lighting.specular[0];
				const specG = lighting.specular[1];
				const specB = lighting.specular[2];
				r =
					sr * diffR * (1 - metallic * 0.15) +
					(sr * 0.5 + 0.5) * specR +
					emission[0];
				g =
					sg * diffG * (1 - metallic * 0.15) +
					(sg * 0.5 + 0.5) * specG +
					emission[1];
				b =
					sb * diffB * (1 - metallic * 0.15) +
					(sb * 0.5 + 0.5) * specB +
					emission[2];
				if (material.rimEnabled) {
					const rimFactor =
						Math.pow(1 - Math.max(0, v3Dot(shadedNormal, viewDir)), 3) *
						clampNumber(material.rim, 0, 1);
					const tint = clampNumber(material.rimTint, 0, 1);
					r += (sr * (1 - tint) + tint) * rimFactor * 0.8;
					g += (sg * (1 - tint) + tint) * rimFactor * 0.8;
					b += (sb * (1 - tint) + tint) * rimFactor * 0.8;
				}
			}
			const toned: [number, number, number] = [
				toneMapChannel(r, target.environment),
				toneMapChannel(g, target.environment),
				toneMapChannel(b, target.environment),
			];
			const adjusted = applySaturation(toned, target.environment);
			if (transparent) {
				blendPixelOver(
					target.color,
					index,
					adjusted[0],
					adjusted[1],
					adjusted[2],
					alpha,
				);
			} else {
				if (useDepth) target.depth[index] = depth;
				target.color[index] =
					(((Math.round(clampNumber(adjusted[2], 0, 1) * 255) & 0xff) << 16) |
						((Math.round(clampNumber(adjusted[1], 0, 1) * 255) & 0xff) << 8) |
						(Math.round(clampNumber(adjusted[0], 0, 1) * 255) & 0xff) |
						0xff000000) >>>
					0;
			}
		}
	}
}

/** Applies billboard orientation to a mesh object's world matrix when needed. */
function billboardWorldMatrix(
	world: Mat4,
	setup: CameraSetup,
	mode: Material3D["billboardMode"],
): Mat4 {
	if (mode === "disabled") return world;
	const position: Vec3 = [world[12]!, world[13]!, world[14]!];
	const scale: Vec3 = [
		v3Len([world[0]!, world[1]!, world[2]!]) || 1,
		v3Len([world[4]!, world[5]!, world[6]!]) || 1,
		v3Len([world[8]!, world[9]!, world[10]!]) || 1,
	];
	// Object +Z faces the camera.
	const back: Vec3 = [
		-setup.forward[0],
		-setup.forward[1],
		-setup.forward[2],
	];
	let right: Vec3;
	let up: Vec3;
	if (mode === "fixed-y") {
		const flat = v3Normalize([back[0], 0, back[2]]);
		right = v3Normalize(v3Cross([0, 1, 0], flat));
		up = [0, 1, 0];
		back[0] = flat[0];
		back[1] = 0;
		back[2] = flat[2];
	} else {
		right = setup.right;
		up = setup.up;
	}
	return [
		right[0] * scale[0],
		right[1] * scale[0],
		right[2] * scale[0],
		0,
		up[0] * scale[1],
		up[1] * scale[1],
		up[2] * scale[1],
		0,
		back[0] * scale[2],
		back[1] * scale[2],
		back[2] * scale[2],
		0,
		position[0],
		position[1],
		position[2],
		1,
	];
}

interface PreparedSurface {
	surface: BuiltSurface3D;
	worldPositions: Float32Array;
	worldNormals: Float32Array;
	vertexColors: Float32Array;
	transparent: boolean;
	noDepth: boolean;
}

function prepareSurface(
	draw: SurfaceDrawCall,
	world: Mat4,
	target: RasterTarget,
): PreparedSurface {
	const surface = draw.surface;
	const material = surface.material;
	const vertexCount = surface.positions.length / 3;
	const worldPositions = new Float32Array(vertexCount * 3);
	const worldNormals = new Float32Array(vertexCount * 3);
	const vertexColors = new Float32Array(vertexCount * 3);
	const perVertex = material.shadingMode === "per-vertex";
	const unshaded = material.shadingMode === "unshaded";
	for (let index = 0; index < vertexCount; index++) {
		const lx = surface.positions[index * 3]!;
		const ly = surface.positions[index * 3 + 1]!;
		const lz = surface.positions[index * 3 + 2]!;
		const wx = world[0]! * lx + world[4]! * ly + world[8]! * lz + world[12]!;
		const wy = world[1]! * lx + world[5]! * ly + world[9]! * lz + world[13]!;
		const wz = world[2]! * lx + world[6]! * ly + world[10]! * lz + world[14]!;
		worldPositions[index * 3] = wx;
		worldPositions[index * 3 + 1] = wy;
		worldPositions[index * 3 + 2] = wz;
		const nx = normalMatrixApply(world, [
			surface.normals[index * 3]!,
			surface.normals[index * 3 + 1]!,
			surface.normals[index * 3 + 2]!,
		]);
		worldNormals[index * 3] = nx[0];
		worldNormals[index * 3 + 1] = nx[1];
		worldNormals[index * 3 + 2] = nx[2];
		if (perVertex) {
			const pos: Vec3 = [wx, wy, wz];
			const viewDir = v3Normalize(v3Sub(target.setup.eye, pos));
			if (unshaded) {
				vertexColors[index * 3] = 1;
				vertexColors[index * 3 + 1] = 1;
				vertexColors[index * 3 + 2] = 1;
			} else {
				const shadingNormal =
					material.cullMode === "disabled" && v3Dot(nx, viewDir) < 0
						? ([-nx[0], -nx[1], -nx[2]] as Vec3)
						: nx;
				const ambient = material.disableAmbientLight
					? [0, 0, 0]
					: ambientColor(target.environment, shadingNormal);
				const lighting = computeLighting(
					pos,
					shadingNormal,
					viewDir,
					material,
					target.lights,
					target.environment,
				);
				vertexColors[index * 3] = ambient[0] + lighting.diffuse[0];
				vertexColors[index * 3 + 1] = ambient[1] + lighting.diffuse[1];
				vertexColors[index * 3 + 2] = ambient[2] + lighting.diffuse[2];
			}
		}
	}
	const transparent =
		material.transparency === "alpha" ||
		material.transparency === "alpha_depth_prepass" ||
		material.transparency === "depth_prepass";
	return {
		surface,
		worldPositions,
		worldNormals,
		vertexColors,
		transparent,
		noDepth: material.noDepthTest,
	};
}

function rasterizeSurface(
	target: RasterTarget,
	draw: SurfaceDrawCall,
	prepared: PreparedSurface,
): void {
	const { surface, worldPositions, worldNormals, vertexColors } = prepared;
	const material = surface.material;
	const setup = target.setup;
	const indices = surface.indices;
	const uvData = surface.uvs;
	const vertexAt = (index: number): RenderVertex => ({
		world: [
			worldPositions[index * 3]!,
			worldPositions[index * 3 + 1]!,
			worldPositions[index * 3 + 2]!,
		],
		normal: [
			worldNormals[index * 3]!,
			worldNormals[index * 3 + 1]!,
			worldNormals[index * 3 + 2]!,
		],
		uv: [uvData[index * 2] ?? 0, uvData[index * 2 + 1] ?? 0],
		vertexColor: [
			vertexColors[index * 3] ?? 1,
			vertexColors[index * 3 + 1] ?? 1,
			vertexColors[index * 3 + 2] ?? 1,
		],
	});
	for (let index = 0; index + 2 < indices.length; index += 3) {
		const a = vertexAt(indices[index]!);
		let b = vertexAt(indices[index + 1]!);
		const c = vertexAt(indices[index + 2]!);
		// Cull based on world-space winding and the "outward" normal convention.
		const geometricNormal = v3Normalize(
			v3Cross(v3Sub(b.world, a.world), v3Sub(c.world, a.world)),
		);
		const centroid: Vec3 = [
			(a.world[0] + b.world[0] + c.world[0]) / 3,
			(a.world[1] + b.world[1] + c.world[1]) / 3,
			(a.world[2] + b.world[2] + c.world[2]) / 3,
		];
		const toEye = v3Sub(setup.eye, centroid);
		const facing = v3Dot(geometricNormal, toEye);
		if (material.cullMode === "back" && facing <= 0) continue;
		if (material.cullMode === "front" && facing >= 0) continue;

		// Clip against the near plane, then triangulate the polygon fan.
		const polygon = clipPolygonNear([a, b, c], setup);
		if (polygon.length < 3) continue;
		const projected = polygon.map((vertex) => projectPoint3d(setup, vertex.world));
		for (let fan = 1; fan + 1 < polygon.length; fan++) {
			const v0 = polygon[0]!;
			const v1 = polygon[fan]!;
			const v2 = polygon[fan + 1]!;
			const p0 = projected[0]!;
			const p1 = projected[fan]!;
			const p2 = projected[fan + 1]!;
			if (!p0.visible || !p1.visible || !p2.visible) continue;
			rasterizeTriangle(target, draw, v0, v1, v2, p0, p1, p2);
		}
	}
}

/**
 * Renders one frame of a 3D layer scene into a packed RGBA buffer sized to the
 * document. Pixel art stays crisp because sampling is nearest-neighbor and
 * rasterization happens at document resolution.
 */
export function renderScene3dFrame(
	scene: Scene3DData,
	frame: number,
	width: number,
	height: number,
): Uint32Array {
	const safeWidth = Math.max(1, Math.round(width));
	const safeHeight = Math.max(1, Math.round(height));
	const geometry = resolveGeometry(scene, frame);
	const setup = createCameraSetup(geometry.resolved.camera, safeWidth, safeHeight);
	const target: RasterTarget = {
		width: safeWidth,
		height: safeHeight,
		color: new Uint32Array(safeWidth * safeHeight),
		depth: new Float32Array(safeWidth * safeHeight).fill(Infinity),
		environment: geometry.resolved.environment,
		setup,
		lights: geometry.lights,
	};
	const draws: SurfaceDrawCall[] = [];
	const worldById = geometry.worldMatrices;
	for (const object of geometry.resolved.objects) {
		if (!object.visible || !isMeshObjectType(object.type)) continue;
		const baseWorld = worldById.get(object.id);
		if (!baseWorld) continue;
		const surfaces = buildObjectSurfaces(object);
		for (const surface of surfaces) {
			let world = baseWorld;
			if (surface.material.billboardMode !== "disabled") {
				world = billboardWorldMatrix(
					baseWorld,
					setup,
					surface.material.billboardMode,
				);
			}
			const center = mat4TransformPoint(world, [0, 0, 0]);
			const depth = v3Dot(v3Sub(center, setup.eye), setup.forward);
			draws.push({
				object,
				world,
				surface,
				transparent:
					surface.material.transparency === "alpha" ||
					surface.material.transparency === "alpha_depth_prepass" ||
					surface.material.transparency === "depth_prepass",
				noDepth: surface.material.noDepthTest,
				centerDepth: depth,
			});
		}
	}
	const opaque = draws.filter((draw) => !draw.transparent && !draw.noDepth);
	const transparent = draws
		.filter((draw) => draw.transparent && !draw.noDepth)
		.sort((a, b) => b.centerDepth - a.centerDepth);
	const noDepth = draws
		.filter((draw) => draw.noDepth)
		.sort((a, b) => b.centerDepth - a.centerDepth);

	const renderDraw = (draw: SurfaceDrawCall): void => {
		const prepared = prepareSurface(draw, draw.world, target);
		rasterizeSurface(target, draw, prepared);
	};
	for (const draw of opaque) renderDraw(draw);
	for (const draw of transparent) renderDraw(draw);
	for (const draw of noDepth) renderDraw(draw);

	return target.color;
}

/* -------------------------------------------------------------------------- */
/* Raycasting (selection + drawing on 3D objects)                             */
/* -------------------------------------------------------------------------- */

export interface Raycast3DHit {
	objectId: string;
	/** Custom mesh surface index, or null for primitive/text single materials. */
	surfaceIndex: number | null;
	distance: number;
	u: number;
	v: number;
	point: Vec3;
	normal: Vec3;
}

function rayTriangle(
	origin: Vec3,
	direction: Vec3,
	a: Vec3,
	b: Vec3,
	c: Vec3,
): { t: number; u: number; v: number } | null {
	const edge1 = v3Sub(b, a);
	const edge2 = v3Sub(c, a);
	const pvec = v3Cross(direction, edge2);
	const det = v3Dot(edge1, pvec);
	if (Math.abs(det) < 1e-9) return null;
	const invDet = 1 / det;
	const tvec = v3Sub(origin, a);
	const bu = v3Dot(tvec, pvec) * invDet;
	if (bu < -1e-6 || bu > 1 + 1e-6) return null;
	const qvec = v3Cross(tvec, edge1);
	const bv = v3Dot(direction, qvec) * invDet;
	if (bv < -1e-6 || bu + bv > 1 + 1e-6) return null;
	const t = v3Dot(edge2, qvec) * invDet;
	if (t <= 1e-6) return null;
	return { t, u: bu, v: bv };
}

/** Finds the nearest visible mesh object under a document-space point. */
export function raycastScene3d(
	scene: Scene3DData,
	frame: number,
	width: number,
	height: number,
	docX: number,
	docY: number,
): Raycast3DHit | null {
	const geometry = resolveGeometry(scene, frame);
	const setup = createCameraSetup(
		geometry.resolved.camera,
		Math.max(1, width),
		Math.max(1, height),
	);
	const ray = screenRay3d(setup, docX, docY);
	let best: Raycast3DHit | null = null;
	for (const object of geometry.resolved.objects) {
		if (!object.visible || !isMeshObjectType(object.type)) continue;
		const baseWorld = geometry.worldMatrices.get(object.id);
		if (!baseWorld) continue;
		const surfaces = buildObjectSurfaces(object);
		for (let surfaceIndex = 0; surfaceIndex < surfaces.length; surfaceIndex++) {
			const surface = surfaces[surfaceIndex]!;
			const material = surface.material;
			if (
				material.transparency === "disabled" &&
				(surface.material.albedoColor.length === 9
					? Number.parseInt(surface.material.albedoColor.slice(7, 9), 16) === 0
					: false)
			) {
				continue;
			}
			const world =
				material.billboardMode !== "disabled"
					? billboardWorldMatrix(baseWorld, setup, material.billboardMode)
					: baseWorld;
			const positions = surface.positions;
			const uvs = surface.uvs;
			const indices = surface.indices;
			for (let index = 0; index + 2 < indices.length; index += 3) {
				const ia = indices[index]!;
				const ib = indices[index + 1]!;
				const ic = indices[index + 2]!;
				const a = mat4TransformPoint(world, [
					positions[ia * 3]!,
					positions[ia * 3 + 1]!,
					positions[ia * 3 + 2]!,
				]);
				const b = mat4TransformPoint(world, [
					positions[ib * 3]!,
					positions[ib * 3 + 1]!,
					positions[ib * 3 + 2]!,
				]);
				const c = mat4TransformPoint(world, [
					positions[ic * 3]!,
					positions[ic * 3 + 1]!,
					positions[ic * 3 + 2]!,
				]);
				const geometric = v3Normalize(v3Cross(v3Sub(b, a), v3Sub(c, a)));
				const facing = v3Dot(geometric, v3Sub(ray.origin, a));
				if (material.cullMode === "back" && facing <= 0) continue;
				if (material.cullMode === "front" && facing >= 0) continue;
				const hit = rayTriangle(ray.origin, ray.direction, a, b, c);
				if (!hit) continue;
				if (best && hit.t >= best.distance) continue;
				const w1 = hit.u;
				const w2 = hit.v;
				const w0 = 1 - w1 - w2;
				const u = w0 * (uvs[ia * 2] ?? 0) + w1 * (uvs[ib * 2] ?? 0) + w2 * (uvs[ic * 2] ?? 0);
				const v = w0 * (uvs[ia * 2 + 1] ?? 0) + w1 * (uvs[ib * 2 + 1] ?? 0) + w2 * (uvs[ic * 2 + 1] ?? 0);
				const point = v3Add(ray.origin, v3Scale(ray.direction, hit.t));
				best = {
					objectId: object.id,
					surfaceIndex: object.type === "mesh" ? surfaceIndex : null,
					distance: hit.t,
					u,
					v,
					point,
					normal: v3Dot(geometric, ray.direction) > 0 ? v3Scale(geometric, -1) : geometric,
				};
			}
		}
	}
	return best;
}

/** World-space axis-aligned bounding box corners of a resolved object. */
export function objectWorldCorners(
	object: SceneObject3D,
	world: Mat4,
): Vec3[] | null {
	const surfaces = buildObjectSurfaces(object);
	if (surfaces.length === 0) return null;
	let minX = Infinity;
	let minY = Infinity;
	let minZ = Infinity;
	let maxX = -Infinity;
	let maxY = -Infinity;
	let maxZ = -Infinity;
	for (const surface of surfaces) {
		const positions = surface.positions;
		for (let index = 0; index < positions.length; index += 3) {
			const x = positions[index]!;
			const y = positions[index + 1]!;
			const z = positions[index + 2]!;
			if (x < minX) minX = x;
			if (y < minY) minY = y;
			if (z < minZ) minZ = z;
			if (x > maxX) maxX = x;
			if (y > maxY) maxY = y;
			if (z > maxZ) maxZ = z;
		}
	}
	if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null;
	const corners: Vec3[] = [];
	for (const x of [minX, maxX]) {
		for (const y of [minY, maxY]) {
			for (const z of [minZ, maxZ]) {
				corners.push(mat4TransformPoint(world, [x, y, z]));
			}
		}
	}
	return corners;
}

/** Reads the resolved (frame-effective) world matrix for one scene object. */
export function resolvedWorldMatrix(
	scene: Scene3DData,
	frame: number,
	objectId: string,
): Mat4 | null {
	const resolved = resolveScene3d(scene, frame);
	const matrices = computeWorldMatrices(resolved.objects);
	return matrices.get(objectId) ?? null;
}

/** Hit-tests light objects by their screen-space icon area. */
export function pickLightObject(
	scene: Scene3DData,
	frame: number,
	width: number,
	height: number,
	docX: number,
	docY: number,
	iconRadius: number,
): { objectId: string; position: ProjectedPoint3D } | null {
	const resolved = resolveScene3d(scene, frame);
	const matrices = computeWorldMatrices(resolved.objects);
	const setup = createCameraSetup(resolved.camera, Math.max(1, width), Math.max(1, height));
	let best: { objectId: string; position: ProjectedPoint3D; distance: number } | null = null;
	for (const object of resolved.objects) {
		if (!object.visible || !isLightType(object.type)) continue;
		const matrix = matrices.get(object.id);
		if (!matrix) continue;
		const projected = projectPoint3d(setup, [matrix[12]!, matrix[13]!, matrix[14]!]);
		if (!projected.visible) continue;
		const distance = Math.hypot(projected.x - docX, projected.y - docY);
		if (distance > iconRadius) continue;
		if (!best || distance < best.distance) {
			best = { objectId: object.id, position: projected, distance };
		}
	}
	return best ? { objectId: best.objectId, position: best.position } : null;
}

/** Projects an object origin for gizmo placement. */
export function projectObjectOrigin(
	world: Mat4,
	setup: CameraSetup,
	worldPoint?: readonly number[],
): ProjectedPoint3D {
	const point = worldPoint
		? [worldPoint[0]!, worldPoint[1]!, worldPoint[2]!]
		: [world[12]!, world[13]!, world[14]!];
	return projectPoint3d(setup, point);
}

export { resolveGeometry };
