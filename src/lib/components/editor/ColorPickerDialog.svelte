<script lang="ts">
	import Circle from "@lucide/svelte/icons/circle";
	import Plus from "@lucide/svelte/icons/plus";
	import Square from "@lucide/svelte/icons/square";
	import Triangle from "@lucide/svelte/icons/triangle";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import {
		colorWithAlpha,
		hexToRgb,
		hsvToRgb,
		normalizeHex,
		rgbToHex,
		rgbToHsv,
		type Rgb,
	} from "$lib/editor/color.js";
	import {
		COLOR_MODELS,
		channelTrack,
		colorModel,
		formatChannelValue,
		type ColorModelId,
	} from "$lib/editor/color-spaces.js";
	import {
		COLOR_VISION_OPTIONS,
		colorVisionLabel,
		normalizeColorVisionType,
		simulateColorVisionHex,
		type ColorVisionType,
	} from "$lib/editor/colorblind.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		MAX_PALETTE_COLORS,
		nearestPaletteColor,
	} from "$lib/editor/palette.js";
	import type { ColorSlot } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let {
		open = $bindable(false),
		slot = "primary",
	}: { open?: boolean; slot?: ColorSlot } = $props();

	type PickerShape = "square" | "triangle" | "circle";

	/** Workspace preference: the picker shape and channel model survive reloads. */
	const PICKER_PREF_KEY = "pixel-spell-color-picker";

	function loadPickerPrefs(): { shape: PickerShape; model: ColorModelId } {
		const fallback = { shape: "square" as PickerShape, model: "rgb" as ColorModelId };
		try {
			const raw = localStorage.getItem(PICKER_PREF_KEY);
			if (!raw) return fallback;
			const parsed = JSON.parse(raw) as { shape?: unknown; model?: unknown };
			return {
				shape:
					parsed.shape === "triangle" || parsed.shape === "circle"
						? parsed.shape
						: "square",
				model: COLOR_MODELS.some((model) => model.id === parsed.model)
					? (parsed.model as ColorModelId)
					: "rgb",
			};
		} catch {
			return fallback;
		}
	}

	const initialPrefs = loadPickerPrefs();

	const HUE_TRACK =
		"linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

	const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
	const wrapHue = (value: number) => ((value % 360) + 360) % 360;
	const hexOf = (color: Rgb) => rgbToHex(color.r, color.g, color.b);

	let fieldArea: HTMLDivElement | undefined;
	let triangleCanvas = $state<HTMLCanvasElement | undefined>(undefined);
	let draggingField = false;

	let shape = $state<PickerShape>(initialPrefs.shape);
	let modelId = $state<ColorModelId>(initialPrefs.model);
	/** Remembered hue so achromatic picks keep the last chosen angle. */
	let hueAnchor = $state(0);

	let hexDraft = $state("");
	let hexFocused = $state(false);

	let activeHex = $derived(
		slot === "primary" ? editor.primaryColor : editor.secondaryColor,
	);
	let activeAlpha = $derived(
		slot === "primary" ? editor.alpha : editor.secondaryAlpha,
	);
	let alphaPercent = $derived(Math.round((activeAlpha / 255) * 100));
	let rgb = $derived(hexToRgb(activeHex));
	let hsv = $derived(rgbToHsv(rgb));
	let hue = $derived(hsv.s > 0 ? hsv.h : hueAnchor);
	let saturation = $derived(hsv.s);
	let value = $derived(hsv.v);

	let model = $derived(colorModel(modelId));
	let modelValues = $derived(model.fromHex(activeHex, hue));

	let palette = $derived(editor.activePalette);
	let paletteVision = $state<ColorVisionType>("none");
	let slotLabel = $derived(slot === "primary" ? "Primary" : "Secondary");
	let mouseLabel = $derived(slot === "primary" ? "left mouse" : "right mouse");
	let inPalette = $derived(palette.colors.includes(activeHex));
	let nearestPaletteHex = $derived(
		nearestPaletteColor(palette.colors, activeHex),
	);
	let canAddToPalette = $derived(
		!editor.paletteLocked &&
			palette.colors.length < MAX_PALETTE_COLORS &&
			!inPalette,
	);
	let addToPaletteTitle = $derived(
		editor.paletteLocked
			? "Unlock the palette to add colors"
			: palette.colors.length >= MAX_PALETTE_COLORS
				? "Palette is full"
				: inPalette
					? "This color is already in the palette"
					: palette.builtin
						? "Add to an editable copy of the default palette"
						: "Add this color to the palette",
	);

	/** Where the picker handle sits, in percent of the square field box. */
	let markerPoint = $derived.by(() => {
		if (shape === "circle") {
			const radians = (hue * Math.PI) / 180;
			const radius = saturation * 50;
			return {
				x: 50 + Math.sin(radians) * radius,
				y: 50 - Math.cos(radians) * radius,
			};
		}
		if (shape === "triangle") {
			// Barycentric weights for the white, black, and hue vertices.
			const white = value * (1 - saturation);
			const black = 1 - value;
			const hueWeight = value * saturation;
			return {
				x: (0.5 * white + hueWeight) * 100,
				y: (black + hueWeight) * 100,
			};
		}
		return { x: saturation * 100, y: (1 - value) * 100 };
	});

	let valueTrack = $derived(
		`linear-gradient(to right, #000000, ${hexOf(hsvToRgb(hue, saturation, 1))})`,
	);

	let fieldAria = $derived.by(() => {
		if (shape === "circle") {
			return {
				now: Math.round(hue),
				min: 0,
				max: 359,
				text: `Hue ${Math.round(hue)}°, saturation ${Math.round(saturation * 100)}%`,
			};
		}
		return {
			now: Math.round(saturation * 100),
			min: 0,
			max: 100,
			text: `Saturation ${Math.round(saturation * 100)}%, brightness ${Math.round(value * 100)}%`,
		};
	});

	$effect(() => {
		if (!open || hsv.s <= 0) return;
		hueAnchor = hsv.h;
	});

	$effect(() => {
		if (!hexFocused) hexDraft = activeHex;
	});

	$effect(() => {
		try {
			localStorage.setItem(
				PICKER_PREF_KEY,
				JSON.stringify({ shape, model: modelId }),
			);
		} catch {
			// Private-mode storage can be unavailable; the preference just resets.
		}
	});

	$effect(() => {
		if (!open || shape !== "triangle") return;
		renderTriangle();
	});

	function setActiveHex(next: string): boolean {
		const normalized = normalizeHex(next);
		if (!normalized) return false;
		editor.setColor(slot, normalized);
		return true;
	}

	function applyHsv(
		nextHue = hue,
		nextSaturation = saturation,
		nextValue = value,
	): void {
		const h = wrapHue(nextHue);
		const s = clamp01(nextSaturation);
		const v = clamp01(nextValue);
		// Keep the remembered hue when the result is achromatic (such as the
		// wheel's undefined center angle).
		if (s > 0) hueAnchor = h;
		editor.setColor(slot, hexOf(hsvToRgb(h, s, v)));
	}

	/** Hue slider edits always move the anchor, even from a gray color. */
	function applyHue(nextHue: number): void {
		hueAnchor = wrapHue(nextHue);
		editor.setColor(slot, hexOf(hsvToRgb(hueAnchor, saturation, value)));
	}

	/** Applies one channel edit in the active color model. */
	function commitChannel(index: number, next: number): void {
		if (!Number.isFinite(next)) return;
		const channel = model.channels[index];
		if (!channel) return;
		const values = [...modelValues];
		values[index] = Math.max(channel.min, Math.min(channel.max, next));
		if (model.hueChannel === index) hueAnchor = wrapHue(values[index]!);
		editor.setColor(slot, model.toHex(values));
	}

	function onHexInput(event: Event): void {
		hexDraft = (event.currentTarget as HTMLInputElement).value;
		setActiveHex(hexDraft);
	}

	function commitHex(): void {
		if (setActiveHex(hexDraft)) editor.snapColorToPalette(slot);
		hexDraft = activeHex;
		hexFocused = false;
	}

	function onAlphaInput(event: Event): void {
		editor.setColorAlpha(slot, Number((event.currentTarget as HTMLInputElement).value));
	}

	function commitAlphaPercent(event: Event): void {
		const percent = Number((event.currentTarget as HTMLInputElement).value);
		if (!Number.isFinite(percent)) return;
		editor.setColorAlpha(
			slot,
			Math.round((Math.max(0, Math.min(100, percent)) / 100) * 255),
		);
	}

	/** Barycentric weights inside the hue triangle: white, black, hue. */
	function triangleWeights(
		x: number,
		y: number,
	): { white: number; black: number; hue: number } {
		const ax = 0.5;
		const ay = 0;
		const bx = 0;
		const by = 1;
		const cx = 1;
		const cy = 1;
		const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
		let white = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / det;
		let black = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / det;
		let hueWeight = 1 - white - black;
		white = Math.max(0, white);
		black = Math.max(0, black);
		hueWeight = Math.max(0, hueWeight);
		const total = white + black + hueWeight || 1;
		return { white: white / total, black: black / total, hue: hueWeight / total };
	}

	function updateFromPointer(event: PointerEvent): void {
		if (!fieldArea) return;
		const rect = fieldArea.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return;
		const x = (event.clientX - rect.left) / rect.width;
		const y = (event.clientY - rect.top) / rect.height;

		if (shape === "circle") {
			const dx = x - 0.5;
			const dy = y - 0.5;
			const radius = Math.hypot(dx, dy);
			const angle = wrapHue((Math.atan2(dx, -dy) * 180) / Math.PI);
			applyHsv(angle, Math.min(1, radius / 0.5), value);
			return;
		}

		if (shape === "triangle") {
			const weights = triangleWeights(x, y);
			const hueColor = hsvToRgb(hue, 1, 1);
			const channel = (pure: number) =>
				Math.round(weights.white * 255 + weights.hue * pure);
			editor.setColor(
				slot,
				rgbToHex(channel(hueColor.r), channel(hueColor.g), channel(hueColor.b)),
			);
			return;
		}

		applyHsv(hue, clamp01(x), 1 - clamp01(y));
	}

	function onFieldPointerDown(event: PointerEvent): void {
		if (event.button !== 0) return;
		event.preventDefault();
		draggingField = true;
		try {
			fieldArea?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointer events may not own a capture target.
		}
		updateFromPointer(event);
	}

	function onFieldPointerMove(event: PointerEvent): void {
		if (!draggingField) return;
		updateFromPointer(event);
	}

	function onFieldPointerUp(event: PointerEvent): void {
		draggingField = false;
		if (fieldArea?.hasPointerCapture(event.pointerId)) {
			fieldArea.releasePointerCapture(event.pointerId);
		}
		// Palette lock snaps only when the picker is released, so dragging
		// remains smooth and still previews intermediate colors.
		editor.snapColorToPalette(slot);
	}

	function onFieldKeydown(event: KeyboardEvent): void {
		const step = event.shiftKey ? 0.1 : 0.02;
		if (event.key === "ArrowLeft") applyHsv(undefined, saturation - step);
		else if (event.key === "ArrowRight") applyHsv(undefined, saturation + step);
		else if (event.key === "ArrowUp") applyHsv(undefined, undefined, value + step);
		else if (event.key === "ArrowDown") applyHsv(undefined, undefined, value - step);
		else return;
		event.preventDefault();
	}

	/**
	 * Paints the hue triangle: white at the top, black bottom-left, the current
	 * hue bottom-right. Per-pixel barycentric interpolation is needed because
	 * CSS gradients cannot blend three independent vertices.
	 */
	let triangleImage: ImageData | null = null;

	function renderTriangle(): void {
		const canvas = triangleCanvas;
		if (!canvas) return;
		const size = 256;
		if (canvas.width !== size || canvas.height !== size) {
			canvas.width = size;
			canvas.height = size;
			triangleImage = null;
		}
		const context = canvas.getContext("2d");
		if (!context) return;

		if (!triangleImage) triangleImage = context.createImageData(size, size);
		const image = triangleImage;
		const data = image.data;
		const hueColor = hsvToRgb(hue, 1, 1);
		const ax = size / 2;
		const ay = 0;
		const bx = 0;
		const by = size;
		const cx = size;
		const cy = size;
		const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);

		for (let y = 0; y < size; y++) {
			const py = y + 0.5;
			for (let x = 0; x < size; x++) {
				const px = x + 0.5;
				let white = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / det;
				let black = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / det;
				let hueWeight = 1 - white - black;
				white = Math.max(0, white);
				black = Math.max(0, black);
				hueWeight = Math.max(0, hueWeight);
				const total = white + black + hueWeight || 1;
				const offset = (y * size + x) * 4;
				data[offset] = Math.round(
					(white / total) * 255 + (hueWeight / total) * hueColor.r,
				);
				data[offset + 1] = Math.round(
					(white / total) * 255 + (hueWeight / total) * hueColor.g,
				);
				data[offset + 2] = Math.round(
					(white / total) * 255 + (hueWeight / total) * hueColor.b,
				);
				data[offset + 3] = 255;
			}
		}
		context.putImageData(image, 0, 0);
	}

	function choosePaletteColor(color: string): void {
		setActiveHex(color);
		editor.setColorAlpha(slot, 255);
	}

	/** Swatch fill under the current palette-preview simulation. */
	function palettePreviewHex(color: string): string {
		if (paletteVision === "none") return color;
		return simulateColorVisionHex(color, paletteVision, 100);
	}

	/** Appends the color currently shown by the dialog to the active palette. */
	function addToPalette(): void {
		editor.addPaletteColor(activeHex);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100vh-2rem)] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>{slotLabel} color</Dialog.Title>
			<Dialog.Description>
				Choose the {slotLabel.toLowerCase()} color ({mouseLabel}) with the picker,
				channel sliders, or a palette swatch. The picker can be a square field, a
				hue triangle, or a hue wheel. Changes apply immediately.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
			<div class="space-y-4">
				<div class="flex items-end gap-3">
					<div
						class="checkerboard relative size-14 shrink-0 overflow-hidden rounded-lg ring-1 ring-border"
						aria-hidden="true"
					>
						<span
							class="absolute inset-0"
							style={`background-color: ${colorWithAlpha(activeHex, activeAlpha / 255)}`}
						></span>
					</div>
					<div class="grid flex-1 gap-1.5">
						<Label for="color-hex">Hex</Label>
						<Input
							id="color-hex"
							value={hexDraft}
							oninput={onHexInput}
							onfocus={() => (hexFocused = true)}
							onblur={commitHex}
							onkeydown={(event) => {
								if (event.key === "Enter") event.currentTarget.blur();
							}}
							maxlength={7}
							spellcheck={false}
							aria-label={`${slotLabel} hex color`}
							class="h-8 px-2 font-mono text-xs uppercase"
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="color-alpha">Alpha</Label>
						<Input
							id="color-alpha"
							type="number"
							min={0}
							max={100}
							step={1}
							value={alphaPercent}
							onchange={commitAlphaPercent}
							aria-label={`${slotLabel} alpha percent`}
							class="h-8 w-20 px-2 text-right font-mono text-xs tabular-nums"
						/>
					</div>
				</div>

				<div class="space-y-2">
					<div class="flex items-center justify-between">
						<span class="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
							Picker
						</span>
						<div
							class="flex items-center gap-0.5 rounded-lg border p-0.5"
							role="group"
							aria-label="Picker shape"
						>
							<button
								type="button"
								class={cn(
									"flex size-6 items-center justify-center rounded-md transition-colors",
									shape === "square"
										? "bg-accent text-foreground"
										: "text-muted-foreground hover:bg-accent/60",
								)}
								onclick={() => (shape = "square")}
								title="Square saturation/brightness field"
								aria-label="Square picker"
								aria-pressed={shape === "square"}
							>
								<Square class="size-3.5" />
							</button>
							<button
								type="button"
								class={cn(
									"flex size-6 items-center justify-center rounded-md transition-colors",
									shape === "triangle"
										? "bg-accent text-foreground"
										: "text-muted-foreground hover:bg-accent/60",
								)}
								onclick={() => (shape = "triangle")}
								title="Hue triangle"
								aria-label="Triangle picker"
								aria-pressed={shape === "triangle"}
							>
								<Triangle class="size-3.5" />
							</button>
							<button
								type="button"
								class={cn(
									"flex size-6 items-center justify-center rounded-md transition-colors",
									shape === "circle"
										? "bg-accent text-foreground"
										: "text-muted-foreground hover:bg-accent/60",
								)}
								onclick={() => (shape = "circle")}
								title="Hue wheel"
								aria-label="Circle picker"
								aria-pressed={shape === "circle"}
							>
								<Circle class="size-3.5" />
							</button>
						</div>
					</div>

					<div class="flex justify-center">
						<div
							bind:this={fieldArea}
							role="slider"
							tabindex="0"
							aria-label={`${slotLabel} color field`}
							aria-valuemin={fieldAria.min}
							aria-valuemax={fieldAria.max}
							aria-valuenow={fieldAria.now}
							aria-valuetext={fieldAria.text}
							class="relative size-56 touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
							onpointerdown={onFieldPointerDown}
							onpointermove={onFieldPointerMove}
							onpointerup={onFieldPointerUp}
							onpointercancel={onFieldPointerUp}
							onkeydown={onFieldKeydown}
						>
							<div
								class={cn(
									"absolute inset-0 overflow-hidden",
									shape === "square" && "rounded-lg ring-1 ring-border",
									shape === "circle" && "rounded-full ring-1 ring-border",
								)}
								style={shape === "triangle"
									? "clip-path: polygon(50% 0%, 0% 100%, 100% 100%);"
									: undefined}
							>
								{#if shape === "circle"}
									<div class="absolute inset-0">
										<span
											class="absolute inset-0"
											style="background: conic-gradient(from 0deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000);"
										></span>
										<span
											class="absolute inset-0"
											style="background: radial-gradient(circle closest-side, #ffffff 0%, rgba(255, 255, 255, 0) 100%);"
										></span>
										<!-- Alpha blending in sRGB matches HSV value; a CSS filter would dim in linear space. -->
										<span
											class="absolute inset-0 bg-black"
											style={`opacity: ${1 - value};`}
										></span>
									</div>
								{:else if shape === "triangle"}
									<canvas
										bind:this={triangleCanvas}
										class="absolute inset-0 size-full"
										aria-hidden="true"
									></canvas>
								{:else}
									<span
										class="absolute inset-0"
										style={`background-color: hsl(${hue} 100% 50%);`}
									></span>
									<span
										class="absolute inset-0 bg-linear-to-r from-white to-transparent"
									></span>
									<span
										class="absolute inset-0 bg-linear-to-t from-black to-transparent"
									></span>
								{/if}
							</div>

							{#if shape === "triangle"}
								<svg
									class="pointer-events-none absolute inset-0 size-full text-border"
									viewBox="0 0 100 100"
									preserveAspectRatio="none"
									aria-hidden="true"
								>
									<polygon
										points="50,0 0,100 100,100"
										fill="none"
										stroke="currentColor"
										stroke-width="1"
										vector-effect="non-scaling-stroke"
									/>
								</svg>
							{/if}

							<span
								class="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.5)]"
								style={`left: ${markerPoint.x}%; top: ${markerPoint.y}%;`}
							></span>
						</div>
					</div>

					<div class="space-y-2">
						{#if shape === "circle"}
							<div class="flex items-center gap-2">
								<span class="w-3 shrink-0 text-[10px] font-medium text-muted-foreground">
									V
								</span>
								<input
									type="range"
									min={0}
									max={100}
									step={1}
									value={Math.round(value * 100)}
									oninput={(event) =>
										applyHsv(hue, saturation, Number(event.currentTarget.value) / 100)}
									onchange={() => editor.snapColorToPalette(slot)}
									class="color-range min-w-0 flex-1"
									style={`background: ${valueTrack};`}
									aria-label={`${slotLabel} brightness`}
								/>
								<Input
									type="number"
									min={0}
									max={100}
									step={1}
									value={Math.round(value * 100)}
									onchange={(event) =>
										applyHsv(hue, saturation, Number(event.currentTarget.value) / 100)}
									aria-label={`${slotLabel} brightness value`}
									class="h-7 w-16 shrink-0 px-1.5 text-right font-mono text-[11px] tabular-nums"
								/>
							</div>
						{/if}

						<input
							type="range"
							min={0}
							max={359}
							step={1}
							value={Math.round(hue)}
							oninput={(event) => applyHue(Number(event.currentTarget.value))}
							onchange={() => editor.snapColorToPalette(slot)}
							class="color-range"
							style={`background: ${HUE_TRACK};`}
							aria-label={`${slotLabel} hue`}
						/>

						<div
							class="checkerboard relative h-3 overflow-hidden rounded-full ring-1 ring-border focus-within:ring-2 focus-within:ring-ring"
						>
							<span
								class="absolute inset-0"
								style={`background: linear-gradient(to right, ${colorWithAlpha(activeHex, 0)}, ${colorWithAlpha(activeHex, 1)});`}
							></span>
							<input
								type="range"
								min={0}
								max={255}
								step={1}
								value={activeAlpha}
								oninput={onAlphaInput}
								class="color-range absolute inset-0 h-full w-full bg-transparent"
								aria-label={`${slotLabel} alpha`}
							/>
						</div>
					</div>
				</div>

				<div class="space-y-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
							Channels
						</span>
						<div
							class="flex flex-wrap items-center gap-0.5 rounded-lg border p-0.5"
							role="group"
							aria-label="Color model"
						>
							{#each COLOR_MODELS as option (option.id)}
								<button
									type="button"
									class={cn(
										"rounded-md px-2 py-0.5 text-[10px] font-medium uppercase transition-colors",
										modelId === option.id
											? "bg-accent text-foreground"
											: "text-muted-foreground hover:bg-accent/60",
									)}
									onclick={() => (modelId = option.id)}
									aria-pressed={modelId === option.id}
								>
									{option.label}
								</button>
							{/each}
						</div>
					</div>

					<div class="space-y-1.5">
						{#each model.channels as channel, index (channel.id)}
							{@const channelValue = modelValues[index] ?? channel.min}
							<div class="flex items-center gap-2">
								<span
									class="w-3 shrink-0 text-[10px] font-medium text-muted-foreground"
									title={channel.name}
								>
									{channel.label}
								</span>
								<input
									type="range"
									min={channel.min}
									max={channel.max}
									step={channel.step}
									value={channelValue}
									oninput={(event) =>
										commitChannel(index, Number(event.currentTarget.value))}
									onchange={() => editor.snapColorToPalette(slot)}
									class="color-range min-w-0 flex-1"
									style={`background: ${channelTrack(model, modelValues, index)};`}
									aria-label={`${slotLabel} ${channel.name}`}
								/>
								<Input
									type="number"
									min={channel.min}
									max={channel.max}
									step={channel.step}
									value={formatChannelValue(channel, channelValue)}
									onchange={(event) =>
										commitChannel(index, Number(event.currentTarget.value))}
									aria-label={`${slotLabel} ${channel.name} value`}
									class="h-7 w-20 shrink-0 px-1.5 text-right font-mono text-[11px] tabular-nums"
								/>
							</div>
						{/each}
					</div>
				</div>
			</div>

			<div class="flex min-h-0 flex-col gap-2 md:border-l md:pl-5">
				<div class="flex items-center justify-between gap-2">
					<span class="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
						Palette
					</span>
					<span class="truncate text-[10px] text-muted-foreground">
						{palette.name}
					</span>
				</div>
				<div class="max-h-72 min-h-24 overflow-y-auto p-1">
					{#if palette.colors.length === 0}
						<p
							class="rounded-md border border-dashed px-2 py-2 text-center text-[10px] text-muted-foreground"
						>
							This palette has no colors.
						</p>
					{:else}
						<div class="grid grid-cols-8 gap-1">
							{#each palette.colors as color, index}
								<button
									type="button"
									class="relative aspect-square rounded-[4px] ring-1 ring-black/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									style={`background-color: ${palettePreviewHex(color)}`}
									title={`${color} — color ${index + 1}`}
									aria-label={`Use palette color ${color}, color ${index + 1}`}
									onclick={() => choosePaletteColor(color)}
								>
									{#if activeHex === color && activeAlpha === 255}
										<span
											class="pointer-events-none absolute inset-0 rounded-[4px] ring-2 ring-foreground"
										></span>
									{/if}
								</button>
							{/each}
						</div>
					{/if}
				</div>
				{#if editor.indexedMode}
					<p class="text-[10px] text-muted-foreground">
						{#if inPalette}
							Indexed mode — this color is in the palette.
						{:else if nearestPaletteHex}
							Indexed mode — this color is not in the palette. Painting uses
							<span class="font-mono uppercase text-foreground">{nearestPaletteHex}</span>;
							add it to paint it exactly.
						{:else}
							Indexed mode — the palette is empty, so add a color first.
						{/if}
					</p>
				{/if}
				<div class="mt-auto grid gap-1.5 border-t pt-2">
					<div class="flex items-center justify-between gap-2">
						<Label
							for="palette-vision-preview"
							class="text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
						>
							Palette preview
						</Label>
						<span class="truncate text-[10px] text-muted-foreground">
							{paletteVision === "none"
								? "Original colors"
								: `${colorVisionLabel(paletteVision)} simulation`}
						</span>
					</div>
					<select
						id="palette-vision-preview"
						class="h-7 w-full cursor-pointer rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
						value={paletteVision}
						onchange={(event) =>
							(paletteVision = normalizeColorVisionType(event.currentTarget.value))}
						aria-label="Palette color-vision preview"
					>
						{#each COLOR_VISION_OPTIONS as option (option.id)}
							<option value={option.id}>{option.label}</option>
						{/each}
					</select>
					<span class="text-[10px] text-muted-foreground">
						Swatches above are simulated only; picking a color still uses its
						original value.
					</span>
				</div>
			</div>
		</div>

		<Dialog.Footer>
			<div class="mr-auto flex min-w-0 items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					onclick={addToPalette}
					disabled={!canAddToPalette}
					title={addToPaletteTitle}
				>
					<Plus class="size-3.5" />
					Add to palette
				</Button>
				{#if editor.paletteLocked}
					<span class="min-w-0 truncate text-[10px] text-muted-foreground">
						Palette lock snaps picks to the nearest swatch.
					</span>
				{/if}
			</div>
			<Button onclick={() => (open = false)}>Done</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
