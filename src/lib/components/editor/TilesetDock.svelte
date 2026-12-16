<script lang="ts">
	import { cn } from "$lib/utils.js";
	import { preferences } from "$lib/editor/preferences.svelte.js";
	import TilesetPanel from "./TilesetPanel.svelte";

	const MIN_WIDTH = 232;
	const DEFAULT_WIDTH = 296;
	const STORAGE_KEY = "pixel-spell-tileset-width";
	let uiScale = $derived(preferences.scale);

	function maxWidth(): number {
		return Math.max(
			MIN_WIDTH,
			Math.min(720, window.innerWidth / uiScale - 520),
		);
	}

	function clampWidth(value: number): number {
		return Math.max(MIN_WIDTH, Math.min(maxWidth(), Math.round(value)));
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

	let width = $state(storedWidth());
	let resizing = $state(false);
	let handle = $state<HTMLDivElement | null>(null);
	let startX = 0;
	let startWidth = 0;

	function persist(): void {
		try {
			localStorage.setItem(STORAGE_KEY, String(width));
		} catch {
			// Ignore storage restrictions.
		}
	}

	function beginResize(event: PointerEvent): void {
		if (event.button !== 0) return;
		event.preventDefault();
		resizing = true;
		startX = event.clientX;
		startWidth = width;
		document.body.style.cursor = "col-resize";
		document.body.style.userSelect = "none";
		try {
			handle?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events may not own a capture target.
		}
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!resizing) return;
		// The panel sits on the right edge, so moving the divider left grows it.
		width = clampWidth(startWidth + (startX - event.clientX) / uiScale);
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
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			width = clampWidth(width + step);
			persist();
		} else if (event.key === "ArrowRight") {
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
	});

	$effect(() => {
		const onResize = () => {
			width = clampWidth(width);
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
	class="relative flex min-h-0 shrink-0 flex-col border-l bg-background"
	style:width={`${width * uiScale}px`}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		bind:this={handle}
		class="group absolute -left-1 top-0 bottom-0 z-40 w-2 cursor-col-resize touch-none select-none hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		role="separator"
		aria-orientation="vertical"
		aria-label="Resize tileset panel"
		aria-valuemin={Math.round(MIN_WIDTH * uiScale)}
		aria-valuemax={Math.round(maxWidth() * uiScale)}
		aria-valuenow={Math.round(width * uiScale)}
		tabindex="0"
		onpointerdown={beginResize}
		onpointermove={handlePointerMove}
		onpointerup={endResize}
		onpointercancel={endResize}
		onkeydown={handleKeydown}
		title="Drag to resize the tileset panel"
	>
		<span
			class="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border transition-colors group-hover:bg-primary/30"
		></span>
		<span
			class={cn(
				"absolute left-1/2 top-1/2 h-10 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors",
				resizing ? "bg-primary" : "bg-border group-hover:bg-primary/60",
			)}
		></span>
	</div>

	<TilesetPanel />
</div>
