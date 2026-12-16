<script lang="ts">
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Contrast from "@lucide/svelte/icons/contrast";
	import ScanEye from "@lucide/svelte/icons/scan-eye";
	import X from "@lucide/svelte/icons/x";
	import ZoomIn from "@lucide/svelte/icons/zoom-in";
	import ZoomOut from "@lucide/svelte/icons/zoom-out";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import {
		COLOR_VISION_OPTIONS,
		colorVisionLabel,
		normalizeColorVisionType,
		simulateColorVisionPixels,
	} from "$lib/editor/colorblind.js";
	import { compositeFrameCachedIncremental } from "$lib/editor/doc.js";
	import {
		PREVIEW_ZOOM_MAX,
		PREVIEW_ZOOM_MIN,
		editor,
	} from "$lib/editor/editor.svelte.js";
	import { drawPixels } from "$lib/editor/render.js";
	import { cn } from "$lib/utils.js";

	let canvas = $state<HTMLCanvasElement>();
	let panel = $state<HTMLDivElement | null>(null);
	/** Moved top-left position in stage pixels; null keeps the home corner. */
	let position = $state<{ x: number; y: number } | null>(null);
	let dragging = $state<{
		pointerId: number;
		dx: number;
		dy: number;
		target: HTMLElement;
	} | null>(null);

	const STAGE_MARGIN = 12;

	let previewWidth = $derived(editor.doc.width * editor.previewZoom);
	let previewHeight = $derived(editor.doc.height * editor.previewZoom);
	let visionLabel = $derived(colorVisionLabel(editor.previewColorVision));

	function changeZoom(delta: number): void {
		editor.previewZoom = Math.max(
			PREVIEW_ZOOM_MIN,
			Math.min(PREVIEW_ZOOM_MAX, editor.previewZoom + delta),
		);
	}

	function clampToStage(
		x: number,
		y: number,
		width: number,
		height: number,
	): { x: number; y: number } {
		const stage = panel?.parentElement;
		const stageWidth = stage?.clientWidth ?? editor.viewport.w;
		const stageHeight = stage?.clientHeight ?? editor.viewport.h;
		const maxX = Math.max(STAGE_MARGIN, stageWidth - width - STAGE_MARGIN);
		const maxY = Math.max(STAGE_MARGIN, stageHeight - height - STAGE_MARGIN);
		return {
			x: Math.round(Math.min(Math.max(STAGE_MARGIN, x), maxX)),
			y: Math.round(Math.min(Math.max(STAGE_MARGIN, y), maxY)),
		};
	}

	function beginDrag(event: PointerEvent): void {
		if (event.button !== 0) return;
		const target = event.target as HTMLElement | null;
		// Header buttons keep their own click behavior.
		if (target?.closest("button")) return;
		const element = panel;
		const stage = element?.parentElement;
		const captureTarget = event.currentTarget;
		if (!element || !stage || !(captureTarget instanceof HTMLElement)) return;

		const rect = element.getBoundingClientRect();
		const stageRect = stage.getBoundingClientRect();
		position = clampToStage(
			rect.left - stageRect.left,
			rect.top - stageRect.top,
			element.offsetWidth,
			element.offsetHeight,
		);
		dragging = {
			pointerId: event.pointerId,
			dx: event.clientX - rect.left,
			dy: event.clientY - rect.top,
			target: captureTarget,
		};
		try {
			// Capture on the header that owns the move/up handlers. Capturing the
			// panel instead retargets events away from those handlers.
			captureTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events used in automated checks may not capture.
		}
		event.preventDefault();
	}

	function moveDrag(event: PointerEvent): void {
		if (!dragging || event.pointerId !== dragging.pointerId) return;
		const element = panel;
		const stage = element?.parentElement;
		if (!element || !stage) return;
		const stageRect = stage.getBoundingClientRect();
		position = clampToStage(
			event.clientX - stageRect.left - dragging.dx,
			event.clientY - stageRect.top - dragging.dy,
			element.offsetWidth,
			element.offsetHeight,
		);
		event.preventDefault();
	}

	function endDrag(): void {
		const current = dragging;
		if (!current) return;
		dragging = null;
		try {
			current.target.releasePointerCapture(current.pointerId);
		} catch {
			// The pointer may already have been released.
		}
	}

	function snapHome(): void {
		position = null;
	}

	function openAtHome(): void {
		position = null;
		editor.showPreview = true;
	}

	// Keep a moved preview inside the stage when the viewport or its own size
	// changes (document resize, zoom, panel toggles).
	$effect(() => {
		const current = position;
		editor.viewport.w;
		editor.viewport.h;
		editor.doc.width;
		editor.doc.height;
		editor.previewZoom;
		editor.showPreview;
		if (!current) return;
		const id = requestAnimationFrame(() => {
			const element = panel;
			if (!element || !position) return;
			const next = clampToStage(
				position.x,
				position.y,
				element.offsetWidth,
				element.offsetHeight,
			);
			if (next.x !== position.x || next.y !== position.y) position = next;
		});
		return () => cancelAnimationFrame(id);
	});

	$effect(() => {
		if (!editor.showPreview) return;
		const doc = editor.doc;
		const frame = editor.activeFrame;
		editor.revision;
		const vision = editor.previewColorVision;
		const width = doc.width;
		const height = doc.height;

		if (!canvas) return;
		const id = requestAnimationFrame(() => {
			if (!canvas || !editor.showPreview) return;
			const source = compositeFrameCachedIncremental(
				doc,
				frame,
				editor.structureRevision,
				editor.layerAppearanceRevision,
				editor.activeLayerId,
			);
			const pixels =
				vision === "none"
					? source
					: simulateColorVisionPixels(source, width, height, {
							type: vision,
							intensity: 100,
						});
			drawPixels(canvas, pixels, width, height);
		});
		return () => cancelAnimationFrame(id);
	});
</script>

{#if editor.showPreview}
	{#if position}
		<button
			type="button"
			class="absolute right-3 top-3 z-20 grid size-8 place-items-center rounded-full border bg-background/90 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-accent hover:text-foreground"
			onclick={snapHome}
			title="Snap preview to corner"
			aria-label="Snap preview to corner"
		>
			<ScanEye class="size-4" />
		</button>
	{/if}
	<div
		bind:this={panel}
		class={cn(
			"absolute z-10 max-w-[calc(100%_-_1.5rem)] overflow-hidden rounded-lg border bg-background/95 shadow-lg backdrop-blur",
			!position && "right-3 top-3",
		)}
		role="group"
		aria-label="Preview window"
		style:left={position ? `${position.x}px` : undefined}
		style:top={position ? `${position.y}px` : undefined}
		onpointerdown={(event) => event.stopPropagation()}
		onpointermove={(event) => event.stopPropagation()}
		onpointerup={(event) => event.stopPropagation()}
	>
		<div
			class="flex h-8 touch-none cursor-grab select-none items-center justify-between gap-4 border-b px-2.5 active:cursor-grabbing"
			role="group"
			aria-label="Preview window header"
			onpointerdown={beginDrag}
			onpointermove={moveDrag}
			onpointerup={endDrag}
			onpointercancel={endDrag}
			onlostpointercapture={endDrag}
			title="Drag to move the preview"
		>
			<span class="text-[0.6875rem] font-medium">Preview</span>
			<button
				type="button"
				class="-mr-1 grid size-5 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
				onclick={() => (editor.showPreview = false)}
				title="Close preview"
				aria-label="Close preview"
			>
				<X class="size-3.5" />
			</button>
		</div>
		<div
			class="grid max-h-72 min-h-16 min-w-24 max-w-full place-items-center overflow-auto p-2"
		>
			<div
				class="checkerboard shrink-0 ring-1 ring-border/70"
				style:width={`${previewWidth}px`}
				style:height={`${previewHeight}px`}
			>
				<canvas
					bind:this={canvas}
					class="block"
					style:width={`${previewWidth}px`}
					style:height={`${previewHeight}px`}
					style="image-rendering: pixelated"
					aria-label={`Preview at ${editor.previewZoom}× zoom`}
				></canvas>
			</div>
		</div>
		<div class="flex h-8 items-center justify-between gap-2 border-t px-2">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class={cn(
						"flex h-6 items-center gap-1 rounded-md px-1.5 text-[0.625rem] transition-colors",
						editor.previewColorVision !== "none"
							? "bg-accent text-foreground"
							: "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
					)}
					title="Preview the active frame with a color-vision simulation"
				>
					<Contrast class="size-3.5" />
					{visionLabel}
					<ChevronDown class="size-3 opacity-70" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content class="w-44">
					<DropdownMenu.RadioGroup
						value={editor.previewColorVision}
						onValueChange={(value) =>
							(editor.previewColorVision = normalizeColorVisionType(value))}
					>
						{#each COLOR_VISION_OPTIONS as option (option.id)}
							<DropdownMenu.RadioItem value={option.id}>
								{option.label}
							</DropdownMenu.RadioItem>
						{/each}
					</DropdownMenu.RadioGroup>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<div class="flex items-center gap-0.5">
				<button
					type="button"
					class="grid size-6 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
					onclick={() => changeZoom(-1)}
					disabled={editor.previewZoom <= PREVIEW_ZOOM_MIN}
					title="Zoom preview out"
					aria-label="Zoom preview out"
				>
					<ZoomOut class="size-3.5" />
				</button>
				<span class="w-7 text-center text-[0.625rem] tabular-nums text-muted-foreground">
					{editor.previewZoom}×
				</span>
				<button
					type="button"
					class="grid size-6 place-items-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
					onclick={() => changeZoom(1)}
					disabled={editor.previewZoom >= PREVIEW_ZOOM_MAX}
					title="Zoom preview in"
					aria-label="Zoom preview in"
				>
					<ZoomIn class="size-3.5" />
				</button>
			</div>
		</div>
	</div>
{:else}
	<button
		type="button"
		class="absolute right-3 top-3 z-10 grid size-8 place-items-center rounded-full border bg-background/90 text-muted-foreground shadow-sm backdrop-blur transition-colors hover:bg-accent hover:text-foreground"
		onclick={openAtHome}
		title="Show preview"
		aria-label="Show preview"
	>
		<ScanEye class="size-4" />
	</button>
{/if}
