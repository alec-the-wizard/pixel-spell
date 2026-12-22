<script lang="ts">
	import Ban from "@lucide/svelte/icons/ban";
	import Check from "@lucide/svelte/icons/check";
	import Plus from "@lucide/svelte/icons/plus";
	import Trash2 from "@lucide/svelte/icons/trash-2";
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
	import {
		DEFAULT_SLICE_COLOR,
		normalizeSliceColor,
		nineSliceToCenterRect,
		sliceColorParts,
		sliceGeometryAt,
		sliceHasKey,
		sliceKeyFrames,
		withSliceColorAlpha,
	} from "$lib/editor/slice.js";
	import type {
		Slice,
		SliceProperties,
		SlicePropertyValue,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	type PropertyKind = "string" | "number" | "boolean";
	interface PropertyRow {
		id: number;
		name: string;
		kind: PropertyKind;
		text: string;
		flag: boolean;
	}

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
	let propertyRows = $state<PropertyRow[]>([]);
	let propertySeq = 1;
	let error = $state<string | null>(null);
	let wasOpen = false;
	let loadedSliceId = "";
	let loadedFrame = -1;

	let slice = $derived(editor.activeSlice);
	let currentFrame = $derived(editor.activeFrame);
	let keyFrames = $derived(slice ? sliceKeyFrames(slice) : []);
	let colorParts = $derived(sliceColorParts({ color: color ?? undefined }));
	let baseColor = $derived(color ? normalizeSliceColor(color)?.slice(0, 7) ?? null : null);
	let colorLabel = $derived(
		color
			? colorParts.a >= 255
				? layerColorName(color.slice(0, 7))
				: `${layerColorName(color.slice(0, 7))} · α ${colorParts.a}`
			: "No color",
	);
	let centerRect = $derived.by(() => {
		if (!nineSliceEnabled) return null;
		const nextWidth = numberValue(width, 1);
		const nextHeight = numberValue(height, 1);
		const nine = {
			left: numberValue(nineLeft, 0),
			top: numberValue(nineTop, 0),
			right: numberValue(nineRight, 0),
			bottom: numberValue(nineBottom, 0),
		};
		if (
			[nine.left, nine.top, nine.right, nine.bottom].some(
				(value) => !Number.isFinite(value) || value < 0,
			) ||
			nine.left + nine.right > nextWidth ||
			nine.top + nine.bottom > nextHeight
		) {
			return null;
		}
		return nineSliceToCenterRect(nine, nextWidth, nextHeight);
	});

	function loadGeometry(current: Slice, frame: number): void {
		const resolved = sliceGeometryAt(current, frame);
		x = resolved.x;
		y = resolved.y;
		width = resolved.width;
		height = resolved.height;
		nineSliceEnabled = !!resolved.nineSlice;
		const defaultInset = Math.max(
			0,
			Math.min(1, resolved.width - 1, resolved.height - 1),
		);
		nineLeft = resolved.nineSlice?.left ?? defaultInset;
		nineTop = resolved.nineSlice?.top ?? defaultInset;
		nineRight = resolved.nineSlice?.right ?? defaultInset;
		nineBottom = resolved.nineSlice?.bottom ?? defaultInset;
		pivotEnabled = !!resolved.pivot;
		pivotX = resolved.pivot?.x ?? 0;
		pivotY = resolved.pivot?.y ?? 0;
	}

	function loadProperties(current: Slice): void {
		propertyRows = Object.entries(current.properties ?? {}).map(
			([propertyName, value]) => ({
				id: propertySeq++,
				name: propertyName,
				kind:
					typeof value === "boolean"
						? "boolean"
						: typeof value === "number"
							? "number"
							: "string",
				text: typeof value === "string" ? value : String(value),
				flag: value === true,
			}),
		);
	}

	function loadSlice(current: Slice): void {
		name = current.name;
		color = current.color ?? null;
		userData = current.userData ?? "";
		loadProperties(current);
		loadGeometry(current, editor.activeFrame);
	}

	$effect(() => {
		if (open && !wasOpen) {
			const current = editor.activeSlice;
			if (!current) {
				open = false;
				wasOpen = open;
				return;
			}
			error = null;
			loadedSliceId = current.id;
			loadedFrame = editor.activeFrame;
			loadSlice(current);
		}
		wasOpen = open;
	});

	$effect(() => {
		if (!open) return;
		const current = editor.activeSlice;
		const frame = editor.activeFrame;
		if (!current) {
			open = false;
			return;
		}
		if (current.id !== loadedSliceId) {
			loadedSliceId = current.id;
			loadedFrame = frame;
			error = null;
			loadSlice(current);
			return;
		}
		if (frame !== loadedFrame) {
			loadedFrame = frame;
			loadGeometry(current, frame);
		}
	});

	function choose(next: string | null): void {
		if (next === null) {
			color = null;
			return;
		}
		const normalized = normalizeSliceColor(next);
		if (!normalized) {
			error = "Color must be a #rrggbb or #rrggbbaa hex value.";
			return;
		}
		color = normalized;
		error = null;
	}

	function chooseRgb(next: string): void {
		const alpha = colorParts.a;
		color = withSliceColorAlpha(next, alpha);
	}

	function setAlpha(value: number): void {
		if (!color) return;
		const alpha = Math.max(0, Math.min(255, Math.round(value)));
		color = withSliceColorAlpha(color, alpha);
	}

	function numberValue(value: string | number, fallback: number): number {
		if (typeof value === "string" && value.trim() === "") return fallback;
		const parsed =
			typeof value === "number" ? value : Number(String(value).trim());
		return Number.isFinite(parsed) ? parsed : fallback;
	}

	function goToKey(frame: number): void {
		editor.selectFrame(frame, { preserveSelection: true });
		const current = editor.activeSlice;
		if (current) {
			loadedFrame = frame;
			loadGeometry(current, frame);
		}
	}

	function addKeyHere(): void {
		const current = editor.activeSlice;
		if (!current || currentFrame <= 0) return;
		if (editor.addSliceKey(current.id, currentFrame)) {
			loadGeometry(editor.activeSlice ?? current, currentFrame);
		}
	}

	function removeKeyHere(): void {
		const current = editor.activeSlice;
		if (!current || currentFrame <= 0) return;
		if (editor.removeSliceKey(current.id, currentFrame)) {
			loadGeometry(editor.activeSlice ?? current, currentFrame);
		}
	}

	function addProperty(): void {
		propertyRows = [
			...propertyRows,
			{ id: propertySeq++, name: "", kind: "string", text: "", flag: false },
		];
	}

	function removeProperty(id: number): void {
		propertyRows = propertyRows.filter((row) => row.id !== id);
	}

	function setPropertyKind(row: PropertyRow, kind: PropertyKind): void {
		row.kind = kind;
		if (kind === "number" && !Number.isFinite(Number(row.text))) row.text = "0";
		if (kind === "boolean") row.flag = row.text.toLowerCase() === "true";
	}

	function buildProperties(): SliceProperties | null | string {
		const result: SliceProperties = {};
		for (const row of propertyRows) {
			const propertyName = row.name.trim();
			if (!propertyName) return "Property names cannot be empty.";
			if (
				propertyName === "__proto__" ||
				propertyName === "prototype" ||
				propertyName === "constructor"
			) {
				return `“${propertyName}” is not a valid property name.`;
			}
			if (propertyName in result) {
				return `Duplicate property “${propertyName}”.`;
			}
			let value: SlicePropertyValue;
			if (row.kind === "boolean") value = row.flag;
			else if (row.kind === "number") {
				const parsed = Number(row.text.trim());
				if (row.text.trim() === "" || !Number.isFinite(parsed)) {
					return `Property “${propertyName}” must be a number.`;
				}
				value = parsed;
			} else value = row.text;
			result[propertyName] = value;
		}
		return Object.keys(result).length > 0 ? result : null;
	}

	function apply(): void {
		const current = editor.activeSlice;
		const currentGeometry = editor.activeSliceGeometry;
		if (!current || !currentGeometry) return;

		const nextWidth = numberValue(width, currentGeometry.width);
		const nextHeight = numberValue(height, currentGeometry.height);
		const trimmed = name.trim();
		if (!trimmed) {
			error = "Slice name cannot be empty.";
			return;
		}
		if (nineSliceEnabled) {
			const insets = [nineLeft, nineTop, nineRight, nineBottom];
			if (
				insets.some(
					(value) => !Number.isFinite(Number(value)) || String(value).trim() === "",
				)
			) {
				error = "9-slice insets must be whole numbers of 0 or more.";
				return;
			}
		}
		if (pivotEnabled) {
			if (
				!Number.isFinite(Number(pivotX)) ||
				!Number.isFinite(Number(pivotY)) ||
				String(pivotX).trim() === "" ||
				String(pivotY).trim() === ""
			) {
				error = "Pivot coordinates must be whole numbers.";
				return;
			}
		}
		const properties = buildProperties();
		if (typeof properties === "string") {
			error = properties;
			return;
		}

		const failure = editor.updateSlice(
			current.id,
			{
				name: trimmed,
				x: numberValue(x, currentGeometry.x),
				y: numberValue(y, currentGeometry.y),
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
				properties,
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
	<Dialog.Content class="max-h-[calc(100svh-1.5rem)] gap-3 overflow-y-auto sm:max-w-4xl">
		<Dialog.Header class="gap-1">
			<Dialog.Title>Slice properties</Dialog.Title>
			<Dialog.Description>
				Bounds, keys, 9-slice, pivot, RGBA color, user data, and properties for
				{slice?.name ?? "the slice"}.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-3">
			<div class="flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[0.6875rem] text-muted-foreground">
				<span class="font-medium text-foreground">Frame {currentFrame + 1}</span>
				{#if currentFrame === 0}
					<span>Editing the base key (frame 1).</span>
				{:else if slice && sliceHasKey(slice, currentFrame)}
					<span>This frame has its own key; geometry changes apply from here on.</span>
				{:else}
					<span>
						No key here yet. Applying geometry changes creates a key on this
						frame.
					</span>
				{/if}
				<div class="ml-auto flex items-center gap-1">
					{#if currentFrame > 0 && slice && !sliceHasKey(slice, currentFrame)}
						<Button
							variant="outline"
							size="sm"
							class="h-6 px-2 text-[0.625rem]"
							onclick={addKeyHere}
						>
							<Plus class="size-3" /> Add key here
						</Button>
					{/if}
					{#if currentFrame > 0 && slice && sliceHasKey(slice, currentFrame)}
						<Button
							variant="outline"
							size="sm"
							class="h-6 px-2 text-[0.625rem]"
							onclick={removeKeyHere}
						>
							<Trash2 class="size-3" /> Remove key
						</Button>
					{/if}
				</div>
			</div>

			{#if keyFrames.length > 1}
				<div class="flex flex-wrap items-center gap-1.5">
					<span class="text-[0.6875rem] font-medium text-muted-foreground">Keys</span>
					{#each keyFrames as keyFrame (keyFrame)}
						<button
							type="button"
							class={cn(
								"rounded-md border px-2 py-0.5 text-[0.625rem] tabular-nums transition-colors",
								keyFrame === currentFrame
									? "border-primary bg-primary/15 text-foreground"
									: "text-muted-foreground hover:bg-accent hover:text-foreground",
							)}
							title={`Go to frame ${keyFrame + 1}`}
							onclick={() => goToKey(keyFrame)}
						>
							{keyFrame === 0 ? "Base · F1" : `F${keyFrame + 1}`}
						</button>
					{/each}
				</div>
			{/if}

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
							Position and size in pixels. Slices may overlap and can extend
							outside the canvas.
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
						<p class="text-[0.625rem] text-muted-foreground">
							Exported as the slice's Aseprite-style <code>data</code> string.
						</p>
					</div>

					<div class="grid gap-1.5 rounded-lg border p-2.5">
						<div class="flex items-center justify-between gap-2">
							<Label>Properties</Label>
							<Button
								variant="outline"
								size="sm"
								class="h-6 px-2 text-[0.625rem]"
								onclick={addProperty}
							>
								<Plus class="size-3" /> Add
							</Button>
						</div>
						{#if propertyRows.length === 0}
							<p class="text-[0.625rem] text-muted-foreground">
								Optional typed key/value properties (string, number, or boolean).
							</p>
						{:else}
							<div class="grid gap-1.5">
								{#each propertyRows as row (row.id)}
									<div class="grid grid-cols-[minmax(0,1fr)_4.75rem_minmax(0,1fr)_1.5rem] items-center gap-1.5">
										<Input
											placeholder="Name"
											value={row.name}
											maxlength={60}
											class="h-7 text-[0.6875rem]"
											oninput={(event) =>
												(row.name = event.currentTarget.value)}
											aria-label="Property name"
										/>
										<select
											class="h-7 w-full rounded-md border bg-background px-1 text-[0.6875rem] outline-none focus-visible:ring-2 focus-visible:ring-ring"
											value={row.kind}
											aria-label="Property type"
											onchange={(event) =>
												setPropertyKind(
													row,
													(event.currentTarget as HTMLSelectElement)
														.value as PropertyKind,
												)}
										>
											<option value="string">String</option>
											<option value="number">Number</option>
											<option value="boolean">Boolean</option>
										</select>
										{#if row.kind === "boolean"}
											<label class="flex h-7 items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
												<input
													type="checkbox"
													class="size-3.5 accent-primary"
													checked={row.flag}
													onchange={(event) =>
														(row.flag = event.currentTarget.checked)}
												/>
												{row.flag ? "true" : "false"}
											</label>
										{:else}
											<Input
												placeholder={row.kind === "number" ? "0" : "Value"}
												type={row.kind === "number" ? "number" : "text"}
												value={row.text}
												maxlength={500}
												class="h-7 text-[0.6875rem]"
												oninput={(event) =>
													(row.text = event.currentTarget.value)}
												aria-label="Property value"
											/>
										{/if}
										<Button
											variant="ghost"
											size="icon-xs"
											title="Remove property"
											aria-label="Remove property"
											onclick={() => removeProperty(row.id)}
										>
											<Trash2 class="size-3" />
										</Button>
									</div>
								{/each}
							</div>
						{/if}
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
										baseColor === preset.value &&
											"ring-2 ring-ring ring-offset-1 ring-offset-background",
									)}
									style:background={preset.value}
									title={preset.name}
									aria-label={`${preset.name} slice color`}
									aria-pressed={baseColor === preset.value}
									onclick={() => choose(preset.value)}
								>
									{#if baseColor === preset.value}
										<Check class="size-3 text-black/70" />
									{/if}
								</button>
							{/each}
						</div>
						<div class="flex flex-wrap items-center gap-2">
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
								class="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[0.6875rem] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
								title="Pick a custom slice color"
							>
								<input
									type="color"
									class="size-4 cursor-pointer rounded border-0 bg-transparent p-0"
									value={baseColor ?? DEFAULT_SLICE_COLOR}
									aria-label="Custom slice color"
									onchange={(event) => chooseRgb(event.currentTarget.value)}
								/>
								Custom
							</label>
							<label class="ml-auto flex items-center gap-1.5 text-[0.6875rem] text-muted-foreground">
								Alpha
								<input
									type="number"
									min={0}
									max={255}
									step={1}
									class="h-7 w-16 rounded-md border bg-background px-1.5 text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
									value={colorParts.a}
									disabled={!color}
									aria-label="Slice color alpha"
									onchange={(event) => setAlpha(Number(event.currentTarget.value))}
								/>
							</label>
						</div>
						<p class="text-[0.625rem] text-muted-foreground">
							Canvas preview and exported RGBA color; slices themselves are not
							baked into images.
						</p>
					</div>
				</div>

				<div class="grid gap-3">
					<div class="grid gap-2 rounded-lg border p-2.5">
						<div class="flex items-center justify-between gap-3">
							<div>
								<Label for="slice-properties-nine">9-slice (center)</Label>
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
							{#if centerRect}
								<p class="text-[0.625rem] text-muted-foreground">
									Center rect: <span class="font-mono tabular-nums"
										>{centerRect.x}, {centerRect.y} · {centerRect.width}×{centerRect.height}</span
									>
									(local to the slice)
								</p>
							{/if}
						{/if}
					</div>

					<div class="grid gap-2 rounded-lg border p-2.5">
						<div class="flex items-center justify-between gap-3">
							<div>
								<Label for="slice-properties-pivot">Pivot</Label>
								<p class="text-[0.625rem] text-muted-foreground">
									Anchor measured from the slice's top-left corner (can lie
									outside the bounds).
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
