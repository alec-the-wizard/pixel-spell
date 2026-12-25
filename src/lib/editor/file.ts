import { MAX_CANVAS_SIZE } from "./canvas.js";
import {
	MAX_AUDIO_FILE_BYTES,
	MAX_TOTAL_AUDIO_BYTES,
	isAudioLayer,
	normalizeAudioPeaks,
} from "./audio.js";
import { normalizeBlendMode } from "./blend.js";
import {
	MAX_CEL_DIMENSION,
	celFromCanvas,
	createCel,
	createEmptyCel,
	normalizeCelBounds,
	resizeCelBounds,
} from "./cel.js";
import {
	MAX_FRAME_DURATION,
	MIN_FRAME_DURATION,
	celKey,
	is3dLayer,
	isGroupLayer,
	normalizeAnimationMode,
	uid,
} from "./doc.js";
import {
	createScene3d,
	parseScene3d,
	serializeScene3d,
	type Scene3DData,
} from "./scene3d.js";
import { renderScene3dFrame } from "./render3d.js";
import { normalizeLayerColor } from "./layer-color.js";
import { normalizeGroupEffects } from "./group-effects.js";
import { createDefaultPalette, normalizePaletteState } from "./palette.js";
import { normalizeGuides } from "./rulers.js";
import { normalizeTags } from "./tags.js";
import {
	MAX_PROJECT_SLICES,
	cloneSlice,
	normalizeUserData,
	parseStoredSlice,
	validateSliceRect,
} from "./slice.js";
import {
	MAX_REFERENCE_BYTES,
	MAX_REFERENCE_COUNT,
	MAX_TOTAL_REFERENCE_BYTES,
} from "./reference.js";
import {
	MAX_TILESET_DIMENSION,
	MAX_TILESET_TILES,
	createTilemapCel,
} from "./tilemap.js";
import type {
	AnimationTag,
	AudioSource,
	Cel,
	Frame,
	GroupEffect,
	Layer,
	Palette,
	PixelDoc,
	ReferenceImage,
	Slice,
	TileDef,
	TileHexOrientation,
	TilemapCel,
	TileShape,
	Tileset,
} from "./types.js";

export interface LoadedProject {
	doc: PixelDoc;
	activeFrame: number;
	activeLayerId: string;
	name: string;
}

const MAGIC = [0x50, 0x58, 0x53, 0x50]; // "PXSP"
/** Only the current format is accepted; this app has no released legacy files. */
const FORMAT_VERSION = 13;
const METHOD_RAW = 0;
const METHOD_RLE = 1;
const HEADER_SIZE = 4 + 1 + 1 + 2 + 2 + 1 + 2 + 2 + 4;
export const MAX_PROJECT_LAYERS = 1024;
export const MAX_PROJECT_FRAMES = 1000;
/** Refuse pathological files before allocating their cel buffers. */
const MAX_TOTAL_CEL_BYTES = 512 * 1024 * 1024;
const MAX_PROJECT_FILE_BYTES = 512 * 1024 * 1024;

interface ProjectMeta {
	name: string;
	userData?: string;
	palettes?: Palette[];
	activePaletteId?: string;
	paletteLocked?: boolean;
	activeFrame: number;
	activeLayerId: string;
	frames?: { duration?: number; userData?: string }[];
	tags?: AnimationTag[];
	animationMode?: "forward" | "backward" | "ping-pong";
	animationLoop?: boolean;
	/** Color workflow; missing means RGBA. */
	colorMode?: "rgba" | "indexed";
	/** Project-level ruler guides, in document pixel coordinates. */
	guides?: { orientation: "horizontal" | "vertical"; position: number }[];
	tilesets?: TilesetMeta[];
	layers: {
		id: string;
		name: string;
		visible: boolean;
		locked: boolean;
		opacity: number;
		color?: string;
		userData?: string;
		isGroup?: boolean;
		parentId?: string;
		blendMode?: string;
		clipping?: boolean;
		collapsed?: boolean;
		continuous?: boolean;
		effects?: GroupEffect[];
		isTilemap?: boolean;
		tilesetId?: string;
		tilePlaceOnly?: boolean;
		tileWidth?: number;
		tileHeight?: number;
		tileShape?: TileShape;
		tileHexOrientation?: TileHexOrientation;
		is3d?: boolean;
		scene3d?: unknown;
		isAudio?: boolean;
		audio?: {
			name?: string;
			mime?: string;
			duration?: number;
			sampleRate?: number;
			channels?: number;
			peaks?: number[];
			byteLength?: number;
		};
		audioStartFrame?: number;
		audioGain?: number;
		audioPan?: number;
		audioSpeed?: number;
	}[];
	/** Per-cel properties, keyed by frame index (frame ids are regenerated). */
	celProps?: {
		layerId: string;
		frame: number;
		opacity?: number;
		zIndex?: number;
		userData?: string;
	}[];
	/** Rectangular slice metadata regions. */
	slices?: Slice[];
	/**
	 * Sparse/offset cel definitions by frame index. Absent entries are empty
	 * cels; entries sharing `linkSet` share one pixel buffer and geometry. Only
	 * the first cel of a link set stores pixel data in the cel section.
	 */
	cels?: CelMeta[];
}

interface CelMeta {
	layerId: string;
	frame: number;
	x: number;
	y: number;
	width: number;
	height: number;
	linkSet?: string;
}

interface TilesetMeta {
	id: string;
	name: string;
	tileWidth: number;
	tileHeight: number;
	shape: TileShape;
	hexOrientation?: TileHexOrientation;
	tiles: { probability?: number; peering?: number }[];
}

interface ReferenceMeta {
	id: string;
	name: string;
	mime: string;
	imageWidth: number;
	imageHeight: number;
	x: number;
	y: number;
	width: number;
	height: number;
	rotation: number;
	opacity: number;
	visible: boolean;
	locked: boolean;
	byteLength: number;
}

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(max, value));

/**
 * Run-length encodes a cel. Pixel art is dominated by flat transparent and
 * repeated-color runs, so this is usually much smaller than raw RGBA.
 */
function encodeCelRle(pixels: Uint32Array): Uint8Array {
	let runCount = 0;
	for (let index = 0; index < pixels.length; ) {
		const value = pixels[index]!;
		let end = index + 1;
		while (
			end < pixels.length &&
			pixels[end] === value &&
			end - index < 0xffff
		) {
			end++;
		}
		runCount++;
		index = end;
	}

	const output = new Uint8Array(runCount * 6);
	let offset = 0;
	for (let index = 0; index < pixels.length; ) {
		const value = pixels[index]!;
		let end = index + 1;
		while (
			end < pixels.length &&
			pixels[end] === value &&
			end - index < 0xffff
		) {
			end++;
		}
		const count = end - index;
		output[offset] = count & 0xff;
		output[offset + 1] = (count >>> 8) & 0xff;
		output[offset + 2] = value & 0xff;
		output[offset + 3] = (value >>> 8) & 0xff;
		output[offset + 4] = (value >>> 16) & 0xff;
		output[offset + 5] = (value >>> 24) & 0xff;
		offset += 6;
		index = end;
	}
	return output;
}

interface EncodedCel {
	method: number;
	bytes: Uint8Array;
}

function encodeCel(pixels: Uint32Array): EncodedCel {
	const raw = new Uint8Array(
		pixels.buffer,
		pixels.byteOffset,
		pixels.byteLength,
	);
	const rle = encodeCelRle(pixels);
	if (rle.length < raw.length) {
		return { method: METHOD_RLE, bytes: rle };
	}
	return { method: METHOD_RAW, bytes: raw };
}

function padPixels(pixels: Uint32Array, length: number): Uint32Array {
	const padded = new Uint32Array(Math.max(0, length));
	padded.set(pixels.subarray(0, Math.min(pixels.length, padded.length)));
	return padded;
}

function decodeCel(
	bytes: Uint8Array,
	offset: number,
	length: number,
	method: number,
	pixelCount: number,
): { pixels: Uint32Array; nextOffset: number } {
	const end = offset + length;
	if (end > bytes.length) throw new Error("Cel data is truncated");

	if (method === METHOD_RAW) {
		if (length !== pixelCount * 4) throw new Error("Raw cel length mismatch");
		const pixels = new Uint32Array(pixelCount);
		new Uint8Array(pixels.buffer).set(bytes.subarray(offset, end));
		return { pixels, nextOffset: end };
	}

	if (method !== METHOD_RLE) throw new Error("Unknown cel encoding");
	const pixels = new Uint32Array(pixelCount);
	let written = 0;
	let cursor = offset;
	while (written < pixelCount) {
		if (cursor + 6 > end) throw new Error("RLE cel is truncated");
		const count = bytes[cursor]! | (bytes[cursor + 1]! << 8);
		const value =
			(bytes[cursor + 2]! |
				(bytes[cursor + 3]! << 8) |
				(bytes[cursor + 4]! << 16) |
				(bytes[cursor + 5]! << 24)) >>>
			0;
		cursor += 6;
		if (count === 0 || written + count > pixelCount) {
			throw new Error("Invalid RLE run");
		}
		if (count <= 16) {
			for (let index = 0; index < count; index++) {
				pixels[written + index] = value;
			}
		} else {
			pixels.fill(value, written, written + count);
		}
		written += count;
	}
	if (cursor !== end) throw new Error("RLE cel has trailing data");
	return { pixels, nextOffset: end };
}

function download(filename: string, url: string): void {
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.rel = "noopener";
	// Safari and some embedded browsers only honor programmatic downloads for
	// anchors that are attached to the document.
	document.body.appendChild(link);
	link.click();
	link.remove();
}

export function fileBase(name: string): string {
	const slug = name
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
	return slug || "pixel-spell";
}

/** Serializes a project to the compact binary container. */
export function serializeProject(
	doc: PixelDoc,
	name: string,
	activeFrame: number,
	activeLayerId: string,
): Uint8Array<ArrayBuffer> {
	const frameCount = doc.frames.length;
	const layerCount = doc.layers.length;
	if (
		frameCount < 1 ||
		frameCount > MAX_PROJECT_FRAMES ||
		layerCount < 1 ||
		layerCount > MAX_PROJECT_LAYERS
	) {
		throw new Error(
			`Projects are limited to ${MAX_PROJECT_LAYERS} layers and ${MAX_PROJECT_FRAMES} frames.`,
		);
	}
	if (doc.references.length > MAX_REFERENCE_COUNT) {
		throw new Error(`Projects are limited to ${MAX_REFERENCE_COUNT} reference board images.`);
	}

	const palettes = doc.palettes?.length ? doc.palettes : [createDefaultPalette()];
	const activePaletteId = palettes.some((palette) => palette.id === doc.activePaletteId)
		? doc.activePaletteId!
		: palettes[0]!.id;
	const meta: ProjectMeta = {
		name,
		...(doc.userData ? { userData: doc.userData } : {}),
		palettes,
		activePaletteId,
		...(doc.paletteLocked ? { paletteLocked: true } : {}),
		activeFrame,
		activeLayerId,
		frames: doc.frames.map((frame) => ({
			...(frame.duration !== undefined ? { duration: frame.duration } : {}),
			...(frame.userData ? { userData: frame.userData } : {}),
		})),
		...(doc.tags?.length ? { tags: doc.tags } : {}),
		animationMode: normalizeAnimationMode(doc.animationMode),
		animationLoop: doc.animationLoop !== false,
		...(doc.colorMode === "indexed" ? { colorMode: "indexed" as const } : {}),
		...(doc.guides?.length
			? {
					guides: doc.guides.map((guide) => ({
						orientation: guide.orientation,
						position: guide.position,
					})),
				}
			: {}),
		...(doc.tilesets?.length
			? {
					tilesets: doc.tilesets.map((tileset) => ({
						id: tileset.id,
						name: tileset.name,
						tileWidth: tileset.tileWidth,
						tileHeight: tileset.tileHeight,
						shape: tileset.shape,
						...(tileset.hexOrientation
							? { hexOrientation: tileset.hexOrientation }
							: {}),
						tiles: tileset.tiles.map((tile) => ({
							...(tile.probability !== undefined
								? { probability: tile.probability }
								: {}),
							...(tile.peering !== undefined
								? { peering: tile.peering }
								: {}),
						})),
					})),
				}
			: {}),
		layers: doc.layers.map((layer) => ({
			id: layer.id,
			name: layer.name,
			visible: layer.visible,
			locked: layer.locked,
			opacity: layer.opacity,
			...(layer.color ? { color: layer.color } : {}),
			...(layer.userData ? { userData: layer.userData } : {}),
			...(layer.isGroup ? { isGroup: true } : {}),
			...(layer.parentId ? { parentId: layer.parentId } : {}),
			...(layer.blendMode && layer.blendMode !== "normal"
				? { blendMode: layer.blendMode }
				: {}),
			...(layer.clipping ? { clipping: true } : {}),
			...(layer.collapsed ? { collapsed: true } : {}),
			...(layer.continuous ? { continuous: true } : {}),
			...(layer.effects?.length ? { effects: layer.effects } : {}),
			...(layer.isTilemap ? { isTilemap: true } : {}),
			...(layer.tilesetId ? { tilesetId: layer.tilesetId } : {}),
			...(layer.tilePlaceOnly ? { tilePlaceOnly: true } : {}),
			...(layer.tileWidth !== undefined ? { tileWidth: layer.tileWidth } : {}),
			...(layer.tileHeight !== undefined
				? { tileHeight: layer.tileHeight }
				: {}),
			...(layer.tileShape ? { tileShape: layer.tileShape } : {}),
			...(layer.tileHexOrientation
				? { tileHexOrientation: layer.tileHexOrientation }
				: {}),
			...(layer.is3d ? { is3d: true } : {}),
			...(layer.is3d && layer.scene3d
				? { scene3d: serializeScene3d(layer.scene3d) }
				: {}),
			...(layer.isAudio ? { isAudio: true } : {}),
			...(layer.isAudio && layer.audio
				? {
						audio: {
							name: layer.audio.name,
							mime: layer.audio.mime,
							duration: layer.audio.duration,
							...(layer.audio.sampleRate !== undefined
								? { sampleRate: layer.audio.sampleRate }
								: {}),
							...(layer.audio.channels !== undefined
								? { channels: layer.audio.channels }
								: {}),
							peaks: layer.audio.peaks,
							byteLength: layer.audio.bytes.length,
						},
					}
				: {}),
			...(layer.isAudio && layer.audioStartFrame !== undefined
				? { audioStartFrame: layer.audioStartFrame }
				: {}),
			...(layer.isAudio && layer.audioGain !== undefined
				? { audioGain: layer.audioGain }
				: {}),
			...(layer.isAudio && layer.audioPan !== undefined
				? { audioPan: layer.audioPan }
				: {}),
			...(layer.isAudio && layer.audioSpeed !== undefined
				? { audioSpeed: layer.audioSpeed }
				: {}),
		})),
	};

	// Frame ids are regenerated on parse, so persist cel properties and links by
	// frame index rather than id.
	const frameIndexById = new Map(
		doc.frames.map((frame, index) => [frame.id, index]),
	);
	if (doc.celProps) {
		const celProps: NonNullable<ProjectMeta["celProps"]> = [];
		for (const [key, value] of Object.entries(doc.celProps)) {
			const separator = key.lastIndexOf(":");
			const layerId = key.slice(0, separator);
			const frameId = key.slice(separator + 1);
			const frame = frameIndexById.get(frameId);
			if (frame === undefined) continue;
			celProps.push({ layerId, frame, ...value });
		}
		if (celProps.length > 0) meta.celProps = celProps;
	}
	if (doc.slices?.length) {
		meta.slices = doc.slices.map((slice) => cloneSlice(slice));
	}

	// Sparse/offset cel metadata. Linked cels are stored once as the first
	// member of an explicit link set; the rest reference it by `linkSet`.
	const celMetas: CelMeta[] = [];
	const cels: EncodedCel[] = [];
	for (const layer of doc.layers) {
		if (isGroupLayer(layer) || is3dLayer(layer) || isAudioLayer(layer)) continue;
		const sharedCounts = new Map<Cel, number>();
		for (const cel of layer.cels) {
			if (cel) sharedCounts.set(cel, (sharedCounts.get(cel) ?? 0) + 1);
		}
		const derivedLinkIds = new Map<Cel, string>();
		const seenLinkKeys = new Set<string>();
		for (let frame = 0; frame < frameCount; frame++) {
			const cel = layer.cels[frame];
			if (!cel) continue;
			const bounds = normalizeCelBounds(cel, {
				x: 0,
				y: 0,
				width: doc.width,
				height: doc.height,
			});
			let safeCel = cel;
			if (
				bounds.x !== cel.x ||
				bounds.y !== cel.y ||
				bounds.width !== cel.width ||
				bounds.height !== cel.height
			) {
				safeCel = resizeCelBounds(cel, bounds);
			}
			let linkSet = cel.linkSetId;
			if (!linkSet && (sharedCounts.get(cel) ?? 0) > 1) {
				let derived = derivedLinkIds.get(cel);
				if (!derived) {
					derived = `linkset-${layer.id}-${frame}`;
					derivedLinkIds.set(cel, derived);
				}
				linkSet = derived;
			}
			celMetas.push({
				layerId: layer.id,
				frame,
				x: safeCel.x,
				y: safeCel.y,
				width: safeCel.width,
				height: safeCel.height,
				...(linkSet ? { linkSet } : {}),
			});
			if (linkSet) {
				const linkKey = `${layer.id}\u0000${linkSet}`;
				if (seenLinkKeys.has(linkKey)) continue;
				seenLinkKeys.add(linkKey);
			}
			cels.push(encodeCel(safeCel.pixels));
		}
	}
	if (celMetas.length > 0) meta.cels = celMetas;

	const metaBytes = new TextEncoder().encode(JSON.stringify(meta));

	// Tile pixels live in their own section so the metadata stays small and
	// repeated tiles are still stored exactly once per tileset entry.
	const encodedTiles: EncodedCel[][] = [];
	for (const tileset of doc.tilesets ?? []) {
		const tiles: EncodedCel[] = [];
		for (const tile of tileset.tiles) {
			const expected = tileset.tileWidth * tileset.tileHeight;
			tiles.push(
				encodeCel(
					tile.pixels.length === expected
						? tile.pixels
						: padPixels(tile.pixels, expected),
				),
			);
		}
		encodedTiles.push(tiles);
	}

	const tilemapLayers = doc.layers.filter(
		(layer) => layer.isTilemap === true && !isGroupLayer(layer),
	);

	let referenceBytes = 0;
	const referenceMeta: ReferenceMeta[] = doc.references.map((reference) => {
		if (reference.bytes.length > MAX_REFERENCE_BYTES) {
			throw new Error(
				`"${reference.name}" is too large to embed in a project file (limit ${Math.round(MAX_REFERENCE_BYTES / (1024 * 1024))} MB per reference).`,
			);
		}
		referenceBytes += reference.bytes.length;
		return {
			id: reference.id,
			name: reference.name,
			mime: reference.mime,
			imageWidth: reference.imageWidth,
			imageHeight: reference.imageHeight,
			x: reference.x,
			y: reference.y,
			width: reference.width,
			height: reference.height,
			rotation: reference.rotation,
			opacity: reference.opacity,
			visible: reference.visible,
			locked: reference.locked,
			byteLength: reference.bytes.length,
		};
	});
	if (referenceBytes > MAX_TOTAL_REFERENCE_BYTES) {
		throw new Error(
			`Reference board images exceed the ${Math.round(MAX_TOTAL_REFERENCE_BYTES / (1024 * 1024))} MB project limit.`,
		);
	}
	const referenceMetaBytes = new TextEncoder().encode(
		JSON.stringify(referenceMeta),
	);

	let total = HEADER_SIZE + metaBytes.length;
	for (const cel of cels) total += 1 + 4 + cel.bytes.length;
	total += 4 + referenceMetaBytes.length;
	for (const reference of doc.references) total += 4 + reference.bytes.length;
	total += 4;
	for (const tiles of encodedTiles) {
		for (const tile of tiles) total += 1 + 4 + tile.bytes.length;
	}
	total += 4;
	for (const layer of tilemapLayers) {
		for (let frame = 0; frame < frameCount; frame++) {
			const grid = layer.tilemaps?.[frame];
			const count = grid ? grid.cols * grid.rows : 0;
			total += 4 + count * 5;
		}
	}
	const audioLayers = doc.layers.filter(
		(layer) => isAudioLayer(layer) && !!layer.audio,
	);
	let totalAudioBytes = 0;
	for (const layer of audioLayers) {
		const audio = layer.audio!;
		if (audio.bytes.length > MAX_AUDIO_FILE_BYTES) {
			throw new Error(
				`"${audio.name}" is too large to embed in a project file (limit ${Math.round(MAX_AUDIO_FILE_BYTES / (1024 * 1024))} MB per audio file).`,
			);
		}
		totalAudioBytes += audio.bytes.length;
	}
	if (totalAudioBytes > MAX_TOTAL_AUDIO_BYTES) {
		throw new Error(
			`Audio layers exceed the ${Math.round(MAX_TOTAL_AUDIO_BYTES / (1024 * 1024))} MB project limit.`,
		);
	}
	total += 4;
	for (const layer of audioLayers) total += 4 + layer.audio!.bytes.length;
	if (total > MAX_PROJECT_FILE_BYTES) {
		throw new Error(
			`This project is too large to save (${Math.round(MAX_PROJECT_FILE_BYTES / (1024 * 1024))} MB limit).`,
		);
	}

	const buffer = new ArrayBuffer(total);
	const view = new DataView(buffer);
	const bytes = new Uint8Array(buffer);
	let offset = 0;

	bytes.set(MAGIC, offset);
	offset += 4;
	view.setUint8(offset++, FORMAT_VERSION);
	view.setUint8(offset++, 0); // reserved flags
	view.setUint16(offset, doc.width, true);
	offset += 2;
	view.setUint16(offset, doc.height, true);
	offset += 2;
	view.setUint8(offset++, doc.fps);
	view.setUint16(offset, frameCount, true);
	offset += 2;
	view.setUint16(offset, layerCount, true);
	offset += 2;
	view.setUint32(offset, metaBytes.length, true);
	offset += 4;

	bytes.set(metaBytes, offset);
	offset += metaBytes.length;

	for (const cel of cels) {
		view.setUint8(offset++, cel.method);
		view.setUint32(offset, cel.bytes.length, true);
		offset += 4;
		bytes.set(cel.bytes, offset);
		offset += cel.bytes.length;
	}

	view.setUint32(offset, referenceMetaBytes.length, true);
	offset += 4;
	bytes.set(referenceMetaBytes, offset);
	offset += referenceMetaBytes.length;
	for (const reference of doc.references) {
		view.setUint32(offset, reference.bytes.length, true);
		offset += 4;
		bytes.set(reference.bytes, offset);
		offset += reference.bytes.length;
	}

	view.setUint32(offset, encodedTiles.length, true);
	offset += 4;
	for (const tiles of encodedTiles) {
		for (const tile of tiles) {
			view.setUint8(offset++, tile.method);
			view.setUint32(offset, tile.bytes.length, true);
			offset += 4;
			bytes.set(tile.bytes, offset);
			offset += tile.bytes.length;
		}
	}

	view.setUint32(offset, tilemapLayers.length, true);
	offset += 4;
	for (const layer of tilemapLayers) {
		for (let frame = 0; frame < frameCount; frame++) {
			const grid = layer.tilemaps?.[frame];
			const cols = grid?.cols ?? 1;
			const rows = grid?.rows ?? 1;
			const count = cols * rows;
			view.setUint16(offset, Math.min(0xffff, cols), true);
			offset += 2;
			view.setUint16(offset, Math.min(0xffff, rows), true);
			offset += 2;
			for (let index = 0; index < count; index++) {
				view.setInt32(offset, grid?.cells[index] ?? -1, true);
				offset += 4;
			}
			for (let index = 0; index < count; index++) {
				view.setUint8(offset++, grid?.transforms?.[index] ?? 0);
			}
		}
	}

	view.setUint32(offset, audioLayers.length, true);
	offset += 4;
	for (const layer of audioLayers) {
		const audioBytes = layer.audio!.bytes;
		view.setUint32(offset, audioBytes.length, true);
		offset += 4;
		bytes.set(audioBytes, offset);
		offset += audioBytes.length;
	}

	return bytes;
}

export function saveProjectFile(
	doc: PixelDoc,
	name: string,
	activeFrame: number,
	activeLayerId: string,
): void {
	const bytes = serializeProject(doc, name, activeFrame, activeLayerId);
	const blob = new Blob([bytes], { type: "application/octet-stream" });
	const url = URL.createObjectURL(blob);
	download(`${fileBase(name)}.pixelspell`, url);
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function parseProjectBinary(bytes: Uint8Array): LoadedProject | null {
	if (bytes.length < HEADER_SIZE) return null;
	for (let index = 0; index < MAGIC.length; index++) {
		if (bytes[index] !== MAGIC[index]) return null;
	}
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	let offset = 4;
	const version = view.getUint8(offset++);
	if (version !== FORMAT_VERSION) return null;
	offset++; // reserved flags

	const width = view.getUint16(offset, true);
	offset += 2;
	const height = view.getUint16(offset, true);
	offset += 2;
	const fps = clamp(view.getUint8(offset++), 1, 60);
	const frameCount = view.getUint16(offset, true);
	offset += 2;
	const layerCount = view.getUint16(offset, true);
	offset += 2;
	const metaLength = view.getUint32(offset, true);
	offset += 4;

	if (
		width < 1 ||
		width > MAX_CANVAS_SIZE ||
		height < 1 ||
		height > MAX_CANVAS_SIZE ||
		frameCount < 1 ||
		frameCount > MAX_PROJECT_FRAMES ||
		layerCount < 1 ||
		layerCount > MAX_PROJECT_LAYERS ||
		metaLength > bytes.length - offset
	) {
		return null;
	}

	let meta: ProjectMeta;
	try {
		const text = new TextDecoder().decode(
			bytes.subarray(offset, offset + metaLength),
		);
		meta = JSON.parse(text) as ProjectMeta;
	} catch {
		return null;
	}
	offset += metaLength;
	if (!meta || !Array.isArray(meta.layers) || meta.layers.length !== layerCount) {
		return null;
	}

	const layers: Layer[] = [];
	const usedLayerIds = new Set<string>();
	const storedAudio: { layer: Layer; byteLength: number }[] = [];
	for (let layerIndex = 0; layerIndex < layerCount; layerIndex++) {
		const rawLayer = meta.layers[layerIndex];
		if (!rawLayer || typeof rawLayer !== "object") return null;
		const isGroup = rawLayer.isGroup === true;
		const isAudio = rawLayer.isAudio === true && !isGroup;
		const cels: (Cel | null)[] = isGroup
			? []
			: Array.from({ length: frameCount }, () => null);

		let id =
			typeof rawLayer.id === "string" && rawLayer.id ? rawLayer.id : uid("layer");
		if (usedLayerIds.has(id)) id = uid("layer");
		usedLayerIds.add(id);

		const color = normalizeLayerColor(rawLayer.color);
		const userData = normalizeUserData(rawLayer.userData);
		const blendMode = normalizeBlendMode(rawLayer.blendMode);
		const effects = isGroup ? normalizeGroupEffects(rawLayer.effects) : [];
		const is3d = rawLayer.is3d === true && !isGroup && !isAudio;
		const scene3d = is3d
			? (parseScene3d(rawLayer.scene3d) ?? createScene3d())
			: undefined;
		let audio: AudioSource | undefined;
		if (isAudio && rawLayer.audio && typeof rawLayer.audio === "object") {
			const rawAudio = rawLayer.audio;
			const duration = Number(rawAudio.duration);
			const byteLength = Number(rawAudio.byteLength);
			if (
				Number.isFinite(duration) &&
				duration > 0 &&
				Number.isFinite(byteLength) &&
				byteLength > 0 &&
				byteLength <= MAX_AUDIO_FILE_BYTES
			) {
				const sampleRate = Number(rawAudio.sampleRate);
				const channels = Number(rawAudio.channels);
				audio = {
					name:
						typeof rawAudio.name === "string" && rawAudio.name.trim()
							? rawAudio.name.trim().slice(0, 160)
							: "Audio",
					mime:
						typeof rawAudio.mime === "string" && rawAudio.mime.trim()
							? rawAudio.mime.trim().slice(0, 120)
							: "audio/wav",
					bytes: new Uint8Array(0),
					duration: clamp(duration, 0, 24 * 60 * 60),
					peaks: normalizeAudioPeaks(rawAudio.peaks),
					...(Number.isFinite(sampleRate) && sampleRate > 0
						? { sampleRate: Math.round(sampleRate) }
						: {}),
					...(Number.isFinite(channels) && channels > 0
						? { channels: Math.min(32, Math.round(channels)) }
						: {}),
				};
			}
		}
		const audioStartFrame =
			isAudio && Number.isFinite(Number(rawLayer.audioStartFrame))
				? Math.max(0, Math.round(Number(rawLayer.audioStartFrame)))
				: undefined;
		const audioGain =
			isAudio && Number.isFinite(Number(rawLayer.audioGain))
				? Math.max(0, Math.min(2, Number(rawLayer.audioGain)))
				: undefined;
		const audioPan =
			isAudio && Number.isFinite(Number(rawLayer.audioPan))
				? Math.max(-1, Math.min(1, Number(rawLayer.audioPan)))
				: undefined;
		const audioSpeed =
			isAudio && Number.isFinite(Number(rawLayer.audioSpeed))
				? Math.max(0.25, Math.min(4, Number(rawLayer.audioSpeed)))
				: undefined;
		// A parent must already be parsed (parents precede children), which also
		// makes malformed or cyclic trees impossible.
		const parentId =
			typeof rawLayer.parentId === "string" && usedLayerIds.has(rawLayer.parentId)
				? rawLayer.parentId
				: undefined;

		const layer: Layer = {
			id,
			name:
				typeof rawLayer.name === "string" && rawLayer.name.trim()
					? rawLayer.name
					: `Layer ${layerIndex + 1}`,
			visible: rawLayer.visible !== false,
			locked: rawLayer.locked === true,
			opacity: clamp(Number(rawLayer.opacity ?? 1), 0, 1),
			cels,
			...(color ? { color } : {}),
			...(userData ? { userData } : {}),
			...(isGroup ? { isGroup: true } : {}),
			...(parentId ? { parentId } : {}),
			...(blendMode !== "normal" ? { blendMode } : {}),
			...(rawLayer.clipping === true ? { clipping: true } : {}),
			...(rawLayer.collapsed === true ? { collapsed: true } : {}),
			...(rawLayer.continuous === true ? { continuous: true } : {}),
			...(effects.length > 0 ? { effects } : {}),
			...(rawLayer.isTilemap === true && !isGroup && !isAudio
				? { isTilemap: true }
				: {}),
			...(rawLayer.isTilemap === true &&
			!isGroup &&
			!isAudio &&
			typeof rawLayer.tilesetId === "string" &&
			rawLayer.tilesetId
				? { tilesetId: rawLayer.tilesetId }
				: {}),
			...(rawLayer.isTilemap === true && rawLayer.tilePlaceOnly === true
				? { tilePlaceOnly: true }
				: {}),
			...(rawLayer.isTilemap === true &&
			Number.isFinite(Number(rawLayer.tileWidth))
				? {
						tileWidth: clamp(
							Math.round(Number(rawLayer.tileWidth)),
							1,
							MAX_TILESET_DIMENSION,
						),
					}
				: {}),
			...(rawLayer.isTilemap === true &&
			Number.isFinite(Number(rawLayer.tileHeight))
				? {
						tileHeight: clamp(
							Math.round(Number(rawLayer.tileHeight)),
							1,
							MAX_TILESET_DIMENSION,
						),
					}
				: {}),
			...(rawLayer.isTilemap === true &&
			(rawLayer.tileShape === "square" ||
				rawLayer.tileShape === "isometric" ||
				rawLayer.tileShape === "hexagonal")
				? { tileShape: rawLayer.tileShape }
				: {}),
			...(rawLayer.isTilemap === true &&
			(rawLayer.tileHexOrientation === "pointy" ||
				rawLayer.tileHexOrientation === "flat")
				? { tileHexOrientation: rawLayer.tileHexOrientation }
				: {}),
			...(is3d ? { is3d: true } : {}),
			...(scene3d ? { scene3d } : {}),
			...(isAudio ? { isAudio: true } : {}),
			...(audio ? { audio } : {}),
			...(audioStartFrame !== undefined ? { audioStartFrame } : {}),
			...(audioGain !== undefined && audioGain !== 1 ? { audioGain } : {}),
			...(audioPan !== undefined && audioPan !== 0 ? { audioPan } : {}),
			...(audioSpeed !== undefined && audioSpeed !== 1 ? { audioSpeed } : {}),
		};
		layers.push(layer);
		if (audio) {
			const rawAudio = rawLayer.audio!;
			storedAudio.push({
				layer,
				byteLength: Math.round(Number(rawAudio.byteLength)),
			});
		}
	}

	// Decode sparse/offset cels and explicit link sets. Entries are stored in
	// layer/frame order; only the first cel of each layer-local link set carries
	// pixel data, later members share its Cel object.
	const layerById = new Map(layers.map((layer) => [layer.id, layer]));
	const rawCels = Array.isArray(meta.cels) ? meta.cels : [];
	if (rawCels.length > layerCount * frameCount) return null;
	const seenCelPositions = new Set<string>();
	const linkSetCels = new Map<string, Cel>();
	let totalCelBytes = 0;
	for (const rawCel of rawCels) {
		if (!rawCel || typeof rawCel !== "object") return null;
		const layerId = typeof rawCel.layerId === "string" ? rawCel.layerId : "";
		const layer = layerById.get(layerId);
		const frame = Number(rawCel.frame);
		if (
			!layer ||
			isGroupLayer(layer) ||
			is3dLayer(layer) ||
			isAudioLayer(layer) ||
			!Number.isInteger(frame) ||
			frame < 0 ||
			frame >= frameCount
		) {
			return null;
		}
		const positionKey = `${layerId}\u0000${frame}`;
		if (seenCelPositions.has(positionKey)) return null;
		seenCelPositions.add(positionKey);
		const rawWidth = Number(rawCel.width);
		const rawHeight = Number(rawCel.height);
		if (
			!Number.isFinite(rawWidth) ||
			!Number.isFinite(rawHeight) ||
			rawWidth < 1 ||
			rawHeight < 1 ||
			rawWidth > MAX_CEL_DIMENSION ||
			rawHeight > MAX_CEL_DIMENSION
		) {
			return null;
		}
		const bounds = normalizeCelBounds({
			x: Number(rawCel.x),
			y: Number(rawCel.y),
			width: Math.round(rawWidth),
			height: Math.round(rawHeight),
		});
		const linkSet =
			typeof rawCel.linkSet === "string" && rawCel.linkSet
				? rawCel.linkSet.slice(0, 128)
				: undefined;
		const linkKey = linkSet ? `${layerId}\u0000${linkSet}` : "";
		if (linkSet) {
			const existing = linkSetCels.get(linkKey);
			if (existing) {
				layer.cels[frame] = existing;
				continue;
			}
		}
		const pixelCount = bounds.width * bounds.height;
		if (
			pixelCount <= 0 ||
			pixelCount * 4 > MAX_TOTAL_CEL_BYTES ||
			offset + 5 > bytes.length
		) {
			return null;
		}
		const method = view.getUint8(offset++);
		const length = view.getUint32(offset, true);
		offset += 4;
		if (length > bytes.length - offset) return null;
		const decoded = decodeCel(bytes, offset, length, method, pixelCount);
		totalCelBytes += decoded.pixels.byteLength;
		if (totalCelBytes > MAX_TOTAL_CEL_BYTES) return null;
		offset = decoded.nextOffset;
		const cel = createCel(
			decoded.pixels,
			bounds.width,
			bounds.height,
			bounds.x,
			bounds.y,
			linkSet,
		);
		layer.cels[frame] = cel;
		if (linkSet) linkSetCels.set(linkKey, cel);
	}

	if (offset + 4 > bytes.length) return null;
	const referenceMetaLength = view.getUint32(offset, true);
	offset += 4;
	if (referenceMetaLength > bytes.length - offset) return null;

	let referenceMeta: ReferenceMeta[];
	try {
		referenceMeta = JSON.parse(
			new TextDecoder().decode(
				bytes.subarray(offset, offset + referenceMetaLength),
			),
		) as ReferenceMeta[];
	} catch {
		return null;
	}
	offset += referenceMetaLength;
	if (!Array.isArray(referenceMeta) || referenceMeta.length > MAX_REFERENCE_COUNT) {
		return null;
	}

	const references: ReferenceImage[] = [];
	let totalReferenceBytes = 0;
	for (const rawReference of referenceMeta) {
		if (!rawReference || typeof rawReference !== "object") return null;
		if (offset + 4 > bytes.length) return null;
		const length = view.getUint32(offset, true);
		offset += 4;
		if (
			length !== rawReference.byteLength ||
			length > MAX_REFERENCE_BYTES ||
			length > bytes.length - offset
		) {
			return null;
		}
		totalReferenceBytes += length;
		if (totalReferenceBytes > MAX_TOTAL_REFERENCE_BYTES) return null;

		const imageWidth = clamp(
			Math.round(Number(rawReference.imageWidth) || 1),
			1,
			16384,
		);
		const imageHeight = clamp(
			Math.round(Number(rawReference.imageHeight) || 1),
			1,
			16384,
		);
		const width = clamp(
			Number.isFinite(Number(rawReference.width))
				? Math.round(Number(rawReference.width))
				: imageWidth,
			1,
			16384,
		);
		const height = clamp(
			Number.isFinite(Number(rawReference.height))
				? Math.round(Number(rawReference.height))
				: imageHeight,
			1,
			16384,
		);

		references.push({
			id:
				typeof rawReference.id === "string" && rawReference.id
					? rawReference.id
					: uid("reference"),
			name:
				typeof rawReference.name === "string" && rawReference.name.trim()
					? rawReference.name
					: `Reference ${references.length + 1}`,
			bytes: bytes.slice(offset, offset + length),
			mime:
				typeof rawReference.mime === "string" && rawReference.mime
					? rawReference.mime.slice(0, 120)
					: "image/png",
			imageWidth,
			imageHeight,
			x: Number.isFinite(Number(rawReference.x)) ? Number(rawReference.x) : 0,
			y: Number.isFinite(Number(rawReference.y)) ? Number(rawReference.y) : 0,
			width,
			height,
			rotation: Number.isFinite(Number(rawReference.rotation))
				? Number(rawReference.rotation)
				: 0,
			opacity: clamp(Number(rawReference.opacity ?? 1), 0, 1),
			visible: rawReference.visible !== false,
			locked: rawReference.locked === true,
		});
		offset += length;
	}

	// Tileset metadata is parsed with the rest of the document, while tile
	// pixel data and tilemap grids follow the reference-board section.
	const rawTilesets = Array.isArray(meta.tilesets) ? meta.tilesets : [];
	if (rawTilesets.length > 256) return null;
	if (offset + 4 > bytes.length) return null;
	const storedTilesetCount = view.getUint32(offset, true);
	offset += 4;
	if (storedTilesetCount !== rawTilesets.length) return null;

	const tilesets: Tileset[] = [];
	const usedTilesetIds = new Set<string>();
	for (const rawTileset of rawTilesets) {
		if (!rawTileset || typeof rawTileset !== "object") return null;
		const tileWidth = clamp(
			Math.round(Number(rawTileset.tileWidth) || 1),
			1,
			MAX_TILESET_DIMENSION,
		);
		const tileHeight = clamp(
			Math.round(Number(rawTileset.tileHeight) || 1),
			1,
			MAX_TILESET_DIMENSION,
		);
		const shape: TileShape =
			rawTileset.shape === "isometric" || rawTileset.shape === "hexagonal"
				? rawTileset.shape
				: "square";
		const hexOrientation: TileHexOrientation =
			rawTileset.hexOrientation === "flat" ? "flat" : "pointy";
		const rawTiles = Array.isArray(rawTileset.tiles)
			? rawTileset.tiles
			: [];
		if (rawTiles.length > MAX_TILESET_TILES) return null;
		let tilesetId =
			typeof rawTileset.id === "string" && rawTileset.id
				? rawTileset.id
				: uid("tileset");
		if (usedTilesetIds.has(tilesetId)) tilesetId = uid("tileset");
		usedTilesetIds.add(tilesetId);

		const tiles: TileDef[] = [];
		for (const rawTile of rawTiles) {
			if (offset + 5 > bytes.length) return null;
			const method = view.getUint8(offset++);
			const length = view.getUint32(offset, true);
			offset += 4;
			if (length > bytes.length - offset) return null;
			const decoded = decodeCel(
				bytes,
				offset,
				length,
				method,
				tileWidth * tileHeight,
			);
			offset = decoded.nextOffset;
			const entry = rawTile && typeof rawTile === "object" ? rawTile : {};
			const tile: TileDef = { pixels: decoded.pixels };
			if (Number.isFinite(Number(entry.probability))) {
				tile.probability = clamp(Number(entry.probability), 0, 100);
			}
			if (Number.isFinite(Number(entry.peering))) {
				tile.peering = Math.round(Number(entry.peering)) & 0xff;
			}
			tiles.push(tile);
		}

		tilesets.push({
			id: tilesetId,
			name:
				typeof rawTileset.name === "string" && rawTileset.name.trim()
					? rawTileset.name.slice(0, 60)
					: `Tileset ${tilesets.length + 1}`,
			tileWidth,
			tileHeight,
			shape,
			...(shape === "hexagonal" ? { hexOrientation } : {}),
			tiles,
		});
	}

	const tilemapLayers = layers.filter(
		(layer) => layer.isTilemap === true && !isGroupLayer(layer),
	);
	if (offset + 4 > bytes.length) return null;
	const storedTilemapLayerCount = view.getUint32(offset, true);
	offset += 4;
	if (storedTilemapLayerCount !== tilemapLayers.length) return null;
	const maxTilemapCells = 4_000_000;
	for (const layer of tilemapLayers) {
		const grids: TilemapCel[] = [];
		for (let frame = 0; frame < frameCount; frame++) {
			if (offset + 4 > bytes.length) return null;
			const cols = view.getUint16(offset, true);
			offset += 2;
			const rows = view.getUint16(offset, true);
			offset += 2;
			const count = cols * rows;
			if (cols < 1 || rows < 1 || count > maxTilemapCells) return null;
			if (offset + count * 5 > bytes.length) return null;
			const cells = new Int32Array(count);
			for (let index = 0; index < count; index++) {
				cells[index] = view.getInt32(offset, true);
				offset += 4;
			}
			const transforms = new Uint8Array(count);
			let hasTransform = false;
			for (let index = 0; index < count; index++) {
				const value = view.getUint8(offset++) & 15;
				transforms[index] = value;
				if (value !== 0) hasTransform = true;
			}
			grids.push(
				createTilemapCel(
					cols,
					rows,
					cells,
					hasTransform ? transforms : undefined,
				),
			);
		}
		layer.tilemaps = grids;
	}

	if (offset + 4 > bytes.length) return null;
	const storedAudioCount = view.getUint32(offset, true);
	offset += 4;
	if (storedAudioCount !== storedAudio.length) return null;
	let totalAudioBytes = 0;
	for (const entry of storedAudio) {
		if (offset + 4 > bytes.length) return null;
		const length = view.getUint32(offset, true);
		offset += 4;
		if (
			length !== entry.byteLength ||
			length > MAX_AUDIO_FILE_BYTES ||
			length > bytes.length - offset
		) {
			return null;
		}
		totalAudioBytes += length;
		if (totalAudioBytes > MAX_TOTAL_AUDIO_BYTES) return null;
		entry.layer.audio!.bytes = bytes.slice(offset, offset + length);
		offset += length;
	}

	if (offset !== bytes.length) return null;

	const activeFrame = clamp(
		Math.round(Number(meta.activeFrame) || 0),
		0,
		frameCount - 1,
	);
	const activeLayerId =
		typeof meta.activeLayerId === "string" &&
		layers.some((layer) => layer.id === meta.activeLayerId)
			? meta.activeLayerId
			: layers[0]!.id;

	const rawFrames = Array.isArray(meta.frames) ? meta.frames : [];
	const frames: Frame[] = Array.from({ length: frameCount }, (_, index) => {
		const frame: Frame = { id: uid("frame") };
		const raw = rawFrames[index];
		if (raw && typeof raw === "object") {
			const duration = Number(raw.duration);
			if (Number.isFinite(duration)) {
				frame.duration = clamp(
					Math.round(duration),
					MIN_FRAME_DURATION,
					MAX_FRAME_DURATION,
				);
			}
			const userData = normalizeUserData(raw.userData);
			if (userData) frame.userData = userData;
		}
		return frame;
	});
	const tags = normalizeTags(meta.tags, frameCount);
	const paletteState = normalizePaletteState(
		meta.palettes,
		meta.activePaletteId,
		meta.paletteLocked,
	);

	const animationMode = normalizeAnimationMode(meta.animationMode);
	const animationLoop =
		typeof meta.animationLoop === "boolean" ? meta.animationLoop : true;
	const colorMode = meta.colorMode === "indexed" ? "indexed" : "rgba";
	const guides = normalizeGuides(meta.guides, width, height);

	// Reconstruct per-cel properties from frame-index metadata (frame ids are
	// regenerated on load, so properties store indices in the file).
	let celProps:
		| Record<string, { opacity?: number; zIndex?: number; userData?: string }>
		| undefined;
	if (Array.isArray(meta.celProps)) {
		celProps = {};
		for (const raw of meta.celProps) {
			if (!raw || typeof raw !== "object") continue;
			const layer = layerById.get(String(raw.layerId));
			const frame = frames[Number(raw.frame)];
			if (!layer || !frame || isGroupLayer(layer)) continue;
			const entry: { opacity?: number; zIndex?: number; userData?: string } = {};
			if (Number.isFinite(Number(raw.opacity))) {
				const opacity = clamp(Number(raw.opacity), 0, 1);
				if (opacity < 1) entry.opacity = opacity;
			}
			if (Number.isFinite(Number(raw.zIndex)) && Number(raw.zIndex) !== 0) {
				entry.zIndex = Math.round(Number(raw.zIndex));
			}
			const userData = normalizeUserData(raw.userData);
			if (userData) entry.userData = userData;
			if (
				entry.opacity !== undefined ||
				entry.zIndex !== undefined ||
				entry.userData !== undefined
			) {
				celProps[celKey(layer.id, frame.id)] = entry;
			}
		}
		if (Object.keys(celProps).length === 0) celProps = undefined;
	}

	const rawSlices = Array.isArray(meta.slices) ? meta.slices : [];
	if (rawSlices.length > MAX_PROJECT_SLICES) return null;
	const slices: Slice[] = [];
	const usedSliceIds = new Set<string>();
	for (const rawSlice of rawSlices) {
		const slice = parseStoredSlice(rawSlice, width, height, frames.length);
		if (!slice) continue;
		let id = slice.id || uid("slice");
		if (usedSliceIds.has(id)) id = uid("slice");
		slice.id = id;
		if (validateSliceRect(slices, slice, width, height) !== null) continue;
		usedSliceIds.add(id);
		slices.push(slice);
	}
	const projectUserData = normalizeUserData(meta.userData);

	const doc: PixelDoc = {
		width,
		height,
		fps,
		frames,
		...(tags.length ? { tags } : {}),
		palettes: paletteState.palettes,
		activePaletteId: paletteState.activeId,
		...(paletteState.locked ? { paletteLocked: true } : {}),
		layers,
		references,
		animationMode,
		animationLoop,
		...(colorMode === "indexed" ? { colorMode } : {}),
		...(guides.length ? { guides } : {}),
		...(celProps ? { celProps } : {}),
		...(tilesets.length ? { tilesets } : {}),
		...(slices.length ? { slices } : {}),
		...(projectUserData ? { userData: projectUserData } : {}),
	};
	// 3D layers derive their raster cels from the shared scene; regenerate them
	// on load instead of storing the rendered pixels.
	for (const layer of doc.layers) {
		if (!is3dLayer(layer) || !layer.scene3d) continue;
		for (let frame = 0; frame < frameCount; frame++) {
			const rendered = renderScene3dFrame(
				layer.scene3d,
				frame,
				width,
				height,
			);
			layer.cels[frame] =
				celFromCanvas(rendered, width, height, {
					trim: true,
					keepEmpty: true,
				}) ?? createEmptyCel();
		}
	}
	return {
		doc,
		activeFrame,
		activeLayerId,
		name: typeof meta.name === "string" ? meta.name : "Untitled",
	};
}

/** Parses a binary PXSP project. */
export function parseProject(
	raw: ArrayBuffer | Uint8Array,
): LoadedProject | null {
	const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
	if (bytes.length < HEADER_SIZE) return null;
	for (let index = 0; index < MAGIC.length; index++) {
		if (bytes[index] !== MAGIC[index]) return null;
	}
	try {
		return parseProjectBinary(bytes);
	} catch {
		return null;
	}
}

export async function readProjectFile(file: File): Promise<LoadedProject | null> {
	if (file.size > MAX_PROJECT_FILE_BYTES) return null;
	const buffer = await file.arrayBuffer();
	return parseProject(buffer);
}
