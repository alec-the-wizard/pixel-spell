<script lang="ts">
	import { cn } from "$lib/utils.js";
	import { preferences } from "$lib/editor/preferences.svelte.js";
	import TilesetPanel from "./TilesetPanel.svelte";

	let { side = "right" }: { side?: "right" | "left" | "bottom" } = $props();

	const MIN_WIDTH = 232;
	const DEFAULT_WIDTH = 296;
	const MIN_HEIGHT = 160;
	const DEFAULT_HEIGHT = 220;
	const STORAGE_KEY = "pixel-spell-tileset-width";
	const STORAGE_KEY_HEIGHT = "pixel-spell-tileset-height";
	let uiScale = $derived(preferences.scale);
	let horizontal = $derived(side === "bottom");

	function maxWidth(): number {
		return Math.max(
			MIN_WIDTH,
			Math.min(720, window.innerWidth / uiScale - 520),
		);
	}

	function maxHeight(): number {
		return Math.max(
			MIN_HEIGHT,
			(window.innerHeight - (44 + 140) * uiScale) / uiScale,
		);
	}

	function clampWidth(value: number): number {
		return Math.max(MIN_WIDTH, Math.min(maxWidth(), Math.round(value)));
	}

	function clampHeight(value: number): number {
		return Math.max(MIN_HEIGHT, Math.min(maxHeight(), Math.round(value)));
	}

	function storedWidth(): number {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			const value = raw === null ? Number.NaN : Number(raw);
			if (Number.isFinite(value) && value > 0) return clampWidth(value);
		} catch {
			// Storage can be unavailable in private browsing contexts.
		}
		return DEFAULT_WIDTH;
	}

	function storedHeight(): number {
		try {
			const raw = localStorage.getItem(STORAGE_KEY_HEIGHT);
			const value = raw === null ? Number.NaN : Number(raw);
			if (Number.isFinite(value) && value > 0) return clampHeight(value);
		} catch {
			// Storage can be unavailable in private browsing contexts.
		}
		return DEFAULT_HEIGHT;
	}

	let width = $state(storedWidth());
	let height = $state(storedHeight());
	let resizing = $state(false);
	let handle = $state<HTMLDivElement | null>(null);
	let startX = 0;
	let startY = 0;
	let startWidth = 0;
	let startHeight = 0;

	function persist(): void {
		try {
			if (side === "bottom") {
				localStorage.setItem(STORAGE_KEY_HEIGHT, String(height));
			} else {
				localStorage.setItem(STORAGE_KEY, String(width));
			}
		} catch {
			// Ignore storage restrictions.
		}
	}

	function beginResize(event: PointerEvent): void {
		if (event.button !== 0) return;
		event.preventDefault();
		resizing = true;
		startX = event.clientX;
		startY = event.clientY;
		startWidth = width;
		startHeight = height;
		document.body.style.cursor =
			side === "bottom" ? "row-resize" : "col-resize";
		document.body.style.userSelect = "none";
		try {
			handle?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events may not own a capture target.
		}
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!resizing) return;
		if (side === "bottom") {
			height = clampHeight(startHeight + (startY - event.clientY) / uiScale);
		} else if (side === "right") {
			// The panel sits on the right edge, so moving the divider left grows it.
			width = clampWidth(startWidth + (startX - event.clientX) / uiScale);
		} else {
			width = clampWidth(startWidth + (event.clientX - startX) / uiScale);
		}
	}

	function endResize(event?: PointerEvent): void {
		if (!resizing) return;
		resizing = false;
		document.body.style.cursor = "";
		document.body.style.userSelect = "";
		if (event && handle?.hasPointerCapture(event.pointerId)) {
			handle.releasePointerCapture(event.pointerId);
		}
		persist();
	}

	function handleKeydown(event: KeyboardEvent): void {
		const step = event.shiftKey ? 48 : 16;
		if (side === "bottom") {
			if (event.key === "ArrowUp") {
				event.preventDefault();
				height = clampHeight(height + step);
				persist();
			} else if (event.key === "ArrowDown") {
				event.preventDefault();
				height = clampHeight(height - step);
				persist();
			} else if (event.key === "Home") {
				event.preventDefault();
				height = MIN_HEIGHT;
				persist();
			} else if (event.key === "End") {
				event.preventDefault();
				height = maxHeight();
				persist();
			}
			return;
		}

		const growKey = side === "right" ? "ArrowLeft" : "ArrowRight";
		const shrinkKey = side === "right" ? "ArrowRight" : "ArrowLeft";
		if (event.key === growKey) {
			event.preventDefault();
			width = clampWidth(width + step);
			persist();
		} else if (event.key === shrinkKey) {
			event.preventDefault();
			width = clampWidth(width - step);
			persist();
		} else if (event.key === "Home") {
			event.preventDefault();
			width = MIN_WIDTH;
			persist();
		} else if (event.key === "End") {
			event.preventDefault();
			width = maxWidth();
			persist();
		}
	}

	$effect(() => {
		uiScale;
		width = clampWidth(width);
		height = clampHeight(height);
	});

	$effect(() => {
		const onResize = () => {
			width = clampWidth(width);
			height = clampHeight(height);
		};
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	});

	$effect(() => {
		return () => {
			document.body.style.cursor = "";
			document.body.style.userSelect = "";
		};
	});
</script>

<div
	class={cn(
		"relative flex min-h-0 min-w-0 shrink-0 flex-col bg-background",
		side === "right" && "border-l",
		side === "left" && "border-r",
		side === "bottom" && "border-t",
	)}
	style={side === "bottom"
		? `height:${height * uiScale}px`
		: `width:${width * uiScale}px`}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		bind:this={handle}
		class={cn(
			"group absolute z-40 touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
			side === "bottom" &&
				"-top-1 left-0 right-0 h-2 cursor-row-resize hover:bg-primary/5",
			side === "right" &&
				"-left-1 top-0 bottom-0 w-2 cursor-col-resize hover:bg-primary/5",
			side === "left" &&
				"-right-1 top-0 bottom-0 w-2 cursor-col-resize hover:bg-primary/5",
		)}
		role="separator"
		aria-orientation={horizontal ? "horizontal" : "vertical"}
		aria-label="Resize tileset panel"
		aria-valuemin={Math.round((horizontal ? MIN_HEIGHT : MIN_WIDTH) * uiScale)}
		aria-valuemax={Math.round(
			(horizontal ? maxHeight() : maxWidth()) * uiScale,
		)}
		aria-valuenow={Math.round(
			(horizontal ? height : width) * uiScale,
		)}
		tabindex="0"
		onpointerdown={beginResize}
		onpointermove={handlePointerMove}
		onpointerup={endResize}
		onpointercancel={endResize}
		onkeydown={handleKeydown}
		title="Drag to resize the tileset panel"
	>
		<span
			class={cn(
				"absolute bg-border transition-colors group-hover:bg-primary/30",
				horizontal
					? "inset-x-0 top-1/2 h-px -translate-y-1/2"
					: "inset-y-0 left-1/2 w-px -translate-x-1/2",
			)}
		></span>
		<span
			class={cn(
				"absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors",
				horizontal ? "h-1 w-10" : "h-10 w-1",
				resizing ? "bg-primary" : "bg-border group-hover:bg-primary/60",
			)}
		></span>
	</div>

	<TilesetPanel orientation={horizontal ? "horizontal" : "vertical"} />
</div>
