<script lang="ts">
	import { celContentBounds } from "$lib/editor/cel.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { clearThumbnail, drawThumbnail } from "$lib/editor/render.js";
	import type { Layer } from "$lib/editor/types.js";

	let { layer, frame }: { layer: Layer; frame: number } = $props();
	let canvas: HTMLCanvasElement;
	let drawnStructure = -1;
	let drawnRevision = -1;
	let pending = 0;

	$effect(() => {
		const doc = editor.doc;
		// Structural changes (add/remove/reorder frames or layers, undo/redo,
		// project switches) can change what this cell displays.
		const structure = editor.structureRevision;
		const isActiveCel =
			editor.activeLayerId === layer.id && editor.activeFrame === frame;
		// Only the cel being painted needs a thumbnail refresh on pixel edits.
		// Inactive cells reuse their last drawn revision, so selecting a
		// different layer or frame does not redraw every thumbnail.
		const revision = isActiveCel ? editor.revision : drawnRevision;

		if (!canvas) return;
		if (structure === drawnStructure && revision === drawnRevision) return;
		const cel = layer.cels[frame] ?? null;

		pending = requestAnimationFrame(() => {
			pending = 0;
			drawnStructure = structure;
			drawnRevision = revision;
			if (!canvas) return;
			if (!cel) {
				clearThumbnail(canvas, 44);
				return;
			}
			const bounds = celContentBounds(cel);
			if (!bounds) {
				clearThumbnail(canvas, 44);
				return;
			}
			const localX = bounds.x - cel.x;
			const localY = bounds.y - cel.y;
			if (
				localX === 0 &&
				localY === 0 &&
				bounds.width === cel.width &&
				bounds.height === cel.height
			) {
				drawThumbnail(canvas, cel.pixels, cel.width, cel.height, 44);
				return;
			}
			const cropped = new Uint32Array(bounds.width * bounds.height);
			for (let y = 0; y < bounds.height; y++) {
				const sourceStart = (localY + y) * cel.width + localX;
				cropped.set(
					cel.pixels.subarray(sourceStart, sourceStart + bounds.width),
					y * bounds.width,
				);
			}
			drawThumbnail(canvas, cropped, bounds.width, bounds.height, 44);
		});
		return () => {
			if (pending) {
				cancelAnimationFrame(pending);
				pending = 0;
			}
		};
	});
</script>

<canvas bind:this={canvas} class="size-full"></canvas>
