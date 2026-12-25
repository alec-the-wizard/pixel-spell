<script lang="ts">
	import AlertTriangle from "@lucide/svelte/icons/alert-triangle";
	import AppWindow from "@lucide/svelte/icons/app-window";
	import Download from "@lucide/svelte/icons/download";
	import Film from "@lucide/svelte/icons/film";
	import ImageIcon from "@lucide/svelte/icons/image";
	import LayoutGrid from "@lucide/svelte/icons/layout-grid";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import Upload from "@lucide/svelte/icons/upload";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import type { PixelBounds } from "$lib/editor/canvas.js";
	import { compositeFrameCached, frameDurationMs } from "$lib/editor/doc.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { exportIcon } from "$lib/editor/export-icon.js";
	import { exportVideo } from "$lib/editor/export-video.js";
	import {
		EXPORT_FORMATS,
		EXPORT_TAB_LABELS,
		FORMAT_EXTENSION,
		ICON_FORMATS,
		SHEET_METADATA_FORMATS,
		SLICE_METADATA_FORMATS,
		VIDEO_FORMATS,
		animationFrameIndices,
		cropExportDocToRect,
		downloadBlob,
		exportBaseName,
		exportDocForLayers,
		exportFileName,
		exportFormatSupportsGrayscale,
		exportFormatSupportsIndexed,
		exportFrameImage,
		exportSpriteSheet,
		flattenPixels,
		getSheetGeometry,
		iconFormatInfo,
		sheetMetadata,
		sliceMetadata,
		validateExportSize,
		videoFormatInfo,
		videoFormatSupportsAudio,
		type ExportBackground,
		type ExportFormat,
		type ExportLayerScope,
		type ExportTabId,
		type IconFormat,
		type SheetLayout,
		type SheetMetadataChoice,
		type SliceMetadataChoice,
		type VideoFormat,
	} from "$lib/editor/export.js";
	import {
		EXPORT_SETTINGS_FILENAME,
		loadStoredExportConfig,
		parseExportSettingsIni,
		serializeExportConfig,
		type ExportAreaScope,
		type ExportConfig,
		type PartialExportConfig,
	} from "$lib/editor/export-settings.js";
	import {
		exportSettingsEvents,
		storeExportSettings,
	} from "$lib/editor/export-settings-store.svelte.js";
	import { drawPixels, drawScaled } from "$lib/editor/render.js";
	import { grayscalePixels } from "$lib/editor/grayscale.js";
	import { snapHexToPalette } from "$lib/editor/indexed.js";
	import { indexedPreviewPixels } from "$lib/editor/indexed-png.js";
	import { selectionBounds } from "$lib/editor/selection.js";
	import {
		sliceColor,
		sliceGeometryAt,
		stretchNineSlicePixels,
	} from "$lib/editor/slice.js";
	import type { Slice, SliceGeometry } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	const TABS: ExportTabId[] = ["image", "spritesheet", "video", "icon"];
	const BACKGROUNDS: { id: ExportBackground; label: string; swatch: string }[] = [
		{ id: "transparent", label: "Transparent", swatch: "checkerboard" },
		{ id: "white", label: "White", swatch: "bg-white" },
		{ id: "black", label: "Black", swatch: "bg-black" },
	];
	const LAYOUTS: { id: SheetLayout; label: string }[] = [
		{ id: "horizontal", label: "Horizontal" },
		{ id: "vertical", label: "Vertical" },
		{ id: "grid", label: "Grid" },
	];
	const PREVIEW_MAX_WIDTH = 600;
	const PREVIEW_MAX_HEIGHT = 132;
	interface ExportAreaTarget {
		key: string;
		name: string;
		rect: PixelBounds;
		slice: Slice | null;
		geometry: SliceGeometry | null;
	}

	let activeTab = $state<ExportTabId>("image");
	let layerScope = $state<ExportLayerScope>("all");
	let selectedLayerIds = $state<string[]>([]);
	let areaScope = $state<ExportAreaScope>("canvas");
	let selectedSliceIds = $state<string[]>([]);
	let videoFrameSelection = $state<number[] | null>(null);
	let exporting = $state(false);
	let error = $state<string | null>(null);
	let previewCanvas = $state<HTMLCanvasElement>();
	let settingsInput = $state<HTMLInputElement>();
	let previewTimer: number | undefined;
	let wasOpen = false;
	let lastStoredRevision = 0;
	let sheetSourceCanvas: HTMLCanvasElement | null = null;
	let abortController: AbortController | null = null;

	let imageFrame = $state(0);
	let imageScale = $state(1);
	let imageFormat = $state<ExportFormat>("png");
	let imageBackground = $state<ExportBackground>("transparent");
	let imageQuality = $state(90);
	let imageFileName = $state("");
	let imageGrayscale = $state(false);
	let imageIndexed = $state(false);
	let sliceMetadataFormat = $state<SliceMetadataChoice>("none");
	let sliceStretchPreview = $state(false);

	let sheetScale = $state(1);
	let sheetLayout = $state<SheetLayout>("horizontal");
	let sheetColumns = $state(1);
	let sheetSpacing = $state(0);
	let sheetFormat = $state<ExportFormat>("png");
	let sheetBackground = $state<ExportBackground>("transparent");
	let sheetQuality = $state(90);
	let sheetFileName = $state("");
	let sheetGrayscale = $state(false);
	let sheetIndexed = $state(false);
	let sheetMetadataFormat = $state<SheetMetadataChoice>("none");
	let sheetPivotX = $state(50);
	let sheetPivotY = $state(50);

	let videoFormat = $state<VideoFormat>("gif");
	let videoScale = $state(1);
	let videoFps = $state(12);
	let videoLoop = $state(true);
	let videoIncludeAudio = $state(false);
	let videoBackground = $state<ExportBackground>("transparent");
	let videoQuality = $state(90);
	let videoFileName = $state("");

	let iconFormat = $state<IconFormat>("ico");
	let iconFrame = $state(0);
	let iconBackground = $state<ExportBackground>("transparent");
	let iconFileName = $state("");

	let exportDoc = $derived(
		layerScope === "selected"
			? exportDocForLayers(editor.doc, selectedLayerIds)
			: editor.doc,
	);

	let slices = $derived(editor.doc.slices ?? []);
	let selectionArea = $derived.by(() => {
		editor.selectionRevision;
		const selection = editor.selection;
		if (!selection) return null;
		return selectionBounds(selection, editor.doc.width, editor.doc.height);
	});
	let selectedSliceTargets = $derived(
		slices.filter((slice) => selectedSliceIds.includes(slice.id)),
	);
	let areaTargets = $derived.by((): ExportAreaTarget[] => {
		if (areaScope === "canvas") {
			return [
				{
					key: "canvas",
					name: "Entire canvas",
					rect: {
						x: 0,
						y: 0,
						width: editor.doc.width,
						height: editor.doc.height,
					},
					slice: null,
					geometry: null,
				},
			];
		}
		if (areaScope === "selection") {
			const bounds = selectionArea;
			return bounds
				? [
						{
							key: "selection",
							name: "Current selection",
							rect: bounds,
							slice: null,
							geometry: null,
						},
					]
				: [];
		}
		return selectedSliceTargets.map((slice) => {
			const geometry = sliceGeometryAt(slice, imageFrame);
			return {
				key: `slice-${slice.id}`,
				name: slice.name,
				rect: {
					x: geometry.x,
					y: geometry.y,
					width: geometry.width,
					height: geometry.height,
				},
				slice,
				geometry,
			};
		});
	});
	let previewTarget = $derived(areaTargets[0] ?? null);
	let selectedNineSliceCount = $derived(
		selectedSliceTargets.filter(
			(slice) => sliceGeometryAt(slice, imageFrame).nineSlice,
		).length,
	);
	let sliceStretchAvailable = $derived(
		areaScope === "slices" && Boolean(previewTarget?.geometry?.nineSlice),
	);

	let previewDoc = $derived(
		previewTarget
			? cropExportDocToRect(exportDoc, previewTarget.rect)
			: exportDoc,
	);

	let imageWidth = $derived(previewDoc.width * imageScale);
	let imageHeight = $derived(previewDoc.height * imageScale);
	let imageSizeError = $derived(validateExportSize(imageWidth, imageHeight));

	let sheetGeometry = $derived(
		getSheetGeometry(
			previewDoc.width * sheetScale,
			previewDoc.height * sheetScale,
			previewDoc.frames.length,
			sheetLayout,
			sheetColumns,
			sheetSpacing,
		),
	);
	let sheetSizeError = $derived(
		validateExportSize(sheetGeometry.width, sheetGeometry.height),
	);

	let videoInfo = $derived(videoFormatInfo(videoFormat));
	let videoSupportsAudio = $derived(videoFormatSupportsAudio(videoFormat));
	let hasAudioLayers = $derived(editor.audioLayers.length > 0);
	let iconInfo = $derived(iconFormatInfo(iconFormat));

	let paletteColors = $derived(editor.activePalette.colors);
	let paletteEmpty = $derived(paletteColors.length === 0);
	let paletteName = $derived(editor.activePalette.name);

	let videoWidth = $derived(previewDoc.width * videoScale);
	let videoHeight = $derived(previewDoc.height * videoScale);
	let videoFrames = $derived(
		animationFrameIndices(
			previewDoc,
			videoFrameSelection ?? editor.exportFrameIndices,
		),
	);
	let videoFrameCount = $derived(videoFrames.length);
	let videoSizeError = $derived(
		validateExportSize(videoWidth, videoHeight, videoFrameCount, true),
	);

	let sizeError = $derived(
		activeTab === "image"
			? imageSizeError
			: activeTab === "spritesheet"
				? sheetSizeError
				: activeTab === "video"
					? videoSizeError
					: null,
	);
	let areaError = $derived.by(() => {
		if (areaScope === "selection" && !selectionArea) {
			return "Create a pixel selection before exporting the current selection.";
		}
		if (areaScope === "slices" && selectedSliceTargets.length === 0) {
			return "Select at least one slice to export.";
		}
		return null;
	});
	let validationError = $derived(areaError ?? sizeError);

	let outputLabel = $derived.by(() => {
		if (activeTab === "image") return `${imageWidth} × ${imageHeight} px`;
		if (activeTab === "spritesheet") {
			return `${sheetGeometry.width} × ${sheetGeometry.height} px · ${sheetGeometry.columns} × ${sheetGeometry.rows}`;
		}
		if (activeTab === "video") {
			return `${videoWidth} × ${videoHeight} px · ${videoFrameCount} ${videoFrameCount === 1 ? "frame" : "frames"}`;
		}
		return `${iconInfo.label} · multi-size`;
	});

	let formatLabel = $derived.by(() => {
		const format = (id: ExportFormat): string =>
			EXPORT_FORMATS.find((entry) => entry.id === id)?.label ?? id.toUpperCase();

		if (activeTab === "image") {
			const grayscale =
				imageGrayscale && exportFormatSupportsGrayscale(imageFormat)
					? " · 8-bit grayscale"
					: "";
			const indexed =
				imageIndexed && exportFormatSupportsIndexed(imageFormat)
					? ` · indexed (${paletteName})`
					: "";
			const sliceMetadataLabel =
				areaScope === "slices" && sliceMetadataFormat !== "none"
					? ` · ${SLICE_METADATA_FORMATS.find((entry) => entry.id === sliceMetadataFormat)?.summary ?? "Slice JSON"}`
					: "";
			return `${format(imageFormat)} · ${imageBackground}${indexed}${grayscale}${sliceMetadataLabel}`;
		}
		if (activeTab === "spritesheet") {
			const metadata =
				SHEET_METADATA_FORMATS.find(
					(entry) => entry.id === sheetMetadataFormat,
				)?.summary ?? "";
			const grayscale =
				sheetGrayscale && exportFormatSupportsGrayscale(sheetFormat)
					? " · 8-bit grayscale"
					: "";
			const indexed =
				sheetIndexed && exportFormatSupportsIndexed(sheetFormat)
					? ` · indexed (${paletteName})`
					: "";
			return `${format(sheetFormat)} · ${sheetBackground}${indexed}${grayscale}${metadata ? ` · ${metadata}` : ""}`;
		}
		if (activeTab === "video") {
			const frameCount = videoFrameCount;
			const rangeLabel =
				videoFrameSelection ||
				editor.activeTag ||
				editor.selectedFrameIndices.length >= 2
					? ` · ${frameCount} ${frameCount === 1 ? "frame" : "frames"}`
					: "";
			if (videoFormat === "gif") {
				return `GIF · ${Math.round(videoFps)} fps fallback${videoLoop ? " · loop" : ""}${rangeLabel}`;
			}
			if (videoFormat === "apng") {
				return `APNG${videoLoop ? " · loop" : ""}${rangeLabel}`;
			}
			if (videoFormat === "webp") {
				return `Animated WebP · q${Math.round(videoQuality)}${videoLoop ? " · loop" : ""}${rangeLabel}`;
			}
			return `${videoInfo.label} · ${videoBackground}${rangeLabel}`;
		}
		return `${iconInfo.label} · ${iconBackground}`;
	});

	$effect(() => {
		if (open && !wasOpen) {
			activeTab = "image";
			layerScope = "all";
			areaScope = "canvas";
			selectedLayerIds = [...editor.layerSelection];
			selectedSliceIds = editor.slices.map((slice) => slice.id);
			videoFrameSelection = null;
			imageFrame = editor.activeFrame;
			imageScale = 1;
			imageFormat = "png";
			imageBackground = "transparent";
			imageQuality = 90;
			imageFileName = `${exportBaseName(editor.name)}-frame-${editor.activeFrame + 1}.png`;
			imageGrayscale = false;
			imageIndexed = editor.indexedMode;
			sliceMetadataFormat = editor.slices.some(
				(slice) =>
					slice.nineSlice ||
					slice.pivot ||
					slice.userData ||
					slice.color ||
					slice.properties ||
					slice.keys?.length ||
					sliceGeometryAt(slice, editor.activeFrame).nineSlice ||
					sliceGeometryAt(slice, editor.activeFrame).pivot,
			)
				? "json"
				: "none";
			sliceStretchPreview = false;

			sheetScale = 1;
			sheetLayout = "horizontal";
			sheetColumns = Math.max(
				1,
				Math.min(
					editor.doc.frames.length,
					Math.round(Math.sqrt(editor.doc.frames.length)),
				),
			);
			sheetSpacing = 0;
			sheetFormat = "png";
			sheetBackground = "transparent";
			sheetQuality = 90;
			sheetFileName = `${exportBaseName(editor.name)}-spritesheet.png`;
			sheetMetadataFormat = "none";
			sheetPivotX = 50;
			sheetPivotY = 50;
			sheetGrayscale = false;
			sheetIndexed = editor.indexedMode;

			videoFormat = hasAudioLayers ? "webm" : "gif";
			videoScale = 1;
			videoFps = editor.doc.fps;
			videoLoop = true;
			videoIncludeAudio = hasAudioLayers;
			videoBackground = "transparent";
			videoQuality = 90;
			videoFileName = `${exportBaseName(editor.name)}.${hasAudioLayers ? "webm" : "gif"}`;

			iconFormat = "ico";
			iconFrame = editor.activeFrame;
			iconBackground = "transparent";
			iconFileName = `${exportBaseName(editor.name)}.ico`;

			error = null;
			exporting = false;
			lastStoredRevision = exportSettingsEvents.importRevision;
			const stored = loadStoredExportConfig();
			if (
				hasAudioLayers &&
				stored.videoIncludeAudio === undefined &&
				(stored.videoFormat === undefined ||
					!videoFormatSupportsAudio(stored.videoFormat))
			) {
				// Projects with audio default to an audio-capable video container.
				delete stored.videoFormat;
				stored.videoIncludeAudio = true;
				if (stored.videoFileName) {
					stored.videoFileName = exportFileName(stored.videoFileName, "webm");
				}
			}
			applyExportConfig(stored);
		} else if (!open && wasOpen) {
			storeExportSettings(collectExportConfig());
		}
		wasOpen = open;
	});

	$effect(() => {
		const revision = exportSettingsEvents.importRevision;
		if (!open || revision === lastStoredRevision) return;
		lastStoredRevision = revision;
		applyExportConfig(loadStoredExportConfig());
	});

	function applyExportConfig(config: PartialExportConfig): void {
		const frameCount = editor.doc.frames.length;
		if (config.tab !== undefined) activeTab = config.tab;
		if (config.layerScope !== undefined) layerScope = config.layerScope;
		if (config.areaScope !== undefined) areaScope = config.areaScope;

		if (config.layers !== undefined) {
			const wanted = new Set(
				config.layers.map((name) => name.trim().toLowerCase()).filter(Boolean),
			);
			const matched = editor.doc.layers.filter(
				(layer) => wanted.has(layer.id.toLowerCase()) || wanted.has(layer.name.toLowerCase()),
			);
			selectedLayerIds = matched.map((layer) => layer.id);
		}
		if (config.slices !== undefined) {
			const wanted = new Set(
				config.slices.map((name) => name.trim().toLowerCase()).filter(Boolean),
			);
			selectedSliceIds = editor.slices
				.filter(
					(slice) =>
						wanted.has(slice.id.toLowerCase()) || wanted.has(slice.name.toLowerCase()),
				)
				.map((slice) => slice.id);
		}
		if (config.frames !== undefined && config.frames !== null) {
			const valid = config.frames.filter(
				(index) => Number.isInteger(index) && index >= 0 && index < frameCount,
			);
			if (valid.length > 0) videoFrameSelection = valid;
		}
		if (
			config.imageFrame !== undefined &&
			Number.isInteger(config.imageFrame) &&
			config.imageFrame >= 0 &&
			config.imageFrame < frameCount
		) {
			imageFrame = config.imageFrame;
		}
		if (
			config.iconFrame !== undefined &&
			Number.isInteger(config.iconFrame) &&
			config.iconFrame >= 0 &&
			config.iconFrame < frameCount
		) {
			iconFrame = config.iconFrame;
		}

		if (config.imageScale !== undefined) imageScale = config.imageScale;
		if (config.imageFormat !== undefined) imageFormat = config.imageFormat;
		if (config.imageBackground !== undefined) {
			imageBackground = config.imageBackground;
		}
		if (config.imageQuality !== undefined) imageQuality = config.imageQuality;
		if (config.imageFileName !== undefined) imageFileName = config.imageFileName;
		if (config.imageGrayscale !== undefined) imageGrayscale = config.imageGrayscale;
		if (config.imageIndexed !== undefined) imageIndexed = config.imageIndexed;
		if (config.sliceMetadataFormat !== undefined) {
			sliceMetadataFormat = config.sliceMetadataFormat;
		}
		if (config.sliceStretchPreview !== undefined) {
			sliceStretchPreview = config.sliceStretchPreview;
		}

		if (config.sheetScale !== undefined) sheetScale = config.sheetScale;
		if (config.sheetLayout !== undefined) sheetLayout = config.sheetLayout;
		if (config.sheetColumns !== undefined) sheetColumns = config.sheetColumns;
		if (config.sheetSpacing !== undefined) sheetSpacing = config.sheetSpacing;
		if (config.sheetFormat !== undefined) sheetFormat = config.sheetFormat;
		if (config.sheetBackground !== undefined) sheetBackground = config.sheetBackground;
		if (config.sheetQuality !== undefined) sheetQuality = config.sheetQuality;
		if (config.sheetFileName !== undefined) sheetFileName = config.sheetFileName;
		if (config.sheetGrayscale !== undefined) sheetGrayscale = config.sheetGrayscale;
		if (config.sheetIndexed !== undefined) sheetIndexed = config.sheetIndexed;
		if (config.sheetMetadataFormat !== undefined) {
			sheetMetadataFormat = config.sheetMetadataFormat;
		}
		if (config.sheetPivotX !== undefined) sheetPivotX = config.sheetPivotX;
		if (config.sheetPivotY !== undefined) sheetPivotY = config.sheetPivotY;

		if (config.videoFormat !== undefined) videoFormat = config.videoFormat;
		if (config.videoScale !== undefined) videoScale = config.videoScale;
		if (config.videoFps !== undefined) videoFps = config.videoFps;
		if (config.videoLoop !== undefined) videoLoop = config.videoLoop;
		if (config.videoIncludeAudio !== undefined) {
			videoIncludeAudio = config.videoIncludeAudio;
		}
		if (config.videoBackground !== undefined) videoBackground = config.videoBackground;
		if (config.videoQuality !== undefined) videoQuality = config.videoQuality;
		if (config.videoFileName !== undefined) videoFileName = config.videoFileName;

		if (config.iconFormat !== undefined) iconFormat = config.iconFormat;
		if (config.iconBackground !== undefined) iconBackground = config.iconBackground;
		if (config.iconFileName !== undefined) iconFileName = config.iconFileName;

		// Ignore selections for frames, layers, or slices that do not exist in
		// the active document instead of surfacing warnings or invalid states.
		const layerIds = new Set(editor.doc.layers.map((layer) => layer.id));
		selectedLayerIds = selectedLayerIds.filter((id) => layerIds.has(id));
		if (layerScope === "selected" && selectedLayerIds.length === 0) {
			layerScope = "all";
		}
		const sliceIds = new Set(editor.slices.map((slice) => slice.id));
		selectedSliceIds = selectedSliceIds.filter((id) => sliceIds.has(id));
		if (areaScope === "slices" && selectedSliceIds.length === 0) {
			areaScope = "canvas";
		}

		if (imageFormat === "jpeg" && imageBackground === "transparent") {
			imageBackground = "white";
		}
		if (sheetFormat === "jpeg" && sheetBackground === "transparent") {
			sheetBackground = "white";
		}
		if (!videoFormatInfo(videoFormat).alpha && videoBackground === "transparent") {
			videoBackground = "black";
		}
		if (!videoFormatSupportsAudio(videoFormat)) {
			videoIncludeAudio = false;
		}
		if (imageIndexed && imageGrayscale) imageGrayscale = false;
		if (sheetIndexed && sheetGrayscale) sheetGrayscale = false;
	}

	function collectExportConfig(): ExportConfig {
		const layerNames = new Map(
			editor.doc.layers.map((layer) => [layer.id, layer.name]),
		);
		const sliceNames = new Map(
			editor.slices.map((slice) => [slice.id, slice.name]),
		);
		return {
			tab: activeTab,
			layerScope,
			layers: selectedLayerIds
				.map((id) => layerNames.get(id))
				.filter((name): name is string => Boolean(name)),
			areaScope,
			slices: selectedSliceIds
				.map((id) => sliceNames.get(id))
				.filter((name): name is string => Boolean(name)),
			frames: videoFrameSelection ? [...videoFrameSelection] : [...videoFrames],
			imageFrame,
			imageScale,
			imageFormat,
			imageBackground,
			imageQuality,
			imageFileName,
			imageGrayscale,
			imageIndexed,
			sliceMetadataFormat,
			sliceStretchPreview,
			sheetScale,
			sheetLayout,
			sheetColumns,
			sheetSpacing,
			sheetFormat,
			sheetBackground,
			sheetQuality,
			sheetFileName,
			sheetGrayscale,
			sheetIndexed,
			sheetMetadataFormat,
			sheetPivotX,
			sheetPivotY,
			videoFormat,
			videoScale,
			videoFps,
			videoLoop,
			videoIncludeAudio,
			videoBackground,
			videoQuality,
			videoFileName,
			iconFormat,
			iconFrame,
			iconBackground,
			iconFileName,
		};
	}

	function exportCurrentSettingsFile(): void {
		const config = collectExportConfig();
		storeExportSettings(config);
		downloadBlob(
			EXPORT_SETTINGS_FILENAME,
			new Blob([serializeExportConfig(config)], {
				type: "text/plain;charset=utf-8",
			}),
		);
	}

	function openSettingsPicker(): void {
		settingsInput?.click();
	}

	async function importSettingsFile(file: File): Promise<void> {
		try {
			const partial = parseExportSettingsIni(await file.text());
			if (Object.keys(partial).length === 0) {
				error = "No export settings were found in that file.";
				return;
			}
			error = null;
			applyExportConfig(partial);
			storeExportSettings(collectExportConfig());
		} catch {
			error = "That settings file could not be read.";
		}
	}

	async function onSettingsInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (file) await importSettingsFile(file);
	}

	function fitPreview(
		sourceWidth: number,
		sourceHeight: number,
	): { width: number; height: number } {
		if (
			!Number.isFinite(sourceWidth) ||
			!Number.isFinite(sourceHeight) ||
			sourceWidth <= 0 ||
			sourceHeight <= 0
		) {
			return { width: 1, height: 1 };
		}
		const scale = Math.min(
			PREVIEW_MAX_WIDTH / sourceWidth,
			PREVIEW_MAX_HEIGHT / sourceHeight,
		);
		return {
			width: Math.max(1, Math.round(sourceWidth * scale)),
			height: Math.max(1, Math.round(sourceHeight * scale)),
		};
	}

	function drawPixelPreview(
		canvas: HTMLCanvasElement,
		pixels: Uint32Array,
		width: number,
		height: number,
	): void {
		const fit = fitPreview(width, height);
		canvas.style.width = `${fit.width}px`;
		canvas.style.height = `${fit.height}px`;
		drawScaled(canvas, pixels, width, height, fit.width, fit.height);
	}

	function drawSheetPreview(
		canvas: HTMLCanvasElement,
		doc: typeof editor.doc,
		layout: SheetLayout,
		columns: number,
		scale: number,
		spacing: number,
		background: ExportBackground,
		grayscale: boolean,
		indexed: boolean,
		palette: readonly string[],
	): void {
		const geometry = getSheetGeometry(
			doc.width * scale,
			doc.height * scale,
			doc.frames.length,
			layout,
			columns,
			spacing,
		);
		const fit = fitPreview(geometry.width, geometry.height);
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const backingWidth = Math.max(1, Math.round(fit.width * dpr));
		const backingHeight = Math.max(1, Math.round(fit.height * dpr));

		if (canvas.width !== backingWidth) canvas.width = backingWidth;
		if (canvas.height !== backingHeight) canvas.height = backingHeight;
		canvas.style.width = `${fit.width}px`;
		canvas.style.height = `${fit.height}px`;

		const context = canvas.getContext("2d");
		if (!context) return;
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, backingWidth, backingHeight);
		if (background !== "transparent") {
			const solid = background === "white" ? "#ffffff" : "#000000";
			context.fillStyle =
				indexed && palette.length > 0
					? snapHexToPalette(palette, solid)
					: solid;
			context.fillRect(0, 0, backingWidth, backingHeight);
		}
		context.scale(backingWidth / geometry.width, backingHeight / geometry.height);
		context.imageSmoothingEnabled = false;

		if (!sheetSourceCanvas) sheetSourceCanvas = document.createElement("canvas");
		const source = sheetSourceCanvas;

		for (let frameIndex = 0; frameIndex < doc.frames.length; frameIndex++) {
			const composited = compositeFrameCached(doc, frameIndex, editor.revision);
			const pixels =
				indexed && palette.length > 0
					? indexedPreviewPixels(composited, palette)
					: grayscale
						? grayscalePixels(composited, doc.width, doc.height, { bits: 8 })
						: composited;
			drawPixels(source, pixels, doc.width, doc.height);
			const column = frameIndex % geometry.columns;
			const row = Math.floor(frameIndex / geometry.columns);
			context.drawImage(
				source,
				column * (geometry.frameWidth + geometry.spacing),
				row * (geometry.frameHeight + geometry.spacing),
				geometry.frameWidth,
				geometry.frameHeight,
			);
		}
	}

	$effect(() => {
		if (!open || !previewCanvas) return;
		const canvas = previewCanvas;
		const doc = previewDoc;
		editor.revision;
		const tab = activeTab;

		if (previewTimer !== undefined) {
			window.clearTimeout(previewTimer);
			previewTimer = undefined;
		}

		if (tab === "image") {
			const frame = Math.max(0, Math.min(imageFrame, doc.frames.length - 1));
			const composited = compositeFrameCached(doc, frame, editor.revision);
			const flattened = flattenPixels(composited, imageBackground);
			const indexed =
				imageIndexed &&
				exportFormatSupportsIndexed(imageFormat) &&
				paletteColors.length > 0;
			const pixels = indexed
				? indexedPreviewPixels(flattened, paletteColors)
				: imageGrayscale && exportFormatSupportsGrayscale(imageFormat)
					? grayscalePixels(flattened, doc.width, doc.height, { bits: 8 })
					: flattened;
			if (
				sliceStretchAvailable &&
				sliceStretchPreview &&
				previewTarget?.geometry?.nineSlice
			) {
				const targetWidth = Math.max(doc.width + 1, Math.round(doc.width * 2));
				const targetHeight = Math.max(doc.height + 1, Math.round(doc.height * 2));
				const stretched = stretchNineSlicePixels(
					pixels,
					doc.width,
					doc.height,
					previewTarget.geometry.nineSlice,
					targetWidth,
					targetHeight,
				);
				drawPixelPreview(canvas, stretched, targetWidth, targetHeight);
				return;
			}
			drawPixelPreview(canvas, pixels, doc.width, doc.height);
			return;
		}

		if (tab === "spritesheet") {
			drawSheetPreview(
				canvas,
				doc,
				sheetLayout,
				sheetColumns,
				sheetScale,
				sheetSpacing,
				sheetBackground,
				sheetGrayscale && exportFormatSupportsGrayscale(sheetFormat),
				sheetIndexed && exportFormatSupportsIndexed(sheetFormat),
				paletteColors,
			);
			return;
		}

		if (tab === "icon") {
			const frame = Math.max(0, Math.min(iconFrame, doc.frames.length - 1));
			const pixels = flattenPixels(
				compositeFrameCached(doc, frame, editor.revision),
				iconBackground,
			);
			drawPixelPreview(canvas, pixels, doc.width, doc.height);
			return;
		}

		const frames = animationFrameIndices(doc, editor.exportFrameIndices);
		// Track per-frame timing changes so the preview restarts.
		doc.frames.map((frame) => frame.duration ?? 0).join(",");

		let position = 0;
		const draw = (): void => {
			const frame = frames[position % frames.length]!;
			const pixels = flattenPixels(
				compositeFrameCached(doc, frame, editor.revision),
				videoBackground,
			);
			drawPixelPreview(canvas, pixels, doc.width, doc.height);
			position = (position + 1) % frames.length;

			if (frames.length <= 1) return;
			const customDuration = doc.frames[frame]?.duration;
			const duration =
				customDuration !== undefined || !videoInfo.frameRate
					? frameDurationMs(doc, frame)
					: 1000 / Math.max(1, Math.min(60, Math.round(videoFps)));
			previewTimer = window.setTimeout(draw, Math.max(10, duration));
		};
		draw();

		return () => {
			if (previewTimer !== undefined) {
				window.clearTimeout(previewTimer);
				previewTimer = undefined;
			}
		};
	});

	function changeImageFrame(event: Event): void {
		const next = Number((event.currentTarget as HTMLSelectElement).value);
		imageFrame = next;
		const match = /^(.*-frame-)\d+(\.(?:png|jpe?g|webp))$/i.exec(imageFileName.trim());
		if (match) {
			imageFileName = `${match[1]}${next + 1}${match[2]}`;
		}
	}

	function changeImageFormat(event: Event): void {
		const next = (event.currentTarget as HTMLSelectElement).value as ExportFormat;
		imageFormat = next;
		if (imageFileName.trim()) {
			imageFileName = exportFileName(imageFileName, FORMAT_EXTENSION[next]);
		}
		if (next === "jpeg" && imageBackground === "transparent") {
			imageBackground = "white";
		}
	}

	function changeSheetFormat(event: Event): void {
		const next = (event.currentTarget as HTMLSelectElement).value as ExportFormat;
		sheetFormat = next;
		if (sheetFileName.trim()) {
			sheetFileName = exportFileName(sheetFileName, FORMAT_EXTENSION[next]);
		}
		if (next === "jpeg" && sheetBackground === "transparent") {
			sheetBackground = "white";
		}
	}

	function changeVideoFormat(event: Event): void {
		const next = (event.currentTarget as HTMLSelectElement).value as VideoFormat;
		videoFormat = next;
		const info = videoFormatInfo(next);
		if (videoFileName.trim()) {
			videoFileName = exportFileName(videoFileName, info.extension);
		}
		if (!info.alpha && videoBackground === "transparent") {
			videoBackground = "black";
		}
	}

	function changeIconFormat(event: Event): void {
		const next = (event.currentTarget as HTMLSelectElement).value as IconFormat;
		iconFormat = next;
		if (iconFileName.trim()) {
			iconFileName = exportFileName(iconFileName, iconFormatInfo(next).extension);
		}
	}

	function pivotPercent(value: number): number {
		return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
	}

	function setAreaScope(scope: ExportAreaScope): void {
		areaScope = scope;
		error = null;
	}

	function toggleSliceSelection(id: string, checked: boolean): void {
		selectedSliceIds = checked
			? [...new Set([...selectedSliceIds, id])]
			: selectedSliceIds.filter((entry) => entry !== id);
	}

	function selectAllSlices(): void {
		selectedSliceIds = slices.map((slice) => slice.id);
	}

	function clearSliceSelection(): void {
		selectedSliceIds = [];
	}

	function safeSliceFilePart(name: string): string {
		const safe = name
			.trim()
			.replace(/[\\/:*?"<>|]+/g, "-")
			.replace(/\s+/g, "-")
			.slice(0, 48);
		return safe || "slice";
	}

	function targetFileStem(
		fileName: string,
		target: ExportAreaTarget,
		multiple: boolean,
		used: Set<string>,
	): string {
		const base =
			exportFileName(fileName, "png").replace(/\.png$/i, "") || "pixel-spell";
		const stem = multiple
			? `${base}-${safeSliceFilePart(target.slice?.name ?? target.name)}`
			: base;
		let candidate = stem;
		let index = 2;
		while (used.has(candidate.toLowerCase())) {
			candidate = `${stem}-${index++}`;
		}
		used.add(candidate.toLowerCase());
		return candidate;
	}

	function scheduleDownloads(
		files: { name: string; blob: Blob }[],
	): void {
		files.forEach((file, index) => {
			if (index === 0) {
				downloadBlob(file.name, file.blob);
			} else {
				// Stagger downloads so browsers keep every file in one user action.
				window.setTimeout(
					() => downloadBlob(file.name, file.blob),
					index * 150,
				);
			}
		});
	}

	async function exportNow(): Promise<void> {
		if (exporting || validationError) return;

		error = null;
		exporting = true;
		abortController = new AbortController();
		const signal = abortController.signal;
		await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

		const baseDoc = exportDoc;
		const targets = areaTargets;
		const multiple = targets.length > 1;
		const usedStems = new Set<string>();
		const files: { name: string; blob: Blob }[] = [];
		const exportedSlices: { slice: Slice; image: string }[] = [];
		try {
			for (const target of targets) {
				if (signal.aborted) return;
				const doc = cropExportDocToRect(baseDoc, target.rect);
				const stem = targetFileStem(
					activeTab === "image"
						? imageFileName
						: activeTab === "spritesheet"
							? sheetFileName
							: activeTab === "video"
								? videoFileName
								: iconFileName,
					target,
					multiple,
					usedStems,
				);
				if (activeTab === "image") {
					const blob = await exportFrameImage(doc, {
						frame: imageFrame,
						scale: imageScale,
						format: imageFormat,
						background: imageBackground,
						quality: imageQuality,
						grayscale: imageGrayscale,
						indexed: imageIndexed,
						palette: paletteColors,
					});
					const imageName = `${stem}.${FORMAT_EXTENSION[imageFormat]}`;
					files.push({
						name: imageName,
						blob,
					});
					if (areaScope === "slices" && target.slice) {
						exportedSlices.push({ slice: target.slice, image: imageName });
					}
				} else if (activeTab === "spritesheet") {
					const sheetOptions = {
						scale: sheetScale,
						layout: sheetLayout,
						columns: sheetColumns,
						spacing: sheetSpacing,
						format: sheetFormat,
						background: sheetBackground,
						quality: sheetQuality,
						grayscale: sheetGrayscale,
						indexed: sheetIndexed,
						palette: paletteColors,
					};
					const blob = await exportSpriteSheet(doc, sheetOptions);
					const sheetName = `${stem}.${FORMAT_EXTENSION[sheetFormat]}`;
					// Build the sidecar before starting the image download so a
					// metadata error does not leave a half-finished export.
					const metadataBlob =
						sheetMetadataFormat === "none"
							? null
							: new Blob(
									[
										sheetMetadata(doc, sheetOptions, {
											format: sheetMetadataFormat,
											image: sheetName,
											pivotX: pivotPercent(sheetPivotX) / 100,
											pivotY: pivotPercent(sheetPivotY) / 100,
										}),
									],
									{ type: "application/json" },
								);
					files.push({ name: sheetName, blob });
					if (metadataBlob) {
						files.push({ name: `${stem}.json`, blob: metadataBlob });
					}
				} else if (activeTab === "video") {
					const blob = await exportVideo(doc, {
						format: videoFormat,
						scale: videoScale,
						fps: videoFps,
						loop: videoLoop,
						background: videoBackground,
						frames: videoFrames,
						quality: videoQuality,
						includeAudio:
							videoIncludeAudio &&
							videoSupportsAudio &&
							hasAudioLayers,
						signal,
					});
					files.push({
						name: `${stem}.${videoInfo.extension}`,
						blob,
					});
				} else {
					const blob = await exportIcon(doc, {
						format: iconFormat,
						frame: iconFrame,
						background: iconBackground,
					});
					files.push({
						name: `${stem}.${iconInfo.extension}`,
						blob,
					});
				}
			}
			if (
				activeTab === "image" &&
				areaScope === "slices" &&
				sliceMetadataFormat === "json" &&
				exportedSlices.length > 0
			) {
				const metadataBlob = new Blob(
					[
						sliceMetadata({
							slices: exportedSlices,
							scale: imageScale,
							frame: imageFrame,
						}),
					],
					{ type: "application/json" },
				);
				files.push({
					name: exportFileName(imageFileName, "json"),
					blob: metadataBlob,
				});
			}
			storeExportSettings(collectExportConfig());
			scheduleDownloads(files);
			open = false;
		} catch (exportError) {
			if ((exportError as { name?: string } | null)?.name === "AbortError") {
				// Cancelled by the user; keep the dialog open and idle.
				error = null;
			} else {
				error =
					exportError instanceof Error
						? exportError.message
						: "The file could not be exported.";
			}
		} finally {
			exporting = false;
			abortController = null;
		}
	}

	function cancelExport(): void {
		if (exporting) {
			abortController?.abort();
		} else {
			open = false;
		}
	}
</script>

{#snippet backgroundPicker(
	value: ExportBackground,
	allowTransparent: boolean,
	onchange: (next: ExportBackground) => void,
)}
	<div class="grid grid-cols-3 gap-2" role="group" aria-label="Background">
		{#each BACKGROUNDS as option (option.id)}
			<Button
				variant={value === option.id ? "default" : "outline"}
				size="sm"
				class="h-8 flex-row items-center justify-center gap-1.5 py-0"
				onclick={() => onchange(option.id)}
				disabled={option.id === "transparent" && !allowTransparent}
				aria-pressed={value === option.id}
			>
				<span
					class="size-4 rounded-sm border {option.swatch}"
					style={option.id === "transparent" ? "background-size: 6px 6px" : undefined}
					aria-hidden="true"
				></span>
				<span class="text-[0.625rem]">{option.label}</span>
			</Button>
		{/each}
	</div>
{/snippet}

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-1.5rem)] gap-3 overflow-y-auto sm:max-w-4xl">
		<Dialog.Header class="gap-1">
			<Dialog.Title>Export file</Dialog.Title>
			<Dialog.Description>
				Export “{editor.name}” as an image, sprite sheet, animation, video, or app
				icon.
			</Dialog.Description>
		</Dialog.Header>

		<div
			role="tablist"
			aria-label="Export type"
			class="inline-flex w-fit items-center gap-0.5 rounded-lg border bg-muted/40 p-0.5"
		>
			{#each TABS as tab (tab)}
				<button
					type="button"
					role="tab"
					aria-selected={activeTab === tab}
					class={cn(
						"flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
						activeTab === tab
							? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
							: "text-muted-foreground hover:text-foreground",
					)}
					onclick={() => {
						activeTab = tab;
						error = null;
					}}
				>
					{#if tab === "image"}
						<ImageIcon class="size-3.5" />
					{:else if tab === "spritesheet"}
						<LayoutGrid class="size-3.5" />
					{:else if tab === "video"}
						<Film class="size-3.5" />
					{:else}
						<AppWindow class="size-3.5" />
					{/if}
					{EXPORT_TAB_LABELS[tab]}
				</button>
			{/each}
		</div>

		<div class="grid items-start gap-4 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.35fr)]">
			<div class="grid gap-3">
		<div class="flex flex-wrap items-center gap-2">
			<span class="text-xs font-medium">Layers</span>
			<div
				role="group"
				aria-label="Layers to export"
				class="inline-flex items-center gap-0.5 rounded-lg border bg-muted/40 p-0.5"
			>
				<button
					type="button"
					aria-pressed={layerScope === "all"}
					class={cn(
						"rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
						layerScope === "all"
							? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
							: "text-muted-foreground hover:text-foreground",
					)}
					onclick={() => (layerScope = "all")}
				>
					All layers
				</button>
				<button
					type="button"
					aria-pressed={layerScope === "selected"}
					title={`${selectedLayerIds.length} selected ${
						selectedLayerIds.length === 1 ? "layer" : "layers"
					}`}
					class={cn(
						"rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
						layerScope === "selected"
							? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
							: "text-muted-foreground hover:text-foreground",
					)}
					onclick={() => (layerScope = "selected")}
				>
					Selected layers
					<span class="ml-1 text-[0.625rem] tabular-nums opacity-70">
						{selectedLayerIds.length}
					</span>
				</button>
			</div>
		</div>

		<div class="grid gap-2">
			<div class="flex flex-wrap items-center gap-2">
				<span class="text-xs font-medium">Area</span>
				<div
					role="group"
					aria-label="Area to export"
					class="inline-flex items-center gap-0.5 rounded-lg border bg-muted/40 p-0.5"
				>
					<button
						type="button"
						aria-pressed={areaScope === "canvas"}
						class={cn(
							"rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
							areaScope === "canvas"
								? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
								: "text-muted-foreground hover:text-foreground",
						)}
						onclick={() => setAreaScope("canvas")}
					>
						Entire canvas
					</button>
					<button
						type="button"
						aria-pressed={areaScope === "selection"}
						disabled={!selectionArea}
						title={
							selectionArea
								? `${selectionArea.width} × ${selectionArea.height} px`
								: "Make a pixel selection first"
						}
						class={cn(
							"rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
							areaScope === "selection"
								? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
								: "text-muted-foreground hover:text-foreground",
						)}
						onclick={() => setAreaScope("selection")}
					>
						Current selection
					</button>
					<button
						type="button"
						aria-pressed={areaScope === "slices"}
						disabled={slices.length === 0}
						title={
							slices.length === 0
								? "Create a slice first"
								: `${slices.length} ${slices.length === 1 ? "slice" : "slices"}`
						}
						class={cn(
							"rounded-md px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45",
							areaScope === "slices"
								? "bg-background text-foreground shadow-sm ring-1 ring-border/60"
								: "text-muted-foreground hover:text-foreground",
						)}
						onclick={() => setAreaScope("slices")}
					>
						Slices
						<span class="ml-1 text-[0.625rem] tabular-nums opacity-70">
							{slices.length}
						</span>
					</button>
				</div>
			</div>

			{#if areaScope === "slices"}
				<div class="grid gap-2 rounded-lg border p-2.5">
					<div class="flex items-center justify-between gap-2">
						<span class="text-[0.625rem] text-muted-foreground">
							Choose one slice to export one file, or several to export each as
							a separate file.
						</span>
						<div class="flex shrink-0 items-center gap-1">
							<Button
								variant="ghost"
								size="sm"
								class="h-6 px-2 text-[0.625rem]"
								onclick={selectAllSlices}
							>
								All
							</Button>
							<Button
								variant="ghost"
								size="sm"
								class="h-6 px-2 text-[0.625rem]"
								onclick={clearSliceSelection}
							>
								None
							</Button>
						</div>
					</div>
					<div class="grid max-h-24 gap-1 overflow-y-auto sm:grid-cols-2">
						{#each slices as slice (slice.id)}
							{@const sliceGeometry = sliceGeometryAt(slice, imageFrame)}
							<label
								class="flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs transition-colors hover:bg-muted/60"
							>
								<input
									type="checkbox"
									class="size-3.5 accent-primary"
									checked={selectedSliceIds.includes(slice.id)}
									onchange={(event) =>
										toggleSliceSelection(slice.id, event.currentTarget.checked)}
								/>
								<span
									class="size-2.5 shrink-0 rounded-full border border-black/10"
									style:background={sliceColor(slice)}
									aria-hidden="true"
								></span>
								<span class="min-w-0 flex-1 truncate">{slice.name}</span>
								{#if sliceGeometry.nineSlice}
									<span
										class="shrink-0 rounded border px-1 py-px text-[0.5625rem] font-medium uppercase leading-none tracking-wide text-muted-foreground"
									>
										9-slice
									</span>
								{/if}
								<span class="shrink-0 font-mono text-[0.625rem] tabular-nums text-muted-foreground">
									{sliceGeometry.width}×{sliceGeometry.height}
								</span>
							</label>
						{/each}
					</div>
					{#if selectedSliceTargets.length > 1}
						<p class="text-[0.625rem] text-muted-foreground">
							Exporting {selectedSliceTargets.length} slices as separate files,
							one per selected slice.
						</p>
					{/if}
				</div>
			{/if}
		</div>

		<div class="grid gap-2">
			<div
				class="checkerboard relative flex h-32 items-center justify-center overflow-hidden rounded-lg ring-1 ring-border"
			>
				<canvas bind:this={previewCanvas} class="block" aria-label="Export preview"></canvas>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.625rem] text-muted-foreground">
				<span class="font-mono tabular-nums">{outputLabel}</span>
				<span class="truncate">{formatLabel}</span>
				{#if activeTab === "image" && sliceStretchAvailable}
					<Button
						variant={sliceStretchPreview ? "default" : "outline"}
						size="sm"
						class="h-6 px-2 text-[0.625rem]"
						onclick={() => (sliceStretchPreview = !sliceStretchPreview)}
						aria-pressed={sliceStretchPreview}
						title="Preview the first selected slice stretched to 2× with nearest-neighbor sampling"
					>
						{sliceStretchPreview ? "Natural preview" : "2× stretch preview"}
					</Button>
				{/if}
			</div>
		</div>
			</div>

			<div class="min-w-0">
		{#if activeTab === "image"}
			<div class="grid gap-3">
				<div class="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)_minmax(0,0.75fr)]">
					<div class="grid gap-1.5">
						<Label for="export-image-name">File name</Label>
						<Input
							id="export-image-name"
							bind:value={imageFileName}
							maxlength={120}
							placeholder="project-frame-1.png"
							autocomplete="off"
							class="h-8"
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-image-frame">Frame</Label>
						<select
							id="export-image-frame"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={imageFrame}
							onchange={changeImageFrame}
						>
							{#each editor.doc.frames as _frame, index (index)}
								<option value={index}>Frame {index + 1}</option>
							{/each}
						</select>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-image-format">Format</Label>
						<select
							id="export-image-format"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={imageFormat}
							onchange={changeImageFormat}
						>
							{#each EXPORT_FORMATS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="grid gap-2">
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium">Scale</span>
							<span
								class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
							>
								{imageScale}×
							</span>
						</div>
						<Slider type="single" min={1} max={10} step={1} bind:value={imageScale} />
					</div>
					{#if imageFormat !== "png"}
						<div class="grid gap-2">
							<div class="flex items-center justify-between">
								<span class="text-xs font-medium">Quality</span>
								<span
									class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
								>
									{imageQuality}%
								</span>
							</div>
							<Slider type="single" min={1} max={100} step={1} bind:value={imageQuality} />
						</div>
					{/if}
				</div>

				<div class="grid gap-2">
					<span class="text-xs font-medium">Background</span>
					{@render backgroundPicker(
						imageBackground,
						imageFormat !== "jpeg",
						(next) => (imageBackground = next),
					)}
					{#if imageFormat === "jpeg"}
						<p class="text-[0.625rem] text-muted-foreground">
							JPEG does not support transparency, so the background is always solid.
						</p>
					{/if}
				</div>

				{#if areaScope === "slices"}
					<div class="grid gap-1.5 rounded-lg border p-2.5">
						<div class="flex items-start justify-between gap-3">
							<div class="grid gap-0.5">
								<Label for="export-slice-metadata">Slice metadata</Label>
								<p class="text-[0.625rem] leading-snug text-muted-foreground">
									{#if sliceMetadataFormat === "none"}
										Image files only. Metadata adds 9-slice insets and center,
										pivots, source rects, RGBA color, user data, properties, and
										per-frame keys.
									{:else}
										Also downloads
										<span class="font-mono text-foreground/80"
											>{exportFileName(imageFileName, "json")}</span
										>. 9-slice insets and pivots for the exported frame are scaled
										to the exported image.
									{/if}
								</p>
							</div>
							<select
								id="export-slice-metadata"
								class="h-8 w-40 shrink-0 cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
								value={sliceMetadataFormat}
								onchange={(event) =>
									(sliceMetadataFormat = (event.currentTarget as HTMLSelectElement)
										.value as SliceMetadataChoice)}
							>
								{#each SLICE_METADATA_FORMATS as option (option.id)}
									<option value={option.id}>{option.label}</option>
								{/each}
							</select>
						</div>
						{#if selectedNineSliceCount > 0}
							<p class="text-[0.625rem] text-muted-foreground">
								{selectedNineSliceCount} selected
								{selectedNineSliceCount === 1 ? "slice has" : "slices have"} 9-slice
								borders.
							</p>
						{/if}
					</div>
				{/if}

				<div class="grid gap-2 sm:grid-cols-2">
					{#if exportFormatSupportsIndexed(imageFormat)}
						<label
							class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
							class:opacity-60={paletteEmpty}
						>
							<span class="grid gap-0">
								<span class="text-xs font-medium">Indexed palette</span>
								<span class="text-[0.625rem] leading-snug text-muted-foreground">
									{#if paletteEmpty}
										Active palette is empty.
									{:else}
										Palette PNG (type 3) using “{paletteName}”.
									{/if}
								</span>
							</span>
							<Switch
								checked={imageIndexed}
								disabled={paletteEmpty}
								onCheckedChange={(checked) => {
									imageIndexed = checked;
									if (checked) imageGrayscale = false;
								}}
							/>
						</label>
					{/if}

					{#if exportFormatSupportsGrayscale(imageFormat)}
						<label
							class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
						>
							<span class="grid gap-0">
								<span class="text-xs font-medium">8-bit grayscale</span>
								<span class="text-[0.625rem] leading-snug text-muted-foreground">
									Single-channel perceptual luminance.
								</span>
							</span>
							<Switch
								checked={imageGrayscale}
								onCheckedChange={(checked) => {
									imageGrayscale = checked;
									if (checked) imageIndexed = false;
								}}
							/>
						</label>
					{/if}
				</div>
			</div>
		{:else if activeTab === "spritesheet"}
			<div class="grid gap-3">
				<div class="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
					<div class="grid gap-1.5">
						<Label for="export-sheet-name">File name</Label>
						<Input
							id="export-sheet-name"
							bind:value={sheetFileName}
							maxlength={120}
							placeholder="project-spritesheet.png"
							autocomplete="off"
							class="h-8"
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-sheet-layout">Layout</Label>
						<select
							id="export-sheet-layout"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={sheetLayout}
							onchange={(event) =>
								(sheetLayout = (event.currentTarget as HTMLSelectElement)
									.value as SheetLayout)}
						>
							{#each LAYOUTS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-sheet-format">Format</Label>
						<select
							id="export-sheet-format"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={sheetFormat}
							onchange={changeSheetFormat}
						>
							{#each EXPORT_FORMATS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					{#if sheetLayout === "grid"}
						<div class="grid gap-1.5">
							<Label for="export-sheet-columns">Columns</Label>
							<Input
								id="export-sheet-columns"
								type="number"
								min={1}
								max={Math.max(1, editor.doc.frames.length)}
								bind:value={sheetColumns}
								class="h-8 tabular-nums"
							/>
						</div>
					{/if}
					<div class="grid gap-2">
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium">Spacing</span>
							<span
								class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
							>
								{sheetSpacing}px
							</span>
						</div>
						<Slider type="single" min={0} max={32} step={1} bind:value={sheetSpacing} />
					</div>
					<div class="grid gap-2">
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium">Scale</span>
							<span
								class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
							>
								{sheetScale}×
							</span>
						</div>
						<Slider type="single" min={1} max={10} step={1} bind:value={sheetScale} />
					</div>
					{#if sheetFormat !== "png"}
						<div class="grid gap-2">
							<div class="flex items-center justify-between">
								<span class="text-xs font-medium">Quality</span>
								<span
									class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
								>
									{sheetQuality}%
								</span>
							</div>
							<Slider type="single" min={1} max={100} step={1} bind:value={sheetQuality} />
						</div>
					{/if}
				</div>

				<div class="grid gap-2">
					<span class="text-xs font-medium">Background</span>
					{@render backgroundPicker(
						sheetBackground,
						sheetFormat !== "jpeg",
						(next) => (sheetBackground = next),
					)}
					{#if sheetFormat === "jpeg"}
						<p class="text-[0.625rem] text-muted-foreground">
							JPEG does not support transparency, so the background is always solid.
						</p>
					{/if}
				</div>

				<div class="grid gap-2 sm:grid-cols-2">
					{#if exportFormatSupportsIndexed(sheetFormat)}
						<label
							class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
							class:opacity-60={paletteEmpty}
						>
							<span class="grid gap-0">
								<span class="text-xs font-medium">Indexed palette</span>
								<span class="text-[0.625rem] leading-snug text-muted-foreground">
									{#if paletteEmpty}
										Active palette is empty.
									{:else}
										Palette PNG (type 3) using “{paletteName}”.
									{/if}
								</span>
							</span>
							<Switch
								checked={sheetIndexed}
								disabled={paletteEmpty}
								onCheckedChange={(checked) => {
									sheetIndexed = checked;
									if (checked) sheetGrayscale = false;
								}}
							/>
						</label>
					{/if}

					{#if exportFormatSupportsGrayscale(sheetFormat)}
						<label
							class="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5"
						>
							<span class="grid gap-0">
								<span class="text-xs font-medium">8-bit grayscale</span>
								<span class="text-[0.625rem] leading-snug text-muted-foreground">
									Single-channel PNG sheet.
								</span>
							</span>
							<Switch
								checked={sheetGrayscale}
								onCheckedChange={(checked) => {
									sheetGrayscale = checked;
									if (checked) sheetIndexed = false;
								}}
							/>
						</label>
					{/if}
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="grid gap-1.5">
						<Label for="export-sheet-metadata">Metadata</Label>
						<select
							id="export-sheet-metadata"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={sheetMetadataFormat}
							onchange={(event) =>
								(sheetMetadataFormat = (event.currentTarget as HTMLSelectElement)
									.value as SheetMetadataChoice)}
						>
							{#each SHEET_METADATA_FORMATS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
						<p class="text-[0.625rem] leading-snug text-muted-foreground">
							{#if sheetMetadataFormat === "none"}
								Image only. Metadata adds frame rects, trim, pivot, durations, and
								tags.
							{:else}
								Also downloads
								<span class="font-mono text-foreground/80"
									>{exportFileName(sheetFileName, "json")}</span
								>.
							{/if}
						</p>
					</div>

					{#if sheetMetadataFormat !== "none"}
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1.5">
								<Label for="export-sheet-pivot-x">Pivot X (%)</Label>
								<Input
									id="export-sheet-pivot-x"
									type="number"
									min={0}
									max={100}
									step={1}
									bind:value={sheetPivotX}
									class="h-8 tabular-nums"
								/>
							</div>
							<div class="grid gap-1.5">
								<Label for="export-sheet-pivot-y">Pivot Y (%)</Label>
								<Input
									id="export-sheet-pivot-y"
									type="number"
									min={0}
									max={100}
									step={1}
									bind:value={sheetPivotY}
									class="h-8 tabular-nums"
								/>
							</div>
						</div>
					{/if}
				</div>
			</div>
		{:else if activeTab === "video"}
			<div class="grid gap-3">
				<div class="grid gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
					<div class="grid gap-1.5">
						<Label for="export-video-name">File name</Label>
						<Input
							id="export-video-name"
							bind:value={videoFileName}
							maxlength={120}
							placeholder="project.gif"
							autocomplete="off"
							class="h-8"
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-video-format">Format</Label>
						<select
							id="export-video-format"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={videoFormat}
							onchange={changeVideoFormat}
						>
							{#each VIDEO_FORMATS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="grid gap-3 sm:grid-cols-2">
					<div class="grid gap-2">
						<div class="flex items-center justify-between">
							<span class="text-xs font-medium">Scale</span>
							<span
								class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
							>
								{videoScale}×
							</span>
						</div>
						<Slider type="single" min={1} max={10} step={1} bind:value={videoScale} />
					</div>

					{#if videoInfo.frameRate}
						<div class="grid gap-2">
							<div class="flex items-center justify-between">
								<span class="text-xs font-medium">Frame rate</span>
								<span
									class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
								>
									{Math.round(videoFps)} fps
								</span>
							</div>
							<Slider type="single" min={1} max={60} step={1} bind:value={videoFps} />
							<p class="text-[0.625rem] leading-snug text-muted-foreground">
								{#if videoFormat === "gif"}
									Custom frame durations override this rate.
								{:else}
									AVI uses a fixed rate; per-frame durations are ignored.
								{/if}
							</p>
						</div>
					{/if}

					{#if videoInfo.quality}
						<div class="grid gap-2">
							<div class="flex items-center justify-between">
								<span class="text-xs font-medium">Quality</span>
								<span
									class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
								>
									{Math.round(videoQuality)}%
								</span>
							</div>
							<Slider type="single" min={1} max={100} step={1} bind:value={videoQuality} />
							{#if videoInfo.realtime}
								<p class="text-[0.625rem] leading-snug text-muted-foreground">
									{videoInfo.label} records in real time.
								</p>
							{/if}
						</div>
					{/if}
				</div>

				{#if videoInfo.loop}
					<label
						class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
					>
						<span class="grid gap-0.5">
							<span class="text-xs font-medium">Loop animation</span>
							<span class="text-[0.625rem] text-muted-foreground">
								Repeat forever when the player allows it.
							</span>
						</span>
						<Switch bind:checked={videoLoop} />
					</label>
				{/if}

				<label
					class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
				>
					<span class="grid gap-0.5">
						<span class="text-xs font-medium">Include audio</span>
						<span class="text-[0.625rem] text-muted-foreground">
							Use the sound from unmuted audio layers in WebM and MP4 exports.
						</span>
					</span>
					<Switch
						bind:checked={videoIncludeAudio}
						disabled={!videoSupportsAudio || !hasAudioLayers}
						aria-label="Include audio"
					/>
				</label>
				{#if !videoSupportsAudio}
					<p class="text-[0.625rem] text-muted-foreground">
						{videoInfo.label} cannot store audio. Choose WebM or MP4 to include sound.
					</p>
				{:else if !hasAudioLayers}
					<p class="text-[0.625rem] text-muted-foreground">
						Add an audio layer to the project to include sound in exports.
					</p>
				{/if}

				<div class="grid gap-2">
					<span class="text-xs font-medium">Background</span>
					{@render backgroundPicker(
						videoBackground,
						videoInfo.alpha,
						(next) => (videoBackground = next),
					)}
					{#if videoFormat === "gif"}
						<p class="text-[0.625rem] text-muted-foreground">
							Transparent GIFs use a 50% alpha cutoff because GIF supports only binary
							transparency.
						</p>
					{:else if !videoInfo.alpha}
						<p class="text-[0.625rem] text-muted-foreground">
							{videoInfo.label} has no alpha channel, so transparency is flattened to
							the chosen background.
						</p>
					{/if}
				</div>
			</div>
		{:else}
			<div class="grid gap-3">
				<div class="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.8fr)]">
					<div class="grid gap-1.5">
						<Label for="export-icon-name">File name</Label>
						<Input
							id="export-icon-name"
							bind:value={iconFileName}
							maxlength={120}
							placeholder="favicon.ico"
							autocomplete="off"
							class="h-8"
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-icon-format">Format</Label>
						<select
							id="export-icon-format"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={iconFormat}
							onchange={changeIconFormat}
						>
							{#each ICON_FORMATS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
					<div class="grid gap-1.5">
						<Label for="export-icon-frame">Frame</Label>
						<select
							id="export-icon-frame"
							class="h-8 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={iconFrame}
							onchange={(event) =>
								(iconFrame = Number((event.currentTarget as HTMLSelectElement).value))}
						>
							{#each editor.doc.frames as _frame, index (index)}
								<option value={index}>Frame {index + 1}</option>
							{/each}
						</select>
					</div>
				</div>

				<div class="grid gap-2">
					<span class="text-xs font-medium">Background</span>
					{@render backgroundPicker(
						iconBackground,
						true,
						(next) => (iconBackground = next),
					)}
				</div>

				<p class="text-[0.625rem] text-muted-foreground">
					{#if iconFormat === "ico"}
						Embeds 16, 32, 48, 64, 128, and 256 px sizes as PNG-compressed entries.
					{:else}
						Embeds 16, 32, 64, 128, 256, 512, and 1024 px sizes as PNG entries for
						macOS.
					{/if}
					The frame is centered and scaled to fit each square without distortion.
				</p>
			</div>
		{/if}
			</div>
		</div>

		{#if validationError || error}
			<div class="flex gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs">
				<AlertTriangle class="mt-0.5 size-4 shrink-0 text-destructive" />
				<p>{validationError ?? error}</p>
			</div>
		{/if}

		<Dialog.Footer class="py-3">
			<div class="flex flex-wrap items-center gap-2 sm:mr-auto">
				<Button
					variant="outline"
					size="sm"
					onclick={openSettingsPicker}
					disabled={exporting}
					title="Import export settings from an .ini file"
				>
					<Upload class="size-3.5" />
					Import settings
				</Button>
				<Button
					variant="outline"
					size="sm"
					onclick={exportCurrentSettingsFile}
					disabled={exporting}
					title={`Download ${EXPORT_SETTINGS_FILENAME}`}
				>
					<Download class="size-3.5" />
					Export settings
				</Button>
				<input
					bind:this={settingsInput}
					type="file"
					accept=".ini,text/plain"
					class="hidden"
					onchange={onSettingsInput}
				/>
			</div>
			<Button variant="outline" onclick={cancelExport}>
				{exporting ? "Cancel export" : "Cancel"}
			</Button>
			<Button onclick={exportNow} disabled={exporting || Boolean(validationError)}>
				{#if exporting}
					<LoaderCircle class="size-4 animate-spin" />
					Exporting…
				{:else}
					<Download class="size-4" />
					Export {EXPORT_TAB_LABELS[activeTab]}
				{/if}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
