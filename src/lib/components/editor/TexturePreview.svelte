<script lang="ts">
	import { drawScaled } from "$lib/editor/render.js";
	import type { Texture3D } from "$lib/editor/scene3d.js";

	let {
		texture = null,
		size = 36,
	}: { texture?: Texture3D | null; size?: number } = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);

	$effect(() => {
		if (!canvas) return;
		if (!texture) {
			const context = canvas.getContext("2d");
			if (context) {
				context.clearRect(0, 0, canvas.width, canvas.height);
			}
			return;
		}
		// Re-read pixels so immutable texture replacements refresh the preview.
		texture.pixels;
		drawScaled(canvas, texture.pixels, texture.width, texture.height, size, size);
	});
</script>

<canvas
	bind:this={canvas}
	class="block rounded-sm border border-border/70 [image-rendering:pixelated]"
	style:width={`${size}px`}
	style:height={`${size}px`}
	aria-hidden="true"
></canvas>
