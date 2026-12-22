<script lang="ts">
	import { untrack } from "svelte";
	import Grid2x2 from "@lucide/svelte/icons/grid-2x2";
	import Grid3x3 from "@lucide/svelte/icons/grid-3x3";
	import Maximize2 from "@lucide/svelte/icons/maximize-2";
	import Minus from "@lucide/svelte/icons/minus";
	import Plus from "@lucide/svelte/icons/plus";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import RotateCw from "@lucide/svelte/icons/rotate-cw";
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import ZoomIn from "@lucide/svelte/icons/zoom-in";
	import ZoomOut from "@lucide/svelte/icons/zoom-out";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Separator } from "$lib/components/ui/separator/index.js";
	import { blendPixelPacked } from "$lib/editor/blend.js";
	import {
		celPixelAt,
		celToCanvas,
		cloneCel,
		copyCelInto,
	} from "$lib/editor/cel.js";
	import { packColor, unpackColor } from "$lib/editor/color.js";
	import {
		ensureTextFontLoaded,
		findTextFont,
		fontLibrary,
		isTextFontLoaded,
	} from "$lib/editor/font-library.svelte.js";
	import { renderTextBitmap } from "$lib/editor/text.js";
	import {
		compositeFrameCached,
		compositeFrameCachedIncremental,
		compositePixel,
		isGroupLayer,
	} from "$lib/editor/doc.js";
	import {
		blurPixels,
		fillPixels,
		forEachSymmetryPoint,
		gradientPixels,
		jumblePixels,
		paintPixel,
		plotCubicCurve,
		plotLine,
		plotShape,
		shadingPixels,
		sprayPixels,
		stampMask,
	} from "$lib/editor/draw.js";
	import {
		ISO_BOX_STATE,
		constrainIsoBoxAngle,
		constrainIsoBoxPoint,
		generateIsometricBox,
		isoBoxEdgePoints,
		isoBoxEdges,
		shadeIsoBoxColor,
		type IsoBoxState,
	} from "$lib/editor/isometric-box.js";
	import type { DitherSampler } from "$lib/editor/dither.js";
	import type { PixelMask } from "$lib/editor/mask.js";
	import {
		colorSelectionMask,
		isSelectionPoint,
		lassoSelectionMask,
		magicWandMask,
		selectionBounds,
		shapeSelectionMask,
		subtractSelectionMasks,
		unionSelectionMasks,
	} from "$lib/editor/selection.js";
	import { transformSelection } from "$lib/editor/transform.js";
	import { drawPixels, drawScaled } from "$lib/editor/render.js";
	import { drawGridOverlay, type GridSettings } from "$lib/editor/grid.js";
	import {
		isTilemapLayer,
		isTilesetTool,
		tileCellAt,
		tileCellOrigin,
		tileGridSize,
	} from "$lib/editor/tilemap.js";
	import {
		GUIDE_COLOR,
		GUIDE_HIT_TOLERANCE,
		MOUSE_GUIDE_COLOR,
		RULER_SIZE,
		isGuidePositionInBounds,
		snapGuidePosition,
	} from "$lib/editor/rulers.js";
	import {
		nextSliceName,
		sliceColor,
		sliceColorWithAlpha,
		sliceGeometryAt,
		validateSliceRect,
	} from "$lib/editor/slice.js";
	import { editor, type FloatingSelection } from "$lib/editor/editor.svelte.js";
	import { preferences } from "$lib/editor/preferences.svelte.js";
	import { isSelectionTool, TOOL_BY_ID, usesBrush } from "$lib/editor/tools.js";
	import {
		buildGizmoGeometry,
		hitTestGizmo,
		hitTestGizmoLight,
		rotationAngleAroundAxis,
		unprojectToCameraPlane,
		type Gizmo3DGeometry,
		type Gizmo3DHandle,
	} from "$lib/editor/gizmo3d.js";
	import {
		resolveScene3d,
		type Camera3DData,
		type Texture3D,
	} from "$lib/editor/scene3d.js";
	import { computeWorldMatrices } from "$lib/editor/render3d.js";
	import {
		mat4Invert,
		mat4TransformDir,
		rotateEulerLocalAxis,
		v3Dot,
		v3Scale,
		v3Sub,
		type Vec3,
	} from "$lib/editor/math3d.js";
	import { createSolidTexture3d, stampTextureAtUV } from "$lib/editor/mesh3d.js";
	import Gizmos3D from "./Gizmos3D.svelte";
	import type {
		Cel,
		Guide,
		GuideOrientation,
		Layer,
		MirrorAxis,
		MirrorKind,
		Point,
		RadialSymmetry,
		ReferenceImage,
		Slice,
		SliceGeometry,
		ToolId,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";
	import Preview from "./Preview.svelte";
	import ReferenceBoardImage from "./ReferenceBoardImage.svelte";
	import ReferenceBoardPanel from "./ReferenceBoardPanel.svelte";
	import ToolIcon from "./ToolIcon.svelte";

	const ROTATION_OPTIONS = Array.from({ length: 25 }, (_, index) => -180 + index * 15);
	const GRID_SIZES = [1, 2, 4, 8, 16, 32, 64];
	const GRID_MIN = GRID_SIZES[0]!;
	const GRID_MAX = GRID_SIZES[GRID_SIZES.length - 1]!;
	/** Marching-ants speed in CSS pixels per second and dash period. */
	const MARCHING_ANTS_SPEED = 8;
	const MARCHING_ANTS_PERIOD = 8;

	/** Accent colors for the left (blue) and right (orange) tool slots. */
	const LEFT_SLOT_COLOR = "#3b82f6";
	const RIGHT_SLOT_COLOR = "#f97316";

	function stepGridSize(direction: 1 | -1): void {
		const next =
			direction > 0
				? (GRID_SIZES.find((size) => size > editor.gridWidth) ?? GRID_MAX)
				: ([...GRID_SIZES].reverse().find((size) => size < editor.gridWidth) ??
					GRID_MIN);
		editor.setGridSize(next);
	}

	let stage: HTMLDivElement | undefined;
	let canvas: HTMLCanvasElement | undefined;
	let overlayCanvas: HTMLCanvasElement | undefined;
	let onionCanvas: HTMLCanvasElement | undefined;
	let onionFrameCanvas: HTMLCanvasElement | null = null;
	let gridCanvas: HTMLCanvasElement | undefined;
	let mirrorCanvas: HTMLCanvasElement | undefined;
	let celBoundsCanvas: HTMLCanvasElement | undefined;
	let rulerCanvas: HTMLCanvasElement | undefined;
	let brushPreviewCanvas = $state<HTMLCanvasElement | undefined>();
	let textPreviewCanvas = $state<HTMLCanvasElement | undefined>();
	let floatingCanvas: HTMLCanvasElement | null = null;
	let mirrorCanvasHasContent = false;
	let celBoundsCanvasHasContent = false;
	let rulerCanvasHasContent = false;
	/** Marching-ants dash phase in CSS pixels; animation is driven by the overlay loop. */
	let marchingAntsPhase = 0;
	/** Cached stage bounds; refreshed by the ResizeObserver. */
	let stageRect = { left: 0, top: 0, width: 0, height: 0 };

	/** Continuous brush tools paint live on whichever frame is active. */
	const CONTINUOUS_PAINT_TOOLS = new Set<ToolId>([
		"pencil",
		"eraser",
		"spray",
		"blur",
		"jumble",
		"shading",
	]);
	/** Drag tools whose result commits once to the frame active at release. */
	const DEFERRED_DRAG_TOOLS = new Set<ToolId>(["shape", "line", "gradient"]);
	const PAINT_TOOLS = new Set<ToolId>([
		"pencil",
		"eraser",
		"spray",
		"blur",
		"jumble",
		"shading",
		"shape",
		"line",
		"gradient",
		"curve",
		"fill",
		"text",
		"isometric-box",
		"tile-pencil",
		"tile-eraser",
	]);

	/** One frame's live working buffer for continuous motion drawing. */
	interface MotionSession {
		layerId: string;
		frame: number;
		cel: Cel | null;
		buffer: Uint32Array;
		outside: Cel | null;
		backup: Uint32Array | null;
		affected: Uint8Array | null;
		last: Point | null;
		path: Point[];
		tileBefore: Uint32Array | null;
	}
	let motionSessions: MotionSession[] = [];
	let currentMotionSession: MotionSession | null = null;

	/**
	 * A one-shot tool preview that follows the active frame. The document cel
	 * temporarily shows `buffer` while a drag is in progress; `originalCel`
	 * restores the exact pre-gesture cel before history is recorded on commit.
	 */
	interface DeferredTarget {
		layerId: string;
		frame: number;
		originalCel: Cel | null;
		outside: Cel | null;
		buffer: Uint32Array;
		backup: Uint32Array;
		tileBefore: Uint32Array | null;
	}
	let deferredTarget: DeferredTarget | null = null;
	let deferredPreviewDirty = false;
	/** Whether the latest deferred preview (gradient) changed any pixels. */
	let deferredChanged = false;

	let drawing = false;
	let start: Point | null = null;
	let last: Point | null = null;
	/** Full-canvas working buffer for synchronous one-shot edits. */
	let strokeBuffer: Uint32Array | null = null;
	/** Off-canvas part of the cel captured before canvas-indexed edits. */
	let strokeOutside: Cel | null = null;

	function syncStrokeBuffer(): void {
		if (strokeBuffer) editor.syncActiveCelCanvas(strokeBuffer);
	}

	function beginStrokeBuffer(preserveOutside = false): Uint32Array {
		const buffer = editor.activeCelCanvasPixels();
		if (!preserveOutside) strokeOutside = editor.activeCelOutsideCanvas();
		strokeBuffer = buffer;
		return buffer;
	}

	function finalizeStrokeBuffer(): void {
		if (editor.activeTilemapLayer) return;
		if (strokeOutside) editor.mergeActiveCelOutside(strokeOutside);
		else editor.tightenActiveCel();
	}
	/** Packed color captured on pointer down, so the whole stroke stays consistent. */
	let strokeColor = 0;
	/** Tool running for the active pointer gesture, resolved from the button. */
	let strokeTool: ToolId = "pencil";
	/** Mirror axes captured on pointer down; avoids rebuilding the array per pixel. */
	let strokeMirrors: readonly MirrorAxis[] = [];
	/** Radial symmetry captured on pointer down, or null when it is off. */
	let strokeRadial: RadialSymmetry | null = null;
	/** Brush footprint, opacity, and dither mask captured on pointer down. */
	let strokeBrushMask: PixelMask | null = null;
	let strokeBrushOpacity = 255;
	let strokeDither: DitherSampler | null = null;
	let gradientStartColor = 0;
	let gradientEndColor = 0;
	let strokePixelPerfect = false;

	function activeLayerForMotion(): Layer | null {
		const layer = editor.activeLayer;
		return layer && !isGroupLayer(layer) ? layer : null;
	}

	function cellForMotionFrame(
		layer: Layer,
		frame: number,
	): { cel: Cel | null; shared: MotionSession | null } {
		const cel = layer.cels[frame] ?? null;
		const shared = cel
			? (motionSessions.find(
					(session) => session.layerId === layer.id && session.cel === cel,
				) ?? null)
			: null;
		return { cel, shared };
	}

	function findMotionSession(
		layerId: string,
		frame: number,
	): MotionSession | null {
		const layer = editor.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer)) return null;
		const cel = layer.cels[frame] ?? null;
		const shared = motionSessions.find(
			(session) =>
				session.layerId === layerId && cel !== null && session.cel === cel,
		);
		if (shared) return shared;
		return (
			motionSessions.find(
				(session) =>
					session.layerId === layerId &&
					session.cel === null &&
					session.frame === frame,
			) ?? null
		);
	}

	function createMotionSession(frame: number): MotionSession | null {
		const layer = activeLayerForMotion();
		if (!layer) return null;
		const width = editor.doc.width;
		const height = editor.doc.height;
		const cel = layer.cels[frame] ?? null;
		const buffer = cel ? celToCanvas(cel, width, height) : new Uint32Array(width * height);
		const tilemap = isTilemapLayer(layer);
		const session: MotionSession = {
			layerId: layer.id,
			frame,
			cel,
			buffer,
			outside: tilemap ? null : editor.celOutsideCanvas(layer.id, frame),
			backup: strokePixelPerfect ? new Uint32Array(buffer) : null,
			affected:
				strokeTool === "blur" || strokeTool === "shading"
					? new Uint8Array(width * height)
					: null,
			last: null,
			path: [],
			tileBefore: tilemap ? new Uint32Array(buffer) : null,
		};
		// History is recorded before each frame receives its first edit, so a
		// motion stroke leaves one undo step per painted frame.
		editor.pushPaintHistory(layer.id, frame, TOOL_BY_ID[strokeTool].label);
		motionSessions.push(session);
		return session;
	}

	function syncMotionSession(session: MotionSession): void {
		const cel = editor.syncCelCanvas(
			session.layerId,
			session.frame,
			session.buffer,
		);
		if (cel) session.cel = cel;
	}

	function finalizeMotionSession(session: MotionSession): void {
		if (session.tileBefore) {
			editor.commitTilemapPixelEdit(
				session.layerId,
				session.frame,
				session.tileBefore,
			);
			return;
		}
		if (session.outside) {
			editor.mergeCelOutside(session.layerId, session.frame, session.outside);
		} else {
			editor.tightenCel(session.layerId, session.frame);
		}
	}

	function clearMotionSessions(): void {
		motionSessions = [];
		currentMotionSession = null;
	}

	function paintMotionVisitPoint(session: MotionSession, point: Point): boolean {
		const width = editor.doc.width;
		const height = editor.doc.height;
		if (strokeTool === "pencil" || strokeTool === "eraser") {
			if (strokePixelPerfect) {
				const removed = appendPixelPerfectPointTo(
					session.path,
					point.x,
					point.y,
				);
				if (removed) repaintPixelPerfectStroke(session);
				else paintAt(session.buffer, point.x, point.y);
			} else {
				paintAt(session.buffer, point.x, point.y);
			}
			session.last = point;
			return true;
		}
		if (strokeTool === "spray") {
			session.last = point;
			return sprayAt(session.buffer, point, 1);
		}
		if (
			strokeTool === "blur" ||
			strokeTool === "jumble" ||
			strokeTool === "shading"
		) {
			if (session.affected) session.affected = new Uint8Array(width * height);
			session.last = point;
			return applyAreaTool(session, point);
		}
		return false;
	}

	/**
	 * Makes the session for the current active frame current. Reusing a linked
	 * cel's session keeps shared buffers in sync; entering a frame (first time
	 * or after a loop) stamps the brush at the pointer.
	 */
	function activateMotionSession(point: Point | null, forceVisit = false): MotionSession | null {
		const layer = activeLayerForMotion();
		if (!layer) return null;
		let session = findMotionSession(layer.id, editor.activeFrame);
		if (!session) {
			session = createMotionSession(editor.activeFrame);
			if (!session) return null;
			const visitPoint = point ?? last;
			if (visitPoint) {
				const changed = paintMotionVisitPoint(session, visitPoint);
				if (changed) {
					syncMotionSession(session);
					editor.touch();
				}
			}
			currentMotionSession = session;
			return session;
		}
		if (session !== currentMotionSession || forceVisit) {
			currentMotionSession = session;
			const visitPoint = point ?? last;
			if (visitPoint) {
				const changed = paintMotionVisitPoint(session, visitPoint);
				if (changed) {
					syncMotionSession(session);
					editor.touch();
				}
			}
		}
		return session;
	}

	function createDeferredTarget(layerId: string, frame: number): DeferredTarget | null {
		const layer = editor.doc.layers.find((item) => item.id === layerId);
		if (!layer || isGroupLayer(layer)) return null;
		const width = editor.doc.width;
		const height = editor.doc.height;
		const cel = layer.cels[frame] ?? null;
		const backup = cel ? celToCanvas(cel, width, height) : new Uint32Array(width * height);
		const tilemap = isTilemapLayer(layer);
		return {
			layerId,
			frame,
			originalCel: cel ? cloneCel(cel) : null,
			outside: tilemap ? null : editor.celOutsideCanvas(layerId, frame),
			buffer: new Uint32Array(backup),
			backup,
			tileBefore: tilemap ? new Uint32Array(backup) : null,
		};
	}

	function restoreDeferredTarget(target: DeferredTarget): void {
		const layer = editor.doc.layers.find((item) => item.id === target.layerId);
		if (!layer || isGroupLayer(layer)) return;
		if (target.originalCel) {
			const cel = layer.cels[target.frame] ?? null;
			if (cel) {
				copyCelInto(cel, target.originalCel, { keepLinkSetId: true });
			} else {
				layer.cels[target.frame] = cloneCel(target.originalCel);
			}
		} else {
			layer.cels[target.frame] = null;
		}
	}

	function writeDeferredPreview(target: DeferredTarget): void {
		editor.syncCelCanvas(target.layerId, target.frame, target.buffer);
		deferredPreviewDirty = true;
		editor.touch();
	}

	function discardDeferredTarget(restore: boolean): void {
		const target = deferredTarget;
		deferredTarget = null;
		deferredChanged = false;
		if (!target) {
			deferredPreviewDirty = false;
			return;
		}
		if (restore && deferredPreviewDirty) {
			restoreDeferredTarget(target);
			editor.touch();
		}
		deferredPreviewDirty = false;
	}

	function commitDeferredTarget(label: string, snapIndexed = false): boolean {
		const target = deferredTarget;
		if (!target) return false;
		restoreDeferredTarget(target);
		editor.pushPaintHistory(target.layerId, target.frame, label);
		editor.syncCelCanvas(target.layerId, target.frame, target.buffer);
		if (target.tileBefore) {
			editor.commitTilemapPixelEdit(
				target.layerId,
				target.frame,
				target.tileBefore,
			);
		} else if (target.outside) {
			editor.mergeCelOutside(target.layerId, target.frame, target.outside);
		} else {
			editor.tightenCel(target.layerId, target.frame);
		}
		if (snapIndexed && editor.indexedMode) editor.snapActiveCelToPalette();
		editor.touch();
		deferredTarget = null;
		deferredPreviewDirty = false;
		deferredChanged = false;
		return true;
	}

	function deferredTargetMatchesActive(): boolean {
		return (
			deferredTarget !== null &&
			deferredTarget.layerId === editor.activeLayerId &&
			deferredTarget.frame === editor.activeFrame
		);
	}

	/** Tilemap stroke state. Tiles are painted by grid cell, not per pixel. */
	let tileDrawing = false;
	let tileStrokeTool: ToolId = "tile-pencil";
	let hovering3dObject = $state(false);
	let hovering3dGizmo = $state<Gizmo3DHandle>("none");
	let drag3d: Gizmo3DDrag | null = null;
	let paint3dStroke: Paint3dStroke | null = null;

	interface Paint3dStroke {
		layerId: string;
		frame: number;
		color: number;
		brushSize: number;
		pushed: boolean;
		drafts: Map<string, Texture3D>;
		lastDoc: { x: number; y: number } | null;
		changed: boolean;
	}

	interface Gizmo3DDrag {
		layerId: string;
		objectId: string;
		handle: Gizmo3DHandle;
		frame: number;
		camera: Camera3DData;
		width: number;
		height: number;
		planeOrigin: Vec3;
		planePrev: Vec3;
		pushed: boolean;
		changed: boolean;
	}
	let tileStrokeLast: { col: number; row: number } | null = null;
	let tileStrokeLastFrame = -1;
	let tileStrokeFrames = new Set<number>();
	/** Raster snapshot for pixel tools editing a tilemap layer. */
	let tilemapPaintSession: {
		layerId: string;
		frame: number;
		before: Uint32Array;
	} | null = null;


	let sprayTimer: ReturnType<typeof setInterval> | null = null;
	let sprayAccumulator = 0;
	let sprayLastTick = 0;

	type CurvePhase = "idle" | "base" | "adjust1" | "adjust2";
	let curvePhase: CurvePhase = "idle";
	let curveDragging = false;
	let curveStart: Point | null = null;
	let curveEnd: Point | null = null;
	let curveControl1: Point | null = null;
	let curveControl2: Point | null = null;
	let curveHasPreview = false;

	/** Multi-click Isometric Box draft. Non-null origin means a box is in progress. */
	let isoOrigin = $state<Point | null>(null);
	let isoControls = $state<Point[]>([]);
	let isoState = $state<IsoBoxState>(ISO_BOX_STATE.SIDE_A);
	let isoPreviewPoint = $state<Point | null>(null);
	let isoLastPoint: Point | null = null;
	let isoRawPointer: Point | null = null;
	let isoColor = 0;
	let isoOtherColor = 0;
	let isoMirrors: readonly MirrorAxis[] = [];
	let isoRadial: RadialSymmetry | null = null;

	let panning = $state(false);
	let panOrigin = { x: 0, y: 0, panX: 0, panY: 0 };
	let wheelAccumulator = 0;
	/** Raw pointer position in stage-local screen pixels, for the floating tool icon. */
	let pointerScreen = $state<{ x: number; y: number } | null>(null);
	/** Snapped document point under the pointer, for the green mouse guides. */
	let mouseGuidePoint = $state<Point | null>(null);

	let selecting = false;
	let selectStart: Point | null = null;
	let selectAdditive = false;
	let selectSubtractive = false;
	let selectBaseMask: Uint8Array | null = null;

	let lassoPoints = $state<Point[]>([]);
	let lassoHover = $state<Point | null>(null);
	let lassoDragging = false;
	let lassoAdditive = false;
	let lassoSubtractive = false;
	let lassoBaseMask: Uint8Array | null = null;
	/** Tracks the last lasso click so a double-click can finish the selection. */
	let lassoLastClickTime = 0;
	let lassoLastClickPoint: Point | null = null;

	let movingSelection = false;
	let moveStart: Point | null = null;
	let moveContent: FloatingSelection | null = null;
	let moveOriginX = 0;
	let moveOriginY = 0;
	let moveApplied = false;
	/** True when the drag started on content that was already floating. */
	let moveExistingFloating = false;
	/** True while the Move tool drags the whole cel instead of a selection. */
	let moveAllPixels = false;

	/** Which selection-transform handle is currently being dragged, if any. */
	type TransformHandle =
		| "nw"
		| "n"
		| "ne"
		| "e"
		| "se"
		| "s"
		| "sw"
		| "w"
		| "rotate"
		| "skew-x-n"
		| "skew-x-s"
		| "skew-y-w"
		| "skew-y-e"
		| "pivot";

	/** Captured selection content plus its document-space bounds. */
	interface TransformSource {
		pixels: Uint32Array;
		mask: Uint8Array;
		width: number;
		height: number;
		x: number;
		y: number;
	}

	/** True while a selection is being scaled, rotated, flipped, or skewed. */
	let transformActive = $state(false);
	/** Handle under the pointer while not dragging, for cursor/feedback. */
	let hoveredHandle = $state<TransformHandle | null>(null);
	/** True when the pointer is inside the selection (but not on a handle). */
	let hoveringSelection = $state(false);

	let transformHandle: TransformHandle | null = null;
	let transformSource: TransformSource | null = null;
	let transformPivotX = 0;
	let transformPivotY = 0;
	let transformScaleX = 1;
	let transformScaleY = 1;
	let transformAngle = 0;
	let transformSkewX = 0;
	let transformSkewY = 0;
	let transformStartScaleX = 1;
	let transformStartScaleY = 1;
	let transformStartAngle = 0;
	let transformStartSkewX = 0;
	let transformStartSkewY = 0;
	let transformDragStart: Point | null = null;
	/** Rotation pivot marker shown after rotation starts; null means hidden. */
	let rotationPivot = $state<{ x: number; y: number } | null>(null);
	/** True after the user manually drags the rotation pivot. */
	let rotationPivotMoved = false;
	let draggingRotationPivot = $state(false);
	let rotationPivotDragOffsetX = 0;
	let rotationPivotDragOffsetY = 0;

	let hoveringMirror = $state<MirrorKind | null>(null);
	let draggingMirror = $state<MirrorKind | null>(null);
	let hoveringRadialCenter = $state(false);
	let draggingRadialCenter = $state(false);
	/** Guide being dragged; `id` is null while a new guide is being created. */
	let guideDrag = $state<{
		id: string | null;
		orientation: GuideOrientation;
		position: number;
	} | null>(null);
	let hoveringGuide = $state<GuideOrientation | null>(null);
	let hoveringRuler = $state<"top" | "left" | null>(null);
	/** Floating measurement badge shown while dragging a guide or hovering a ruler. */
	let rulerReadout = $state<{ text: string; x: number; y: number } | null>(null);
	let hoveringReference = $state(false);
	let draggingReference = $state<{
		id: string;
		startX: number;
		startY: number;
		originX: number;
		originY: number;
	} | null>(null);

	type SliceHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
	interface SliceRectState {
		x: number;
		y: number;
		width: number;
		height: number;
	}
	type SliceDragState =
		| { mode: "create"; start: Point; current: Point }
		| {
				mode: "move" | "resize";
				id: string;
				handle?: SliceHandle;
				startPoint: Point;
				origin: SliceRectState;
				bounds: SliceRectState;
		  };
	let sliceDrag = $state<SliceDragState | null>(null);
	let sliceCursor = $state("cursor-crosshair");
	let sliceLastClick = { time: 0, id: "", x: 0, y: 0 };
	/** Extra document-pixel padding around the canvas for off-canvas slices. */
	const MAX_SLICE_OVERLAY_PAD = 1024;
	let overlayPad = $derived.by(() => {
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		let minX = 0;
		let minY = 0;
		let maxX = docWidth;
		let maxY = docHeight;
		const include = (rect: SliceRectState) => {
			minX = Math.min(minX, rect.x);
			minY = Math.min(minY, rect.y);
			maxX = Math.max(maxX, rect.x + rect.width);
			maxY = Math.max(maxY, rect.y + rect.height);
		};
		for (const slice of editor.doc.slices ?? []) {
			const geometry = sliceGeometryAt(slice, editor.activeFrame);
			include(geometry);
			if (geometry.pivot) {
				include({
					x: geometry.x + geometry.pivot.x,
					y: geometry.y + geometry.pivot.y,
					width: 0,
					height: 0,
				});
			}
		}
		const drag = sliceDrag;
		if (drag) {
			if (drag.mode === "create") {
				include({
					x: Math.min(drag.start.x, drag.current.x),
					y: Math.min(drag.start.y, drag.current.y),
					width: Math.abs(drag.start.x - drag.current.x) + 1,
					height: Math.abs(drag.start.y - drag.current.y) + 1,
				});
			} else {
				include(drag.bounds);
			}
		}
		const extra = (distance: number) =>
			distance > 0
				? Math.min(MAX_SLICE_OVERLAY_PAD, Math.ceil(distance) + 8)
				: 0;
		return {
			left: extra(-minX),
			top: extra(-minY),
			right: extra(maxX - docWidth),
			bottom: extra(maxY - docHeight),
		};
	});

	type CropDragState =
		| { mode: "create"; start: Point; current: Point }
		| {
				mode: "move" | "resize";
				handle?: SliceHandle;
				startPoint: Point;
				origin: SliceRectState;
		  };
	let cropDrag = $state<CropDragState | null>(null);
	let cropCursor = $state("cursor-crosshair");

	let zoom = $derived(editor.effectiveZoom);
	let canvasWidth = $derived(editor.doc.width * zoom);
	let canvasHeight = $derived(editor.doc.height * zoom);
	let tileCursor = $derived.by(() => {
		const cursor = editor.cursor;
		const geometry = editor.activeTileGeometry;
		if (!cursor || !geometry || !editor.activeTilemapLayer) return null;
		const cell = tileCellAt(geometry, cursor.x, cursor.y);
		const origin = tileCellOrigin(geometry, cell.col, cell.row);
		return {
			left: origin.x * zoom,
			top: origin.y * zoom,
			width: geometry.tileWidth * zoom,
			height: geometry.tileHeight * zoom,
		};
	});
	let gridPresetValue = $derived(
		editor.gridWidth === editor.gridHeight && GRID_SIZES.includes(editor.gridWidth)
			? String(editor.gridWidth)
			: "custom",
	);
	let isDrawable = $derived(editor.activeLayerDrawable);
	let isTilemapDrawable = $derived(
		editor.activeLayerDrawable && !!editor.activeTilemapLayer,
	);

	let brushPreviewMask = $derived(
		usesBrush(editor.tool) && !(editor.tool === "shape" && editor.shapeFilled)
			? editor.activeBrushMask
			: null,
	);
	let brushCursorSize = $derived(
		brushPreviewMask
			? Math.max(brushPreviewMask.width, brushPreviewMask.height)
			: editor.tool === "pencil" ||
				  editor.tool === "eraser" ||
				  editor.tool === "line" ||
				  editor.tool === "curve" ||
				  (editor.tool === "shape" && !editor.shapeFilled)
				? editor.brushSize
				: 1,
	);
	let cursorOffset = $derived(Math.floor((brushCursorSize - 1) / 2));
	let brushPreviewWidth = $derived(
		brushPreviewMask ? brushPreviewMask.width * zoom : 0,
	);
	let brushPreviewHeight = $derived(
		brushPreviewMask ? brushPreviewMask.height * zoom : 0,
	);
	let brushPreviewOffsetX = $derived(
		brushPreviewMask ? Math.floor((brushPreviewMask.width - 1) / 2) : 0,
	);
	let brushPreviewOffsetY = $derived(
		brushPreviewMask ? Math.floor((brushPreviewMask.height - 1) / 2) : 0,
	);

	let textFont = $derived.by(() => {
		fontLibrary.revision;
		return findTextFont(editor.textFontId);
	});
	let textToolInSlots = $derived(
		editor.tool === "text" ||
			(editor.doubleToolEnabled &&
				(editor.leftTool === "text" || editor.rightTool === "text")),
	);
	let textBitmap = $derived.by(() => {
		fontLibrary.revision;
		if (!textToolInSlots) return null;
		const font = textFont;
		if (!font || !isTextFontLoaded(font.id)) return null;
		return renderTextBitmap({
			text: editor.textContent,
			fontFamily: font.family,
			fontSize: editor.textFontSize,
			lineHeight: editor.textLineHeight,
			antialias: editor.textAntialias,
		});
	});
	let textPreviewPixels = $derived.by(() => {
		const bitmap = textBitmap;
		const cursor = editor.cursor;
		if (!bitmap || !cursor || !isDrawable) return null;
		const color = editor.currentColor;
		const colorAlpha = color >>> 24;
		if (colorAlpha === 0) return null;
		const selection = editor.selection;
		editor.selectionRevision;
		editor.revision;
		const lockAlpha = editor.lockAlpha;
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		const cel = editor.activeLayer.cels[editor.activeFrame] ?? null;
		const pixels = new Uint32Array(bitmap.width * bitmap.height);
		const rgb = color & 0x00ffffff;
		let any = false;

		for (let by = 0; by < bitmap.height; by++) {
			const y = cursor.y + by;
			if (y < 0 || y >= docHeight) continue;
			for (let bx = 0; bx < bitmap.width; bx++) {
				const coverage = bitmap.coverage[by * bitmap.width + bx]!;
				if (coverage === 0) continue;
				const x = cursor.x + bx;
				if (x < 0 || x >= docWidth) continue;
				const index = y * docWidth + x;
				if (selection && !selection[index]) continue;
				if (lockAlpha && cel && (celPixelAt(cel, x, y) >>> 24) === 0) {
					continue;
				}
				const alpha = Math.round((colorAlpha * coverage) / 255);
				if (alpha === 0) continue;
				pixels[by * bitmap.width + bx] = ((alpha << 24) | rgb) >>> 0;
				any = true;
			}
		}
		return any ? { pixels, width: bitmap.width, height: bitmap.height } : null;
	});

	interface IsoBoxOverlayPreview {
		/** Deduplicated outline pixels for the in-progress box. */
		edges: Point[];
		/** Origin and placed basis points, drawn with crosshair markers. */
		handles: Point[];
		/** Live corner or height readout. */
		measure: { from: Point; to: Point; label: string } | null;
	}

	let isoOverlayPreview = $derived.by<IsoBoxOverlayPreview | null>(() => {
		if (editor.tool !== "isometric-box" || !isoOrigin) return null;
		const origin = isoOrigin;
		const controls = isoControls.slice();
		const state = isoState;
		const cursor = isoPreviewPoint ?? origin;
		const thickness = editor.isometricBoxFilled
			? 1
			: Math.max(1, Math.min(64, Math.round(editor.isometricBoxThickness)));
		const edges = isoBoxEdgePoints(
			isoBoxEdges(origin, controls, state, cursor, thickness),
		);
		const placed = [origin, ...controls];
		let measure: IsoBoxOverlayPreview["measure"] = null;
		if (placed.length === 2 || placed.length === 4) {
			const from = placed[placed.length - 1]!;
			const distance = Math.round(Math.hypot(cursor.x - from.x, cursor.y - from.y));
			const corner = placed.length === 2;
			measure = {
				from,
				to: cursor,
				label: `${corner ? "Corner" : "Height"}: ${corner ? distance + 1 : distance} px`,
			};
		}
		return { edges, handles: placed, measure };
	});

	let areaToolRadius = $derived(
		editor.tool === "spray"
			? editor.sprayRadius
			: editor.tool === "blur"
				? editor.blurRadius
				: editor.tool === "jumble"
					? editor.jumbleRadius
					: editor.tool === "shading"
						? editor.shadingRadius
						: 0,
	);

	let showBrushCursor = $derived(
		!panning &&
			!draggingMirror &&
			!hoveringMirror &&
			!draggingRadialCenter &&
			!hoveringRadialCenter &&
			!draggingReference &&
			!hoveringReference &&
			!guideDrag &&
			!hoveringGuide &&
			!hoveringRuler &&
			editor.tool !== "pan" &&
			editor.tool !== "zoom" &&
			editor.tool !== "move" &&
			editor.tool !== "text" &&
			editor.tool !== "slice" &&
			editor.tool !== "crop" &&
			editor.tool !== "isometric-box" &&
			editor.tool !== "3d-shape-edit" &&
			!editor.active3dLayer &&
			!isSelectionTool(editor.tool),
	);

	let showToolCursor = $derived(
		!!pointerScreen &&
			!panning &&
			!draggingMirror &&
			!hoveringMirror &&
			!draggingRadialCenter &&
			!hoveringRadialCenter &&
			!draggingReference &&
			!hoveringReference &&
			!guideDrag &&
			!hoveringGuide &&
			!hoveringRuler &&
			editor.tool !== "text" &&
			editor.tool !== "3d-shape-edit" &&
			!transformActive &&
			!hoveredHandle &&
			!hoveringSelection,
	);

	let canvasCursor = $derived(
		draggingRotationPivot
			? "cursor-grabbing"
			: transformActive
			? transformHandle
				? handleCursor(transformHandle)
				: "cursor-move"
			: hoveredHandle
				? handleCursor(hoveredHandle)
				: hoveringSelection
					? "cursor-move"
					: guideDrag
						? "cursor-grabbing"
						: hoveringGuide
							? "cursor-move"
							: hoveringRuler
								? hoveringRuler === "top"
									? "cursor-ew-resize"
									: "cursor-ns-resize"
								: draggingReference
									? "cursor-grabbing"
									: hoveringReference
										? "cursor-move"
										: draggingRadialCenter
											? "cursor-grabbing"
											: hoveringRadialCenter
												? "cursor-grab"
												: draggingMirror
													? mirrorCursor(draggingMirror)
													: hoveringMirror
														? mirrorCursor(hoveringMirror)
														: panning
															? "cursor-grabbing"
															: editor.tool === "move"
																? "cursor-move"
																: editor.tool === "slice"
																	? sliceCursor
																	: editor.tool === "crop"
																		? cropCursor
																		: editor.tool === "3d-shape-edit"
																			? hovering3dGizmo !== "none" || hovering3dObject
																				? "cursor-move"
																				: "cursor-default"
																			: "cursor-crosshair",
	);

	let stageCursor = $derived(
		draggingRotationPivot
			? "cursor-grabbing"
			: transformActive
			? transformHandle
				? handleCursor(transformHandle)
				: "cursor-move"
			: hoveredHandle
				? handleCursor(hoveredHandle)
				: guideDrag
				? "cursor-grabbing"
				: hoveringGuide
				? "cursor-move"
				: hoveringRuler
					? hoveringRuler === "top"
						? "cursor-ew-resize"
						: "cursor-ns-resize"
					: draggingReference
						? "cursor-grabbing"
						: hoveringReference
							? "cursor-move"
							: draggingRadialCenter
								? "cursor-grabbing"
								: hoveringRadialCenter
									? "cursor-grab"
									: draggingMirror
										? mirrorCursor(draggingMirror)
										: hoveringMirror
											? mirrorCursor(hoveringMirror)
											: panning
												? "cursor-grabbing"
												: editor.tool === "pan"
													? "cursor-grab"
													: editor.tool === "move"
														? "cursor-move"
														: editor.tool === "slice"
															? sliceCursor
															: editor.tool === "crop"
																? cropCursor
																: "",
	);

	$effect(() => {
		if (!stage) return;
		const refresh = () => {
			if (!stage) return;
			const rect = stage.getBoundingClientRect();
			stageRect = {
				left: rect.left,
				top: rect.top,
				width: rect.width,
				height: rect.height,
			};
			editor.viewport = { w: rect.width, h: rect.height };
		};
		refresh();
		const observer = new ResizeObserver(refresh);
		observer.observe(stage);
		return () => observer.disconnect();
	});

	$effect(() => {
		const doc = editor.doc;
		const frame = editor.activeFrame;
		const currentZoom = editor.effectiveZoom;
		editor.revision;

		if (!canvas) return;
		// Coalesce rapid pointer moves into one draw per animation frame.
		const id = requestAnimationFrame(() => {
			if (!canvas) return;
			const pixels = compositeFrameCachedIncremental(
				doc,
				frame,
				editor.structureRevision,
				editor.layerAppearanceRevision,
				editor.activeLayerId,
			);
			drawScaled(
				canvas,
				pixels,
				doc.width,
				doc.height,
				doc.width * currentZoom,
				doc.height * currentZoom,
			);
		});
		return () => cancelAnimationFrame(id);
	});

	let onionTintBuffer: Uint32Array | null = null;

	/** Recolors an onion frame so previous and next frames stay distinguishable. */
	function tintOnionPixels(
		source: Uint32Array,
		tint: string,
		opacity: number,
	): Uint32Array {
		const color = unpackColor(packColor(tint));
		const mix = 0.82;
		if (!onionTintBuffer || onionTintBuffer.length < source.length) {
			onionTintBuffer = new Uint32Array(source.length);
		}
		const output = onionTintBuffer;
		for (let index = 0; index < source.length; index++) {
			const value = source[index]!;
			const alpha = value >>> 24;
			if (alpha === 0) {
				// Reused buffer: clear any stale pixel left by the previous skin.
				output[index] = 0;
				continue;
			}
			const r = value & 0xff;
			const g = (value >>> 8) & 0xff;
			const b = (value >>> 16) & 0xff;
			const nr = Math.round(r + (color.r - r) * mix);
			const ng = Math.round(g + (color.g - g) * mix);
			const nb = Math.round(b + (color.b - b) * mix);
			const na = Math.round(alpha * opacity);
			output[index] = ((na << 24) | (nb << 16) | (ng << 8) | nr) >>> 0;
		}
		return output;
	}

	function drawOnionSkins(): void {
		if (!onionCanvas) return;
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const width = Math.max(1, Math.round(canvasWidth * dpr));
		const height = Math.max(1, Math.round(canvasHeight * dpr));
		if (onionCanvas.width !== width) onionCanvas.width = width;
		if (onionCanvas.height !== height) onionCanvas.height = height;

		const context = onionCanvas.getContext("2d");
		if (!context) return;
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, width, height);

		const skins = editor.onionSkins;
		if (skins.length === 0) return;

		const doc = editor.doc;
		if (!onionFrameCanvas) onionFrameCanvas = document.createElement("canvas");
		if (onionFrameCanvas.width !== doc.width) {
			onionFrameCanvas.width = doc.width;
		}
		if (onionFrameCanvas.height !== doc.height) {
			onionFrameCanvas.height = doc.height;
		}

		context.imageSmoothingEnabled = false;
		for (const skin of skins) {
			const pixels = compositeFrameCached(
				doc,
				skin.frame,
				editor.revision,
			);
			const tint =
				skin.direction === "previous"
					? editor.onionTintPrevious
					: editor.onionTintNext;
			const fade = Math.max(0.35, 1 - (skin.distance - 1) * 0.25);
			drawPixels(
				onionFrameCanvas,
				tintOnionPixels(pixels, tint, editor.onionOpacity * fade),
				doc.width,
				doc.height,
			);
			context.drawImage(onionFrameCanvas, 0, 0, width, height);
		}
	}

	$effect(() => {
		// Onion skins follow the active frame, visibility and document content,
		// but stay hidden during playback to keep the animation readable.
		editor.onionSkins;
		editor.doc;
		editor.activeFrame;
		editor.layerAppearanceRevision;
		editor.structureRevision;
		editor.historyActionRevision;
		canvasWidth;
		canvasHeight;
		if (!onionCanvas) return;
		const id = requestAnimationFrame(drawOnionSkins);
		return () => cancelAnimationFrame(id);
	});

	function drawGridLayer(
		settings: GridSettings,
		width: number,
		height: number,
		currentZoom: number,
		dark: boolean,
	): void {
		if (!gridCanvas) return;
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const bufferWidth = Math.max(1, Math.round(width * currentZoom * dpr));
		const bufferHeight = Math.max(1, Math.round(height * currentZoom * dpr));
		if (gridCanvas.width !== bufferWidth) gridCanvas.width = bufferWidth;
		if (gridCanvas.height !== bufferHeight) gridCanvas.height = bufferHeight;

		const context = gridCanvas.getContext("2d");
		if (!context) return;
		const styles = getComputedStyle(gridCanvas);
		drawGridOverlay(context, {
			width,
			height,
			zoom: currentZoom,
			devicePixelRatio: dpr,
			settings,
		});

		// Tilemap layers get a cell grid in the layer's own tileset geometry. It
		// is presentation-only and follows the active layer, not pixel revision.
		const geometry = editor.activeTileGeometry;
		if (!editor.activeTilemapLayer || !geometry) return;
		const size = tileGridSize(geometry, width, height);
		if (size.cols * size.rows > 6000) return;
		const primary =
			styles.getPropertyValue("--primary").trim() ||
			(dark ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.55)");
		const scale = dpr * currentZoom;
		context.save();
		context.setTransform(scale, 0, 0, scale, 0, 0);
		context.strokeStyle = primary;
		context.globalAlpha = 0.45;
		context.lineWidth = 1 / currentZoom;
		context.beginPath();
		for (let row = 0; row < size.rows; row++) {
			for (let col = 0; col < size.cols; col++) {
				const origin = tileCellOrigin(geometry, col, row);
				if (
					origin.x >= width + geometry.tileWidth ||
					origin.y >= height + geometry.tileHeight ||
					origin.x + geometry.tileWidth <= 0 ||
					origin.y + geometry.tileHeight <= 0
				) {
					continue;
				}
				const w = geometry.tileWidth;
				const h = geometry.tileHeight;
				if (geometry.shape === "isometric") {
					context.moveTo(origin.x + w / 2, origin.y);
					context.lineTo(origin.x + w, origin.y + h / 2);
					context.lineTo(origin.x + w / 2, origin.y + h);
					context.lineTo(origin.x, origin.y + h / 2);
					context.closePath();
				} else if (geometry.shape === "hexagonal") {
					if (geometry.hexOrientation === "flat") {
						context.moveTo(origin.x + w / 4, origin.y);
						context.lineTo(origin.x + (w * 3) / 4, origin.y);
						context.lineTo(origin.x + w, origin.y + h / 2);
						context.lineTo(origin.x + (w * 3) / 4, origin.y + h);
						context.lineTo(origin.x + w / 4, origin.y + h);
						context.lineTo(origin.x, origin.y + h / 2);
					} else {
						context.moveTo(origin.x + w / 2, origin.y);
						context.lineTo(origin.x + w, origin.y + h / 4);
						context.lineTo(origin.x + w, origin.y + (h * 3) / 4);
						context.lineTo(origin.x + w / 2, origin.y + h);
						context.lineTo(origin.x, origin.y + (h * 3) / 4);
						context.lineTo(origin.x, origin.y + h / 4);
					}
					context.closePath();
				} else {
					context.rect(origin.x, origin.y, w, h);
				}
			}
		}
		context.stroke();
		context.restore();
	}

	$effect(() => {
		// The grid is presentation-only and does not follow pixel revisions.
		const settings: GridSettings = {
			enabled: editor.showGrid,
			pixelEnabled: editor.showPixelGrid,
			gridColor: editor.gridColor,
			gridAlpha: editor.gridAlpha,
			pixelGridColor: editor.pixelGridColor,
			pixelGridAlpha: editor.pixelGridAlpha,
			mode: editor.gridMode,
			width: editor.gridWidth,
			height: editor.gridHeight,
			offsetX: editor.gridOffsetX,
			offsetY: editor.gridOffsetY,
			hexOrientation: editor.gridHexOrientation,
		};
		const width = editor.doc.width;
		const height = editor.doc.height;
		const currentZoom = zoom;
		const dark = editor.darkTheme;
		editor.themeSignature;
		editor.activeLayerId;
		editor.activeTilesetId;
		editor.activeLayer.tilesetId;
		editor.revision;
		if (!gridCanvas) return;
		const id = requestAnimationFrame(() =>
			drawGridLayer(settings, width, height, currentZoom, dark),
		);
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		const doc = editor.doc;
		const currentZoom = editor.effectiveZoom;
		const selection = editor.selection;
		const floating = editor.floating;
		editor.selectionRevision;
		const lasso = lassoPoints;
		const hover = lassoHover;
		transformActive;
		hoveredHandle;
		rotationPivot;
		draggingRotationPivot;
		const isoPreview = isoOverlayPreview;
		// Handles depend on the active tool and whether the layer is editable.
		editor.tool;
		editor.activeLayerDrawable;
		editor.activeLayerId;
		editor.activeTilesetId;
		editor.structureRevision;
		editor.activeSliceId;
		editor.showSlices;
		const sliceFrame = editor.activeFrame;
		const pad = overlayPad;
		if (editor.tool === "slice" || editor.showSlices) {
			for (const slice of editor.doc.slices ?? []) {
				slice.id;
				slice.name;
				slice.color;
				const geometry = sliceGeometryAt(slice, sliceFrame);
				geometry.x;
				geometry.y;
				geometry.width;
				geometry.height;
				geometry.nineSlice?.left;
				geometry.nineSlice?.top;
				geometry.nineSlice?.right;
				geometry.nineSlice?.bottom;
				geometry.pivot?.x;
				geometry.pivot?.y;
			}
			if (editor.tool === "slice") sliceDrag;
		}
		if (editor.tool === "crop" && editor.cropRect) {
			editor.cropRect.x;
			editor.cropRect.y;
			editor.cropRect.width;
			editor.cropRect.height;
		}

		const docWidth = doc.width;
		const docHeight = doc.height;

		if (!overlayCanvas) return;
		const animate = !!selection || !!floating || lasso.length > 0;
		let frameId = 0;
		let cancelled = false;
		let lastDraw = 0;
		const frame = (now: number) => {
			if (cancelled || !overlayCanvas) return;
			if (animate) {
				if (lastDraw !== 0) {
					const elapsed = now - lastDraw;
					if (elapsed < 40) {
						frameId = requestAnimationFrame(frame);
						return;
					}
					marchingAntsPhase =
						(marchingAntsPhase +
							(elapsed / 1000) * MARCHING_ANTS_SPEED) %
						MARCHING_ANTS_PERIOD;
					lastDraw = now;
				} else {
					lastDraw = now;
				}
			}
			const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
			const totalWidth = docWidth + pad.left + pad.right;
			const totalHeight = docHeight + pad.top + pad.bottom;
			const bufferWidth = Math.max(1, Math.round(totalWidth * currentZoom * dpr));
			const bufferHeight = Math.max(1, Math.round(totalHeight * currentZoom * dpr));
			if (overlayCanvas.width !== bufferWidth) overlayCanvas.width = bufferWidth;
			if (overlayCanvas.height !== bufferHeight) overlayCanvas.height = bufferHeight;

			const context = overlayCanvas.getContext("2d");
			if (!context) return;
			drawOverlay(
				context,
				selection,
				floating,
				lasso,
				hover,
				docWidth,
				docHeight,
				isoPreview,
				pad,
			);
			if (animate) frameId = requestAnimationFrame(frame);
		};
		frameId = requestAnimationFrame(frame);
		return () => {
			cancelled = true;
			cancelAnimationFrame(frameId);
		};
	});

	$effect(() => {
		// Brush footprint preview. It lives in its own small canvas so pointer
		// movement never invalidates the sprite or the selection overlay.
		const cursor = editor.cursor;
		const mask = brushPreviewMask;
		const currentZoom = zoom;
		const visible = editor.showBrushPreview;
		if (!brushPreviewCanvas || !cursor || !mask || !visible) {
			if (brushPreviewCanvas) {
				const context = brushPreviewCanvas.getContext("2d");
				context?.clearRect(
					0,
					0,
					brushPreviewCanvas.width,
					brushPreviewCanvas.height,
				);
			}
			return;
		}
		const id = requestAnimationFrame(() => {
			if (!brushPreviewCanvas) return;
			const width = Math.max(1, Math.round(mask.width * currentZoom));
			const height = Math.max(1, Math.round(mask.height * currentZoom));
			if (brushPreviewCanvas.width !== width) brushPreviewCanvas.width = width;
			if (brushPreviewCanvas.height !== height) brushPreviewCanvas.height = height;
			const context = brushPreviewCanvas.getContext("2d");
			if (!context) return;
			context.clearRect(0, 0, width, height);
			const cellWidth = width / mask.width;
			const cellHeight = height / mask.height;

			context.fillStyle = "rgba(255,255,255,0.16)";
			for (let y = 0; y < mask.height; y++) {
				for (let x = 0; x < mask.width; x++) {
					if (!mask.data[y * mask.width + x]) continue;
					context.fillRect(
						x * cellWidth,
						y * cellHeight,
						cellWidth,
						cellHeight,
					);
				}
			}

			const edges = new Path2D();
			for (let y = 0; y < mask.height; y++) {
				for (let x = 0; x < mask.width; x++) {
					if (!mask.data[y * mask.width + x]) continue;
					const left = x * cellWidth;
					const top = y * cellHeight;
					const right = left + cellWidth;
					const bottom = top + cellHeight;
					if (x === 0 || !mask.data[y * mask.width + x - 1]) {
						edges.moveTo(left, top);
						edges.lineTo(left, bottom);
					}
					if (x === mask.width - 1 || !mask.data[y * mask.width + x + 1]) {
						edges.moveTo(right, top);
						edges.lineTo(right, bottom);
					}
					if (y === 0 || !mask.data[(y - 1) * mask.width + x]) {
						edges.moveTo(left, top);
						edges.lineTo(right, top);
					}
					if (
						y === mask.height - 1 ||
						!mask.data[(y + 1) * mask.width + x]
					) {
						edges.moveTo(left, bottom);
						edges.lineTo(right, bottom);
					}
				}
			}
			context.lineWidth = 3;
			context.strokeStyle = "rgba(0,0,0,0.65)";
			context.stroke(edges);
			context.lineWidth = 1;
			context.strokeStyle = "rgba(255,255,255,0.95)";
			context.stroke(edges);
		});
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		// Text placement preview. The bitmap is rendered once per settings change
		// and reused on every pointer move; only the fixed-size preview canvas is
		// redrawn here.
		if (!textPreviewCanvas) return;
		const preview = textPreviewPixels;
		if (!preview) return;
		drawPixels(textPreviewCanvas, preview.pixels, preview.width, preview.height);
	});

	$effect(() => {
		// Mirror and guide overlays depend on the axes, guides, and view
		// transform, not on pixel edits. Re-clearing the full-stage overlay on
		// every brush stamp was a significant cost.
		editor.viewport;
		editor.panX;
		editor.panY;
		editor.rotation;
		const axes = editor.mirrorAxes;
		const radial = editor.radialSymmetry;
		const guides = editor.showRulers ? editor.guides : [];
		const drag = editor.showRulers ? guideDrag : null;
		const mouse = editor.showMouseGuides ? mouseGuidePoint : null;
		zoom;
		canvasWidth;
		canvasHeight;
		if (
			axes.length === 0 &&
			!radial &&
			guides.length === 0 &&
			!drag &&
			!mouse &&
			!mirrorCanvasHasContent
		) {
			return;
		}
		const id = requestAnimationFrame(drawMirrorOverlay);
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		// Highlight off-canvas active cel bounds whenever geometry or view moves.
		editor.viewport;
		editor.panX;
		editor.panY;
		editor.rotation;
		editor.activeLayerId;
		editor.activeFrame;
		editor.revision;
		editor.structureRevision;
		editor.historyActionRevision;
		editor.doc.width;
		editor.doc.height;
		const cel = editor.activeLayer?.cels[editor.activeFrame] ?? null;
		if (cel) {
			cel.x;
			cel.y;
			cel.width;
			cel.height;
		}
		zoom;
		canvasWidth;
		canvasHeight;
		if (
			(!cel ||
				(cel.x >= 0 &&
					cel.y >= 0 &&
					cel.x + cel.width <= editor.doc.width &&
					cel.y + cel.height <= editor.doc.height)) &&
			!celBoundsCanvasHasContent
		) {
			return;
		}
		const id = requestAnimationFrame(drawCelBoundsOverlay);
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		// Rulers are a screen-space overlay; draw them only while enabled.
		editor.showRulers;
		editor.viewport;
		editor.panX;
		editor.panY;
		editor.darkTheme;
		editor.themeSignature;
		zoom;
		canvasWidth;
		canvasHeight;
		if (!editor.showRulers && !rulerCanvasHasContent) return;
		const id = requestAnimationFrame(drawRulers);
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		if (!editor.showRulers) {
			guideDrag = null;
			hoveringGuide = null;
			hoveringRuler = null;
			rulerReadout = null;
		}
	});

	$effect(() => {
		if (!editor.showMouseGuides) mouseGuidePoint = null;
	});

	$effect(() => {
		const bounds = panBounds();
		if (!bounds) return;
		if (
			editor.panX < bounds.minX ||
			editor.panX > bounds.maxX ||
			editor.panY < bounds.minY ||
			editor.panY > bounds.maxY
		) {
			// A resize or document change left the canvas off stage; recenter it.
			editor.panX = 0;
			editor.panY = 0;
		}
	});

	$effect(() => {
		const tool = editor.tool;
		if (tool !== "spray") stopSpray();
		if (tool !== "lasso") resetLasso();
		if (tool !== "curve" && curvePhase !== "idle") finishCurve();
		if (tool !== "isometric-box") {
			untrack(() => {
				if (isoOrigin) resetIsoBox();
			});
		}
		if (transformActive && !isSelectionTool(tool)) finishSelectionTransform();
		if (tileDrawing) finishTileGesture();
		if (tool !== "slice") {
			sliceDrag = null;
			sliceLastClick = { time: 0, id: "", x: 0, y: 0 };
		}
		if (tool !== "crop") {
			cropDrag = null;
			cropCursor = "cursor-crosshair";
		}
		sliceCursor = "cursor-crosshair";
		if (!isSelectionTool(tool)) {
			hoveredHandle = null;
			hoveringSelection = false;
		}
	});

	$effect(() => {
		if (!editor.selection) {
			rotationPivot = null;
			rotationPivotMoved = false;
			draggingRotationPivot = false;
		}
	});

	$effect(() => () => stopSpray());

	$effect(() => {
		if (!textToolInSlots) return;
		void ensureTextFontLoaded(editor.textFontId);
	});

	$effect(() => {
		editor.activeProjectId;
		stopSpray();
		resetLasso();
		resetCurveState(false);
		clearMotionSessions();
		discardDeferredTarget(false);
		untrack(() => {
			if (isoOrigin) resetIsoBox();
		});
		resetTransformState();
		draggingReference = null;
		hoveringReference = false;
		guideDrag = null;
		hoveringGuide = null;
		hoveringRuler = null;
		rulerReadout = null;
		mouseGuidePoint = null;
		selecting = false;
		pointerScreen = null;
		sliceDrag = null;
		sliceLastClick = { time: 0, id: "", x: 0, y: 0 };
		sliceCursor = "cursor-crosshair";
		cropDrag = null;
		cropCursor = "cursor-crosshair";
	});

	$effect(() => {
		editor.activeLayerId;
		stopSpray();
		resetTransformState();
		if (curvePhase !== "idle") finishCurve();
		untrack(() => {
			if (isoOrigin) resetIsoBox();
		});
		if (tileDrawing) finishTileGesture();
	});

	$effect(() => {
		// Playback changes the active frame while a stroke is in progress.
		// Continuous tools retarget their live session, deferred tools move
		// their preview, and one-click drafts keep waiting for their finish.
		const frame = editor.activeFrame;
		const layerId = editor.activeLayerId;
		untrack(() => handleActiveFrameChange(frame, layerId));
	});

	$effect(() => {
		editor.historyActionRevision;
		stopSpray();
		resetTransformState();
		if (curvePhase !== "idle") resetCurveState(false);
		clearMotionSessions();
		discardDeferredTarget(false);
		untrack(() => {
			if (isoOrigin) resetIsoBox();
		});
		cropDrag = null;
		cropCursor = "cursor-crosshair";
	});

	$effect(() => {
		if (isDrawable) return;
		untrack(() => {
			if (isoOrigin) resetIsoBox();
		});
	});

	/** Maps a pointer event into unrotated canvas-local screen pixels. */
	function pointerToLocalCanvas(event: {
		clientX: number;
		clientY: number;
	}): { x: number; y: number } | null {
		if (!stage) return null;
		const rect = stageRect;
		if (rect.width === 0 || rect.height === 0) return null;

		const centerX = rect.left + rect.width / 2 + editor.panX;
		const centerY = rect.top + rect.height / 2 + editor.panY;
		const dx = event.clientX - centerX;
		const dy = event.clientY - centerY;
		const radians = (editor.rotation * Math.PI) / 180;
		const cosine = Math.cos(radians);
		const sine = Math.sin(radians);

		return {
			x: dx * cosine + dy * sine + canvasWidth / 2,
			y: -dx * sine + dy * cosine + canvasHeight / 2,
		};
	}

	function pixelFromEvent(event: PointerEvent, clampToCanvas = false): Point | null {
		const local = pointerToLocalCanvas(event);
		if (!local || canvasWidth <= 0 || canvasHeight <= 0) return null;

		let relativeX = local.x / canvasWidth;
		let relativeY = local.y / canvasHeight;

		if (clampToCanvas) {
			relativeX = Math.max(0, Math.min(0.999999, relativeX));
			relativeY = Math.max(0, Math.min(0.999999, relativeY));
		} else if (relativeX < 0 || relativeX >= 1 || relativeY < 0 || relativeY >= 1) {
			return null;
		}

		return {
			x: Math.min(editor.doc.width - 1, Math.floor(relativeX * editor.doc.width)),
			y: Math.min(editor.doc.height - 1, Math.floor(relativeY * editor.doc.height)),
		};
	}

	/** Maps a pointer event to document coordinates, including outside the canvas. */
	function documentPointFromEvent(event: {
		clientX: number;
		clientY: number;
	}): Point | null {
		const local = pointerToLocalCanvas(event);
		const scale = editor.effectiveZoom;
		if (!local || scale <= 0) return null;
		return { x: local.x / scale, y: local.y / scale };
	}

	/**
	 * Maps a pointer event to a floored document pixel without clamping, so
	 * slices can be created and dragged outside the canvas.
	 */
	function slicePointFromEvent(event: PointerEvent): Point | null {
		const point = documentPointFromEvent(event);
		if (!point) return null;
		return { x: Math.floor(point.x), y: Math.floor(point.y) };
	}

	/** Tracks the snapped document point used by the green mouse guides. */
	function updateMouseGuidePointer(event: {
		clientX: number;
		clientY: number;
	}): void {
		if (!editor.showMouseGuides) {
			mouseGuidePoint = null;
			return;
		}
		const local = stageLocalPoint(event);
		if (
			stageRect.width <= 0 ||
			stageRect.height <= 0 ||
			local.x < 0 ||
			local.y < 0 ||
			local.x > stageRect.width ||
			local.y > stageRect.height
		) {
			mouseGuidePoint = null;
			return;
		}
		const point = documentPointFromEvent(event);
		mouseGuidePoint = point
			? {
					x: snapGuidePosition(point.x),
					y: snapGuidePosition(point.y),
				}
			: null;
	}

	/** Board references are draggable only while selected and unlocked. */
	function referenceAtEvent(event: PointerEvent): ReferenceImage | null {
		if (!editor.showReferenceBoard) return null;
		const reference = editor.activeReference;
		if (!reference || reference.locked || !reference.visible) return null;
		const point = documentPointFromEvent(event);
		if (!point) return null;

		const centerX = reference.x + reference.width / 2;
		const centerY = reference.y + reference.height / 2;
		const dx = point.x - centerX;
		const dy = point.y - centerY;
		const radians = (reference.rotation * Math.PI) / 180;
		const cosine = Math.cos(radians);
		const sine = Math.sin(radians);
		// Undo the reference's own rotation before testing its local bounds.
		const localX = dx * cosine + dy * sine;
		const localY = -dx * sine + dy * cosine;

		if (
			Math.abs(localX) > reference.width / 2 ||
			Math.abs(localY) > reference.height / 2
		) {
			return null;
		}
		return reference;
	}

	function beginReferenceDrag(
		event: PointerEvent,
		reference: ReferenceImage,
		target: HTMLElement | undefined,
	): void {
		const point = documentPointFromEvent(event);
		if (!point) return;
		event.preventDefault();
		editor.selectReferenceImage(reference.id);
		draggingReference = {
			id: reference.id,
			startX: point.x,
			startY: point.y,
			originX: reference.x,
			originY: reference.y,
		};
		hoveringReference = true;
		capturePointer(event, target);
	}

	function updateReferenceDrag(event: PointerEvent): void {
		if (!draggingReference) return;
		const point = documentPointFromEvent(event);
		if (!point) return;
		editor.moveReferenceImage(
			draggingReference.id,
			Math.round(draggingReference.originX + point.x - draggingReference.startX),
			Math.round(draggingReference.originY + point.y - draggingReference.startY),
		);
	}

	function finishReferenceDrag(event: PointerEvent, target: HTMLElement | undefined): void {
		if (!draggingReference) return;
		draggingReference = null;
		hoveringReference = referenceAtEvent(event) !== null;
		releasePointer(event, target);
	}

	function isEditable(): boolean {
		// Selection transforms operate on whole raster cels; tilemap and 3D
		// layers must be edited through their own tools instead.
		return isDrawable && !editor.activeTilemapLayer && !editor.active3dLayer;
	}

	function setCursor(point: Point | null): void {
		editor.cursor = point;
		if (point) editor.lastCursor = point;
	}

	function blurActiveInput(): void {
		const active = document.activeElement;
		if (!(active instanceof HTMLElement)) return;
		if (
			active.tagName === "INPUT" ||
			active.tagName === "TEXTAREA" ||
			active.tagName === "SELECT" ||
			active.isContentEditable
		) {
			active.blur();
		}
	}

	function isPointSelected(point: Point | null): boolean {
		return (
			!!point && isSelectionPoint(editor.selection, editor.doc.width, point)
		);
	}

	function mirrorCursor(kind: MirrorKind): string {
		if (kind === "x") return "cursor-ns-resize";
		if (kind === "y") return "cursor-ew-resize";
		if (kind === "diagonal-down") return "cursor-nesw-resize";
		return "cursor-nwse-resize";
	}

	function radialCenterAtEvent(event: PointerEvent): boolean {
		const radial = editor.radialSymmetry;
		if (!radial) return false;
		const local = pointerToLocalCanvas(event);
		const scale = editor.effectiveZoom;
		if (!local || scale <= 0) return false;
		const dx = local.x - radial.centerX * scale;
		const dy = local.y - radial.centerY * scale;
		return dx * dx + dy * dy <= 8 * 8;
	}

	function updateRadialCenterDrag(event: PointerEvent): void {
		const point = documentPointFromEvent(event);
		if (!point) return;
		const snap = (value: number) => Math.round(value * 2) / 2;
		editor.setRadialCenter(snap(point.x), snap(point.y));
	}

	function mirrorAtEvent(event: PointerEvent): MirrorAxis | null {
		if (
			!editor.mirrorX &&
			!editor.mirrorY &&
			!editor.mirrorDiagonalDown &&
			!editor.mirrorDiagonalUp
		) {
			return null;
		}
		const local = pointerToLocalCanvas(event);
		if (!local || !stage) return null;

		const width = editor.doc.width;
		const height = editor.doc.height;
		const scale = canvasWidth / width;
		if (scale <= 0) return null;

		let best: MirrorAxis | null = null;
		let bestDistance = 6;

		for (const axis of editor.mirrorAxes) {
			let distance: number;
			if (axis.kind === "x") {
				distance = Math.abs(local.y - axis.position * scale);
			} else if (axis.kind === "y") {
				distance = Math.abs(local.x - axis.position * scale);
			} else if (axis.kind === "diagonal-down") {
				distance =
					Math.abs(local.y - local.x - axis.position * scale) / Math.SQRT2;
			} else {
				distance =
					Math.abs(local.x + local.y - axis.position * scale) / Math.SQRT2;
			}

			if (distance < bestDistance) {
				best = axis;
				bestDistance = distance;
			}
		}

		return best;
	}

	function updateMirrorDrag(event: PointerEvent): void {
		if (!draggingMirror) return;
		const local = pointerToLocalCanvas(event);
		if (!local) return;

		const scale = canvasWidth / editor.doc.width;
		if (scale <= 0) return;

		const boundaryX = local.x / scale;
		const boundaryY = local.y / scale;
		const snap = (value: number) => Math.round(value * 2) / 2;

		if (draggingMirror === "x") {
			editor.setMirrorPosition("x", snap(boundaryY));
		} else if (draggingMirror === "y") {
			editor.setMirrorPosition("y", snap(boundaryX));
		} else if (draggingMirror === "diagonal-down") {
			editor.setMirrorPosition("diagonal-down", snap(boundaryY - boundaryX));
		} else {
			editor.setMirrorPosition("diagonal-up", snap(boundaryX + boundaryY));
		}
	}

	function stageLocalPoint(event: { clientX: number; clientY: number }): {
		x: number;
		y: number;
	} {
		return {
			x: event.clientX - stageRect.left,
			y: event.clientY - stageRect.top,
		};
	}

	/** Ruler band under the pointer, or null when rulers are off/outside. */
	function rulerZoneAt(event: PointerEvent): "top" | "left" | null {
		if (!editor.showRulers || stageRect.width <= 0 || stageRect.height <= 0) {
			return null;
		}
		const local = stageLocalPoint(event);
		if (
			local.x < 0 ||
			local.y < 0 ||
			local.x > stageRect.width ||
			local.y > stageRect.height
		) {
			return null;
		}
		const inTop = local.y < RULER_SIZE;
		const inLeft = local.x < RULER_SIZE;
		if (inTop && inLeft) return null;
		return inTop ? "top" : inLeft ? "left" : null;
	}

	/** Document coordinate under the pointer along a ruler band. */
	function rulerCoordinateAt(
		orientation: GuideOrientation,
		event: PointerEvent,
	): number {
		const local = stageLocalPoint(event);
		const scale = editor.effectiveZoom;
		if (scale <= 0) return 0;
		if (orientation === "vertical") {
			const originX = stageRect.width / 2 + editor.panX - canvasWidth / 2;
			return (local.x - originX) / scale;
		}
		const originY = stageRect.height / 2 + editor.panY - canvasHeight / 2;
		return (local.y - originY) / scale;
	}

	function guideAtEvent(event: PointerEvent): Guide | null {
		if (!editor.showRulers) return null;
		const local = pointerToLocalCanvas(event);
		const scale = editor.effectiveZoom;
		if (!local || scale <= 0) return null;

		let best: Guide | null = null;
		let bestDistance = GUIDE_HIT_TOLERANCE;
		for (const guide of editor.guides) {
			// The dragged guide is rendered from its drag preview instead.
			if (guideDrag?.id === guide.id) continue;
			const distance =
				guide.orientation === "vertical"
					? Math.abs(local.x - guide.position * scale)
					: Math.abs(local.y - guide.position * scale);
			if (distance < bestDistance) {
				best = guide;
				bestDistance = distance;
			}
		}
		return best;
	}

	function updateGuideReadout(
		event: PointerEvent,
		orientation: GuideOrientation,
		position: number,
	): void {
		if (!Number.isFinite(position)) {
			rulerReadout = null;
			return;
		}
		const local = stageLocalPoint(event);
		const snapped = snapGuidePosition(position);
		const value = Number.isInteger(snapped) ? String(snapped) : snapped.toFixed(1);
		rulerReadout = {
			text: `${orientation === "vertical" ? "x" : "y"} ${value}`,
			x: Math.max(4, Math.min(stageRect.width - 48, local.x + 14)),
			y: Math.max(4, Math.min(stageRect.height - 26, local.y + 14)),
		};
	}

	function beginGuideInteraction(
		event: PointerEvent,
		target: HTMLElement | undefined,
	): boolean {
		if (!editor.showRulers || event.button !== 0) return false;

		const zone = rulerZoneAt(event);
		if (zone) {
			const orientation: GuideOrientation =
				zone === "top" ? "vertical" : "horizontal";
			const position = snapGuidePosition(
				rulerCoordinateAt(orientation, event),
			);
			guideDrag = { id: null, orientation, position };
			hoveringRuler = zone;
			hoveringGuide = null;
			updateGuideReadout(event, orientation, position);
			event.preventDefault();
			capturePointer(event, target);
			return true;
		}

		const guide = guideAtEvent(event);
		if (!guide) return false;
		guideDrag = {
			id: guide.id,
			orientation: guide.orientation,
			position: guide.position,
		};
		hoveringRuler = null;
		hoveringGuide = guide.orientation;
		updateGuideReadout(event, guide.orientation, guide.position);
		event.preventDefault();
		capturePointer(event, target);
		return true;
	}

	function updateGuideDrag(event: PointerEvent): void {
		if (!guideDrag) return;
		const point = documentPointFromEvent(event);
		if (!point) return;
		const raw = guideDrag.orientation === "vertical" ? point.x : point.y;
		guideDrag = {
			...guideDrag,
			position: snapGuidePosition(raw),
		};
		updateGuideReadout(event, guideDrag.orientation, guideDrag.position);
	}

	/**
	 * Commits a dragged guide. Dropping outside the canvas removes an existing
	 * guide (or discards a new one), so guides can be deleted by dragging them
	 * off the canvas.
	 */
	function finishGuideDrag(
		event: PointerEvent,
		target: HTMLElement | undefined,
	): void {
		if (!guideDrag) {
			releasePointer(event, target);
			return;
		}
		const drag = guideDrag;
		guideDrag = null;
		rulerReadout = null;
		hoveringGuide = null;
		hoveringRuler = null;
		const inBounds = isGuidePositionInBounds(
			drag.orientation,
			drag.position,
			editor.doc.width,
			editor.doc.height,
		);
		if (drag.id) {
			if (inBounds) editor.setGuidePosition(drag.id, drag.position);
			else editor.removeGuide(drag.id);
		} else if (inBounds) {
			editor.addGuide(drag.orientation, drag.position);
		}
		releasePointer(event, target);
	}

	/** Updates ruler/guide hover state and the measurement badge. */
	function updateGuideHover(event: PointerEvent): void {
		if (!editor.showRulers) {
			hoveringGuide = null;
			hoveringRuler = null;
			rulerReadout = null;
			return;
		}

		const zone = rulerZoneAt(event);
		if (zone) {
			hoveringRuler = zone;
			hoveringGuide = null;
			const orientation: GuideOrientation =
				zone === "top" ? "vertical" : "horizontal";
			updateGuideReadout(
				event,
				orientation,
				rulerCoordinateAt(orientation, event),
			);
			return;
		}

		hoveringRuler = null;
		const guide = guideAtEvent(event);
		hoveringGuide = guide?.orientation ?? null;
		if (guide) updateGuideReadout(event, guide.orientation, guide.position);
		else rulerReadout = null;
	}

	function clearGuideHover(): void {
		hoveringGuide = null;
		hoveringRuler = null;
		rulerReadout = null;
	}

	function captureStrokeInk(tool: ToolId): void {
		strokeBrushMask = editor.activeBrushMask;
		strokeBrushOpacity = editor.brushOpacityValue;
		strokeDither = editor.ditherSamplerFor(tool);
	}

	function stampAt(
		cel: Uint32Array,
		x: number,
		y: number,
		color = strokeColor,
	): void {
		stampMask(cel, editor.doc.width, editor.doc.height, x, y, {
			mask: strokeBrushMask ?? editor.activeBrushMask,
			color: strokeTool === "eraser" ? 0 : color,
			opacity: strokeBrushOpacity,
			mirrors: strokeMirrors,
			radial: strokeRadial,
			clip: editor.selection,
			lockAlpha: editor.lockAlpha,
			dither: strokeDither,
		});
	}

	function paintAt(cel: Uint32Array, x: number, y: number): void {
		stampAt(cel, x, y, strokeTool === "eraser" ? 0 : strokeColor);
	}

	function sprayAt(cel: Uint32Array, point: Point, count: number): boolean {
		return sprayPixels(
			cel,
			editor.doc.width,
			editor.doc.height,
			point.x,
			point.y,
			editor.sprayRadius,
			count,
			strokeColor,
			strokeMirrors,
			strokeRadial,
			editor.selection,
			editor.lockAlpha,
		);
	}

	function applyAreaTool(session: MotionSession, point: Point): boolean {
		const cel = session.buffer;
		if (strokeTool === "blur") {
			const changed = blurPixels(
				cel,
				editor.doc.width,
				editor.doc.height,
				point.x,
				point.y,
				editor.blurRadius,
				editor.blurPower,
				editor.selection,
				editor.lockAlpha,
				session.affected,
			);
			// Blur mixes neighbors into new colors; indexed documents snap the
			// softened area back onto the palette.
			if (changed) {
				syncMotionSession(session);
				editor.snapActiveCelRegionToPalette(
					point.x,
					point.y,
					editor.blurRadius,
				);
			}
			return changed;
		}
		if (strokeTool === "jumble") {
			const changed = jumblePixels(
				cel,
				editor.doc.width,
				editor.doc.height,
				point.x,
				point.y,
				editor.jumbleRadius,
				editor.jumblePower,
				editor.selection,
				editor.lockAlpha,
			);
			if (changed) syncMotionSession(session);
			return changed;
		}
		if (strokeTool === "shading") {
			const changed = shadingPixels(
				cel,
				editor.doc.width,
				editor.doc.height,
				point.x,
				point.y,
				editor.shadingRadius,
				editor.shadingPower,
				editor.shadingMode,
				editor.selection,
				session.affected,
			);
			// Shading interpolates toward white or black; indexed documents snap
			// the shaded disk back onto the palette.
			if (changed) {
				syncMotionSession(session);
				editor.snapActiveCelRegionToPalette(
					point.x,
					point.y,
					editor.shadingRadius,
				);
			}
			return changed;
		}
		return false;
	}

	function stopSpray(): void {
		if (sprayTimer !== null) {
			clearInterval(sprayTimer);
			sprayTimer = null;
		}
		sprayAccumulator = 0;
	}

	function startSpray(): void {
		stopSpray();
		sprayLastTick = performance.now();
		sprayTimer = setInterval(() => {
			if (!drawing || strokeTool !== "spray") {
				stopSpray();
				return;
			}

			const point = last;
			if (!point) return;
			const previous = currentMotionSession;
			const session = activateMotionSession(point);
			if (!session) return;
			// A frame switch starts its visit with one stamp; let the next tick
			// accumulate normally on the new frame.
			if (session !== previous) return;

			const now = performance.now();
			const elapsed = Math.min(0.25, (now - sprayLastTick) / 1000);
			sprayLastTick = now;
			sprayAccumulator += editor.sprayRate * elapsed;
			const count = Math.floor(sprayAccumulator);
			if (count < 1) return;
			sprayAccumulator -= count;

			if (sprayAt(session.buffer, point, Math.min(count, 128))) {
				syncMotionSession(session);
				editor.touch();
			}
		}, 30);
	}

	function drawShapeInto(
		cel: Uint32Array,
		backupPixels: Uint32Array,
		startPoint: Point,
		end: Point,
	): void {
		cel.set(backupPixels);

		const color = strokeColor;
		const stroke = (x: number, y: number) => stampAt(cel, x, y, color);
		const dot = (x: number, y: number) =>
			paintPixel(
				cel,
				editor.doc.width,
				editor.doc.height,
				x,
				y,
				color,
				strokeMirrors,
				strokeRadial,
				editor.selection,
				editor.lockAlpha,
			);

		const pixelPerfect = editor.pixelPerfectFor(strokeTool);

		if (strokeTool === "line") {
			plotLine(startPoint.x, startPoint.y, end.x, end.y, stroke);
		} else if (strokeTool === "shape") {
			const minSide = Math.min(
				Math.abs(end.x - startPoint.x),
				Math.abs(end.y - startPoint.y),
			);
			if (
				pixelPerfect &&
				!editor.shapeFilled &&
				editor.shapeKind !== "rectangle" &&
				minSide >= 4
			) {
				const path: Point[] = [];
				plotShape(
					editor.shapeKind,
					startPoint.x,
					startPoint.y,
					end.x,
					end.y,
					false,
					(x, y) => path.push({ x, y }),
				);
				for (const point of filterPixelPerfectPointSet(path)) {
					stroke(point.x, point.y);
				}
			} else {
				plotShape(
					editor.shapeKind,
					startPoint.x,
					startPoint.y,
					end.x,
					end.y,
					editor.shapeFilled,
					editor.shapeFilled ? dot : stroke,
				);
			}
		}
	}

	/** Redraws the gradient preview over a deferred target's original pixels. */
	function drawGradientInto(target: DeferredTarget, end: Point): boolean {
		if (!start) return false;
		target.buffer.set(target.backup);

		const tolerance = Math.round((editor.gradientTolerance / 100) * 255);
		return gradientPixels(
			target.buffer,
			editor.doc.width,
			editor.doc.height,
			start.x,
			start.y,
			end.x,
			end.y,
			gradientStartColor,
			gradientEndColor,
			tolerance,
			editor.gradientContiguous,
			editor.gradientShape,
			editor.gradientDither,
			editor.selection,
			editor.lockAlpha,
			() => {},
		);
	}

	function placeText(origin: Point, secondary: boolean): void {
		const bitmap = textBitmap;
		if (!bitmap) return;
		if (editor.floating) editor.commitFloatingSelection();
		const layer = editor.activeLayer;
		const cel = beginStrokeBuffer();
		startTilemapPixelSession(cel);

		const color = secondary ? editor.secondaryCurrentColor : editor.currentColor;
		const colorAlpha = color >>> 24;
		const width = editor.doc.width;
		const height = editor.doc.height;
		const selection = editor.selection;
		const lockAlpha = editor.lockAlpha;
		const trial = new Uint32Array(cel);
		let changed = false;

		for (let by = 0; by < bitmap.height; by++) {
			const y = origin.y + by;
			if (y < 0 || y >= height) continue;
			for (let bx = 0; bx < bitmap.width; bx++) {
				const coverage = bitmap.coverage[by * bitmap.width + bx]!;
				if (coverage === 0) continue;
				const x = origin.x + bx;
				if (x < 0 || x >= width) continue;
				const index = y * width + x;
				if (selection && !selection[index]) continue;
				const destination = trial[index]!;
				if (lockAlpha && (destination >>> 24) === 0) continue;

				let next: number;
				if (!editor.textAntialias || coverage >= 255) {
					next = color;
				} else if (colorAlpha === 0) {
					const destinationAlpha = destination >>> 24;
					if (destinationAlpha === 0) continue;
					const nextAlpha = Math.round(
						(destinationAlpha * (255 - coverage)) / 255,
					);
					next =
						nextAlpha === 0
							? 0
							: ((nextAlpha << 24) | (destination & 0x00ffffff)) >>> 0;
				} else {
					const sourceAlpha = Math.round((colorAlpha * coverage) / 255);
					next = blendPixelPacked("normal", color, destination, sourceAlpha);
				}

				if (next !== destination) {
					trial[index] = next;
					changed = true;
				}
			}
		}

		if (!changed) return;
		editor.pushPaintHistory(layer.id, editor.activeFrame, TOOL_BY_ID.text.label);
		cel.set(trial);
		syncStrokeBuffer();
		finalizeStrokeBuffer();
		if (editor.indexedMode) editor.snapActiveCelToPalette();
		else editor.touch();
		strokeBuffer = null;
		strokeOutside = null;
	}

	function drawCurvePreview(): void {
		const target = deferredTarget;
		if (!target || !curveStart || !curveEnd) return;
		target.buffer.set(target.backup);

		const control1 = curveControl1 ?? curveStart;
		const control2 = curveControl2 ?? curveEnd;
		const stroke = (x: number, y: number) =>
			stampAt(target.buffer, x, y, strokeColor);

		const rawPath: Point[] = [];
		plotCubicCurve(
			curveStart.x,
			curveStart.y,
			control1.x,
			control1.y,
			control2.x,
			control2.y,
			curveEnd.x,
			curveEnd.y,
			(x, y) => rawPath.push({ x, y }),
		);

		const path =
			editor.pixelPerfectFor("curve")
				? filterPixelPerfectPath(rawPath)
				: rawPath;
		for (const point of path) stroke(point.x, point.y);
		curveHasPreview = true;
		writeDeferredPreview(target);
	}

	function switchDeferredTargetForActiveFrame(): void {
		if (deferredTargetMatchesActive()) return;
		const hadTarget = deferredTarget !== null;
		if (deferredTarget) {
			if (deferredPreviewDirty) {
				restoreDeferredTarget(deferredTarget);
				editor.touch();
			}
			deferredTarget = null;
			deferredPreviewDirty = false;
		}
		const next = createDeferredTarget(editor.activeLayerId, editor.activeFrame);
		if (!next) return;
		deferredTarget = next;
		if (!hadTarget) return;
		if (drawing && (strokeTool === "shape" || strokeTool === "line")) {
			if (!start || !last) return;
			drawShapeInto(next.buffer, next.backup, start, last);
			writeDeferredPreview(next);
			deferredChanged = true;
		} else if (drawing && strokeTool === "gradient") {
			if (!last) return;
			deferredChanged = drawGradientInto(next, last);
			writeDeferredPreview(next);
		} else if (curvePhase !== "idle" && curveHasPreview) {
			drawCurvePreview();
		}
	}

	function ensureDeferredTargetForActiveFrame(): DeferredTarget | null {
		if (!deferredTarget) {
			deferredTarget = createDeferredTarget(
				editor.activeLayerId,
				editor.activeFrame,
			);
		} else if (!deferredTargetMatchesActive()) {
			switchDeferredTargetForActiveFrame();
		}
		return deferredTarget;
	}

	function resetCurveState(restorePreview: boolean): void {
		discardDeferredTarget(restorePreview);
		curvePhase = "idle";
		curveDragging = false;
		curveStart = null;
		curveEnd = null;
		curveControl1 = null;
		curveControl2 = null;
		curveHasPreview = false;
	}

	function finishCurve(): void {
		if (curveHasPreview && deferredTarget) {
			commitDeferredTarget(TOOL_BY_ID.curve.label);
		} else {
			discardDeferredTarget(true);
		}
		curvePhase = "idle";
		curveDragging = false;
		curveStart = null;
		curveEnd = null;
		curveControl1 = null;
		curveControl2 = null;
		curveHasPreview = false;
	}

	function resetIsoBox(): void {
		isoOrigin = null;
		isoControls = [];
		isoState = ISO_BOX_STATE.SIDE_A;
		isoPreviewPoint = null;
		isoLastPoint = null;
		isoRawPointer = null;
		isoMirrors = [];
		isoRadial = null;
		isoColor = 0;
		isoOtherColor = 0;
		editor.isometricBoxActive = false;
	}

	function beginIsoBox(point: Point, secondary: boolean): void {
		isoOrigin = { ...point };
		isoControls = [];
		isoState = ISO_BOX_STATE.SIDE_A;
		isoPreviewPoint = { ...point };
		isoLastPoint = { ...point };
		isoRawPointer = { ...point };
		isoColor = secondary ? editor.secondaryCurrentColor : editor.currentColor;
		isoOtherColor = secondary ? editor.currentColor : editor.secondaryCurrentColor;
		isoMirrors = editor.mirrorAxes;
		isoRadial = editor.radialSymmetry;
		editor.isometricBoxActive = true;
	}

	/** Writes the finished box into the active cel with symmetry, clipping, and undo. */
	function commitIsoBox(controls: [Point, Point, Point, Point]): void {
		const origin = isoOrigin;
		if (!origin) return;
		const cel = beginStrokeBuffer();

		const width = editor.doc.width;
		const height = editor.doc.height;
		const thickness = Math.max(
			1,
			Math.min(64, Math.round(editor.isometricBoxThickness)),
		);
		const targets = new Map<number, number>();
		const addWrite = (x: number, y: number, color: number) => {
			forEachSymmetryPoint(
				x,
				y,
				width,
				height,
				isoMirrors,
				isoRadial,
				(px, py) => targets.set(py * width + px, color),
			);
		};

		if (editor.isometricBoxFilled) {
			const leftColor = shadeIsoBoxColor(
				isoColor,
				editor.isometricBoxLeftShadeMode,
				editor.isometricBoxLeftShade / 100,
			);
			const rightColor = shadeIsoBoxColor(
				isoColor,
				editor.isometricBoxRightShadeMode,
				editor.isometricBoxRightShade / 100,
			);
			const edgeColor = editor.isometricBoxEdgeOtherColor
				? isoOtherColor
				: isoColor;
			const bitmap = generateIsometricBox({
				origin,
				controls,
				thickness,
				topColor: isoColor,
				leftColor,
				rightColor,
				edgeColor,
				edgeMode: editor.isometricBoxEdgeMode,
			});
			if (bitmap) {
				for (let y = 0; y < bitmap.height; y++) {
					for (let x = 0; x < bitmap.width; x++) {
						const color = bitmap.pixels[y * bitmap.width + x]!;
						if ((color >>> 24) === 0) continue;
						addWrite(bitmap.x + x, bitmap.y + y, color);
					}
				}
			}
		} else {
			const edges = isoBoxEdges(
				origin,
				controls,
				ISO_BOX_STATE.READY,
				null,
				thickness,
			);
			for (const point of isoBoxEdgePoints(edges)) {
				addWrite(point.x, point.y, isoColor);
			}
		}

		const selection = editor.selection;
		const lockAlpha = editor.lockAlpha;
		const writes: [number, number][] = [];
		for (const [index, color] of targets) {
			if (selection && !selection[index]) continue;
			if (lockAlpha && ((cel[index] ?? 0) >>> 24) === 0) continue;
			if (cel[index] === color) continue;
			writes.push([index, color]);
		}
		if (writes.length === 0) return;

		startTilemapPixelSession(cel);
		editor.pushPaintHistory(
			editor.activeLayerId,
			editor.activeFrame,
			TOOL_BY_ID["isometric-box"].label,
		);
		for (const [index, color] of writes) cel[index] = color;
		syncStrokeBuffer();
		finalizeStrokeBuffer();
		if (editor.indexedMode) editor.snapActiveCelToPalette();
		else editor.touch();
		strokeBuffer = null;
		strokeOutside = null;
		commitTilemapPixelSession();
	}

	/** Adds one click of the multi-click isometric box sequence. */
	function handleIsoBoxPress(event: PointerEvent, point: Point, secondary: boolean): void {
		if (!isoOrigin) {
			if (editor.selection && !isPointSelected(point)) return;
			beginIsoBox(point, secondary);
			return;
		}
		if (event.altKey) return;

		const origin = isoOrigin;
		const controls = isoControls;
		const state = isoState;
		const angled = constrainIsoBoxAngle(
			point,
			event.shiftKey,
			state,
			origin,
			controls,
		);
		const next = constrainIsoBoxPoint(
			isoLastPoint ?? point,
			angled,
			state,
			origin,
			controls,
		);
		isoRawPointer = { ...point };

		if (state < ISO_BOX_STATE.HEIGHT) {
			isoControls = [...controls, { ...next }];
			isoState = (state + 1) as IsoBoxState;
			isoPreviewPoint = { ...next };
			isoLastPoint = { ...next };
			return;
		}

		const fullControls: [Point, Point, Point, Point] = [
			controls[0]!,
			controls[1]!,
			controls[2]!,
			next,
		];
		commitIsoBox(fullControls);
		resetIsoBox();
	}

	/** Updates the live preview and handles Alt-drag displacement. */
	function updateIsoPointer(event: PointerEvent, point: Point): void {
		const origin = isoOrigin;
		if (!origin) return;
		const state = isoState;
		let controls = isoControls;

		if (event.altKey) {
			const previous = isoRawPointer;
			if (previous) {
				const dx = point.x - previous.x;
				const dy = point.y - previous.y;
				if (dx !== 0 || dy !== 0) {
					const shiftedOrigin = { x: origin.x + dx, y: origin.y + dy };
					isoOrigin = shiftedOrigin;
					if (controls.length > 0) {
						controls = controls.map((control) => ({
							x: control.x + dx,
							y: control.y + dy,
						}));
						isoControls = controls;
					}
					if (isoLastPoint) {
						isoLastPoint = { x: isoLastPoint.x + dx, y: isoLastPoint.y + dy };
					}
					if (isoPreviewPoint) {
						isoPreviewPoint = {
							x: isoPreviewPoint.x + dx,
							y: isoPreviewPoint.y + dy,
						};
					}
				}
			}
			isoRawPointer = { ...point };
			const activeOrigin = isoOrigin ?? origin;
			const constrained = constrainIsoBoxPoint(
				isoLastPoint ?? point,
				point,
				state,
				activeOrigin,
				controls,
			);
			const snapped = constrainIsoBoxAngle(
				constrained,
				event.shiftKey,
				state,
				activeOrigin,
				controls,
			);
			isoLastPoint = { ...snapped };
			isoPreviewPoint = { ...snapped };
			return;
		}

		isoRawPointer = { ...point };
		const constrained = constrainIsoBoxPoint(
			isoLastPoint ?? point,
			point,
			state,
			origin,
			controls,
		);
		const snapped = constrainIsoBoxAngle(
			constrained,
			event.shiftKey,
			state,
			origin,
			controls,
		);
		isoLastPoint = { ...snapped };
		isoPreviewPoint = { ...snapped };
	}

	/** Ctrl removes the last added basis point, or cancels when only the origin remains. */
	function removeLastIsoPoint(): void {
		if (!isoOrigin) return;
		if (isoControls.length === 0) {
			resetIsoBox();
			return;
		}
		const controls = isoControls.slice(0, -1);
		isoControls = controls;
		isoState = Math.max(ISO_BOX_STATE.SIDE_A, isoState - 1) as IsoBoxState;
		const anchor = controls[controls.length - 1] ?? isoOrigin;
		isoLastPoint = { ...anchor };
		isoRawPointer = { ...anchor };
		isoPreviewPoint = { ...anchor };
	}

	function appendPixelPerfectPointTo(
		path: Point[],
		x: number,
		y: number,
		removedPoints: Point[] | null = null,
	): boolean {
		const lastPoint = path[path.length - 1];
		if (lastPoint && lastPoint.x === x && lastPoint.y === y) return false;

		path.push({ x, y });
		let removed = false;

		while (path.length >= 3) {
			const length = path.length;
			const a = path[length - 3]!;
			const b = path[length - 2]!;
			const c = path[length - 1]!;

			const diagonal = Math.abs(a.x - c.x) === 1 && Math.abs(a.y - c.y) === 1;
			const bTouchesA =
				Math.abs(a.x - b.x) <= 1 &&
				Math.abs(a.y - b.y) <= 1 &&
				(a.x === b.x || a.y === b.y);
			const bTouchesC =
				Math.abs(b.x - c.x) <= 1 &&
				Math.abs(b.y - c.y) <= 1 &&
				(b.x === c.x || b.y === c.y);

			if (diagonal && bTouchesA && bTouchesC) {
				path.splice(length - 2, 1);
				removedPoints?.push(b);
				removed = true;
				continue;
			}
			break;
		}

		return removed;
	}

	function filterPixelPerfectPath(points: readonly Point[]): Point[] {
		const path: Point[] = [];
		for (const point of points) appendPixelPerfectPointTo(path, point.x, point.y);
		return path;
	}

	/**
	 * Removes redundant elbow pixels from a rasterized outline. Pixels that are
	 * part of a solid 2x2 block are kept so tiny shapes do not erode away.
	 */
	function filterPixelPerfectPointSet(points: readonly Point[]): Point[] {
		const pixels = new Map<string, Point>();
		for (const point of points) pixels.set(`${point.x},${point.y}`, point);

		const offsets = [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1],
		] as const;
		const blocks = [
			[0, 0],
			[-1, 0],
			[0, -1],
			[-1, -1],
		] as const;

		while (true) {
			const removals: string[] = [];

			for (const [key, point] of pixels) {
				let inBlock = false;
				for (const [offsetX, offsetY] of blocks) {
					const x = point.x + offsetX;
					const y = point.y + offsetY;
					if (
						pixels.has(`${x},${y}`) &&
						pixels.has(`${x + 1},${y}`) &&
						pixels.has(`${x},${y + 1}`) &&
						pixels.has(`${x + 1},${y + 1}`)
					) {
						inBlock = true;
						break;
					}
				}
				if (inBlock) continue;

				const present: { x: number; y: number }[] = [];
				for (const [offsetX, offsetY] of offsets) {
					if (pixels.has(`${point.x + offsetX},${point.y + offsetY}`)) {
						present.push({ x: offsetX, y: offsetY });
					}
				}
				if (present.length !== 2) continue;

				const first = present[0]!;
				const second = present[1]!;
				if (Math.abs(first.x - second.x) === 1 && Math.abs(first.y - second.y) === 1) {
					removals.push(key);
				}
			}

			if (removals.length === 0) break;
			for (const key of removals) pixels.delete(key);
		}

		return [...pixels.values()];
	}

	function repaintPixelPerfectStroke(session: MotionSession): void {
		if (!session.backup) return;
		session.buffer.set(session.backup);

		for (const point of session.path) {
			paintAt(session.buffer, point.x, point.y);
		}
	}

	function updatePixelPerfectStroke(session: MotionSession, point: Point): void {
		const cel = session.buffer;
		const from = session.last ?? point;
		const newPoints: Point[] = [];

		plotLine(from.x, from.y, point.x, point.y, (x, y) => {
			if (x === from.x && y === from.y) return;
			newPoints.push({ x, y });
		});

		let removed = false;
		for (const next of newPoints) {
			if (appendPixelPerfectPointTo(session.path, next.x, next.y)) removed = true;
		}

		if (removed) {
			// Rebuilding from the pre-stroke backup is the only exact way to
			// drop the removed elbow: the newly added points still have to be
			// painted, and a removed pixel's footprint may overlap neighboring
			// stamps (or their symmetry copies). Erasing the elbow alone used
			// to skip the new points, which left gaps in the stroke.
			repaintPixelPerfectStroke(session);
		} else {
			for (const next of newPoints) paintAt(cel, next.x, next.y);
		}

		session.last = point;
	}

	function pickColor(point: Point, slot: "primary" | "secondary"): void {
		const frame = editor.activeFrame;
		const layerCel = editor.activeLayer.cels[frame] ?? null;
		const value = editor.sampleAllLayers
			? compositePixel(editor.doc, frame, point.x, point.y)
			: layerCel
				? celPixelAt(layerCel, point.x, point.y)
				: undefined;
		if (value === undefined) return;
		editor.setColorFromPacked(value, slot);
	}

	function tileCellFromPoint(
		point: Point,
	): { col: number; row: number } | null {
		const layer = editor.activeTilemapLayer;
		return layer ? editor.tileCellAtPoint(layer, point.x, point.y) : null;
	}

	function paintTileCell(
		cell: { col: number; row: number },
		erase: boolean,
	): boolean {
		return erase
			? editor.eraseTilemapCell(cell.col, cell.row)
			: editor.paintTilemapCell(cell.col, cell.row);
	}

	function paintTileLine(
		from: { col: number; row: number },
		to: { col: number; row: number },
		erase: boolean,
	): boolean {
		let changed = false;
		plotLine(from.col, from.row, to.col, to.row, (x, y) => {
			if (paintTileCell({ col: x, row: y }, erase)) changed = true;
		});
		return changed;
	}

	function beginTileGesture(
		tool: ToolId,
		point: Point,
		event: PointerEvent,
	): void {
		const cell = tileCellFromPoint(point);
		if (!cell) return;

		if (tool === "tile-picker") {
			const value = editor.tilemapTileAtCell(cell.col, cell.row);
			if (value >= 0) editor.selectTile(value, "replace");
			return;
		}

		tileDrawing = true;
		tileStrokeTool = tool;
		tileStrokeLast = cell;
		tileStrokeLastFrame = editor.activeFrame;
		tileStrokeFrames = new Set([editor.activeFrame]);
		editor.pushHistory(TOOL_BY_ID[tool].label);

		const erase = tool === "tile-eraser";
		if (paintTileCell(cell, erase)) editor.refreshActiveTilemap();
	}

	/** Starts this frame's visit while the pointer stays down during playback. */
	function activateTileFrameVisit(): boolean {
		if (!tileDrawing) return false;
		const point = last;
		if (!point) return false;
		const frame = editor.activeFrame;
		if (tileStrokeLastFrame === frame) return false;
		tileStrokeLastFrame = frame;
		if (!tileStrokeFrames.has(frame)) {
			tileStrokeFrames.add(frame);
			editor.pushHistory(TOOL_BY_ID[tileStrokeTool].label);
		}
		const erase = tileStrokeTool === "tile-eraser";
		const cell = tileCellFromPoint(point);
		let changed = false;
		if (cell) {
			if (paintTileCell(cell, erase)) changed = true;
			tileStrokeLast = cell;
		} else {
			tileStrokeLast = null;
		}
		if (changed) editor.refreshActiveTilemap();
		return changed;
	}

	function updateTileGesture(point: Point): boolean {
		if (!tileDrawing) return false;
		const erase = tileStrokeTool === "tile-eraser";
		let changed = false;
		if (tileStrokeLastFrame !== editor.activeFrame) {
			changed = activateTileFrameVisit();
		}
		const cell = tileCellFromPoint(point);
		if (!cell) {
			if (changed) editor.refreshActiveTilemap();
			return changed;
		}
		const frame = editor.activeFrame;
		if (tileStrokeLast) {
			if (paintTileLine(tileStrokeLast, cell, erase)) changed = true;
		} else if (paintTileCell(cell, erase)) {
			changed = true;
		}
		tileStrokeLast = cell;
		tileStrokeLastFrame = frame;
		if (changed) editor.refreshActiveTilemap();
		return changed;
	}

	function finishTileGesture(): void {
		tileDrawing = false;
		tileStrokeLast = null;
		tileStrokeLastFrame = -1;
		tileStrokeFrames.clear();
	}

	function handleActiveFrameChange(_frame: number, layerId: string): void {
		if (drawing) {
			if (CONTINUOUS_PAINT_TOOLS.has(strokeTool)) {
				if (layerId === editor.activeLayerId) activateMotionSession(last);
				return;
			}
			if (DEFERRED_DRAG_TOOLS.has(strokeTool)) {
				switchDeferredTargetForActiveFrame();
				return;
			}
			return;
		}
		if (curvePhase !== "idle") {
			switchDeferredTargetForActiveFrame();
			return;
		}
		if (tileDrawing) {
			activateTileFrameVisit();
			return;
		}
		// A pending multi-click Isometric Box keeps its draft across frames
		// and commits to whichever frame is active when the last point lands.
		if (isoOrigin) return;
		stopSpray();
		resetTransformState();
	}

	/** Captures the pre-stroke raster when a normal tool edits a tilemap. */
	function startTilemapPixelSession(cel: Uint32Array): void {
		const layer = editor.activeTilemapLayer;
		if (!layer) return;
		if (
			tilemapPaintSession &&
			tilemapPaintSession.layerId === layer.id &&
			tilemapPaintSession.frame === editor.activeFrame
		) {
			return;
		}
		tilemapPaintSession = {
			layerId: layer.id,
			frame: editor.activeFrame,
			before: new Uint32Array(cel),
		};
	}

	/** Writes the finished raster stroke back into tiles and grid cells. */
	function commitTilemapPixelSession(): void {
		const session = tilemapPaintSession;
		if (!session) return;
		tilemapPaintSession = null;
		editor.commitTilemapPixelEdit(
			session.layerId,
			session.frame,
			session.before,
		);
	}

	function startPan(event: PointerEvent): void {
		event.preventDefault();
		panning = true;
		panOrigin = {
			x: event.clientX,
			y: event.clientY,
			panX: editor.panX,
			panY: editor.panY,
		};
		capturePointer(event);
	}

	function panBounds(): {
		minX: number;
		maxX: number;
		minY: number;
		maxY: number;
	} | null {
		const viewport = editor.viewport;
		if (viewport.w <= 0 || viewport.h <= 0) return null;

		const scale = editor.effectiveZoom;
		const width = editor.doc.width * scale;
		const height = editor.doc.height * scale;
		const radians = (editor.rotation * Math.PI) / 180;
		const cosine = Math.abs(Math.cos(radians));
		const sine = Math.abs(Math.sin(radians));
		const rotatedWidth = width * cosine + height * sine;
		const rotatedHeight = width * sine + height * cosine;
		// Keep at least one whole sprite pixel inside the stage on each axis.
		const visibleX = Math.min(scale, rotatedWidth, viewport.w);
		const visibleY = Math.min(scale, rotatedHeight, viewport.h);

		return {
			minX: visibleX - (viewport.w + rotatedWidth) / 2,
			maxX: (viewport.w + rotatedWidth) / 2 - visibleX,
			minY: visibleY - (viewport.h + rotatedHeight) / 2,
			maxY: (viewport.h + rotatedHeight) / 2 - visibleY,
		};
	}

	function clampPan(): void {
		const bounds = panBounds();
		if (!bounds) return;
		editor.panX = Math.max(bounds.minX, Math.min(bounds.maxX, editor.panX));
		editor.panY = Math.max(bounds.minY, Math.min(bounds.maxY, editor.panY));
	}

	function updatePan(event: PointerEvent): void {
		editor.panX = panOrigin.panX + (event.clientX - panOrigin.x);
		editor.panY = panOrigin.panY + (event.clientY - panOrigin.y);
		clampPan();
	}

	function zoomAtPoint(
		event: { clientX: number; clientY: number },
		direction: 1 | -1,
	): void {
		if (!stage) return;

		const oldZoom = editor.effectiveZoom;
		const nextZoom = Math.max(1, Math.min(64, oldZoom + direction));
		if (nextZoom === oldZoom) return;

		const rect = stageRect;
		if (rect.width === 0 || rect.height === 0) return;

		// Move the view to the midpoint between the pointer and the current center.
		const stageCenterX = rect.left + rect.width / 2;
		const stageCenterY = rect.top + rect.height / 2;
		editor.panX = (editor.panX + (event.clientX - stageCenterX)) / 2;
		editor.panY = (editor.panY + (event.clientY - stageCenterY)) / 2;
		editor.zoom = nextZoom;
		clampPan();
	}

	function handleWheel(event: WheelEvent): void {
		const scale =
			event.deltaMode === WheelEvent.DOM_DELTA_LINE
				? 16
				: event.deltaMode === WheelEvent.DOM_DELTA_PAGE
					? 400
					: 1;

		if (event.altKey) {
			// Alt+wheel steps the primary color through the active palette.
			if (event.deltaY === 0) return;
			event.preventDefault();
			wheelAccumulator += event.deltaY * scale;
			if (Math.abs(wheelAccumulator) < 40) return;
			const direction: 1 | -1 = wheelAccumulator < 0 ? -1 : 1;
			wheelAccumulator = 0;
			editor.stepPrimaryPaletteColor(direction);
			return;
		}

		if (event.shiftKey) {
			// Shift+wheel pans the canvas sideways; trackpads may report deltaX.
			const delta =
				(event.deltaX !== 0 ? event.deltaX : event.deltaY) * scale;
			if (delta === 0) return;
			event.preventDefault();
			editor.panX -= delta;
			clampPan();
			return;
		}

		if (event.deltaY === 0) return;
		event.preventDefault();

		wheelAccumulator += event.deltaY * scale;
		if (Math.abs(wheelAccumulator) < 40) return;

		const direction: 1 | -1 = wheelAccumulator < 0 ? 1 : -1;
		wheelAccumulator = 0;
		zoomAtPoint(event, direction);
	}

	/** Applies a freshly built mask to an existing selection: replace, add, or subtract. */
	function combineSelection(
		base: Uint8Array | null,
		mask: Uint8Array | null,
		additive: boolean,
		subtractive: boolean,
	): Uint8Array | null {
		if (additive) return unionSelectionMasks(base, mask);
		if (subtractive) return subtractSelectionMasks(base, mask);
		return mask;
	}

	function updateShapeSelection(point: Point): void {
		clearRotationPivot();
		if (!selectStart) return;
		const width = editor.doc.width;
		const height = editor.doc.height;
		const mask = shapeSelectionMask(
			editor.selectionShape,
			selectStart.x,
			selectStart.y,
			point.x,
			point.y,
			width,
			height,
		);
		editor.setSelection(
			combineSelection(selectBaseMask, mask, selectAdditive, selectSubtractive),
		);
	}

	function selectMagicWand(
		point: Point,
		additive: boolean,
		subtractive: boolean,
	): void {
		clearRotationPivot();
		const cel = editor.activeLayer.cels[editor.activeFrame] ?? null;
		if (!cel) return;
		const pixels = celToCanvas(cel, editor.doc.width, editor.doc.height);
		const mask = magicWandMask(
			pixels,
			editor.doc.width,
			editor.doc.height,
			point.x,
			point.y,
			editor.magicWandDiagonal,
		);
		editor.setSelection(
			combineSelection(editor.selection, mask, additive, subtractive),
		);
	}

	function selectByColor(
		point: Point,
		additive: boolean,
		subtractive: boolean,
	): void {
		clearRotationPivot();
		const cel = editor.activeLayer.cels[editor.activeFrame] ?? null;
		if (!cel) return;
		const pixels = celToCanvas(cel, editor.doc.width, editor.doc.height);
		const color = pixels[point.y * editor.doc.width + point.x] ?? 0;
		const mask = colorSelectionMask(pixels, color);
		editor.setSelection(
			combineSelection(editor.selection, mask, additive, subtractive),
		);
	}

	function appendLassoPoint(point: Point): void {
		const previous = lassoPoints[lassoPoints.length - 1];
		if (!previous || previous.x !== point.x || previous.y !== point.y) {
			lassoPoints.push(point);
		}
		lassoHover = point;

		const first = lassoPoints[0];
		if (
			first &&
			lassoPoints.length >= 4 &&
			Math.abs(point.x - first.x) <= 1 &&
			Math.abs(point.y - first.y) <= 1
		) {
			finishLasso();
		}
	}

	function finishLasso(): void {
		clearRotationPivot();
		const points = [...lassoPoints];
		const hover = lassoHover;
		const lastPoint = points[points.length - 1];
		if (hover && (!lastPoint || lastPoint.x !== hover.x || lastPoint.y !== hover.y)) {
			points.push(hover);
		}

		const mask = lassoSelectionMask(points, editor.doc.width, editor.doc.height);
		if (mask) {
			editor.setSelection(
				combineSelection(lassoBaseMask, mask, lassoAdditive, lassoSubtractive),
			);
		}
		resetLasso();
	}

	function resetLasso(): void {
		lassoPoints = [];
		lassoHover = null;
		lassoDragging = false;
		lassoAdditive = false;
		lassoSubtractive = false;
		lassoBaseMask = null;
		lassoLastClickTime = 0;
		lassoLastClickPoint = null;
	}

	/**
	 * Starts the Move tool gesture: the whole active cel becomes floating content
	 * without creating a visible selection first.
	 */
	function beginMoveAll(point: Point): void {
		clearRotationPivot();
		const content = editor.createFloatingCanvas();
		if (!content) return;

		movingSelection = true;
		moveStart = point;
		moveContent = content;
		moveOriginX = content.originX;
		moveOriginY = content.originY;
		moveApplied = false;
		moveExistingFloating = false;
		moveAllPixels = true;
	}

	function beginSelectionMove(point: Point): void {
		if (!editor.selection) return;
		clearRotationPivot();

		const existing = editor.floating;
		if (existing) {
			movingSelection = true;
			moveStart = point;
			moveContent = existing;
			moveOriginX = existing.originX;
			moveOriginY = existing.originY;
			moveApplied = false;
			moveExistingFloating = true;
			return;
		}

		const cel = editor.activeLayer.cels[editor.activeFrame] ?? null;
		if (!cel) return;

		const content = editor.createFloatingSelection();
		if (!content) return;

		movingSelection = true;
		moveStart = point;
		moveContent = content;
		moveOriginX = content.originX;
		moveOriginY = content.originY;
		moveApplied = false;
		moveExistingFloating = false;
	}

	function updateSelectionMove(point: Point): void {
		if (!moveStart || !moveContent) return;
		const dx = point.x - moveStart.x;
		const dy = point.y - moveStart.y;
		if (dx === 0 && dy === 0 && !moveApplied) return;

		const targetX = moveOriginX + dx;
		const targetY = moveOriginY + dy;

		if (!moveApplied) {
			if (moveExistingFloating) {
				editor.moveFloatingSelection(targetX, targetY);
			} else {
				editor.beginFloatingMove(
					moveContent,
					targetX,
					targetY,
					moveAllPixels ? "Move pixels" : "Move selection",
				);
			}
			moveApplied = true;
			return;
		}

		editor.moveFloatingSelection(targetX, targetY);
	}

	function finishSelectionMove(): void {
		// A lifted selection is applied when the drag ends. An existing floating
		// paste stays floating until the user deselects it.
		if (moveApplied && !moveExistingFloating) {
			editor.commitFloatingSelection();
		}
		// The Move tool drags the whole cel, so it never leaves a marquee behind.
		if (moveAllPixels) editor.clearSelection();
		movingSelection = false;
		moveStart = null;
		moveContent = null;
		moveApplied = false;
		moveExistingFloating = false;
		moveAllPixels = false;
	}

	/** Bounds of the current selection or floating content, or null. */
	function currentSelectionBounds(): {
		x: number;
		y: number;
		width: number;
		height: number;
	} | null {
		if (editor.floating) {
			return {
				x: editor.floating.originX,
				y: editor.floating.originY,
				width: editor.floating.width,
				height: editor.floating.height,
			};
		}
		return selectionBounds(editor.selection, editor.doc.width, editor.doc.height);
	}

	/** Handle positions for the current selection box, or null without one. */
	function transformBoxInfo(): {
		corners: { id: TransformHandle; x: number; y: number }[];
		edges: { id: TransformHandle; x: number; y: number }[];
		polygon: { x: number; y: number }[];
	} | null {
		const source = transformSource;
		const bounds = source
			? { x: source.x, y: source.y, w: source.width, h: source.height }
			: (() => {
					const b = currentSelectionBounds();
					return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null;
				})();
		if (!bounds) return null;

		const active = transformActive && source;
		const pivotX = active ? transformPivotX : bounds.x + bounds.w / 2;
		const pivotY = active ? transformPivotY : bounds.y + bounds.h / 2;
		const scaleX = active ? transformScaleX : 1;
		const scaleY = active ? transformScaleY : 1;
		const angle = active ? transformAngle : 0;
		const skewX = active ? transformSkewX : 0;
		const skewY = active ? transformSkewY : 0;

		const halfWidth = bounds.w / 2;
		const halfHeight = bounds.h / 2;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const map = (localX: number, localY: number) => {
			const scaledX = localX * scaleX;
			const scaledY = localY * scaleY;
			const kx = scaledX + skewX * scaledY;
			const ky = scaledY + skewY * scaledX;
			return {
				x: pivotX + kx * cos - ky * sin,
				y: pivotY + kx * sin + ky * cos,
			};
		};

		const nw = map(-halfWidth, -halfHeight);
		const ne = map(halfWidth, -halfHeight);
		const se = map(halfWidth, halfHeight);
		const sw = map(-halfWidth, halfHeight);
		const mid = (
			a: { x: number; y: number },
			b: { x: number; y: number },
		) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
		const n = mid(nw, ne);
		const e = mid(ne, se);
		const s = mid(se, sw);
		const w = mid(sw, nw);

		return {
			corners: [
				{ id: "nw", x: nw.x, y: nw.y },
				{ id: "ne", x: ne.x, y: ne.y },
				{ id: "se", x: se.x, y: se.y },
				{ id: "sw", x: sw.x, y: sw.y },
			],
			edges: [
				{ id: "n", x: n.x, y: n.y },
				{ id: "e", x: e.x, y: e.y },
				{ id: "s", x: s.x, y: s.y },
				{ id: "w", x: w.x, y: w.y },
			],
			polygon: [nw, ne, se, sw],
		};
	}

	interface TransformHandlePoint {
		id: TransformHandle;
		x: number;
		y: number;
	}

	/**
	 * Shrinks or drops crowded handles so dashed square controls never overlap
	 * at small selection sizes or low zoom levels. Values are in CSS pixels.
	 */
	function layoutTransformHandles(
		info: { corners: TransformHandlePoint[]; edges: TransformHandlePoint[] },
		cssZoom: number,
	): { handles: TransformHandlePoint[]; half: number } {
		const BASE_HALF = 4.25;
		const MIN_HALF = 1.25;
		const GAP = 1;
		const safeZoom = Math.max(cssZoom, 0.0001);
		const all = [...info.corners, ...info.edges];
		if (all.length === 0) return { handles: [], half: BASE_HALF };

		const fitHalf = (handles: TransformHandlePoint[], gap: number): number => {
			if (handles.length < 2) return BASE_HALF;
			let minSeparation = Infinity;
			for (let i = 0; i < handles.length; i++) {
				for (let j = i + 1; j < handles.length; j++) {
					const a = handles[i]!;
					const b = handles[j]!;
					const separation =
						Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * safeZoom;
					if (separation < minSeparation) minSeparation = separation;
				}
			}
			return Math.min(BASE_HALF, (minSeparation - gap) / 2);
		};

		const allFit = fitHalf(all, GAP);
		if (allFit >= MIN_HALF) return { handles: all, half: allFit };

		const cornerFit = fitHalf(info.corners, GAP);
		if (cornerFit >= MIN_HALF) return { handles: info.corners, half: cornerFit };

		const chosen: TransformHandlePoint[] = [];
		for (const corner of info.corners) {
			const fits = chosen.every((other) => {
				const separation =
					Math.max(Math.abs(corner.x - other.x), Math.abs(corner.y - other.y)) *
					safeZoom;
				return separation >= MIN_HALF * 2 + GAP;
			});
			if (fits) chosen.push(corner);
		}
		if (chosen.length === 0) chosen.push(info.corners[0]!);
		return { handles: chosen, half: fitHalf(chosen, GAP) };
	}

	/**
	 * Handle hit-testing follows Aseprite/Pixelorama: the square handles scale,
	 * while the area just outside each handle shears edge handles or rotates
	 * corner handles.
	 */
	function handleAtPoint(point: Point): TransformHandle | null {
		const info = transformBoxInfo();
		if (!info) return null;
		if (
			rotationPivot &&
			Math.hypot(point.x - rotationPivot.x, point.y - rotationPivot.y) * zoom <= 10
		) {
			return "pivot";
		}
		const layout = layoutTransformHandles(info, zoom);
		const innerRadius = 9 / zoom;
		const outerRadius = 24 / zoom;
		let closest: { id: TransformHandle; distance: number } | null = null;
		for (const handle of layout.handles) {
			const distance = Math.hypot(handle.x - point.x, handle.y - point.y);
			if (!closest || distance < closest.distance) {
				closest = { id: handle.id, distance };
			}
		}
		if (!closest || closest.distance > outerRadius) return null;
		if (closest.distance <= innerRadius) return closest.id;
		if (pointInPolygon(info.polygon, point)) return null;
		switch (closest.id) {
			case "nw":
			case "ne":
			case "se":
			case "sw":
				return "rotate";
			case "n":
				return "skew-x-n";
			case "s":
				return "skew-x-s";
			case "w":
				return "skew-y-w";
			case "e":
				return "skew-y-e";
			default:
				return null;
		}
	}

	function pointInPolygon(
		polygon: { x: number; y: number }[],
		point: Point,
	): boolean {
		let inside = false;
		for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
			const a = polygon[i]!;
			const b = polygon[j]!;
			if (
				a.y > point.y !== b.y > point.y &&
				point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
			) {
				inside = !inside;
			}
		}
		return inside;
	}

	function transformHandleDir(handle: TransformHandle): { x: number; y: number } {
		switch (handle) {
			case "nw":
				return { x: -1, y: -1 };
			case "n":
				return { x: 0, y: -1 };
			case "ne":
				return { x: 1, y: -1 };
			case "e":
				return { x: 1, y: 0 };
			case "se":
				return { x: 1, y: 1 };
			case "s":
				return { x: 0, y: 1 };
			case "sw":
				return { x: -1, y: 1 };
			case "w":
				return { x: -1, y: 0 };
			default:
				return { x: 0, y: 0 };
		}
	}

	function handleCursor(handle: TransformHandle): string {
		switch (handle) {
			case "nw":
			case "se":
				return "cursor-nwse-resize";
			case "ne":
			case "sw":
				return "cursor-nesw-resize";
			case "n":
			case "s":
				return "cursor-ns-resize";
			case "e":
			case "w":
				return "cursor-ew-resize";
			case "rotate":
				return "selection-cursor-rotate";
			case "skew-x-n":
			case "skew-x-s":
				return "selection-cursor-skew-x";
			case "skew-y-w":
			case "skew-y-e":
				return "selection-cursor-skew-y";
			case "pivot":
				return "cursor-grab";
			default:
				return "cursor-move";
		}
	}

	/** Keeps the scale magnitude at least one document pixel per axis. */
	function clampTransformScale(value: number, halfExtent: number): number {
		const minimum = 1 / (2 * halfExtent);
		if (value >= 0) return Math.max(value, minimum);
		return Math.min(value, -minimum);
	}

	function clampTransformSkew(value: number): number {
		return Math.max(-2, Math.min(2, value));
	}

	function recomputeTransform(): void {
		const source = transformSource;
		if (!source || !editor.floating) return;
		const result = transformSelection(
			{
				pixels: source.pixels,
				mask: source.mask,
				width: source.width,
				height: source.height,
			},
			{
				scaleX: transformScaleX,
				scaleY: transformScaleY,
				skewX: transformSkewX,
				skewY: transformSkewY,
				angle: transformAngle,
			},
		);
		const originX = Math.round(transformPivotX - result.width / 2);
		const originY = Math.round(transformPivotY - result.height / 2);
		editor.setFloatingTransform(
			editor.floating,
			result.pixels,
			result.mask,
			originX,
			originY,
			result.width,
			result.height,
		);
	}

	function beginSelectionTransform(handle: TransformHandle, point: Point): void {
		let source: TransformSource;
		if (editor.floating) {
			const floating = editor.floating;
			source = {
				pixels: new Uint32Array(floating.pixels),
				mask: new Uint8Array(floating.mask),
				width: floating.width,
				height: floating.height,
				x: floating.originX,
				y: floating.originY,
			};
		} else {
			const floating = editor.beginFloatingTransform();
			if (!floating) return;
			source = {
				pixels: new Uint32Array(floating.pixels),
				mask: new Uint8Array(floating.mask),
				width: floating.width,
				height: floating.height,
				x: floating.originX,
				y: floating.originY,
			};
		}

		transformSource = source;
		transformPivotX = source.x + source.width / 2;
		transformPivotY = source.y + source.height / 2;
		if (handle === "rotate") {
			if (!rotationPivot || !rotationPivotMoved) {
				rotationPivot = {
					x: source.x + source.width / 2,
					y: source.y + source.height / 2,
				};
			}
		} else {
			clearRotationPivot();
		}
		transformScaleX = 1;
		transformScaleY = 1;
		transformAngle = 0;
		transformSkewX = 0;
		transformSkewY = 0;
		transformStartScaleX = 1;
		transformStartScaleY = 1;
		transformStartAngle = 0;
		transformStartSkewX = 0;
		transformStartSkewY = 0;
		transformHandle = handle;
		transformDragStart = point;
		transformActive = true;
		editor.selectionTransformActive = true;
		hoveredHandle = handle;
	}

	function updateTransform(point: Point, event: PointerEvent): void {
		if (!transformActive || !transformHandle || !transformSource || !transformDragStart) {
			return;
		}
		const source = transformSource;
		const halfWidth = source.width / 2;
		const halfHeight = source.height / 2;
		const cos = Math.cos(transformAngle);
		const sin = Math.sin(transformAngle);

		// Pointer positions in the unrotated (local) frame around the pivot.
		const unrotate = (p: Point) => {
			const dx = p.x - transformPivotX;
			const dy = p.y - transformPivotY;
			return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
		};
		const current = unrotate(point);
		const start = unrotate(transformDragStart);
		const deltaX = current.x - start.x;
		const deltaY = current.y - start.y;

		const ctrl = event.ctrlKey || event.metaKey;
		const shift = event.shiftKey;
		const centered = event.altKey;

		if (transformHandle === "rotate") {
			const pivot = rotationPivot ?? {
				x: source.x + halfWidth,
				y: source.y + halfHeight,
			};
			const startAngle = Math.atan2(
				transformDragStart.y - pivot.y,
				transformDragStart.x - pivot.x,
			);
			const currentAngle = Math.atan2(point.y - pivot.y, point.x - pivot.x);
			let next = transformStartAngle + (currentAngle - startAngle);
			if (shift) next = Math.round(next / (Math.PI / 12)) * (Math.PI / 12);
			transformAngle = next;
			const centerX = source.x + halfWidth;
			const centerY = source.y + halfHeight;
			const dx = centerX - pivot.x;
			const dy = centerY - pivot.y;
			const nextCos = Math.cos(next);
			const nextSin = Math.sin(next);
			transformPivotX = pivot.x + dx * nextCos - dy * nextSin;
			transformPivotY = pivot.y + dx * nextSin + dy * nextCos;
			recomputeTransform();
			return;
		}

		if (transformHandle === "skew-x-n" || transformHandle === "skew-x-s") {
			const dirY = transformHandle === "skew-x-n" ? -1 : 1;
			const baseY = dirY * halfHeight * transformScaleY;
			transformSkewX = clampTransformSkew(
				transformStartSkewX + deltaX / (baseY || 1),
			);
			transformSkewY = transformStartSkewY;
			recomputeTransform();
			return;
		}

		if (transformHandle === "skew-y-w" || transformHandle === "skew-y-e") {
			const dirX = transformHandle === "skew-y-e" ? 1 : -1;
			const baseX = dirX * halfWidth * transformScaleX;
			transformSkewY = clampTransformSkew(
				transformStartSkewY + deltaY / (baseX || 1),
			);
			transformSkewX = transformStartSkewX;
			recomputeTransform();
			return;
		}

		const dir = transformHandleDir(transformHandle);

		if (ctrl && dir.x !== 0 && dir.y !== 0) {
			const baseX = dir.x * halfWidth * transformScaleX;
			const baseY = dir.y * halfHeight * transformScaleY;
			transformSkewX = clampTransformSkew(
				transformStartSkewX + deltaX / (baseY || 1),
			);
			transformSkewY = clampTransformSkew(
				transformStartSkewY + deltaY / (baseX || 1),
			);
			recomputeTransform();
			return;
		}

		let scaleX = transformStartScaleX;
		let scaleY = transformStartScaleY;
		const xExtent = centered ? halfWidth : source.width;
		const yExtent = centered ? halfHeight : source.height;
		if (dir.x !== 0) scaleX = transformStartScaleX + deltaX / (dir.x * xExtent);
		if (dir.y !== 0) scaleY = transformStartScaleY + deltaY / (dir.y * yExtent);
		if (shift && dir.x !== 0 && dir.y !== 0) {
			const factor = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
			scaleX = Math.sign(scaleX) * factor;
			scaleY = Math.sign(scaleY) * factor;
		}
		transformScaleX = clampTransformScale(scaleX, halfWidth);
		transformScaleY = clampTransformScale(scaleY, halfHeight);
		const centerX = source.x + halfWidth;
		const centerY = source.y + halfHeight;
		// Default scaling keeps the opposite edge/corner fixed and moves the
		// center; Alt scales symmetrically around the center like before.
		transformPivotX =
			!centered && dir.x !== 0
				? centerX + dir.x * halfWidth * (transformScaleX - 1)
				: centerX;
		transformPivotY =
			!centered && dir.y !== 0
				? centerY + dir.y * halfHeight * (transformScaleY - 1)
				: centerY;
		recomputeTransform();
	}

	function finishSelectionTransform(): void {
		if (!transformActive) return;
		transformActive = false;
		editor.selectionTransformActive = false;
		transformHandle = null;
		transformDragStart = null;
		transformSource = null;
		hoveredHandle = null;
		editor.commitFloatingSelection();
	}

	function beginRotationPivotDrag(point: Point): void {
		if (!rotationPivot) return;
		draggingRotationPivot = true;
		rotationPivotMoved = true;
		rotationPivotDragOffsetX = point.x - rotationPivot.x;
		rotationPivotDragOffsetY = point.y - rotationPivot.y;
		hoveredHandle = "pivot";
	}

	function updateRotationPivotDrag(event: PointerEvent): void {
		if (!draggingRotationPivot || !rotationPivot) return;
		const point = documentPointFromEvent(event);
		if (!point) return;
		const x = Math.max(
			0,
			Math.min(editor.doc.width, point.x - rotationPivotDragOffsetX),
		);
		const y = Math.max(
			0,
			Math.min(editor.doc.height, point.y - rotationPivotDragOffsetY),
		);
		rotationPivot = { x, y };
	}

	function finishRotationPivotDrag(
		event: PointerEvent,
		target: HTMLElement | undefined = canvas,
	): void {
		if (!draggingRotationPivot) return;
		draggingRotationPivot = false;
		releasePointer(event, target);
	}

	function clearRotationPivot(): void {
		rotationPivot = null;
		rotationPivotMoved = false;
		draggingRotationPivot = false;
	}

	/** Clears the transform bookkeeping without committing the floating content. */
	function resetTransformState(): void {
		transformActive = false;
		editor.selectionTransformActive = false;
		transformHandle = null;
		transformDragStart = null;
		transformSource = null;
		hoveredHandle = null;
		hoveringSelection = false;
		clearRotationPivot();
	}

	function capturePointer(
		event: PointerEvent,
		target: HTMLElement | undefined = canvas,
	): void {
		try {
			target?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events may not own a capture target.
		}
	}

	function releasePointer(
		event: PointerEvent,
		target: HTMLElement | undefined = canvas,
	): void {
		if (target?.hasPointerCapture(event.pointerId)) {
			target.releasePointerCapture(event.pointerId);
		}
	}

	function drawFloatingPixels(
		context: CanvasRenderingContext2D,
		floating: FloatingSelection,
		scaleX: number,
		scaleY: number,
	): void {
		if (!floatingCanvas) floatingCanvas = document.createElement("canvas");
		drawPixels(
			floatingCanvas,
			floating.pixels,
			Math.max(1, floating.width),
			Math.max(1, floating.height),
		);

		context.save();
		context.globalAlpha = 0.5;
		context.imageSmoothingEnabled = false;
		context.drawImage(
			floatingCanvas,
			floating.originX * scaleX,
			floating.originY * scaleY,
			floating.width * scaleX,
			floating.height * scaleY,
		);
		context.restore();
	}

	/** Strokes the current path as slow marching black-and-white ants. */
	function strokeMarchingAnts(
		context: CanvasRenderingContext2D,
		lineWidth: number,
		dpr: number,
	): void {
		const dash = 4 * dpr;
		const offset = (marchingAntsPhase % MARCHING_ANTS_PERIOD) * dpr;
		context.save();
		context.lineWidth = lineWidth;
		context.lineCap = "butt";
		context.setLineDash([dash, dash]);
		context.strokeStyle = "rgba(0, 0, 0, 0.92)";
		context.lineDashOffset = -offset;
		context.stroke();
		context.strokeStyle = "rgba(255, 255, 255, 0.98)";
		context.lineDashOffset = dash - offset;
		context.stroke();
		context.restore();
	}

	function drawTransformBox(
		context: CanvasRenderingContext2D,
		info: NonNullable<ReturnType<typeof transformBoxInfo>>,
		hovered: TransformHandle | null,
		scaleX: number,
		scaleY: number,
		dpr: number,
	): void {
		const lineWidth = Math.max(1, dpr);
		const layout = layoutTransformHandles(info, scaleX / dpr);
		const handleHalf = layout.half * dpr;

		// While dragging a transform, show the box outline because the pixel
		// selection outline is hidden. Otherwise the marching-ants selection
		// boundary is enough and avoids an extra rectangle around irregular selections.
		if (transformActive) {
			context.beginPath();
			const first = info.polygon[0]!;
			context.moveTo(first.x * scaleX, first.y * scaleY);
			for (let i = 1; i < info.polygon.length; i++) {
				const point = info.polygon[i]!;
				context.lineTo(point.x * scaleX, point.y * scaleY);
			}
			context.closePath();
			strokeMarchingAnts(context, lineWidth, dpr);
		}

		const drawSquare = (point: TransformHandlePoint, id: TransformHandle): void => {
			const x = point.x * scaleX;
			const y = point.y * scaleY;
			const active = hovered === id;
			context.beginPath();
			context.rect(x - handleHalf, y - handleHalf, handleHalf * 2, handleHalf * 2);
			context.fillStyle = active ? "#3b82f6" : "rgba(255, 255, 255, 0.95)";
			context.fill();
			context.lineWidth = lineWidth;
			context.strokeStyle = "rgba(0, 0, 0, 0.85)";
			context.stroke();
		};

		for (const handle of layout.handles) drawSquare(handle, handle.id);

		if (rotationPivot) {
			const px = rotationPivot.x * scaleX;
			const py = rotationPivot.y * scaleY;
			const active = hovered === "pivot" || draggingRotationPivot;
			const arm = 10 * dpr;
			context.save();
			context.setLineDash([]);
			context.beginPath();
			context.moveTo(px - arm, py);
			context.lineTo(px + arm, py);
			context.moveTo(px, py - arm);
			context.lineTo(px, py + arm);
			context.lineWidth = Math.max(2, 2 * dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.8)";
			context.stroke();
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "rgba(255, 255, 255, 0.95)";
			context.stroke();
			context.beginPath();
			context.arc(px, py, 4.5 * dpr, 0, Math.PI * 2);
			context.fillStyle = active ? "#3b82f6" : "rgba(255, 255, 255, 0.95)";
			context.fill();
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.85)";
			context.stroke();
			context.restore();
		}
	}

	function drawSliceOverlay(
		context: CanvasRenderingContext2D,
		slice: Slice,
		geometry: SliceGeometry,
		rect: SliceRectState,
		selected: boolean,
		invalid: boolean,
		showHandles: boolean,
		simple: boolean,
		scaleX: number,
		scaleY: number,
		dpr: number,
	): void {
		const baseColor = invalid ? "#ef4444" : sliceColor(slice);
		const strokeColor = invalid ? "#ef4444" : sliceColorWithAlpha(slice, 1);
		const fillColor = invalid
			? `rgba(239, 68, 68, ${selected ? 0.16 : 0.08})`
			: sliceColorWithAlpha(slice, selected ? 0.16 : 0.08);
		const rx = rect.x * scaleX;
		const ry = rect.y * scaleY;
		const rw = rect.width * scaleX;
		const rh = rect.height * scaleY;
		if (rw <= 0 || rh <= 0) return;

		if (simple) {
			// Outside the Slice tool, slices are quiet colored outlines unless
			// the user turns on View -> Show slices.
			context.save();
			context.lineWidth = Math.max(1, dpr);
			context.setLineDash([]);
			context.strokeStyle = strokeColor;
			context.strokeRect(rx, ry, rw, rh);
			context.restore();
			return;
		}

		context.save();
		context.fillStyle = fillColor;
		context.fillRect(rx, ry, rw, rh);

		const borderWidth = (selected ? 2.5 : 1.5) * dpr;
		context.lineWidth = borderWidth + 1.5 * dpr;
		context.setLineDash([]);
		context.strokeStyle = "rgba(0, 0, 0, 0.55)";
		context.strokeRect(rx, ry, rw, rh);
		context.lineWidth = borderWidth;
		context.strokeStyle = strokeColor;
		context.setLineDash(selected ? [] : [4 * dpr, 3 * dpr]);
		context.strokeRect(rx, ry, rw, rh);
		context.setLineDash([]);

		if (geometry.nineSlice) {
			const { left, top, right, bottom } = geometry.nineSlice;
			const verticals: number[] = [];
			const horizontals: number[] = [];
			if (left > 0) verticals.push(rect.x + Math.min(left, rect.width));
			if (right > 0) {
				verticals.push(
					rect.x + Math.max(0, rect.width - Math.min(right, rect.width)),
				);
			}
			if (top > 0) horizontals.push(rect.y + Math.min(top, rect.height));
			if (bottom > 0) {
				horizontals.push(
					rect.y + Math.max(0, rect.height - Math.min(bottom, rect.height)),
				);
			}
			context.beginPath();
			for (const lineX of verticals) {
				context.moveTo(lineX * scaleX, ry);
				context.lineTo(lineX * scaleX, ry + rh);
			}
			for (const lineY of horizontals) {
				context.moveTo(rx, lineY * scaleY);
				context.lineTo(rx + rw, lineY * scaleY);
			}
			context.lineWidth = Math.max(1, dpr);
			context.setLineDash([3 * dpr, 3 * dpr]);
			context.strokeStyle = sliceColorWithAlpha(slice, 0.85);
			context.stroke();
			context.setLineDash([]);
		}

		if (geometry.pivot) {
			const px = (rect.x + geometry.pivot.x) * scaleX;
			const py = (rect.y + geometry.pivot.y) * scaleY;
			const arm = 4 * dpr;
			context.beginPath();
			context.moveTo(px - arm, py);
			context.lineTo(px + arm, py);
			context.moveTo(px, py - arm);
			context.lineTo(px, py + arm);
			context.lineWidth = Math.max(1.5, 2 * dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.8)";
			context.stroke();
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "#ffffff";
			context.stroke();
			context.beginPath();
			context.arc(px, py, 2.5 * dpr, 0, Math.PI * 2);
			context.fillStyle = baseColor;
			context.fill();
			context.strokeStyle = "rgba(0,0,0,0.8)";
			context.lineWidth = Math.max(1, dpr);
			context.stroke();
		}

		if (selected) {
			const fontSize = Math.max(10, Math.round(10 * dpr));
			context.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
			context.textBaseline = "middle";
			const label = slice.name || "Slice";
			const metrics = context.measureText(label);
			const padX = 4 * dpr;
			const labelHeight = fontSize + 4 * dpr;
			const labelWidth = metrics.width + padX * 2;
			let lx = rx;
			let ly = ry - labelHeight - dpr;
			if (ly < 0) ly = ry + dpr;
			context.fillStyle = "rgba(0, 0, 0, 0.72)";
			context.fillRect(lx, ly, labelWidth, labelHeight);
			context.fillStyle = "#ffffff";
			context.fillText(label, lx + padX, ly + labelHeight / 2);
		}

		if (showHandles) {
			const half = 4 * dpr;
			const size = half * 2;
			for (const entry of sliceHandlePositions(rect)) {
				const hx = entry.x * scaleX;
				const hy = entry.y * scaleY;
				context.fillStyle = "#ffffff";
				context.fillRect(hx - half, hy - half, size, size);
				context.lineWidth = Math.max(1, dpr);
				context.strokeStyle = "rgba(0, 0, 0, 0.85)";
				context.strokeRect(hx - half, hy - half, size, size);
			}
		}

		context.restore();
	}

	function drawSlicesOverlay(
		context: CanvasRenderingContext2D,
		scaleX: number,
		scaleY: number,
		dpr: number,
		docWidth: number,
		docHeight: number,
	): void {
		const sliceToolActive = editor.tool === "slice";
		if (!sliceToolActive && !editor.showSlices) return;
		const simple = !sliceToolActive;
		const slices = editor.doc.slices ?? [];
		const activeId = sliceToolActive ? editor.activeSliceId : null;
		const drag = sliceToolActive ? sliceDrag : null;
		const dragId = drag && drag.mode !== "create" ? drag.id : null;

		const drawExisting = (slice: Slice) => {
			const selected =
				sliceToolActive && (slice.id === activeId || slice.id === dragId);
			const geometry = sliceGeometryAt(slice, editor.activeFrame);
			const rect =
				drag && drag.mode !== "create" && drag.id === slice.id
					? drag.bounds
					: {
							x: geometry.x,
							y: geometry.y,
							width: geometry.width,
							height: geometry.height,
						};
			drawSliceOverlay(
				context,
				slice,
				geometry,
				rect,
				selected,
				false,
				selected && drag?.mode !== "create",
				simple,
				scaleX,
				scaleY,
				dpr,
			);
		};

		for (const slice of slices) {
			if (slice.id === activeId || slice.id === dragId) continue;
			drawExisting(slice);
		}
		for (const slice of slices) {
			if (slice.id !== activeId && slice.id !== dragId) continue;
			drawExisting(slice);
		}

		if (
			sliceToolActive &&
			drag &&
			drag.mode === "create" &&
			(drag.start.x !== drag.current.x || drag.start.y !== drag.current.y)
		) {
			const rect = sliceRectFromPoints(drag.start, drag.current);
			const invalid =
				validateSliceRect(slices, rect, docWidth, docHeight) !== null;
			const preview: Slice = {
				id: "__slice-preview__",
				name: nextSliceName(editor.slices),
				...rect,
			};
			drawSliceOverlay(
				context,
				preview,
				{ ...rect },
				rect,
				true,
				invalid,
				false,
				false,
				scaleX,
				scaleY,
				dpr,
			);
		}
	}

	function drawCropOverlay(
		context: CanvasRenderingContext2D,
		scaleX: number,
		scaleY: number,
		dpr: number,
	): void {
		if (editor.tool !== "crop") return;
		const rect = editor.cropRect;
		if (!rect || rect.width <= 0 || rect.height <= 0) return;
		const rx = rect.x * scaleX;
		const ry = rect.y * scaleY;
		const rw = rect.width * scaleX;
		const rh = rect.height * scaleY;

		context.save();

		// Dim everything outside the crop rectangle so the kept area stands out.
		context.beginPath();
		context.rect(0, 0, context.canvas.width, context.canvas.height);
		context.rect(rx, ry, rw, rh);
		context.fillStyle = "rgba(0, 0, 0, 0.38)";
		context.fill("evenodd");

		// Rule-of-thirds grid inside the crop rectangle.
		const thirdX1 = rx + rw / 3;
		const thirdX2 = rx + (rw * 2) / 3;
		const thirdY1 = ry + rh / 3;
		const thirdY2 = ry + (rh * 2) / 3;
		context.beginPath();
		context.moveTo(thirdX1, ry);
		context.lineTo(thirdX1, ry + rh);
		context.moveTo(thirdX2, ry);
		context.lineTo(thirdX2, ry + rh);
		context.moveTo(rx, thirdY1);
		context.lineTo(rx + rw, thirdY1);
		context.moveTo(rx, thirdY2);
		context.lineTo(rx + rw, thirdY2);
		context.setLineDash([]);
		context.lineWidth = Math.max(2, dpr * 2);
		context.strokeStyle = "rgba(0, 0, 0, 0.55)";
		context.stroke();
		context.lineWidth = Math.max(1, dpr);
		context.strokeStyle = "rgba(255, 255, 255, 0.85)";
		context.setLineDash([4 * dpr, 4 * dpr]);
		context.stroke();
		context.setLineDash([]);

		// High-contrast border around the crop area.
		context.lineWidth = Math.max(2, dpr * 2.5);
		context.strokeStyle = "rgba(0, 0, 0, 0.72)";
		context.strokeRect(rx, ry, rw, rh);
		context.lineWidth = Math.max(1, dpr * 1.5);
		context.strokeStyle = "#ffffff";
		context.strokeRect(rx, ry, rw, rh);

		// Eight resize handles matching the Slice tool geometry.
		const half = 3.5 * dpr;
		const size = half * 2;
		for (const entry of sliceHandlePositions(rect)) {
			const hx = entry.x * scaleX;
			const hy = entry.y * scaleY;
			context.fillStyle = "#ffffff";
			context.fillRect(hx - half, hy - half, size, size);
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.85)";
			context.strokeRect(hx - half, hy - half, size, size);
		}

		context.restore();
	}

	/** White pixel outline, crosshair basis handles, and live measurement for the box tool. */
	function drawIsoBoxOverlay(
		context: CanvasRenderingContext2D,
		preview: IsoBoxOverlayPreview | null,
		scaleX: number,
		scaleY: number,
		dpr: number,
	): void {
		if (!preview) return;

		context.save();
		const unit = (scaleX + scaleY) / 2;

		// High-contrast pixel preview, matching Pixelorama's white outline.
		const shadowPad = Math.max(0.75, Math.min(2.5 * dpr, unit * 0.1));
		context.fillStyle = "rgba(0, 0, 0, 0.55)";
		for (const point of preview.edges) {
			context.fillRect(
				point.x * scaleX - shadowPad,
				point.y * scaleY - shadowPad,
				scaleX + shadowPad * 2,
				scaleY + shadowPad * 2,
			);
		}
		context.fillStyle = "rgba(255, 255, 255, 0.95)";
		for (const point of preview.edges) {
			context.fillRect(point.x * scaleX, point.y * scaleY, scaleX + 0.35, scaleY + 0.35);
		}

		context.lineCap = "round";
		if (preview.measure) {
			const { from, to, label } = preview.measure;
			const fx = (from.x + 0.5) * scaleX;
			const fy = (from.y + 0.5) * scaleY;
			const tx = (to.x + 0.5) * scaleX;
			const ty = (to.y + 0.5) * scaleY;
			const dx = tx - fx;
			const dy = ty - fy;
			const length = Math.hypot(dx, dy);
			const nx = length > 0.001 ? (-dy / length) * 6 * dpr : 0;
			const ny = length > 0.001 ? (dx / length) * 6 * dpr : -6 * dpr;

			context.beginPath();
			context.moveTo(fx + nx, fy + ny);
			context.lineTo(tx + nx, ty + ny);
			context.moveTo(fx, fy);
			context.lineTo(fx + nx, fy + ny);
			context.moveTo(tx, ty);
			context.lineTo(tx + nx, ty + ny);
			context.lineWidth = Math.max(2.5, 2.5 * dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.65)";
			context.stroke();
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "rgba(255, 255, 255, 0.95)";
			context.stroke();

			const fontSize = Math.max(10, Math.round(11 * dpr));
			context.font = `600 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
			context.textBaseline = "middle";
			const textWidth = context.measureText(label).width;
			const padX = 5 * dpr;
			const padY = 3 * dpr;
			const badgeW = textWidth + padX * 2;
			const badgeH = fontSize + padY * 2;
			let bx = (fx + tx) / 2 + nx * 1.5 - badgeW / 2;
			let by = (fy + ty) / 2 + ny * 1.5 - badgeH - 3 * dpr;
			bx = Math.max(2 * dpr, Math.min(context.canvas.width - badgeW - 2 * dpr, bx));
			by = Math.max(2 * dpr, Math.min(context.canvas.height - badgeH - 2 * dpr, by));
			context.fillStyle = "rgba(17, 24, 39, 0.88)";
			context.fillRect(bx, by, badgeW, badgeH);
			context.fillStyle = "rgba(255, 255, 255, 0.96)";
			context.fillText(label, bx + padX, by + badgeH / 2);
		}

		for (const point of preview.handles) {
			const cx = (point.x + 0.5) * scaleX;
			const cy = (point.y + 0.5) * scaleY;
			const radius = Math.max(4 * dpr, Math.min(9 * dpr, unit * 0.36));
			context.beginPath();
			context.moveTo(cx - radius, cy);
			context.lineTo(cx + radius, cy);
			context.moveTo(cx, cy - radius);
			context.lineTo(cx, cy + radius);
			context.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
			context.lineWidth = Math.max(2.5, 2.5 * dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.7)";
			context.stroke();
			context.lineWidth = Math.max(1, 1.2 * dpr);
			context.strokeStyle = "rgba(255, 255, 255, 0.98)";
			context.stroke();
			context.beginPath();
			context.arc(cx, cy, Math.max(1, 1.4 * dpr), 0, Math.PI * 2);
			context.fillStyle = "rgba(255, 255, 255, 0.98)";
			context.fill();
		}

		context.restore();
	}

	function drawOverlay(
		context: CanvasRenderingContext2D,
		selection: Uint8Array | null,
		floating: FloatingSelection | null,
		lasso: Point[],
		hover: Point | null,
		docWidth: number,
		docHeight: number,
		isoPreview: IsoBoxOverlayPreview | null = null,
		pad: { left: number; top: number; right: number; bottom: number } = {
			left: 0,
			top: 0,
			right: 0,
			bottom: 0,
		},
	): void {
		const totalWidth = docWidth + pad.left + pad.right;
		const totalHeight = docHeight + pad.top + pad.bottom;
		const scaleX = context.canvas.width / totalWidth;
		const scaleY = context.canvas.height / totalHeight;
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const lineWidth = Math.max(2, dpr * 1.5);

		context.save();
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, context.canvas.width, context.canvas.height);
		context.translate(pad.left * scaleX, pad.top * scaleY);
		context.lineJoin = "round";
		context.lineCap = "butt";

		if (floating) drawFloatingPixels(context, floating, scaleX, scaleY);

		if (selection && !transformActive) {
			// Trace horizontal runs instead of testing four neighbors for every
			// selected pixel. Large selections produce far fewer path segments.
			const emitHorizontal = (
				rowStart: number,
				runStart: number,
				runEnd: number,
				neighborOffset: number,
				edgeY: number,
			) => {
				let segmentStart = -1;
				for (let px = runStart; px <= runEnd; px++) {
					const covered =
						neighborOffset !== 0 &&
						selection[rowStart + neighborOffset + px] === 1;
					if (!covered) {
						if (segmentStart < 0) segmentStart = px;
					} else if (segmentStart >= 0) {
						context.moveTo(segmentStart * scaleX, edgeY);
						context.lineTo(px * scaleX, edgeY);
						segmentStart = -1;
					}
				}
				if (segmentStart >= 0) {
					context.moveTo(segmentStart * scaleX, edgeY);
					context.lineTo((runEnd + 1) * scaleX, edgeY);
				}
			};

			context.beginPath();
			for (let y = 0; y < docHeight; y++) {
				const rowStart = y * docWidth;
				const y0 = y * scaleY;
				const y1 = (y + 1) * scaleY;
				let x = 0;
				while (x < docWidth) {
					if (!selection[rowStart + x]) {
						x++;
						continue;
					}
					const runStart = x;
					while (x < docWidth && selection[rowStart + x]) x++;
					const runEnd = x - 1;
					const x0 = runStart * scaleX;
					const x1 = (runEnd + 1) * scaleX;

					// Emit only the parts of the run whose neighbor is unselected,
					// merging contiguous spans into one path segment.
					emitHorizontal(
						rowStart,
						runStart,
						runEnd,
						y === 0 ? 0 : -docWidth,
						y0,
					);
					emitHorizontal(
						rowStart,
						runStart,
						runEnd,
						y === docHeight - 1 ? 0 : docWidth,
						y1,
					);

					if (runStart === 0 || !selection[rowStart + runStart - 1]) {
						context.moveTo(x0, y0);
						context.lineTo(x0, y1);
					}
					if (runEnd === docWidth - 1 || !selection[rowStart + runEnd + 1]) {
						context.moveTo(x1, y0);
						context.lineTo(x1, y1);
					}
				}
			}
			strokeMarchingAnts(context, lineWidth, dpr);
		}

		if (isSelectionTool(editor.tool) && isEditable() && !selecting && !lassoDragging && !movingSelection) {
			const info = transformBoxInfo();
			if (info) drawTransformBox(context, info, hoveredHandle, scaleX, scaleY, dpr);
		}

		drawSlicesOverlay(context, scaleX, scaleY, dpr, docWidth, docHeight);
		drawCropOverlay(context, scaleX, scaleY, dpr);

		if (lasso.length > 0) {
			context.beginPath();
			context.moveTo((lasso[0]!.x + 0.5) * scaleX, (lasso[0]!.y + 0.5) * scaleY);
			for (let i = 1; i < lasso.length; i++) {
				context.lineTo((lasso[i]!.x + 0.5) * scaleX, (lasso[i]!.y + 0.5) * scaleY);
			}
			if (hover) {
				context.lineTo((hover.x + 0.5) * scaleX, (hover.y + 0.5) * scaleY);
			}

			strokeMarchingAnts(context, lineWidth, dpr);

			context.setLineDash([]);
			context.beginPath();
			context.arc(
				(lasso[0]!.x + 0.5) * scaleX,
				(lasso[0]!.y + 0.5) * scaleY,
				Math.max(2, dpr * 1.5),
				0,
				Math.PI * 2,
			);
			context.fillStyle = "rgba(255, 255, 255, 0.95)";
			context.fill();
			context.lineWidth = Math.max(1, dpr);
			context.strokeStyle = "rgba(0, 0, 0, 0.85)";
			context.stroke();
		}

		drawIsoBoxOverlay(context, isoPreview, scaleX, scaleY, dpr);

		context.restore();
	}

	/** Draw mirror and radial guides across the whole stage, not just over the sprite. */
	function drawMirrorOverlay(): void {
		if (!mirrorCanvas || !stage) return;
		const axes = editor.mirrorAxes;
		const radial = editor.radialSymmetry;
		const guides = editor.showRulers ? editor.guides : [];
		const draft = editor.showRulers ? guideDrag : null;
		const mouse = editor.showMouseGuides ? mouseGuidePoint : null;
		// The common case (no guides) must not touch the full-stage canvas
		// while panning or zooming.
		if (
			axes.length === 0 &&
			!radial &&
			guides.length === 0 &&
			!draft &&
			!mouse &&
			!mirrorCanvasHasContent
		) {
			return;
		}

		const width = Math.max(1, Math.round(stageRect.width));
		const height = Math.max(1, Math.round(stageRect.height));
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const bufferWidth = Math.round(width * dpr);
		const bufferHeight = Math.round(height * dpr);

		if (mirrorCanvas.width !== bufferWidth || mirrorCanvas.height !== bufferHeight) {
			mirrorCanvas.width = bufferWidth;
			mirrorCanvas.height = bufferHeight;
			mirrorCanvasHasContent = false;
		}

		const context = mirrorCanvas.getContext("2d");
		if (!context) return;

		if (axes.length === 0 && !radial && guides.length === 0 && !draft && !mouse) {
			context.setTransform(1, 0, 0, 1, 0, 0);
			context.clearRect(0, 0, bufferWidth, bufferHeight);
			mirrorCanvasHasContent = false;
			return;
		}

		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, bufferWidth, bufferHeight);

		const scale = editor.effectiveZoom;
		const centerX = width / 2 + editor.panX;
		const centerY = height / 2 + editor.panY;
		const span = width + height + canvasWidth + canvasHeight;

		context.setTransform(dpr, 0, 0, dpr, 0, 0);
		context.translate(centerX, centerY);
		context.rotate((editor.rotation * Math.PI) / 180);
		context.translate(-canvasWidth / 2, -canvasHeight / 2);

		context.lineWidth = 1.5;
		context.setLineDash([6, 4]);

		if (axes.length > 0) {
			context.beginPath();
			for (const axis of axes) {
				const offset = axis.position * scale;
				if (axis.kind === "x") {
					context.moveTo(-span, offset);
					context.lineTo(span, offset);
				} else if (axis.kind === "y") {
					context.moveTo(offset, -span);
					context.lineTo(offset, span);
				} else if (axis.kind === "diagonal-down") {
					context.moveTo(-span, -span + offset);
					context.lineTo(span, span + offset);
				} else {
					context.moveTo(-span, span + offset);
					context.lineTo(span, -span + offset);
				}
			}
			context.strokeStyle = "rgba(14, 165, 233, 0.95)";
			context.stroke();
		}

		if (guides.length > 0 || draft) {
			context.beginPath();
			const traceGuide = (orientation: GuideOrientation, position: number) => {
				const offset = position * scale;
				if (orientation === "vertical") {
					context.moveTo(offset, -span);
					context.lineTo(offset, span);
				} else {
					context.moveTo(-span, offset);
					context.lineTo(span, offset);
				}
			};
			for (const guide of guides) {
				if (draft?.id === guide.id) continue;
				traceGuide(guide.orientation, guide.position);
			}
			if (
				draft &&
				isGuidePositionInBounds(
					draft.orientation,
					draft.position,
					editor.doc.width,
					editor.doc.height,
				)
			) {
				traceGuide(draft.orientation, draft.position);
			}
			context.strokeStyle = GUIDE_COLOR;
			context.stroke();
		}

		if (mouse) {
			const mouseX = mouse.x * scale;
			const mouseY = mouse.y * scale;
			context.beginPath();
			context.moveTo(mouseX, -span);
			context.lineTo(mouseX, span);
			context.moveTo(-span, mouseY);
			context.lineTo(span, mouseY);
			context.strokeStyle = MOUSE_GUIDE_COLOR;
			context.stroke();
		}

		if (radial) {
			const radialX = radial.centerX * scale;
			const radialY = radial.centerY * scale;
			context.beginPath();
			// A line through the center covers both opposite spokes, so even
			// counts only need half as many drawn lines.
			const lineCount = radial.count % 2 === 0 ? radial.count / 2 : radial.count;
			for (let index = 0; index < lineCount; index++) {
				const angle = (Math.PI * 2 * index) / radial.count;
				const dx = Math.cos(angle) * span;
				const dy = Math.sin(angle) * span;
				context.moveTo(radialX - dx, radialY - dy);
				context.lineTo(radialX + dx, radialY + dy);
			}
			context.strokeStyle = "rgba(239, 68, 68, 0.95)";
			context.stroke();

			context.setLineDash([]);
			context.beginPath();
			context.arc(radialX, radialY, 4, 0, Math.PI * 2);
			context.fillStyle = "rgba(239, 68, 68, 0.95)";
			context.strokeStyle = "rgba(255, 255, 255, 0.95)";
			context.lineWidth = 2;
			context.fill();
			context.stroke();
		}

		context.setLineDash([]);
		mirrorCanvasHasContent = true;
	}

	/** Draws yellow dashed cel bounds only outside the canvas area. */
	function drawCelBoundsOverlay(): void {
		if (!celBoundsCanvas || !stage) return;
		const cel = editor.activeLayer?.cels[editor.activeFrame] ?? null;
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		const hasOutsidePixels =
			!!cel &&
			(cel.x < 0 ||
				cel.y < 0 ||
				cel.x + cel.width > docWidth ||
				cel.y + cel.height > docHeight);

		if (!hasOutsidePixels || !cel) {
			if (!celBoundsCanvasHasContent) return;
			const context = celBoundsCanvas.getContext("2d");
			if (context) {
				context.setTransform(1, 0, 0, 1, 0, 0);
				context.clearRect(
					0,
					0,
					celBoundsCanvas.width,
					celBoundsCanvas.height,
				);
			}
			celBoundsCanvasHasContent = false;
			return;
		}

		const width = Math.max(1, Math.round(stageRect.width));
		const height = Math.max(1, Math.round(stageRect.height));
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const bufferWidth = Math.round(width * dpr);
		const bufferHeight = Math.round(height * dpr);
		if (
			celBoundsCanvas.width !== bufferWidth ||
			celBoundsCanvas.height !== bufferHeight
		) {
			celBoundsCanvas.width = bufferWidth;
			celBoundsCanvas.height = bufferHeight;
			celBoundsCanvasHasContent = false;
		}
		const context = celBoundsCanvas.getContext("2d");
		if (!context) return;

		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, bufferWidth, bufferHeight);

		const centerX = width / 2 + editor.panX;
		const centerY = height / 2 + editor.panY;
		context.setTransform(dpr, 0, 0, dpr, 0, 0);
		context.translate(centerX, centerY);
		context.rotate((editor.rotation * Math.PI) / 180);
		context.translate(-canvasWidth / 2, -canvasHeight / 2);

		// Clip to everything outside the canvas so the canvas visually covers
		// the hidden parts of the cel outline.
		const outsideClip = new Path2D();
		const extent = 100_000;
		outsideClip.rect(-extent, -extent, extent * 2, extent * 2);
		outsideClip.rect(0, 0, canvasWidth, canvasHeight);
		context.save();
		context.clip(outsideClip, "evenodd");
		context.lineWidth = 1.5;
		context.setLineDash([6, 4]);
		context.strokeStyle = "rgba(250, 204, 21, 0.95)";
		context.strokeRect(
			cel.x * zoom,
			cel.y * zoom,
			cel.width * zoom,
			cel.height * zoom,
		);
		context.restore();
		celBoundsCanvasHasContent = true;
	}

	/** Rounds a screen-spacing target to a friendly 1/2/5 × 10ⁿ step. */
	function niceRulerStep(target: number): number {
		const safe = Math.max(0.5, target);
		const exponent = Math.floor(Math.log10(safe));
		const base = Math.pow(10, exponent);
		const fraction = safe / base;
		const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
		return Math.max(0.5, nice * base);
	}

	/** Draws the top and left ruler bands in screen space. */
	function drawRulers(): void {
		if (!rulerCanvas) return;
		const width = Math.max(1, Math.round(stageRect.width));
		const height = Math.max(1, Math.round(stageRect.height));
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const bufferWidth = Math.round(width * dpr);
		const bufferHeight = Math.round(height * dpr);

		if (rulerCanvas.width !== bufferWidth || rulerCanvas.height !== bufferHeight) {
			rulerCanvas.width = bufferWidth;
			rulerCanvas.height = bufferHeight;
			rulerCanvasHasContent = false;
		}

		const context = rulerCanvas.getContext("2d");
		if (!context) return;

		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, bufferWidth, bufferHeight);

		if (!editor.showRulers) {
			rulerCanvasHasContent = false;
			return;
		}

		context.setTransform(dpr, 0, 0, dpr, 0, 0);
		const dark = editor.darkTheme;
		const bandColor = dark
			? "rgba(24, 24, 27, 0.94)"
			: "rgba(250, 250, 250, 0.95)";
		const borderColor = dark
			? "rgba(255, 255, 255, 0.14)"
			: "rgba(0, 0, 0, 0.14)";
		const tickColor = dark
			? "rgba(161, 161, 170, 0.7)"
			: "rgba(82, 82, 91, 0.65)";
		const labelColor = dark
			? "rgba(228, 228, 231, 0.82)"
			: "rgba(39, 39, 42, 0.78)";

		context.fillStyle = bandColor;
		context.fillRect(0, 0, width, RULER_SIZE);
		context.fillRect(0, 0, RULER_SIZE, height);

		context.fillStyle = borderColor;
		context.fillRect(0, RULER_SIZE - 1, width, 1);
		context.fillRect(RULER_SIZE - 1, 0, 1, height);

		const scale = editor.effectiveZoom;
		if (scale <= 0) {
			rulerCanvasHasContent = true;
			return;
		}
		const originX = width / 2 + editor.panX - canvasWidth / 2;
		const originY = height / 2 + editor.panY - canvasHeight / 2;
		const major = niceRulerStep(64 / scale);
		const minor = major / 2;

		context.font = "8px ui-monospace, SFMono-Regular, Menlo, monospace";
		context.textBaseline = "top";
		context.textAlign = "left";

		// Horizontal ruler: document X ticks along the top band.
		const minX = (RULER_SIZE - 1 - originX) / scale;
		const maxX = (width - originX) / scale;
		const startX = Math.ceil(minX / minor) * minor;
		const countX = Math.min(20_000, Math.ceil((maxX - startX) / minor) + 1);
		for (let index = 0; index < countX; index++) {
			const value = startX + index * minor;
			const x = originX + value * scale;
			if (x < RULER_SIZE - 1 || x > width) continue;
			const isMajor = Math.abs(value / major - Math.round(value / major)) < 1e-6;
			const tick = isMajor ? 7 : 4;
			context.strokeStyle = tickColor;
			context.beginPath();
			context.moveTo(x, RULER_SIZE - 1 - tick);
			context.lineTo(x, RULER_SIZE - 1);
			context.stroke();
			if (isMajor) {
				context.fillStyle = labelColor;
				context.fillText(
					String(Number(value.toFixed(1))),
					x + 3,
					2,
				);
			}
		}

		// Vertical ruler: document Y ticks along the left band.
		const minY = (RULER_SIZE - 1 - originY) / scale;
		const maxY = (height - originY) / scale;
		const startY = Math.ceil(minY / minor) * minor;
		const countY = Math.min(20_000, Math.ceil((maxY - startY) / minor) + 1);
		for (let index = 0; index < countY; index++) {
			const value = startY + index * minor;
			const y = originY + value * scale;
			if (y < RULER_SIZE - 1 || y > height) continue;
			const isMajor = Math.abs(value / major - Math.round(value / major)) < 1e-6;
			const tick = isMajor ? 7 : 4;
			context.strokeStyle = tickColor;
			context.beginPath();
			context.moveTo(RULER_SIZE - 1 - tick, y);
			context.lineTo(RULER_SIZE - 1, y);
			context.stroke();
			if (isMajor) {
				context.fillStyle = labelColor;
				context.fillText(String(Number(value.toFixed(1))), 2, y + 1);
			}
		}

		rulerCanvasHasContent = true;
	}

	function sliceBoundsOf(slice: Slice): SliceRectState {
		const geometry = sliceGeometryAt(slice, editor.activeFrame);
		return {
			x: geometry.x,
			y: geometry.y,
			width: geometry.width,
			height: geometry.height,
		};
	}

	function sliceRectFromPoints(a: Point, b: Point): SliceRectState {
		const x = Math.min(a.x, b.x);
		const y = Math.min(a.y, b.y);
		return {
			x,
			y,
			width: Math.abs(a.x - b.x) + 1,
			height: Math.abs(a.y - b.y) + 1,
		};
	}

	function sliceHandlePositions(rect: SliceRectState): {
		handle: SliceHandle;
		x: number;
		y: number;
	}[] {
		const left = rect.x;
		const right = rect.x + rect.width;
		const top = rect.y;
		const bottom = rect.y + rect.height;
		const midX = rect.x + rect.width / 2;
		const midY = rect.y + rect.height / 2;
		return [
			{ handle: "nw", x: left, y: top },
			{ handle: "ne", x: right, y: top },
			{ handle: "se", x: right, y: bottom },
			{ handle: "sw", x: left, y: bottom },
			{ handle: "n", x: midX, y: top },
			{ handle: "e", x: right, y: midY },
			{ handle: "s", x: midX, y: bottom },
			{ handle: "w", x: left, y: midY },
		];
	}

	function sliceHandleAtPoint(
		rect: SliceRectState,
		point: Point,
	): SliceHandle | null {
		const tolerance = 7 / Math.max(0.01, editor.effectiveZoom);
		let best: SliceHandle | null = null;
		let bestDistance = Number.POSITIVE_INFINITY;
		for (const entry of sliceHandlePositions(rect)) {
			const dx = Math.abs(point.x - entry.x);
			const dy = Math.abs(point.y - entry.y);
			if (dx > tolerance || dy > tolerance) continue;
			const distance = dx * dx + dy * dy;
			if (distance < bestDistance) {
				bestDistance = distance;
				best = entry.handle;
			}
		}
		return best;
	}

	function sliceHandleCursor(handle: SliceHandle): string {
		if (handle === "nw" || handle === "se") return "cursor-nwse-resize";
		if (handle === "ne" || handle === "sw") return "cursor-nesw-resize";
		if (handle === "n" || handle === "s") return "cursor-ns-resize";
		return "cursor-ew-resize";
	}

	function handleSlicePointerDown(event: PointerEvent): void {
		const docPoint = documentPointFromEvent(event);
		const point = slicePointFromEvent(event);
		if (!docPoint || !point) return;
		const now = performance.now();
		const hit = editor.sliceAtPoint(point.x, point.y);
		const active = editor.activeSlice;
		const activeBounds = active ? sliceBoundsOf(active) : null;
		const doubleClickTolerance =
			4 / Math.max(0.01, editor.effectiveZoom);

		if (
			hit &&
			active &&
			hit.id === active.id &&
			sliceLastClick.id === hit.id &&
			now - sliceLastClick.time < 400 &&
			Math.abs(docPoint.x - sliceLastClick.x) <= doubleClickTolerance &&
			Math.abs(docPoint.y - sliceLastClick.y) <= doubleClickTolerance
		) {
			editor.slicePropertiesOpen = true;
			sliceLastClick = { time: 0, id: "", x: 0, y: 0 };
			return;
		}

		const handle =
			active && activeBounds
				? sliceHandleAtPoint(activeBounds, docPoint)
				: null;
		if (active && handle) {
			const bounds = activeBounds ?? sliceBoundsOf(active);
			editor.selectSlice(active.id);
			sliceDrag = {
				mode: "resize",
				id: active.id,
				handle,
				startPoint: point,
				origin: bounds,
				bounds: { ...bounds },
			};
			sliceCursor = sliceHandleCursor(handle);
			sliceLastClick = {
				time: now,
				id: active.id,
				x: docPoint.x,
				y: docPoint.y,
			};
			setCursor(point);
			capturePointer(event);
			return;
		}

		if (hit) {
			const bounds = sliceBoundsOf(hit);
			editor.selectSlice(hit.id);
			sliceDrag = {
				mode: "move",
				id: hit.id,
				startPoint: point,
				origin: bounds,
				bounds: { ...bounds },
			};
			sliceCursor = "cursor-move";
			sliceLastClick = {
				time: now,
				id: hit.id,
				x: docPoint.x,
				y: docPoint.y,
			};
			setCursor(point);
			capturePointer(event);
			return;
		}

		editor.selectSlice(null);
		sliceDrag = { mode: "create", start: point, current: point };
		sliceCursor = "cursor-crosshair";
		sliceLastClick = { time: now, id: "", x: docPoint.x, y: docPoint.y };
		setCursor(point);
		capturePointer(event);
	}

	function updateSliceDrag(event: PointerEvent): void {
		const drag = sliceDrag;
		if (!drag) return;
		const point = slicePointFromEvent(event);
		if (!point) return;
		setCursor(point);

		if (drag.mode === "create") {
			if (point.x !== drag.current.x || point.y !== drag.current.y) {
				sliceDrag = { ...drag, current: point };
			}
			return;
		}

		const origin = drag.origin;
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		if (drag.mode === "move") {
			const dx = point.x - drag.startPoint.x;
			const dy = point.y - drag.startPoint.y;
			const candidate: SliceRectState = {
				x: origin.x + dx,
				y: origin.y + dy,
				width: origin.width,
				height: origin.height,
			};
			if (
				candidate.x === drag.bounds.x &&
				candidate.y === drag.bounds.y &&
				candidate.width === drag.bounds.width &&
				candidate.height === drag.bounds.height
			) {
				return;
			}
			if (
				validateSliceRect(
					editor.slices,
					candidate,
					docWidth,
					docHeight,
					drag.id,
				) !== null
			) {
				return;
			}
			sliceDrag = { ...drag, bounds: candidate };
			return;
		}

		const handle = drag.handle;
		if (!handle) return;
		const dx = point.x - drag.startPoint.x;
		const dy = point.y - drag.startPoint.y;
		const left0 = origin.x;
		const top0 = origin.y;
		const right0 = origin.x + origin.width;
		const bottom0 = origin.y + origin.height;
		const west = handle === "nw" || handle === "w" || handle === "sw";
		const east = handle === "ne" || handle === "e" || handle === "se";
		const north = handle === "nw" || handle === "n" || handle === "ne";
		const south = handle === "sw" || handle === "s" || handle === "se";
		const left = west
			? Math.min(right0 - 1, left0 + dx)
			: left0;
		const right = east
			? Math.max(left + 1, right0 + dx)
			: right0;
		const top = north
			? Math.min(bottom0 - 1, top0 + dy)
			: top0;
		const bottom = south
			? Math.max(top + 1, bottom0 + dy)
			: bottom0;
		const candidate: SliceRectState = {
			x: left,
			y: top,
			width: right - left,
			height: bottom - top,
		};
		if (
			candidate.x === drag.bounds.x &&
			candidate.y === drag.bounds.y &&
			candidate.width === drag.bounds.width &&
			candidate.height === drag.bounds.height
		) {
			return;
		}
		if (
			validateSliceRect(
				editor.slices,
				candidate,
				docWidth,
				docHeight,
				drag.id,
			) !== null
		) {
			return;
		}
		sliceDrag = { ...drag, bounds: candidate };
	}

	function finishSliceDrag(event: PointerEvent): void {
		const drag = sliceDrag;
		if (!drag) return;
		sliceDrag = null;
		releasePointer(event);
		const point = slicePointFromEvent(event);
		if (point) setCursor(point);

		if (drag.mode === "create") {
			if (
				drag.start.x === drag.current.x &&
				drag.start.y === drag.current.y
			) {
				return;
			}
			const rect = sliceRectFromPoints(drag.start, drag.current);
			if (
				validateSliceRect(
					editor.slices,
					rect,
					editor.doc.width,
					editor.doc.height,
				) === null
			) {
				editor.addSlice(rect);
			}
			return;
		}

		const { origin, bounds } = drag;
		if (
			bounds.x === origin.x &&
			bounds.y === origin.y &&
			bounds.width === origin.width &&
			bounds.height === origin.height
		) {
			return;
		}
		editor.updateSlice(
			drag.id,
			bounds,
			drag.mode === "move" ? "Move slice" : "Resize slice",
		);
	}

	function updateSliceHover(event: PointerEvent): void {
		const docPoint = documentPointFromEvent(event);
		if (!docPoint) {
			sliceCursor = "cursor-crosshair";
			return;
		}
		const active = editor.activeSlice;
		const activeBounds = active ? sliceBoundsOf(active) : null;
		const handle =
			activeBounds && active
				? sliceHandleAtPoint(activeBounds, docPoint)
				: null;
		if (handle) {
			sliceCursor = sliceHandleCursor(handle);
			return;
		}
		const point = slicePointFromEvent(event);
		const hit = point ? editor.sliceAtPoint(point.x, point.y) : null;
		sliceCursor = hit ? "cursor-move" : "cursor-crosshair";
	}

	function cropHandleAtPoint(
		rect: SliceRectState,
		point: Point,
	): SliceHandle | null {
		const tolerance = 7 / Math.max(0.01, editor.effectiveZoom);
		let best: SliceHandle | null = null;
		let bestDistance = Number.POSITIVE_INFINITY;
		for (const entry of sliceHandlePositions(rect)) {
			const dx = Math.abs(point.x - entry.x);
			const dy = Math.abs(point.y - entry.y);
			if (dx > tolerance || dy > tolerance) continue;
			const distance = dx * dx + dy * dy;
			if (distance < bestDistance) {
				bestDistance = distance;
				best = entry.handle;
			}
		}
		return best;
	}

	function cropPointInside(rect: SliceRectState, point: Point): boolean {
		return (
			point.x >= rect.x &&
			point.y >= rect.y &&
			point.x <= rect.x + rect.width &&
			point.y <= rect.y + rect.height
		);
	}

	function handleCropPointerDown(event: PointerEvent): void {
		const docPoint = documentPointFromEvent(event);
		const point = pixelFromEvent(event, true);
		if (!docPoint || !point) return;
		editor.playing = false;
		const current = editor.cropRect;
		if (current) {
			const handle = cropHandleAtPoint(current, docPoint);
			if (handle) {
				cropDrag = {
					mode: "resize",
					handle,
					startPoint: point,
					origin: { ...current },
				};
				cropCursor = sliceHandleCursor(handle);
				setCursor(point);
				capturePointer(event);
				return;
			}
			if (cropPointInside(current, docPoint)) {
				cropDrag = {
					mode: "move",
					startPoint: point,
					origin: { ...current },
				};
				cropCursor = "cursor-move";
				setCursor(point);
				capturePointer(event);
				return;
			}
		}
		editor.clearCropSelection();
		cropDrag = { mode: "create", start: point, current: point };
		cropCursor = "cursor-crosshair";
		setCursor(point);
		capturePointer(event);
	}

	function updateCropDrag(event: PointerEvent): void {
		const drag = cropDrag;
		if (!drag) return;
		const point = pixelFromEvent(event, true);
		if (!point) return;
		setCursor(point);

		if (drag.mode === "create") {
			if (point.x !== drag.current.x || point.y !== drag.current.y) {
				cropDrag = { ...drag, current: point };
			}
			if (point.x === drag.start.x && point.y === drag.start.y) {
				editor.clearCropSelection();
				return;
			}
			editor.setCropRect(sliceRectFromPoints(drag.start, point));
			return;
		}

		const origin = drag.origin;
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		if (drag.mode === "move") {
			const dx = point.x - drag.startPoint.x;
			const dy = point.y - drag.startPoint.y;
			editor.setCropRect({
				x: Math.max(0, Math.min(docWidth - origin.width, origin.x + dx)),
				y: Math.max(0, Math.min(docHeight - origin.height, origin.y + dy)),
				width: origin.width,
				height: origin.height,
			});
			return;
		}

		const handle = drag.handle;
		if (!handle) return;
		const dx = point.x - drag.startPoint.x;
		const dy = point.y - drag.startPoint.y;
		const left0 = origin.x;
		const top0 = origin.y;
		const right0 = origin.x + origin.width;
		const bottom0 = origin.y + origin.height;
		const west = handle === "nw" || handle === "w" || handle === "sw";
		const east = handle === "ne" || handle === "e" || handle === "se";
		const north = handle === "nw" || handle === "n" || handle === "ne";
		const south = handle === "sw" || handle === "s" || handle === "se";
		const left = west
			? Math.max(0, Math.min(right0 - 1, left0 + dx))
			: left0;
		const right = east
			? Math.max(left + 1, Math.min(docWidth, right0 + dx))
			: right0;
		const top = north
			? Math.max(0, Math.min(bottom0 - 1, top0 + dy))
			: top0;
		const bottom = south
			? Math.max(top + 1, Math.min(docHeight, bottom0 + dy))
			: bottom0;
		editor.setCropRect({
			x: left,
			y: top,
			width: right - left,
			height: bottom - top,
		});
	}

	function finishCropDrag(event: PointerEvent): void {
		const drag = cropDrag;
		if (!drag) return;
		cropDrag = null;
		releasePointer(event);
		const point = pixelFromEvent(event, true);
		if (point) setCursor(point);
		if (
			drag.mode === "create" &&
			drag.start.x === drag.current.x &&
			drag.start.y === drag.current.y
		) {
			editor.clearCropSelection();
		}
	}

	function updateCropHover(event: PointerEvent): void {
		const rect = editor.cropRect;
		const docPoint = documentPointFromEvent(event);
		if (!docPoint || !rect) {
			cropCursor = "cursor-crosshair";
			return;
		}
		const handle = cropHandleAtPoint(rect, docPoint);
		if (handle) {
			cropCursor = sliceHandleCursor(handle);
			return;
		}
		cropCursor = cropPointInside(rect, docPoint)
			? "cursor-move"
			: "cursor-crosshair";
	}

	function active3dGizmoGeometry(): Gizmo3DGeometry | null {
		const layer = editor.active3dLayer;
		if (!layer?.scene3d) return null;
		return buildGizmoGeometry(
			layer.scene3d,
			editor.activeFrame,
			editor.doc.width,
			editor.doc.height,
			zoom,
			editor.active3dObjectId,
			editor.hovered3dObjectId,
		);
	}

	function update3dHoverAt(docX: number, docY: number): void {
		if (editor.tool !== "3d-shape-edit" || !editor.active3dLayer) {
			hovering3dGizmo = "none";
			hovering3dObject = false;
			if (editor.hovered3dObjectId) editor.hovered3dObjectId = null;
			return;
		}
		const geometry = active3dGizmoGeometry();
		let hoverId: string | null = null;
		let handle: Gizmo3DHandle = "none";
		if (geometry) {
			handle = hitTestGizmo(geometry, docX, docY);
			if (handle !== "none") {
				hoverId = editor.active3dObjectId;
			} else {
				const lightId = hitTestGizmoLight(geometry, docX, docY);
				if (lightId) hoverId = lightId;
				else hoverId = editor.raycast3d(docX, docY)?.objectId ?? null;
			}
		}
		hovering3dGizmo = handle;
		hovering3dObject = hoverId !== null;
		if (editor.hovered3dObjectId !== hoverId) editor.hovered3dObjectId = hoverId;
	}

	function get3dWorldForLayer(layerId: string, frame: number) {
		const layer = editor.doc.layers.find((item) => item.id === layerId);
		if (!layer?.scene3d) return null;
		const resolved = resolveScene3d(layer.scene3d, frame);
		const worlds = computeWorldMatrices(resolved.objects);
		return { layer, resolved, worlds };
	}

	function begin3dDrag(
		layerId: string,
		objectId: string,
		handle: Gizmo3DHandle,
		docPoint: { x: number; y: number },
	): boolean {
		const info = get3dWorldForLayer(layerId, editor.activeFrame);
		if (!info) return false;
		const object = info.resolved.objects.find((entry) => entry.id === objectId);
		const world = info.worlds.get(objectId);
		if (!object || !world) return false;
		const originWorld: Vec3 = [world[12]!, world[13]!, world[14]!];
		const planePrev = unprojectToCameraPlane(
			info.resolved.camera,
			editor.doc.width,
			editor.doc.height,
			docPoint.x,
			docPoint.y,
			originWorld,
		);
		drag3d = {
			layerId,
			objectId,
			handle,
			frame: editor.activeFrame,
			camera: info.resolved.camera,
			width: editor.doc.width,
			height: editor.doc.height,
			planeOrigin: originWorld,
			planePrev,
			pushed: false,
			changed: false,
		};
		return true;
	}

	function update3dDrag(docPoint: { x: number; y: number }): void {
		const drag = drag3d;
		if (!drag) return;
		const info = get3dWorldForLayer(drag.layerId, drag.frame);
		if (!info?.layer.scene3d) {
			drag3d = null;
			return;
		}
		const object = info.resolved.objects.find(
			(entry) => entry.id === drag.objectId,
		);
		const world = info.worlds.get(drag.objectId);
		if (!object || !world) return;
		const currentPlane = unprojectToCameraPlane(
			drag.camera,
			drag.width,
			drag.height,
			docPoint.x,
			docPoint.y,
			drag.planeOrigin,
		);
		const diff = v3Sub(currentPlane, drag.planePrev);
		const parentWorld = object.parentId
			? info.worlds.get(object.parentId)
			: undefined;
		const parentInverse = parentWorld ? mat4Invert(parentWorld) : null;
		const toLocalDelta = (delta: Vec3): Vec3 =>
			parentInverse ? mat4TransformDir(parentInverse, delta) : delta;
		const columns: Vec3[] = [
			[world[0]!, world[1]!, world[2]!],
			[world[4]!, world[5]!, world[6]!],
			[world[8]!, world[9]!, world[10]!],
		].map(([x, y, z]) => {
			const length = Math.hypot(x!, y!, z!) || 1;
			return [x! / length, y! / length, z! / length] as Vec3;
		});
		const handle = drag.handle;
		let patch: {
			position?: Vec3;
			rotation?: Vec3;
			scale?: Vec3;
		} | null = null;
		if (handle === "none") {
			const localDelta = toLocalDelta(diff);
			patch = {
				position: [
					object.position[0] + localDelta[0],
					object.position[1] + localDelta[1],
					object.position[2] + localDelta[2],
				],
			};
		} else {
			const axisIndex = "xyz".indexOf(handle[0]!) as 0 | 1 | 2;
			const axisWorld = columns[axisIndex]!;
			const forwardDot = v3Dot(axisWorld, dragSetForward(drag));
			const perpendicular = Math.max(1e-4, 1 - forwardDot * forwardDot);
			const amount = v3Dot(diff, axisWorld) / perpendicular;
			if (handle.endsWith("-pos")) {
				const localDelta = toLocalDelta(v3Scale(axisWorld, amount));
				patch = {
					position: [
						object.position[0] + localDelta[0],
						object.position[1] + localDelta[1],
						object.position[2] + localDelta[2],
					],
				};
			} else if (handle.endsWith("-scale")) {
				const next: Vec3 = [...object.scale] as Vec3;
				const value = next[axisIndex] + amount;
				next[axisIndex] = Math.abs(value) < 0.01 ? (value < 0 ? -0.01 : 0.01) : value;
				patch = { scale: next };
			} else if (handle.endsWith("-rot")) {
				const prevVector = v3Sub(drag.planePrev, drag.planeOrigin);
				const currentVector = v3Sub(currentPlane, drag.planeOrigin);
				if (
					Math.hypot(...prevVector) > 1e-4 &&
					Math.hypot(...currentVector) > 1e-4
				) {
					const angle = rotationAngleAroundAxis(
						prevVector,
						currentVector,
						axisWorld,
					);
					patch = {
						rotation: rotateEulerLocalAxis(
							object.rotation,
							axisIndex,
							angle,
						),
					};
				}
			}
		}
		drag.planePrev = currentPlane;
		if (!patch) return;
		if (!drag.pushed) {
			editor.pushHistory("Transform 3D object");
			drag.pushed = true;
		}
		editor.set3dTransform(drag.objectId, patch, drag.frame);
		drag.changed = true;
	}

	function dragSetForward(drag: Gizmo3DDrag): Vec3 {
		const camera = drag.camera;
		const rotation = camera.rotation;
		const rad = Math.PI / 180;
		const x = rotation[0] * rad;
		const y = rotation[1] * rad;
		const cx = Math.cos(x);
		const sx = Math.sin(x);
		const cy = Math.cos(y);
		const sy = Math.sin(y);
		// Forward is -Z of the camera's YXZ rotation basis.
		return [-sy * cx, sx, -cy * cx];
	}

	function handle3dShapePointerDown(event: PointerEvent): void {
		editor.playing = false;
		if (!isDrawable) return;
		const docPoint = documentPointFromEvent(event);
		if (!docPoint) return;
		const layer = editor.active3dLayer;
		if (!layer?.scene3d) return;
		const geometry = active3dGizmoGeometry();
		const handle = geometry
			? hitTestGizmo(geometry, docPoint.x, docPoint.y)
			: "none";
		if (handle !== "none" && editor.active3dObjectId) {
			if (begin3dDrag(layer.id, editor.active3dObjectId, handle, docPoint)) {
				capturePointer(event);
			}
			return;
		}
		const lightId = geometry
			? hitTestGizmoLight(geometry, docPoint.x, docPoint.y)
			: null;
		if (lightId) {
			editor.select3dObject(lightId);
			if (begin3dDrag(layer.id, lightId, "none", docPoint)) {
				capturePointer(event);
			}
			return;
		}
		const hit = editor.raycast3d(docPoint.x, docPoint.y);
		if (hit) {
			editor.select3dObject(hit.objectId);
			if (begin3dDrag(layer.id, hit.objectId, "none", docPoint)) {
				capturePointer(event);
			}
			return;
		}
		editor.select3dObject(null);
	}

	function stamp3dTextureAt(
		stroke: Paint3dStroke,
		docX: number,
		docY: number,
	): boolean {
		const hit = editor.raycast3d(docX, docY, stroke.frame);
		if (!hit) return false;
		const key = `${hit.objectId}:${hit.surfaceIndex}`;
		let texture = stroke.drafts.get(key);
		if (!texture) {
			const material = editor.resolved3dMaterial(
				hit.objectId,
				hit.surfaceIndex,
				stroke.frame,
			);
			texture =
				material?.albedoTexture ??
				createSolidTexture3d(64, 64, "#ffffffff");
		}
		const stamp = stampTextureAtUV(
			texture,
			hit.u,
			hit.v,
			stroke.color,
			stroke.brushSize,
			false,
		);
		if (!stamp.changed) return false;
		if (!stroke.pushed) {
			editor.pushHistory("Draw on 3D object");
			stroke.pushed = true;
		}
		stroke.drafts.set(key, stamp.texture);
		editor.set3dMaterialTexture(
			hit.objectId,
			hit.surfaceIndex,
			stamp.texture,
			{ frame: stroke.frame, recordHistory: false },
		);
		stroke.changed = true;
		return true;
	}

	function begin3dTexturePaint(event: PointerEvent): void {
		const layer = editor.active3dLayer;
		if (!layer?.scene3d || !isDrawable) return;
		const docPoint = documentPointFromEvent(event);
		if (!docPoint) return;
		const firstHit = editor.raycast3d(docPoint.x, docPoint.y);
		if (!firstHit) return;
		editor.playing = false;
		const stroke: Paint3dStroke = {
			layerId: layer.id,
			frame: editor.activeFrame,
			color:
				event.button === 2
					? editor.secondaryCurrentColor
					: editor.currentColor,
			brushSize: Math.max(1, Math.round(editor.brushSize)),
			pushed: false,
			drafts: new Map(),
			lastDoc: docPoint,
			changed: false,
		};
		paint3dStroke = stroke;
		capturePointer(event);
		if (stamp3dTextureAt(stroke, docPoint.x, docPoint.y)) {
			editor.touch();
		}
	}

	function update3dTexturePaint(docPoint: { x: number; y: number }): void {
		const stroke = paint3dStroke;
		if (!stroke) return;
		const from = stroke.lastDoc ?? docPoint;
		const distance = Math.hypot(docPoint.x - from.x, docPoint.y - from.y);
		const steps = Math.max(1, Math.min(48, Math.ceil(distance * 2)));
		let changed = false;
		for (let step = 1; step <= steps; step++) {
			const t = step / steps;
			const x = from.x + (docPoint.x - from.x) * t;
			const y = from.y + (docPoint.y - from.y) * t;
			if (stamp3dTextureAt(stroke, x, y)) changed = true;
		}
		stroke.lastDoc = docPoint;
		if (changed) editor.touch();
	}

	function handlePointerDown(event: PointerEvent): void {
		blurActiveInput();
		const button: 0 | 2 = event.button === 2 ? 2 : 0;
		const baseTool = editor.baseToolForButton(button);
		// Ctrl temporarily selects Move, but a Ctrl gesture on a selection tool
		// keeps that tool so subtract-selection and skew still work.
		const tool =
			(event.ctrlKey || event.metaKey) &&
			editor.hasSelection &&
			isSelectionTool(baseTool)
				? baseTool
				: editor.toolForButton(button);
		strokeTool = tool;

		// Starting a different tool's gesture commits any pending curve so its
		// multi-phase state cannot leak into the new stroke.
		if (tool !== "curve" && curvePhase !== "idle") finishCurve();
		if (tool !== "isometric-box" && isoOrigin) resetIsoBox();

		if (beginGuideInteraction(event, canvas)) {
			if (curvePhase !== "idle") finishCurve();
			return;
		}

		if (event.button === 1) {
			event.preventDefault();
			hoveringMirror = null;
			hoveringRadialCenter = false;
			hoveringReference = false;
			clearGuideHover();
			if (!drawing && !movingSelection && !selecting && !lassoDragging) {
				startPan(event);
			}
			return;
		}

		if (event.button === 0) {
			const reference = referenceAtEvent(event);
			if (reference) {
				beginReferenceDrag(event, reference, canvas);
				return;
			}

			if (radialCenterAtEvent(event)) {
				event.preventDefault();
				draggingRadialCenter = true;
				hoveringRadialCenter = true;
				capturePointer(event);
				return;
			}

			const mirror = mirrorAtEvent(event);
			if (mirror) {
				event.preventDefault();
				draggingMirror = mirror.kind;
				capturePointer(event);
				return;
			}
		}

		hoveringMirror = null;
		hoveringRadialCenter = false;

		if (tool === "pan") {
			if (event.button !== 0 && event.button !== 2) return;
			startPan(event);
			return;
		}

		if (tool === "zoom") {
			if (event.button !== 0 && event.button !== 2) return;
			zoomAtPoint(
				event,
				editor.doubleToolEnabled ? editor.zoomDirection : event.button === 0 ? 1 : -1,
			);
			return;
		}

		if (isTilesetTool(tool)) {
			if (event.button !== 0 && event.button !== 2) return;
			if (!isTilemapDrawable) return;
			const point = pixelFromEvent(event);
			if (!point) return;
			event.preventDefault();
			setCursor(point);
			capturePointer(event);
			last = point;
			beginTileGesture(tool, point, event);
			return;
		}

		if (tool === "slice") {
			if (event.button !== 0) return;
			event.preventDefault();
			editor.playing = false;
			handleSlicePointerDown(event);
			return;
		}

		if (tool === "crop") {
			if (event.button !== 0 && event.button !== 2) return;
			event.preventDefault();
			editor.playing = false;
			handleCropPointerDown(event);
			return;
		}

		if (tool === "3d-shape-edit") {
			if (event.button !== 0 && event.button !== 2) return;
			event.preventDefault();
			handle3dShapePointerDown(event);
			return;
		}

		if (tool === "pencil" && editor.active3dLayer) {
			if (event.button !== 0 && event.button !== 2) return;
			event.preventDefault();
			begin3dTexturePaint(event);
			return;
		}

		// 3D layers only accept the 3D Shape Edit tool, texture painting with the
		// pencil, view tools, and the eyedropper (which samples the composite).
		if (editor.active3dLayer && tool !== "eyedropper") return;

		const secondary = event.button === 2;
		if (event.button !== 0 && !secondary) return;
		const point = pixelFromEvent(event);
		if (!point) return;

		event.preventDefault();
		if (!PAINT_TOOLS.has(tool)) editor.playing = false;
		setCursor(point);
		capturePointer(event);

		if (isSelectionTool(tool)) {
			const additive = event.shiftKey && !!editor.selection;
			const subtractive =
				(event.ctrlKey || event.metaKey) && !event.shiftKey && !!editor.selection;

			if (tool === "lasso") {
				const now = performance.now();
				const isDoubleClick =
					lassoLastClickTime > 0 &&
					lassoLastClickPoint !== null &&
					now - lassoLastClickTime < 400 &&
					Math.abs(point.x - lassoLastClickPoint.x) <= 2 &&
					Math.abs(point.y - lassoLastClickPoint.y) <= 2;
				lassoLastClickTime = now;
				lassoLastClickPoint = point;

				if (isDoubleClick && lassoPoints.length >= 2) {
					lassoHover = point;
					finishLasso();
					lassoLastClickTime = 0;
					lassoLastClickPoint = null;
					return;
				}

				// A pending lasso keeps accepting points, even over an older selection.
				if (lassoPoints.length > 0) {
					appendLassoPoint(point);
					lassoDragging = true;
					return;
				}
			}

			if (
				!additive &&
				!subtractive &&
				isEditable() &&
				(editor.selection || editor.floating)
			) {
				const docPoint = documentPointFromEvent(event);
				if (docPoint) {
					const handle = handleAtPoint(docPoint);
					if (handle === "pivot") {
						beginRotationPivotDrag(docPoint);
						return;
					}
					if (handle) {
						beginSelectionTransform(handle, docPoint);
						return;
					}
				}
			}

			if (
				!additive &&
				!subtractive &&
				editor.selection &&
				isPointSelected(point) &&
				isEditable()
			) {
				beginSelectionMove(point);
				return;
			}

			if (tool === "magic-wand") {
				selectMagicWand(point, additive, subtractive);
				return;
			}
			if (tool === "select-color") {
				selectByColor(point, additive, subtractive);
				return;
			}
			if (tool === "shape-select") {
				selecting = true;
				selectStart = point;
				selectAdditive = additive;
				selectSubtractive = subtractive;
				selectBaseMask =
					(additive || subtractive) && editor.selection
						? new Uint8Array(editor.selection)
						: null;
				updateShapeSelection(point);
				return;
			}
			if (tool === "lasso") {
				clearRotationPivot();
				lassoPoints = [point];
				lassoHover = point;
				lassoAdditive = additive;
				lassoSubtractive = subtractive;
				lassoBaseMask =
					(additive || subtractive) && editor.selection
						? new Uint8Array(editor.selection)
						: null;
				lassoDragging = true;
				return;
			}
		}

		if (tool === "eyedropper") {
			// Picking is read-only, so it works even when the active layer is
			// locked or hidden.
			pickColor(
				point,
				editor.doubleToolEnabled
					? editor.eyedropperTarget
					: secondary
						? "secondary"
						: "primary",
			);
			return;
		}

		if (tool === "move") {
			// Whole-cel moves target raster cels; tilemap layers stay grid-based.
			if (!isEditable()) return;
			if (editor.floating) editor.commitFloatingSelection();
			if (editor.selection) editor.clearSelection();
			beginMoveAll(point);
			return;
		}

		if (!isDrawable) return;

		if (tool === "isometric-box") {
			handleIsoBoxPress(event, point, secondary);
			setCursor(point);
			return;
		}

		const layer = editor.activeLayer;
		if (tool === "text") {
			placeText(point, secondary);
			commitTilemapPixelSession();
			last = null;
			return;
		}

		if (tool === "curve") {
			if (curvePhase === "idle") {
				if (editor.selection && !isPointSelected(point)) return;
				strokeColor = secondary
					? editor.secondaryCurrentColor
					: editor.currentColor;
				strokeMirrors = editor.mirrorAxes;
				strokeRadial = editor.radialSymmetry;
				captureStrokeInk("curve");
				discardDeferredTarget(false);
				deferredTarget = createDeferredTarget(
					editor.activeLayerId,
					editor.activeFrame,
				);
				deferredPreviewDirty = false;
				deferredChanged = false;
				curveStart = point;
				curveEnd = point;
				curveControl1 = point;
				curveControl2 = point;
				curveHasPreview = false;
				curvePhase = "base";
				curveDragging = true;
				last = point;
				return;
			}

			const target = ensureDeferredTargetForActiveFrame();
			if (!target) return;
			if (curvePhase === "adjust1") {
				curveControl1 = point;
			} else if (curvePhase === "adjust2") {
				curveControl2 = point;
			}
			curveDragging = true;
			last = point;
			if (curveHasPreview) drawCurvePreview();
			return;
		}

		if (editor.selection && !isPointSelected(point)) return;
		strokeColor = secondary ? editor.secondaryCurrentColor : editor.currentColor;
		strokeMirrors = editor.mirrorAxes;
		strokeRadial = editor.radialSymmetry;
		captureStrokeInk(tool);
		gradientStartColor = secondary ? editor.secondaryCurrentColor : editor.currentColor;
		gradientEndColor = secondary ? editor.currentColor : editor.secondaryCurrentColor;

		if (tool === "fill") {
			// Apply pending floating content first so the fill region is computed
			// against the final pixels, then only record history if something
			// actually changes.
			if (editor.floating) editor.commitFloatingSelection();
			const cel = beginStrokeBuffer();
			startTilemapPixelSession(cel);
			const tolerance = Math.round((editor.fillTolerance / 100) * 255);
			const changed = fillPixels(
				cel,
				editor.doc.width,
				editor.doc.height,
				point.x,
				point.y,
				strokeColor,
				tolerance,
				editor.fillContiguous,
				editor.selection,
				editor.lockAlpha,
				() =>
					editor.pushPaintHistory(
						layer.id,
						editor.activeFrame,
						TOOL_BY_ID.fill.label,
					),
				strokeDither,
			);
			if (changed) {
				syncStrokeBuffer();
				finalizeStrokeBuffer();
				editor.touch();
			}
			strokeBuffer = null;
			strokeOutside = null;
			commitTilemapPixelSession();
			return;
		}

		if (tool === "gradient") {
			// The gradient is only committed after the pointer moves, so a
			// click does not create an empty history entry.
			discardDeferredTarget(false);
			deferredTarget = createDeferredTarget(
				editor.activeLayerId,
				editor.activeFrame,
			);
			if (!deferredTarget) return;
			deferredPreviewDirty = false;
			deferredChanged = false;
			drawing = true;
			start = point;
			last = point;
			strokePixelPerfect = false;
			return;
		}

		if (CONTINUOUS_PAINT_TOOLS.has(tool)) {
			drawing = true;
			start = point;
			last = point;
			strokePixelPerfect = editor.pixelPerfectFor(tool);
			clearMotionSessions();
			const session = createMotionSession(editor.activeFrame);
			if (!session) {
				drawing = false;
				start = null;
				last = null;
				return;
			}
			currentMotionSession = session;
			const changed = paintMotionVisitPoint(session, point);
			if (changed) {
				syncMotionSession(session);
				editor.touch();
			}
			if (tool === "spray") startSpray();
			return;
		}

		// Shape and line preview live on the current frame and commit once when
		// the pointer is released, targeting whichever frame is active then.
		discardDeferredTarget(false);
		deferredTarget = createDeferredTarget(editor.activeLayerId, editor.activeFrame);
		if (!deferredTarget) return;
		deferredPreviewDirty = false;
		deferredChanged = false;
		drawing = true;
		start = point;
		last = point;
		strokePixelPerfect = editor.pixelPerfectFor(tool);
		drawShapeInto(deferredTarget.buffer, deferredTarget.backup, point, point);
		writeDeferredPreview(deferredTarget);
		deferredChanged = true;
	}

	function handlePointerMove(event: PointerEvent): void {
		pointerScreen = {
			x: event.clientX - stageRect.left,
			y: event.clientY - stageRect.top,
		};
		updateMouseGuidePointer(event);

		if (sliceDrag) {
			updateSliceDrag(event);
			return;
		}

		if (cropDrag) {
			updateCropDrag(event);
			return;
		}

		if (drag3d) {
			const docPoint = documentPointFromEvent(event);
			if (docPoint) {
				pointerScreen = {
					x: event.clientX - stageRect.left,
					y: event.clientY - stageRect.top,
				};
				update3dDrag(docPoint);
			}
			return;
		}

		if (paint3dStroke) {
			const docPoint = documentPointFromEvent(event);
			if (docPoint) update3dTexturePaint(docPoint);
			return;
		}

		if (tileDrawing) {
			const point = pixelFromEvent(event, true);
			if (point) {
				setCursor(point);
				last = point;
				updateTileGesture(point);
			}
			return;
		}

		if (draggingReference) {
			updateReferenceDrag(event);
			return;
		}

		if (guideDrag) {
			updateGuideDrag(event);
			return;
		}

		if (draggingRadialCenter) {
			updateRadialCenterDrag(event);
			return;
		}

		if (draggingMirror) {
			updateMirrorDrag(event);
			return;
		}

		if (draggingRotationPivot) {
			updateRotationPivotDrag(event);
			return;
		}

		if (transformActive) {
			const docPoint = documentPointFromEvent(event);
			if (docPoint) updateTransform(docPoint, event);
			return;
		}

		if (!panning && !movingSelection && !selecting && !lassoDragging && !drawing) {
			updateGuideHover(event);
			hoveringReference = referenceAtEvent(event) !== null;
			hoveringRadialCenter = radialCenterAtEvent(event);
			hoveringMirror = mirrorAtEvent(event)?.kind ?? null;
			if (editor.tool === "slice") updateSliceHover(event);
			if (editor.tool === "crop") updateCropHover(event);
			if (editor.tool === "3d-shape-edit") {
				const hoverDocPoint = documentPointFromEvent(event);
				if (hoverDocPoint) update3dHoverAt(hoverDocPoint.x, hoverDocPoint.y);
			}

			const docPoint = documentPointFromEvent(event);
			if (isSelectionTool(editor.tool) && isEditable() && docPoint) {
				const info = transformBoxInfo();
				if (info) {
					hoveredHandle = handleAtPoint(docPoint);
					hoveringSelection = !hoveredHandle && pointInPolygon(info.polygon, docPoint);
				} else {
					hoveredHandle = null;
					hoveringSelection = false;
				}
			} else {
				hoveredHandle = null;
				hoveringSelection = false;
			}
		}

		if (panning) {
			updatePan(event);
			return;
		}

		if (movingSelection) {
			const point = pixelFromEvent(event, true);
			if (point) {
				setCursor(point);
				updateSelectionMove(point);
			}
			return;
		}

		if (selecting) {
			const point = pixelFromEvent(event, true);
			if (point) {
				setCursor(point);
				updateShapeSelection(point);
			}
			return;
		}

		if (lassoDragging) {
			const point = pixelFromEvent(event, true);
			if (point) {
				setCursor(point);
				appendLassoPoint(point);
			}
			return;
		}

		if (isoOrigin && editor.tool === "isometric-box") {
			const point = pixelFromEvent(event, true);
			if (point) {
				setCursor(pixelFromEvent(event));
				updateIsoPointer(event, point);
			}
			return;
		}

		if (curvePhase !== "idle") {
			const point = pixelFromEvent(event, true);
			if (!point) return;
			setCursor(point);

			if (curvePhase === "base" && curveDragging) {
				if (!curveEnd || curveEnd.x !== point.x || curveEnd.y !== point.y) {
					curveEnd = point;
					last = point;
					ensureDeferredTargetForActiveFrame();
					drawCurvePreview();
				}
				return;
			}

			if (curveDragging) {
				ensureDeferredTargetForActiveFrame();
				if (curvePhase === "adjust1") {
					curveControl1 = point;
				} else if (curvePhase === "adjust2") {
					curveControl2 = point;
				}
				last = point;
				drawCurvePreview();
			}
			return;
		}

		const point = pixelFromEvent(event);
		setCursor(point);

		if (editor.tool === "lasso") {
			lassoHover = point;
		}

		if (!drawing || !point) return;
		const previousPoint = last;
		last = point;

		if (CONTINUOUS_PAINT_TOOLS.has(strokeTool)) {
			const activeSession = findMotionSession(
				editor.activeLayerId,
				editor.activeFrame,
			);
			if (!activeSession || activeSession !== currentMotionSession) {
				// Entering a frame starts a fresh visit there with one stamp.
				activateMotionSession(point);
				return;
			}
			const session = activeSession;
			const cel = session.buffer;

			let changed = false;
			if (strokeTool === "pencil" || strokeTool === "eraser") {
				if (strokePixelPerfect) {
					updatePixelPerfectStroke(session, point);
				} else {
					const from = session.last ?? point;
					plotLine(from.x, from.y, point.x, point.y, (x, y) =>
						paintAt(cel, x, y),
					);
					session.last = point;
				}
				changed = true;
			} else if (strokeTool === "spray") {
				// The spray timer paints while the pointer is held still.
				session.last = point;
			} else if (
				strokeTool === "blur" ||
				strokeTool === "jumble" ||
				strokeTool === "shading"
			) {
				if (
					!session.last ||
					session.last.x !== point.x ||
					session.last.y !== point.y
				) {
					session.last = point;
					changed = applyAreaTool(session, point);
				}
			}
			if (changed) {
				syncMotionSession(session);
				editor.touch();
			}
			return;
		}

		if (strokeTool === "gradient") {
			const target = ensureDeferredTargetForActiveFrame();
			if (!target) return;
			if (
				previousPoint &&
				previousPoint.x === point.x &&
				previousPoint.y === point.y
			) {
				return;
			}
			deferredChanged = drawGradientInto(target, point);
			writeDeferredPreview(target);
			return;
		}

		// Shape and line previews follow the active frame; the result commits
		// to whichever frame is active on pointer up.
		const target = ensureDeferredTargetForActiveFrame();
		if (!target || !start) return;
		drawShapeInto(target.buffer, target.backup, start, point);
		writeDeferredPreview(target);
		deferredChanged = true;
	}

	function handlePointerUp(event: PointerEvent): void {
		if (sliceDrag) {
			finishSliceDrag(event);
			return;
		}

		if (cropDrag) {
			finishCropDrag(event);
			return;
		}

		if (drag3d) {
			const drag = drag3d;
			drag3d = null;
			if (drag.changed) editor.commit3dEdit(drag.layerId);
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (paint3dStroke) {
			const stroke = paint3dStroke;
			paint3dStroke = null;
			if (stroke.changed) editor.commit3dEdit(stroke.layerId);
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (strokeTool === "isometric-box") {
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (tileDrawing) {
			finishTileGesture();
			last = null;
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (guideDrag) {
			finishGuideDrag(event, canvas);
			return;
		}

		if (draggingReference) {
			finishReferenceDrag(event, canvas);
			return;
		}

		if (draggingRadialCenter) {
			draggingRadialCenter = false;
			releasePointer(event);
			return;
		}

		if (draggingMirror) {
			draggingMirror = null;
			releasePointer(event);
			return;
		}

		if (draggingRotationPivot) {
			finishRotationPivotDrag(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (transformActive) {
			finishSelectionTransform();
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (curvePhase !== "idle") {
			ensureDeferredTargetForActiveFrame();
			if (curveDragging) {
				if (curvePhase === "base") {
					if (
						!curveStart ||
						!curveEnd ||
						(curveStart.x === curveEnd.x && curveStart.y === curveEnd.y)
					) {
						resetCurveState(curveHasPreview);
					} else {
						curvePhase = "adjust1";
					}
				} else if (curvePhase === "adjust1") {
					curvePhase = "adjust2";
				} else if (curvePhase === "adjust2") {
					finishCurve();
				}
			}
			curveDragging = false;
			releasePointer(event);
			setCursor(pixelFromEvent(event));
			return;
		}

		if (panning) {
			panning = false;
			releasePointer(event);
			return;
		}

		if (movingSelection) {
			finishSelectionMove();
			releasePointer(event);
			return;
		}

		if (selecting) {
			selecting = false;
			selectStart = null;
			selectAdditive = false;
			selectSubtractive = false;
			selectBaseMask = null;
			releasePointer(event);
			return;
		}

		if (lassoDragging) {
			lassoDragging = false;
			releasePointer(event);
			return;
		}

		if (drawing) {
			stopSpray();
			const tool = strokeTool;
			if (CONTINUOUS_PAINT_TOOLS.has(tool)) {
				drawing = false;
				for (const session of motionSessions) finalizeMotionSession(session);
				clearMotionSessions();
				editor.touch();
			} else if (tool === "gradient") {
				ensureDeferredTargetForActiveFrame();
				drawing = false;
				if (deferredChanged) {
					commitDeferredTarget(TOOL_BY_ID.gradient.label, true);
				} else {
					discardDeferredTarget(true);
				}
			} else if (tool === "shape" || tool === "line") {
				ensureDeferredTargetForActiveFrame();
				drawing = false;
				if (deferredTarget && deferredPreviewDirty) {
					commitDeferredTarget(TOOL_BY_ID[tool].label);
				} else {
					discardDeferredTarget(true);
				}
			} else {
				drawing = false;
			}
			strokePixelPerfect = false;
			strokeMirrors = [];
			strokeRadial = null;
			start = null;
			last = null;
			strokeBuffer = null;
			strokeOutside = null;
		}
		commitTilemapPixelSession();
		releasePointer(event);
		setCursor(pixelFromEvent(event));
	}

	function handlePointerLeave(): void {
		pointerScreen = null;
		mouseGuidePoint = null;
		if (
			drawing ||
			tileDrawing ||
			selecting ||
			lassoDragging ||
			movingSelection ||
			panning ||
			transformActive ||
			draggingRotationPivot ||
			guideDrag ||
			sliceDrag ||
			cropDrag
		) {
			return;
		}
		if (editor.tool === "slice") sliceCursor = "cursor-crosshair";
		if (editor.tool === "crop") cropCursor = "cursor-crosshair";
		setCursor(null);
		hoveringMirror = null;
		hoveringRadialCenter = false;
		hoveringReference = false;
		hoveredHandle = null;
		hoveringSelection = false;
		hovering3dObject = false;
		hovering3dGizmo = "none";
		if (editor.hovered3dObjectId) editor.hovered3dObjectId = null;
		clearGuideHover();
		if (editor.tool === "lasso") lassoHover = null;
	}

	function handleStagePointerDown(event: PointerEvent): void {
		if (event.button !== 0 || event.target === canvas) return;
		blurActiveInput();

		if (beginGuideInteraction(event, stage)) {
			if (curvePhase !== "idle") finishCurve();
			return;
		}

		const reference = referenceAtEvent(event);
		if (reference) {
			beginReferenceDrag(event, reference, stage);
			return;
		}

		if (radialCenterAtEvent(event)) {
			event.preventDefault();
			draggingRadialCenter = true;
			hoveringRadialCenter = true;
			capturePointer(event, stage);
			return;
		}

		const mirror = mirrorAtEvent(event);
		if (mirror) {
			event.preventDefault();
			draggingMirror = mirror.kind;
			capturePointer(event, stage);
			return;
		}

		// Selection handles can sit just outside the canvas; allow skewing and
		// rotating there just like over the canvas.
		const selectionTool = editor.toolForButton(0);
		if (
			isSelectionTool(selectionTool) &&
			isEditable() &&
			(editor.selection || editor.floating) &&
			!event.shiftKey &&
			!event.ctrlKey &&
			!event.metaKey
		) {
			const docPoint = documentPointFromEvent(event);
			const handle = docPoint ? handleAtPoint(docPoint) : null;
			if (handle === "pivot") {
				event.preventDefault();
				beginRotationPivotDrag(docPoint!);
				capturePointer(event, stage);
				return;
			}
			if (handle) {
				event.preventDefault();
				beginSelectionTransform(handle, docPoint!);
				capturePointer(event, stage);
				return;
			}
		}

		if (isSelectionTool(selectionTool)) {
			clearRotationPivot();
			editor.clearSelection();
		}
		if (editor.tool === "slice") editor.selectSlice(null);
	}

	function handleStagePointerMove(event: PointerEvent): void {
		if (event.target === canvas) return;

		updateMouseGuidePointer(event);

		if (draggingRotationPivot) {
			updateRotationPivotDrag(event);
			return;
		}

		if (transformActive) {
			const docPoint = documentPointFromEvent(event);
			if (docPoint) updateTransform(docPoint, event);
			return;
		}

		if (guideDrag) {
			updateGuideDrag(event);
			return;
		}

		if (draggingReference) {
			updateReferenceDrag(event);
			return;
		}

		if (draggingRadialCenter) {
			updateRadialCenterDrag(event);
			return;
		}

		if (draggingMirror) {
			updateMirrorDrag(event);
			return;
		}

		if (panning || movingSelection || selecting || lassoDragging || drawing) return;
		updateGuideHover(event);
		hoveringReference = referenceAtEvent(event) !== null;
		hoveringRadialCenter = radialCenterAtEvent(event);
		hoveringMirror = mirrorAtEvent(event)?.kind ?? null;
		if (editor.tool === "slice") updateSliceHover(event);
		if (editor.tool === "crop") updateCropHover(event);
		if (isSelectionTool(editor.tool) && isEditable() && (editor.selection || editor.floating)) {
			const docPoint = documentPointFromEvent(event);
			hoveredHandle = docPoint ? handleAtPoint(docPoint) : null;
			hoveringSelection = false;
		}
	}

	function handleStagePointerUp(event: PointerEvent): void {
		if (event.target === canvas) return;
		if (draggingRotationPivot) {
			finishRotationPivotDrag(event, stage);
			return;
		}
		if (transformActive) {
			finishSelectionTransform();
			releasePointer(event, stage);
			return;
		}
		if (guideDrag) {
			finishGuideDrag(event, stage);
			return;
		}
		if (draggingReference) {
			finishReferenceDrag(event, stage);
			return;
		}
		if (draggingRadialCenter) {
			draggingRadialCenter = false;
			releasePointer(event, stage);
			return;
		}
		if (!draggingMirror) return;
		draggingMirror = null;
		releasePointer(event, stage);
	}

	function handleStagePointerLeave(): void {
		if (
			draggingReference ||
			draggingMirror ||
			draggingRadialCenter ||
			guideDrag ||
			sliceDrag ||
			cropDrag ||
			transformActive ||
			draggingRotationPivot
		) {
			return;
		}
		mouseGuidePoint = null;
		hoveringReference = false;
		hoveringMirror = null;
		hoveringRadialCenter = false;
		hoveredHandle = null;
		hoveringSelection = false;
		if (editor.tool === "slice") sliceCursor = "cursor-crosshair";
		if (editor.tool === "crop") cropCursor = "cursor-crosshair";
		clearGuideHover();
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (event.key === "Escape" && lassoPoints.length > 0) resetLasso();
		if (!isoOrigin) return;
		if (event.key === "Escape") {
			event.preventDefault();
			resetIsoBox();
			return;
		}
		if (
			(event.key === "Control" || event.key === "Meta") &&
			!event.repeat
		) {
			event.preventDefault();
			removeLastIsoPoint();
		}
	}
</script>

<section class="relative min-h-0 flex-1 overflow-hidden bg-muted/20">
	<div
		class={cn("canvas-stage absolute inset-0 overflow-hidden", stageCursor)}
		bind:this={stage}
		role="presentation"
		onwheel={handleWheel}
		onpointerdown={handleStagePointerDown}
		onpointermove={handleStagePointerMove}
		onpointerup={handleStagePointerUp}
		onpointercancel={handleStagePointerUp}
		onpointerleave={handleStagePointerLeave}
	>
		<div
			class="absolute left-1/2 top-1/2 shadow-xl ring-1 ring-border/70"
			style:width={`${canvasWidth}px`}
			style:height={`${canvasHeight}px`}
			style:transform={`translate(calc(-50% + ${editor.panX}px), calc(-50% + ${editor.panY}px)) rotate(${editor.rotation}deg)`}
		>
			<div
				class="checkerboard checkerboard-lg absolute inset-0"
				style={preferences.checkerMode === "pixel"
					? `--checker-tile-width: ${2 * preferences.checkerPixelWidth * zoom}px; --checker-tile-height: ${2 * preferences.checkerPixelHeight * zoom}px`
					: undefined}
			></div>

			{#each editor.doc.references as reference (reference.id)}
				{#if reference.visible}
					<ReferenceBoardImage
						{reference}
						{zoom}
						active={reference.id === editor.activeReferenceId}
					/>
				{/if}
			{/each}

			<canvas
				bind:this={onionCanvas}
				class="pointer-events-none absolute inset-0 block"
				style:width={`${canvasWidth}px`}
				style:height={`${canvasHeight}px`}
				aria-hidden="true"
			></canvas>

			<canvas
				bind:this={canvas}
				class={cn("relative block touch-none select-none", canvasCursor)}
				style:width={`${canvasWidth}px`}
				style:height={`${canvasHeight}px`}
				onpointerdown={handlePointerDown}
				onpointermove={handlePointerMove}
				onpointerup={handlePointerUp}
				onpointercancel={handlePointerUp}
				onpointerleave={handlePointerLeave}
				onmousedown={(event) => {
					if (event.button === 1) event.preventDefault();
				}}
				oncontextmenu={(event) => event.preventDefault()}
				aria-label="Pixel art canvas"
			></canvas>

			<canvas
				bind:this={overlayCanvas}
				class="pointer-events-none absolute block"
				style:left={`${-overlayPad.left * zoom}px`}
				style:top={`${-overlayPad.top * zoom}px`}
				style:width={`${(editor.doc.width + overlayPad.left + overlayPad.right) * zoom}px`}
				style:height={`${(editor.doc.height + overlayPad.top + overlayPad.bottom) * zoom}px`}
				aria-hidden="true"
			></canvas>

			<Gizmos3D {zoom} />

			<canvas
				bind:this={gridCanvas}
				class="pointer-events-none absolute inset-0 block"
				style:width={`${canvasWidth}px`}
				style:height={`${canvasHeight}px`}
				aria-hidden="true"
			></canvas>

			{#if editor.tool === "text" && isDrawable && editor.cursor && textPreviewPixels}
				<div
					class="pointer-events-none absolute inset-0 overflow-hidden"
					aria-hidden="true"
				>
					<canvas
						bind:this={textPreviewCanvas}
						class="absolute block opacity-75 [image-rendering:pixelated]"
						style:left={`${editor.cursor.x * zoom}px`}
						style:top={`${editor.cursor.y * zoom}px`}
						style:width={`${textPreviewPixels.width * zoom}px`}
						style:height={`${textPreviewPixels.height * zoom}px`}
					></canvas>
				</div>
			{/if}

			{#if editor.cursor && isTilemapDrawable && tileCursor && showBrushCursor}
				<div
					class="pointer-events-none absolute border-2 border-primary/80 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
					style:left={`${tileCursor.left}px`}
					style:top={`${tileCursor.top}px`}
					style:width={`${tileCursor.width}px`}
					style:height={`${tileCursor.height}px`}
					aria-hidden="true"
				></div>
			{/if}

			{#if editor.cursor && isDrawable && showBrushCursor}
				{#if areaToolRadius > 0}
					<div
						class="pointer-events-none absolute rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
						style:left={`${(editor.cursor.x - areaToolRadius) * zoom}px`}
						style:top={`${(editor.cursor.y - areaToolRadius) * zoom}px`}
						style:width={`${(areaToolRadius * 2 + 1) * zoom}px`}
						style:height={`${(areaToolRadius * 2 + 1) * zoom}px`}
					></div>
				{:else if brushPreviewMask && editor.showBrushPreview}
					<canvas
						bind:this={brushPreviewCanvas}
						class="pointer-events-none absolute block"
						style:left={`${(editor.cursor.x - brushPreviewOffsetX) * zoom}px`}
						style:top={`${(editor.cursor.y - brushPreviewOffsetY) * zoom}px`}
						style:width={`${brushPreviewWidth}px`}
						style:height={`${brushPreviewHeight}px`}
						aria-hidden="true"
					></canvas>
				{:else}
					<div
						class="pointer-events-none absolute border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
						style:left={`${(editor.cursor.x - cursorOffset) * zoom}px`}
						style:top={`${(editor.cursor.y - cursorOffset) * zoom}px`}
						style:width={`${brushCursorSize * zoom}px`}
						style:height={`${brushCursorSize * zoom}px`}
					></div>
				{/if}
			{/if}
		</div>

		{#if pointerScreen && showToolCursor}
			{#if editor.doubleToolEnabled}
				<div
					class="pointer-events-none absolute z-20 flex size-7 items-center justify-center rounded-md border bg-background/90 shadow-sm"
					style:left={`${pointerScreen.x - 32}px`}
					style:top={`${pointerScreen.y + 12}px`}
					style:border-color={LEFT_SLOT_COLOR}
					aria-hidden="true"
				>
					<ToolIcon tool={editor.leftTool} class="size-4" />
				</div>
				<div
					class="pointer-events-none absolute z-20 flex size-7 items-center justify-center rounded-md border bg-background/90 shadow-sm"
					style:left={`${pointerScreen.x + 4}px`}
					style:top={`${pointerScreen.y + 12}px`}
					style:border-color={RIGHT_SLOT_COLOR}
					aria-hidden="true"
				>
					<ToolIcon tool={editor.rightTool} class="size-4" />
				</div>
			{:else}
				<div
					class="pointer-events-none absolute z-20 flex size-7 items-center justify-center rounded-md border bg-background/90 shadow-sm"
					style:left={`${pointerScreen.x - 32}px`}
					style:top={`${pointerScreen.y + 12}px`}
					aria-hidden="true"
				>
					<ToolIcon tool={editor.tool} class="size-4" />
				</div>
			{/if}
		{/if}

		<canvas
			bind:this={mirrorCanvas}
			class="pointer-events-none absolute inset-0 h-full w-full"
			aria-hidden="true"
		></canvas>

		<canvas
			bind:this={celBoundsCanvas}
			class="pointer-events-none absolute inset-0 h-full w-full"
			aria-hidden="true"
		></canvas>

		<canvas
			bind:this={rulerCanvas}
			class="pointer-events-none absolute inset-0 h-full w-full"
			aria-hidden="true"
		></canvas>

		{#if editor.showRulers && rulerReadout}
			<div
				class="pointer-events-none absolute z-30 rounded-md border bg-background/95 px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-foreground shadow-sm backdrop-blur"
				style:left={`${rulerReadout.x}px`}
				style:top={`${rulerReadout.y}px`}
				aria-hidden="true"
			>
				{rulerReadout.text}
			</div>
		{/if}
	</div>

	<Preview />
	<ReferenceBoardPanel />

	<div
		class="absolute bottom-3 left-3 flex items-center gap-0.5 rounded-full border bg-background/90 p-1 shadow-sm backdrop-blur"
	>
		<Button
			variant={editor.showGrid ? "secondary" : "ghost"}
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => (editor.showGrid = !editor.showGrid)}
			title="Toggle grid"
			aria-label="Toggle grid"
			aria-pressed={editor.showGrid}
		>
			<Grid2x2 class="size-3.5" />
		</Button>
		<Button
			variant={editor.showPixelGrid ? "secondary" : "ghost"}
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => (editor.showPixelGrid = !editor.showPixelGrid)}
			title="Toggle pixel grid"
			aria-label="Toggle pixel grid"
			aria-pressed={editor.showPixelGrid}
		>
			<Grid3x3 class="size-3.5" />
		</Button>
		<Separator orientation="vertical" class="mx-0.5 h-5 self-center" />
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => stepGridSize(-1)}
			disabled={editor.gridWidth <= GRID_MIN}
			title="Decrease grid size"
			aria-label="Decrease grid size"
		>
			<Minus class="size-3.5" />
		</Button>
		<select
			class="h-6 cursor-pointer rounded-full bg-transparent px-1.5 font-mono text-[0.6875rem] tabular-nums text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			value={gridPresetValue}
			onchange={(event) => {
				const value = (event.currentTarget as HTMLSelectElement).value;
				if (value !== "custom") editor.setGridSize(Number(value));
			}}
			title="Grid cell size in document pixels"
			aria-label="Grid cell size"
		>
			{#each GRID_SIZES as size (size)}
				<option value={String(size)}>{size}×{size}</option>
			{/each}
			{#if gridPresetValue === "custom"}
				<option value="custom">{editor.gridWidth}×{editor.gridHeight}</option>
			{/if}
		</select>
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => stepGridSize(1)}
			disabled={editor.gridWidth >= GRID_MAX}
			title="Increase grid size"
			aria-label="Increase grid size"
		>
			<Plus class="size-3.5" />
		</Button>
		<Separator orientation="vertical" class="mx-0.5 h-5 self-center" />
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => (editor.gridSettingsOpen = true)}
			title="Grid settings"
			aria-label="Grid settings"
		>
			<Settings2 class="size-3.5" />
		</Button>
	</div>

	<div
		class="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-full border bg-background/90 p-1 shadow-sm backdrop-blur"
	>
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => editor.rotateBy(-15)}
			disabled={editor.rotation <= -180}
			title="Rotate left 15°"
			aria-label="Rotate left 15 degrees"
		>
			<RotateCcw class="size-3.5" />
		</Button>
		<select
			class="h-6 min-w-14 cursor-pointer rounded-full bg-transparent px-1 font-mono text-[0.6875rem] tabular-nums text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
			value={editor.rotation}
			onchange={(event) =>
				editor.setRotation(Number((event.currentTarget as HTMLSelectElement).value))}
			title="Canvas rotation"
			aria-label="Canvas rotation"
		>
			{#each ROTATION_OPTIONS as angle (angle)}
				<option value={angle}>{angle}°</option>
			{/each}
		</select>
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => editor.rotateBy(15)}
			disabled={editor.rotation >= 180}
			title="Rotate right 15°"
			aria-label="Rotate right 15 degrees"
		>
			<RotateCw class="size-3.5" />
		</Button>
		<Separator orientation="vertical" class="mx-1 h-4" />
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => editor.zoomOut()}
			title="Zoom out"
			aria-label="Zoom out"
		>
			<ZoomOut class="size-3.5" />
		</Button>
		<button
			type="button"
			class="min-w-11 rounded-full px-1.5 py-0.5 font-mono text-[0.6875rem] tabular-nums text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
			onclick={() => editor.fitToWindow()}
			title="Fit to window"
		>
			{zoom}×
		</button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => editor.zoomIn()}
			title="Zoom in"
			aria-label="Zoom in"
		>
			<ZoomIn class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="rounded-full text-muted-foreground"
			onclick={() => editor.fitToWindow()}
			title="Fit to window"
			aria-label="Fit to window"
		>
			<Maximize2 class="size-3.5" />
		</Button>
	</div>
</section>

<svelte:window onkeydown={handleWindowKeydown} />
