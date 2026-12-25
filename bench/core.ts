/**
 * Deterministic core benchmarks for Pixel Spell.
 *
 * These exercise the pure editor modules (no DOM). Run with:
 *   node bench/run.mjs
 *
 * The harness bundles this file with rolldown and executes it in Node so the
 * exact TypeScript sources used by the app are measured.
 */
import {
	audioLayerWindow,
	isAudioLayer,
	isAudioLayerAudible,
	parseWavAudio,
} from "../src/lib/editor/audio.js";
import { MAX_CANVAS_SIZE } from "../src/lib/editor/canvas.js";
import { CANVAS_SIZE_PRESETS } from "../src/lib/editor/canvas-presets.js";
import {
	celToCanvas,
	createCel,
	resizeCelBounds,
	resizeCelToCanvas,
	scaleCelToCanvas,
	tightenCel,
} from "../src/lib/editor/cel.js";
import { hexToRgb, packColor, unpackColor } from "../src/lib/editor/color.js";
import {
	COLOR_MODELS,
	channelTrack,
	formatChannelValue,
	rgbLuma,
} from "../src/lib/editor/color-spaces.js";
import {
	animationSequence,
	cloneDoc,
	compositeFrame,
	compositeFrameCachedIncremental,
	createAudioLayer,
	createDoc,
	createGroup,
	createLayer,
	isGroupLayer,
	normalizeAnimationMode,
} from "../src/lib/editor/doc.js";
import {
	blurPixels,
	fillPixels,
	gradientPixels,
	jumblePixels,
	paintBrush,
	plotShape,
	sprayPixels,
	stampMask,
} from "../src/lib/editor/draw.js";
import {
	BUILTIN_BRUSHES,
	brushMaskFor,
	brushPreviewMask,
} from "../src/lib/editor/brush.js";
import {
	BUILTIN_DITHER_PATTERNS,
	ditherAllows,
	ditherPatternAt,
} from "../src/lib/editor/dither.js";
import {
	normalizeColorBlindnessType,
	simulateColorVisionHex,
	simulateColorVisionPixels,
} from "../src/lib/editor/colorblind.js";
import { ditherPixels } from "../src/lib/editor/dither-filter.js";
import {
	decodeMask,
	encodeMask,
	maskFromRows,
	maskFromSelection,
	scaleMaskToLongest,
} from "../src/lib/editor/mask.js";
import {
	createPaletteMatcher,
	snapDocToPalette,
	snapHexToPalette,
	snapPixelsToPalette,
	snapRegionToPalette,
} from "../src/lib/editor/indexed.js";
import { buildIndexedImage, encodeIndexedPng } from "../src/lib/editor/indexed-png.js";
import {
	cropExportDocToRect,
	exportDocForLayers,
	exportGif,
	sheetAnimations,
	sheetFrameInfos,
	sheetMetadata,
	sheetTagRanges,
	sliceMetadata,
} from "../src/lib/editor/export.js";
import {
	countColorReplacement,
	dropShadowPixels,
	outlinePixels,
	replaceColorPixels,
} from "../src/lib/editor/filters.js";
import {
	applyGroupEffect,
	createGroupEffect,
	groupEffectSummary,
	normalizeGroupEffects,
} from "../src/lib/editor/group-effects.js";
import {
	buildGradientLut,
	defaultGradientStops,
	gradientMapPixels,
	normalizeGradientStops,
	sampleGradientHex,
} from "../src/lib/editor/gradient-map.js";
import {
	ISO_BOX_STATE,
	constrainIsoBoxAngle,
	constrainIsoBoxPoint,
	generateIsometricBox,
	isoBoxEdgePoints,
	isoBoxEdges,
	shadeIsoBoxColor,
} from "../src/lib/editor/isometric-box.js";
import { parseProject, serializeProject } from "../src/lib/editor/file.js";
import {
	clearTrackValue,
	cloneScene3d,
	createObject3d,
	createScene3d,
	hasExplicitTrackKey,
	isValidTargetProperty,
	parseScene3d,
	remapScene3dFrames,
	resolveObject3d,
	serializeScene3d,
	setSceneBaseProperty,
	setTrackValue,
	shiftScene3dTracksForInsert,
	type Scene3DData,
} from "../src/lib/editor/scene3d.js";
import { renderScene3dFrame, raycastScene3d } from "../src/lib/editor/render3d.js";
import {
	createSolidTexture3d,
	stampTextureAtUV,
} from "../src/lib/editor/mesh3d.js";
import { parseGltfDocument, parseObjText } from "../src/lib/editor/model3d-import.js";
import { buildGizmoGeometry, hitTestGizmo } from "../src/lib/editor/gizmo3d.js";
import {
	centerRectToNineSlice,
	nineSliceToCenterRect,
	remapSlicesForFrameMapping,
	sliceAsepriteColor,
	sliceGeometryAt,
	sliceKeyList,
	sliceWithFrameGeometries,
	stretchNineSlicePixels,
	validatePivot,
	validateSliceRect,
} from "../src/lib/editor/slice.js";
import {
	autotileTileAt,
	buildGodotTileset,
	composeTilesetSheet,
	createTilemapCel,
	createTileset,
	rasterizeTilemap,
	tileCellAt,
	tileCellOrigin,
	tileGridSize,
	geometryFor,
} from "../src/lib/editor/tilemap.js";
import {
	LAYER_COLOR_PRESETS,
	layerTint,
	normalizeLayerColor,
} from "../src/lib/editor/layer-color.js";
import {
	createDefaultPalette,
	isUnmodifiedDefaultPalette,
	nearestPaletteColor,
	reorderPaletteColor,
	sortPaletteColors,
} from "../src/lib/editor/palette.js";
import {
	buildPaletteCycleMap,
	paletteCycleColors,
	paletteCyclePeriod,
	paletteShiftForStep,
	remapPalettePixels,
} from "../src/lib/editor/palette-cycle.js";
import {
	analyzePaletteCoverage,
	unusedPaletteColors,
} from "../src/lib/editor/palette-analysis.js";
import { generatePaletteRamp } from "../src/lib/editor/palette-ramp.js";
import {
	shiftTagsForInsert,
	tagPlaybackSequence,
	tagsAfterDelete,
	tagsAfterReorder,
} from "../src/lib/editor/tags.js";
import {
	lassoSelectionMask,
	magicWandMask,
	selectionBounds,
} from "../src/lib/editor/selection.js";
import {
	rotateRotsprite,
	transformSelection,
	warpScaleSkew,
} from "../src/lib/editor/transform.js";
import { buildTimelapseDoc } from "../src/lib/editor/timelapse.js";
import {
	computeTweenSourceRect,
	normalizeTweenOptions,
	overlayTweenCel,
	parseTweenEasing,
	transformCelForTween,
	tweenEasedProgress,
	tweenEasingId,
	tweenPoses,
} from "../src/lib/editor/tween.js";
import type { BlendMode, MirrorAxis, PixelDoc } from "../src/lib/editor/types.js";

function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function makeDoc(
	width: number,
	height: number,
	layerCount: number,
	frameCount: number,
	seed = 1,
): PixelDoc {
	const random = mulberry32(seed);
	const doc = createDoc(width, height);
	doc.frames = Array.from({ length: frameCount }, (_, index) => ({
		id: `frame-${index}`,
	}));
	doc.layers = [];
	for (let layerIndex = 0; layerIndex < layerCount; layerIndex++) {
		const cels = [];
		for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
			const pixels = new Uint32Array(width * height);
			// Sparse pixel-art style content: ~18% coverage, a few flat colors.
			for (let index = 0; index < pixels.length; index++) {
				if (random() > 0.18) continue;
				const paletteIndex = Math.floor(random() * 8);
				const alpha = random() > 0.85 ? 128 : 255;
				pixels[index] = packColor(
					["#000000", "#1d2b53", "#7e2553", "#008751", "#ab5236", "#ff004d", "#29adff", "#ffec27"][
						paletteIndex
					]!,
					alpha,
				);
			}
			cels.push(createCel(pixels, width, height));
		}
		doc.layers.push({
			id: `layer-${layerIndex}`,
			name: `Layer ${layerIndex + 1}`,
			visible: true,
			locked: false,
			opacity: layerIndex === 1 ? 0.55 : 1,
			cels,
		});
	}
	return doc;
}

function makeFlatCel(width: number, height: number, seed = 2): Uint32Array {
	const random = mulberry32(seed);
	const cel = new Uint32Array(width * height);
	for (let index = 0; index < cel.length; index++) {
		if (random() > 0.45) continue;
		cel[index] = packColor(
			["#000000", "#1d2b53", "#7e2553", "#008751", "#ab5236"][
				Math.floor(random() * 5)
			]!,
			255,
		);
	}
	return cel;
}

function measure(label: string, iterations: number, warmup: number, fn: () => void): number {
	for (let index = 0; index < warmup; index++) fn();
	const samples: number[] = [];
	for (let index = 0; index < iterations; index++) {
		const start = performance.now();
		fn();
		samples.push(performance.now() - start);
	}
	samples.sort((a, b) => a - b);
	const median = samples[Math.floor(samples.length / 2)]!;
	const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
	results[label] = { median, mean, min: samples[0]!, max: samples[samples.length - 1]! };
	return median;
}

const results: Record<string, { median: number; mean: number; min: number; max: number }> = {};

// --- Document compositing -------------------------------------------------
const compositeDoc = makeDoc(512, 512, 4, 6, 7);
measure("compositeFrame 512x512x4 (per frame)", 12, 3, () => {
	for (let frame = 0; frame < compositeDoc.frames.length; frame++) {
		compositeFrame(compositeDoc, frame);
	}
});

const smallCompositeDoc = makeDoc(128, 128, 6, 20, 11);
measure("compositeFrame 128x128x6 (per frame)", 20, 5, () => {
	for (let frame = 0; frame < smallCompositeDoc.frames.length; frame++) {
		compositeFrame(smallCompositeDoc, frame);
	}
});

// Incremental compositing: with a warm cache, editing a single layer should
// recomposite only that layer and the layers above it.
const incrementalDoc = makeDoc(512, 512, 8, 6, 61);
measure("compositeFrame 512x512x8 (per frame)", 12, 3, () => {
	for (let frame = 0; frame < incrementalDoc.frames.length; frame++) {
		compositeFrame(incrementalDoc, frame);
	}
});
compositeFrameCachedIncremental(incrementalDoc, 0, 0, 0, "layer-0");
measure("compositeFrameIncremental 512x512x8 (edit top layer)", 12, 3, () => {
	compositeFrameCachedIncremental(incrementalDoc, 0, 0, 0, "layer-7");
});

measure("cloneDoc 512x512x4x6", 8, 2, () => {
	cloneDoc(compositeDoc);
});


// --- Drawing --------------------------------------------------------------
const width = 512;
const height = 512;
const cel = makeFlatCel(width, height);
const mirrors: MirrorAxis[] = [
	{ kind: "x", position: height / 2 },
	{ kind: "y", position: width / 2 },
];

measure("fillPixels full 512x512", 20, 3, () => {
	const working = new Uint32Array(cel);
	fillPixels(working, width, height, 0, 0, 0xffffffff, 0, true);
});

measure("gradientPixels full 512x512 bayer4", 10, 2, () => {
	const working = new Uint32Array(cel);
	gradientPixels(
		working,
		width,
		height,
		0,
		0,
		width,
		height,
		0xff0000ff,
		0xffff0000,
		0,
		true,
		"linear",
		"bayer4",
	);
});

measure("blurPixels r16 512x512", 20, 3, () => {
	const working = new Uint32Array(cel);
	blurPixels(working, width, height, 256, 256, 16, 50);
});

measure("jumblePixels r16 512x512", 20, 3, () => {
	const working = new Uint32Array(cel);
	jumblePixels(working, width, height, 256, 256, 16, 50);
});

measure("paintBrush 10k stamps size4 + 2 mirrors", 20, 3, () => {
	const working = new Uint32Array(cel);
	for (let index = 0; index < 10_000; index++) {
		paintBrush(
			working,
			width,
			height,
			index % width,
			(index * 7) % height,
			4,
			0xff00ff00,
			mirrors,
		);
	}
});

measure("stampMask 16x16 10k stamps", 10, 2, () => {
	const working = new Uint32Array(cel);
	const mask = brushMaskFor(BUILTIN_BRUSHES[1]!, 16);
	for (let index = 0; index < 10_000; index++) {
		stampMask(working, width, height, index % width, (index * 7) % height, {
			mask,
			color: 0xff00ff00,
			mirrors,
		});
	}
});

measure("ditherPixels ordered 512x512", 10, 2, () => {
	const working = new Uint32Array(cel);
	ditherPixels(working, width, height, {
		method: "ordered",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "two-color",
		lightColor: 0xffffffff,
		darkColor: 0xff000000,
	});
});

const benchPalette = Array.from({ length: 32 }, (_, index) =>
	packColor(
		`#${((index * 0x0f1f3f) & 0xffffff).toString(16).padStart(6, "0")}`,
	),
);
measure("ditherPixels palette 512x512", 5, 1, () => {
	const working = new Uint32Array(cel);
	ditherPixels(working, width, height, {
		method: "ordered",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "palette",
		lightColor: 0xffffffff,
		darkColor: 0xff000000,
		palette: benchPalette,
	});
});

measure("ditherPixels floyd 512x512", 5, 1, () => {
	const working = new Uint32Array(cel);
	ditherPixels(working, width, height, {
		method: "diffusion",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "two-color",
		lightColor: 0xffffffff,
		darkColor: 0xff000000,
	});
});

const benchGradientStops = defaultGradientStops();
measure("gradientMapPixels 512x512", 10, 2, () => {
	const working = new Uint32Array(cel);
	gradientMapPixels(working, width, height, {
		stops: benchGradientStops,
		space: "rgb",
		source: "luminance",
	});
});

measure("simulateColorVisionPixels deuteranopia 512x512", 5, 1, () => {
	simulateColorVisionPixels(cel, width, height, {
		type: "deuteranopia",
		intensity: 100,
	});
});

measure("plotShape star 256x256 outline", 100, 10, () => {
	const working = new Uint32Array(width * height);
	plotShape("star", 32, 32, 288, 288, false, (x, y) => {
		if (x >= 0 && x < width && y >= 0 && y < height) working[y * width + x] = 0xffffffff;
	});
});

measure("sprayPixels r16 400 shots", 50, 5, () => {
	const working = new Uint32Array(cel);
	sprayPixels(working, width, height, 256, 256, 16, 400, 0xff00ff00, mirrors);
});

// --- Selection ------------------------------------------------------------
measure("magicWandMask 512x512", 20, 3, () => {
	magicWandMask(cel, width, height, 10, 10, false);
});

const fullMask = new Uint8Array(width * height).fill(1);
measure("selectionBounds full 512x512", 100, 10, () => {
	selectionBounds(fullMask, width, height);
});

const lassoPoints = Array.from({ length: 240 }, (_, index) => {
	const angle = (index / 240) * Math.PI * 2;
	return { x: 256 + Math.cos(angle) * 200, y: 256 + Math.sin(angle) * 180 };
});
measure("lassoSelectionMask 240 points", 50, 5, () => {
	lassoSelectionMask(lassoPoints, width, height);
});

// --- Project files --------------------------------------------------------
const projectDoc = makeDoc(256, 256, 4, 12, 21);
const palette = [
	"#000000",
	"#1d2b53",
	"#7e2553",
	"#008751",
	"#ab5236",
	"#ff004d",
	"#29adff",
	"#ffec27",
];

let serialized = new Uint8Array();
measure("serializeProject 256x256x4x12", 6, 1, () => {
	serialized = serializeProject(projectDoc, "Benchmark", 3, "layer-0");
});
results["serializeProject bytes"] = {
	median: serialized.byteLength,
	mean: serialized.byteLength,
	min: serialized.byteLength,
	max: serialized.byteLength,
};
measure("parseProject 256x256x4x12", 6, 1, () => {
	const parsed = parseProject(serialized);
	if (!parsed) throw new Error("parseProject failed");
});

function assertProjectRoundtrip(doc: PixelDoc, label: string): void {
	const bytes = serializeProject(doc, label, 0, doc.layers[0]!.id);
	const parsed = parseProject(bytes);
	if (!parsed) throw new Error(`${label}: parse failed`);
	if (parsed.doc.width !== doc.width || parsed.doc.height !== doc.height) {
		throw new Error(`${label}: dimensions changed`);
	}
	if (parsed.doc.layers.length !== doc.layers.length) {
		throw new Error(`${label}: layer count changed`);
	}
	if (parsed.doc.references.length !== doc.references.length) {
		throw new Error(`${label}: reference count changed`);
	}
	if (parsed.doc.frames.length !== doc.frames.length) {
		throw new Error(`${label}: frame count changed`);
	}
	const guides = doc.guides ?? [];
	const restoredGuides = parsed.doc.guides ?? [];
	if (restoredGuides.length !== guides.length) {
		throw new Error(`${label}: guide count changed`);
	}
	for (let index = 0; index < guides.length; index++) {
		const original = guides[index]!;
		const restored = restoredGuides[index]!;
		if (
			original.orientation !== restored.orientation ||
			original.position !== restored.position
		) {
			throw new Error(`${label}: guide changed`);
		}
	}
	for (let index = 0; index < doc.frames.length; index++) {
		const original = doc.frames[index]!;
		const restored = parsed.doc.frames[index]!;
		if ((original.duration ?? null) !== (restored.duration ?? null)) {
			throw new Error(`${label}: frame duration changed`);
		}
	}
	const originalTags = doc.tags ?? [];
	const restoredTags = parsed.doc.tags ?? [];
	if (originalTags.length !== restoredTags.length) {
		throw new Error(`${label}: tag count changed`);
	}
	for (let index = 0; index < originalTags.length; index++) {
		const original = originalTags[index]!;
		const restored = restoredTags[index]!;
		if (
			original.id !== restored.id ||
			original.name !== restored.name ||
			original.from !== restored.from ||
			original.to !== restored.to ||
			(original.color ?? null) !== (restored.color ?? null) ||
			(original.direction ?? null) !== (restored.direction ?? null) ||
			(original.repeat ?? null) !== (restored.repeat ?? null) ||
			(original.userData ?? null) !== (restored.userData ?? null)
		) {
			throw new Error(`${label}: tag changed`);
		}
	}
	if (
		JSON.stringify(doc.palettes ?? null) !==
			JSON.stringify(parsed.doc.palettes ?? null) ||
		(doc.activePaletteId ?? null) !== (parsed.doc.activePaletteId ?? null) ||
		(doc.paletteLocked === true) !== (parsed.doc.paletteLocked === true)
	) {
		throw new Error(`${label}: palette state changed`);
	}
	if (
		normalizeAnimationMode(doc.animationMode) !==
			normalizeAnimationMode(parsed.doc.animationMode) ||
		(doc.animationLoop !== false) !== (parsed.doc.animationLoop !== false)
	) {
		throw new Error(`${label}: animation settings changed`);
	}
	if (
		(doc.colorMode === "indexed" ? "indexed" : "rgba") !==
		(parsed.doc.colorMode === "indexed" ? "indexed" : "rgba")
	) {
		throw new Error(`${label}: color mode changed`);
	}
	for (let layerIndex = 0; layerIndex < doc.layers.length; layerIndex++) {
		const originalLayer = doc.layers[layerIndex]!;
		const restoredLayer = parsed.doc.layers[layerIndex]!;
		if (originalLayer.color !== restoredLayer.color) {
			throw new Error(`${label}: layer color changed`);
		}
		if (originalLayer.locked !== restoredLayer.locked) {
			throw new Error(`${label}: layer lock changed`);
		}
		if (isAudioLayer(originalLayer) !== isAudioLayer(restoredLayer)) {
			throw new Error(`${label}: audio layer kind changed`);
		}
		if (isAudioLayer(originalLayer)) {
			if (
				(originalLayer.audioStartFrame ?? 0) !== (restoredLayer.audioStartFrame ?? 0) ||
				(originalLayer.audioGain ?? 1) !== (restoredLayer.audioGain ?? 1) ||
				(originalLayer.audioPan ?? 0) !== (restoredLayer.audioPan ?? 0) ||
				(originalLayer.audioSpeed ?? 1) !== (restoredLayer.audioSpeed ?? 1)
			) {
				throw new Error(`${label}: audio layer settings changed`);
			}
			const originalAudio = originalLayer.audio;
			const restoredAudio = restoredLayer.audio;
			if (!!originalAudio !== !!restoredAudio) {
				throw new Error(`${label}: audio presence changed`);
			}
			if (originalAudio && restoredAudio) {
				if (
					originalAudio.name !== restoredAudio.name ||
					originalAudio.mime !== restoredAudio.mime ||
					originalAudio.duration !== restoredAudio.duration ||
					JSON.stringify(originalAudio.peaks) !== JSON.stringify(restoredAudio.peaks) ||
					originalAudio.bytes.length !== restoredAudio.bytes.length
				) {
					throw new Error(`${label}: audio metadata changed`);
				}
				for (let index = 0; index < originalAudio.bytes.length; index++) {
					if (originalAudio.bytes[index] !== restoredAudio.bytes[index]) {
						throw new Error(`${label}: audio bytes changed`);
					}
				}
			}
		}
		for (let frame = 0; frame < doc.frames.length; frame++) {
			const original = originalLayer.cels[frame] ?? null;
			const restored = restoredLayer.cels[frame] ?? null;
			if ((original === null) !== (restored === null)) {
				throw new Error(`${label}: cel presence changed`);
			}
			if (!original || !restored) continue;
			if (
				original.x !== restored.x ||
				original.y !== restored.y ||
				original.width !== restored.width ||
				original.height !== restored.height
			) {
				throw new Error(`${label}: cel bounds changed`);
			}
			if (original.pixels.length !== restored.pixels.length) {
				throw new Error(`${label}: cel length changed`);
			}
			for (let index = 0; index < original.pixels.length; index++) {
				if (original.pixels[index] !== restored.pixels[index]) {
					throw new Error(`${label}: pixel mismatch`);
				}
			}
		}
	}
	const originalSlices = doc.slices ?? [];
	const restoredSlices = parsed.doc.slices ?? [];
	if (originalSlices.length !== restoredSlices.length) {
		throw new Error(`${label}: slice count changed`);
	}
	for (let index = 0; index < originalSlices.length; index++) {
		const original = originalSlices[index]!;
		const restored = restoredSlices[index]!;
		if (
			original.id !== restored.id ||
			original.name !== restored.name ||
			original.x !== restored.x ||
			original.y !== restored.y ||
			original.width !== restored.width ||
			original.height !== restored.height ||
			(original.color ?? null) !== (restored.color ?? null) ||
			(original.userData ?? null) !== (restored.userData ?? null) ||
			JSON.stringify(original.properties ?? null) !==
				JSON.stringify(restored.properties ?? null) ||
			JSON.stringify(original.keys ?? null) !==
				JSON.stringify(restored.keys ?? null)
		) {
			throw new Error(`${label}: slice geometry or metadata changed`);
		}
		if (
			JSON.stringify(original.nineSlice ?? null) !==
				JSON.stringify(restored.nineSlice ?? null) ||
			JSON.stringify(original.pivot ?? null) !==
				JSON.stringify(restored.pivot ?? null)
		) {
			throw new Error(`${label}: slice nine-slice or pivot changed`);
		}
	}
	for (let index = 0; index < doc.references.length; index++) {
		const original = doc.references[index]!;
		const restored = parsed.doc.references[index]!;
		if (original.id !== restored.id || original.name !== restored.name) {
			throw new Error(`${label}: reference identity changed`);
		}
		if (original.bytes.length !== restored.bytes.length) {
			throw new Error(`${label}: reference byte length changed`);
		}
		for (let byte = 0; byte < original.bytes.length; byte++) {
			if (original.bytes[byte] !== restored.bytes[byte]) {
				throw new Error(`${label}: reference bytes changed`);
			}
		}
		if (
			original.x !== restored.x ||
			original.y !== restored.y ||
			original.width !== restored.width ||
			original.height !== restored.height ||
			original.opacity !== restored.opacity
		) {
			throw new Error(`${label}: reference transform changed`);
		}
	}
}

function assertAudioLayers(): void {
	const sampleRate = 8000;
	const frames = 800;
	const bytes = new Uint8Array(44 + frames * 2);
	const view = new DataView(bytes.buffer);
	const writeText = (offset: number, text: string): void => {
		for (let index = 0; index < text.length; index++) {
			view.setUint8(offset + index, text.charCodeAt(index));
		}
	};
	writeText(0, "RIFF");
	view.setUint32(4, 36 + frames * 2, true);
	writeText(8, "WAVE");
	writeText(12, "fmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, sampleRate, true);
	view.setUint32(28, sampleRate * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	writeText(36, "data");
	view.setUint32(40, frames * 2, true);
	for (let index = 0; index < frames; index++) {
		view.setInt16(44 + index * 2, Math.round(Math.sin(index / 20) * 12000), true);
	}
	const wav = parseWavAudio(bytes);
	if (!wav || Math.abs(wav.duration - 0.1) > 0.0001) {
		throw new Error("WAV parsing changed");
	}
	if (wav.peaks.length !== 512 || !wav.peaks.some((value) => value > 0)) {
		throw new Error("WAV peaks changed");
	}
	const doc = createDoc(8, 8);
	doc.fps = 10;
	doc.frames.push({ id: "audio-frame-2" });
	doc.layers[0]!.cels.push(null);
	const audio = createAudioLayer("Sound", 2);
	audio.audio = {
		name: "test.wav",
		mime: "audio/wav",
		bytes,
		duration: wav.duration,
		peaks: wav.peaks,
		sampleRate,
		channels: 1,
	};
	audio.audioStartFrame = 1;
	audio.audioGain = 0.5;
	audio.audioPan = -0.25;
	audio.audioSpeed = 2;
	doc.layers.push(audio);
	const window = audioLayerWindow(doc, audio, 0, 2);
	if (
		!window ||
		Math.abs(window.delay - 0.1) > 0.0001 ||
		Math.abs(window.documentDuration - 0.05) > 0.0001 ||
		window.playbackRate !== 2
	) {
		throw new Error("Audio timeline window changed");
	}
	if (!isAudioLayerAudible(doc, audio)) throw new Error("Audible audio layer hidden");
	audio.visible = false;
	if (isAudioLayerAudible(doc, audio)) throw new Error("Muted audio layer audible");
	audio.visible = true;
	assertProjectRoundtrip(doc, "audio layers");
}

function assertLayerGroups(): void {
	// Blend modes on a 1×1 canvas (opaque colors give exact results).
	const blendCases: [BlendMode, string][] = [
		["multiply", "#000000"],
		["screen", "#ff00ff"],
		["darken", "#000000"],
		["lighten", "#ff00ff"],
		["add", "#ff00ff"],
		["subtract", "#ff0000"],
		["linear-burn", "#000000"],
		["difference", "#ff00ff"],
		["exclusion", "#ff00ff"],
	];
	for (const [mode, expected] of blendCases) {
		const doc = createDoc(1, 1);
		doc.layers[0]!.cels[0]!.pixels[0] = packColor("#ff0000");
		const top = createLayer("top", 1, 1, 1);
		top.cels[0]!.pixels[0] = packColor("#0000ff");
		top.blendMode = mode;
		doc.layers.push(top);
		const result = compositeFrame(doc, 0)[0]!;
		if ((result & 0x00ffffff) !== (packColor(expected) & 0x00ffffff)) {
			throw new Error(`blend mode ${mode} changed`);
		}
	}

	// Pixelorama special modes: erase, intersection, and match colors.
	const eraseDoc = createDoc(1, 1);
	eraseDoc.layers[0]!.cels[0]!.pixels[0] = packColor("#ff0000");
	const eraser = createLayer("eraser", 1, 1, 1);
	eraser.cels[0]!.pixels[0] = packColor("#0000ff");
	eraser.blendMode = "erase";
	eraseDoc.layers.push(eraser);
	if (compositeFrame(eraseDoc, 0)[0] !== 0) {
		throw new Error("erase blend mode did not clear the backdrop");
	}
	const intersectDoc = createDoc(2, 1);
	intersectDoc.layers[0]!.cels[0] = createCel(
		new Uint32Array([packColor("#ff0000"), 0]),
		2,
		1,
	);
	const intersectTop = createLayer("intersect", 2, 1, 1);
	intersectTop.cels[0] = createCel(
		new Uint32Array([packColor("#0000ff"), 0]),
		2,
		1,
	);
	intersectTop.blendMode = "intersection";
	intersectDoc.layers.push(intersectTop);
	const intersectResult = compositeFrame(intersectDoc, 0);
	if (
		intersectResult[0] !== packColor("#0000ff") ||
		intersectResult[1] !== 0
	) {
		throw new Error("intersection blend mode changed");
	}
	const matchDoc = createDoc(2, 1);
	matchDoc.layers[0]!.cels[0] = createCel(
		new Uint32Array([packColor("#ff0000"), packColor("#ff0000")]),
		2,
		1,
	);
	const matchTop = createLayer("match", 2, 1, 1);
	matchTop.cels[0] = createCel(
		new Uint32Array([packColor("#ff0000"), packColor("#0000ff")]),
		2,
		1,
	);
	matchTop.blendMode = "match-colors";
	matchDoc.layers.push(matchTop);
	const matchResult = compositeFrame(matchDoc, 0);
	if (
		matchResult[0] !== packColor("#ff0000") ||
		matchResult[1] !== 0
	) {
		throw new Error("match-colors blend mode changed");
	}
	const passDoc = createDoc(1, 1);
	passDoc.layers[0]!.cels[0]!.pixels[0] = packColor("#ff0000");
	const passGroup = createGroup("pass");
	passGroup.blendMode = "pass-through";
	passGroup.opacity = 0.25;
	const passChild = createLayer("pass child", 1, 1, 1);
	passChild.cels[0]!.pixels[0] = packColor("#0000ff");
	passChild.parentId = passGroup.id;
	passDoc.layers.push(passGroup, passChild);
	if (compositeFrame(passDoc, 0)[0] !== packColor("#0000ff")) {
		throw new Error("pass-through group did not bypass group opacity");
	}

	// Clipping to the composited content below (2×1 canvas).
	const clipDoc = createDoc(2, 1);
	clipDoc.layers[0]!.cels[0] = createCel(
		new Uint32Array([packColor("#ff0000"), 0]),
		2,
		1,
	);
	const clipped = createLayer("clipped", 2, 1, 1);
	clipped.cels[0] = createCel(
		new Uint32Array(2).fill(packColor("#0000ff")),
		2,
		1,
	);
	clipped.clipping = true;
	clipDoc.layers.push(clipped);
	const clipResult = compositeFrame(clipDoc, 0);
	if (clipResult[0] !== packColor("#0000ff")) {
		throw new Error("clipping should not hide over opaque base");
	}
	if (clipResult[1] !== 0) {
		throw new Error("clipping should hide over transparent base");
	}

	// Group opacity (half-transparent blue over nothing).
	const groupOpacityDoc = createDoc(1, 1);
	groupOpacityDoc.layers = [];
	const group = createGroup("G");
	group.opacity = 0.5;
	const child = createLayer("child", 1, 1, 1);
	child.cels[0]!.pixels[0] = packColor("#0000ff");
	child.parentId = group.id;
	groupOpacityDoc.layers.push(group, child);
	const go = unpackColor(compositeFrame(groupOpacityDoc, 0)[0]!);
	if (go.a !== 128 || go.b !== 255 || go.r !== 0) {
		throw new Error("group opacity composite changed");
	}

	// Group blend mode (multiply over red → black).
	const groupBlendDoc = createDoc(1, 1);
	groupBlendDoc.layers[0]!.cels[0]!.pixels[0] = packColor("#ff0000");
	const groupBlend = createGroup("G2");
	groupBlend.blendMode = "multiply";
	const groupChild = createLayer("child2", 1, 1, 1);
	groupChild.cels[0]!.pixels[0] = packColor("#0000ff");
	groupChild.parentId = groupBlend.id;
	groupBlendDoc.layers.push(groupBlend, groupChild);
	if ((compositeFrame(groupBlendDoc, 0)[0]! & 0x00ffffff) !== 0) {
		throw new Error("group blend mode composite changed");
	}

	// Round-trip a grouped, blended, clipped document.
	const round = createDoc(2, 2);
	round.layers = [];
	const outer = createGroup("Outer");
	outer.blendMode = "overlay";
	outer.clipping = true;
	const inner = createLayer("Inner", 2, 2, 1);
	inner.blendMode = "multiply";
	inner.clipping = true;
	inner.parentId = outer.id;
	inner.cels[0] = createCel(new Uint32Array(4), 2, 2);
	inner.cels[0]!.pixels[0] = packColor("#123456", 200);
	const plain = createLayer("Plain", 2, 2, 1);
	plain.cels[0] = createCel(new Uint32Array(4), 2, 2);
	plain.cels[0]!.pixels[1] = packColor("#abcdef");
	round.layers.push(plain, outer, inner);

	const bytes = serializeProject(round, "groups", 0, plain.id);
	const parsed = parseProject(bytes);
	if (!parsed) throw new Error("group round-trip parse failed");
	if (parsed.doc.layers.length !== 3) {
		throw new Error("group round-trip layer count changed");
	}
	const [restoredPlain, restoredGroup, restoredInner] = parsed.doc.layers;
	if (!isGroupLayer(restoredGroup!)) {
		throw new Error("group round-trip lost group flag");
	}
	if (restoredGroup!.parentId !== undefined) {
		throw new Error("group round-trip parent changed");
	}
	if (restoredGroup!.blendMode !== "overlay") {
		throw new Error("group round-trip blend mode changed");
	}
	if (restoredGroup!.clipping !== true) {
		throw new Error("group round-trip clipping changed");
	}
	if (restoredInner!.parentId !== restoredGroup!.id) {
		throw new Error("group round-trip child parent changed");
	}
	if (restoredInner!.blendMode !== "multiply") {
		throw new Error("group round-trip child blend changed");
	}
	if (restoredInner!.cels[0]!.pixels[0] !== packColor("#123456", 200)) {
		throw new Error("group round-trip child pixel changed");
	}
	if (
		celToCanvas(restoredPlain!.cels[0]!, 2, 2)[1] !==
		packColor("#abcdef")
	) {
		throw new Error("group round-trip plain pixel changed");
	}

	// Tilemap geometry and project round-trip.
	const tileDoc = createDoc(32, 32);
	const tileset = createTileset("Round tiles", 16, 16, "square");
	tileset.tiles[0]!.pixels.fill(packColor("#ff8800"));
	tileset.tiles[0]!.peering = 0b00001111;
	const tileLayer = createLayer("Tilemap", 32, 32, 1);
	tileLayer.isTilemap = true;
	tileLayer.tilesetId = tileset.id;
	tileLayer.continuous = true;
	const tileGeometry = geometryFor(tileset);
	const tileSize = tileGridSize(tileGeometry, 32, 32);
	const grid = createTilemapCel(tileSize.cols, tileSize.rows);
	grid.cells[0] = 0;
	grid.cells[1] = 0;
	grid.transforms = new Uint8Array(grid.cols * grid.rows);
	grid.transforms[1] = 4;
	tileLayer.tilemaps = [grid];
	tileLayer.cels[0] = createCel(
		rasterizeTilemap(tileLayer, 0, tileset, 32, 32),
		32,
		32,
	);
	tileDoc.layers = [tileLayer];
	tileDoc.tilesets = [tileset];
	if (tileLayer.cels[0]!.pixels[0] !== packColor("#ff8800")) {
		throw new Error("tilemap rasterization lost the first tile");
	}
	if (tileLayer.cels[0]!.pixels[16] !== packColor("#ff8800")) {
		throw new Error("tilemap rasterization lost the second tile");
	}
	const isoTileset = createTileset("Iso", 16, 16, "isometric");
	const isoOrigin = tileCellOrigin(geometryFor(isoTileset), 1, 1);
	if (isoOrigin.x !== 24 || isoOrigin.y !== 8) {
		throw new Error("isometric cell origin changed");
	}
	const isoCell = tileCellAt(geometryFor(isoTileset), isoOrigin.x, isoOrigin.y);
	if (isoCell.col !== 1 || isoCell.row !== 1) {
		throw new Error("isometric cell hit test changed");
	}
	const godot = buildGodotTileset(tileset, "res://round-tiles.png");
	if (!godot.includes("tile_size = Vector2i(16, 16)")) {
		throw new Error("Godot tileset export changed");
	}
	const sheet = composeTilesetSheet(tileset, 8, 0);
	if (sheet.width !== 16 || sheet.height !== 16) {
		throw new Error("tileset sheet size changed");
	}
	const tileBytes = serializeProject(tileDoc, "tiles", 0, tileLayer.id);
	const tileParsed = parseProject(tileBytes);
	if (!tileParsed) throw new Error("tilemap round-trip parse failed");
	const parsedTileLayer = tileParsed.doc.layers[0]!;
	const parsedTileset = tileParsed.doc.tilesets?.[0];
	if (!parsedTileLayer.isTilemap || !parsedTileset) {
		throw new Error("tilemap round-trip lost the tileset or layer flag");
	}
	if (parsedTileLayer.tilemaps?.[0]?.cells[1] !== 0) {
		throw new Error("tilemap round-trip lost a grid cell");
	}
	if (parsedTileLayer.tilemaps?.[0]?.transforms?.[1] !== 4) {
		throw new Error("tilemap round-trip lost a transform");
	}
	if (parsedTileset.tiles[0]!.pixels[0] !== packColor("#ff8800")) {
		throw new Error("tilemap round-trip lost tile pixels");
	}
	if (parsedTileset.tiles[0]!.peering !== 0b00001111) {
		throw new Error("tilemap round-trip lost peering bits");
	}
	const autotileGrid = createTilemapCel(3, 3);
	autotileGrid.cells[1] = 0;
	const resolved = autotileTileAt(tileset, autotileGrid, 0, 1, 0);
	if (resolved !== 0) {
		throw new Error("autotile fallback changed");
	}

	// Group effects are non-destructive and run inner-group-first.
	const effectDoc = createDoc(1, 1);
	effectDoc.layers = [];
	const outerEffectGroup = createGroup("Outer effects");
	const innerEffectGroup = createGroup("Inner effects", outerEffectGroup.id);
	const effectLayer = createLayer("Effect child", 1, 1, 1);
	effectLayer.parentId = innerEffectGroup.id;
	effectLayer.cels[0]!.pixels[0] = packColor("#ff0000");
	const innerReplace = createGroupEffect("color-replace");
	innerReplace.options.from = "#ff0000";
	innerReplace.options.to = "#00ff00";
	const outerReplace = createGroupEffect("color-replace");
	outerReplace.options.from = "#00ff00";
	outerReplace.options.to = "#ffff00";
	innerEffectGroup.effects = [innerReplace];
	outerEffectGroup.effects = [outerReplace];
	effectDoc.layers.push(outerEffectGroup, innerEffectGroup, effectLayer);

	if (compositeFrame(effectDoc, 0)[0] !== packColor("#ffff00")) {
		throw new Error("nested group effect order changed");
	}
	if (effectLayer.cels[0]!.pixels[0] !== packColor("#ff0000")) {
		throw new Error("group effect mutated its source cel");
	}

	// Disabling the inner block leaves the outer green→yellow replacement inert.
	innerReplace.enabled = false;
	if (compositeFrame(effectDoc, 0)[0] !== packColor("#ff0000")) {
		throw new Error("disabled group effect still applied");
	}
	innerReplace.enabled = true;

	// Effects survive project serialization and cloneDoc keeps them isolated.
	const effectBytes = serializeProject(
		effectDoc,
		"effects",
		0,
		effectLayer.id,
	);
	const effectParsed = parseProject(effectBytes);
	if (!effectParsed) throw new Error("group effect round-trip parse failed");
	const restoredOuterEffects = effectParsed.doc.layers.find(
		(layer) => layer.name === "Outer effects",
	);
	const restoredInnerEffects = effectParsed.doc.layers.find(
		(layer) => layer.name === "Inner effects",
	);
	if (
		restoredOuterEffects?.effects?.length !== 1 ||
		restoredInnerEffects?.effects?.length !== 1
	) {
		throw new Error("group effect round-trip lost blocks");
	}
	if (
		restoredOuterEffects.effects[0]!.kind !== "color-replace" ||
		restoredOuterEffects.effects[0]!.options.from !== "#00ff00" ||
		restoredOuterEffects.effects[0]!.options.to !== "#ffff00"
	) {
		throw new Error("group effect round-trip changed options");
	}

	const clone = cloneDoc(effectDoc);
	const clonedInner = clone.layers.find((layer) => layer.name === "Inner effects");
	clonedInner!.effects![0]!.options.to = "#123456";
	if (innerReplace.options.to !== "#00ff00") {
		throw new Error("cloneDoc shared group effect options");
	}
}

function assertLayerColors(): void {
	const seen = new Set<string>();
	for (const preset of LAYER_COLOR_PRESETS) {
		if (normalizeLayerColor(preset.value) !== preset.value) {
			throw new Error(`invalid layer color preset: ${preset.value}`);
		}
		if (seen.has(preset.value)) {
			throw new Error(`duplicate layer color preset: ${preset.value}`);
		}
		seen.add(preset.value);
	}
	if (normalizeLayerColor("not-a-color") !== undefined) {
		throw new Error("invalid layer color accepted");
	}
	if (normalizeLayerColor("#ABCDEF") !== "#abcdef") {
		throw new Error("layer color was not normalized");
	}
	const tint = layerTint("#ef4444", 50);
	if (!tint.startsWith("color-mix(")) {
		throw new Error("layer tint is not a color-mix value");
	}
	if (layerTint("#ef4444", 500).includes("500%")) {
		throw new Error("layer tint percentage was not clamped");
	}
}

function assertCanvasSizePresets(): void {
	const keys = new Set<string>();
	for (const preset of CANVAS_SIZE_PRESETS) {
		const key = `${preset.width}x${preset.height}`;
		if (keys.has(key)) throw new Error(`duplicate canvas size preset: ${key}`);
		keys.add(key);
		if (
			preset.width < 1 ||
			preset.height < 1 ||
			preset.width > MAX_CANVAS_SIZE ||
			preset.height > MAX_CANVAS_SIZE
		) {
			throw new Error(`canvas size preset out of range: ${key}`);
		}
	}
	for (let size = 8; size <= 1024; size *= 2) {
		if (!keys.has(`${size}x${size}`)) {
			throw new Error(`missing power-of-two canvas preset: ${size}x${size}`);
		}
	}
}

function assertPaletteSorting(): void {
	const colors = [
		"#ff0000",
		"#00ff00",
		"#0000ff",
		"#ffff00",
		"#ff00ff",
		"#00ffff",
		"#000000",
		"#ffffff",
	];
	const hue = sortPaletteColors(colors, "hue");
	const expected = [
		"#000000",
		"#ffffff",
		"#ff0000",
		"#ffff00",
		"#00ff00",
		"#00ffff",
		"#0000ff",
		"#ff00ff",
	];
	if (hue.join() !== expected.join()) {
		throw new Error("palette hue sort order changed");
	}
	const original = sortPaletteColors(colors, "original");
	if (original.join() !== colors.join()) {
		throw new Error("palette original order changed");
	}
	if (colors[0] !== "#ff0000") {
		throw new Error("palette sorting mutated the source");
	}
}

function assertPaletteReordering(): void {
	const colors = ["#111111", "#222222", "#333333", "#444444"];
	const down = reorderPaletteColor(colors, 0, 3);
	if (down.join() !== ["#222222", "#333333", "#111111", "#444444"].join()) {
		throw new Error("palette reorder into a later gap changed");
	}
	const up = reorderPaletteColor(colors, 3, 1);
	if (up.join() !== ["#111111", "#444444", "#222222", "#333333"].join()) {
		throw new Error("palette reorder into an earlier gap changed");
	}
	const end = reorderPaletteColor(colors, 1, colors.length);
	if (end.join() !== ["#111111", "#333333", "#444444", "#222222"].join()) {
		throw new Error("palette reorder to the end changed");
	}
	if (reorderPaletteColor(colors, 0, 0).join() !== colors.join()) {
		throw new Error("palette reorder into its own gap changed the order");
	}
	if (reorderPaletteColor(colors, 2, 3).join() !== colors.join()) {
		throw new Error("palette reorder into the next gap changed the order");
	}
	if (reorderPaletteColor(colors, 9, 0).join() !== colors.join()) {
		throw new Error("palette reorder accepted an invalid source index");
	}
	if (colors[0] !== "#111111") {
		throw new Error("palette reordering mutated the source");
	}
}

function assertPaletteRamps(): void {
	const endpoint = "#1d2b53";
	const endColor = "#ff77a8";
	for (const space of ["rgb", "hsv", "oklab"] as const) {
		const ramp = generatePaletteRamp(endpoint, endColor, 7, space);
		if (ramp.length !== 7) {
			throw new Error(`palette ramp ${space}: step count changed`);
		}
		if (ramp[0] !== endpoint || ramp[ramp.length - 1] !== endColor) {
			throw new Error(`palette ramp ${space}: endpoints changed`);
		}
		if (generatePaletteRamp(endpoint, endColor, 2, space).join() !== [endpoint, endColor].join()) {
			throw new Error(`palette ramp ${space}: two-step ramp changed`);
		}
	}
	const clamped = generatePaletteRamp("#000000", "#ffffff", 999, "rgb");
	if (clamped.length !== 16) {
		throw new Error("palette ramp step limit changed");
	}
	if (nearestPaletteColor(["#000000", "#ff0000", "#ffffff"], "#fe0102") !== "#ff0000") {
		throw new Error("palette nearest-color matching changed");
	}
}

function assertDefaultPalette(): void {
	const palette = createDefaultPalette();
	if (!isUnmodifiedDefaultPalette(palette)) {
		throw new Error("default palette was not recognized as unmodified");
	}
	if (isUnmodifiedDefaultPalette({ ...palette, id: "custom" })) {
		throw new Error("a custom palette was recognized as the default palette");
	}
	if (isUnmodifiedDefaultPalette({ ...palette, name: "Custom" })) {
		throw new Error("a renamed default palette was recognized as unmodified");
	}
	if (
		isUnmodifiedDefaultPalette({
			...palette,
			colors: [...palette.colors, "#123456"],
			originalColors: [...palette.colors, "#123456"],
		})
	) {
		throw new Error("an extended default palette was recognized as unmodified");
	}
	if (
		isUnmodifiedDefaultPalette({
			...palette,
			colors: [...palette.colors].reverse(),
		})
	) {
		throw new Error("a reordered default palette was recognized as unmodified");
	}
}

function assertColorSpaces(): void {
	const samples = [
		"#000000",
		"#ffffff",
		"#ff0000",
		"#00ff00",
		"#0000ff",
		"#808080",
		"#123456",
		"#fedcba",
		"#00ffff",
		"#7f3f9f",
	];
	for (const model of COLOR_MODELS) {
		for (const hex of samples) {
			const values = model.fromHex(hex, 200);
			if (values.length !== model.channels.length) {
				throw new Error(`${model.id} channel count changed for ${hex}`);
			}
			if (values.some((value) => !Number.isFinite(value))) {
				throw new Error(`${model.id} produced a non-finite channel for ${hex}`);
			}
			for (const [index, channel] of model.channels.entries()) {
				const value = values[index]!;
				if (value < channel.min - 1e-6 || value > channel.max + 1e-6) {
					throw new Error(
						`${model.id} channel ${channel.id} left its range for ${hex}`,
					);
				}
			}
			const restored = hexToRgb(model.toHex(values));
			const original = hexToRgb(hex);
			for (const key of ["r", "g", "b"] as const) {
				if (Math.abs(restored[key] - original[key]) > 1) {
					throw new Error(`${model.id} roundtrip drifted ${key} for ${hex}`);
				}
			}
		}
	}

	const hslRed = COLOR_MODELS.find((model) => model.id === "hsl")!.fromHex("#ff0000");
	if (Math.round(hslRed[0]!) !== 0 || Math.round(hslRed[1]!) !== 100 || Math.round(hslRed[2]!) !== 50) {
		throw new Error("HSL red conversion changed");
	}
	const cmykRed = COLOR_MODELS.find((model) => model.id === "cmyk")!.fromHex("#ff0000");
	if (cmykRed.join() !== [0, 100, 100, 0].join()) {
		throw new Error("CMYK red conversion changed");
	}
	const cmykBlack = COLOR_MODELS.find((model) => model.id === "cmyk")!.fromHex("#000000");
	if (cmykBlack.join() !== [0, 0, 0, 100].join()) {
		throw new Error("CMYK black conversion changed");
	}
	const hslGray = COLOR_MODELS.find((model) => model.id === "hsl")!.fromHex("#808080", 210);
	if (Math.round(hslGray[0]!) !== 210 || hslGray[1] !== 0) {
		throw new Error("HSL achromatic hue fallback changed");
	}
	if (Math.abs(rgbLuma({ r: 255, g: 255, b: 255 }) - 1) > 1e-6) {
		throw new Error("white luma changed");
	}
	if (Math.abs(rgbLuma({ r: 0, g: 0, b: 0 })) > 1e-6) {
		throw new Error("black luma changed");
	}
	if (rgbLuma({ r: 0, g: 255, b: 0 }) <= rgbLuma({ r: 255, g: 0, b: 0 })) {
		throw new Error("luma weights changed");
	}

	const rgbModel = COLOR_MODELS[0]!;
	const track = channelTrack(rgbModel, [10, 20, 30], 1);
	if (!track.startsWith("linear-gradient")) {
		throw new Error("channel track is not a gradient");
	}
	const hueModel = COLOR_MODELS.find((model) => model.id === "hsv")!;
	if (channelTrack(hueModel, [200, 50, 50], 0) !== channelTrack(hueModel, [10, 50, 50], 0)) {
		throw new Error("hue track is not the fixed rainbow");
	}
	if (formatChannelValue(hueModel.channels[1]!, 50) !== "50") {
		throw new Error("integer channel formatting changed");
	}
	if (formatChannelValue(COLOR_MODELS.find((model) => model.id === "oklab")!.channels[0]!, 0.5) !== "0.500") {
		throw new Error("decimal channel formatting changed");
	}
}

function assertPaletteCycling(): void {
	const forward = [0, 1, 2, 3, 4].map((step) =>
		paletteShiftForStep(step, 4, "forward"),
	);
	if (forward.join() !== [0, 1, 2, 3, 0].join()) {
		throw new Error("palette forward cycling changed");
	}
	const reverse = [0, 1, 2, 3, 4].map((step) =>
		paletteShiftForStep(step, 4, "reverse"),
	);
	if (reverse.join() !== [0, 3, 2, 1, 0].join()) {
		throw new Error("palette reverse cycling changed");
	}
	const pingPong = [0, 1, 2, 3, 4, 5, 6].map((step) =>
		paletteShiftForStep(step, 4, "ping-pong"),
	);
	if (pingPong.join() !== [0, 1, 2, 3, 2, 1, 0].join()) {
		throw new Error("palette ping-pong cycling changed");
	}
	if (paletteCyclePeriod(4, "forward") !== 4) {
		throw new Error("palette cycle period changed");
	}
	if (paletteCyclePeriod(4, "ping-pong") !== 6) {
		throw new Error("palette ping-pong period changed");
	}
	if (paletteCyclePeriod(1, "forward") !== 0) {
		throw new Error("palette cycle period accepted a single color");
	}
	const rotated = paletteCycleColors(
		["#000000", "#ff0000", "#00ff00", "#0000ff"],
		{ start: 1, end: 3 },
		1,
	);
	if (rotated.join() !== ["#00ff00", "#0000ff", "#ff0000"].join()) {
		throw new Error("palette cycle display order changed");
	}

	const colors = ["#000000", "#ff0000", "#00ff00", "#0000ff"];
	const map = buildPaletteCycleMap(colors, { start: 0, end: 3 }, 1);
	if (!map || map.size !== 4) throw new Error("palette cycle map changed");
	if (map.get(packColor("#000000") & 0xffffff) !== (packColor("#ff0000") & 0xffffff)) {
		throw new Error("palette cycle map forward mapping changed");
	}
	if (map.get(packColor("#0000ff") & 0xffffff) !== (packColor("#000000") & 0xffffff)) {
		throw new Error("palette cycle map wrap changed");
	}

	const source = new Uint32Array([
		packColor("#ff0000", 128),
		packColor("#123456"),
		0,
	]);
	const remapped = remapPalettePixels(source, map);
	if (remapped[0] !== packColor("#00ff00", 128)) {
		throw new Error("palette cycle remap lost alpha");
	}
	if (remapped[1] !== packColor("#123456")) {
		throw new Error("palette cycle remap touched an unrelated color");
	}
	if (remapped[2] !== 0) {
		throw new Error("palette cycle remap touched transparency");
	}
	if (source[0] !== packColor("#ff0000", 128)) {
		throw new Error("palette cycle remap mutated the source");
	}
}

function assertPaletteAnalysis(): void {
	const doc = createDoc(4, 4);
	doc.frames = [{ id: "frame-0" }, { id: "frame-1" }];
	const layer = doc.layers[0]!;
	layer.cels = doc.frames.map(() => createCel(new Uint32Array(16), 4, 4));
	layer.cels[0]!.pixels.set([
		packColor("#ff0000"),
		packColor("#00ff00"),
		packColor("#123456"),
	]);
	layer.cels[1]!.pixels.set([packColor("#ff0000"), packColor("#ff0000", 64)]);

	const palette = ["#ff0000", "#00ff00", "#0000ff", "#ffffff"];
	const unused = unusedPaletteColors(doc, palette);
	if (unused.join() !== ["#0000ff", "#ffffff"].join()) {
		throw new Error("unused palette color detection changed");
	}
	if (unusedPaletteColors(doc, ["#ff0000"]).length !== 0) {
		throw new Error("used palette colors were reported unused");
	}

	const analysis = analyzePaletteCoverage(doc, palette);
	if (analysis.paintedPixels !== 5) {
		throw new Error("palette analysis pixel count changed");
	}
	if (analysis.matchedPixels !== 4 || Math.abs(analysis.coverage - 0.8) > 1e-9) {
		throw new Error("palette analysis coverage changed");
	}
	if (analysis.usedColors !== 2 || analysis.unusedColors !== 2) {
		throw new Error("palette analysis used/unused counts changed");
	}
	if (
		analysis.entries[0]?.count !== 3 ||
		analysis.entries[1]?.count !== 1 ||
		analysis.entries[2]?.count !== 0
	) {
		throw new Error("palette analysis per-color counts changed");
	}
	if (
		analysis.offPaletteCount !== 1 ||
		analysis.offPalettePixels !== 1 ||
		analysis.offPalette[0]?.color !== "#123456"
	) {
		throw new Error("palette analysis off-palette detection changed");
	}
	if (analysis.hueBins[0]?.count !== 1 || analysis.hueBins[4]?.count !== 1) {
		throw new Error("palette analysis hue bins changed");
	}
	if (analysis.neutralColors !== 1) {
		throw new Error("palette analysis neutral colors changed");
	}
	if (analysis.valueBins[analysis.valueBins.length - 1]?.count !== 4) {
		throw new Error("palette analysis brightness bins changed");
	}

	const empty = analyzePaletteCoverage(createDoc(2, 2), palette);
	if (empty.paintedPixels !== 0 || empty.coverage !== 0) {
		throw new Error("palette analysis empty document changed");
	}
}

function assertIndexedColor(): void {
	const palette = ["#000000", "#ff0000", "#00ff00", "#ffffff"];
	const redKey = packColor("#ff0000") & 0x00ffffff;
	const nearRedKey = packColor("#f00020") & 0x00ffffff;

	const matcher = createPaletteMatcher(palette);
	if (matcher.empty) throw new Error("indexed palette matcher is empty");
	if (!matcher.has(redKey)) {
		throw new Error("indexed palette matcher missed an exact color");
	}
	if (matcher.nearestHex(nearRedKey) !== "#ff0000") {
		throw new Error("indexed palette matching changed");
	}
	if (!createPaletteMatcher([]).empty) {
		throw new Error("indexed palette matcher ignores empty palettes");
	}

	if (snapHexToPalette(palette, "#f00020") !== "#ff0000") {
		throw new Error("indexed hex snapping changed");
	}
	if (snapHexToPalette(palette, "#FF0000") !== "#ff0000") {
		throw new Error("indexed hex snapping does not normalize exact colors");
	}
	if (snapHexToPalette([], "#123456") !== "#123456") {
		throw new Error("empty palette changed an indexed color");
	}

	// Alpha is preserved and transparency is never painted.
	const pixels = new Uint32Array([
		packColor("#f00020", 128),
		0,
		packColor("#000000"),
	]);
	const snapped = snapPixelsToPalette(pixels, palette);
	if (snapped === pixels) {
		throw new Error("indexed pixel snapping reported no change");
	}
	if (snapped[0] !== packColor("#ff0000", 128)) {
		throw new Error("indexed pixel snapping changed alpha");
	}
	if (snapped[1] !== 0) {
		throw new Error("indexed pixel snapping touched transparency");
	}
	if (snapped[2] !== packColor("#000000")) {
		throw new Error("indexed pixel snapping changed an exact color");
	}
	if (pixels[0] !== packColor("#f00020", 128)) {
		throw new Error("indexed pixel snapping mutated its source");
	}

	// Whole-document snapping keeps buffers linked.
	const doc = createDoc(2, 2, "transparent", "indexed");
	const layer = doc.layers[0]!;
	layer.cels[0] = createCel(
		new Uint32Array(4).fill(packColor("#f00020")),
		2,
		2,
	);
	layer.cels[0]!.pixels.fill(packColor("#f00020"));
	const changed = snapDocToPalette(doc, palette);
	if (changed !== 4) {
		throw new Error("indexed document snapping pixel count changed");
	}
	if (layer.cels[0]!.pixels[0] !== packColor("#ff0000")) {
		throw new Error("indexed document snapping missed artwork");
	}
	if (cloneDoc(doc).colorMode !== "indexed") {
		throw new Error("cloneDoc lost the indexed color mode");
	}

	// Region snapping stays inside the requested disk.
	const region = new Uint32Array(25).fill(packColor("#00f000"));
	if (
		!snapRegionToPalette(region, 5, 5, 2, 2, 1, palette) ||
		region[12] !== packColor("#00ff00") ||
		region[0] !== packColor("#00f000")
	) {
		throw new Error("indexed region snapping changed");
	}
}

function assertIndexedPng(): void {
	const palette = ["#ff0000", "#00ff00", "#0000ff"];
	const pixels = new Uint32Array([
		packColor("#ff0000"),
		0,
		packColor("#e00020"),
		packColor("#00ff00", 64),
		packColor("#00ff00", 200),
		packColor("#00ff10"),
	]);
	const image = buildIndexedImage(pixels, 3, 2, palette, 128);
	if (!image) throw new Error("indexed PNG image build failed");
	if (image.colors !== 4 || image.transparentIndex !== 3) {
		throw new Error("indexed PNG transparent slot changed");
	}
	if (image.indices.join() !== [0, 3, 0, 3, 1, 1].join()) {
		throw new Error("indexed PNG index mapping changed");
	}
	if (
		image.palette.join() !==
		[255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0].join()
	) {
		throw new Error("indexed PNG palette bytes changed");
	}
	if (buildIndexedImage(pixels, 3, 2, []) !== null) {
		throw new Error("indexed PNG encoder accepted an empty palette");
	}

	// A full palette is compacted to the used entries to make room for the
	// transparent slot.
	const full = Array.from(
		{ length: 256 },
		(_, index) => `#${index.toString(16).padStart(6, "0")}`,
	);
	const compact = buildIndexedImage(
		new Uint32Array([packColor(full[0]!), packColor(full[255]!), 0]),
		3,
		1,
		full,
		128,
	);
	if (!compact || compact.colors !== 3 || compact.transparentIndex !== 2) {
		throw new Error("indexed PNG palette compaction changed");
	}
	if (compact.indices.join() !== [0, 1, 2].join()) {
		throw new Error("indexed PNG compacted indices changed");
	}

	// Without transparency a full 256-color palette is kept intact, even when
	// only a couple of entries are used.
	const opaqueFull = buildIndexedImage(
		new Uint32Array([packColor(full[0]!), packColor(full[255]!)]),
		2,
		1,
		full,
		128,
	);
	if (!opaqueFull || opaqueFull.colors !== 256 || opaqueFull.transparentIndex !== null) {
		throw new Error("indexed PNG full opaque palette changed");
	}

	// 256 used colors plus transparency cannot fit in a palette PNG.
	const overflow = new Uint32Array(257);
	for (let index = 0; index < 256; index++) {
		overflow[index] = packColor(full[index]!);
	}
	overflow[256] = 0;
	if (buildIndexedImage(overflow, 257, 1, full, 128) !== null) {
		throw new Error("indexed PNG encoder overflowed its palette");
	}
}

async function assertIndexedPngBytes(): Promise<void> {
	const palette = ["#ff0000", "#00ff00", "#0000ff"];
	const bytes = await encodeIndexedPng(
		new Uint32Array([packColor("#ff0000"), 0]),
		2,
		1,
		{ palette },
	);
	if (!bytes) throw new Error("indexed PNG encoding failed");

	const signature = [137, 80, 78, 71, 13, 10, 26, 10];
	if (signature.some((value, index) => bytes[index] !== value)) {
		throw new Error("indexed PNG signature changed");
	}
	const typeAt = (offset: number): string =>
		String.fromCharCode(
			bytes[offset]!,
			bytes[offset + 1]!,
			bytes[offset + 2]!,
			bytes[offset + 3]!,
		);
	const chunkLength = (offset: number): number =>
		((bytes[offset]! << 24) |
			(bytes[offset + 1]! << 16) |
			(bytes[offset + 2]! << 8) |
			bytes[offset + 3]!) >>>
		0;

	if (typeAt(12) !== "IHDR" || chunkLength(8) !== 13) {
		throw new Error("indexed PNG IHDR changed");
	}
	if (bytes[24] !== 8 || bytes[25] !== 3) {
		throw new Error("indexed PNG color type or bit depth changed");
	}

	let offset = 8;
	const chunks = new Map<string, number>();
	while (offset < bytes.length) {
		const length = chunkLength(offset);
		const type = typeAt(offset + 4);
		chunks.set(type, length);
		offset += 12 + length;
	}
	if (chunks.get("PLTE") !== 12) {
		throw new Error("indexed PNG palette length changed");
	}
	if (chunks.get("tRNS") !== 4) {
		throw new Error("indexed PNG transparency chunk changed");
	}
	if (!chunks.has("IDAT") || !chunks.has("IEND") || offset !== bytes.length) {
		throw new Error("indexed PNG chunk layout changed");
	}
}

function assertExportLayerScope(): void {
	const doc = createDoc(2, 2);
	const base = doc.layers[0]!;
	const group = createGroup("G");
	const child = createLayer("Child", 2, 2, 1);
	child.parentId = group.id;
	const other = createLayer("Other", 2, 2, 1);
	doc.layers.push(group, child, other);

	if (exportDocForLayers(doc, [child.id]).layers.map((layer) => layer.id).join() !== [group.id, child.id].join()) {
		throw new Error("export layer scope did not keep the ancestor group");
	}
	if (exportDocForLayers(doc, [group.id]).layers.map((layer) => layer.id).join() !== [group.id, child.id].join()) {
		throw new Error("export layer scope did not expand a selected group");
	}
	if (exportDocForLayers(doc, [other.id]).layers.map((layer) => layer.id).join() !== other.id) {
		throw new Error("export layer scope included unselected layers");
	}
	if (exportDocForLayers(doc, [base.id, group.id, child.id, other.id]) !== doc) {
		throw new Error("export layer scope rebuilt an all-layer document");
	}
	if (exportDocForLayers(doc, null) !== doc || exportDocForLayers(doc, []) !== doc) {
		throw new Error("export layer scope changed the empty-selection fallback");
	}
}

function assertSheetMetadata(): void {
	const doc = createDoc(4, 4);
	doc.frames = [
		{ id: "frame-0" },
		{ id: "frame-1" },
		{ id: "frame-2" },
		{ id: "frame-3" },
	];
	doc.tags = [
		{ id: "tag-walk", name: "walk", from: 1, to: 2, color: "#3b82f6" },
		{ id: "tag-run", name: "run", from: 3, to: 3, color: "#ef4444" },
	];
	const layer = doc.layers[0]!;
	layer.cels = doc.frames.map(() => createCel(new Uint32Array(16), 4, 4));
	layer.cels[1]!.pixels.set([
		0, 0, 0, 0,
		0, packColor("#ff0000"), packColor("#ff0000"), 0,
		0, packColor("#ff0000"), packColor("#ff0000"), 0,
		0, 0, 0, 0,
	]);
	const sheet = {
		scale: 2,
		layout: "horizontal" as const,
		columns: 1,
		spacing: 1,
		format: "png" as const,
		background: "transparent" as const,
		quality: 90,
	};

	const infos = sheetFrameInfos(doc, sheet);
	if (infos.length !== 4) throw new Error("sheet metadata frame count changed");
	if (infos[1]!.rect.x !== 9 || infos[1]!.rect.y !== 0) {
		throw new Error("sheet metadata frame rect changed");
	}
	if (
		infos[1]!.rect.width !== 8 ||
		infos[1]!.rect.height !== 8 ||
		infos[1]!.sourceSize.width !== 8
	) {
		throw new Error("sheet metadata source size changed");
	}
	if (
		infos[1]!.trim.x !== 2 ||
		infos[1]!.trim.y !== 2 ||
		infos[1]!.trim.width !== 4 ||
		infos[1]!.trim.height !== 4
	) {
		throw new Error("sheet metadata trim changed");
	}
	if (infos[2]!.trim.width !== 8 || infos[2]!.trim.height !== 8) {
		throw new Error("sheet metadata transparent frame fallback changed");
	}

	const ranges = sheetTagRanges(doc);
	if (
		ranges.length !== 2 ||
		ranges[0]!.name !== "walk" ||
		ranges[0]!.from !== 1 ||
		ranges[0]!.to !== 2 ||
		ranges[1]!.name !== "run"
	) {
		throw new Error("sheet metadata tag ranges changed");
	}
	const animations = sheetAnimations(doc);
	if (animations.map((animation) => animation.name).join() !== "walk,run") {
		throw new Error("sheet metadata animations changed");
	}
	if (animations[0]!.frames.join() !== "1,2") {
		throw new Error("sheet metadata animation frames changed");
	}
	const untagged = sheetAnimations(createDoc(2, 2));
	if (
		untagged.length !== 1 ||
		untagged[0]!.name !== "default" ||
		untagged[0]!.frames.join() !== "0"
	) {
		throw new Error("sheet metadata default animation changed");
	}

	doc.slices = [
		{
			id: "sheet-panel",
			name: "Panel",
			x: 1,
			y: 1,
			width: 2,
			height: 2,
			color: "#ef444480",
			nineSlice: { left: 1, top: 1, right: 0, bottom: 0 },
			userData: "ui",
			properties: { role: "panel", count: 2, enabled: true },
			keys: [
				{
					frame: 1,
					x: 1,
					y: 0,
					width: 2,
					height: 3,
					nineSlice: { left: 1, top: 1, right: 0, bottom: 0 },
					pivot: { x: -1, y: 2 },
				},
			],
		},
	];
	const aseprite = JSON.parse(
		sheetMetadata(doc, sheet, {
			format: "aseprite",
			image: "char.png",
			pivotX: 0.5,
			pivotY: 0.75,
		}),
	) as {
		frames: Record<
			string,
			{
				frame: { x: number; y: number; w: number; h: number };
				trim: { x: number; y: number; w: number; h: number };
				pivot: { x: number; y: number };
				duration: number;
			}
		>;
		meta: {
			size: { w: number; h: number };
			frameTags: { name: string; from: number; to: number }[];
			slices: {
				name: string;
				color?: string;
				data?: string;
				properties?: Record<string, string | number | boolean>;
				keys: {
					frame: number;
					bounds: { x: number; y: number; w: number; h: number };
					center?: { x: number; y: number; w: number; h: number };
					pivot?: { x: number; y: number };
				}[];
			}[];
		};
	};
	const asepriteFrame = aseprite.frames["char 1.aseprite"];
	if (!asepriteFrame) throw new Error("aseprite metadata frame key changed");
	if (asepriteFrame.frame.x !== 9 || asepriteFrame.frame.w !== 8) {
		throw new Error("aseprite metadata frame rect changed");
	}
	if (asepriteFrame.trim.x !== 2 || asepriteFrame.trim.w !== 4) {
		throw new Error("aseprite metadata trim changed");
	}
	if (asepriteFrame.pivot.x !== 4 || asepriteFrame.pivot.y !== 6) {
		throw new Error("aseprite metadata pivot changed");
	}
	if (asepriteFrame.duration !== Math.round(1000 / doc.fps)) {
		throw new Error("aseprite metadata duration changed");
	}
	if (aseprite.meta.size.w !== 35 || aseprite.meta.size.h !== 8) {
		throw new Error("aseprite metadata sheet size changed");
	}
	if (aseprite.meta.frameTags[0]!.name !== "walk") {
		throw new Error("aseprite metadata tags changed");
	}
	if (aseprite.meta.slices[0]!.keys[1]!.pivot.x !== 4) {
		throw new Error("aseprite metadata slice pivot changed");
	}
	const documentSlice = aseprite.meta.slices[1]!;
	if (
		documentSlice.name !== "Panel" ||
		documentSlice.color !== "#ef444480" ||
		documentSlice.data !== "ui" ||
		documentSlice.properties?.role !== "panel" ||
		documentSlice.properties?.count !== 2 ||
		documentSlice.properties?.enabled !== true ||
		documentSlice.keys.length !== 2 ||
		documentSlice.keys[0]!.bounds.x !== 2 ||
		documentSlice.keys[0]!.bounds.w !== 4 ||
		documentSlice.keys[0]!.center?.w !== 2 ||
		documentSlice.keys[0]!.center.h !== 2 ||
		documentSlice.keys[1]!.frame !== 1 ||
		documentSlice.keys[1]!.bounds.y !== 0 ||
		documentSlice.keys[1]!.bounds.h !== 6 ||
		documentSlice.keys[1]!.center?.w !== 2 ||
		documentSlice.keys[1]!.center.h !== 4 ||
		documentSlice.keys[1]!.pivot?.x !== -2 ||
		documentSlice.keys[1]!.pivot.y !== 4
	) {
		throw new Error("aseprite metadata document slices changed");
	}

	const texturePacker = JSON.parse(
		sheetMetadata(doc, sheet, {
			format: "texturepacker",
			image: "char.png",
			pivotX: 0.5,
			pivotY: 0.75,
		}),
	) as {
		frames: Record<string, { pivot: { x: number; y: number } }>;
		animations: Record<string, string[]>;
	};
	if (!texturePacker.frames["char_1.png"]) {
		throw new Error("texturepacker metadata frame key changed");
	}
	if (texturePacker.animations.walk!.join() !== "char_1.png,char_2.png") {
		throw new Error("texturepacker metadata animation changed");
	}
	if (texturePacker.animations.run!.join() !== "char_3.png") {
		throw new Error("texturepacker metadata run animation changed");
	}
	if (
		texturePacker.frames["char_1.png"]!.pivot.x !== 0.5 ||
		texturePacker.frames["char_1.png"]!.pivot.y !== 0.75
	) {
		throw new Error("texturepacker metadata pivot changed");
	}

	const godot = JSON.parse(
		sheetMetadata(doc, sheet, {
			format: "godot",
			image: "char.png",
			pivotX: 0.5,
			pivotY: 0.75,
		}),
	) as {
		frames: {
			region: { x: number };
			trim: { w: number };
			pivot: { x: number; y: number };
			duration: number;
		}[];
		animations: {
			name: string;
			frames: number[];
			speed: number;
			durations: number[];
		}[];
	};
	if (godot.frames[1]!.region.x !== 9 || godot.frames[1]!.trim.w !== 4) {
		throw new Error("godot metadata frame changed");
	}
	if (godot.frames[1]!.pivot.x !== 4 || godot.frames[1]!.pivot.y !== 6) {
		throw new Error("godot metadata pivot changed");
	}
	if (godot.animations[0]!.name !== "walk" || godot.animations[0]!.frames.join() !== "1,2") {
		throw new Error("godot metadata animation changed");
	}
	if (godot.animations[0]!.speed !== doc.fps) {
		throw new Error("godot metadata speed changed");
	}
	const expectedSeconds = Number((1000 / doc.fps / 1000).toFixed(4));
	if (godot.animations[0]!.durations[0] !== expectedSeconds) {
		throw new Error("godot metadata duration changed");
	}
}

function assertSliceExport(): void {
	const A = packColor("#ff0000");
	const B = packColor("#00ff00");
	const C = packColor("#0000ff");
	const D = packColor("#ffff00");
	const E = packColor("#ff00ff");
	const F = packColor("#00ffff");
	const G = packColor("#112233");
	const H = packColor("#445566");
	const I = packColor("#abcdef");
	const source = new Uint32Array([A, B, C, D, E, F, G, H, I]);
	const stretched = stretchNineSlicePixels(
		source,
		3,
		3,
		{ left: 1, top: 1, right: 1, bottom: 1 },
		5,
		5,
	);
	const expected = [
		A, B, B, B, C,
		D, E, E, E, F,
		D, E, E, E, F,
		D, E, E, E, F,
		G, H, H, H, I,
	];
	if (stretched.join() !== expected.join()) {
		throw new Error("nine-slice stretch mapping changed");
	}

	const noCenter = stretchNineSlicePixels(
		new Uint32Array([A, B, C, D]),
		2,
		2,
		{ left: 1, top: 1, right: 1, bottom: 1 },
		4,
		4,
	);
	if (noCenter[0] !== A || noCenter[3] !== B || noCenter[5] !== 0) {
		throw new Error("nine-slice no-center stretch changed");
	}

	const metadata = JSON.parse(
		sliceMetadata({
			scale: 2,
			frame: 1,
			slices: [
				{
					image: "panel.png",
					slice: {
						id: "slice-a",
						name: "Panel",
						x: 2,
						y: 4,
						width: 12,
						height: 10,
						color: "#f9731680",
						nineSlice: { left: 2, top: 1, right: 3, bottom: 4 },
						pivot: { x: -6, y: 5 },
						userData: "frame hint",
						properties: { role: "panel", columns: 2, stretch: true },
					},
				},
				{
					image: "icon.png",
					slice: {
						id: "slice-b",
						name: "Icon",
						x: 20,
						y: 0,
						width: 4,
						height: 4,
					},
				},
			],
		}),
	) as {
		format: string;
		scale: number;
		frame: number;
		slices: {
			name: string;
			image: string;
			color?: string;
			source: { x: number; y: number; w: number; h: number };
			size: { w: number; h: number };
			nineSlice?: { left: number; top: number; right: number; bottom: number };
			center?: { x: number; y: number; w: number; h: number };
			pivot?: { x: number; y: number };
			userData?: string;
			data?: string;
			properties?: Record<string, string | number | boolean>;
			keys: {
				frame: number;
				bounds: { x: number; y: number; w: number; h: number };
				center?: { x: number; y: number; w: number; h: number };
				pivot?: { x: number; y: number };
			}[];
		}[];
	};
	if (metadata.format !== "pixel-spell-ui" || metadata.scale !== 2 || metadata.frame !== 1) {
		throw new Error("slice metadata header changed");
	}
	if (metadata.slices.length !== 2) throw new Error("slice metadata count changed");
	const panel = metadata.slices[0]!;
	if (
		panel.name !== "Panel" ||
		panel.image !== "panel.png" ||
		panel.source.x !== 2 ||
		panel.source.y !== 4 ||
		panel.source.w !== 12 ||
		panel.source.h !== 10 ||
		panel.size.w !== 24 ||
		panel.size.h !== 20
	) {
		throw new Error("slice metadata bounds changed");
	}
	if (
		panel.nineSlice?.left !== 4 ||
		panel.nineSlice.top !== 2 ||
		panel.nineSlice.right !== 6 ||
		panel.nineSlice.bottom !== 8 ||
		panel.center?.x !== 4 ||
		panel.center.y !== 2 ||
		panel.center.w !== 14 ||
		panel.center.h !== 10 ||
		panel.pivot?.x !== -12 ||
		panel.pivot.y !== 10 ||
		panel.userData !== "frame hint" ||
		panel.data !== "frame hint" ||
		panel.color !== "#f9731680" ||
		panel.properties?.role !== "panel" ||
		panel.properties?.columns !== 2 ||
		panel.properties?.stretch !== true
	) {
		throw new Error("slice metadata nine-slice or pivot scaling changed");
	}
	if (
		panel.keys.length !== 1 ||
		panel.keys[0]!.frame !== 0 ||
		panel.keys[0]!.bounds.x !== 2 ||
		panel.keys[0]!.center?.w !== 7 ||
		panel.keys[0]!.pivot?.x !== -6
	) {
		throw new Error("slice metadata keys changed");
	}
	const icon = metadata.slices[1]!;
	if (
		icon.image !== "icon.png" ||
		"nineSlice" in icon ||
		"center" in icon ||
		"pivot" in icon ||
		"userData" in icon ||
		"color" in icon ||
		"properties" in icon
	) {
		throw new Error("slice metadata optional fields changed");
	}

	const keyed = JSON.parse(
		sliceMetadata({
			scale: 2,
			frame: 1,
			slices: [
				{
					image: "keyed.png",
					slice: {
						id: "slice-keyed",
						name: "Keyed",
						x: 0,
						y: 0,
						width: 10,
						height: 10,
						nineSlice: { left: 2, top: 2, right: 2, bottom: 2 },
						keys: [
							{
								frame: 1,
								x: 2,
								y: -1,
								width: 6,
								height: 8,
								nineSlice: { left: 1, top: 1, right: 1, bottom: 1 },
								pivot: { x: -2, y: 9 },
							},
						],
					},
				},
			],
		}),
	) as typeof metadata;
	const keyedSlice = keyed.slices[0]!;
	if (
		keyedSlice.source.x !== 2 ||
		keyedSlice.source.y !== -1 ||
		keyedSlice.source.w !== 6 ||
		keyedSlice.source.h !== 8 ||
		keyedSlice.size.w !== 12 ||
		keyedSlice.size.h !== 16 ||
		keyedSlice.nineSlice?.left !== 2 ||
		keyedSlice.center?.w !== 8 ||
		keyedSlice.pivot?.x !== -4 ||
		keyedSlice.pivot.y !== 18 ||
		keyedSlice.keys.length !== 2 ||
		keyedSlice.keys[1]!.frame !== 1 ||
		keyedSlice.keys[1]!.bounds.x !== 2
	) {
		throw new Error("slice metadata per-frame keys changed");
	}

	if (
		sliceAsepriteColor({ color: "#11223380" }) !== "#11223380" ||
		sliceAsepriteColor({ color: "#112233" }) !== "#112233ff" ||
		sliceAsepriteColor({}) !== undefined
	) {
		throw new Error("slice Aseprite RGBA color normalization changed");
	}
	const center = nineSliceToCenterRect(
		{ left: 2, top: 1, right: 3, bottom: 4 },
		12,
		10,
	);
	const roundTrippedNine = centerRectToNineSlice(center, 12, 10);
	if (
		center.x !== 2 ||
		center.y !== 1 ||
		center.width !== 7 ||
		center.height !== 5 ||
		JSON.stringify(roundTrippedNine) !==
			JSON.stringify({ left: 2, top: 1, right: 3, bottom: 4 })
	) {
		throw new Error("slice 9-patch center conversion changed");
	}
	if (
		validatePivot({ x: -50, y: 99 }) !== null ||
		validateSliceRect([], { x: -4, y: -2, width: 2, height: 2 }) !== null ||
		validateSliceRect(
			[{ id: "other", x: 0, y: 0, width: 5, height: 5 }],
			{ x: 2, y: 2, width: 5, height: 5 },
		) !== null
	) {
		throw new Error("slice relaxed overlap/canvas validation changed");
	}

	const multiFrameSlice = {
		id: "multi",
		name: "Multi",
		x: 0,
		y: 0,
		width: 4,
		height: 4,
		keys: [
			{ frame: 1, x: 1, y: 0, width: 4, height: 4 },
			{ frame: 3, x: 1, y: 2, width: 3, height: 4 },
		],
	};
	const remapped = remapSlicesForFrameMapping([multiFrameSlice], [0, 1, 1, 3])[0]!;
	if (
		sliceGeometryAt(remapped, 2).x !== 1 ||
		sliceGeometryAt(remapped, 2).y !== 0 ||
		sliceGeometryAt(remapped, 3).y !== 2 ||
		sliceKeyList(remapped).length !== 3
	) {
		throw new Error("slice frame remapping changed");
	}
	const rebuilt = sliceWithFrameGeometries(multiFrameSlice, [
		{ x: 0, y: 0, width: 4, height: 4 },
		{ x: 1, y: 0, width: 4, height: 4 },
		{ x: 1, y: 0, width: 4, height: 4 },
		{ x: 1, y: 2, width: 3, height: 4 },
	]);
	if (
		JSON.stringify(rebuilt.keys) !== JSON.stringify(multiFrameSlice.keys)
	) {
		throw new Error("slice key compression changed");
	}
	const offCanvasDoc = createDoc(4, 4);
	offCanvasDoc.layers[0]!.cels[0]!.pixels[0] = packColor("#ff0000");
	const padded = cropExportDocToRect(offCanvasDoc, {
		x: -2,
		y: -1,
		width: 4,
		height: 4,
	});
	if (
		padded.width !== 4 ||
		padded.height !== 4 ||
		padded.layers[0]!.cels[0]!.pixels[1 * 4 + 2] !== packColor("#ff0000") ||
		padded.layers[0]!.cels[0]!.pixels[0] !== 0
	) {
		throw new Error("off-canvas slice export padding changed");
	}
}

function assertSelectionTransform(): void {
	const A = packColor("#ff0000");
	const B = packColor("#00ff00");
	const C = packColor("#0000ff");
	const D = packColor("#ffff00");
	const E = packColor("#ff00ff");
	const F = packColor("#00ffff");
	const pixels = new Uint32Array([A, B, C, D, E, F]);
	// Every pixel is selected except (1,1) = D.
	const mask = new Uint8Array([1, 1, 1, 0, 1, 1]);
	const source = { pixels, mask, width: 2, height: 3 };

	const identity = transformSelection(source, {
		scaleX: 1,
		scaleY: 1,
		skewX: 0,
		skewY: 0,
		angle: 0,
	});
	if (
		identity.width !== 2 ||
		identity.height !== 3 ||
		identity.pixels.join() !== pixels.join() ||
		identity.mask.join() !== mask.join()
	) {
		throw new Error("selection transform identity changed");
	}

	const flipped = warpScaleSkew(source, -1, 1, 0, 0);
	if (flipped.pixels.join() !== [B, A, D, C, F, E].join()) {
		throw new Error("selection transform horizontal flip changed");
	}
	if (flipped.mask.join() !== [1, 1, 0, 1, 1, 1].join()) {
		throw new Error("selection transform flip mask changed");
	}

	const doubled = warpScaleSkew(source, 2, 2, 0, 0);
	if (doubled.width !== 4 || doubled.height !== 6) {
		throw new Error("selection transform 2× dimensions changed");
	}
	if (doubled.pixels.slice(0, 4).join() !== [A, A, B, B].join()) {
		throw new Error("selection transform 2× scale changed");
	}

	const quarter = rotateRotsprite(source, Math.PI / 2);
	if (quarter.width !== 3 || quarter.height !== 2) {
		throw new Error("selection transform 90° dimensions changed");
	}
	if (quarter.pixels.join() !== [E, C, A, F, D, B].join()) {
		throw new Error("selection transform 90° rotation changed");
	}
	if (quarter.mask.join() !== [1, 1, 1, 1, 0, 1].join()) {
		throw new Error("selection transform 90° mask changed");
	}

	const rotated = rotateRotsprite(source, 0.7);
	if (rotated.width <= 0 || rotated.height <= 0 || rotated.pixels.length === 0) {
		throw new Error("selection transform arbitrary rotation empty");
	}

	const affine = transformSelection(source, {
		scaleX: 1.25,
		scaleY: 0.8,
		skewX: 0.2,
		skewY: -0.15,
		angle: 0.35,
	});
	if (
		affine.width <= 0 ||
		affine.height <= 0 ||
		affine.pixels.every((pixel) => pixel === 0) ||
		affine.pixels.some(
			(pixel) => pixel !== 0 && ![A, B, C, D, E, F].includes(pixel),
		)
	) {
		throw new Error("selection Rotsprite affine transform changed");
	}
}

function assertTweening(): void {
	const defaults = normalizeTweenOptions(undefined);
	if (
		defaults.frames !== 4 ||
		defaults.placement !== "future" ||
		defaults.easing !== "linear" ||
		defaults.scaleX !== 100
	) {
		throw new Error("tween defaults changed");
	}

	const future = tweenPoses(
		normalizeTweenOptions({ frames: 4, moveX: 9, placement: "future" }),
	);
	if (future.length !== 3 || future[2]!.moveX !== 9) {
		throw new Error("future tween poses changed");
	}
	if (Math.abs(future[0]!.moveX - 3) > 1e-9) {
		throw new Error("future tween linear progress changed");
	}

	const before = tweenPoses(
		normalizeTweenOptions({ frames: 4, moveX: 9, placement: "before" }),
	);
	if (before.length !== 3 || before[0]!.moveX !== 9) {
		throw new Error("before tween poses changed");
	}
	if (Math.abs(before[2]!.moveX - 3) > 1e-9) {
		throw new Error("before tween linear progress changed");
	}

	const red = packColor("#ff0000");
	const blue = packColor("#0000ff");
	const cel = createCel(new Uint32Array([red, blue]), 2, 1, 4, 5);
	const moved = transformCelForTween(cel, computeTweenSourceRect([cel]), {
		moveX: 2,
		moveY: -1,
		transform: { scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, angle: 0 },
	});
	if (
		moved.x !== 6 ||
		moved.y !== 4 ||
		moved.width !== 2 ||
		moved.height !== 1 ||
		moved.pixels.join() !== [red, blue].join()
	) {
		throw new Error("tween movement changed");
	}

	const rotated = transformCelForTween(
		cel,
		computeTweenSourceRect([cel]),
		{
			moveX: 0,
			moveY: 0,
			transform: {
				scaleX: 1,
				scaleY: 1,
				skewX: 0,
				skewY: 0,
				angle: Math.PI / 2,
			},
		},
	);
	if (
		rotated.width !== 1 ||
		rotated.height !== 2 ||
		rotated.pixels.join() !== [red, blue].join()
	) {
		throw new Error("tween quarter rotation changed");
	}

	const base = createCel(new Uint32Array([red, red]), 2, 1, 0, 0);
	const overlay = createCel(new Uint32Array([blue]), 1, 1, 1, 0);
	const merged = overlayTweenCel(base, overlay);
	if (
		!merged.changed ||
		!merged.cel ||
		merged.cel.pixels.join() !== [red, blue].join()
	) {
		throw new Error("tween overlay changed");
	}
	const emptyOverlay = overlayTweenCel(base, createCel(new Uint32Array([0]), 1, 1, 0, 0));
	if (emptyOverlay.changed || emptyOverlay.cel !== base) {
		throw new Error("tween transparent overlay changed destination");
	}

	if (normalizeTweenOptions({ easing: "ease-in" }).easing !== "quad-in") {
		throw new Error("tween legacy easing normalization changed");
	}
	const parsed = parseTweenEasing("sine-out-in");
	if (
		parsed.family !== "sine" ||
		parsed.direction !== "out-in" ||
		tweenEasingId(parsed.family, parsed.direction) !== "sine-out-in"
	) {
		throw new Error("tween easing parsing changed");
	}
	if (
		Math.abs(tweenEasedProgress("quad-out-in", 0.25) - 0.375) > 1e-9 ||
		Math.abs(tweenEasedProgress("quart-in", 0.5) - 1 / 16) > 1e-9 ||
		Math.abs(tweenEasedProgress("sine-in", 0.5) - (1 - Math.SQRT1_2)) >
			1e-9
	) {
		throw new Error("tween easing curve changed");
	}
	if (
		tweenEasedProgress("quad-out-in", 0) !== 0 ||
		tweenEasedProgress("quad-out-in", 1) !== 1
	) {
		throw new Error("tween easing endpoints changed");
	}
}

function assertBrushAndDither(): void {
	const mask = maskFromRows(["#.", ".#"]);
	const encoded = encodeMask(mask);
	const decoded = decodeMask(mask.width, mask.height, encoded);
	if (!decoded || decoded.data.join() !== mask.data.join()) {
		throw new Error("mask encode/decode round-trip changed");
	}

	const selection = new Uint8Array(16);
	for (const index of [5, 6, 9, 10]) selection[index] = 1;
	const fromSelection = maskFromSelection(selection, 4, 4);
	if (
		!fromSelection ||
		fromSelection.x !== 1 ||
		fromSelection.y !== 1 ||
		fromSelection.mask.width !== 2 ||
		fromSelection.mask.height !== 2 ||
		fromSelection.mask.data.join() !== "1,1,1,1"
	) {
		throw new Error("brush from selection bounds changed");
	}

	const scaled = scaleMaskToLongest(maskFromRows(["#.", ".."]), 4);
	if (
		scaled.width !== 4 ||
		scaled.height !== 4 ||
		scaled.data.join() !== "1,1,0,0,1,1,0,0,0,0,0,0,0,0,0,0"
	) {
		throw new Error("mask nearest scaling changed");
	}

	const red = packColor("#ff0000");
	const target = new Uint32Array(16);
	const fullMask = maskFromRows(["##", "##"]);
	stampMask(target, 4, 4, 1, 1, { mask: fullMask, color: red });
	if (
		target[5] !== red ||
		target[6] !== red ||
		target[9] !== red ||
		target[10] !== red ||
		target[0] !== 0
	) {
		throw new Error("custom mask stamping changed");
	}

	const clipped = new Uint32Array(16);
	const clip = new Uint8Array(16);
	clip[5] = 1;
	stampMask(clipped, 4, 4, 1, 1, { mask: fullMask, color: red, clip });
	if (clipped.filter((value) => value === red).length !== 1 || clipped[5] !== red) {
		throw new Error("brush selection clipping changed");
	}

	const faded = new Uint32Array(1);
	stampMask(faded, 1, 1, 0, 0, {
		mask: maskFromRows(["#"]),
		color: red,
		opacity: 128,
	});
	if ((faded[0]! >>> 24) !== 128 || (faded[0]! & 0x00ffffff) !== 0x000000ff) {
		throw new Error("brush ink opacity changed");
	}

	const erased = new Uint32Array([packColor("#ff0000")]);
	stampMask(erased, 1, 1, 0, 0, {
		mask: maskFromRows(["#"]),
		color: 0,
		opacity: 128,
	});
	if ((erased[0]! >>> 24) !== 127) {
		throw new Error("eraser opacity changed");
	}

	const checker = BUILTIN_DITHER_PATTERNS[0]!;
	const sampler = {
		pattern: checker,
		offsetX: 0,
		offsetY: 0,
		align: "canvas" as const,
	};
	const ditherStamp = new Uint32Array(16);
	stampMask(ditherStamp, 4, 4, 1, 1, {
		mask: fullMask,
		color: red,
		dither: sampler,
	});
	let ditherCount = 0;
	for (let y = 1; y <= 2; y++) {
		for (let x = 1; x <= 2; x++) {
			if (ditherStamp[y * 4 + x] === red) ditherCount++;
		}
	}
	if (ditherCount !== 2) throw new Error("live dither stamp count changed");
	if (ditherPatternAt(checker, -1, -1) !== ditherPatternAt(checker, 1, 1)) {
		throw new Error("dither negative offset phase changed");
	}

	const fill = new Uint32Array(16);
	fillPixels(fill, 4, 4, 0, 0, red, 0, true, null, false, undefined, sampler);
	if (fill.filter((value) => value === red).length !== 8) {
		throw new Error("dithered flood fill count changed");
	}

	const gray = packColor("#808080");
	const grayPixels = new Uint32Array(64).fill(gray);
	const ordered = ditherPixels(grayPixels, 8, 8, {
		method: "ordered",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "two-color",
		lightColor: packColor("#ffffff"),
		darkColor: packColor("#000000"),
	});
	const white = packColor("#ffffff");
	const black = packColor("#000000");
	let whiteCount = 0;
	let blackCount = 0;
	for (const value of ordered) {
		if ((value >>> 24) !== 255) throw new Error("ordered dither lost alpha");
		if (value === white) whiteCount++;
		else if (value === black) blackCount++;
		else throw new Error("ordered dither produced an extra color");
	}
	if (whiteCount === 0 || blackCount === 0) {
		throw new Error("ordered dither did not mix both colors");
	}

	const selected = new Uint8Array(64);
	for (let index = 0; index < 4; index++) selected[index] = 1;
	const diffused = ditherPixels(grayPixels, 8, 8, {
		method: "diffusion",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "two-color",
		lightColor: white,
		darkColor: black,
		mask: selected,
	});
	const diffusedAgain = ditherPixels(grayPixels, 8, 8, {
		method: "diffusion",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "two-color",
		lightColor: white,
		darkColor: black,
		mask: selected,
	});
	if (diffused.join() !== diffusedAgain.join()) {
		throw new Error("error diffusion is not deterministic");
	}
	for (let index = 4; index < diffused.length; index++) {
		if (diffused[index] !== gray) {
			throw new Error("dither selection leaked outside its mask");
		}
	}

	const palette = [packColor("#ff0000"), packColor("#00ff00"), packColor("#0000ff")];
	const paletteResult = ditherPixels(grayPixels, 8, 8, {
		method: "ordered",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "palette",
		lightColor: white,
		darkColor: black,
		palette,
	});
	const allowed = new Set(palette.map((color) => color & 0x00ffffff));
	for (const value of paletteResult) {
		if (!allowed.has(value & 0x00ffffff)) {
			throw new Error("palette dither produced an off-palette color");
		}
	}

	const exactPalette = [
		packColor("#112233"),
		packColor("#445566"),
		packColor("#778899"),
		packColor("#aabbcc"),
		packColor("#ddeeff"),
	];
	const exactSource = new Uint32Array(16).fill(exactPalette[2]!);
	const exactResult = ditherPixels(exactSource, 4, 4, {
		method: "ordered",
		matrix: "bayer4",
		diffusion: "floyd-steinberg",
		serpentine: true,
		target: "palette",
		lightColor: white,
		darkColor: black,
		palette: exactPalette,
	});
	if (exactResult.some((value) => value !== exactPalette[2])) {
		throw new Error("palette dither changed an exact palette color");
	}

	const circle = brushMaskFor(BUILTIN_BRUSHES[1]!, 16);
	const preview = brushPreviewMask(BUILTIN_BRUSHES[1]!, 8);
	if (
		circle.width !== 16 ||
		preview.width !== 8 ||
		!circle.data.some((value) => value === 0)
	) {
		throw new Error("built-in brush mask generation changed");
	}

	// Dither alignment changes the phase relative to the stroke.
	const brushSampler = {
		pattern: checker,
		offsetX: 0,
		offsetY: 0,
		align: "brush" as const,
	};
	if (
		ditherAllows(sampler, 10, 10, 1, 0) ===
		ditherAllows(brushSampler, 10, 10, 1, 0)
	) {
		throw new Error("dither alignment did not change sampling");
	}
}

function assertFilters(): void {
	const red = packColor("#ff0000");
	const blue = packColor("#0000ff");
	const center = packColor("#ffffff");
	const outlineColor = packColor("#00ff00");

	// A single opaque pixel grows a four-way outline.
	const single = new Uint32Array([0, 0, 0, 0, center, 0, 0, 0, 0]);
	const cross = outlinePixels(single, 3, 3, {
		thickness: 1,
		color: outlineColor,
		placement: "outside",
		diagonals: false,
	});
	const expectedCross = [0, outlineColor, 0, outlineColor, center, outlineColor, 0, outlineColor, 0];
	if (cross.join() !== expectedCross.join()) {
		throw new Error("outline four-way growth changed");
	}
	if (single[1] !== 0) throw new Error("outline mutated its input");

	const full = outlinePixels(single, 3, 3, {
		thickness: 1,
		color: outlineColor,
		placement: "outside",
		diagonals: true,
	});
	if (full.filter((value) => value === outlineColor).length !== 8) {
		throw new Error("outline diagonal growth changed");
	}

	// A selection clips the new outline pixels.
	const clipMask = new Uint8Array([0, 1, 0, 0, 0, 0, 0, 0, 0]);
	const clippedOutline = outlinePixels(single, 3, 3, {
		thickness: 1,
		color: outlineColor,
		placement: "outside",
		diagonals: true,
		mask: clipMask,
	});
	if (
		clippedOutline[1] !== outlineColor ||
		clippedOutline[3] !== 0 ||
		clippedOutline[5] !== 0
	) {
		throw new Error("outline selection clipping changed");
	}

	// Inside placement recolors the band without eating the center.
	const solid = new Uint32Array(9).fill(center);
	const inside = outlinePixels(solid, 3, 3, {
		thickness: 1,
		color: outlineColor,
		placement: "inside",
		diagonals: true,
	});
	if (inside[4] !== center || inside[0] !== outlineColor) {
		throw new Error("inner outline placement changed");
	}

	// Drop shadow lands offset and leaves the source pixel alone.
	const shadow = dropShadowPixels(single, 3, 3, {
		offsetX: 1,
		offsetY: 1,
		spread: 0,
		color: blue,
	});
	if (shadow[4] !== center || shadow[8] !== blue || shadow[0] !== 0) {
		throw new Error("drop shadow offset changed");
	}

	const spreadShadow = dropShadowPixels(single, 3, 3, {
		offsetX: 0,
		offsetY: 0,
		spread: 1,
		color: blue,
	});
	if (
		spreadShadow[4] !== center ||
		spreadShadow[1] !== blue ||
		spreadShadow[0] !== blue
	) {
		throw new Error("drop shadow spread changed");
	}

	// Color replace matches RGB, keeps alpha, and counts hits.
	const replaceSource = new Uint32Array([
		packColor("#ff0000", 128),
		packColor("#00ff00"),
		packColor("#ff0100"),
		0,
	]);
	const replaceOptions = {
		from: red,
		to: blue,
		tolerance: 0,
		preserveAlpha: true,
	};
	const replaced = replaceColorPixels(replaceSource, 2, 2, replaceOptions);
	if (replaced[0] !== packColor("#0000ff", 128)) {
		throw new Error("color replace alpha preservation changed");
	}
	if (replaced[1] !== packColor("#00ff00") || replaced[3] !== 0) {
		throw new Error("color replace exact match changed");
	}
	if (countColorReplacement(replaceSource, 2, 2, replaceOptions) !== 1) {
		throw new Error("color replace match count changed");
	}
	const wide = { ...replaceOptions, tolerance: 1 };
	if (countColorReplacement(replaceSource, 2, 2, wide) !== 2) {
		throw new Error("color replace tolerance count changed");
	}
}

function assertGradientMap(): void {
	const stops = [
		{ position: 0, color: "#000000" },
		{ position: 0.5, color: "#ff0000" },
		{ position: 1, color: "#ffffff" },
	];
	const source = new Uint32Array([
		packColor("#000000"),
		packColor("#ffffff"),
		packColor("#808080", 128),
		packColor("#00ff00", 64),
		0,
	]);
	const mapped = gradientMapPixels(source, 5, 1, {
		stops,
		space: "rgb",
		source: "luminance",
	});
	if (mapped[0] !== packColor("#000000")) {
		throw new Error("gradient map black endpoint changed");
	}
	if (mapped[1] !== packColor("#ffffff")) {
		throw new Error("gradient map white endpoint changed");
	}
	if ((mapped[2]! >>> 24) !== 128 || (mapped[3]! >>> 24) !== 64) {
		throw new Error("gradient map lost alpha");
	}
	if ((mapped[2]! & 0xff) !== 255 || ((mapped[2]! >>> 8) & 0xff) > 4) {
		throw new Error("gradient map lookup changed");
	}
	if (mapped[4] !== 0) {
		throw new Error("gradient map painted a transparent pixel");
	}
	if (source[2] !== packColor("#808080", 128)) {
		throw new Error("gradient map mutated its input");
	}

	// A selection limits which pixels are rewritten.
	const mask = new Uint8Array([1, 0, 0, 0, 0]);
	const masked = gradientMapPixels(source, 5, 1, {
		stops,
		mask,
	});
	if (masked[1] !== packColor("#ffffff") || masked[0] !== packColor("#000000")) {
		throw new Error("gradient map selection clipping changed");
	}

	// Inversion reads the gradient backwards.
	const inverted = gradientMapPixels(source, 5, 1, { stops, invert: true });
	if (inverted[0] !== packColor("#ffffff")) {
		throw new Error("gradient map inversion changed");
	}

	// Palette-target brightness sources differ for pure green.
	const average = gradientMapPixels(source, 5, 1, {
		stops,
		source: "average",
	});
	if (average[3] === mapped[3]) {
		throw new Error("gradient map brightness sources are identical");
	}

	// Duplicate positions create a hard stop instead of a blend.
	const hard = [
		{ position: 0, color: "#000000" },
		{ position: 0.5, color: "#000000" },
		{ position: 0.5, color: "#ffffff" },
		{ position: 1, color: "#ffffff" },
	];
	if (
		sampleGradientHex(hard, 0.49, "rgb") !== "#000000" ||
		sampleGradientHex(hard, 0.51, "rgb") !== "#ffffff"
	) {
		throw new Error("gradient map hard stop changed");
	}

	// Endpoints survive the OKLab path exactly.
	if (
		sampleGradientHex(stops, 0, "oklab") !== "#000000" ||
		sampleGradientHex(stops, 1, "oklab") !== "#ffffff"
	) {
		throw new Error("OKLab gradient endpoints changed");
	}
	if (buildGradientLut(stops).length !== 256) {
		throw new Error("gradient lookup table size changed");
	}

	// Invalid or out-of-range stops are normalized and sorted.
	const sloppy = normalizeGradientStops([
		{ position: 2, color: "#FFFFFF" },
		{ position: -1, color: "#000000" },
		{ color: "nope" },
	]);
	if (
		sloppy.length !== 2 ||
		sloppy[0]!.position !== 0 ||
		sloppy[0]!.color !== "#000000" ||
		sloppy[1]!.position !== 1 ||
		sloppy[1]!.color !== "#ffffff"
	) {
		throw new Error("gradient stop normalization changed");
	}
	const defaults = defaultGradientStops();
	if (defaults.length < 2) {
		throw new Error("default gradient stops are missing");
	}
	defaults[0]!.color = "#123456";
	if (defaultGradientStops()[0]!.color === "#123456") {
		throw new Error("default gradient stops are not isolated copies");
	}

	// The non-destructive group effect shares the same filter.
	const effect = createGroupEffect("gradient-map");
	if (
		effect.kind !== "gradient-map" ||
		!effect.enabled ||
		(effect.options.gradient?.length ?? 0) < 2
	) {
		throw new Error("gradient map group effect defaults changed");
	}
	const effectPixels = applyGroupEffect(source, 5, 1, {
		...effect,
		options: { ...effect.options, gradient: stops },
	});
	if (effectPixels.join() !== mapped.join()) {
		throw new Error("gradient map group effect differs from the filter");
	}
	const restored = normalizeGroupEffects([
		{
			kind: "gradient-map",
			options: {
				gradient: [
					{ position: 1, color: "#ffffff" },
					{ position: 0, color: "#000000" },
				],
				gradientSpace: "oklab",
				gradientSource: "average",
				gradientInvert: true,
			},
		},
	]);
	const restoredEffect = restored[0];
	if (
		!restoredEffect ||
		restoredEffect.options.gradient?.[0]?.color !== "#000000" ||
		restoredEffect.options.gradientSpace !== "oklab" ||
		restoredEffect.options.gradientSource !== "average" ||
		restoredEffect.options.gradientInvert !== true
	) {
		throw new Error("gradient map effect normalization changed");
	}
	if (!groupEffectSummary(restoredEffect).includes("stops")) {
		throw new Error("gradient map effect summary changed");
	}

	// The effect stack survives serialization and cloneDoc keeps stops isolated.
	const effectDoc = createDoc(2, 2);
	effectDoc.layers = [];
	const group = createGroup("Gradient group");
	const child = createLayer("Gradient child", 2, 2, 1);
	child.parentId = group.id;
	child.cels[0]!.pixels[0] = packColor("#ff0000");
	const gradientEffect = {
		...effect,
		options: {
			...effect.options,
			gradient: stops,
			gradientSpace: "oklab" as const,
			gradientSource: "average" as const,
			gradientInvert: true,
		},
	};
	group.effects = [gradientEffect];
	effectDoc.layers.push(group, child);

	const bytes = serializeProject(effectDoc, "gradient", 0, child.id);
	const parsedEffectDoc = parseProject(bytes);
	if (!parsedEffectDoc) throw new Error("gradient map round-trip parse failed");
	const parsedGroup = parsedEffectDoc.doc.layers.find((layer) =>
		isGroupLayer(layer),
	);
	const parsedEffect = parsedGroup?.effects?.[0];
	if (
		parsedEffect?.kind !== "gradient-map" ||
		parsedEffect.options.gradient?.length !== stops.length ||
		parsedEffect.options.gradient?.[0]?.color !== stops[0]!.color ||
		parsedEffect.options.gradientSpace !== "oklab" ||
		parsedEffect.options.gradientSource !== "average" ||
		parsedEffect.options.gradientInvert !== true
	) {
		throw new Error("gradient map round-trip changed options");
	}

	const clonedDoc = cloneDoc(effectDoc);
	const clonedGradient = clonedDoc.layers.find((layer) =>
		isGroupLayer(layer),
	)?.effects?.[0]?.options.gradient;
	if (!clonedGradient || clonedGradient.length !== stops.length) {
		throw new Error("cloneDoc lost the gradient map stops");
	}
	clonedGradient[0]!.color = "#abcdef";
	if (gradientEffect.options.gradient![0]!.color === "#abcdef") {
		throw new Error("cloneDoc shared gradient map stops");
	}
}

function assertColorVision(): void {
	const source = new Uint32Array([
		packColor("#ff0000"),
		packColor("#00ff00"),
		packColor("#0000ff"),
		packColor("#808080", 0),
	]);
	const unchanged = simulateColorVisionPixels(source, 4, 1, {
		type: "none",
	});
	if (unchanged.join() !== source.join()) {
		throw new Error("color vision none changed pixels");
	}
	const zero = simulateColorVisionPixels(source, 4, 1, {
		type: "deuteranopia",
		intensity: 0,
	});
	if (zero.join() !== source.join()) {
		throw new Error("color vision 0% intensity changed pixels");
	}
	const full = simulateColorVisionPixels(source, 4, 1, {
		type: "deuteranopia",
		intensity: 100,
	});
	if (full[0] === source[0] || full[1] === source[1]) {
		throw new Error("color vision simulation did not change colors");
	}
	if ((full[3]! >>> 24) !== 0) {
		throw new Error("color vision simulation changed alpha");
	}
	const mask = new Uint8Array([1, 0, 0, 0]);
	const masked = simulateColorVisionPixels(source, 4, 1, {
		type: "protanopia",
		intensity: 100,
		mask,
	});
	if (
		masked[0] === source[0] ||
		masked[1] !== source[1] ||
		masked[2] !== source[2]
	) {
		throw new Error("color vision selection leaked outside its mask");
	}
	if (
		simulateColorVisionHex("#ff0000", "grayscale") !==
		simulateColorVisionHex("#ff0000", "grayscale")
	) {
		throw new Error("color vision simulation is not deterministic");
	}
	if (normalizeColorBlindnessType("not-a-type") !== "deuteranopia") {
		throw new Error("color blindness normalization changed");
	}
	const effect = createGroupEffect("color-blindness");
	if (
		effect.options.colorBlindness !== "deuteranopia" ||
		effect.options.intensity !== 100
	) {
		throw new Error("color blindness group effect defaults changed");
	}
	if (!groupEffectSummary(effect).includes("Deuteranopia")) {
		throw new Error("color blindness group effect summary changed");
	}
}

assertCanvasSizePresets();
assertLayerColors();
assertPaletteSorting();
assertColorSpaces();
assertPaletteReordering();
assertPaletteRamps();
assertDefaultPalette();
assertPaletteCycling();
assertPaletteAnalysis();
assertIndexedColor();
assertIndexedPng();
await assertIndexedPngBytes();
assertExportLayerScope();
assertSheetMetadata();
assertSliceExport();
assertLayerGroups();
assertSelectionTransform();
assertTweening();
assertBrushAndDither();
assertFilters();
assertGradientMap();
assertColorVision();
assertProjectRoundtrip(makeDoc(64, 64, 2, 3, 41), "sparse");
const opaqueDoc = makeDoc(64, 64, 1, 1, 42);
for (const cel of opaqueDoc.layers[0]!.cels) cel?.pixels.fill(0xff336699);
assertProjectRoundtrip(opaqueDoc, "flat");

const indexedDoc = makeDoc(16, 16, 1, 2, 45);
indexedDoc.colorMode = "indexed";
assertProjectRoundtrip(indexedDoc, "indexed color mode");

const referenceDoc = makeDoc(64, 64, 2, 3, 43);
referenceDoc.layers[0]!.locked = true;
referenceDoc.layers[0]!.color = "#14b8a6";
referenceDoc.layers[1]!.color = "#ef4444";
referenceDoc.references.push({
	id: "reference-1",
	name: "Mood board",
	bytes: new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4, 5, 6, 7, 8]),
	mime: "image/png",
	imageWidth: 1024,
	imageHeight: 768,
	x: -80,
	y: 24,
	width: 128,
	height: 96,
	rotation: 0,
	opacity: 0.75,
	visible: true,
	locked: false,
});
assertProjectRoundtrip(referenceDoc, "reference board");
assertAudioLayers();

const timingDoc = makeDoc(32, 32, 2, 4, 44);
timingDoc.frames[0]!.duration = 250;
timingDoc.tags = [
	{
		id: "tag-walk",
		name: "walk",
		from: 1,
		to: 2,
		color: "#3b82f6",
		direction: "ping-pong",
		repeat: 2,
		userData: "walk cycle",
	},
	{
		id: "tag-run",
		name: "run",
		from: 3,
		to: 3,
		color: "#ef4444",
		direction: "reverse",
	},
];
timingDoc.frames[3]!.duration = 40;
timingDoc.animationMode = "ping-pong";
timingDoc.animationLoop = false;
timingDoc.guides = [
	{ id: "guide-a", orientation: "vertical", position: 12.5 },
	{ id: "guide-b", orientation: "horizontal", position: 8 },
];
assertProjectRoundtrip(timingDoc, "frame metadata");

const sliceDoc = makeDoc(16, 16, 1, 2, 46);
sliceDoc.slices = [
	{
		id: "slice-a",
		name: "Panel",
		x: 1,
		y: 2,
		width: 10,
		height: 8,
		color: "#f9731680",
		nineSlice: { left: 2, top: 1, right: 3, bottom: 4 },
		pivot: { x: -2, y: 12 },
		userData: "ui panel",
		properties: { role: "panel", layers: 3, stretchable: true },
		keys: [
			{
				frame: 1,
				x: -3,
				y: 4,
				width: 9,
				height: 7,
				nineSlice: { left: 1, top: 2, right: 2, bottom: 1 },
				pivot: { x: 20, y: -4 },
			},
		],
	},
	{
		id: "slice-b",
		name: "Button",
		x: 6,
		y: 4,
		width: 5,
		height: 5,
	},
	{
		id: "slice-c",
		name: "Off canvas",
		x: -4,
		y: -3,
		width: 6,
		height: 5,
	},
];
assertProjectRoundtrip(sliceDoc, "slices");

// Cel links, per-cel opacity, and continuous layers.
{
	const celDoc = createDoc(2, 2);
	celDoc.frames = [{ id: "frame-a" }, { id: "frame-b" }];
	const celLayer = celDoc.layers[0]!;
	celLayer.cels = [
		createCel(new Uint32Array(4), 2, 2),
		createCel(new Uint32Array(4), 2, 2),
	];
	celLayer.continuous = true;
	celLayer.cels[0]!.pixels[0] = packColor("#ff0000");
	celLayer.cels[1]!.pixels[1] = packColor("#00ff00");
	// Link frame 0 to frame 1 (frame 1's pixels take priority).
	celLayer.cels[0] = celLayer.cels[1]!;
	celDoc.celProps = {
		[`${celLayer.id}:frame-a`]: { opacity: 0.5 },
		[`${celLayer.id}:frame-b`]: { zIndex: 2 },
	};

	const celBytes = serializeProject(
		celDoc,
		"cel features",
		0,
		celLayer.id,
	);
	const celParsed = parseProject(celBytes);
	if (!celParsed) throw new Error("cel features round-trip parse failed");
	const restoredCelLayer = celParsed.doc.layers[0]!;
	if (restoredCelLayer.continuous !== true) {
		throw new Error("cel features round-trip lost continuous");
	}
	if (restoredCelLayer.cels[0] !== restoredCelLayer.cels[1]) {
		throw new Error("cel features round-trip lost shared buffer");
	}
	const restoredCelProps = celParsed.doc.celProps;
	if (!restoredCelProps) throw new Error("cel features round-trip lost celProps");
	const restoredOpacity =
		restoredCelProps[`${restoredCelLayer.id}:${celParsed.doc.frames[0]!.id}`]
			?.opacity;
	const restoredZIndex =
		restoredCelProps[`${restoredCelLayer.id}:${celParsed.doc.frames[1]!.id}`]
			?.zIndex;
	if (restoredOpacity !== 0.5) {
		throw new Error("cel features round-trip lost opacity");
	}
	if (restoredZIndex !== 2) {
		throw new Error("cel features round-trip lost z-index");
	}
}

// Sparse/offset cels and arbitrary (non-adjacent) explicit link sets.
{
	const sparseDoc = createDoc(6, 6);
	sparseDoc.frames = [{ id: "f0" }, { id: "f1" }, { id: "f2" }];
	const layer = sparseDoc.layers[0]!;
	const linked = createCel(
		new Uint32Array([
			packColor("#ff0000"),
			packColor("#00ff00"),
			0,
			packColor("#0000ff"),
		]),
		2,
		2,
		1,
		2,
		"link-arbitrary",
	);
	layer.cels = [linked, null, linked];
	const composite = compositeFrame(sparseDoc, 0);
	if (composite[2 * 6 + 1] !== packColor("#ff0000")) {
		throw new Error("offset cel did not composite at x/y");
	}
	if (compositeFrame(sparseDoc, 1).some((pixel) => pixel !== 0)) {
		throw new Error("sparse null cel should composite transparent");
	}
	const clone = cloneDoc(sparseDoc);
	if (clone.layers[0]!.cels[1] !== null) {
		throw new Error("cloneDoc turned a sparse cel into a buffer");
	}
	if (clone.layers[0]!.cels[0] !== clone.layers[0]!.cels[2]) {
		throw new Error("cloneDoc lost non-adjacent cel link");
	}
	const sparseBytes = serializeProject(sparseDoc, "sparse cels", 0, layer.id);
	const parsed = parseProject(sparseBytes);
	if (!parsed) throw new Error("sparse cel round-trip parse failed");
	const restoredLayer = parsed.doc.layers[0]!;
	if (restoredLayer.cels[1] !== null) {
		throw new Error("sparse cel round-trip lost empty cel");
	}
	const restoredA = restoredLayer.cels[0]!;
	const restoredB = restoredLayer.cels[2]!;
	if (!restoredA || !restoredB || restoredA !== restoredB) {
		throw new Error("sparse cel round-trip lost non-adjacent link");
	}
	if (
		restoredA.x !== 1 ||
		restoredA.y !== 2 ||
		restoredA.width !== 2 ||
		restoredA.height !== 2 ||
		restoredA.linkSetId !== "link-arbitrary"
	) {
		throw new Error("sparse cel round-trip lost bounds or link set id");
	}
	if (restoredA.pixels[0] !== packColor("#ff0000")) {
		throw new Error("sparse cel round-trip lost pixels");
	}
	if (celToCanvas(restoredA, 6, 6)[2 * 6 + 1] !== packColor("#ff0000")) {
		throw new Error("restored offset cel did not materialize at x/y");
	}
	const scaled = scaleCelToCanvas(restoredA, 6, 6, 12, 12);
	if (scaled.x !== 2 || scaled.y !== 4 || scaled.width !== 4 || scaled.height !== 4) {
		throw new Error("scaleCelToCanvas lost offset/bounds geometry");
	}
	if (scaled.pixels[0] !== packColor("#ff0000")) {
		throw new Error("scaleCelToCanvas lost scaled pixel");
	}
	const resized = resizeCelToCanvas(restoredA, 6, 6, 8, 8, 1, 1);
	if (!resized || resized.x !== 2 || resized.y !== 3 || resized.width !== 2) {
		throw new Error("resizeCelToCanvas lost offset geometry");
	}
	const cropped = resizeCelToCanvas(restoredA, 6, 6, 4, 4, -1, -1);
	if (!cropped || cropped.x !== 0 || cropped.y !== 1 || cropped.width !== 2) {
		throw new Error("resizeCelToCanvas crop geometry changed");
	}
	const grown = resizeCelBounds(restoredA, { x: 0, y: 1, width: 4, height: 3 });
	if (grown.x !== 0 || grown.y !== 1 || grown.pixels[5] !== packColor("#ff0000")) {
		throw new Error("resizeCelBounds did not preserve document-space pixels");
	}
	const padded = createCel(
		new Uint32Array([0, 0, 0, 0, 0, packColor("#ff0000"), 0, 0, 0]),
		3,
		3,
		10,
		20,
	);
	const tight = tightenCel(padded);
	if (
		!tight ||
		tight.x !== 12 ||
		tight.y !== 21 ||
		tight.width !== 1 ||
		tight.height !== 1 ||
		tight.pixels.length !== 1
	) {
		throw new Error("tightenCel did not shrink to painted content");
	}
}

// --- Palette ramps and cycling -------------------------------------------
measure("generatePaletteRamp oklab 16 steps", 2000, 100, () => {
	generatePaletteRamp("#1d2b53", "#ff77a8", 16, "oklab");
});

const cyclePalette = [
	"#000000",
	"#1d2b53",
	"#7e2553",
	"#008751",
	"#ab5236",
	"#ff004d",
	"#29adff",
	"#ffec27",
];
const cycleMap = buildPaletteCycleMap(cyclePalette, { start: 0, end: 7 }, 3);
if (!cycleMap) throw new Error("palette cycle benchmark map missing");
const cycleSource = new Uint32Array(512 * 512);
for (let index = 0; index < cycleSource.length; index++) {
	cycleSource[index] =
		index % 3 === 0
			? packColor(cyclePalette[index % cyclePalette.length]!, 255)
			: packColor("#123456", 255);
}
const cycleTarget = new Uint32Array(cycleSource.length);
measure("palette cycle remap 512x512", 40, 5, () => {
	remapPalettePixels(cycleSource, cycleMap, cycleTarget);
});

// --- GIF export -----------------------------------------------------------
const gifDoc = makeDoc(128, 128, 3, 12, 31);
measure("exportGif 128x128x12", 4, 1, () => {
	const blob = exportGif(gifDoc, {
		scale: 1,
		fps: 12,
		loop: true,
		background: "transparent",
	});
	results["exportGif bytes"] = {
		median: blob.size,
		mean: blob.size,
		min: blob.size,
		max: blob.size,
	};
});

// --- Animation sequencing ------------------------------------------------
function assertTimelapse(): void {
	const doc = createDoc(2, 2);
	const layer = doc.layers[0]!;
	const base = new Uint32Array(4);
	layer.cels[0] = createCel(new Uint32Array(base), 2, 2);
	const afterFirst = new Uint32Array(base);
	afterFirst[0] = packColor("#ff0000");
	const afterSecond = new Uint32Array(afterFirst);
	afterSecond[1] = packColor("#00ff00");
	layer.cels[0]!.pixels.set(afterSecond);

	const entries = [
		{
			kind: "cels" as const,
			patches: [
				{
					layerId: layer.id,
					frame: 0,
					cel: createCel(new Uint32Array(base), 2, 2),
				},
			],
		},
		{
			kind: "cels" as const,
			patches: [
				{
					layerId: layer.id,
					frame: 0,
					cel: createCel(new Uint32Array(afterFirst), 2, 2),
				},
			],
		},
	];
	const build = buildTimelapseDoc(doc, entries, 0);
	if (build.steps !== 2 || build.frames.length !== 3) {
		throw new Error("timelapse: expected 2 steps and 3 frames");
	}
	const [first, second, third] = build.frames as [
		Uint32Array,
		Uint32Array,
		Uint32Array,
	];
	if (first[0] !== 0 || first[1] !== 0) {
		throw new Error("timelapse: base frame should be empty");
	}
	if (second[0] !== packColor("#ff0000") || second[1] !== 0) {
		throw new Error("timelapse: first step frame is wrong");
	}
	if (
		third[0] !== packColor("#ff0000") ||
		third[1] !== packColor("#00ff00")
	) {
		throw new Error("timelapse: final frame is wrong");
	}

	// A structural entry restores the whole earlier document.
	const fullDoc = createDoc(2, 2);
	fullDoc.layers[0]!.cels[0] = createCel(
		new Uint32Array(4).fill(packColor("#0000ff")),
		2,
		2,
	);
	doc.layers[0]!.cels[0] = createCel(new Uint32Array(afterSecond), 2, 2);
	const withFull = buildTimelapseDoc(
		doc,
		[{ kind: "full", doc: fullDoc }],
		0,
	);
	if (withFull.frames.length !== 2) {
		throw new Error("timelapse: full entry should add one state");
	}
	if (withFull.frames[0]![0] !== packColor("#0000ff")) {
		throw new Error("timelapse: full entry did not restore pixels");
	}
	if (withFull.frames[1]![0] !== packColor("#ff0000")) {
		throw new Error("timelapse: final state after full entry is wrong");
	}

	// Canvas resizes create states with other dimensions; earlier frames are
	// normalized into the current canvas instead of shrinking the video.
	const smallDoc = createDoc(1, 1);
	smallDoc.layers[0]!.cels[0]!.pixels.fill(packColor("#00ffff"));

	const resized = buildTimelapseDoc(doc, [{ kind: "full", doc: smallDoc }], 0);
	if (resized.frames[0]!.length !== 4 || resized.doc.width !== 2) {
		throw new Error("timelapse: resized earlier state was not normalized");
	}
	if (resized.frames[0]![0] !== packColor("#00ffff")) {
		throw new Error("timelapse: resized earlier pixels were lost");
	}
}

function assertAnimationSequence(): void {
	const expected: [readonly number[], "forward" | "backward" | "ping-pong", boolean, number[]][] = [
		[[0, 1, 2], "forward", true, [0, 1, 2]],
		[[0, 1, 2], "forward", false, [0, 1, 2]],
		[[0, 1, 2], "backward", true, [2, 1, 0]],
		[[0, 1, 2], "ping-pong", true, [0, 1, 2, 1]],
		[[0, 1, 2], "ping-pong", false, [0, 1, 2, 1, 0]],
		[[4, 5], "ping-pong", true, [4, 5]],
		[[4, 5], "ping-pong", false, [4, 5, 4]],
		[[7], "ping-pong", true, [7]],
		[[7], "backward", false, [7]],
		[[], "forward", true, []],
	];
	for (const [indices, mode, loop, sequence] of expected) {
		const actual = animationSequence(indices, mode, loop);
		if (actual.join(",") !== sequence.join(",")) {
			throw new Error(
				`animationSequence(${indices.join(",")}, ${mode}, ${loop}) = ${actual.join(",")}`,
			);
		}
	}
	if (normalizeAnimationMode("nope") !== "forward") {
		throw new Error("normalizeAnimationMode fallback changed");
	}
	if (normalizeAnimationMode("backward") !== "backward") {
		throw new Error("normalizeAnimationMode rejected backward");
	}
	const tagCases: [readonly number[], "forward" | "reverse" | "ping-pong" | "ping-pong-reverse", boolean, number[]][] = [
		[[0, 1, 2], "forward", true, [0, 1, 2]],
		[[0, 1, 2], "reverse", true, [2, 1, 0]],
		[[0, 1, 2], "ping-pong", true, [0, 1, 2, 1]],
		[[0, 1, 2], "ping-pong", false, [0, 1, 2, 1, 0]],
		[[0, 1, 2], "ping-pong-reverse", true, [2, 1, 0, 1]],
		[[0, 1, 2], "ping-pong-reverse", false, [2, 1, 0, 1, 2]],
	];
	for (const [indices, direction, loop, sequence] of tagCases) {
		const actual = tagPlaybackSequence(indices, direction, loop);
		if (actual.join(",") !== sequence.join(",")) {
			throw new Error(
				`tagPlaybackSequence(${indices.join(",")}, ${direction}, ${loop}) = ${actual.join(",")}`,
			);
		}
	}
	const baseTags = [{ id: "t", name: "walk", from: 1, to: 2 }];
	const inserted = shiftTagsForInsert(baseTags, 2, 1);
	if (inserted[0]!.from !== 1 || inserted[0]!.to !== 3) {
		throw new Error("shiftTagsForInsert did not extend the range");
	}
	const deleted = tagsAfterDelete(baseTags, [1], 4);
	if (deleted.length !== 1 || deleted[0]!.from !== 1 || deleted[0]!.to !== 1) {
		throw new Error("tagsAfterDelete did not shrink the range");
	}
	const reordered = tagsAfterReorder(baseTags, [0, 2, 1, 3]);
	if (reordered.length !== 1 || reordered[0]!.from !== 1 || reordered[0]!.to !== 2) {
		throw new Error("tagsAfterReorder changed the contiguous range");
	}
}
assertTimelapse();
assertAnimationSequence();
assertIsometricBox();

function assertIsometricBox(): void {
	const origin = { x: 0, y: 12 };
	const controls = [
		{ x: 7, y: 14 },
		{ x: 8, y: 14 },
		{ x: 15, y: 12 },
	];
	if (constrainIsoBoxPoint({ x: 0, y: 0 }, { x: -4, y: 8 }, ISO_BOX_STATE.SIDE_A, origin, []).x !== 0) {
		throw new Error("isometric box: side A did not clamp x to the origin");
	}
	const height = constrainIsoBoxPoint(
		{ x: 0, y: 0 },
		{ x: 2, y: 3 },
		ISO_BOX_STATE.HEIGHT,
		origin,
		controls,
	);
	if (height.x !== 15 || height.y !== 3) {
		throw new Error(`isometric box: height constraint produced ${height.x},${height.y}`);
	}
	const snapped = constrainIsoBoxAngle({ x: 10, y: 15 }, true, ISO_BOX_STATE.SIDE_A, origin, []);
	const snappedRelative = { x: snapped.x, y: snapped.y - origin.y };
	if (snappedRelative.x !== 9 || snappedRelative.y !== 4) {
		throw new Error(`isometric box: angle snap produced ${snappedRelative.x},${snappedRelative.y}`);
	}

	const line = isoBoxEdges(origin, [], ISO_BOX_STATE.SIDE_A, { x: 3, y: 12 }, 1);
	if (line.edgeTopLeft.length !== 4) {
		throw new Error("isometric box: initial line preview changed");
	}

	const fullControls: [
		{ x: number; y: number },
		{ x: number; y: number },
		{ x: number; y: number },
		{ x: number; y: number },
	] = [
		{ x: 7, y: 14 },
		{ x: 8, y: 14 },
		{ x: 15, y: 12 },
		{ x: 15, y: 4 },
	];
	const blue = packColor("#0098fe");
	const bitmap = generateIsometricBox({
		origin,
		controls: fullControls,
		thickness: 1,
		topColor: blue,
		leftColor: blue,
		rightColor: blue,
		edgeColor: shadeIsoBoxColor(blue, "darken", 0.5),
		edgeMode: "tool",
	});
	if (!bitmap || bitmap.width !== 16 || bitmap.height !== 14) {
		throw new Error("isometric box: unexpected filled bitmap dimensions");
	}
	let filled = 0;
	let bright = 0;
	let dark = 0;
	for (const pixel of bitmap.pixels) {
		if (pixel === 0) continue;
		filled++;
		if (pixel === blue) bright++;
		else dark++;
	}
	if (filled === 0 || bright === 0 || dark === 0) {
		throw new Error(`isometric box: fill/edge colors missing (${filled}, ${bright}, ${dark})`);
	}
	const outline = isoBoxEdgePoints(
		isoBoxEdges(origin, fullControls, ISO_BOX_STATE.READY, null, 1),
	);
	if (outline.length < 30) {
		throw new Error("isometric box: final outline is unexpectedly small");
	}
	if (shadeIsoBoxColor(packColor("#808080"), "lighten", 1) !== packColor("#ffffff")) {
		throw new Error("isometric box: lighten shading is wrong");
	}

	const thick = generateIsometricBox({
		origin,
		controls: fullControls,
		thickness: 3,
		topColor: blue,
		leftColor: blue,
		rightColor: blue,
		edgeColor: packColor("#000000"),
		edgeMode: "tool",
	});
	if (!thick || thick.width !== 18 || thick.pixels.every((pixel) => pixel === 0)) {
		throw new Error("isometric box: thick edges did not render");
	}
	const red = packColor("#ff0000");
	const green = packColor("#00ff00");
	const blueFace = packColor("#0000ff");
	const yellow = packColor("#ffff00");
	const none = generateIsometricBox({
		origin,
		controls: fullControls,
		thickness: 1,
		topColor: red,
		leftColor: green,
		rightColor: blueFace,
		edgeColor: yellow,
		edgeMode: "none",
	});
	if (!none) throw new Error("isometric box: none edge mode is missing");
	const allowed = new Set([0, red, green, blueFace]);
	if (none.pixels.some((pixel) => !allowed.has(pixel))) {
		throw new Error("isometric box: none edge mode introduced an edge color");
	}
	const average = generateIsometricBox({
		origin,
		controls: fullControls,
		thickness: 1,
		topColor: red,
		leftColor: green,
		rightColor: blueFace,
		edgeColor: yellow,
		edgeMode: "average",
	});
	const averageColor = packColor("#555555");
	if (!average || !average.pixels.includes(averageColor)) {
		throw new Error("isometric box: adjusted average edge color is missing");
	}
}

// --- 3D layers ------------------------------------------------------------
function assertScene3d(): void {
	const scene = createScene3d();
	if (scene.objects.length !== 1 || scene.objects[0]!.type !== "directional-light") {
		throw new Error("3d: new scenes should seed a directional light");
	}
	const box = createObject3d("box", "BoxMesh");
	scene.objects.push(box);
	if (!isValidTargetProperty(scene, box.id, "mesh:material:albedo_color")) {
		throw new Error("3d: material property path was rejected");
	}
	if (!isValidTargetProperty(scene, box.id, "mesh:material:albedo_texture")) {
		throw new Error("3d: unset texture path should still be valid");
	}
	if (isValidTargetProperty(scene, box.id, "mesh:surface_0/material:albedo_color")) {
		throw new Error("3d: primitive accepted a custom surface material path");
	}
	setSceneBaseProperty(scene, box.id, "mesh:material:shading_mode", "unshaded");
	setSceneBaseProperty(scene, box.id, "mesh:material:albedo_color", "#ff0000ff");
	const frame = renderScene3dFrame(scene, 0, 64, 64);
	if (frame[32 * 64 + 32] !== 0xff0000ff) {
		throw new Error(`3d: unshaded red box rendered ${frame[32 * 64 + 32]?.toString(16)}`);
	}
	const hit = raycastScene3d(scene, 0, 64, 64, 32.5, 32.5);
	if (!hit || hit.objectId !== box.id || hit.surfaceIndex !== null) {
		throw new Error("3d: raycast did not hit the box primitive");
	}

	// Supported primitive types all rasterize something.
	for (const type of ["sphere", "capsule", "cylinder", "prism", "torus", "plane"] as const) {
		const testScene = createScene3d();
		testScene.objects = [];
		const object = createObject3d(type);
		testScene.objects.push(object);
		setSceneBaseProperty(testScene, object.id, "mesh:material:shading_mode", "unshaded");
		let opaque = 0;
		for (const pixel of renderScene3dFrame(testScene, 0, 48, 48)) {
			if ((pixel >>> 24) > 0) opaque++;
		}
		if (opaque === 0) throw new Error(`3d: ${type} rendered empty`);
	}

	// Track resolution follows Godot value-track hold semantics.
	setTrackValue(scene, box.id, "position", 2, [1, 0, 0]);
	if (resolveObject3d(scene, box, 0).position[0] !== 1) {
		throw new Error("3d: before-first-key hold changed");
	}
	setTrackValue(scene, box.id, "position", 0, [0, 0, 0]);
	if (resolveObject3d(scene, box, 1).position[0] !== 0) {
		throw new Error("3d: interpolation between value keys changed");
	}
	if (resolveObject3d(scene, box, 5).position[0] !== 1) {
		throw new Error("3d: after-last-key hold changed");
	}
	if (!hasExplicitTrackKey(scene, box.id, "position", 2) || hasExplicitTrackKey(scene, box.id, "position", 1)) {
		throw new Error("3d: explicit key detection changed");
	}
	clearTrackValue(scene, box.id, "position", 0);
	if (resolveObject3d(scene, box, 1).position[0] !== 1) {
		throw new Error("3d: clearing a key did not fall back");
	}

	// Frame remapping / insertion shifts keys and copies explicit keys.
	const remapScene = createScene3d();
	const remapBox = createObject3d("box");
	remapScene.objects.push(remapBox);
	setTrackValue(remapScene, remapBox.id, "position", 0, [0, 0, 0]);
	setTrackValue(remapScene, remapBox.id, "position", 2, [2, 0, 0]);
	remapScene3dFrames(remapScene, [0, null, 1]);
	if (!hasExplicitTrackKey(remapScene, remapBox.id, "position", 0) || !hasExplicitTrackKey(remapScene, remapBox.id, "position", 1)) {
		throw new Error("3d: frame remap lost keys");
	}
	if (hasExplicitTrackKey(remapScene, remapBox.id, "position", 2)) {
		throw new Error("3d: frame remap left a dropped key");
	}
	const insertScene = createScene3d();
	const insertBox = createObject3d("box");
	insertScene.objects.push(insertBox);
	setTrackValue(insertScene, insertBox.id, "position", 0, [0, 0, 0]);
	setTrackValue(insertScene, insertBox.id, "position", 1, [1, 0, 0]);
	shiftScene3dTracksForInsert(insertScene, 1, 1, [1]);
	if (resolveObject3d(insertScene, insertBox, 1).position[0] !== 1 || resolveObject3d(insertScene, insertBox, 2).position[0] !== 1) {
		throw new Error("3d: frame insertion did not shift/copy keys");
	}
	setTrackValue(insertScene, insertBox.id, "position", 0, [0, 0, 0]);
	// Explicit frame 0 key holds until shifted frame 1? both are 1 in the copy;
	// change copied frame 1 value to verify independent keys.
	const cloned = cloneScene3d(insertScene);
	if (cloned.objects.length !== insertScene.objects.length) {
		throw new Error("3d: scene clone lost objects");
	}

	// Texture stamping is copy-on-write.
	const texture = createSolidTexture3d(4, 4, "#00000000");
	const stamped = stampTextureAtUV(texture, 0.1, 0.1, 0xffffffff, 1).texture;
	if (texture.pixels[0] !== 0 || stamped.pixels[0] !== 0xffffffff) {
		throw new Error("3d: texture stamp mutated its source or skipped painting");
	}

	// State serialization round-trips textures and tracks.
	const serialized = JSON.parse(JSON.stringify(serializeScene3d(scene))) as unknown;
	const parsedScene = parseScene3d(serialized);
	if (!parsedScene || parsedScene.objects.length !== scene.objects.length) {
		throw new Error("3d: scene serialization round-trip failed");
	}
	if (resolveObject3d(parsedScene, parsedScene.objects[1]!, 2).position[0] !== 1) {
		throw new Error("3d: scene serialization lost track frames");
	}

	// Gizmo geometry is hittable for a selected box.
	const gizmoScene = createScene3d();
	const gizmoBox = createObject3d("box");
	gizmoScene.objects.push(gizmoBox);
	const gizmo = buildGizmoGeometry(gizmoScene, 0, 64, 64, 4, gizmoBox.id, null);
	const arrow = gizmo.arrows.find((entry) => entry.handle === "x-pos");
	if (!arrow || hitTestGizmo(gizmo, arrow.to.x, arrow.to.y) !== "x-pos") {
		throw new Error("3d: gizmo arrow hit test failed");
	}

	// OBJ parser groups materials and triangulates quads.
	const objText = [
		"mtllib cube.mtl",
		"v -0.5 -0.5 0.5",
		"v 0.5 -0.5 0.5",
		"v 0.5 0.5 0.5",
		"v -0.5 0.5 0.5",
		"vt 0 0",
		"vt 1 0",
		"vt 1 1",
		"vt 0 1",
		"usemtl red",
		"f 1/1 2/2 3/3 4/4",
	].join("\n");
	const objSurfaces = parseObjText(
		objText,
		new Map([["cube.mtl", "newmtl red\nKd 1 0 0\n"]]),
		new Map(),
	);
	const mtlText = "usemtl red";
	void mtlText;
	if (objSurfaces.length !== 1 || objSurfaces[0]!.indices.length !== 6) {
		throw new Error("3d: OBJ parser did not triangulate the quad");
	}
	if (objSurfaces[0]!.material.albedoColor !== "#ff0000ff") {
		throw new Error("3d: OBJ material color was not applied");
	}

	// Minimal glTF triangle parsing.
	const positions = new Float32Array([
		-0.5, -0.5, 0.5,
		0.5, -0.5, 0.5,
		0.0, 0.5, 0.5,
	]);
	const indices = new Uint16Array([0, 1, 2]);
	const bytes = new Uint8Array(positions.byteLength + indices.byteLength + 4);
	new Uint8Array(bytes.buffer).set(new Uint8Array(positions.buffer), 0);
	new Uint8Array(bytes.buffer).set(
		new Uint8Array(indices.buffer),
		positions.byteLength + (positions.byteLength % 4),
	);
	const indexOffset = positions.byteLength + (positions.byteLength % 4);
	const gltfJson = {
		asset: { version: "2.0" },
		scene: 0,
		scenes: [{ nodes: [0] }],
		nodes: [{ mesh: 0, name: "Triangle", translation: [0, 0, 0] }],
		meshes: [{ name: "Tri", primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
		buffers: [{ byteLength: bytes.byteLength }],
		bufferViews: [
			{ buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
			{ buffer: 0, byteOffset: indexOffset, byteLength: indices.byteLength },
		],
		accessors: [
			{
				bufferView: 0,
				componentType: 5126,
				count: 3,
				type: "VEC3",
			},
			{
				bufferView: 1,
				componentType: 5123,
				count: 3,
				type: "SCALAR",
			},
		],
	};
	const gltfObjects = parseGltfDocument(gltfJson, new Map([[0, bytes]]), new Map(), "Triangle");
	if (
		gltfObjects.length !== 1 ||
		gltfObjects[0]!.type !== "mesh" ||
		gltfObjects[0]!.surfaces?.[0]?.indices.length !== 3
	) {
		throw new Error("3d: glTF document parser failed");
	}

	// Project file round-trip includes the scene, tracks, textures, and generated cel.
	const doc = createDoc(32, 32);
	const layer = createLayer("3D Layer 1", 32, 32, 1);
	layer.is3d = true;
	layer.scene3d = createScene3d();
	const layerBox = createObject3d("box", "BoxMesh");
	layer.scene3d.objects.push(layerBox);
	setTrackValue(layer.scene3d, layerBox.id, "mesh:material:albedo_color", 0, "#ff0000ff");
	setTrackValue(
		layer.scene3d,
		layerBox.id,
		"mesh:material:albedo_texture",
		0,
		createSolidTexture3d(4, 4, "#ffffffff"),
	);
	setTrackValue(layer.scene3d, "camera", "fov", 0, 80);
	doc.layers.push(layer);
	const projectBytes = serializeProject(doc, "3D round-trip", 0, layer.id);
	const parsedProject = parseProject(projectBytes);
	if (!parsedProject) throw new Error("3d: project round-trip parse failed");
	const parsedLayer = parsedProject.doc.layers.find((entry) => entry.is3d);
	if (!parsedLayer?.scene3d) throw new Error("3d: project round-trip lost the scene");
	const parsedBox = parsedLayer.scene3d.objects.find((entry) => entry.type === "box");
	const parsedTexture = parsedLayer.scene3d.tracks?.[parsedBox?.id ?? ""]?.[
		"mesh:material:albedo_texture"
	]?.["0"];
	const parsedCel = parsedLayer.cels[0];
	if (
		!parsedBox ||
		!parsedTexture ||
		typeof parsedTexture !== "object" ||
		!parsedCel ||
		parsedCel.pixels.every((pixel) => (pixel >>> 24) === 0)
	) {
		throw new Error("3d: project round-trip lost texture/scene/raster data");
	}
	// The 3D layer must not leak its rendered pixels into the cel section; a
	// clean parse still regenerates a visible cel from the scene.
	if (parsedCel.width > 32 || parsedCel.height > 32) {
		throw new Error("3d: regenerated 3D cel exceeded the canvas");
	}
	const sceneWithoutObjects = createScene3d();
	sceneWithoutObjects.objects = [];
	const emptyFrame = renderScene3dFrame(sceneWithoutObjects, 0, 8, 8);
	if (emptyFrame.some((pixel) => pixel !== 0)) {
		throw new Error("3d: empty scene rendered non-transparent pixels");
	}
	void (null as unknown as Scene3DData);
}
assertScene3d();

// --- Report ---------------------------------------------------------------
const report = {
	generatedAt: new Date().toISOString(),
	node: process.version,
	results: Object.fromEntries(
		Object.entries(results).map(([label, value]) => [
			label,
			{
				medianMs: Number(value.median.toFixed(3)),
				meanMs: Number(value.mean.toFixed(3)),
				minMs: Number(value.min.toFixed(3)),
				maxMs: Number(value.max.toFixed(3)),
			},
		]),
	),
};

console.log(JSON.stringify(report, null, 2));
