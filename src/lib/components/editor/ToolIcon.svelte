<script lang="ts">
	import Blend from "@lucide/svelte/icons/blend";
	import Box from "@lucide/svelte/icons/box";
	import Crop from "@lucide/svelte/icons/crop";
	import Dices from "@lucide/svelte/icons/dices";
	import Droplets from "@lucide/svelte/icons/droplets";
	import Eclipse from "@lucide/svelte/icons/eclipse";
	import Eraser from "@lucide/svelte/icons/eraser";
	import Grid2x2Check from "@lucide/svelte/icons/grid-2x2-check";
	import Grid2x2Plus from "@lucide/svelte/icons/grid-2x2-plus";
	import Grid2x2X from "@lucide/svelte/icons/grid-2x2-x";
	import Hand from "@lucide/svelte/icons/hand";
	import Lasso from "@lucide/svelte/icons/lasso";
	import LetterS from "@lucide/svelte/icons/letter-s";
	import Move3d from "@lucide/svelte/icons/move-3d";
	import Move from "@lucide/svelte/icons/move";
	import PaintBucket from "@lucide/svelte/icons/paint-bucket";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Pipette from "@lucide/svelte/icons/pipette";
	import Slash from "@lucide/svelte/icons/slash";
	import Slice from "@lucide/svelte/icons/slice";
	import SprayCan from "@lucide/svelte/icons/spray-can";
	import Square from "@lucide/svelte/icons/square";
	import SquareDashed from "@lucide/svelte/icons/square-dashed";
	import SwatchBook from "@lucide/svelte/icons/swatch-book";
	import Type from "@lucide/svelte/icons/type";
	import WandSparkles from "@lucide/svelte/icons/wand-sparkles";
	import ZoomIn from "@lucide/svelte/icons/zoom-in";
	import type { ToolId } from "$lib/editor/types.js";

	let { tool, class: className = "size-4" }: { tool: ToolId; class?: string } = $props();
</script>

{#if tool === "pan"}
	<Hand class={className} />
{:else if tool === "zoom"}
	<ZoomIn class={className} />
{:else if tool === "magic-wand"}
	<WandSparkles class={className} />
{:else if tool === "shape-select"}
	<SquareDashed class={className} />
{:else if tool === "lasso"}
	<Lasso class={className} />
{:else if tool === "select-color"}
	<SwatchBook class={className} />
{:else if tool === "move"}
	<Move class={className} />
{:else if tool === "pencil"}
	<Pencil class={className} />
{:else if tool === "spray"}
	<SprayCan class={className} />
{:else if tool === "eraser"}
	<Eraser class={className} />
{:else if tool === "line"}
	<Slash class={className} />
{:else if tool === "curve"}
	<LetterS class={className} />
{:else if tool === "isometric-box"}
	<Box class={className} />
{:else if tool === "shape"}
	<Square class={className} />
{:else if tool === "text"}
	<Type class={className} />
{:else if tool === "fill"}
	<PaintBucket class={className} />
{:else if tool === "gradient"}
	<Blend class={className} />
{:else if tool === "blur"}
	<Droplets class={className} />
{:else if tool === "jumble"}
	<Dices class={className} />
{:else if tool === "shading"}
	<Eclipse class={className} />
{:else if tool === "slice"}
	<Slice class={className} />
{:else if tool === "crop"}
	<Crop class={className} />
{:else if tool === "tile-pencil"}
	<Grid2x2Plus class={className} />
{:else if tool === "tile-eraser"}
	<Grid2x2X class={className} />
{:else if tool === "tile-picker"}
	<Grid2x2Check class={className} />
{:else if tool === "3d-shape-edit"}
	<Move3d class={className} />
{:else}
	<Pipette class={className} />
{/if}
