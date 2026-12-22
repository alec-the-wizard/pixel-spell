import { uid } from "./ids.js";
import {
	clampNumber,
	type Vec2,
	type Vec3,
	vec2,
	vec3,
} from "./math3d.js";

export type Object3DType =
	| "box"
	| "sphere"
	| "capsule"
	| "cylinder"
	| "prism"
	| "torus"
	| "plane"
	| "text"
	| "mesh"
	| "directional-light"
	| "spot-light"
	| "omni-light";

export type MaterialTransparency3D =
	| "disabled"
	| "alpha"
	| "alpha_depth_prepass"
	| "alpha_hash"
	| "depth_prepass";

export type MaterialShading3D = "unshaded" | "per-pixel" | "per-vertex";
export type MaterialCull3D = "back" | "front" | "disabled";
export type MaterialBillboard3D = "disabled" | "enabled" | "fixed-y";
export type MaterialTextureFilter3D = "nearest" | "linear";
export type LightSkyMode3D = "light-and-sky" | "sky-only" | "light-only";
export type CameraProjection3D = "perspective" | "orthogonal";
export type AmbientSource3D = "bg" | "disabled" | "color" | "sky";
export type TonemapMode3D = "linear" | "reinhard" | "filmic" | "aces";

/** Packed RGBA texture (same pixel layout as editor cels). Immutable: replace on edit. */
export interface Texture3D {
	width: number;
	height: number;
	pixels: Uint32Array;
}

export interface Material3D {
	albedoColor: string;
	albedoTexture?: Texture3D;
	metallic: number;
	metallicSpecular: number;
	roughness: number;
	emissionEnabled: boolean;
	emission: string;
	emissionEnergy: number;
	rimEnabled: boolean;
	rim: number;
	rimTint: number;
	transparency: MaterialTransparency3D;
	shadingMode: MaterialShading3D;
	cullMode: MaterialCull3D;
	disableAmbientLight: boolean;
	billboardMode: MaterialBillboard3D;
	noDepthTest: boolean;
	textureFilter: MaterialTextureFilter3D;
	clearcoatEnabled: boolean;
	clearcoat: number;
	clearcoatRoughness: number;
	backlightEnabled: boolean;
	backlight: string;
}

export interface CustomSurface3D {
	/** Flat xyz triplets in local space. */
	positions: number[];
	/** Flat xyz triplets; computed when omitted. */
	normals?: number[];
	/** Flat uv pairs. */
	uvs?: number[];
	/** Triangle indices. */
	indices: number[];
	material: Material3D;
}

export interface PrimitiveParams3D {
	// Box / prism
	size?: Vec3;
	// Sphere / capsule
	radius?: number;
	height?: number;
	radialSegments?: number;
	rings?: number;
	isHemisphere?: boolean;
	// Capsule / cylinder caps
	topRadius?: number;
	bottomRadius?: number;
	capTop?: boolean;
	capBottom?: boolean;
	// Prism
	leftToRight?: number;
	// Torus
	innerRadius?: number;
	outerRadius?: number;
	ringSegments?: number;
	// Plane
	planeSize?: Vec2;
	centerOffset?: Vec3;
	orientation?: "x" | "y" | "z";
	// Text
	text?: string;
	font?: string;
	fontSize?: number;
	pixelSize?: number;
	depth?: number;
	lineSpacing?: number;
	horizontalAlignment?: "left" | "center" | "right";
	verticalAlignment?: "top" | "center" | "bottom";
}

export interface SceneObject3D {
	id: string;
	name: string;
	type: Object3DType;
	parentId?: string;
	visible: boolean;
	position: Vec3;
	rotation: Vec3;
	scale: Vec3;
	params: PrimitiveParams3D;
	material?: Material3D;
	surfaces?: CustomSurface3D[];
	// Light properties
	lightColor?: string;
	lightEnergy?: number;
	lightSpecular?: number;
	lightIndirectEnergy?: number;
	shadowEnabled?: boolean;
	shadowOpacity?: number;
	shadowBlur?: number;
	shadowBias?: number;
	skyMode?: LightSkyMode3D;
	omniRange?: number;
	omniAttenuation?: number;
	spotRange?: number;
	spotAttenuation?: number;
	spotAngle?: number;
	spotAngleAttenuation?: number;
}

export interface Camera3DData {
	position: Vec3;
	rotation: Vec3;
	fov: number;
	near: number;
	far: number;
	projection: CameraProjection3D;
	size: number;
	hOffset: number;
	vOffset: number;
}

export interface Environment3DData {
	ambientSource: AmbientSource3D;
	ambientColor: string;
	ambientEnergy: number;
	ambientSkyContribution: number;
	tonemapMode: TonemapMode3D;
	tonemapExposure: number;
	tonemapWhite: number;
	adjustmentEnabled: boolean;
	adjustmentBrightness: number;
	adjustmentContrast: number;
	adjustmentSaturation: number;
}

/**
 * Layer-level 3D scene shared by every frame of a 3D layer. Per-frame
 * property keys live in `tracks[targetId][propertyPath][frameIndex]`.
 */
export interface Scene3DData {
	camera: Camera3DData;
	environment: Environment3DData;
	objects: SceneObject3D[];
	tracks?: Record<string, Record<string, Record<string, unknown>>>;
}

export interface ResolvedScene3D {
	camera: Camera3DData;
	environment: Environment3DData;
	objects: SceneObject3D[];
}

export const MAX_SCENE3D_OBJECTS = 256;
export const MAX_TEXTURE3D_SIDE = 2048;
const MAX_TEXTURE3D_PIXELS = 2048 * 2048;
const MAX_TOTAL_TEXTURE3D_PIXELS = 64 * 1024 * 1024;

export const OBJECT_TYPE_LABELS: Record<Object3DType, string> = {
	box: "Box",
	sphere: "Sphere",
	capsule: "Capsule",
	cylinder: "Cylinder",
	prism: "Prism",
	torus: "Torus",
	plane: "Plane",
	text: "Text",
	mesh: "Custom model",
	"directional-light": "Directional light",
	"spot-light": "Spotlight",
	"omni-light": "Point light",
};

export const OBJECT_CREATE_TYPES: readonly Object3DType[] = [
	"box",
	"sphere",
	"capsule",
	"cylinder",
	"prism",
	"torus",
	"plane",
	"text",
	"mesh",
	"directional-light",
	"spot-light",
	"omni-light",
];

const OBJECT_BASE_NAMES: Record<Object3DType, string> = {
	box: "BoxMesh",
	sphere: "SphereMesh",
	capsule: "CapsuleMesh",
	cylinder: "CylinderMesh",
	prism: "PrismMesh",
	torus: "TorusMesh",
	plane: "PlaneMesh",
	text: "TextMesh",
	mesh: "CustomMesh",
	"directional-light": "DirectionalLight",
	"spot-light": "SpotLight",
	"omni-light": "OmniLight",
};

export function isLightType(type: Object3DType): boolean {
	return (
		type === "directional-light" ||
		type === "spot-light" ||
		type === "omni-light"
	);
}

export function isMeshObjectType(type: Object3DType): boolean {
	return !isLightType(type);
}

export function createDefaultMaterial(): Material3D {
	return {
		albedoColor: "#ffffffff",
		metallic: 0,
		metallicSpecular: 0.5,
		roughness: 1,
		emissionEnabled: false,
		emission: "#000000",
		emissionEnergy: 1,
		rimEnabled: false,
		rim: 0.5,
		rimTint: 0.5,
		transparency: "disabled",
		shadingMode: "per-pixel",
		cullMode: "back",
		disableAmbientLight: false,
		billboardMode: "disabled",
		noDepthTest: false,
		textureFilter: "nearest",
		clearcoatEnabled: false,
		clearcoat: 1,
		clearcoatRoughness: 0.5,
		backlightEnabled: false,
		backlight: "#000000",
	};
}

export function cloneMaterial3d(material: Material3D): Material3D {
	return {
		...material,
		...(material.albedoTexture
			? { albedoTexture: material.albedoTexture }
			: {}),
	};
}

export function createCamera3d(): Camera3DData {
	return {
		position: [0, 0, 3],
		rotation: [0, 0, 0],
		fov: 70,
		near: 0.05,
		far: 4000,
		projection: "perspective",
		size: 1,
		hOffset: 0,
		vOffset: 0,
	};
}

export function createEnvironment3d(): Environment3DData {
	return {
		ambientSource: "color",
		ambientColor: "#4d4d4d",
		ambientEnergy: 1,
		ambientSkyContribution: 1,
		tonemapMode: "linear",
		tonemapExposure: 1,
		tonemapWhite: 1,
		adjustmentEnabled: false,
		adjustmentBrightness: 1,
		adjustmentContrast: 1,
		adjustmentSaturation: 1,
	};
}

export function createScene3d(): Scene3DData {
	const scene: Scene3DData = {
		camera: createCamera3d(),
		environment: createEnvironment3d(),
		objects: [],
		tracks: {},
	};
	// Pixelorama seeds new 3D layers with a directional light.
	const light = createObject3d("directional-light", "DirectionalLight");
	light.position = [-2.5, 0, 0];
	scene.objects.push(light);
	return scene;
}

export function uniqueObjectName(scene: Scene3DData, base: string): string {
	const names = new Set(scene.objects.map((object) => object.name.toLowerCase()));
	if (!names.has(base.toLowerCase())) return base;
	let index = 2;
	while (names.has(`${base} ${index}`.toLowerCase())) index++;
	return `${base} ${index}`;
}

export function createObject3d(
	type: Object3DType,
	name?: string,
	id?: string,
): SceneObject3D {
	const object: SceneObject3D = {
		id: id ?? uid("object3d"),
		name: name?.trim() || OBJECT_BASE_NAMES[type],
		type,
		visible: true,
		position: [0, 0, 0],
		rotation: [0, 0, 0],
		scale: [1, 1, 1],
		params: {},
	};
	if (isLightType(type)) {
		object.lightColor = "#ffffff";
		object.lightEnergy = 1;
		object.lightSpecular = 0.5;
		object.lightIndirectEnergy = 1;
		object.shadowEnabled = false;
		object.shadowOpacity = 1;
		object.shadowBlur = 1;
		object.shadowBias = 0.1;
		if (type === "directional-light") object.skyMode = "light-and-sky";
		if (type === "omni-light") {
			object.omniRange = 1;
			object.omniAttenuation = 1;
		}
		if (type === "spot-light") {
			object.spotRange = 5;
			object.spotAttenuation = 1;
			object.spotAngle = 45;
			object.spotAngleAttenuation = 1;
		}
		return object;
	}

	if (type !== "mesh") object.material = createDefaultMaterial();
	switch (type) {
		case "box":
			object.params.size = [1, 1, 1];
			break;
		case "sphere":
			object.params.radius = 0.5;
			object.params.height = 1;
			object.params.radialSegments = 64;
			object.params.rings = 32;
			object.params.isHemisphere = false;
			break;
		case "capsule":
			object.params.radius = 0.5;
			object.params.height = 2;
			object.params.radialSegments = 64;
			object.params.rings = 32;
			break;
		case "cylinder":
			object.params.topRadius = 1;
			object.params.bottomRadius = 1;
			object.params.height = 2;
			object.params.radialSegments = 64;
			object.params.rings = 4;
			object.params.capTop = true;
			object.params.capBottom = true;
			break;
		case "prism":
			object.params.size = [1, 1, 1];
			object.params.leftToRight = 0.5;
			break;
		case "torus":
			object.params.innerRadius = 0.5;
			object.params.outerRadius = 1;
			object.params.rings = 64;
			object.params.ringSegments = 32;
			break;
		case "plane":
			object.params.planeSize = [2, 2];
			object.params.centerOffset = [0, 0, 0];
			object.params.orientation = "z";
			break;
		case "text":
			object.params.text = "Text";
			object.params.font = "Pixel Spell m5x7";
			object.params.fontSize = 64;
			object.params.pixelSize = 0.01;
			object.params.depth = 0.1;
			object.params.lineSpacing = 0;
			object.params.horizontalAlignment = "center";
			object.params.verticalAlignment = "center";
			break;
		case "mesh":
			object.surfaces = [];
			break;
	}
	return object;
}

function cloneParams(params: PrimitiveParams3D): PrimitiveParams3D {
	return {
		...params,
		...(params.size ? { size: [...params.size] as Vec3 } : {}),
		...(params.planeSize
			? { planeSize: [...params.planeSize] as Vec2 }
			: {}),
		...(params.centerOffset
			? { centerOffset: [...params.centerOffset] as Vec3 }
			: {}),
	};
}

function cloneSurface(surface: CustomSurface3D): CustomSurface3D {
	return {
		// Geometry arrays are immutable after import, so snapshots may share them.
		positions: surface.positions,
		...(surface.normals ? { normals: surface.normals } : {}),
		...(surface.uvs ? { uvs: surface.uvs } : {}),
		indices: surface.indices,
		material: cloneMaterial3d(surface.material),
	};
}

export function cloneObject3d(object: SceneObject3D): SceneObject3D {
	return {
		...object,
		position: [...object.position] as Vec3,
		rotation: [...object.rotation] as Vec3,
		scale: [...object.scale] as Vec3,
		params: cloneParams(object.params),
		...(object.material ? { material: cloneMaterial3d(object.material) } : {}),
		...(object.surfaces
			? { surfaces: object.surfaces.map((surface) => cloneSurface(surface)) }
			: {}),
	};
}

function cloneTracks(
	tracks: Scene3DData["tracks"],
): Scene3DData["tracks"] {
	if (!tracks) return undefined;
	const next: NonNullable<Scene3DData["tracks"]> = {};
	for (const [targetId, paths] of Object.entries(tracks)) {
		const nextPaths: Record<string, Record<string, unknown>> = {};
		let hasPaths = false;
		for (const [path, frames] of Object.entries(paths)) {
			const nextFrames: Record<string, unknown> = {};
			for (const [frame, value] of Object.entries(frames)) {
				nextFrames[frame] = cloneTrackValue(value);
			}
			if (Object.keys(nextFrames).length > 0) {
				nextPaths[path] = nextFrames;
				hasPaths = true;
			}
		}
		if (hasPaths) next[targetId] = nextPaths;
	}
	return Object.keys(next).length > 0 ? next : undefined;
}

function cloneTrackValue(value: unknown): unknown {
	if (Array.isArray(value)) return value.map((item) => cloneTrackValue(item));
	if (isTexture3d(value)) return { ...value, pixels: value.pixels };
	return value;
}

export function cloneScene3d(scene: Scene3DData): Scene3DData {
	return {
		camera: {
			...scene.camera,
			position: [...scene.camera.position] as Vec3,
			rotation: [...scene.camera.rotation] as Vec3,
		},
		environment: { ...scene.environment },
		objects: scene.objects.map((object) => cloneObject3d(object)),
		...(scene.tracks ? { tracks: cloneTracks(scene.tracks) } : {}),
	};
}

export function isTexture3d(value: unknown): value is Texture3D {
	return (
		!!value &&
		typeof value === "object" &&
		(value as Texture3D).pixels instanceof Uint32Array &&
		typeof (value as Texture3D).width === "number" &&
		typeof (value as Texture3D).height === "number"
	);
}

/* -------------------------------------------------------------------------- */
/* Property paths                                                             */
/* -------------------------------------------------------------------------- */

const MATERIAL_PATHS: Record<string, keyof Material3D> = {
	albedo_color: "albedoColor",
	albedo_texture: "albedoTexture",
	metallic: "metallic",
	metallic_specular: "metallicSpecular",
	roughness: "roughness",
	emission_enabled: "emissionEnabled",
	emission: "emission",
	emission_energy_multiplier: "emissionEnergy",
	rim_enabled: "rimEnabled",
	rim: "rim",
	rim_tint: "rimTint",
	transparency: "transparency",
	shading_mode: "shadingMode",
	cull_mode: "cullMode",
	disable_ambient_light: "disableAmbientLight",
	billboard_mode: "billboardMode",
	no_depth_test: "noDepthTest",
	texture_filter: "textureFilter",
	clearcoat_enabled: "clearcoatEnabled",
	clearcoat: "clearcoat",
	clearcoat_roughness: "clearcoatRoughness",
	backlight_enabled: "backlightEnabled",
	backlight: "backlight",
};

export const MATERIAL_PROPERTY_LABELS: Record<string, string> = {
	albedo_color: "Albedo color",
	albedo_texture: "Albedo texture",
	metallic: "Metallic",
	metallic_specular: "Metallic specular",
	roughness: "Roughness",
	emission_enabled: "Emission",
	emission: "Emission color",
	emission_energy_multiplier: "Emission energy",
	rim_enabled: "Rim",
	rim: "Rim amount",
	rim_tint: "Rim tint",
	transparency: "Transparency",
	shading_mode: "Shading mode",
	cull_mode: "Cull mode",
	disable_ambient_light: "Disable ambient light",
	billboard_mode: "Billboard",
	no_depth_test: "No depth test",
	texture_filter: "Texture filter",
	clearcoat_enabled: "Clearcoat",
	clearcoat: "Clearcoat amount",
	clearcoat_roughness: "Clearcoat roughness",
	backlight_enabled: "Backlight",
	backlight: "Backlight color",
};

export const TRANSPARENCY_OPTIONS: { id: MaterialTransparency3D; label: string }[] = [
	{ id: "disabled", label: "Disabled" },
	{ id: "alpha", label: "Alpha" },
	{ id: "alpha_depth_prepass", label: "Alpha depth pre-pass" },
	{ id: "alpha_hash", label: "Alpha hash" },
	{ id: "depth_prepass", label: "Depth pre-pass" },
];

export const SHADING_OPTIONS: { id: MaterialShading3D; label: string }[] = [
	{ id: "unshaded", label: "Unshaded" },
	{ id: "per-pixel", label: "Per-pixel" },
	{ id: "per-vertex", label: "Per-vertex" },
];

export const CULL_OPTIONS: { id: MaterialCull3D; label: string }[] = [
	{ id: "back", label: "Back" },
	{ id: "front", label: "Front" },
	{ id: "disabled", label: "Disabled" },
];

export const BILLBOARD_OPTIONS: { id: MaterialBillboard3D; label: string }[] = [
	{ id: "disabled", label: "Disabled" },
	{ id: "enabled", label: "Enabled" },
	{ id: "fixed-y", label: "Fixed Y" },
];

export const TEXTURE_FILTER_OPTIONS: {
	id: MaterialTextureFilter3D;
	label: string;
}[] = [
	{ id: "nearest", label: "Nearest" },
	{ id: "linear", label: "Linear" },
];

export const SKY_MODE_OPTIONS: { id: LightSkyMode3D; label: string }[] = [
	{ id: "light-and-sky", label: "Light and sky" },
	{ id: "sky-only", label: "Sky only" },
	{ id: "light-only", label: "Light only" },
];

export const CAMERA_PROJECTION_OPTIONS: {
	id: CameraProjection3D;
	label: string;
}[] = [
	{ id: "perspective", label: "Perspective" },
	{ id: "orthogonal", label: "Orthogonal" },
];

export const AMBIENT_SOURCE_OPTIONS: { id: AmbientSource3D; label: string }[] = [
	{ id: "bg", label: "Background" },
	{ id: "disabled", label: "Disabled" },
	{ id: "color", label: "Color" },
	{ id: "sky", label: "Sky" },
];

export const TONEMAP_OPTIONS: { id: TonemapMode3D; label: string }[] = [
	{ id: "linear", label: "Linear" },
	{ id: "reinhard", label: "Reinhard" },
	{ id: "filmic", label: "Filmic" },
	{ id: "aces", label: "ACES" },
];

const HEX_COLOR_RE = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i;

/** Normalizes `#rrggbb`/`#rrggbbaa` colors, optionally preserving/forcing alpha. */
export function normalizeColor3d(
	value: unknown,
	fallback = "#ffffff",
	withAlpha = false,
): string {
	if (typeof value === "string") {
		const match = value.trim().match(HEX_COLOR_RE);
		if (match) {
			const rgb = match[1]!.toLowerCase();
			const alpha = match[2];
			if (withAlpha) return `#${rgb}${alpha ? alpha.toLowerCase() : "ff"}`;
			return `#${rgb}`;
		}
	}
	if (withAlpha && !/^#[0-9a-f]{8}$/i.test(fallback)) {
		return `${fallback.slice(0, 7)}ff`;
	}
	return fallback;
}

function setMaterialProperty(
	material: Material3D,
	prop: string,
	value: unknown,
): boolean {
	const key = MATERIAL_PATHS[prop];
	if (!key) return false;
	switch (prop) {
		case "albedo_color":
			material.albedoColor = normalizeColor3d(value, material.albedoColor, true);
			return true;
		case "albedo_texture":
			if (value === null || value === undefined) {
				delete material.albedoTexture;
				return true;
			}
			if (isTexture3d(value)) {
				material.albedoTexture = value;
				return true;
			}
			return false;
		case "metallic":
		case "metallic_specular":
		case "roughness":
		case "rim":
		case "rim_tint":
			if (!Number.isFinite(Number(value))) return false;
			(material[key] as number) = clampNumber(Number(value), 0, 1);
			return true;
		case "emission_energy_multiplier":
			if (!Number.isFinite(Number(value))) return false;
			material.emissionEnergy = clampNumber(Number(value), 0, 16);
			return true;
		case "clearcoat":
		case "clearcoat_roughness":
			if (!Number.isFinite(Number(value))) return false;
			if (prop === "clearcoat") material.clearcoat = clampNumber(Number(value), 0, 1);
			else material.clearcoatRoughness = clampNumber(Number(value), 0, 1);
			return true;
		case "backlight":
			material.backlight = normalizeColor3d(value, material.backlight, false);
			return true;
		case "texture_filter":
			if (value === "nearest" || value === "linear") {
				material.textureFilter = value;
				return true;
			}
			return false;
		case "emission_enabled":
		case "rim_enabled":
		case "disable_ambient_light":
		case "no_depth_test":
		case "clearcoat_enabled":
		case "backlight_enabled":
			(material[key] as boolean) = value === true;
			return true;
		case "emission":
			material.emission = normalizeColor3d(value, material.emission, false);
			return true;
		case "transparency":
			if (
				value === "disabled" ||
				value === "alpha" ||
				value === "alpha_depth_prepass" ||
				value === "alpha_hash" ||
				value === "depth_prepass"
			) {
				material.transparency = value;
				return true;
			}
			return false;
		case "shading_mode":
			if (
				value === "unshaded" ||
				value === "per-pixel" ||
				value === "per-vertex"
			) {
				material.shadingMode = value;
				return true;
			}
			return false;
		case "cull_mode":
			if (value === "back" || value === "front" || value === "disabled") {
				material.cullMode = value;
				return true;
			}
			return false;
		case "billboard_mode":
			if (
				value === "disabled" ||
				value === "enabled" ||
				value === "fixed-y"
			) {
				material.billboardMode = value;
				return true;
			}
			return false;
	}
	return false;
}

function getMaterialPropertyValue(material: Material3D | undefined, prop: string): unknown {
	if (!material) return undefined;
	const key = MATERIAL_PATHS[prop];
	if (!key) return undefined;
	return material[key];
}

function objectMaterialAt(
	object: SceneObject3D,
	path: string,
): { material: Material3D; prop: string; surfaceIndex: number | null } | null {
	if (path.startsWith("mesh:material:")) {
		const prop = path.slice("mesh:material:".length);
		if (object.material && prop in MATERIAL_PATHS) {
			return { material: object.material, prop, surfaceIndex: null };
		}
		return null;
	}
	const surfaceMatch = path.match(/^mesh:surface_(\d+)\/material:(.+)$/);
	if (surfaceMatch) {
		const index = Number(surfaceMatch[1]);
		const prop = surfaceMatch[2]!;
		const surface = object.surfaces?.[index];
		if (surface && prop in MATERIAL_PATHS) {
			return { material: surface.material, prop, surfaceIndex: index };
		}
	}
	return null;
}

const MESH_PARAM_MAP: Record<string, keyof PrimitiveParams3D> = {
	size: "size",
	radius: "radius",
	height: "height",
	radial_segments: "radialSegments",
	rings: "rings",
	is_hemisphere: "isHemisphere",
	top_radius: "topRadius",
	bottom_radius: "bottomRadius",
	cap_top: "capTop",
	cap_bottom: "capBottom",
	left_to_right: "leftToRight",
	inner_radius: "innerRadius",
	outer_radius: "outerRadius",
	ring_segments: "ringSegments",
	center_offset: "centerOffset",
	orientation: "orientation",
	text: "text",
	font: "font",
	font_size: "fontSize",
	pixel_size: "pixelSize",
	depth: "depth",
	line_spacing: "lineSpacing",
	horizontal_alignment: "horizontalAlignment",
	vertical_alignment: "verticalAlignment",
};

const MESH_PARAM_LABELS: Record<string, string> = {
	size: "Size",
	radius: "Radius",
	height: "Height",
	radial_segments: "Radial segments",
	rings: "Rings",
	is_hemisphere: "Hemisphere",
	top_radius: "Top radius",
	bottom_radius: "Bottom radius",
	cap_top: "Cap top",
	cap_bottom: "Cap bottom",
	left_to_right: "Left to right",
	inner_radius: "Inner radius",
	outer_radius: "Outer radius",
	ring_segments: "Ring segments",
	center_offset: "Center offset",
	orientation: "Orientation",
	text: "Text",
	font: "Font",
	font_size: "Font size",
	pixel_size: "Pixel size",
	depth: "Depth",
	line_spacing: "Line spacing",
	horizontal_alignment: "Horizontal alignment",
	vertical_alignment: "Vertical alignment",
};

export interface ObjectPropertyDescriptor {
	path: string;
	label: string;
	kind: "number" | "integer" | "boolean" | "string" | "color" | "color-alpha" | "vec2" | "vec3" | "texture" | "select" | "textarea" | "font";
	step?: number;
	min?: number;
	max?: number;
	options?: { id: string; label: string }[];
	/** Unit suffix shown in the UI (for example degrees). */
	unit?: string;
}

function numberDesc(
	path: string,
	label: string,
	step = 0.01,
	min?: number,
	max?: number,
	integer = false,
): ObjectPropertyDescriptor {
	return {
		path,
		label,
		kind: integer ? "integer" : "number",
		step: integer ? 1 : step,
		...(min !== undefined ? { min } : {}),
		...(max !== undefined ? { max } : {}),
	};
}

function vec3Desc(path: string, label: string, step = 0.01): ObjectPropertyDescriptor {
	return { path, label, kind: "vec3", step };
}

function selectDesc(
	path: string,
	label: string,
	options: { id: string; label: string }[],
): ObjectPropertyDescriptor {
	return { path, label, kind: "select", options };
}

function boolDesc(path: string, label: string): ObjectPropertyDescriptor {
	return { path, label, kind: "boolean" };
}

function materialDescriptors(prefix: string): ObjectPropertyDescriptor[] {
	return [
		{ path: `${prefix}albedo_color`, label: "Albedo color", kind: "color-alpha" },
		{ path: `${prefix}albedo_texture`, label: "Albedo texture", kind: "texture" },
		numberDesc(`${prefix}metallic`, "Metallic", 0.01, 0, 1),
		numberDesc(`${prefix}metallic_specular`, "Metallic specular", 0.01, 0, 1),
		numberDesc(`${prefix}roughness`, "Roughness", 0.01, 0, 1),
		boolDesc(`${prefix}emission_enabled`, "Emission"),
		{ path: `${prefix}emission`, label: "Emission color", kind: "color" },
		numberDesc(`${prefix}emission_energy_multiplier`, "Emission energy", 0.05, 0, 16),
		boolDesc(`${prefix}rim_enabled`, "Rim"),
		numberDesc(`${prefix}rim`, "Rim amount", 0.01, 0, 1),
		numberDesc(`${prefix}rim_tint`, "Rim tint", 0.01, 0, 1),
		selectDesc(`${prefix}transparency`, "Transparency", TRANSPARENCY_OPTIONS),
		selectDesc(`${prefix}shading_mode`, "Shading mode", SHADING_OPTIONS),
		selectDesc(`${prefix}cull_mode`, "Cull mode", CULL_OPTIONS),
		selectDesc(`${prefix}billboard_mode`, "Billboard", BILLBOARD_OPTIONS),
		selectDesc(`${prefix}texture_filter`, "Texture filter", TEXTURE_FILTER_OPTIONS),
		boolDesc(`${prefix}disable_ambient_light`, "Disable ambient light"),
		boolDesc(`${prefix}no_depth_test`, "No depth test"),
		boolDesc(`${prefix}clearcoat_enabled`, "Clearcoat"),
		numberDesc(`${prefix}clearcoat`, "Clearcoat amount", 0.01, 0, 1),
		numberDesc(`${prefix}clearcoat_roughness`, "Clearcoat roughness", 0.01, 0, 1),
		boolDesc(`${prefix}backlight_enabled`, "Backlight"),
		{ path: `${prefix}backlight`, label: "Backlight color", kind: "color" },
	];
}

const COMMON_OBJECT_DESCRIPTORS: ObjectPropertyDescriptor[] = [
	{ path: "name", label: "Name", kind: "string" },
	vec3Desc("position", "Position"),
	vec3Desc("rotation", "Rotation", 1),
	vec3Desc("scale", "Scale", 0.01),
	boolDesc("visible", "Visible"),
];

const LIGHT_DESCRIPTORS: ObjectPropertyDescriptor[] = [
	{ path: "light_color", label: "Light color", kind: "color" },
	numberDesc("light_energy", "Energy", 0.05, 0, 16),
	numberDesc("light_specular", "Specular", 0.01, 0, 1),
	numberDesc("light_indirect_energy", "Indirect energy", 0.05, 0, 16),
	boolDesc("shadow_enabled", "Shadows"),
	numberDesc("shadow_opacity", "Shadow opacity", 0.01, 0, 1),
	numberDesc("shadow_blur", "Shadow blur", 0.1, 0, 32),
	numberDesc("shadow_bias", "Shadow bias", 0.01, 0, 16),
];

/** Ordered property descriptors for the 3D Objects properties panel. */
export function objectPropertyDescriptors(object: SceneObject3D): ObjectPropertyDescriptor[] {
	const descriptors: ObjectPropertyDescriptor[] = COMMON_OBJECT_DESCRIPTORS.map(
		(entry) => ({ ...entry }),
	);
	if (isLightType(object.type)) {
		descriptors.push(...LIGHT_DESCRIPTORS.map((entry) => ({ ...entry })));
		if (object.type === "directional-light") {
			descriptors.push(
				selectDesc("sky_mode", "Sky mode", SKY_MODE_OPTIONS),
			);
		} else if (object.type === "omni-light") {
			descriptors.push(
				numberDesc("omni_range", "Range", 0.05, 0.01, 1000),
				numberDesc("omni_attenuation", "Attenuation", 0.05, 0, 16),
			);
		} else if (object.type === "spot-light") {
			descriptors.push(
				numberDesc("spot_range", "Range", 0.05, 0.01, 1000),
				numberDesc("spot_attenuation", "Attenuation", 0.05, 0, 16),
				numberDesc("spot_angle", "Angle", 0.5, 1, 180),
				numberDesc("spot_angle_attenuation", "Angle attenuation", 0.05, 0, 16),
			);
		}
		return descriptors;
	}

	switch (object.type) {
		case "box":
		case "prism":
			descriptors.push({ path: "mesh:size", label: "Size", kind: "vec3", step: 0.01 });
			if (object.type === "prism") {
				descriptors.push(numberDesc("mesh:left_to_right", "Left to right", 0.01, 0, 1));
			}
			break;
		case "sphere":
			descriptors.push(
				numberDesc("mesh:radius", "Radius", 0.01, 0.001, 1000),
				numberDesc("mesh:height", "Height", 0.01, 0.001, 1000),
				numberDesc("mesh:radial_segments", "Radial segments", 1, 3, 256, true),
				numberDesc("mesh:rings", "Rings", 1, 2, 128, true),
				boolDesc("mesh:is_hemisphere", "Hemisphere"),
			);
			break;
		case "capsule":
			descriptors.push(
				numberDesc("mesh:radius", "Radius", 0.01, 0.001, 1000),
				numberDesc("mesh:height", "Height", 0.01, 0.001, 1000),
				numberDesc("mesh:radial_segments", "Radial segments", 1, 3, 256, true),
				numberDesc("mesh:rings", "Rings", 1, 2, 128, true),
			);
			break;
		case "cylinder":
			descriptors.push(
				numberDesc("mesh:top_radius", "Top radius", 0.01, 0, 1000),
				numberDesc("mesh:bottom_radius", "Bottom radius", 0.01, 0, 1000),
				numberDesc("mesh:height", "Height", 0.01, 0.001, 1000),
				numberDesc("mesh:radial_segments", "Radial segments", 1, 3, 256, true),
				numberDesc("mesh:rings", "Rings", 1, 1, 128, true),
				boolDesc("mesh:cap_top", "Cap top"),
				boolDesc("mesh:cap_bottom", "Cap bottom"),
			);
			break;
		case "torus":
			descriptors.push(
				numberDesc("mesh:inner_radius", "Inner radius", 0.01, 0, 1000),
				numberDesc("mesh:outer_radius", "Outer radius", 0.01, 0.001, 1000),
				numberDesc("mesh:rings", "Rings", 1, 3, 256, true),
				numberDesc("mesh:ring_segments", "Ring segments", 1, 3, 256, true),
			);
			break;
		case "plane":
			descriptors.push(
				{ path: "mesh:size", label: "Size", kind: "vec2", step: 0.01 },
				vec3Desc("mesh:center_offset", "Center offset"),
				selectDesc("mesh:orientation", "Orientation", [
					{ id: "x", label: "X" },
					{ id: "y", label: "Y" },
					{ id: "z", label: "Z" },
				]),
			);
			break;
		case "text":
			descriptors.push(
				{ path: "mesh:text", label: "Text", kind: "textarea" },
				{ path: "mesh:font", label: "Font", kind: "font" },
				numberDesc("mesh:font_size", "Font size", 1, 4, 512, true),
				numberDesc("mesh:pixel_size", "Pixel size", 0.001, 0.0001, 1),
				numberDesc("mesh:depth", "Depth", 0.01, 0, 100),
				numberDesc("mesh:line_spacing", "Line spacing", 0.5, -200, 200),
				selectDesc("mesh:horizontal_alignment", "Horizontal alignment", [
					{ id: "left", label: "Left" },
					{ id: "center", label: "Center" },
					{ id: "right", label: "Right" },
				]),
				selectDesc("mesh:vertical_alignment", "Vertical alignment", [
					{ id: "top", label: "Top" },
					{ id: "center", label: "Center" },
					{ id: "bottom", label: "Bottom" },
				]),
			);
			break;
	}
	if (object.type === "mesh") {
		const surfaces = object.surfaces ?? [];
		surfaces.forEach((_, index) => {
			const label =
				surfaces.length > 1 ? `Surface ${index + 1} material` : "Material";
			for (const descriptor of materialDescriptors(
				`mesh:surface_${index}/material:`,
			)) {
				descriptors.push({
					...descriptor,
					label: `${label} · ${descriptor.label}`,
				});
			}
		});
	} else {
		for (const descriptor of materialDescriptors("mesh:material:")) {
			descriptors.push(descriptor);
		}
	}
	return descriptors;
}

export const CAMERA_PROPERTY_DESCRIPTORS: ObjectPropertyDescriptor[] = [
	vec3Desc("position", "Position"),
	vec3Desc("rotation", "Rotation", 1),
	numberDesc("fov", "Field of view", 1, 1, 179),
	numberDesc("near", "Near", 0.01, 0.001, 1000),
	numberDesc("far", "Far", 1, 1, 100000),
	selectDesc("projection", "Projection", CAMERA_PROJECTION_OPTIONS),
	numberDesc("size", "Orthogonal size", 0.05, 0.01, 10000),
	numberDesc("h_offset", "Horizontal offset", 0.01, -1000, 1000),
	numberDesc("v_offset", "Vertical offset", 0.01, -1000, 1000),
];

export const ENVIRONMENT_PROPERTY_DESCRIPTORS: ObjectPropertyDescriptor[] = [
	selectDesc("ambient_light_source", "Ambient source", AMBIENT_SOURCE_OPTIONS),
	{ path: "ambient_light_color", label: "Ambient color", kind: "color" },
	numberDesc("ambient_light_energy", "Ambient energy", 0.05, 0, 16),
	numberDesc("ambient_light_sky_contribution", "Sky contribution", 0.01, 0, 1),
	selectDesc("tonemap_mode", "Tonemap mode", TONEMAP_OPTIONS),
	numberDesc("tonemap_exposure", "Exposure", 0.05, 0, 16),
	numberDesc("tonemap_white", "White", 0.05, 0.01, 16),
	boolDesc("adjustment_enabled", "Adjustments"),
	numberDesc("adjustment_brightness", "Brightness", 0.01, 0, 2),
	numberDesc("adjustment_contrast", "Contrast", 0.01, 0, 2),
	numberDesc("adjustment_saturation", "Saturation", 0.01, 0, 2),
];

/** All property paths that can be keyed for a target. */
export function targetPropertyDescriptors(
	scene: Scene3DData,
	targetId: string,
): ObjectPropertyDescriptor[] {
	if (targetId === "camera") return CAMERA_PROPERTY_DESCRIPTORS;
	if (targetId === "environment") return ENVIRONMENT_PROPERTY_DESCRIPTORS;
	const object = scene.objects.find((entry) => entry.id === targetId);
	return object ? objectPropertyDescriptors(object) : [];
}

/* -------------------------------------------------------------------------- */
/* Base get/set                                                               */
/* -------------------------------------------------------------------------- */

const CAMERA_PATHS: Record<string, keyof Camera3DData> = {
	position: "position",
	rotation: "rotation",
	fov: "fov",
	near: "near",
	far: "far",
	projection: "projection",
	size: "size",
	h_offset: "hOffset",
	v_offset: "vOffset",
};

const ENVIRONMENT_PATHS: Record<string, keyof Environment3DData> = {
	ambient_light_source: "ambientSource",
	ambient_light_color: "ambientColor",
	ambient_light_energy: "ambientEnergy",
	ambient_light_sky_contribution: "ambientSkyContribution",
	tonemap_mode: "tonemapMode",
	tonemap_exposure: "tonemapExposure",
	tonemap_white: "tonemapWhite",
	adjustment_enabled: "adjustmentEnabled",
	adjustment_brightness: "adjustmentBrightness",
	adjustment_contrast: "adjustmentContrast",
	adjustment_saturation: "adjustmentSaturation",
};

export function getCameraProperty(camera: Camera3DData, path: string): unknown {
	const key = CAMERA_PATHS[path];
	return key ? camera[key] : undefined;
}

export function setCameraProperty(
	camera: Camera3DData,
	path: string,
	value: unknown,
): boolean {
	switch (path) {
		case "position":
		case "rotation":
			(camera[path] as Vec3) = vec3(value, camera[path]);
			return true;
		case "fov":
			if (!Number.isFinite(Number(value))) return false;
			camera.fov = clampNumber(Number(value), 1, 179);
			return true;
		case "near":
			if (!Number.isFinite(Number(value))) return false;
			camera.near = clampNumber(Number(value), 0.001, 1000);
			return true;
		case "far":
			if (!Number.isFinite(Number(value))) return false;
			camera.far = clampNumber(Number(value), camera.near + 0.001, 100000);
			return true;
		case "projection":
			if (value === "perspective" || value === "orthogonal") {
				camera.projection = value;
				return true;
			}
			return false;
		case "size":
			if (!Number.isFinite(Number(value))) return false;
			camera.size = clampNumber(Number(value), 0.01, 10000);
			return true;
		case "h_offset":
		case "v_offset":
			if (!Number.isFinite(Number(value))) return false;
			(path === "h_offset"
				? (camera.hOffset = clampNumber(Number(value), -1000, 1000))
				: (camera.vOffset = clampNumber(Number(value), -1000, 1000)));
			return true;
	}
	return false;
}

export function getEnvironmentProperty(
	environment: Environment3DData,
	path: string,
): unknown {
	const key = ENVIRONMENT_PATHS[path];
	return key ? environment[key] : undefined;
}

export function setEnvironmentProperty(
	environment: Environment3DData,
	path: string,
	value: unknown,
): boolean {
	switch (path) {
		case "ambient_light_source":
			if (
				value === "bg" ||
				value === "disabled" ||
				value === "color" ||
				value === "sky"
			) {
				environment.ambientSource = value;
				return true;
			}
			return false;
		case "ambient_light_color":
			environment.ambientColor = normalizeColor3d(
				value,
				environment.ambientColor,
			);
			return true;
		case "ambient_light_energy":
		case "ambient_light_sky_contribution":
		case "tonemap_exposure":
		case "tonemap_white":
		case "adjustment_brightness":
		case "adjustment_contrast":
		case "adjustment_saturation": {
			if (!Number.isFinite(Number(value))) return false;
			const key = ENVIRONMENT_PATHS[path]!;
			const number = Number(value);
			if (path === "tonemap_white") {
				environment.tonemapWhite = clampNumber(number, 0.01, 16);
			} else if (
				path === "adjustment_brightness" ||
				path === "adjustment_contrast" ||
				path === "adjustment_saturation"
			) {
				(environment[key] as number) = clampNumber(number, 0, 2);
			} else {
				(environment[key] as number) = clampNumber(number, 0, 16);
			}
			return true;
		}
		case "tonemap_mode":
			if (
				value === "linear" ||
				value === "reinhard" ||
				value === "filmic" ||
				value === "aces"
			) {
				environment.tonemapMode = value;
				return true;
			}
			return false;
		case "adjustment_enabled":
			environment.adjustmentEnabled = value === true;
			return true;
	}
	return false;
}

function setMeshParam(
	object: SceneObject3D,
	param: string,
	value: unknown,
): boolean {
	if (param === "font" || param === "text") {
		if (typeof value !== "string") return false;
		if (param === "text") object.params.text = value.slice(0, 4096);
		else object.params.font = value.slice(0, 120) || "Pixel Spell m5x7";
		return true;
	}
	if (param === "orientation") {
		if (value === "x" || value === "y" || value === "z") {
			object.params.orientation = value;
			return true;
		}
		return false;
	}
	if (param === "horizontal_alignment") {
		if (value === "left" || value === "center" || value === "right") {
			object.params.horizontalAlignment = value;
			return true;
		}
		return false;
	}
	if (param === "vertical_alignment") {
		if (value === "top" || value === "center" || value === "bottom") {
			object.params.verticalAlignment = value;
			return true;
		}
		return false;
	}
	if (param === "size") {
		if (object.type === "plane") {
			const next = vec2(value, object.params.planeSize ?? [2, 2]);
			object.params.planeSize = [
				clampNumber(Math.abs(next[0]), 0.001, 10000),
				clampNumber(Math.abs(next[1]), 0.001, 10000),
			];
			return true;
		}
		const next = vec3(value, object.params.size ?? [1, 1, 1]);
		object.params.size = next.map((n) => clampNumber(n, 0.001, 10000)) as Vec3;
		return true;
	}
	if (param === "center_offset") {
		object.params.centerOffset = vec3(value, object.params.centerOffset ?? [0, 0, 0]);
		return true;
	}
	if (!(param in MESH_PARAM_MAP)) return false;
	const key = MESH_PARAM_MAP[param]!;
	if (
		param === "is_hemisphere" ||
		param === "cap_top" ||
		param === "cap_bottom"
	) {
		(object.params[key] as boolean) = value === true;
		return true;
	}
	if (!Number.isFinite(Number(value))) return false;
	const number = Number(value);
	switch (param) {
		case "radial_segments":
		case "rings":
		case "ring_segments":
			(object.params[key] as number) = clampNumber(Math.round(number), 1, 512);
			return true;
		case "font_size":
			(object.params[key] as number) = clampNumber(Math.round(number), 1, 512);
			return true;
		case "pixel_size":
			(object.params[key] as number) = clampNumber(number, 0.00001, 10);
			return true;
		case "depth":
			(object.params[key] as number) = clampNumber(number, 0, 1000);
			return true;
		case "line_spacing":
			(object.params[key] as number) = clampNumber(number, -500, 500);
			return true;
		case "left_to_right":
			(object.params[key] as number) = clampNumber(number, 0, 1);
			return true;
		case "radius":
		case "height":
		case "inner_radius":
		case "outer_radius":
			(object.params[key] as number) = clampNumber(number, 0.001, 10000);
			return true;
		case "top_radius":
		case "bottom_radius":
			(object.params[key] as number) = clampNumber(number, 0, 10000);
			return true;
	}
	return false;
}

function getMeshParam(object: SceneObject3D, param: string): unknown {
	if (param === "size") {
		return object.type === "plane"
			? [...(object.params.planeSize ?? [2, 2])]
			: [...(object.params.size ?? [1, 1, 1])];
	}
	const key = MESH_PARAM_MAP[param];
	return key ? object.params[key] : undefined;
}

/** Reads a base (non-animated) object property by its path. */
export function getObjectProperty(object: SceneObject3D, path: string): unknown {
	switch (path) {
		case "name":
			return object.name;
		case "visible":
			return object.visible;
		case "position":
		case "rotation":
		case "scale":
			return [...object[path]];
	}
	const materialInfo = objectMaterialAt(object, path);
	if (materialInfo) {
		return getMaterialPropertyValue(materialInfo.material, materialInfo.prop);
	}
	if (path.startsWith("mesh:")) {
		return getMeshParam(object, path.slice("mesh:".length));
	}
	switch (path) {
		case "light_color":
			return object.lightColor ?? "#ffffff";
		case "light_energy":
			return object.lightEnergy ?? 1;
		case "light_specular":
			return object.lightSpecular ?? 0.5;
		case "light_indirect_energy":
			return object.lightIndirectEnergy ?? 1;
		case "shadow_enabled":
			return object.shadowEnabled === true;
		case "shadow_opacity":
			return object.shadowOpacity ?? 1;
		case "shadow_blur":
			return object.shadowBlur ?? 1;
		case "shadow_bias":
			return object.shadowBias ?? 0.1;
		case "sky_mode":
			return object.skyMode ?? "light-and-sky";
		case "omni_range":
			return object.omniRange ?? 1;
		case "omni_attenuation":
			return object.omniAttenuation ?? 1;
		case "spot_range":
			return object.spotRange ?? 5;
		case "spot_attenuation":
			return object.spotAttenuation ?? 1;
		case "spot_angle":
			return object.spotAngle ?? 45;
		case "spot_angle_attenuation":
			return object.spotAngleAttenuation ?? 1;
	}
	return undefined;
}

/** Writes a base object property. Returns false when the path/value is invalid. */
export function setObjectProperty(
	object: SceneObject3D,
	path: string,
	value: unknown,
): boolean {
	switch (path) {
		case "name":
			if (typeof value !== "string") return false;
			object.name = value.trim().slice(0, 60) || object.name;
			return true;
		case "visible":
			object.visible = value === true;
			return true;
		case "position":
			object.position = vec3(value, object.position);
			return true;
		case "rotation":
			object.rotation = vec3(value, object.rotation);
			return true;
		case "scale":
			object.scale = vec3(value, object.scale);
			return true;
	}
	const materialInfo = objectMaterialAt(object, path);
	if (materialInfo) {
		return setMaterialProperty(materialInfo.material, materialInfo.prop, value);
	}
	if (path.startsWith("mesh:")) {
		return setMeshParam(object, path.slice("mesh:".length), value);
	}
	switch (path) {
		case "light_color":
			object.lightColor = normalizeColor3d(value, object.lightColor ?? "#ffffff");
			return true;
		case "light_energy":
		case "light_indirect_energy":
			if (!Number.isFinite(Number(value))) return false;
			if (path === "light_energy") object.lightEnergy = clampNumber(Number(value), 0, 16);
			else object.lightIndirectEnergy = clampNumber(Number(value), 0, 16);
			return true;
		case "light_specular":
		case "shadow_opacity":
			if (!Number.isFinite(Number(value))) return false;
			if (path === "light_specular") object.lightSpecular = clampNumber(Number(value), 0, 1);
			else object.shadowOpacity = clampNumber(Number(value), 0, 1);
			return true;
		case "shadow_blur":
			if (!Number.isFinite(Number(value))) return false;
			object.shadowBlur = clampNumber(Number(value), 0, 32);
			return true;
		case "shadow_bias":
			if (!Number.isFinite(Number(value))) return false;
			object.shadowBias = clampNumber(Number(value), 0, 16);
			return true;
		case "shadow_enabled":
			object.shadowEnabled = value === true;
			return true;
		case "sky_mode":
			if (value === "light-and-sky" || value === "sky-only" || value === "light-only") {
				object.skyMode = value;
				return true;
			}
			return false;
		case "omni_range":
		case "spot_range":
			if (!Number.isFinite(Number(value))) return false;
			if (path === "omni_range") object.omniRange = clampNumber(Number(value), 0.01, 10000);
			else object.spotRange = clampNumber(Number(value), 0.01, 10000);
			return true;
		case "omni_attenuation":
		case "spot_attenuation":
		case "spot_angle_attenuation":
			if (!Number.isFinite(Number(value))) return false;
			if (path === "omni_attenuation") object.omniAttenuation = clampNumber(Number(value), 0, 16);
			else if (path === "spot_attenuation") object.spotAttenuation = clampNumber(Number(value), 0, 16);
			else object.spotAngleAttenuation = clampNumber(Number(value), 0, 16);
			return true;
		case "spot_angle":
			if (!Number.isFinite(Number(value))) return false;
			object.spotAngle = clampNumber(Number(value), 0.1, 179.9);
			return true;
	}
	return false;
}

/** True when `path` names a readable/writable property on the target. */
export function isValidTargetProperty(
	scene: Scene3DData,
	targetId: string,
	path: string,
): boolean {
	if (targetId === "camera") return path in CAMERA_PATHS;
	if (targetId === "environment") return path in ENVIRONMENT_PATHS;
	const object = scene.objects.find((entry) => entry.id === targetId);
	if (!object) return false;
	if (path === "name" || path === "visible") return true;
	if (objectMaterialAt(object, path)) return true;
	if (path.startsWith("mesh:")) {
		const param = path.slice("mesh:".length);
		if (param === "size") return object.type === "plane" || object.type === "box" || object.type === "prism";
		if (param === "orientation") return object.type === "plane";
		if (param === "font" || param === "text") return object.type === "text";
		if (param === "center_offset") return object.type === "plane";
		if (param === "left_to_right") return object.type === "prism";
		if (param === "radius" || param === "radial_segments" || param === "rings") {
			return (
				object.type === "sphere" ||
				object.type === "capsule" ||
				object.type === "cylinder"
			);
		}
		if (param === "height") {
			return (
				object.type === "sphere" ||
				object.type === "capsule" ||
				object.type === "cylinder"
			);
		}
		if (param === "is_hemisphere") return object.type === "sphere";
		if (param === "top_radius" || param === "bottom_radius" || param === "cap_top" || param === "cap_bottom") {
			return object.type === "cylinder";
		}
		if (param === "inner_radius" || param === "outer_radius" || param === "ring_segments") {
			return object.type === "torus";
		}
		if (param === "font_size" || param === "pixel_size" || param === "depth" || param === "line_spacing" || param === "horizontal_alignment" || param === "vertical_alignment") {
			return object.type === "text";
		}
		return false;
	}
	return (
		path === "position" ||
		path === "rotation" ||
		path === "scale" ||
		path === "light_color" ||
		path === "light_energy" ||
		path === "light_specular" ||
		path === "light_indirect_energy" ||
		path === "shadow_enabled" ||
		path === "shadow_opacity" ||
		path === "shadow_blur" ||
		path === "shadow_bias" ||
		path === "sky_mode" ||
		path === "omni_range" ||
		path === "omni_attenuation" ||
		path === "spot_range" ||
		path === "spot_attenuation" ||
		path === "spot_angle" ||
		path === "spot_angle_attenuation"
	);
}

export function getTargetBaseProperty(
	scene: Scene3DData,
	targetId: string,
	path: string,
): unknown {
	if (targetId === "camera") return getCameraProperty(scene.camera, path);
	if (targetId === "environment") return getEnvironmentProperty(scene.environment, path);
	const object = scene.objects.find((entry) => entry.id === targetId);
	return object ? getObjectProperty(object, path) : undefined;
}

export function setSceneBaseProperty(
	scene: Scene3DData,
	targetId: string,
	path: string,
	value: unknown,
): boolean {
	if (targetId === "camera") return setCameraProperty(scene.camera, path, value);
	if (targetId === "environment") return setEnvironmentProperty(scene.environment, path, value);
	const object = scene.objects.find((entry) => entry.id === targetId);
	return object ? setObjectProperty(object, path, value) : false;
}

/* -------------------------------------------------------------------------- */
/* Per-frame property tracks                                                  */
/* -------------------------------------------------------------------------- */

export function trackFrameValue(
	scene: Scene3DData,
	targetId: string,
	path: string,
	frame: number,
): { explicit: boolean; found: boolean; value?: unknown } {
	const frames = scene.tracks?.[targetId]?.[path];
	if (!frames) return { explicit: false, found: false };
	const keys = Object.keys(frames)
		.map((key) => Number(key))
		.filter((key) => Number.isInteger(key) && key >= 0)
		.sort((a, b) => a - b);
	if (keys.length === 0) return { explicit: false, found: false };
	if (Object.prototype.hasOwnProperty.call(frames, String(frame))) {
		return { explicit: true, found: true, value: frames[String(frame)] };
	}
	// Godot value tracks hold the previous key, and before the first key they
	// hold the first key's value.
	let previous = keys[0]!;
	for (const key of keys) {
		if (key < frame) previous = key;
		else break;
	}
	return { explicit: false, found: true, value: frames[String(previous)] };
}

export function hasExplicitTrackKey(
	scene: Scene3DData,
	targetId: string,
	path: string,
	frame: number,
): boolean {
	return (
		!!scene.tracks?.[targetId]?.[path] &&
		Object.prototype.hasOwnProperty.call(
			scene.tracks[targetId]![path]!,
			String(frame),
		)
	);
}

export function hasAnyTrackKey(
	scene: Scene3DData,
	targetId: string,
	path: string,
): boolean {
	const frames = scene.tracks?.[targetId]?.[path];
	return !!frames && Object.keys(frames).length > 0;
}

export function resolveTargetProperty(
	scene: Scene3DData,
	targetId: string,
	path: string,
	frame: number,
): unknown {
	const track = trackFrameValue(scene, targetId, path, frame);
	if (track.found) return track.value;
	return getTargetBaseProperty(scene, targetId, path);
}

export function setTrackValue(
	scene: Scene3DData,
	targetId: string,
	path: string,
	frame: number,
	value: unknown,
): void {
	if (!scene.tracks) scene.tracks = {};
	const paths = (scene.tracks[targetId] ??= {});
	const frames = (paths[path] ??= {});
	frames[String(Math.max(0, Math.round(frame)))] = cloneTrackValue(value);
}

export function clearTrackValue(
	scene: Scene3DData,
	targetId: string,
	path: string,
	frame: number,
): boolean {
	const frames = scene.tracks?.[targetId]?.[path];
	if (!frames) return false;
	const key = String(Math.max(0, Math.round(frame)));
	if (!Object.prototype.hasOwnProperty.call(frames, key)) return false;
	delete frames[key];
	if (Object.keys(frames).length === 0) {
		delete scene.tracks![targetId]![path];
		if (Object.keys(scene.tracks![targetId]!).length === 0) {
			delete scene.tracks![targetId];
			if (Object.keys(scene.tracks!).length === 0) delete scene.tracks;
		}
	}
	return true;
}

export function removeTargetTracks(scene: Scene3DData, targetId: string): void {
	if (!scene.tracks?.[targetId]) return;
	delete scene.tracks[targetId];
	if (Object.keys(scene.tracks).length === 0) delete scene.tracks;
}

export function removePropertyTrack(
	scene: Scene3DData,
	targetId: string,
	path: string,
): void {
	const paths = scene.tracks?.[targetId];
	if (!paths) return;
	delete paths[path];
	if (Object.keys(paths).length === 0) delete scene.tracks![targetId];
	if (scene.tracks && Object.keys(scene.tracks).length === 0) delete scene.tracks;
}

/** Grants one object's tracks to a fresh id (used when duplicating objects). */
export function cloneTargetTracks(
	scene: Scene3DData,
	fromId: string,
	toId: string,
): void {
	const source = scene.tracks?.[fromId];
	if (!source || !scene.tracks) return;
	const cloned: Record<string, Record<string, unknown>> = {};
	for (const [path, frames] of Object.entries(source)) {
		cloned[path] = {};
		for (const [frame, value] of Object.entries(frames)) {
			cloned[path]![frame] = cloneTrackValue(value);
		}
	}
	scene.tracks[toId] = cloned;
}

/** Resolves one object with the active frame's keyed properties applied. */
export function resolveObject3d(
	scene: Scene3DData,
	object: SceneObject3D,
	frame: number,
): SceneObject3D {
	const resolved = cloneObject3d(object);
	const tracks = scene.tracks?.[object.id];
	if (tracks) {
		for (const path of Object.keys(tracks)) {
			const track = trackFrameValue(scene, object.id, path, frame);
			if (!track.found) continue;
			setObjectProperty(resolved, path, cloneTrackValue(track.value));
		}
	}
	return resolved;
}

function resolveCamera(scene: Scene3DData, frame: number): Camera3DData {
	const camera: Camera3DData = {
		...scene.camera,
		position: [...scene.camera.position] as Vec3,
		rotation: [...scene.camera.rotation] as Vec3,
	};
	const tracks = scene.tracks?.camera;
	if (tracks) {
		for (const path of Object.keys(tracks)) {
			const track = trackFrameValue(scene, "camera", path, frame);
			if (track.found) setCameraProperty(camera, path, cloneTrackValue(track.value));
		}
	}
	return camera;
}

function resolveEnvironment(
	scene: Scene3DData,
	frame: number,
): Environment3DData {
	const environment: Environment3DData = { ...scene.environment };
	const tracks = scene.tracks?.environment;
	if (tracks) {
		for (const path of Object.keys(tracks)) {
			const track = trackFrameValue(scene, "environment", path, frame);
			if (track.found) {
				setEnvironmentProperty(environment, path, cloneTrackValue(track.value));
			}
		}
	}
	return environment;
}

export function resolveScene3d(
	scene: Scene3DData,
	frame: number,
): ResolvedScene3D {
	return {
		camera: resolveCamera(scene, frame),
		environment: resolveEnvironment(scene, frame),
		objects: scene.objects.map((object) => resolveObject3d(scene, object, frame)),
	};
}

/* -------------------------------------------------------------------------- */
/* Frame remapping                                                            */
/* -------------------------------------------------------------------------- */

function remapTracks(
	scene: Scene3DData,
	mapper: (targetId: string, path: string, frame: number, value: unknown) => {
		frame: number;
		value: unknown;
	}[],
): void {
	if (!scene.tracks) return;
	const next: NonNullable<Scene3DData["tracks"]> = {};
	for (const [targetId, paths] of Object.entries(scene.tracks)) {
		for (const [path, frames] of Object.entries(paths)) {
			for (const [frameKey, value] of Object.entries(frames)) {
				const frame = Number(frameKey);
				if (!Number.isInteger(frame) || frame < 0) continue;
				for (const mapped of mapper(targetId, path, frame, value)) {
					if (mapped.frame < 0) continue;
					(((next[targetId] ??= {})[path] ??= {})[String(mapped.frame)] =
						cloneTrackValue(mapped.value));
				}
			}
		}
	}
	const cleaned: NonNullable<Scene3DData["tracks"]> = {};
	for (const [targetId, paths] of Object.entries(next)) {
		const cleanedPaths: Record<string, Record<string, unknown>> = {};
		for (const [path, frames] of Object.entries(paths)) {
			if (Object.keys(frames).length > 0) cleanedPaths[path] = frames;
		}
		if (Object.keys(cleanedPaths).length > 0) cleaned[targetId] = cleanedPaths;
	}
	if (Object.keys(cleaned).length > 0) scene.tracks = cleaned;
	else delete scene.tracks;
}

/** Maps every existing track key's frame index through `mapping[old]`. */
export function remapScene3dFrames(
	scene: Scene3DData,
	mapping: readonly (number | null)[],
): void {
	if (!scene.tracks) return;
	remapTracks(scene, (_target, _path, frame, value) => {
		const mapped = mapping[frame];
		return mapped === null || mapped === undefined
			? []
			: [{ frame: mapped, value }];
	});
}

/**
 * Shifts existing keys for an insertion at `insertAt`, then copies explicit
 * keys from `copySources[offset]` (pre-insert frame index, or null for none)
 * into each inserted frame. Without explicit keys, inserted frames hold the
 * surrounding key frames like Godot value tracks.
 */
export function shiftScene3dTracksForInsert(
	scene: Scene3DData,
	insertAt: number,
	count: number,
	copySources: readonly (number | null)[],
): void {
	const oldTracks = scene.tracks ? cloneTracks(scene.tracks) : undefined;
	remapTracks(scene, (_target, _path, frame, value) => [
		{ frame: frame < insertAt ? frame : frame + count, value },
	]);
	if (!oldTracks) return;
	for (const [targetId, paths] of Object.entries(oldTracks)) {
		for (const [path, frames] of Object.entries(paths)) {
			for (let offset = 0; offset < copySources.length; offset++) {
				const source = copySources[offset];
				if (source === null || source === undefined) continue;
				if (!Object.prototype.hasOwnProperty.call(frames, String(source))) continue;
				const value = frames[String(source)];
				(((scene.tracks ??= {})[targetId] ??= {})[path] ??= {})[
					String(insertAt + offset)
				] = cloneTrackValue(value);
			}
		}
	}
}

export function copyTrackValue(value: unknown): unknown {
	return cloneTrackValue(value);
}

/** Structural equality for scene property values (vectors, colors, textures). */
export function sceneValuesEqual(a: unknown, b: unknown): boolean {
	if (a === b) return true;
	if (isTexture3d(a) && isTexture3d(b)) {
		if (a.width !== b.width || a.height !== b.height) return false;
		if (a.pixels === b.pixels) return true;
		if (a.pixels.length !== b.pixels.length) return false;
		for (let index = 0; index < a.pixels.length; index++) {
			if (a.pixels[index] !== b.pixels[index]) return false;
		}
		return true;
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return false;
		for (let index = 0; index < a.length; index++) {
			if (!sceneValuesEqual(a[index], b[index])) return false;
		}
		return true;
	}
	if (
		a &&
		b &&
		typeof a === "object" &&
		typeof b === "object" &&
		!Array.isArray(a) &&
		!Array.isArray(b) &&
		!(a instanceof Uint32Array) &&
		!(b instanceof Uint32Array)
	) {
		const aKeys = Object.keys(a as Record<string, unknown>);
		const bKeys = Object.keys(b as Record<string, unknown>);
		if (aKeys.length !== bKeys.length) return false;
		for (const key of aKeys) {
			if (
				!sceneValuesEqual(
					(a as Record<string, unknown>)[key],
					(b as Record<string, unknown>)[key],
				)
			) {
				return false;
			}
		}
		return true;
	}
	return false;
}

/* -------------------------------------------------------------------------- */
/* Serialization                                                              */
/* -------------------------------------------------------------------------- */

function bytesToBase64(bytes: Uint8Array): string {
	let binary = "";
	const chunk = 0x8000;
	for (let offset = 0; offset < bytes.length; offset += chunk) {
		binary += String.fromCharCode(
			...bytes.subarray(offset, Math.min(bytes.length, offset + chunk)),
		);
	}
	return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array | null {
	try {
		const binary = atob(text);
		const bytes = new Uint8Array(binary.length);
		for (let index = 0; index < binary.length; index++) {
			bytes[index] = binary.charCodeAt(index);
		}
		return bytes;
	} catch {
		return null;
	}
}

export function encodeTexture3d(texture: Texture3D): {
	width: number;
	height: number;
	pixels: string;
} {
	return {
		width: texture.width,
		height: texture.height,
		pixels: bytesToBase64(
			new Uint8Array(
				texture.pixels.buffer,
				texture.pixels.byteOffset,
				texture.width * texture.height * 4,
			),
		),
	};
}

export function decodeTexture3d(
	raw: unknown,
	budget: { pixels: number },
): Texture3D | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
	const width = Math.round(Number(entry.width));
	const height = Math.round(Number(entry.height));
	if (
		!Number.isFinite(width) ||
		!Number.isFinite(height) ||
		width < 1 ||
		height < 1 ||
		width > MAX_TEXTURE3D_SIDE ||
		height > MAX_TEXTURE3D_SIDE ||
		width * height > MAX_TEXTURE3D_PIXELS
	) {
		return null;
	}
	if (budget.pixels + width * height > MAX_TOTAL_TEXTURE3D_PIXELS) return null;
	const base64 =
		typeof entry.pixels === "string"
			? entry.pixels
			: entry.pixels && typeof entry.pixels === "object" && "pixels" in entry
				? String((entry.pixels as { pixels?: unknown }).pixels ?? "")
				: "";
	// Accept textures that were already encoded in raw form as well.
	if (
		typeof entry.pixels === "string" &&
		(entry as { encoding?: unknown }).encoding === "rgba32-little"
	) {
		// Not used; kept for forward compatibility.
	}
	const bytes = base64ToBytes(base64);
	if (!bytes || bytes.length !== width * height * 4) return null;
	budget.pixels += width * height;
	const pixels = new Uint32Array(width * height);
	const target = new Uint8Array(pixels.buffer);
	target.set(bytes);
	return { width, height, pixels };
}

function serializeValue(value: unknown): unknown {
	if (isTexture3d(value)) {
		return { __type: "Texture3D", ...encodeTexture3d(value) };
	}
	if (Array.isArray(value)) return value.map((item) => serializeValue(item));
	if (value && typeof value === "object") {
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
			out[key] = serializeValue(entry);
		}
		return out;
	}
	return value;
}

function serializeObject(object: SceneObject3D): unknown {
	return serializeValue(object);
}

function serializeTracks(
	tracks: Scene3DData["tracks"],
): unknown {
	if (!tracks) return undefined;
	const out: Record<string, Record<string, Record<string, unknown>>> = {};
	for (const [targetId, paths] of Object.entries(tracks)) {
		const outPaths: Record<string, Record<string, unknown>> = {};
		for (const [path, frames] of Object.entries(paths)) {
			const outFrames: Record<string, unknown> = {};
			for (const [frame, value] of Object.entries(frames)) {
				outFrames[frame] = serializeValue(value);
			}
			outPaths[path] = outFrames;
		}
		out[targetId] = outPaths;
	}
	return out;
}

/** Converts a scene to JSON-safe data (texture buffers become base64). */
export function serializeScene3d(scene: Scene3DData): unknown {
	return {
		camera: serializeValue(scene.camera),
		environment: serializeValue(scene.environment),
		objects: scene.objects.map((object) => serializeObject(object)),
		...(scene.tracks ? { tracks: serializeTracks(scene.tracks) } : {}),
	};
}

function parseValue(raw: unknown, budget: { pixels: number }): unknown {
	if (Array.isArray(raw)) return raw.map((item) => parseValue(item, budget));
	if (raw && typeof raw === "object") {
		const entry = raw as Record<string, unknown>;
		if (entry.__type === "Texture3D") {
			const texture = decodeTexture3d(entry, budget);
			return texture ?? undefined;
		}
		const out: Record<string, unknown> = {};
		for (const [key, value] of Object.entries(entry)) {
			const parsed = parseValue(value, budget);
			if (parsed !== undefined) out[key] = parsed;
		}
		return out;
	}
	return raw;
}

function parseMaterial(raw: unknown, budget: { pixels: number }): Material3D {
	const material = createDefaultMaterial();
	if (!raw || typeof raw !== "object") return material;
	const entry = raw as Record<string, unknown>;
	setMaterialProperty(material, "albedo_color", entry.albedoColor);
	setMaterialProperty(material, "metallic", entry.metallic);
	setMaterialProperty(material, "metallic_specular", entry.metallicSpecular);
	setMaterialProperty(material, "roughness", entry.roughness);
	setMaterialProperty(material, "emission_enabled", entry.emissionEnabled);
	setMaterialProperty(material, "emission", entry.emission);
	setMaterialProperty(material, "emission_energy_multiplier", entry.emissionEnergy);
	setMaterialProperty(material, "rim_enabled", entry.rimEnabled);
	setMaterialProperty(material, "rim", entry.rim);
	setMaterialProperty(material, "rim_tint", entry.rimTint);
	setMaterialProperty(material, "transparency", entry.transparency);
	setMaterialProperty(material, "shading_mode", entry.shadingMode);
	setMaterialProperty(material, "cull_mode", entry.cullMode);
	setMaterialProperty(material, "disable_ambient_light", entry.disableAmbientLight);
	setMaterialProperty(material, "billboard_mode", entry.billboardMode);
	setMaterialProperty(material, "no_depth_test", entry.noDepthTest);
	setMaterialProperty(material, "texture_filter", entry.textureFilter);
	setMaterialProperty(material, "clearcoat_enabled", entry.clearcoatEnabled);
	setMaterialProperty(material, "clearcoat", entry.clearcoat);
	setMaterialProperty(material, "clearcoat_roughness", entry.clearcoatRoughness);
	setMaterialProperty(material, "backlight_enabled", entry.backlightEnabled);
	setMaterialProperty(material, "backlight", entry.backlight);
	if (entry.albedoTexture && typeof entry.albedoTexture === "object") {
		const texRaw = entry.albedoTexture as Record<string, unknown>;
		const texture =
			texRaw.__type === "Texture3D"
				? decodeTexture3d(texRaw, budget)
				: decodeTexture3d(texRaw, budget);
		if (texture) material.albedoTexture = texture;
	}
	return material;
}

function parseSurface(raw: unknown, budget: { pixels: number }): CustomSurface3D | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
	if (!Array.isArray(entry.positions) || !Array.isArray(entry.indices)) return null;
	const positions = entry.positions.map(Number).filter(Number.isFinite);
	const indices = entry.indices.map(Number).filter((n) => Number.isInteger(n) && n >= 0);
	if (positions.length < 9 || indices.length < 3) return null;
	const vertexCount = Math.floor(positions.length / 3);
	for (const index of indices) if (index >= vertexCount) return null;
	const surface: CustomSurface3D = {
		positions: positions.slice(0, vertexCount * 3),
		indices: indices.slice(0, Math.floor(indices.length / 3) * 3),
		material: parseMaterial(entry.material, budget),
	};
	if (Array.isArray(entry.normals)) {
		const normals = entry.normals.map(Number).filter(Number.isFinite);
		if (normals.length >= vertexCount * 3) {
			surface.normals = normals.slice(0, vertexCount * 3);
		}
	}
	if (Array.isArray(entry.uvs)) {
		const uvs = entry.uvs.map(Number).filter(Number.isFinite);
		if (uvs.length >= vertexCount * 2) surface.uvs = uvs.slice(0, vertexCount * 2);
	}
	return surface;
}

function parseObject(
	raw: unknown,
	budget: { pixels: number },
	fallbackName: string,
): SceneObject3D | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
	const type = entry.type;
	if (typeof type !== "string" || !(type in OBJECT_TYPE_LABELS)) return null;
	const object = createObject3d(type as Object3DType, fallbackName);
	if (typeof entry.id === "string" && entry.id) object.id = entry.id.slice(0, 80);
	if (typeof entry.name === "string" && entry.name.trim()) {
		object.name = entry.name.trim().slice(0, 60);
	}
	if (typeof entry.parentId === "string" && entry.parentId) {
		object.parentId = entry.parentId.slice(0, 80);
	}
	setObjectProperty(object, "visible", entry.visible);
	setObjectProperty(object, "position", entry.position);
	setObjectProperty(object, "rotation", entry.rotation);
	setObjectProperty(object, "scale", entry.scale);
	if (entry.params && typeof entry.params === "object") {
		const params = entry.params as Record<string, unknown>;
		const map: Record<string, string> = {
			size: "size",
			radius: "radius",
			height: "height",
			radialSegments: "radial_segments",
			rings: "rings",
			isHemisphere: "is_hemisphere",
			topRadius: "top_radius",
			bottomRadius: "bottom_radius",
			capTop: "cap_top",
			capBottom: "cap_bottom",
			leftToRight: "left_to_right",
			innerRadius: "inner_radius",
			outerRadius: "outer_radius",
			ringSegments: "ring_segments",
			centerOffset: "center_offset",
			orientation: "orientation",
			planeSize: "size",
			text: "text",
			font: "font",
			fontSize: "font_size",
			pixelSize: "pixel_size",
			depth: "depth",
			lineSpacing: "line_spacing",
			horizontalAlignment: "horizontal_alignment",
			verticalAlignment: "vertical_alignment",
		};
		for (const [key, value] of Object.entries(params)) {
			const path = map[key];
			if (!path) continue;
			if (key === "planeSize") {
				if (object.type === "plane") setMeshParam(object, "size", value);
			} else {
				setMeshParam(object, path, value);
			}
		}
	}
	if (entry.material && object.type !== "mesh") {
		object.material = parseMaterial(entry.material, budget);
	}
	if (Array.isArray(entry.surfaces)) {
		const surfaces: CustomSurface3D[] = [];
		for (const rawSurface of entry.surfaces) {
			const surface = parseSurface(rawSurface, budget);
			if (surface) surfaces.push(surface);
		}
		if (object.type === "mesh") object.surfaces = surfaces;
	}
	if (isLightType(object.type)) {
		setObjectProperty(object, "light_color", entry.lightColor);
		setObjectProperty(object, "light_energy", entry.lightEnergy);
		setObjectProperty(object, "light_specular", entry.lightSpecular);
		setObjectProperty(object, "light_indirect_energy", entry.lightIndirectEnergy);
		setObjectProperty(object, "shadow_enabled", entry.shadowEnabled);
		setObjectProperty(object, "shadow_opacity", entry.shadowOpacity);
		setObjectProperty(object, "shadow_blur", entry.shadowBlur);
		setObjectProperty(object, "shadow_bias", entry.shadowBias);
		if (entry.skyMode !== undefined) setObjectProperty(object, "sky_mode", entry.skyMode);
		for (const path of [
			"omni_range",
			"omni_attenuation",
			"spot_range",
			"spot_attenuation",
			"spot_angle",
			"spot_angle_attenuation",
		]) {
			const camel = path.replace(/_([a-z])/g, (_, letter: string) =>
				letter.toUpperCase(),
			);
			const rawValue = (entry as Record<string, unknown>)[camel] ?? (entry as Record<string, unknown>)[path];
			if (rawValue !== undefined) setObjectProperty(object, path, rawValue);
		}
	}
	return object;
}

function hasAnyBaseValue(scene: Scene3DData, targetId: string, path: string): boolean {
	if (targetId === "camera") return getCameraProperty(scene.camera, path) !== undefined;
	if (targetId === "environment") {
		return getEnvironmentProperty(scene.environment, path) !== undefined;
	}
	const object = scene.objects.find((entry) => entry.id === targetId);
	return !!object && getObjectProperty(object, path) !== undefined;
}

export function parseScene3d(raw: unknown): Scene3DData | null {
	if (!raw || typeof raw !== "object") return null;
	const entry = raw as Record<string, unknown>;
	const budget = { pixels: 0 };
	const scene: Scene3DData = {
		camera: createCamera3d(),
		environment: createEnvironment3d(),
		objects: [],
	};
	if (entry.camera && typeof entry.camera === "object") {
		const camera = entry.camera as Record<string, unknown>;
		for (const path of Object.keys(CAMERA_PATHS)) {
			const camel = path.replace(/_([a-z])/g, (_, letter: string) =>
				letter.toUpperCase(),
			);
			const rawValue = camera[camel] ?? camera[path];
			if (rawValue !== undefined) setCameraProperty(scene.camera, path, parseValue(rawValue, budget));
		}
	}
	if (entry.environment && typeof entry.environment === "object") {
		const env = entry.environment as Record<string, unknown>;
		for (const path of Object.keys(ENVIRONMENT_PATHS)) {
			const camel = path.replace(/_([a-z])/g, (_, letter: string) =>
				letter.toUpperCase(),
			);
			const rawValue = env[camel] ?? env[path];
			if (rawValue !== undefined) {
				setEnvironmentProperty(scene.environment, path, parseValue(rawValue, budget));
			}
		}
	}
	const usedIds = new Set<string>();
	if (Array.isArray(entry.objects)) {
		const objects = entry.objects.slice(0, MAX_SCENE3D_OBJECTS);
		for (let index = 0; index < objects.length; index++) {
			const parsed = parseObject(objects[index], budget, `${OBJECT_TYPE_LABELS.box} ${index + 1}`);
			if (!parsed) continue;
			if (usedIds.has(parsed.id)) parsed.id = uid("object3d");
			usedIds.add(parsed.id);
			scene.objects.push(parsed);
		}
	}
	// Drop invalid parent links so the hierarchy stays a forest.
	const ids = new Set(scene.objects.map((object) => object.id));
	for (const object of scene.objects) {
		if (object.parentId && (!ids.has(object.parentId) || object.parentId === object.id)) {
			delete object.parentId;
		}
	}
	if (entry.tracks && typeof entry.tracks === "object") {
		const tracks: NonNullable<Scene3DData["tracks"]> = {};
		const validTargets = new Set(["camera", "environment", ...scene.objects.map((o) => o.id)]);
		for (const [targetId, rawPaths] of Object.entries(
			entry.tracks as Record<string, unknown>,
		)) {
			if (!validTargets.has(targetId) || !rawPaths || typeof rawPaths !== "object") continue;
			const paths: Record<string, Record<string, unknown>> = {};
			for (const [path, rawFrames] of Object.entries(
				rawPaths as Record<string, unknown>,
			)) {
				if (!rawFrames || typeof rawFrames !== "object") continue;
				const frames: Record<string, unknown> = {};
				for (const [frameKey, rawValue] of Object.entries(
					rawFrames as Record<string, unknown>,
				)) {
					const frame = Number(frameKey);
					if (!Number.isInteger(frame) || frame < 0 || frame > 100_000) continue;
					const value = parseValue(rawValue, budget);
					if (value === undefined) continue;
					// Validate against the target's known property paths before keeping it.
					if (!isValidTargetProperty(scene, targetId, path)) continue;
					if (
						!hasAnyBaseValue(scene, targetId, path) &&
						!isTexture3d(value) &&
						!(value === null && path.endsWith("albedo_texture"))
					) {
						continue;
					}
					frames[String(frame)] = value;
				}
				if (Object.keys(frames).length > 0) paths[path] = frames;
			}
			if (Object.keys(paths).length > 0) tracks[targetId] = paths;
		}
		if (Object.keys(tracks).length > 0) scene.tracks = tracks;
	}
	return scene;
}
