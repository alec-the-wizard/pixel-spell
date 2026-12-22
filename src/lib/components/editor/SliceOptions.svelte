<script lang="ts">
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { sliceGeometryAt, sliceHasKey } from "$lib/editor/slice.js";

	let name = $state("");
	let x = $state<string | number>(0);
	let y = $state<string | number>(0);
	let width = $state<string | number>(1);
	let height = $state<string | number>(1);
	let error = $state<string | null>(null);
	let lastKey = "";

	let slices = $derived(editor.slices);
	let slice = $derived(editor.activeSlice);
	let geometry = $derived(editor.activeSliceGeometry);
	let hasFrameKey = $derived(
		slice ? sliceHasKey(slice, editor.activeFrame) : false,
	);

	$effect(() => {
		const current = editor.activeSlice;
		const resolved = editor.activeSliceGeometry;
		const frame = editor.activeFrame;
		const key = current && resolved
			? `${current.id}:${frame}:${current.name}:${resolved.x}:${resolved.y}:${resolved.width}:${resolved.height}`
			: "";
		if (key === lastKey) return;
		lastKey = key;
		error = null;
		if (!current || !resolved) {
			name = "";
			x = 0;
			y = 0;
			width = 1;
			height = 1;
			return;
		}
		name = current.name;
		x = resolved.x;
		y = resolved.y;
		width = resolved.width;
		height = resolved.height;
	});

	function selectSlice(id: string): void {
		editor.selectSlice(id || null);
		error = null;
	}

	function numberValue(value: string | number): number | null {
		if (typeof value === "string" && value.trim() === "") return null;
		const parsed =
			typeof value === "number" ? value : Number(String(value).trim());
		return Number.isFinite(parsed) ? parsed : null;
	}

	function commit(): void {
		const current = editor.activeSlice;
		if (!current) return;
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
			error = "Enter whole pixel values for the slice bounds.";
			return;
		}
		const trimmed = name.trim();
		if (!trimmed) {
			error = "Slice name cannot be empty.";
			return;
		}
		const failure = editor.updateSlice(
			current.id,
			{
				name: trimmed,
				x: nextX,
				y: nextY,
				width: nextWidth,
				height: nextHeight,
			},
			"Edit slice",
		);
		error = failure;
	}
</script>

<div class="space-y-4">
	<div class="space-y-2.5">
		<Label for="slice-tool-select">Slice</Label>
		<select
			id="slice-tool-select"
			class="h-9 w-full rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
			value={editor.activeSliceId ?? ""}
			onchange={(event) => selectSlice(event.currentTarget.value)}
		>
			<option value="">
				{slices.length === 0 ? "No slices yet" : "Select a slice…"}
			</option>
			{#each slices as entry (entry.id)}
				{@const entryGeometry = sliceGeometryAt(entry, editor.activeFrame)}
				<option value={entry.id}>
					{entry.name} · {entryGeometry.x}, {entryGeometry.y} · {entryGeometry.width}×{entryGeometry.height}
				</option>
			{/each}
		</select>
		<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
			Drag on empty canvas to create a slice. Click a slice to select it, drag inside to move,
			and drag its handles to resize. Slices may overlap and extend outside the canvas.
		</p>
	</div>

	{#if slice && geometry}
		<div class="space-y-3 rounded-lg border p-3">
			<div class="flex items-center justify-between gap-2">
				<span class="text-[0.625rem] font-medium text-muted-foreground">
					Frame {editor.activeFrame + 1}
				</span>
				<span
					class="rounded border px-1.5 py-0.5 text-[0.5625rem] font-medium uppercase tracking-wide text-muted-foreground"
				>
					{editor.activeFrame === 0
						? "Base key"
						: hasFrameKey
							? "Key on this frame"
							: "Editing creates key"}
				</span>
			</div>
			<div class="grid gap-1.5">
				<Label for="slice-tool-name">Name</Label>
				<Input
					id="slice-tool-name"
					bind:value={name}
					maxlength={60}
					autocomplete="off"
					onchange={commit}
				/>
			</div>

			<div class="grid grid-cols-2 gap-2">
				<div class="grid gap-1.5">
					<Label for="slice-tool-x">X</Label>
					<Input
						id="slice-tool-x"
						type="number"
						step={1}
						bind:value={x}
						class="tabular-nums"
						onchange={commit}
					/>
				</div>
				<div class="grid gap-1.5">
					<Label for="slice-tool-y">Y</Label>
					<Input
						id="slice-tool-y"
						type="number"
						step={1}
						bind:value={y}
						class="tabular-nums"
						onchange={commit}
					/>
				</div>
				<div class="grid gap-1.5">
					<Label for="slice-tool-width">Width</Label>
					<Input
						id="slice-tool-width"
						type="number"
						min={1}
						step={1}
						bind:value={width}
						class="tabular-nums"
						onchange={commit}
					/>
				</div>
				<div class="grid gap-1.5">
					<Label for="slice-tool-height">Height</Label>
					<Input
						id="slice-tool-height"
						type="number"
						min={1}
						step={1}
						bind:value={height}
						class="tabular-nums"
						onchange={commit}
					/>
				</div>
			</div>

			{#if error}
				<p class="text-xs text-destructive">{error}</p>
			{/if}

			<div class="grid grid-cols-2 gap-1.5">
				<Button
					variant="outline"
					size="sm"
					onclick={() => (editor.slicePropertiesOpen = true)}
				>
					<Settings2 class="size-3.5" />
					Properties…
				</Button>
				<Button
					variant="outline"
					size="sm"
					onclick={() => editor.deleteActiveSlice()}
				>
					<Trash2 class="size-3.5" />
					Delete
				</Button>
			</div>
		</div>
	{:else}
		<div class="rounded-lg border border-dashed bg-muted/30 p-3">
			<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
				{slices.length === 0
					? "No slices yet. Drag on the canvas to create the first slice."
					: "Select a slice above or click one on the canvas to edit its bounds."}
			</p>
		</div>
	{/if}
</div>
