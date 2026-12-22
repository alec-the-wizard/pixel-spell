import {
	clampNumber,
	mat4Compose,
	mat4Identity,
	mat4Multiply,
	type Mat4,
	rotationFromMat3,
	type Vec3,
	vec3,
} from "./math3d.js";
import {
	cloneTexture3d,
	computeSurfaceNormals,
	decodeImageToTexture3d,
	textureHasTransparency,
} from "./mesh3d.js";
import {
	cloneMaterial3d,
	createDefaultMaterial,
	createObject3d,
	normalizeColor3d,
	type CustomSurface3D,
	type Material3D,
	type Object3DType,
	type SceneObject3D,
	type Texture3D,
} from "./scene3d.js";

export interface LoadedModel3D {
	name: string;
	objects: SceneObject3D[];
}

export interface ModelLoadResult {
	models: LoadedModel3D[];
	errors: string[];
}

type FileRecord = { name: string; text?: string; bytes?: Uint8Array };

function basename(path: string): string {
	const normalized = path.replace(/\\/g, "/");
	return normalized.slice(normalized.lastIndexOf("/") + 1);
}

/* -------------------------------------------------------------------------- */
/* Wavefront OBJ / MTL                                                        */
/* -------------------------------------------------------------------------- */

interface ParsedMtl {
	materials: Map<string, Material3D>;
}

function parseFloatList(text: string): number[] {
	return text
		.trim()
		.split(/\s+/)
		.map((part) => Number(part))
		.map((value) => (Number.isFinite(value) ? value : 0));
}

function hexFromFloatColor(r: number, g: number, b: number, a = 1): string {
	const toByte = (value: number) =>
		clampNumber(Math.round(value * 255), 0, 255)
			.toString(16)
			.padStart(2, "0");
	return `#${toByte(r)}${toByte(g)}${toByte(b)}${toByte(a)}`;
}

function parseMtlText(
	text: string,
	textures: Map<string, Texture3D>,
): ParsedMtl {
	const materials = new Map<string, Material3D>();
	let current: Material3D | null = null;
	let currentOpacity = 1;
	for (const rawLine of text.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const parts = line.split(/\s+/);
		const key = parts[0]!.toLowerCase();
		if (key === "newmtl") {
			const name = line.slice(parts[0]!.length).trim() || `Material ${materials.size + 1}`;
			current = createDefaultMaterial();
			currentOpacity = 1;
			materials.set(name, current);
			continue;
		}
		if (!current) continue;
		if (key === "kd" && parts.length >= 4) {
			const [r, g, b] = parseFloatList(parts.slice(1).join(" "));
			current.albedoColor = hexFromFloatColor(
				r ?? 0,
				g ?? 0,
				b ?? 0,
				currentOpacity,
			);
		} else if (key === "d" && parts.length >= 2) {
			currentOpacity = clampNumber(Number(parts[1]), 0, 1);
			current.albedoColor = `${current.albedoColor.slice(0, 7)}${Math.round(
				currentOpacity * 255,
			)
				.toString(16)
				.padStart(2, "0")}`;
		} else if (key === "tr" && parts.length >= 2) {
			currentOpacity = clampNumber(1 - Number(parts[1]), 0, 1);
			current.albedoColor = `${current.albedoColor.slice(0, 7)}${Math.round(
				currentOpacity * 255,
			)
				.toString(16)
				.padStart(2, "0")}`;
		} else if ((key === "ke") && parts.length >= 4) {
			const [r, g, b] = parseFloatList(parts.slice(1).join(" "));
			if ((r ?? 0) + (g ?? 0) + (b ?? 0) > 0) {
				current.emissionEnabled = true;
				current.emission = hexFromFloatColor(r ?? 0, g ?? 0, b ?? 0, 1).slice(0, 7);
			}
		} else if (key === "ns" && parts.length >= 2) {
			const shininess = clampNumber(Number(parts[1]), 0, 1000);
			current.roughness = clampNumber(1 - Math.sqrt(shininess / 1000), 0.05, 1);
		} else if (key === "map_kd") {
			const texPath = line.slice(parts[0]!.length).trim();
			const texture =
				textures.get(texPath.toLowerCase()) ??
				textures.get(texPath.replace(/\\/g, "/").toLowerCase()) ??
				textures.get(basename(texPath).toLowerCase());
			if (texture) {
				current.albedoTexture = texture;
				if (textureHasTransparency(texture)) current.transparency = "alpha";
			}
		}
	}
	return { materials };
}

export function parseObjText(
	objText: string,
	mtlTexts: Map<string, string>,
	textures: Map<string, Texture3D>,
): CustomSurface3D[] {
	const vertices: Vec3[] = [];
	const uvs: Array<[number, number]> = [];
	const normals: Vec3[] = [];
	const materials = new Map<string, Material3D>();
	const requestedMtl = new Set<string>();
	let currentMaterial = "_default";

	interface SurfaceDraft {
		positions: number[];
		uvs: number[];
		normals: number[];
		indices: number[];
		hasNormals: boolean;
	}
	const drafts = new Map<string, SurfaceDraft>();
	const draftFor = (name: string): SurfaceDraft => {
		let draft = drafts.get(name);
		if (!draft) {
			draft = {
				positions: [],
				uvs: [],
				normals: [],
				indices: [],
				hasNormals: false,
			};
			drafts.set(name, draft);
		}
		return draft;
	};

	const lines = objText.split(/\r?\n/);
	// First collect material library names so files can be applied lazily.
	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (line.startsWith("mtllib ")) {
			for (const name of line.slice(7).trim().split(/\s+/)) {
				requestedMtl.add(name);
			}
		}
	}
	for (const mtlName of requestedMtl) {
		const text = mtlTexts.get(mtlName.toLowerCase()) ?? mtlTexts.get(basename(mtlName).toLowerCase());
		if (!text) continue;
		const parsed = parseMtlText(text, textures);
		for (const [name, material] of parsed.materials) materials.set(name, material);
	}

	const resolveIndex = (raw: string, count: number): number => {
		const value = Number.parseInt(raw, 10);
		if (!Number.isFinite(value)) return -1;
		const index = value < 0 ? count + value : value - 1;
		return index >= 0 && index < count ? index : -1;
	};

	for (const rawLine of lines) {
		const line = rawLine.trim();
		if (!line || line.startsWith("#")) continue;
		const space = line.search(/\s/);
		const keyword = (space < 0 ? line : line.slice(0, space)).toLowerCase();
		const rest = space < 0 ? "" : line.slice(space + 1).trim();
		if (keyword === "v") {
			const parts = parseFloatList(rest);
			vertices.push(vec3(parts, [0, 0, 0]));
		} else if (keyword === "vt") {
			const parts = parseFloatList(rest);
			uvs.push([parts[0] ?? 0, 1 - (parts[1] ?? 0)]);
		} else if (keyword === "vn") {
			normals.push(vec3(parseFloatList(rest), [0, 1, 0]));
		} else if (keyword === "usemtl") {
			currentMaterial = rest || "_default";
		} else if (keyword === "f") {
			const tokens = rest.split(/\s+/).filter(Boolean);
			if (tokens.length < 3) continue;
			const draft = draftFor(currentMaterial);
			const corners: {
				position: Vec3;
				uv: [number, number];
				normal: Vec3 | null;
			}[] = [];
			for (const token of tokens) {
				const pieces = token.split("/");
				const vi = resolveIndex(pieces[0] ?? "", vertices.length);
				if (vi < 0) continue;
				const ti = pieces[1] ? resolveIndex(pieces[1], uvs.length) : -1;
				const ni = pieces[2] ? resolveIndex(pieces[2], normals.length) : -1;
				corners.push({
					position: vertices[vi]!,
					uv: ti >= 0 ? uvs[ti]! : [0, 0],
					normal: ni >= 0 ? normals[ni]! : null,
				});
			}
			if (corners.length < 3) continue;
			// Fan triangulation for convex polygons.
			const addTriangle = (
				a: (typeof corners)[number],
				b: (typeof corners)[number],
				c: (typeof corners)[number],
			): void => {
				const faceNormal = (() => {
					const ab: Vec3 = [
						b.position[0] - a.position[0],
						b.position[1] - a.position[1],
						b.position[2] - a.position[2],
					];
					const ac: Vec3 = [
						c.position[0] - a.position[0],
						c.position[1] - a.position[1],
						c.position[2] - a.position[2],
					];
					const nx = ab[1] * ac[2] - ab[2] * ac[1];
					const ny = ab[2] * ac[0] - ab[0] * ac[2];
					const nz = ab[0] * ac[1] - ab[1] * ac[0];
					const length = Math.hypot(nx, ny, nz) || 1;
					return [nx / length, ny / length, nz / length] as Vec3;
				})();
				for (const corner of [a, b, c]) {
					const index = draft.positions.length / 3;
					draft.positions.push(...corner.position);
					draft.uvs.push(...corner.uv);
					if (corner.normal) {
						draft.normals.push(...corner.normal);
					} else {
						draft.hasNormals = true;
						draft.normals.push(...faceNormal);
					}
					draft.indices.push(index);
				}
			};
			for (let index = 1; index + 1 < corners.length; index++) {
				addTriangle(corners[0]!, corners[index]!, corners[index + 1]!);
			}
		}
	}

	const surfaces: CustomSurface3D[] = [];
	for (const [name, draft] of drafts) {
		let material = materials.get(name);
		if (!material) {
			material = createDefaultMaterial();
			if (name !== "_default") material.albedoColor = "#ccccccff";
		} else {
			material = cloneMaterial3d(material);
		}
		let normalsArray = draft.normals;
		const vertexCount = draft.positions.length / 3;
		const completeNormals = normalsArray.length >= vertexCount * 3 && normalsArray.every((value) => Number.isFinite(value));
		if (!completeNormals || draft.hasNormals) {
			// Recompute smooth normals only when the file omitted usable normals;
			// mixed files keep provided normals and fall back for missing corners.
			if (!normalsArray.length || normalsArray.length < vertexCount * 3) {
				normalsArray = computeSurfaceNormals(draft.positions, draft.indices);
			}
		}
		if (draft.indices.length === 0) continue;
		surfaces.push({
			positions: draft.positions,
			normals: normalsArray,
			uvs: draft.uvs,
			indices: draft.indices,
			material,
		});
	}
	return surfaces;
}

/* -------------------------------------------------------------------------- */
/* glTF / GLB                                                                 */
/* -------------------------------------------------------------------------- */

const COMPONENT_SIZE: Record<number, number> = {
	5120: 1,
	5121: 1,
	5122: 2,
	5123: 2,
	5125: 4,
	5126: 4,
};
const TYPE_COUNT: Record<string, number> = {
	SCALAR: 1,
	VEC2: 2,
	VEC3: 3,
	VEC4: 4,
	MAT2: 4,
	MAT3: 9,
	MAT4: 16,
};

function readAccessor(
	json: any,
	binBuffers: Map<number, Uint8Array>,
	accessorIndex: number,
): number[] {
	const accessor = json.accessors?.[accessorIndex];
	if (!accessor) return [];
	const componentType = Number(accessor.componentType);
	const count = Number(accessor.count) || 0;
	const components = TYPE_COUNT[String(accessor.type)] ?? 1;
	const size = COMPONENT_SIZE[componentType] ?? 4;
	const bufferView = json.bufferViews?.[accessor.bufferView];
	if (!bufferView) return [];
	const buffer = binBuffers.get(Number(bufferView.buffer) || 0);
	if (!buffer) return [];
	const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
	const base = (Number(bufferView.byteOffset) || 0) + (Number(accessor.byteOffset) || 0);
	const stride = Number(bufferView.byteStride) || components * size;
	const result: number[] = [];
	const read = (offset: number): number => {
		switch (componentType) {
			case 5120:
				return view.getInt8(offset);
			case 5121:
				return view.getUint8(offset);
			case 5122:
				return view.getInt16(offset, true);
			case 5123:
				return view.getUint16(offset, true);
			case 5125:
				return view.getUint32(offset, true);
			case 5126:
				return view.getFloat32(offset, true);
			default:
				return 0;
		}
	};
	for (let index = 0; index < count; index++) {
		const element = base + index * stride;
		for (let component = 0; component < components; component++) {
			result.push(read(element + component * size));
		}
	}
	return result;
}

function linearToSrgbByte(value: number): number {
	const clamped = clampNumber(value, 0, 1);
	const srgb =
		clamped <= 0.0031308
			? clamped * 12.92
			: 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
	return clampNumber(Math.round(srgb * 255), 0, 255);
}

function gltfMaterial(
	json: any,
	index: number | undefined,
	images: Map<number, Texture3D>,
): Material3D {
	const material = createDefaultMaterial();
	if (index === undefined) return material;
	const raw = json.materials?.[index];
	if (!raw) return material;
	const pbr = raw.pbrMetallicRoughness ?? {};
	const factor = Array.isArray(pbr.baseColorFactor)
		? pbr.baseColorFactor
		: [1, 1, 1, 1];
	material.albedoColor = `#${[
		linearToSrgbByte(Number(factor[0])),
		linearToSrgbByte(Number(factor[1])),
		linearToSrgbByte(Number(factor[2])),
	].map((value) => value.toString(16).padStart(2, "0")).join("")}${clampNumber(
		Math.round(Number(factor[3]) * 255),
		0,
		255,
	)
		.toString(16)
		.padStart(2, "0")}`;
	material.metallic = clampNumber(Number(pbr.metallicFactor ?? 1), 0, 1);
	material.roughness = clampNumber(Number(pbr.roughnessFactor ?? 1), 0, 1);
	const textureInfo = pbr.baseColorTexture;
	if (textureInfo && typeof textureInfo.index === "number") {
		const texture = json.textures?.[textureInfo.index];
		if (texture && typeof texture.source === "number") {
			const image = images.get(texture.source);
			if (image) material.albedoTexture = image;
		}
	}
	if (Array.isArray(raw.emissiveFactor)) {
		const [r, g, b] = raw.emissiveFactor.map((value: unknown) =>
			linearToSrgbByte(Number(value)),
		);
		if ((r ?? 0) + (g ?? 0) + (b ?? 0) > 0) {
			material.emissionEnabled = true;
			material.emission = `#${[r ?? 0, g ?? 0, b ?? 0]
				.map((value: number) => value.toString(16).padStart(2, "0"))
				.join("")}`;
		}
	}
	const alphaMode = typeof raw.alphaMode === "string" ? raw.alphaMode.toUpperCase() : "OPAQUE";
	if (alphaMode === "BLEND") material.transparency = "alpha";
	else if (alphaMode === "MASK") material.transparency = "alpha_hash";
	if (raw.doubleSided === true) material.cullMode = "disabled";
	if (raw.extensions?.KHR_materials_unlit) material.shadingMode = "unshaded";
	return material;
}

function decomposeMatrix(matrix: Mat4): {
	position: Vec3;
	rotation: Vec3;
	scale: Vec3;
} {
	const position: Vec3 = [matrix[12]!, matrix[13]!, matrix[14]!];
	const sx = Math.hypot(matrix[0]!, matrix[1]!, matrix[2]!) || 1;
	const sy = Math.hypot(matrix[4]!, matrix[5]!, matrix[6]!) || 1;
	const sz = Math.hypot(matrix[8]!, matrix[9]!, matrix[10]!) || 1;
	const basis = [
		matrix[0]! / sx,
		matrix[1]! / sx,
		matrix[2]! / sx,
		matrix[4]! / sy,
		matrix[5]! / sy,
		matrix[6]! / sy,
		matrix[8]! / sz,
		matrix[9]! / sz,
		matrix[10]! / sz,
	];
	return {
		position,
		rotation: rotationFromMat3(basis),
		scale: [sx, sy, sz],
	};
}

function quaternionToMatrix(q: number[]): Mat4 {
	const x = q[0] ?? 0;
	const y = q[1] ?? 0;
	const z = q[2] ?? 0;
	const w = q[3] ?? 1;
	const length = Math.hypot(x, y, z, w) || 1;
	const nx = x / length;
	const ny = y / length;
	const nz = z / length;
	const nw = w / length;
	const xx = nx * nx;
	const yy = ny * ny;
	const zz = nz * nz;
	const xy = nx * ny;
	const xz = nx * nz;
	const yz = ny * nz;
	const wx = nw * nx;
	const wy = nw * ny;
	const wz = nw * nz;
	return [
		1 - 2 * (yy + zz),
		2 * (xy + wz),
		2 * (xz - wy),
		0,
		2 * (xy - wz),
		1 - 2 * (xx + zz),
		2 * (yz + wx),
		0,
		2 * (xz + wy),
		2 * (yz - wx),
		1 - 2 * (xx + yy),
		0,
		0,
		0,
		0,
		1,
	];
}

function nodeLocalMatrix(node: any): Mat4 {
	if (Array.isArray(node.matrix) && node.matrix.length === 16) {
		return node.matrix.map(Number);
	}
	const translation = Array.isArray(node.translation) ? node.translation : [0, 0, 0];
	const rotation = Array.isArray(node.rotation) ? node.rotation : [0, 0, 0, 1];
	const scale = Array.isArray(node.scale) ? node.scale : [1, 1, 1];
	return mat4Multiply(
		mat4Multiply(
			mat4Compose(translation, [0, 0, 0], [1, 1, 1]) as Mat4,
			quaternionToMatrix(rotation),
		),
		mat4Compose([0, 0, 0], [0, 0, 0], scale),
	);
}

export function parseGltfDocument(
	json: any,
	binBuffers: Map<number, Uint8Array>,
	images: Map<number, Texture3D>,
	fallbackName: string,
): SceneObject3D[] {
	const objects: SceneObject3D[] = [];
	const scenes = Array.isArray(json.scenes) ? json.scenes : [];
	const sceneIndex = Number.isInteger(json.scene) ? Number(json.scene) : 0;
	const roots: number[] =
		scenes[sceneIndex]?.nodes ?? scenes[0]?.nodes ?? json.nodes?.map((_: unknown, index: number) => index) ?? [];
	const nodes = Array.isArray(json.nodes) ? json.nodes : [];

	const visit = (nodeIndex: number, parentMatrix: Mat4): void => {
		const node = nodes[nodeIndex];
		if (!node) return;
		const world = mat4Multiply(parentMatrix, nodeLocalMatrix(node));
		if (typeof node.mesh === "number") {
			const mesh = json.meshes?.[node.mesh];
			const surfaces: CustomSurface3D[] = [];
			if (mesh && Array.isArray(mesh.primitives)) {
				for (const primitive of mesh.primitives) {
					if ((primitive.mode ?? 4) !== 4) continue;
					const attributes = primitive.attributes ?? {};
					if (typeof attributes.POSITION !== "number") continue;
					const positions = readAccessor(json, binBuffers, attributes.POSITION);
					const uvs =
						typeof attributes.TEXCOORD_0 === "number"
							? readAccessor(json, binBuffers, attributes.TEXCOORD_0)
							: [];
					let normals =
						typeof attributes.NORMAL === "number"
							? readAccessor(json, binBuffers, attributes.NORMAL)
							: [];
					let indices =
						typeof primitive.indices === "number"
							? readAccessor(json, binBuffers, primitive.indices)
							: Array.from(
									{ length: positions.length / 3 },
									(_, index) => index,
								);
					indices = indices.map((value) => Math.max(0, Math.round(value)));
					if (indices.length < 3 || indices.length % 3 !== 0) continue;
					const vertexCount = Math.floor(positions.length / 3);
					const cleanPositions = positions.slice(0, vertexCount * 3);
					if (normals.length < vertexCount * 3) {
						normals = computeSurfaceNormals(cleanPositions, indices);
					}
					const cleanUvs: number[] = [];
					for (let index = 0; index < vertexCount; index++) {
						cleanUvs.push(uvs[index * 2] ?? 0, uvs[index * 2 + 1] ?? 0);
					}
					surfaces.push({
						positions: cleanPositions,
						normals,
						uvs: cleanUvs,
						indices,
						material: gltfMaterial(json, primitive.material, images),
					});
				}
			}
			if (surfaces.length > 0) {
				const object = createObject3d(
					"mesh",
					typeof node.name === "string" && node.name.trim()
						? node.name.trim()
						: typeof mesh?.name === "string" && mesh.name.trim()
							? mesh.name.trim()
							: fallbackName,
				);
				object.surfaces = surfaces;
				const transform = decomposeMatrix(world);
				object.position = transform.position;
				object.rotation = transform.rotation;
				object.scale = transform.scale;
				objects.push(object);
			}
		}
		if (Array.isArray(node.children)) {
			for (const child of node.children) {
				if (Number.isInteger(child)) visit(child, world);
			}
		}
	};
	for (const root of roots) {
		if (Number.isInteger(root)) visit(root, mat4Identity());
	}
	return objects;
}

function parseGlb(bytes: Uint8Array): { json: any; bin: Uint8Array | null } | null {
	if (bytes.length < 20) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (view.getUint32(0, true) !== 0x46546c67) return null;
	const version = view.getUint32(4, true);
	if (version !== 2) return null;
	const total = view.getUint32(8, true);
	if (total > bytes.length) return null;
	let offset = 12;
	let json: any = null;
	let bin: Uint8Array | null = null;
	while (offset + 8 <= total) {
		const chunkLength = view.getUint32(offset, true);
		const chunkType = view.getUint32(offset + 4, true);
		offset += 8;
		if (offset + chunkLength > total) return null;
		const chunk = bytes.subarray(offset, offset + chunkLength);
		if (chunkType === 0x4e4f534a) {
			try {
				json = JSON.parse(new TextDecoder().decode(chunk));
			} catch {
				return null;
			}
		} else if (chunkType === 0x004e4942) {
			bin = chunk;
		}
		offset += chunkLength;
	}
	return json ? { json, bin } : null;
}

function decodeDataUri(uri: string): Uint8Array | null {
	const comma = uri.indexOf(",");
	if (comma < 0) return null;
	const header = uri.slice(0, comma);
	const body = uri.slice(comma + 1);
	try {
		if (header.includes(";base64")) {
			const binary = atob(body);
			const bytes = new Uint8Array(binary.length);
			for (let index = 0; index < binary.length; index++) {
				bytes[index] = binary.charCodeAt(index);
			}
			return bytes;
		}
		return new TextEncoder().encode(decodeURIComponent(body));
	} catch {
		return null;
	}
}

/* -------------------------------------------------------------------------- */
/* Browser file loading                                                       */
/* -------------------------------------------------------------------------- */

function findSupportFile(
	files: FileRecord[],
	uri: string,
): FileRecord | undefined {
	const normalized = uri.replace(/\\/g, "/");
	const lower = normalized.toLowerCase();
	return (
		files.find((file) => file.name.toLowerCase() === lower) ??
		files.find((file) => file.name.toLowerCase().endsWith(`/${lower}`)) ??
		files.find((file) => basename(file.name).toLowerCase() === basename(lower))
	);
}

/**
 * Loads an OBJ (+ MTL/textures) or glTF/GLB model from dropped or picked
 * files. Returns newly created scene objects ready to insert into a layer.
 */
export async function loadModel3DFiles(files: File[]): Promise<ModelLoadResult> {
	const records: FileRecord[] = [];
	const imageFiles: File[] = [];
	for (const file of files) {
		const name = file.name;
		const lower = name.toLowerCase();
		if (
			lower.endsWith(".png") ||
			lower.endsWith(".jpg") ||
			lower.endsWith(".jpeg") ||
			lower.endsWith(".webp") ||
			lower.endsWith(".bmp") ||
			lower.endsWith(".gif") ||
			lower.endsWith(".svg")
		) {
			imageFiles.push(file);
			continue;
		}
		if (
			lower.endsWith(".obj") ||
			lower.endsWith(".mtl") ||
			lower.endsWith(".gltf") ||
			lower.endsWith(".glb") ||
			lower.endsWith(".bin")
		) {
			if (lower.endsWith(".glb") || lower.endsWith(".bin")) {
				records.push({ name, bytes: new Uint8Array(await file.arrayBuffer()) });
			} else {
				records.push({ name, text: await file.text() });
			}
		}
	}

	const errors: string[] = [];
	const textures = new Map<string, Texture3D>();
	for (const file of imageFiles) {
		const texture = await decodeImageToTexture3d(file);
		if (!texture) continue;
		textures.set(file.name.toLowerCase(), cloneTexture3d(texture));
	}

	const models: LoadedModel3D[] = [];
	const modelRecords = records.filter((record) => {
		const lower = record.name.toLowerCase();
		return lower.endsWith(".obj") || lower.endsWith(".gltf") || lower.endsWith(".glb");
	});
	for (const record of modelRecords) {
		const lower = record.name.toLowerCase();
		const stem = basename(record.name).replace(/\.[^.]+$/, "") || "Custom model";
		if (lower.endsWith(".obj")) {
			const mtlTexts = new Map<string, string>();
			for (const other of records) {
				if (!other.name.toLowerCase().endsWith(".mtl") || other.text === undefined) continue;
				mtlTexts.set(other.name.toLowerCase(), other.text);
				mtlTexts.set(basename(other.name).toLowerCase(), other.text);
			}
			const surfaces = parseObjText(record.text ?? "", mtlTexts, textures);
			if (surfaces.length === 0) {
				errors.push(`${record.name}: no renderable faces were found.`);
				continue;
			}
			const object = createObject3d("mesh", stem);
			object.surfaces = surfaces;
			models.push({ name: stem, objects: [object] });
			continue;
		}
		// glTF / GLB
		let json: any = null;
		let singleBin: Uint8Array | null = null;
		if (lower.endsWith(".glb")) {
			const parsed = parseGlb(record.bytes ?? new Uint8Array());
			if (!parsed) {
				errors.push(`${record.name}: the GLB file could not be decoded.`);
				continue;
			}
			json = parsed.json;
			singleBin = parsed.bin;
		} else {
			try {
				json = JSON.parse(record.text ?? "");
			} catch {
				errors.push(`${record.name}: the glTF JSON could not be parsed.`);
				continue;
			}
		}
		const binBuffers = new Map<number, Uint8Array>();
		const buffers: any[] = Array.isArray(json.buffers) ? json.buffers : [];
		for (let index = 0; index < buffers.length; index++) {
			const uri = typeof buffers[index]?.uri === "string" ? buffers[index].uri : "";
			if (!uri && index === 0 && singleBin) {
				binBuffers.set(index, singleBin);
				continue;
			}
			if (uri.startsWith("data:")) {
				const bytes = decodeDataUri(uri);
				if (bytes) binBuffers.set(index, bytes);
				continue;
			}
			const support = findSupportFile(records, uri);
			if (support?.bytes) binBuffers.set(index, support.bytes);
		}
		const images = new Map<number, Texture3D>();
		const rawImages: any[] = Array.isArray(json.images) ? json.images : [];
		for (let index = 0; index < rawImages.length; index++) {
			const uri = typeof rawImages[index]?.uri === "string" ? rawImages[index].uri : "";
			if (!uri) {
				// Embedded in a buffer view: decode with a temporary file below.
				const viewIndex = rawImages[index]?.bufferView;
				const bufferView = json.bufferViews?.[viewIndex];
				if (bufferView) {
					const buffer = binBuffers.get(Number(bufferView.buffer) || 0);
					if (buffer) {
						const bytes = buffer.subarray(
							Number(bufferView.byteOffset) || 0,
							(Number(bufferView.byteOffset) || 0) + (Number(bufferView.byteLength) || 0),
						);
						const blob = new Blob([bytes as unknown as BlobPart], { type: rawImages[index]?.mimeType || "image/png" });
						const texture = await decodeImageToTexture3d(blob);
						if (texture) images.set(index, texture);
					}
				}
				continue;
			}
			if (uri.startsWith("data:")) {
				const bytes = decodeDataUri(uri);
				if (bytes) {
					const blob = new Blob([bytes as unknown as BlobPart], { type: rawImages[index]?.mimeType || "image/png" });
					const texture = await decodeImageToTexture3d(blob);
					if (texture) images.set(index, texture);
				}
				continue;
			}
			const texture = textures.get(uri.toLowerCase()) ?? textures.get(basename(uri).toLowerCase());
			if (texture) images.set(index, texture);
		}
		const objects = parseGltfDocument(json, binBuffers, images, stem);
		if (objects.length === 0) {
			errors.push(`${record.name}: no mesh nodes were found.`);
			continue;
		}
		models.push({ name: stem, objects });
	}
	if (models.length === 0 && errors.length === 0) {
		errors.push("No .obj, .gltf, or .glb model file was selected.");
	}
	return { models, errors };
}

export function modelObjectTypeLabel(): string {
	return "Custom model";
}

export const MODEL_FILE_ACCEPT =
	".obj,.mtl,.gltf,.glb,.bin,.png,.jpg,.jpeg,.webp,.bmp,.gif,.svg";

export type { Object3DType };
