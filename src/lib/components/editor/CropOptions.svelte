<script lang="ts">
	import Crop from "@lucide/svelte/icons/crop";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";

	let x = $state<string | number>(0);
	let y = $state<string | number>(0);
	let width = $state<string | number>(32);
	let height = $state<string | number>(32);
	let error = $state<string | null>(null);
	let lastKey = "";

	type CropField = "x" | "y" | "width" | "height";

	$effect(() => {
		const current = editor.cropRect;
		const docWidth = editor.doc.width;
		const docHeight = editor.doc.height;
		const key = current
			? `${current.x}:${current.y}:${current.width}:${current.height}:${docWidth}:${docHeight}`
			: `none:${docWidth}:${docHeight}`;
		if (key === lastKey) return;
		lastKey = key;
		error = null;
		if (!current) {
			x = 0;
			y = 0;
			width = docWidth;
			height = docHeight;
			return;
		}
		x = current.x;
		y = current.y;
		width = current.width;
		height = current.height;
	});

	function numberValue(value: string | number): number | null {
		if (typeof value === "string" && value.trim() === "") return null;
		const parsed =
			typeof value === "number" ? value : Number(String(value).trim());
		return Number.isFinite(parsed) ? parsed : null;
	}

	function header(field: CropField): string | number {
		if (field === "x") return x;
		if (field === "y") return y;
		if (field === "width") return width;
		return height;
	}

	function commit(field: CropField): void {
		const value = numberValue(header(field));
		if (value === null) {
			error = "Enter whole pixel values for the crop bounds.";
			return;
		}
		const current = editor.cropRect;
		if (!current) {
			const nextX = numberValue(x);
			const nextY = numberValue(y);
			const nextWidth = numberValue(width);
			const nextHeight = numberValue(height);
			if (
				nextX === null ||
				nextY === null ||
				nextWidth === null ||
				nextHeight === null
			) {
				error = "Enter whole pixel values for the crop bounds.";
				return;
			}
			error = null;
			editor.updateCropRect({
				x: nextX,
				y: nextY,
				width: nextWidth,
				height: nextHeight,
			});
		} else {
			error = null;
			if (field === "x") editor.updateCropRect({ x: value });
			else if (field === "y") editor.updateCropRect({ y: value });
			else if (field === "width") editor.updateCropRect({ width: value });
			else editor.updateCropRect({ height: value });
		}
		const next = editor.cropRect;
		if (next) {
			x = next.x;
			y = next.y;
			width = next.width;
			height = next.height;
			lastKey = `${next.x}:${next.y}:${next.width}:${next.height}:${editor.doc.width}:${editor.doc.height}`;
		}
	}

</script>

<div class="space-y-3">
	<div class="grid grid-cols-2 gap-2">
		<div class="grid gap-1.5">
			<Label for="crop-tool-x">X</Label>
			<Input
				id="crop-tool-x"
				type="number"
				step={1}
				min={0}
				max={Math.max(0, editor.doc.width - 1)}
				bind:value={x}
				class="tabular-nums"
				onchange={() => commit("x")}
			/>
		</div>
		<div class="grid gap-1.5">
			<Label for="crop-tool-y">Y</Label>
			<Input
				id="crop-tool-y"
				type="number"
				step={1}
				min={0}
				max={Math.max(0, editor.doc.height - 1)}
				bind:value={y}
				class="tabular-nums"
				onchange={() => commit("y")}
			/>
		</div>
		<div class="grid gap-1.5">
			<Label for="crop-tool-width">Width</Label>
			<Input
				id="crop-tool-width"
				type="number"
				step={1}
				min={1}
				max={editor.doc.width}
				bind:value={width}
				class="tabular-nums"
				onchange={() => commit("width")}
			/>
		</div>
		<div class="grid gap-1.5">
			<Label for="crop-tool-height">Height</Label>
			<Input
				id="crop-tool-height"
				type="number"
				step={1}
				min={1}
				max={editor.doc.height}
				bind:value={height}
				class="tabular-nums"
				onchange={() => commit("height")}
			/>
		</div>
	</div>

	{#if error}
		<p class="text-xs text-destructive">{error}</p>
	{/if}

	<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
		{editor.cropRect
			? "Drag the crop area or its handles on the canvas, or enter exact bounds above."
			: "Drag on the canvas (or enter bounds above) to create a crop area."}
	</p>

	<Button
		class="w-full"
		onclick={() => {
			error = null;
			editor.applyCropSelection();
		}}
		disabled={!editor.cropRect}
	>
		<Crop class="size-4" />
		Crop
	</Button>
</div>
