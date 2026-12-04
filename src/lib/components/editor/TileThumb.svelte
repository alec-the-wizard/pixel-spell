<script lang="ts">
	import { drawPixels } from "$lib/editor/render.js";

	let {
		pixels,
		width,
		height,
		revision = 0,
		class: className = "",
		style = "",
	}: {
		pixels: Uint32Array;
		width: number;
		height: number;
		revision?: number;
		class?: string;
		style?: string;
	} = $props();

	let canvas = $state<HTMLCanvasElement | undefined>();

	$effect(() => {
		revision;
		pixels;
		width;
		height;
		if (!canvas) return;
		drawPixels(canvas, pixels, Math.max(1, width), Math.max(1, height));
	});
</script>

<canvas
	bind:this={canvas}
	class={`block ${className}`}
	style={style}
	aria-hidden="true"
></canvas>
