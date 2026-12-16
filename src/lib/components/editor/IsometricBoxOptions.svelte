<script lang="ts">
	import { Button } from "$lib/components/ui/button/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import type { IsoBoxEdgeMode, ShadingMode } from "$lib/editor/types.js";
	import OptionLabel from "./OptionLabel.svelte";

	const EDGE_MODES: { id: IsoBoxEdgeMode; label: string }[] = [
		{ id: "tool", label: "Tool color" },
		{ id: "average", label: "Adjusted average" },
		{ id: "interface", label: "Blend at interface" },
		{ id: "none", label: "None" },
	];

	const SHADE_MODES: { id: ShadingMode; label: string }[] = [
		{ id: "lighten", label: "Lighten" },
		{ id: "darken", label: "Darken" },
	];
</script>

<div class="space-y-2.5">
	<div class="flex items-center justify-between">
		<OptionLabel
			label="Thickness"
			help="Edge width for outlined boxes, and edge and size thickness for filled boxes."
		/>
		<span
			class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
		>
			{editor.isometricBoxThickness}px
		</span>
	</div>
	<Slider
		type="single"
		min={1}
		max={64}
		step={1}
		bind:value={editor.isometricBoxThickness}
	/>
</div>

<div
	class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
>
	<OptionLabel
		label="Filled shape"
		help="Fill the top, left, and right faces instead of drawing only the outline."
	/>
	<Switch
		bind:checked={editor.isometricBoxFilled}
		aria-label="Filled shape"
	/>
</div>

{#if editor.isometricBoxFilled}
	<div class="space-y-2.5">
		<OptionLabel
			label="Edge color"
			help="Tool color uses one solid color, adjusted average uses one blended outline, blend at interface mixes the touching faces, and none merges the faces."
		/>
		<div class="grid grid-cols-2 gap-1.5" role="group" aria-label="Edge color">
			{#each EDGE_MODES as mode (mode.id)}
				<Button
					variant={editor.isometricBoxEdgeMode === mode.id ? "secondary" : "outline"}
					size="sm"
					class="h-auto whitespace-normal py-1.5 text-[0.625rem] leading-tight"
					onclick={() => (editor.isometricBoxEdgeMode = mode.id)}
					aria-pressed={editor.isometricBoxEdgeMode === mode.id}
				>
					{mode.label}
				</Button>
			{/each}
		</div>
		{#if editor.isometricBoxEdgeMode === "tool"}
			<div
				class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
			>
				<OptionLabel
					label="Other color slot"
					help="Use the opposite primary/secondary color slot for the outline instead of the drawing color."
				/>
				<Switch
					bind:checked={editor.isometricBoxEdgeOtherColor}
					aria-label="Other color slot"
				/>
			</div>
		{/if}
	</div>

	<div class="space-y-3 rounded-lg border p-3">
		<span class="text-xs font-medium">Left face</span>
		<div class="grid grid-cols-2 gap-1.5" role="group" aria-label="Left face shading direction">
			{#each SHADE_MODES as mode (mode.id)}
				<Button
					variant={editor.isometricBoxLeftShadeMode === mode.id ? "secondary" : "outline"}
					size="sm"
					onclick={() => (editor.isometricBoxLeftShadeMode = mode.id)}
					aria-pressed={editor.isometricBoxLeftShadeMode === mode.id}
				>
					{mode.label}
				</Button>
			{/each}
		</div>
		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<span class="text-[0.625rem] text-muted-foreground">Amount</span>
				<span
					class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
				>
					{editor.isometricBoxLeftShade}%
				</span>
			</div>
			<Slider
				type="single"
				min={0}
				max={100}
				step={1}
				bind:value={editor.isometricBoxLeftShade}
			/>
		</div>
	</div>

	<div class="space-y-3 rounded-lg border p-3">
		<span class="text-xs font-medium">Right face</span>
		<div class="grid grid-cols-2 gap-1.5" role="group" aria-label="Right face shading direction">
			{#each SHADE_MODES as mode (mode.id)}
				<Button
					variant={editor.isometricBoxRightShadeMode === mode.id ? "secondary" : "outline"}
					size="sm"
					onclick={() => (editor.isometricBoxRightShadeMode = mode.id)}
					aria-pressed={editor.isometricBoxRightShadeMode === mode.id}
				>
					{mode.label}
				</Button>
			{/each}
		</div>
		<div class="space-y-2">
			<div class="flex items-center justify-between">
				<span class="text-[0.625rem] text-muted-foreground">Amount</span>
				<span
					class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
				>
					{editor.isometricBoxRightShade}%
				</span>
			</div>
			<Slider
				type="single"
				min={0}
				max={100}
				step={1}
				bind:value={editor.isometricBoxRightShade}
			/>
		</div>
	</div>
{/if}

<div class="rounded-lg border border-dashed bg-muted/30 p-3">
	<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
		Click to place the corner, each side end, and the height to finish the box.
		Hold <kbd class="rounded border bg-muted px-1 font-mono text-[0.5625rem]">Shift</kbd> to
		snap the next basis point, <kbd class="rounded border bg-muted px-1 font-mono text-[0.5625rem]">Alt</kbd>
		while moving to shift the whole box, and
		<kbd class="rounded border bg-muted px-1 font-mono text-[0.5625rem]">Ctrl</kbd> to remove
		the last point. Press
		<kbd class="rounded border bg-muted px-1 font-mono text-[0.5625rem]">Esc</kbd> to cancel.
	</p>
</div>
