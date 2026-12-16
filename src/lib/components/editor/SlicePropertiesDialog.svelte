<script lang="ts">
	import Ban from "@lucide/svelte/icons/ban";
	import Check from "@lucide/svelte/icons/check";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		LAYER_COLOR_PRESETS,
		layerColorName,
	} from "$lib/editor/layer-color.js";
	import { DEFAULT_SLICE_COLOR } from "$lib/editor/slice.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let name = $state("");
	let x = $state<string | number>(0);
	let y = $state<string | number>(0);
	let width = $state<string | number>(1);
	let height = $state<string | number>(1);
	let nineSliceEnabled = $state(false);
	let nineLeft = $state<string | number>(0);
	let nineTop = $state<string | number>(0);
	let nineRight = $state<string | number>(0);
	let nineBottom = $state<string | number>(0);
	let pivotEnabled = $state(false);
	let pivotX = $state<string | number>(0);
	let pivotY = $state<string | number>(0);
	let color = $state<string | null>(null);
	let userData = $state("");
	let error = $state<string | null>(null);
	let wasOpen = false;

	let slice = $derived(editor.activeSlice);
	let colorLabel = $derived(color ? layerColorName(color) : "No color");

	$effect(() => {
		if (open && !wasOpen) {
			const current = editor.activeSlice;
			if (!current) {
				open = false;
				wasOpen = open;
				return;
			}
			name = current.name;
			x = current.x;
			y = current.y;
			width = current.width;
			height = current.height;
			nineSliceEnabled = !!current.nineSlice;
			const defaultInset = Math.max(
				0,
				Math.min(1, current.width - 1, current.height - 1),
			);
			nineLeft = current.nineSlice?.left ?? defaultInset;
			nineTop = current.nineSlice?.top ?? defaultInset;
			nineRight = current.nineSlice?.right ?? defaultInset;
			nineBottom = current.nineSlice?.bottom ?? defaultInset;
			pivotEnabled = !!current.pivot;
			pivotX = current.pivot?.x ?? 0;
			pivotY = current.pivot?.y ?? 0;
			color = current.color ?? null;
			userData = current.userData ?? "";
			error = null;
		}
		wasOpen = open;
	});

	function choose(next: string | null): void {
		color = next;
	}

	function numberValue(value: string | number, fallback: number): number {
		if (typeof value === "string" && value.trim() === "") return fallback;
		const parsed =
			typeof value === "number" ? value : Number(String(value).trim());
		return Number.isFinite(parsed) ? parsed : fallback;
	}

	function apply(): void {
		const current = editor.activeSlice;
		if (!current) return;

		const nextWidth = numberValue(width, current.width);
		const nextHeight = numberValue(height, current.height);
		const trimmed = name.trim();
		if (!trimmed) {
			error = "Slice name cannot be empty.";
			return;
		}
		if (nineSliceEnabled) {
			const insets = [nineLeft, nineTop, nineRight, nineBottom];
			if (insets.some((value) => !Number.isFinite(Number(value)))) {
				error = "9-slice insets must be whole numbers of 0 or more.";
				return;
			}
		}
		if (pivotEnabled) {
			if (!Number.isFinite(Number(pivotX)) || !Number.isFinite(Number(pivotY))) {
				error = "Pivot coordinates must be whole numbers.";
				return;
			}
		}

		const failure = editor.updateSlice(
			current.id,
			{
				name: trimmed,
				x: numberValue(x, current.x),
				y: numberValue(y, current.y),
				width: nextWidth,
				height: nextHeight,
				color,
				nineSlice: nineSliceEnabled
					? {
							left: Number(nineLeft),
							top: Number(nineTop),
							right: Number(nineRight),
							bottom: Number(nineBottom),
						}
					: null,
				pivot: pivotEnabled
					? { x: Number(pivotX), y: Number(pivotY) }
					: null,
				userData,
			},
			"Slice properties",
		);
		if (failure) {
			error = failure;
			return;
		}
		open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-1.5rem)] gap-3 overflow-y-auto sm:max-w-3xl">
		<Dialog.Header class="gap-1">
			<Dialog.Title>Slice properties</Dialog.Title>
			<Dialog.Description>
				Bounds, 9-slice, pivot, color, and metadata for {slice?.name ?? "the slice"}.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-3">
			<div class="grid items-start gap-3 sm:grid-cols-2">
				<div class="grid gap-3">
					<div class="grid gap-2 rounded-lg border p-2.5">
						<div class="grid gap-1">
							<Label for="slice-properties-name">Name</Label>
							<Input
								id="slice-properties-name"
								bind:value={name}
								maxlength={60}
								autocomplete="off"
								class="h-8"
							/>
						</div>
						<div class="grid grid-cols-4 gap-2">
							<div class="grid gap-1">
								<Label for="slice-properties-x">X</Label>
								<Input
									id="slice-properties-x"
									type="number"
									step={1}
									bind:value={x}
									class="h-8 tabular-nums"
								/>
							</div>
							<div class="grid gap-1">
								<Label for="slice-properties-y">Y</Label>
								<Input
									id="slice-properties-y"
									type="number"
									step={1}
									bind:value={y}
									class="h-8 tabular-nums"
								/>
							</div>
							<div class="grid gap-1">
								<Label for="slice-properties-width">Width</Label>
								<Input
									id="slice-properties-width"
									type="number"
									min={1}
									step={1}
									bind:value={width}
									class="h-8 tabular-nums"
								/>
							</div>
							<div class="grid gap-1">
								<Label for="slice-properties-height">Height</Label>
								<Input
									id="slice-properties-height"
									type="number"
									min={1}
									step={1}
									bind:value={height}
									class="h-8 tabular-nums"
								/>
							</div>
						</div>
						<p class="text-[0.625rem] text-muted-foreground">
							Position and size in pixels. Slices stay inside the canvas and cannot
							overlap.
						</p>
					</div>

					<div class="grid gap-1">
						<Label for="slice-properties-user-data">User data</Label>
						<Input
							id="slice-properties-user-data"
							bind:value={userData}
							maxlength={500}
							placeholder="Optional metadata"
							autocomplete="off"
							class="h-8"
						/>
					</div>

					<div class="grid gap-1.5">
						<div class="flex items-center justify-between">
							<Label>Color</Label>
							<span class="text-[0.625rem] text-muted-foreground">{colorLabel}</span>
						</div>
						<div class="flex flex-wrap gap-1.5">
							{#each LAYER_COLOR_PRESETS as preset (preset.value)}
								<button
									type="button"
									class={cn(
										"flex size-5 items-center justify-center rounded border border-black/10 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring dark:border-white/10",
										color === preset.value &&
											"ring-2 ring-ring ring-offset-1 ring-offset-background",
									)}
									style:background={preset.value}
									title={preset.name}
									aria-label={`${preset.name} slice color`}
									aria-pressed={color === preset.value}
									onclick={() => choose(preset.value)}
								>
									{#if color === preset.value}
										<Check class="size-3 text-black/70" />
									{/if}
								</button>
							{/each}
						</div>
						<div class="flex items-center gap-2">
							<Button
								variant="outline"
								size="sm"
								class="h-7 px-2 text-[0.6875rem]"
								disabled={!color}
								onclick={() => choose(null)}
							>
								<Ban class="size-3" />
								No color
							</Button>
							<label
								class="ml-auto flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
								title="Pick a custom slice color"
							>
								<input
									type="color"
									class="size-4 cursor-pointer rounded border-0 bg-transparent p-0"
									value={color ?? DEFAULT_SLICE_COLOR}
									aria-label="Custom slice color"
									onchange={(event) => choose(event.currentTarget.value)}
								/>
								Custom
							</label>
						</div>
						<p class="text-[0.625rem] text-muted-foreground">
							Canvas preview only; slices are not exported.
						</p>
					</div>
				</div>

				<div class="grid gap-3">
					<div class="grid gap-2 rounded-lg border p-2.5">
						<div class="flex items-center justify-between gap-3">
							<div>
								<Label for="slice-properties-nine">9-slice</Label>
								<p class="text-[0.625rem] text-muted-foreground">
									Corner and edge insets for nine-patch rendering.
								</p>
							</div>
							<Switch
								id="slice-properties-nine"
								checked={nineSliceEnabled}
								onCheckedChange={(checked) => (nineSliceEnabled = checked)}
								aria-label="Enable 9-slice"
							/>
						</div>
						{#if nineSliceEnabled}
							<div class="grid grid-cols-4 gap-2">
								<div class="grid gap-1">
									<Label for="slice-nine-left">Left</Label>
									<Input
										id="slice-nine-left"
										type="number"
										min={0}
										step={1}
										bind:value={nineLeft}
										class="h-8 tabular-nums"
									/>
								</div>
								<div class="grid gap-1">
									<Label for="slice-nine-top">Top</Label>
									<Input
										id="slice-nine-top"
										type="number"
										min={0}
										step={1}
										bind:value={nineTop}
										class="h-8 tabular-nums"
									/>
								</div>
								<div class="grid gap-1">
									<Label for="slice-nine-right">Right</Label>
									<Input
										id="slice-nine-right"
										type="number"
										min={0}
										step={1}
										bind:value={nineRight}
										class="h-8 tabular-nums"
									/>
								</div>
								<div class="grid gap-1">
									<Label for="slice-nine-bottom">Bottom</Label>
									<Input
										id="slice-nine-bottom"
										type="number"
										min={0}
										step={1}
										bind:value={nineBottom}
										class="h-8 tabular-nums"
									/>
								</div>
							</div>
						{/if}
					</div>

					<div class="grid gap-2 rounded-lg border p-2.5">
						<div class="flex items-center justify-between gap-3">
							<div>
								<Label for="slice-properties-pivot">Pivot</Label>
								<p class="text-[0.625rem] text-muted-foreground">
									Anchor measured from the slice's top-left corner.
								</p>
							</div>
							<Switch
								id="slice-properties-pivot"
								checked={pivotEnabled}
								onCheckedChange={(checked) => (pivotEnabled = checked)}
								aria-label="Enable pivot"
							/>
						</div>
						{#if pivotEnabled}
							<div class="grid grid-cols-2 gap-2">
								<div class="grid gap-1">
									<Label for="slice-pivot-x">Pivot X</Label>
									<Input
										id="slice-pivot-x"
										type="number"
										step={1}
										bind:value={pivotX}
										class="h-8 tabular-nums"
									/>
								</div>
								<div class="grid gap-1">
									<Label for="slice-pivot-y">Pivot Y</Label>
									<Input
										id="slice-pivot-y"
										type="number"
										step={1}
										bind:value={pivotY}
										class="h-8 tabular-nums"
									/>
								</div>
							</div>
						{/if}
					</div>
				</div>
			</div>

			{#if error}
				<p class="text-xs text-destructive">{error}</p>
			{/if}
		</div>

		<Dialog.Footer class="py-3">
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button onclick={apply}>Apply</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
