<script lang="ts">
	import Eraser from "@lucide/svelte/icons/eraser";
	import PaintBucket from "@lucide/svelte/icons/paint-bucket";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Pipette from "@lucide/svelte/icons/pipette";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { drawScaled } from "$lib/editor/render.js";
	import { cn } from "$lib/utils.js";

	type PixelTool = "pencil" | "eraser" | "fill" | "eyedropper";

	let { open = $bindable(false) } = $props();

	let tileset = $derived(editor.activeTileset);
	let tileIndex = $derived(
		Math.max(0, Math.min(editor.tileSelection[0] ?? 0, (tileset?.tiles.length ?? 1) - 1)),
	);
	let tile = $derived(tileset?.tiles[tileIndex] ?? null);

	let tool = $state<PixelTool>("pencil");
	let brushSize = $state(1);
	let pixels = $state(new Uint32Array(0));
	let canvas = $state<HTMLCanvasElement | undefined>();
	let renderRevision = $state(0);
	let drawing = false;
	let historyPushed = false;
	let lastPixel: { x: number; y: number } | null = null;
	let wasOpen = false;
	let lastKey = "";

	let scale = $derived.by(() => {
		if (!tileset) return 1;
		const size = Math.max(tileset.tileWidth, tileset.tileHeight);
		return Math.max(1, Math.min(24, Math.floor(320 / Math.max(1, size))));
	});
	let cssWidth = $derived((tileset?.tileWidth ?? 1) * scale);
	let cssHeight = $derived((tileset?.tileHeight ?? 1) * scale);

	$effect(() => {
		const key = `${open}:${tileset?.id ?? ""}:${tileIndex}`;
		if (open && (!wasOpen || key !== lastKey) && tile) {
			pixels = new Uint32Array(tile.pixels);
			renderRevision++;
			lastKey = key;
			historyPushed = false;
		}
		wasOpen = open;
	});

	$effect(() => {
		renderRevision;
		if (!canvas || !tileset) return;
		drawScaled(
			canvas,
			pixels,
			tileset.tileWidth,
			tileset.tileHeight,
			cssWidth,
			cssHeight,
		);
	});

	function commit(): void {
		if (!tileset) return;
		editor.setTilePixels(tileset.id, tileIndex, pixels);
		const updated = tileset.tiles[tileIndex]?.pixels;
		if (updated && updated !== pixels) pixels = new Uint32Array(updated);
		renderRevision++;
	}

	function pixelFromEvent(event: PointerEvent): { x: number; y: number } | null {
		if (!canvas || !tileset) return null;
		const rect = canvas.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return null;
		const x = Math.floor(
			((event.clientX - rect.left) / rect.width) * tileset.tileWidth,
		);
		const y = Math.floor(
			((event.clientY - rect.top) / rect.height) * tileset.tileHeight,
		);
		if (x < 0 || y < 0 || x >= tileset.tileWidth || y >= tileset.tileHeight) {
			return null;
		}
		return { x, y };
	}

	function stamp(x: number, y: number, color: number): void {
		if (!tileset) return;
		const radius = Math.floor((brushSize - 1) / 2);
		for (let offsetY = -radius; offsetY <= radius; offsetY++) {
			for (let offsetX = -radius; offsetX <= radius; offsetX++) {
				const px = x + offsetX;
				const py = y + offsetY;
				if (px < 0 || py < 0 || px >= tileset.tileWidth || py >= tileset.tileHeight) {
					continue;
				}
				pixels[py * tileset.tileWidth + px] = color;
			}
		}
		commit();
	}

	function floodFill(x: number, y: number, color: number): void {
		if (!tileset) return;
		const width = tileset.tileWidth;
		const height = tileset.tileHeight;
		const target = pixels[y * width + x] ?? 0;
		if (target === color) return;
		const seen = new Uint8Array(width * height);
		const queue: number[] = [y * width + x];
		while (queue.length > 0) {
			const index = queue.pop()!;
			if (seen[index]) continue;
			seen[index] = 1;
			if ((pixels[index] ?? 0) !== target) continue;
			pixels[index] = color;
			const px = index % width;
			const py = Math.floor(index / width);
			if (px > 0) queue.push(index - 1);
			if (px < width - 1) queue.push(index + 1);
			if (py > 0) queue.push(index - width);
			if (py < height - 1) queue.push(index + width);
		}
		commit();
	}

	function applyAt(x: number, y: number): void {
		if (!tileset) return;
		if (tool === "eyedropper") {
			const value = pixels[y * tileset.tileWidth + x] ?? 0;
			editor.setColorFromPacked(value, "primary");
			return;
		}
		if (tool === "fill") {
			floodFill(x, y, editor.currentColor);
			return;
		}
		stamp(x, y, tool === "eraser" ? 0 : editor.currentColor);
	}

	function pointerDown(event: PointerEvent): void {
		if (!tile) return;
		if (event.button !== 0 && event.button !== 2) return;
		const point = pixelFromEvent(event);
		if (!point) return;
		event.preventDefault();
		if (!historyPushed) {
			editor.pushHistory("Edit tile pixels");
			historyPushed = true;
		}
		drawing = true;
		lastPixel = point;
		canvas?.setPointerCapture?.(event.pointerId);
		applyAt(point.x, point.y);
	}

	function pointerMove(event: PointerEvent): void {
		if (!drawing) return;
		const point = pixelFromEvent(event);
		if (!point) return;
		if (lastPixel && lastPixel.x === point.x && lastPixel.y === point.y) return;
		if (tool === "pencil" || tool === "eraser") {
			// Interpolate short strokes so fast drags do not leave gaps.
			const from = lastPixel ?? point;
			const dx = point.x - from.x;
			const dy = point.y - from.y;
			const steps = Math.max(Math.abs(dx), Math.abs(dy));
			for (let step = 1; step <= steps; step++) {
				const x = Math.round(from.x + (dx * step) / Math.max(1, steps));
				const y = Math.round(from.y + (dy * step) / Math.max(1, steps));
				stamp(x, y, tool === "eraser" ? 0 : editor.currentColor);
			}
		} else {
			applyAt(point.x, point.y);
		}
		lastPixel = point;
	}

	function pointerUp(): void {
		drawing = false;
		lastPixel = null;
		historyPushed = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Edit tile pixels</Dialog.Title>
			<Dialog.Description>
				{#if tileset}
					Editing tile {tileIndex} of {tileset.name}. Changes use the primary
					color and apply to every placed instance.
				{:else}
					No tile is selected.
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		{#if !tileset || !tile}
			<p class="text-xs text-muted-foreground">Select a tile first.</p>
		{:else}
			<div class="grid gap-3 sm:grid-cols-[auto_1fr]">
				<div class="alpha-checker grid place-items-center overflow-auto rounded-lg border p-3">
					<canvas
						bind:this={canvas}
						style:width={`${cssWidth}px`}
						style:height={`${cssHeight}px`}
						class="block cursor-crosshair touch-none rounded"
						onpointerdown={pointerDown}
						onpointermove={pointerMove}
						onpointerup={pointerUp}
						onpointercancel={pointerUp}
						oncontextmenu={(event) => event.preventDefault()}
						aria-label="Tile pixel editor"
					></canvas>
				</div>

				<div class="grid content-start gap-3">
					<div class="grid grid-cols-4 gap-1">
						{#each [
							{ id: "pencil", label: "Pencil", icon: Pencil },
							{ id: "eraser", label: "Eraser", icon: Eraser },
							{ id: "fill", label: "Fill", icon: PaintBucket },
							{ id: "eyedropper", label: "Pick", icon: Pipette },
						] as entry (entry.id)}
							{@const Icon = entry.icon}
							<Button
								variant={tool === entry.id ? "secondary" : "outline"}
								size="sm"
								class="h-9 gap-1 px-1 text-[10px]"
								onclick={() => (tool = entry.id as PixelTool)}
							>
								<Icon class="size-3.5" />
								{entry.label}
							</Button>
						{/each}
					</div>

					<div class="grid gap-1.5">
						<span class="text-xs font-medium">Brush size</span>
						<div class="grid grid-cols-4 gap-1">
							{#each [1, 2, 3, 4] as size (size)}
								<Button
									variant={brushSize === size ? "secondary" : "outline"}
									size="sm"
									class={cn("h-8", size > 1 && "font-mono text-[10px]")}
									onclick={() => (brushSize = size)}
								>
									{size}
								</Button>
							{/each}
						</div>
					</div>

					<div class="rounded-lg border border-dashed bg-muted/30 p-3 text-[10px] leading-relaxed text-muted-foreground">
						<p>
							Pencil paints with the primary color, eraser clears pixels, fill
							replaces a connected color, and pick samples a color.
						</p>
						<p class="mt-1.5">
							The tile size and shape are managed in Project properties →
							Tilesets.
						</p>
					</div>
				</div>
			</div>
		{/if}

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Close</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
