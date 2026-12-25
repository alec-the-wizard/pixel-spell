<script lang="ts">
	import ArrowDown from "@lucide/svelte/icons/arrow-down";
	import ArrowLeft from "@lucide/svelte/icons/arrow-left";
	import ArrowLeftRight from "@lucide/svelte/icons/arrow-left-right";
	import ArrowRight from "@lucide/svelte/icons/arrow-right";
	import ArrowUp from "@lucide/svelte/icons/arrow-up";
	import BellPlus from "@lucide/svelte/icons/bell-plus";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Columns2PlusRight from "@lucide/svelte/icons/columns-2-plus-right";
	import Copy from "@lucide/svelte/icons/copy";
	import Eye from "@lucide/svelte/icons/eye";
	import EyeOff from "@lucide/svelte/icons/eye-off";
	import Film from "@lucide/svelte/icons/film";
	import FolderInput from "@lucide/svelte/icons/folder-input";
	import FolderOutput from "@lucide/svelte/icons/folder-output";
	import FolderPlus from "@lucide/svelte/icons/folder-plus";
	import LayoutGridPlus from "@lucide/svelte/icons/layout-grid-plus";
	import Ghost from "@lucide/svelte/icons/ghost";
	import Lock from "@lucide/svelte/icons/lock";
	import LockOpen from "@lucide/svelte/icons/lock-open";
	import Link2 from "@lucide/svelte/icons/link-2";
	import Link2Off from "@lucide/svelte/icons/link-2-off";
	import PackagePlus from "@lucide/svelte/icons/package-plus";
	import Pause from "@lucide/svelte/icons/pause";
	import Play from "@lucide/svelte/icons/play";
	import Plus from "@lucide/svelte/icons/plus";
	import Repeat from "@lucide/svelte/icons/repeat";
	import RepeatOff from "@lucide/svelte/icons/repeat-off";
	import Rows2PlusBottom from "@lucide/svelte/icons/rows-2-plus-bottom";
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import SkipBack from "@lucide/svelte/icons/skip-back";
	import SkipForward from "@lucide/svelte/icons/skip-forward";
	import Tag from "@lucide/svelte/icons/tag";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { untrack } from "svelte";
	import { Badge } from "$lib/components/ui/badge/index.js";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Separator } from "$lib/components/ui/separator/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { normalizeAnimationMode } from "$lib/editor/doc.js";
	import { preferences } from "$lib/editor/preferences.svelte.js";
	import { tagColor } from "$lib/editor/tags.js";
	import type { AnimationTag, Layer } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";
	import DuplicateFramesDialog from "./DuplicateFramesDialog.svelte";
	import FramePropertiesDialog from "./FramePropertiesDialog.svelte";
	import GroupEffectDialog from "./GroupEffectDialog.svelte";
	import LayerPropertiesDialog from "./LayerPropertiesDialog.svelte";
	import CelPropertiesDialog from "./CelPropertiesDialog.svelte";
	import TagPropertiesDialog from "./TagPropertiesDialog.svelte";
	import TimelineLayerRow, { LAYER_INDENT } from "./TimelineLayerRow.svelte";

	let framePropertiesOpen = $state(false);
	let layerPropertiesOpen = $state(false);
	let duplicateFramesOpen = $state(false);
	let celPropertiesOpen = $state(false);
	let tagPropertiesOpen = $state(false);
	let tagDialogTagId = $state<string | null>(null);
	let tagDialogCreateNew = $state(false);
	let celPropertiesTarget = $state<{ layerId: string; frameIndex: number } | null>(
		null,
	);
	let effectDialogOpen = $state(false);
	let effectDialogLayerId = $state<string | null>(null);
	let effectDialogEffectId = $state<string | null>(null);

	function openGroupEffect(layerId: string, effectId: string): void {
		effectDialogLayerId = layerId;
		effectDialogEffectId = effectId;
		effectDialogOpen = true;
	}

	let contextMenu = $state<
		| { kind: "frame"; x: number; y: number; frameIndex: number }
		| { kind: "layer"; x: number; y: number; layerId: string }
		| {
				kind: "cel";
				x: number;
				y: number;
				layerId: string;
				frameIndex: number;
		  }
		| null
	>(null);

	/** The rendered context-menu element, measured to clamp it into the viewport. */
	let menuElement = $state<HTMLElement | null>(null);

	/** Cel where a left-button block selection started, if any. */
	let celDrag = $state<{ layerId: string; frameIndex: number } | null>(null);

	let draggingFrames = $state(false);
	let dragOverIndex = $state<number | null>(null);
	let dragOverSide = $state<"before" | "after">("before");

	let draggingLayerId = $state<string | null>(null);
	let dropIndicator = $state<{
		targetId: string;
		mode: "before" | "after" | "into";
	} | null>(null);

	/** Ids of the dragged layer's subtree, used to reject invalid drop targets. */
	let dragSourceIds = $derived.by(() => {
		if (!draggingLayerId) return null;
		return editor.layerSubtreeIds(draggingLayerId);
	});

	const MENU_ITEM_CLASS =
		"flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs outline-none hover:bg-accent focus-visible:bg-accent disabled:pointer-events-none disabled:opacity-40";
	const MENU_DANGER_CLASS =
		"flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-destructive outline-none hover:bg-destructive/10 focus-visible:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40";

	const ONION_TINT_PRESETS = [
		{ id: "red-green", label: "Red / green", previous: "#ef4444", next: "#22c55e" },
		{ id: "amber-blue", label: "Amber / blue", previous: "#f59e0b", next: "#3b82f6" },
		{ id: "violet-teal", label: "Violet / teal", previous: "#8b5cf6", next: "#14b8a6" },
		{ id: "grayscale", label: "Grayscale", previous: "#71717a", next: "#a1a1aa" },
	];

	const ANIMATION_MODE_OPTIONS = [
		{ id: "forward", label: "Forward" },
		{ id: "backward", label: "Backward" },
		{ id: "ping-pong", label: "Ping-pong" },
	] as const;

	let animationModeLabel = $derived(
		ANIMATION_MODE_OPTIONS.find((option) => option.id === editor.animationMode)
			?.label ?? "Forward",
	);

	interface TagLaneSegment {
		start: number;
		end: number;
		tag: AnimationTag | null;
	}
	let tagLanes = $derived.by(() => {
		const tags = [...editor.tags].sort(
			(a, b) => a.from - b.from || a.to - b.to || a.name.localeCompare(b.name),
		);
		const lanes: TagLaneSegment[][] = [];
		for (const tag of tags) {
			let laneIndex = 0;
			while (true) {
				const lane = lanes[laneIndex];
				if (!lane) {
					lanes.push([{ start: tag.from, end: tag.to, tag }]);
					break;
				}
				const last = lane[lane.length - 1]!;
				if (last.end < tag.from) {
					lane.push({ start: tag.from, end: tag.to, tag });
					break;
				}
				laneIndex++;
			}
		}
		if (lanes.length === 0) lanes.push([]);
		return lanes;
	});
	let tagRowHeight = $derived(tagLanes.length * 24);

	// Timeline virtualization: only the layer rows and frame columns that are
	// actually visible (plus a little overscan) are rendered. The sticky header
	// and layer column remain, and spacer cells preserve the scroll extents.
	const BASE_LAYER_COLUMN_WIDTH = 240;
	const FRAME_COLUMN_WIDTH = 56; // w-14
	const LAYER_ROW_HEIGHT = 56; // h-14
	const OVERSCAN = 4;
	const uiScale = $derived(preferences.scale);
	const frameColumnWidth = $derived(FRAME_COLUMN_WIDTH * uiScale);
	const layerRowHeight = $derived(LAYER_ROW_HEIGHT * uiScale);

	/** Deepest nesting level, so the layer column can grow to fit its guides. */
	let maxLayerDepth = $derived.by(() => {
		const parents = new Map(
			editor.doc.layers.map((layer) => [layer.id, layer.parentId]),
		);
		let max = 0;
		for (const layer of editor.doc.layers) {
			let depth = 0;
			let parentId = layer.parentId;
			// Guard against corrupted or cyclic parent links.
			while (parentId && depth < 64) {
				depth++;
				parentId = parents.get(parentId);
			}
			max = Math.max(max, depth);
		}
		return max;
	});
	let layerColumnWidth = $derived(
		(BASE_LAYER_COLUMN_WIDTH + maxLayerDepth * LAYER_INDENT) * uiScale,
	);

	let scrollElement = $state<HTMLDivElement | null>(null);
	let scrollLeft = $state(0);
	let scrollTop = $state(0);
	// Start "unbounded" so the first paint renders everything; the effect below
	// measures the real viewport and virtualizes from then on.
	let viewportWidth = $state(10_000);
	let viewportHeight = $state(10_000);

	let firstFrame = $derived(
		Math.max(
			0,
			Math.floor(scrollLeft / frameColumnWidth) - OVERSCAN,
		),
	);
	let lastFrame = $derived(
		Math.min(
			editor.doc.frames.length - 1,
			Math.max(
				firstFrame,
				Math.ceil(
					(scrollLeft + viewportWidth - layerColumnWidth) /
						frameColumnWidth,
				) +
					OVERSCAN -
					1,
			),
		),
	);
	let visibleFrames = $derived(
		lastFrame >= firstFrame
			? editor.doc.frames.slice(firstFrame, lastFrame + 1)
			: [],
	);
	let leadingFrameCols = $derived(firstFrame);
	let trailingFrameCols = $derived(
		Math.max(0, editor.doc.frames.length - 1 - lastFrame),
	);

	/** Layers in display (top-to-bottom) order, as the table renders them. */
	let displayLayers = $derived(editor.timelineLayers);

	let firstLayer = $derived(
		Math.max(0, Math.floor(scrollTop / layerRowHeight) - OVERSCAN),
	);
	let lastLayer = $derived(
		Math.min(
			displayLayers.length - 1,
			Math.max(
				firstLayer,
				Math.ceil((scrollTop + viewportHeight) / layerRowHeight) +
					OVERSCAN -
					1,
			),
		),
	);
	let visibleLayers = $derived(
		lastLayer >= firstLayer
			? displayLayers.slice(firstLayer, lastLayer + 1)
			: [],
	);
	let leadingLayerRows = $derived(firstLayer);
	let trailingLayerRows = $derived(
		Math.max(0, displayLayers.length - 1 - lastLayer),
	);

	let windowedTagLanes = $derived.by(() => {
		const first = firstFrame;
		const last = lastFrame;
		if (last < first) return [];
		return tagLanes.map((lane) => {
			const segments: {
				start: number;
				end: number;
				colSpan: number;
				tag: AnimationTag | null;
				labeled: boolean;
			}[] = [];
			let cursor = first;
			while (cursor <= last) {
				const tag =
					lane.find((entry) => cursor >= entry.start && cursor <= entry.end)
						?.tag ?? null;
				if (!tag) {
					let end = cursor;
					while (
						end + 1 <= last &&
						!lane.some(
							(entry) => end + 1 >= entry.start && end + 1 <= entry.end,
						)
					) {
						end++;
					}
					segments.push({
						start: cursor,
						end,
						colSpan: end - cursor + 1,
						tag: null,
						labeled: false,
					});
					cursor = end + 1;
					continue;
				}
				const end = Math.min(last, tag.to);
				segments.push({
					start: cursor,
					end,
					colSpan: end - cursor + 1,
					tag,
					labeled: tag.from >= first && cursor === tag.from,
				});
				cursor = end + 1;
			}
			return segments;
		});
	});

	function updateScroll(): void {
		const element = scrollElement;
		if (!element) return;
		scrollLeft = element.scrollLeft;
		scrollTop = element.scrollTop;
	}

	$effect(() => {
		const element = scrollElement;
		if (!element) return;
		viewportWidth = element.clientWidth;
		viewportHeight = element.clientHeight;
		scrollLeft = element.scrollLeft;
		scrollTop = element.scrollTop;
		const observer = new ResizeObserver(() => {
			viewportWidth = element.clientWidth;
			viewportHeight = element.clientHeight;
		});
		observer.observe(element);
		return () => observer.disconnect();
	});

	let contextTitle = $derived.by(() => {
		if (!contextMenu) return "";
		if (contextMenu.kind === "layer") {
			return `Layer · ${editor.activeLayer.name}`;
		}
		const indices = editor.selectedFrameIndices;
		const frameLabel =
			indices.length <= 1
				? `Frame ${contextMenu.frameIndex + 1}`
				: `Frames ${indices[0]! + 1}–${indices[indices.length - 1]! + 1} · ${indices.length} selected`;
		if (contextMenu.kind === "cel") {
			return `${editor.activeLayer.name} · ${frameLabel}`;
		}
		return frameLabel;
	});

	$effect(() => {
		if (!editor.playing) return;
		if (editor.doc.frames.length <= 1) return;

		// Track everything that defines the playback sequence so changing the
		// selection, mode, loop setting, or timing restarts it.
		editor.doc.fps;
		editor.doc.animationMode;
		editor.doc.animationLoop;
		editor.frameSelection;
		editor.activeTagId;
		editor.tags
			.map(
				(tag) =>
					`${tag.id}:${tag.from}:${tag.to}:${tag.direction ?? ""}:${tag.repeat ?? ""}`,
			)
			.join("|");
		editor.doc.frames.map((frame) => frame.duration ?? 0).join(",");

		untrack(() => editor.preparePlayback());

		let timer: number | undefined;
		const tick = (): void => {
			const frame = editor.nextPlaybackFrame();
			if (frame === null) {
				editor.stopPlayback();
				return;
			}
			editor.selectFrame(frame, { preserveSelection: true });
			timer = window.setTimeout(
				tick,
				Math.max(10, editor.frameDurationAt(frame)),
			);
		};
		timer = window.setTimeout(
			tick,
			Math.max(
				10,
				untrack(() => editor.frameDurationAt(editor.activeFrame)),
			),
		);

		return () => {
			if (timer !== undefined) window.clearTimeout(timer);
		};
	});

	function handleFrameClick(event: MouseEvent, index: number): void {
		if (event.shiftKey) {
			editor.selectFrame(index, { extend: true });
		} else {
			editor.selectFrame(index);
		}
	}

	/**
	 * Initial menu position, at the pointer. A `$effect` re-clamps it to the
	 * actual measured menu size so it stays inside the viewport.
	 */
	function menuCoordinates(event: MouseEvent): { x: number; y: number } {
		return { x: event.clientX, y: event.clientY };
	}

	// Clamp the context menu to the viewport using its real rendered size. This
	// replaces a fixed size estimate that pushed menus far from the pointer.
	$effect(() => {
		const menu = menuElement;
		if (!menu || !contextMenu) return;

		const margin = 8;
		const width = menu.offsetWidth;
		const height = menu.offsetHeight;
		const maxX = Math.max(margin, window.innerWidth - width - margin);
		const maxY = Math.max(margin, window.innerHeight - height - margin);
		const x = Math.min(Math.max(margin, contextMenu.x), maxX);
		const y = Math.min(Math.max(margin, contextMenu.y), maxY);

		if (x !== contextMenu.x || y !== contextMenu.y) {
			contextMenu = { ...contextMenu, x, y };
		}
	});

	function openFrameContextMenu(event: MouseEvent, index: number): void {
		event.preventDefault();
		contextMenu = {
			kind: "frame",
			...menuCoordinates(event),
			frameIndex: index,
		};
	}

	function handleHeaderContextMenu(event: MouseEvent, index: number): void {
		if (editor.isFrameSelected(index)) {
			editor.selectFrame(index, { preserveSelection: true });
		} else {
			editor.selectFrame(index);
		}
		openFrameContextMenu(event, index);
	}

	function handleTagContextMenu(event: MouseEvent, tagId: string): void {
		const tag = editor.tags.find((item) => item.id === tagId);
		if (!tag) return;
		editor.selectTag(tagId);
		openFrameContextMenu(event, tag.from);
	}

	function openTagProperties(tagId: string | null = null, createNew = false): void {
		tagDialogTagId = tagId;
		tagDialogCreateNew = createNew;
		tagPropertiesOpen = true;
	}

	function frameTagLabel(index: number): string {
		return editor
			.tagsAtFrame(index)
			.map((tag) => tag.name)
			.join(", ");
	}

	function handleCelPointerDown(
		event: PointerEvent,
		layerId: string,
		frameIndex: number,
	): void {
		if (event.button !== 0) return;
		if (event.shiftKey) {
			editor.extendCelSelection(layerId, frameIndex);
			return;
		}
		celDrag = { layerId, frameIndex };
		editor.selectCel(layerId, frameIndex);
		// Prevent native text/image selection while dragging across cels.
		event.preventDefault();
	}

	function handleCelPointerEnter(layerId: string, frameIndex: number): void {
		if (!celDrag) return;
		if (celDrag.layerId === layerId && celDrag.frameIndex === frameIndex) return;
		editor.selectCelRange(
			celDrag.layerId,
			celDrag.frameIndex,
			layerId,
			frameIndex,
		);
	}

	function endCelDrag(): void {
		celDrag = null;
	}

	function handleCelContextMenu(
		event: MouseEvent,
		layerId: string,
		frameIndex: number,
	): void {
		event.preventDefault();
		if (editor.isLayerSelected(layerId)) {
			editor.selectLayer(layerId, { preserveSelection: true });
		} else {
			editor.selectLayer(layerId);
		}
		if (editor.isFrameSelected(frameIndex)) {
			editor.selectFrame(frameIndex, { preserveSelection: true });
		} else {
			editor.selectFrame(frameIndex);
		}
		contextMenu = {
			kind: "cel",
			...menuCoordinates(event),
			layerId,
			frameIndex,
		};
	}

	function handleLayerContextMenu(event: MouseEvent, layer: Layer): void {
		event.preventDefault();
		if (editor.isLayerSelected(layer.id)) {
			editor.selectLayer(layer.id, { preserveSelection: true });
		} else {
			editor.selectLayer(layer.id);
		}
		contextMenu = {
			kind: "layer",
			...menuCoordinates(event),
			layerId: layer.id,
		};
	}

	function openLayerProperties(layer: Layer): void {
		editor.selectLayer(layer.id);
		layerPropertiesOpen = true;
	}

	function openCelProperties(layerId: string, frameIndex: number): void {
		editor.selectCel(layerId, frameIndex);
		celPropertiesTarget = { layerId, frameIndex };
		celPropertiesOpen = true;
	}

	function closeContextMenu(): void {
		contextMenu = null;
	}

	function runMenuAction(action: () => void): void {
		action();
		contextMenu = null;
	}

	function handleWindowPointerDown(event: PointerEvent): void {
		if (!contextMenu) return;
		const target = event.target;
		if (target instanceof Element && target.closest("[data-timeline-menu]")) return;
		contextMenu = null;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (!contextMenu || event.key !== "Escape") return;
		event.stopImmediatePropagation();
		contextMenu = null;
	}

	function beginFrameDrag(event: DragEvent, index: number): void {
		if (!editor.isFrameSelected(index)) editor.selectFrame(index);
		draggingFrames = true;
		dragOverIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", String(index));
		}
	}

	function updateFrameDrag(event: DragEvent, index: number): void {
		if (!draggingFrames) return;
		event.preventDefault();
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		dragOverIndex = index;
		dragOverSide =
			event.clientX < rect.left + rect.width / 2 ? "before" : "after";
		if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
	}

	function finishFrameDrag(event: DragEvent, index: number): void {
		if (!draggingFrames) return;
		event.preventDefault();
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const side = event.clientX < rect.left + rect.width / 2 ? "before" : "after";
		editor.moveFramesTo(index + (side === "after" ? 1 : 0));
		draggingFrames = false;
		dragOverIndex = null;
	}

	function endFrameDrag(): void {
		draggingFrames = false;
		dragOverIndex = null;
	}

	function beginLayerDrag(event: DragEvent, layer: Layer): void {
		editor.selectLayer(layer.id);
		draggingLayerId = layer.id;
		dropIndicator = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", layer.id);
		}
	}

	function updateLayerDrop(layer: Layer, mode: "before" | "after" | "into" | null): void {
		dropIndicator =
			mode === null ? null : { targetId: layer.id, mode };
	}

	function finishLayerDrop(layer: Layer, mode: "before" | "after" | "into"): void {
		const dragged = draggingLayerId;
		draggingLayerId = null;
		dropIndicator = null;
		if (!dragged || dragged === layer.id) return;
		if (mode === "into") {
			editor.moveLayerTo(dragged, { kind: "into", groupId: layer.id });
		} else {
			editor.moveLayerTo(dragged, { kind: mode, refId: layer.id });
		}
	}

	function endLayerDrag(): void {
		draggingLayerId = null;
		dropIndicator = null;
	}

	function tagBackground(tag: AnimationTag): string {
		return `color-mix(in oklab, ${tagColor(tag)} 16%, var(--background))`;
	}

	function tagDot(tag: AnimationTag): string {
		return tagColor(tag);
	}

	function tagSummary(tag: AnimationTag): string {
		const parts = [`${tag.name} · frames ${tag.from + 1}–${tag.to + 1}`];
		if (tag.direction) parts.push(tag.direction);
		if (tag.repeat) parts.push(`${tag.repeat}×`);
		return parts.join(" · ");
	}

	function onionPresetId(): string {
		const preset = ONION_TINT_PRESETS.find(
			(option) =>
				option.previous === editor.onionTintPrevious &&
				option.next === editor.onionTintNext,
		);
		return preset?.id ?? "custom";
	}

	function applyOnionPreset(id: string): void {
		const preset = ONION_TINT_PRESETS.find((option) => option.id === id);
		if (!preset) return;
		editor.setOnionTint("previous", preset.previous);
		editor.setOnionTint("next", preset.next);
	}
</script>

<section class="flex h-full min-h-0 min-w-0 flex-col bg-background">
	<header class="flex h-11 shrink-0 items-center gap-1.5 overflow-hidden border-b px-3">
		<Film class="size-4 text-muted-foreground" />
		<span class="text-xs font-medium">Timeline</span>
		<Badge
			variant="secondary"
			class="h-5 px-1.5 text-[0.625rem] tabular-nums"
			title={`${editor.doc.layers.length} layers, ${editor.frameCount} frames`}
		>
			{editor.doc.layers.length} × {editor.frameCount}
		</Badge>
		{#if editor.selectedFrameCount > 1}
			<Badge
				variant="outline"
				class="h-5 px-1.5 text-[0.625rem] tabular-nums"
				title={`${editor.selectedFrameCount} frames selected`}
			>
				{editor.selectedFrameCount} frames
			</Badge>
		{/if}
		{#if editor.selectedLayerCount > 1}
			<Badge
				variant="outline"
				class="h-5 px-1.5 text-[0.625rem] tabular-nums"
				title={`${editor.selectedLayerCount} layers selected`}
			>
				{editor.selectedLayerCount} layers
			</Badge>
		{/if}
		<Separator orientation="vertical" class="mx-1.5 h-5" />
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.addLayer()}
			title="Add Layer"
			aria-label="Add Layer"
		>
			<Plus class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.addAudioLayer()}
			title="Add Audio Layer"
			aria-label="Add Audio Layer"
		>
			<BellPlus class="size-3.5" />
		</Button>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent data-[state=open]:text-foreground"
				aria-label="Other layers"
				title="Other layers"
			>
				<ChevronDown class="size-3.5" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-52" align="start">
				<DropdownMenu.Label>Other layers</DropdownMenu.Label>
				<DropdownMenu.Item onSelect={() => editor.addLayer()}>
					<Rows2PlusBottom class="size-3.5 text-muted-foreground" />
					Add Pixel Layer
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.addGroup()}>
					<FolderPlus class="size-3.5 text-muted-foreground" />
					Add Group Layer
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.addTilemap()}>
					<LayoutGridPlus class="size-3.5 text-muted-foreground" />
					Add Tileset Layer
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.add3dLayer()}>
					<PackagePlus class="size-3.5 text-muted-foreground" />
					Add 3D Layer
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.addAudioLayer()}>
					<BellPlus class="size-3.5 text-muted-foreground" />
					Add Audio Layer
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.duplicateLayer()}
			title="Duplicate layer"
			aria-label="Duplicate layer"
		>
			<Copy class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.groupSelectedLayers()}
			title="Group selected layers"
			aria-label="Group selected layers"
		>
			<FolderInput class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.outdentSelectedLayers()}
			disabled={!editor.canOutdentSelectedLayers}
			title="Ungroup selected layers"
			aria-label="Ungroup selected layers"
		>
			<FolderOutput class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.moveLayerUp()}
			title="Move layer up"
			aria-label="Move layer up"
		>
			<ArrowUp class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.moveLayerDown()}
			title="Move layer down"
			aria-label="Move layer down"
		>
			<ArrowDown class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground hover:text-destructive"
			onclick={() => editor.deleteSelectedLayers()}
			disabled={!editor.canDeleteSelectedLayers}
			title="Delete selected layers"
			aria-label="Delete selected layers"
		>
			<Trash2 class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => (layerPropertiesOpen = true)}
			title="Layer properties"
			aria-label="Layer properties"
		>
			<Settings2 class="size-3.5" />
		</Button>

		<Separator orientation="vertical" class="mx-1.5 h-5" />
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.addFrame()}
			title="Add frame"
			aria-label="Add frame"
		>
			<Columns2PlusRight class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.duplicateFrames(0, 0)}
			title="Duplicate selected frames"
			aria-label="Duplicate selected frames"
		>
			<Copy class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.moveSelectedFrames(-1)}
			title="Move frames left"
			aria-label="Move selected frames left"
		>
			<ArrowLeft class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.moveSelectedFrames(1)}
			title="Move frames right"
			aria-label="Move selected frames right"
		>
			<ArrowRight class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground hover:text-destructive"
			onclick={() => editor.deleteSelectedFrames()}
			disabled={
				editor.frameCount <= 1 ||
				editor.selectedFrameCount >= editor.frameCount
			}
			title="Delete selected frames"
			aria-label="Delete selected frames"
		>
			<Trash2 class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => {
				const current = editor.tagsAtFrame(editor.activeFrame)[0] ?? null;
				openTagProperties(current?.id ?? null);
			}}
			title="Edit animation tags"
			aria-label="Edit animation tags"
		>
			<Tag class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => (framePropertiesOpen = true)}
			title="Frame properties"
			aria-label="Frame properties"
		>
			<Settings2 class="size-3.5" />
		</Button>

		<Separator orientation="vertical" class="mx-1.5 h-5" />
		<Button
			variant={editor.onionEnabled ? "secondary" : "ghost"}
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => editor.toggleOnion()}
			title="Toggle onion skin (O)"
			aria-label="Toggle onion skin"
			aria-pressed={editor.onionEnabled}
		>
			<Ghost class="size-3.5" />
		</Button>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="grid size-7 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				aria-label="Onion skin settings"
				title="Onion skin settings"
			>
				<ChevronDown class="size-3.5" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-60" align="start">
				<DropdownMenu.Label>Onion skin</DropdownMenu.Label>
				<DropdownMenu.CheckboxItem bind:checked={editor.onionEnabled}>
					Enabled
					<DropdownMenu.Shortcut>O</DropdownMenu.Shortcut>
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.onionShowPrevious}>
					Show previous frames
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.onionShowNext}>
					Show next frames
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.Separator />
				<DropdownMenu.Label>Range</DropdownMenu.Label>
				<DropdownMenu.RadioGroup
					value={String(editor.onionRange)}
					onValueChange={(value) => editor.setOnionRange(Number(value))}
				>
					{#each [1, 2, 3] as range (range)}
						<DropdownMenu.RadioItem value={String(range)} closeOnSelect>
							±{range} {range === 1 ? "frame" : "frames"}
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
				<DropdownMenu.Label>Opacity</DropdownMenu.Label>
				<DropdownMenu.RadioGroup
					value={String(Math.round(editor.onionOpacity * 100))}
					onValueChange={(value) =>
						editor.setOnionOpacity(Number(value) / 100)}
				>
					{#each [15, 30, 50] as percent (percent)}
						<DropdownMenu.RadioItem value={String(percent)} closeOnSelect>
							{percent}%
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
				<DropdownMenu.Label>Tint</DropdownMenu.Label>
				<DropdownMenu.RadioGroup
					value={onionPresetId()}
					onValueChange={applyOnionPreset}
				>
					{#each ONION_TINT_PRESETS as preset (preset.id)}
						<DropdownMenu.RadioItem value={preset.id} closeOnSelect>
							<span class="flex items-center gap-1.5">
								<span
									class="size-2 rounded-full"
									style:background={preset.previous}
								></span>
								<span
									class="size-2 rounded-full"
									style:background={preset.next}
								></span>
								{preset.label}
							</span>
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<div class="ml-auto flex items-center gap-0.5">
			<Button
				variant="ghost"
				size="icon-xs"
				class="text-muted-foreground"
				onclick={() => editor.previousFrame()}
				title="Previous frame"
				aria-label="Previous frame"
			>
				<SkipBack class="size-3.5" />
			</Button>
			<Button
				variant={editor.playing ? "secondary" : "ghost"}
				size="icon-xs"
				class="text-muted-foreground"
				onclick={() => editor.togglePlayback()}
				title={editor.playing ? "Pause" : "Play"}
				aria-label={editor.playing ? "Pause animation" : "Play animation"}
			>
				{#if editor.playing}
					<Pause class="size-3.5" />
				{:else}
					<Play class="size-3.5" />
				{/if}
			</Button>
			<Button
				variant="ghost"
				size="icon-xs"
				class="text-muted-foreground"
				onclick={() => editor.nextFrame()}
				title="Next frame"
				aria-label="Next frame"
			>
				<SkipForward class="size-3.5" />
			</Button>

			<div class="ml-1 flex items-center gap-1 text-[0.625rem] text-muted-foreground">
				<Input
					type="number"
					min={1}
					max={60}
					value={editor.doc.fps}
					onchange={(event) => editor.setFps(Number(event.currentTarget.value))}
					aria-label="Frames per second"
					title="Fallback frames per second for frames without a custom duration"
					class="h-6 w-12 px-1 text-center font-mono text-[0.6875rem]"
				/>
				<span>fps</span>
			</div>

			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="ml-0.5 flex h-6 items-center gap-1 rounded-md px-1.5 text-[0.625rem] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					aria-label={`Animation mode: ${animationModeLabel}`}
					title={`Animation mode: ${animationModeLabel}`}
				>
					{#if editor.animationMode === "forward"}
						<ArrowRight class="size-3.5" />
					{:else if editor.animationMode === "backward"}
						<ArrowLeft class="size-3.5" />
					{:else}
						<ArrowLeftRight class="size-3.5" />
					{/if}
					<span class="hidden sm:inline">{animationModeLabel}</span>
					<ChevronDown class="size-3" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-48" align="start">
					<DropdownMenu.Label>Animation mode</DropdownMenu.Label>
					<DropdownMenu.RadioGroup
						value={editor.animationMode}
						onValueChange={(value) =>
							editor.setAnimationMode(normalizeAnimationMode(value))}
					>
						{#each ANIMATION_MODE_OPTIONS as option (option.id)}
							<DropdownMenu.RadioItem value={option.id} closeOnSelect>
								{option.label}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>

			<Button
				variant={editor.animationLoop ? "secondary" : "ghost"}
				size="icon-xs"
				class="text-muted-foreground"
				onclick={() => editor.setAnimationLoop(!editor.animationLoop)}
				title={editor.animationLoop
					? "Loop animation: on"
					: "Loop animation: off"}
				aria-label={editor.animationLoop
					? "Disable animation looping"
					: "Enable animation looping"}
				aria-pressed={editor.animationLoop}
			>
				{#if editor.animationLoop}
					<Repeat class="size-3.5" />
				{:else}
					<RepeatOff class="size-3.5" />
				{/if}
			</Button>
		</div>
	</header>

	<div
		bind:this={scrollElement}
		class="min-h-0 flex-1 overflow-auto"
		onscroll={updateScroll}
	>
		<table
			class="w-full border-separate border-spacing-0"
			style="--layer-col-width: {layerColumnWidth}px"
		>
			<caption class="sr-only">Timeline: layers as rows, animation frames as columns</caption>
			<thead>
				{#each windowedTagLanes as segments, laneIndex}
					<tr>
						<th
							scope="col"
							class="sticky left-0 z-40 h-6 w-[var(--layer-col-width)] min-w-[var(--layer-col-width)] max-w-[var(--layer-col-width)] border-b border-r bg-background px-3 text-left align-middle"
							style:top={`${laneIndex * 24}px`}
						>
							{#if laneIndex === 0}
								<span class="flex items-center justify-between gap-1">
									<span class="flex items-center gap-1 text-[0.5625rem] font-semibold uppercase tracking-wider text-muted-foreground">
										<Tag class="size-2.5" />
										Tags
									</span>
									<Button
										variant="ghost"
										size="icon-xs"
										class="size-5 text-muted-foreground"
										onclick={() => openTagProperties(null, true)}
										title="Add animation tag"
										aria-label="Add animation tag"
									>
										<Plus class="size-3" />
									</Button>
								</span>
							{/if}
						</th>

						{#if leadingFrameCols > 0}
							<th
								colspan={leadingFrameCols}
								class="sticky z-20 h-6 border-b border-r bg-background"
								style:top={`${laneIndex * 24}px`}
							></th>
						{/if}

						{#each segments as segment (segment.start)}
							<th
								colspan={segment.colSpan}
								scope="colgroup"
								class={cn(
									"sticky z-20 h-6 border-b border-r p-0 text-left align-middle",
									segment.tag && "border-border/60",
								)}
								style:top={`${laneIndex * 24}px`}
								style:background={segment.tag
									? tagBackground(segment.tag)
									: "var(--background)"}
							>
								{#if segment.tag && segment.labeled}
									<button
										type="button"
										class="flex h-6 w-full min-w-0 items-center gap-1 px-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
										onclick={() => editor.selectTag(segment.tag!.id)}
										oncontextmenu={(event) =>
											handleTagContextMenu(event, segment.tag!.id)}
										ondblclick={() => {
											editor.selectTag(segment.tag!.id);
											openTagProperties(segment.tag!.id);
										}}
										title={`${tagSummary(segment.tag)}. Click to select, double-click to edit.`}
									>
										<span
											class="size-1.5 shrink-0 rounded-full"
											style:background={tagDot(segment.tag)}
										></span>
										<span class="truncate text-[0.5625rem] font-medium text-foreground/80">
											{segment.tag.name}
										</span>
									</button>
								{/if}
							</th>
						{/each}

						{#if trailingFrameCols > 0}
							<th
								colspan={trailingFrameCols}
								class="sticky z-20 h-6 border-b bg-background"
								style:top={`${laneIndex * 24}px`}
							></th>
						{/if}

						<th
							colspan="2"
							class="sticky z-20 h-6 border-b bg-background"
							style:top={`${laneIndex * 24}px`}
						></th>
					</tr>
				{/each}

				<tr>
					<th
						scope="col"
						class="sticky left-0 z-30 h-8 w-[var(--layer-col-width)] min-w-[var(--layer-col-width)] max-w-[var(--layer-col-width)] border-b border-r bg-background p-0 text-left align-middle"
						style:top={`${tagRowHeight}px`}
					>
						<div class="flex items-center gap-1 pl-1">
							<Button
								variant="ghost"
								size="icon-xs"
								class={cn(
									"size-7",
									editor.anyLayerVisible
										? "text-foreground"
										: "text-muted-foreground",
								)}
								onclick={() =>
									editor.setAllLayersVisible(!editor.anyLayerVisible)}
								title={editor.anyLayerVisible
									? "Hide all layers"
									: "Show all layers"}
								aria-label={editor.anyLayerVisible
									? "Hide all layers"
									: "Show all layers"}
							>
								{#if editor.anyLayerVisible}
									<Eye class="size-3.5" />
								{:else}
									<EyeOff class="size-3.5" />
								{/if}
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class={cn(
									"size-7",
									editor.anyLayerUnlocked
										? "text-muted-foreground"
										: "text-foreground",
								)}
								onclick={() =>
									editor.setAllLayersLocked(editor.anyLayerUnlocked)}
								title={editor.anyLayerUnlocked
									? "Lock all layers"
									: "Unlock all layers"}
								aria-label={editor.anyLayerUnlocked
									? "Lock all layers"
									: "Unlock all layers"}
								aria-pressed={!editor.anyLayerUnlocked}
							>
								{#if editor.anyLayerUnlocked}
									<LockOpen class="size-3.5" />
								{:else}
									<Lock class="size-3.5" />
								{/if}
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class={cn(
									"size-7",
									editor.anyLayerContinuous
										? "text-foreground"
										: "text-muted-foreground",
								)}
								onclick={() =>
									editor.setAllLayersContinuous(!editor.anyLayerContinuous)}
								title={editor.anyLayerContinuous
									? "Stop linking new cels on all layers"
									: "Link new cels on all layers"}
								aria-label={editor.anyLayerContinuous
									? "Stop linking new cels on all layers"
									: "Link new cels on all layers"}
								aria-pressed={editor.anyLayerContinuous}
							>
								{#if editor.anyLayerContinuous}
									<Link2 class="size-3.5" />
								{:else}
									<Link2Off class="size-3.5" />
								{/if}
							</Button>
						</div>
					</th>

					{#if leadingFrameCols > 0}
						<th
							colspan={leadingFrameCols}
							class="sticky z-20 h-8 border-b border-r bg-background"
							style:top={`${tagRowHeight}px`}
						></th>
					{/if}

					{#each visibleFrames as frame, offset (frame.id)}
						{@const index = firstFrame + offset}
						{@const selected = editor.isFrameSelected(index)}
						{@const frameTags = frameTagLabel(index)}
						<th
							scope="col"
							class="sticky z-20 h-8 w-14 min-w-14 border-b border-r bg-background p-0 align-middle"
							style:top={`${tagRowHeight}px`}
						>
							<button
								type="button"
								class={cn(
									"relative flex h-8 w-full flex-col items-center justify-center gap-0.5 font-mono text-[0.625rem] leading-none text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
									selected || index === editor.activeFrame
										? "bg-primary/15 hover:bg-primary/25"
										: "hover:bg-accent hover:text-foreground",
								)}
								draggable="true"
								onclick={(event) => handleFrameClick(event, index)}
								ondblclick={() => (framePropertiesOpen = true)}
								oncontextmenu={(event) => handleHeaderContextMenu(event, index)}
								ondragstart={(event) => beginFrameDrag(event, index)}
								ondragover={(event) => updateFrameDrag(event, index)}
								ondrop={(event) => finishFrameDrag(event, index)}
								ondragend={endFrameDrag}
								aria-label={`Select frame ${index + 1}${frameTags ? `, ${frameTags}` : ""}`}
								aria-pressed={index === editor.activeFrame}
								title={`Frame ${index + 1} · ${Math.round(editor.frameDurationAt(index))} ms (${frame.duration !== undefined ? "frame properties" : "project FPS"})${frameTags ? ` · ${frameTags}` : ""}. Double-click for properties.`}
							>
								<span class="flex items-center gap-1">
									{index + 1}
									{#if index === editor.activeFrame && editor.playing}
										<span class="size-1 rounded-full bg-primary"></span>
									{/if}
								</span>
								<span
									class={cn(
										"text-[0.4375rem] font-normal whitespace-nowrap",
										frame.duration !== undefined ? "opacity-95" : "opacity-60",
									)}
								>
									{frame.duration !== undefined
										? `[ ${Math.round(editor.frameDurationAt(index))}ms ]`
										: `${Math.round(editor.frameDurationAt(index))}ms`}
								</span>
								{#if dragOverIndex === index}
									<span
										class={cn(
											"pointer-events-none absolute inset-y-0 w-0.5 bg-primary",
											dragOverSide === "before" ? "left-0" : "right-0",
										)}
										aria-hidden="true"
									></span>
								{/if}
							</button>
						</th>
					{/each}

					{#if trailingFrameCols > 0}
						<th
							colspan={trailingFrameCols}
							class="sticky z-20 h-8 border-b bg-background"
							style:top={`${tagRowHeight}px`}
						></th>
					{/if}

					<th
						scope="col"
						class="sticky z-20 h-8 w-10 min-w-10 border-b bg-background p-0 align-middle"
						style:top={`${tagRowHeight}px`}
					>
						<Button
							variant="ghost"
							size="icon-xs"
							class="mx-auto flex size-7 text-muted-foreground"
							onclick={() => editor.addFrame()}
							title="Add frame"
							aria-label="Add frame"
						>
							<Columns2PlusRight class="size-3.5" />
						</Button>
					</th>
					<th
						scope="col"
						class="sticky z-20 h-8 border-b bg-background"
						style:top={`${tagRowHeight}px`}
					></th>
				</tr>
			</thead>
			<tbody>
				{#if leadingLayerRows > 0}
					<tr>
						<td
							colspan={editor.doc.frames.length + 3}
							class="border-b p-0"
							style:height={`${leadingLayerRows * layerRowHeight}px`}
						></td>
					</tr>
				{/if}
				{#each visibleLayers as row (row.layer.id)}
					{@const isSource = dragSourceIds?.has(row.layer.id) ?? false}
					<TimelineLayerRow
						layer={row.layer}
						depth={row.depth}
						dragging={draggingLayerId !== null}
						isDragSource={isSource}
						dropMode={dropIndicator?.targetId === row.layer.id
							? dropIndicator.mode
							: null}
						firstFrame={firstFrame}
						lastFrame={lastFrame}
						onCelPointerDown={handleCelPointerDown}
						onCelPointerEnter={handleCelPointerEnter}
						onCelContextMenu={handleCelContextMenu}
						onCelDoubleClick={openCelProperties}
						onLayerContextMenu={handleLayerContextMenu}
						onLayerProperties={openLayerProperties}
						onEditEffect={openGroupEffect}
						onDragStart={(event) => beginLayerDrag(event, row.layer)}
						onDragOver={(mode) => updateLayerDrop(row.layer, mode)}
						onDrop={(mode) => finishLayerDrop(row.layer, mode)}
						onDragEnd={endLayerDrag}
					/>
				{/each}
				{#if trailingLayerRows > 0}
					<tr>
						<td
							colspan={editor.doc.frames.length + 3}
							class="p-0"
							style:height={`${trailingLayerRows * layerRowHeight}px`}
						></td>
					</tr>
				{/if}
				<tr>
					<th
						scope="row"
						class="sticky left-0 z-10 h-9 w-[var(--layer-col-width)] min-w-[var(--layer-col-width)] max-w-[var(--layer-col-width)] border-b border-r bg-background p-0 text-left align-middle"
					>
						<div class="flex items-center gap-0.5 pl-1">
							<Button
								variant="ghost"
								size="icon-xs"
								class="flex size-7 text-muted-foreground"
								onclick={() => editor.addLayer()}
								title="Add layer"
								aria-label="Add layer"
							>
								<Rows2PlusBottom class="size-3.5" />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class="flex size-7 text-muted-foreground"
								onclick={() => editor.addGroup()}
								title="New group"
								aria-label="New group"
							>
								<FolderPlus class="size-3.5" />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class="flex size-7 text-muted-foreground"
								onclick={() => editor.addTilemap()}
								title="New tilemap layer"
								aria-label="New tilemap layer"
							>
								<LayoutGridPlus class="size-3.5" />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class="flex size-7 text-muted-foreground"
								onclick={() => editor.add3dLayer()}
								title="Add 3D Layer"
								aria-label="Add 3D Layer"
							>
								<PackagePlus class="size-3.5" />
							</Button>
							<Button
								variant="ghost"
								size="icon-xs"
								class="flex size-7 text-muted-foreground"
								onclick={() => editor.addAudioLayer()}
								title="New audio layer"
								aria-label="New audio layer"
							>
								<BellPlus class="size-3.5" />
							</Button>
						</div>
					</th>
					<td colspan={editor.doc.frames.length + 2} class="h-9 border-b"></td>
				</tr>
			</tbody>
		</table>
	</div>
</section>

{#snippet layerMenuActions()}
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.duplicateLayer())}
	>
		<Copy class="size-3.5 text-muted-foreground" />
		Duplicate layer
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => (layerPropertiesOpen = true))}
	>
		<Settings2 class="size-3.5 text-muted-foreground" />
		Layer properties…
	</button>

	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.groupSelectedLayers())}
	>
		<FolderInput class="size-3.5 text-muted-foreground" />
		Group selected layers
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		disabled={!editor.canOutdentSelectedLayers}
		onclick={() => runMenuAction(() => editor.outdentSelectedLayers())}
	>
		<FolderOutput class="size-3.5 text-muted-foreground" />
		Ungroup selected layers
	</button>

	<div class="my-1 h-px bg-border"></div>
	
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.moveLayerUp())}
	>
		<ArrowUp class="size-3.5 text-muted-foreground" />
		Move layer up
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.moveLayerDown())}
	>
		<ArrowDown class="size-3.5 text-muted-foreground" />
		Move layer down
	</button>

	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_DANGER_CLASS}
		disabled={!editor.canDeleteSelectedLayers}
		onclick={() => runMenuAction(() => editor.deleteSelectedLayers())}
	>
		<Trash2 class="size-3.5" />
		Delete selected layers
	</button>
{/snippet}

{#snippet frameMenuActions()}
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => (duplicateFramesOpen = true))}
	>
		<Copy class="size-3.5 text-muted-foreground" />
		Duplicate frames…
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => (framePropertiesOpen = true))}
	>
		<Settings2 class="size-3.5 text-muted-foreground" />
		Frame properties…
	</button>

	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.moveSelectedFrames(-1))}
	>
		<ArrowLeft class="size-3.5 text-muted-foreground" />
		Move frames left
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => editor.moveSelectedFrames(1))}
	>
		<ArrowRight class="size-3.5 text-muted-foreground" />
		Move frames right
	</button>

	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_DANGER_CLASS}
		onclick={() => runMenuAction(() => editor.deleteSelectedFrames())}
		disabled={
			editor.frameCount <= 1 ||
			editor.selectedFrameCount >= editor.frameCount
		}
	>
		<Trash2 class="size-3.5" />
		Delete frames
	</button>
{/snippet}

{#snippet celMenuActions(layerId: string, frameIndex: number)}
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		disabled={!editor.canLinkSelectedCels}
		onclick={() => runMenuAction(() => editor.linkSelectedCels())}
	>
		<Link2 class="size-3.5 text-muted-foreground" />
		Link cels
	</button>
	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		disabled={!editor.canUnlinkSelectedCels}
		onclick={() => runMenuAction(() => editor.unlinkSelectedCels())}
	>
		<Link2Off class="size-3.5 text-muted-foreground" />
		Unlink cels
	</button>

	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_ITEM_CLASS}
		onclick={() => runMenuAction(() => openCelProperties(layerId, frameIndex))}
	>
		<Settings2 class="size-3.5 text-muted-foreground" />
		Cel properties…
	</button>
	<div class="my-1 h-px bg-border"></div>

	<button
		type="button"
		role="menuitem"
		class={MENU_DANGER_CLASS}
		disabled={!editor.getCel(layerId, frameIndex) ||
			editor.doc.layers.find((layer) => layer.id === layerId)?.isTilemap === true}
		onclick={() => runMenuAction(() => editor.deleteCel(layerId, frameIndex))}
	>
		<Trash2 class="size-3.5" />
		Delete cel
	</button>
{/snippet}

{#if contextMenu}
	<div
		bind:this={menuElement}
		data-timeline-menu
		class="fixed z-50 max-h-[calc(100svh-1rem)] w-56 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-lg"
		role="menu"
		aria-label="Timeline actions"
		style:left={`${contextMenu.x}px`}
		style:top={`${contextMenu.y}px`}
	>
		<div class="px-2 py-1 text-[0.625rem] font-medium text-muted-foreground">
			{contextTitle}
		</div>
		{#if contextMenu.kind === "layer"}
			{@render layerMenuActions()}
		{:else if contextMenu.kind === "frame"}
			{@render frameMenuActions()}
		{:else}
			{@render celMenuActions(contextMenu.layerId, contextMenu.frameIndex)}
		{/if}
	</div>
{/if}

<FramePropertiesDialog bind:open={framePropertiesOpen} />
<TagPropertiesDialog
	bind:open={tagPropertiesOpen}
	bind:selectedTagId={tagDialogTagId}
	createNew={tagDialogCreateNew}
/>
<LayerPropertiesDialog bind:open={layerPropertiesOpen} />
<DuplicateFramesDialog bind:open={duplicateFramesOpen} />
<CelPropertiesDialog bind:open={celPropertiesOpen} target={celPropertiesTarget} />
<GroupEffectDialog
	bind:open={effectDialogOpen}
	layerId={effectDialogLayerId}
	effectId={effectDialogEffectId}
/>

<svelte:window
	onpointerdown={handleWindowPointerDown}
	onpointerup={endCelDrag}
	onpointercancel={endCelDrag}
	onkeydown={handleWindowKeydown}
/>
