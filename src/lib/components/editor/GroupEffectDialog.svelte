<script lang="ts">
	import ArrowLeftRight from "@lucide/svelte/icons/arrow-left-right";
	import { Button } from "$lib/components/ui/button/index.js";
	import CanvasTransformPreview from "$lib/components/editor/CanvasTransformPreview.svelte";
	import CurveEditor from "$lib/components/editor/CurveEditor.svelte";
	import EffectNumberInput from "$lib/components/editor/EffectNumberInput.svelte";
	import GradientMapEditor from "$lib/components/editor/GradientMapEditor.svelte";
	import ShaderEditor from "$lib/components/editor/ShaderEditor.svelte";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import {
		BAYER_MATRIX_OPTIONS,
		type BayerMatrixId,
	} from "$lib/editor/dither.js";
	import {
		DITHER_METHODS,
		DITHER_TARGETS,
		type DitherMethod,
		type DitherTarget,
	} from "$lib/editor/dither-filter.js";
	import {
		COLOR_BLINDNESS_OPTIONS,
		normalizeColorBlindnessType,
		normalizeColorVisionIntensity,
		type ColorBlindnessType,
	} from "$lib/editor/colorblind.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		COLOR_CURVE_KEYS,
		COLOR_CURVE_LABELS,
		MAX_BLUR_AMOUNT,
		MAX_BLUR_DIRECTION,
		MAX_BLUR_RADIUS,
		MAX_CORNER_COORD,
		MAX_INDEX_MAP_DIMENSION,
		MAX_ISO_DEADZONE,
		MAX_ISO_ORIGIN,
		MAX_ISO_STEP,
		MAX_KERNEL_VALUE,
		MAX_PIXEL_SIZE,
		MAX_POSTERIZE_COLORS,
		MAX_POSTERIZE_DITHER,
		MAX_SCALE,
		MIN_CORNER_COORD,
		MIN_SCALE,
		createIdentityCurve,
		defaultColorCurves,
		normalizeColorCurves,
	} from "$lib/editor/effect-filters.js";
	import {
		MAX_EFFECT_THICKNESS,
		MIN_EFFECT_THICKNESS,
		MAX_SHADOW_OFFSET,
	} from "$lib/editor/filters.js";
	import {
		GROUP_EFFECT_LABELS,
		groupEffectSummary,
		normalizeGroupEffectOptions,
	} from "$lib/editor/group-effects.js";
	import {
		GRADIENT_MAP_SOURCES,
		defaultGradientStops,
		normalizeGradientSource,
		normalizeGradientSpace,
		normalizeGradientStops,
		type GradientMapSource,
		type GradientMapSpace,
	} from "$lib/editor/gradient-map.js";
	import {
		GRAYSCALE_BIT_OPTIONS,
		normalizeGrayscaleBits,
		type GrayscaleBits,
	} from "$lib/editor/grayscale.js";
	import {
		DEFAULT_SHADER_SOURCE,
		validateShaderSource,
	} from "$lib/editor/shader.js";
	import type {
		ColorCurveKey,
		ColorCurves,
		CurvePoint,
		GaussianBlurType,
		GradientStop,
		GroupEffect,
		GroupEffectOptions,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let {
		open = $bindable(false),
		layerId = null,
		effectId = null,
	}: {
		open?: boolean;
		layerId?: string | null;
		effectId?: string | null;
	} = $props();

	const PLACEMENTS = [
		{ id: "outside", label: "Outside" },
		{ id: "inside", label: "Inside" },
	] as const;

	const GRAYSCALE_SEGMENTS = GRAYSCALE_BIT_OPTIONS.map((option) => ({
		id: String(option.id),
		label: option.label,
	}));

	const clampInt = (value: string, min: number, max: number, fallback: number) => {
		const number = Math.round(Number(value));
		if (!Number.isFinite(number)) return fallback;
		return Math.max(min, Math.min(max, number));
	};

	let group = $derived(
		editor.doc.layers.find((layer) => layer.id === layerId) ?? null,
	);
	let activeEffect = $derived(
		group?.effects?.find((entry) => entry.id === effectId) ?? null,
	);
	let kind = $derived(activeEffect?.kind ?? "outline");
	let title = $derived(`${GROUP_EFFECT_LABELS[kind]} effect`);

	let thicknessText = $state("1");
	let outlineColor = $state("#000000");
	let placement = $state<"outside" | "inside">("outside");
	let diagonals = $state(true);

	let offsetXText = $state("1");
	let offsetYText = $state("1");
	let spreadText = $state("0");
	let shadowColor = $state("#000000");
	let shadowOpacity = $state(50);

	let fromColor = $state("#000000");
	let toColor = $state("#ffffff");
	let toleranceText = $state("0");
	let preserveAlpha = $state(true);

	let method = $state<DitherMethod>("ordered");
	let matrix = $state<BayerMatrixId>("bayer4");
	let serpentine = $state(true);
	let target = $state<DitherTarget>("two-color");
	let lightColor = $state("#ffffff");
	let darkColor = $state("#000000");
	let ditherPalette = $state<string[]>([]);

	let gradientStops = $state<GradientStop[]>(defaultGradientStops());
	let gradientSpace = $state<GradientMapSpace>("rgb");
	let gradientSource = $state<GradientMapSource>("luminance");
	let gradientInvert = $state(false);

	let grayscaleBits = $state<GrayscaleBits>(8);
	let colorBlindness = $state<ColorBlindnessType>("deuteranopia");
	let colorBlindnessIntensity = $state(100);
	let shaderSource = $state(DEFAULT_SHADER_SOURCE);

	/** Normalized options for the Pixelorama-style effect branches. */
	let extra = $state<GroupEffectOptions>({});
	let colorCurves = $state<ColorCurves>(defaultColorCurves());
	let activeCurve = $state<ColorCurveKey>("rgb");
	let indexMapError = $state("");

	const KERNEL_PRESETS = [
		{
			label: "Identity",
			kernel: [0, 0, 0, 0, 1, 0, 0, 0, 0],
			normalization: 1,
		},
		{
			label: "Sharpen",
			kernel: [0, -1, 0, -1, 5, -1, 0, -1, 0],
			normalization: 1,
		},
		{
			label: "Edge",
			kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1],
			normalization: 1,
		},
		{
			label: "Emboss",
			kernel: [-2, -1, 0, -1, 1, 1, 0, 1, 2],
			normalization: 1,
		},
		{
			label: "Box blur",
			kernel: [1, 1, 1, 1, 1, 1, 1, 1, 1],
			normalization: 9,
		},
	] as const;

	const BLUR_TYPES: { id: GaussianBlurType; label: string; hint: string }[] = [
		{
			id: "xor",
			label: "Xor",
			hint: "Isotropic Gaussian blur controlled by the amount.",
		},
		{
			id: "monk",
			label: "Monk",
			hint: "Multi-pass Gaussian along the direction vector.",
		},
		{
			id: "nodev-single",
			label: "NoDev single",
			hint: "Single-pass radial Gaussian using radius and amount.",
		},
		{
			id: "nodev-multi",
			label: "NoDev multi",
			hint: "Directional Gaussian along the direction vector.",
		},
	];

	const CURVE_OPTIONS = COLOR_CURVE_KEYS.map((id) => ({
		id,
		label: COLOR_CURVE_LABELS[id],
	}));

	const GRADIENT_SHAPES = [
		{ id: "linear", label: "Linear" },
		{ id: "radial", label: "Radial" },
	] as const;

	const GRADIENT_REPEATS = [
		{ id: "none", label: "None" },
		{ id: "repeat", label: "Repeat" },
		{ id: "mirrored", label: "Mirrored" },
		{ id: "truncate", label: "Truncate" },
	] as const;

	let feedback = $state("");
	let loadedKey = "";

	let shaderError = $derived(
		kind === "custom-shader" ? validateShaderSource(shaderSource) : null,
	);

	let thickness = $derived(
		clampInt(thicknessText, MIN_EFFECT_THICKNESS, MAX_EFFECT_THICKNESS, 1),
	);
	let offsetX = $derived(
		clampInt(offsetXText, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET, 1),
	);
	let offsetY = $derived(
		clampInt(offsetYText, -MAX_SHADOW_OFFSET, MAX_SHADOW_OFFSET, 1),
	);
	let spread = $derived(clampInt(spreadText, 0, MAX_EFFECT_THICKNESS, 0));
	let tolerance = $derived(clampInt(toleranceText, 0, 100, 0));
	let paletteAvailable = $derived(ditherPalette.length >= 2);
	let blurTypeHint = $derived(
		BLUR_TYPES.find((entry) => entry.id === (extra.blurType ?? "xor"))
			?.hint ?? "",
	);

	let bakeableLayers = $derived.by(() => {
		if (!group) return 0;
		const parents = new Map(
			editor.doc.layers.map((layer) => [layer.id, layer.parentId]),
		);
		let count = 0;
		for (const layer of editor.doc.layers) {
			if (layer.id === group.id || layer.isGroup) {
				continue;
			}
			let parentId = layer.parentId;
			let depth = 0;
			let inside = false;
			while (parentId && depth < 64) {
				if (parentId === group.id) {
					inside = true;
					break;
				}
				parentId = parents.get(parentId);
				depth++;
			}
			if (inside && layer.visible && layer.opacity > 0) count++;
		}
		return count;
	});

	let preview = $derived.by(() => {
		if (!open || !activeEffect || !layerId || !effectId) return null;
		const draft: GroupEffect = {
			id: activeEffect.id,
			kind: activeEffect.kind,
			enabled: true,
			options: currentOptions(),
		};
		return editor.previewGroupEffect(layerId, effectId, draft);
	});

	$effect(() => {
		const targetEffect = activeEffect;
		if (!open) {
			loadedKey = "";
			return;
		}
		if (!targetEffect) {
			open = false;
			return;
		}
		const key = `${layerId}:${effectId}`;
		if (loadedKey === key) return;
		loadedKey = key;
		load(targetEffect);
	});

	function patchExtra(patch: Partial<GroupEffectOptions>): void {
		extra = { ...extra, ...patch };
	}

	function setKernelCell(index: number, next: number): void {
		const kernel = [
			...(extra.kernel ?? [0, 0, 0, 0, 1, 0, 0, 0, 0]),
		];
		kernel[index] = next;
		patchExtra({ kernel });
	}

	function applyKernelPreset(preset: {
		kernel: readonly number[];
		normalization: number;
	}): void {
		patchExtra({
			kernel: [...preset.kernel],
			kernelNormalization: preset.normalization,
		});
	}

	function resetCornerPin(): void {
		patchExtra({
			cornerTopLeftX: 0,
			cornerTopLeftY: 0,
			cornerTopRightX: 1,
			cornerTopRightY: 0,
			cornerBottomLeftX: 0,
			cornerBottomLeftY: 1,
			cornerBottomRightX: 1,
			cornerBottomRightY: 1,
		});
	}

	function updateActiveCurve(points: CurvePoint[]): void {
		colorCurves = { ...colorCurves, [activeCurve]: points };
	}

	async function importIndexMap(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		indexMapError = "";
		try {
			const bitmap = await createImageBitmap(file);
			const longest = Math.max(bitmap.width, bitmap.height, 1);
			const scale = Math.min(
				1,
				MAX_INDEX_MAP_DIMENSION / longest,
			);
			const width = Math.max(1, Math.round(bitmap.width * scale));
			const height = Math.max(1, Math.round(bitmap.height * scale));
			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			const context = canvas.getContext("2d");
			if (!context) throw new Error("Unable to read the map image.");
			context.imageSmoothingEnabled = false;
			context.drawImage(bitmap, 0, 0, width, height);
			bitmap.close?.();
			const imageData = context.getImageData(0, 0, width, height);
			const bytes = new Uint8Array(
				imageData.data.buffer,
				imageData.data.byteOffset,
				imageData.data.byteLength,
			);
			let binary = "";
			const chunkSize = 0x8000;
			for (let offset = 0; offset < bytes.length; offset += chunkSize) {
				binary += String.fromCharCode(
					...bytes.subarray(offset, offset + chunkSize),
				);
			}
			const base64 = btoa(binary);
			patchExtra({
				indexMapPixels: base64,
				indexMapWidth: width,
				indexMapHeight: height,
			});
		} catch (error) {
			indexMapError =
				error instanceof Error
					? error.message
					: "Could not load the map image.";
		}
	}

	function clearIndexMap(): void {
		indexMapError = "";
		patchExtra({
			indexMapPixels: "",
			indexMapWidth: 0,
			indexMapHeight: 0,
		});
	}

	function load(targetEffect: GroupEffect): void {
		const options = targetEffect.options;
		thicknessText = String(options.thickness ?? 1);
		outlineColor = options.color ?? "#000000";
		placement = options.placement === "inside" ? "inside" : "outside";
		diagonals = options.diagonals !== false;

		offsetXText = String(options.offsetX ?? 1);
		offsetYText = String(options.offsetY ?? 1);
		spreadText = String(options.spread ?? 0);
		shadowColor = options.color ?? "#000000";
		shadowOpacity = options.opacity ?? 50;

		fromColor = options.from ?? "#000000";
		toColor = options.to ?? "#ffffff";
		toleranceText = String(options.tolerance ?? 0);
		preserveAlpha = options.preserveAlpha !== false;

		method = options.method === "diffusion" ? "diffusion" : "ordered";
		matrix = options.matrix ?? "bayer4";
		serpentine = options.serpentine !== false;
		target = options.target === "palette" ? "palette" : "two-color";
		lightColor = options.lightColor ?? "#ffffff";
		darkColor = options.darkColor ?? "#000000";
		ditherPalette =
			options.palette && options.palette.length > 0
				? [...options.palette]
				: [...editor.activePalette.colors];

		gradientStops = normalizeGradientStops(options.gradient);
		gradientSpace = normalizeGradientSpace(options.gradientSpace);
		gradientSource = normalizeGradientSource(options.gradientSource);
		gradientInvert = options.gradientInvert === true;
		grayscaleBits = normalizeGrayscaleBits(options.bits);
		colorBlindness = normalizeColorBlindnessType(options.colorBlindness);
		colorBlindnessIntensity = normalizeColorVisionIntensity(options.intensity);
		shaderSource = options.shader ?? DEFAULT_SHADER_SOURCE;

		extra = normalizeGroupEffectOptions(
			targetEffect.kind,
			options,
			editor.activePalette.colors,
		);
		colorCurves = normalizeColorCurves(options.curves);
		activeCurve = "rgb";
		indexMapError = "";
		feedback = "";
	}

	function currentOptions(): GroupEffectOptions {
		switch (kind) {
			case "outline":
				return {
					thickness,
					color: outlineColor,
					placement,
					diagonals,
				};
			case "drop-shadow":
				return {
					offsetX,
					offsetY,
					spread,
					color: shadowColor,
					opacity: shadowOpacity,
				};
			case "gradient":
				return {
					...extra,
					gradient: gradientStops,
					gradientSpace,
				};
			case "offset-scale":
			case "corner-pin":
			case "flat-to-isometric":
			case "convolution-matrix":
			case "invert-colors":
			case "desaturate":
			case "hsv":
			case "brightness-contrast":
			case "luma":
			case "palettize":
			case "posterize":
			case "gaussian-blur":
			case "pixelize":
			case "index-map":
				return { ...extra };
			case "color-curves":
				return { ...extra, curves: colorCurves };
			case "color-replace":
				return {
					from: fromColor,
					to: toColor,
					tolerance,
					preserveAlpha,
				};
			case "dither":
				return {
					method,
					matrix,
					serpentine,
					target:
						target === "palette" && paletteAvailable
							? "palette"
							: "two-color",
					lightColor,
					darkColor,
					palette: ditherPalette,
				};
			case "gradient-map":
				return {
					gradient: gradientStops,
					gradientSpace,
					gradientSource,
					gradientInvert,
				};
			case "grayscale":
				return { bits: grayscaleBits };
			case "color-blindness":
				return {
					colorBlindness,
					intensity: colorBlindnessIntensity,
				};
			case "custom-shader":
				return { shader: shaderSource };
		}
	}

	function normalizeNumbers(): void {
		thicknessText = String(thickness);
		offsetXText = String(offsetX);
		offsetYText = String(offsetY);
		spreadText = String(spread);
		toleranceText = String(tolerance);
	}

	function swapColors(): void {
		const next = fromColor;
		fromColor = toColor;
		toColor = next;
	}

	function changeSlider(
		value: number | number[],
		apply: (next: number) => void,
	): void {
		const next = Array.isArray(value) ? value[0] : value;
		if (next === undefined || !Number.isFinite(next)) return;
		apply(Math.max(0, Math.min(100, Math.round(next))));
	}

	function apply(): void {
		if (!activeEffect || !layerId) return;
		if (shaderError) {
			feedback = "Fix the shader errors before applying.";
			return;
		}
		editor.updateGroupEffect(layerId, activeEffect.id, currentOptions());
		open = false;
	}

	function bake(): void {
		if (!activeEffect || !layerId) return;
		if (shaderError) {
			feedback = "Fix the shader errors before baking.";
			return;
		}
		if (bakeableLayers === 0) {
			feedback =
				"Add a visible paint layer to the group before baking this effect.";
			return;
		}
		editor.bakeGroupEffect(layerId, activeEffect.id, currentOptions());
		open = false;
	}
</script>

{#snippet segmented(
	options: readonly { id: string; label: string }[],
	value: string,
	select: (id: string) => void,
	columns: string,
)}
	<div class={cn("grid gap-1 rounded-lg border p-1", columns)}>
		{#each options as option (option.id)}
			<button
				type="button"
				class={cn(
					"rounded-md px-2 py-1 text-[0.6875rem] transition-colors",
					value === option.id
						? "bg-accent text-foreground"
						: "text-muted-foreground hover:bg-accent/60",
				)}
				aria-pressed={value === option.id}
				onclick={() => select(option.id)}
			>
				{option.label}
			</button>
		{/each}
	</div>
{/snippet}

{#snippet colorPicker(
	id: string,
	label: string,
	value: string,
	set: (next: string) => void,
)}
	<div class="grid gap-1.5">
		<Label for={id}>{label}</Label>
		<div class="flex items-center gap-2">
			<label
				class="relative block size-8 shrink-0 cursor-pointer overflow-hidden rounded-md ring-1 ring-border focus-within:ring-2 focus-within:ring-ring"
				title={`Choose ${label.toLowerCase()}`}
			>
				<span class="absolute inset-0" style:background={value}></span>
				<input
					{id}
					type="color"
					{value}
					oninput={(event) => set(event.currentTarget.value)}
					class="absolute inset-0 size-full cursor-pointer opacity-0"
					aria-label={label}
				/>
			</label>
			<span class="truncate font-mono text-[0.6875rem] uppercase text-muted-foreground">
				{value}
			</span>
		</div>
	</div>
{/snippet}

{#snippet numberInput(
	id: string,
	label: string,
	key: keyof GroupEffectOptions,
	min: number,
	max: number,
	step: number,
	integer: boolean,
	hint: string,
)}
	<div class="grid gap-1.5">
		<Label for={id}>{label}</Label>
		<EffectNumberInput
			{id}
			value={Number(extra[key] ?? 0)}
			{min}
			{max}
			{step}
			{integer}
			onChange={(next) =>
				patchExtra({ [key]: next } as Partial<GroupEffectOptions>)}
		/>
		{#if hint}
			<span class="text-[0.625rem] text-muted-foreground">{hint}</span>
		{/if}
	</div>
{/snippet}

{#snippet toggle(
	id: string,
	label: string,
	hint: string,
	checked: boolean,
	set: (next: boolean) => void,
)}
	<label
		class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
	>
		<span class="grid gap-0.5">
			<span class="text-xs font-medium">{label}</span>
			{#if hint}
				<span class="text-[0.625rem] text-muted-foreground">{hint}</span>
			{/if}
		</span>
		<Switch
			{id}
			{checked}
			onCheckedChange={(next) => set(next)}
		/>
	</label>
{/snippet}

{#snippet sliderInput(
	id: string,
	label: string,
	value: number,
	min: number,
	max: number,
	step: number,
	set: (next: number) => void,
	suffix: string,
)}
	<div class="grid gap-1.5">
		<div class="flex items-center justify-between gap-2">
			<Label for={id}>{label}</Label>
			<span class="text-[0.625rem] tabular-nums text-muted-foreground">
				{value}{suffix}
			</span>
		</div>
		<Slider
			{id}
			type="single"
			{min}
			{max}
			{step}
			{value}
			onValueChange={(entry) => {
				const next = Array.isArray(entry) ? entry[0] : entry;
				if (next !== undefined && Number.isFinite(next)) set(next);
			}}
			aria-label={label}
		/>
	</div>
{/snippet}

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>{title}</Dialog.Title>
			<Dialog.Description>
				This non-destructive block runs on the group's combined pixels. Edit
				its settings here; the artwork stays untouched until you bake it.
			</Dialog.Description>
		</Dialog.Header>

		<CanvasTransformPreview
			pixels={preview}
			width={editor.doc.width}
			height={editor.doc.height}
			label={`${title} preview`}
		/>

		<div
			class={cn(
				"grid gap-4",
				kind === "custom-shader" ? "sm:grid-cols-1" : "sm:grid-cols-2",
			)}
		>
			<div class="grid content-start gap-3">
				{#if kind === "outline"}
					<div class="grid gap-1.5">
						<div class="flex items-center justify-between gap-2">
							<Label for="group-effect-thickness">Thickness</Label>
							<span class="text-[0.625rem] tabular-nums text-muted-foreground">
								{thickness} px
							</span>
						</div>
						<Input
							id="group-effect-thickness"
							type="number"
							min={MIN_EFFECT_THICKNESS}
							max={MAX_EFFECT_THICKNESS}
							step={1}
							value={thicknessText}
							oninput={(event) => (thicknessText = event.currentTarget.value)}
							onblur={normalizeNumbers}
							class="tabular-nums"
						/>
						<span class="text-[0.625rem] text-muted-foreground">
							{MIN_EFFECT_THICKNESS}–{MAX_EFFECT_THICKNESS} pixels, measured
							from the group's silhouette.
						</span>
					</div>

					<div class="grid gap-1.5">
						<Label>Placement</Label>
						{@render segmented(
							PLACEMENTS,
							placement,
							(id) => (placement = id as "outside" | "inside"),
							"grid-cols-2",
						)}
					</div>

					{@render colorPicker(
						"group-effect-outline-color",
						"Color",
						outlineColor,
						(next) => (outlineColor = next),
					)}

					<label
						class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
					>
						<span class="grid gap-0.5">
							<span class="text-xs font-medium">Diagonal corners</span>
							<span class="text-[0.625rem] text-muted-foreground">
								Include diagonal neighbors for a softer edge.
							</span>
						</span>
						<Switch bind:checked={diagonals} />
					</label>
				{:else if kind === "drop-shadow"}
					<div class="grid gap-1.5">
						<Label>Offset</Label>
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1">
								<Label
									for="group-effect-offset-x"
									class="text-[0.625rem] font-normal text-muted-foreground"
								>
									X
								</Label>
								<Input
									id="group-effect-offset-x"
									type="number"
									min={-MAX_SHADOW_OFFSET}
									max={MAX_SHADOW_OFFSET}
									step={1}
									value={offsetXText}
									oninput={(event) => (offsetXText = event.currentTarget.value)}
									onblur={normalizeNumbers}
									class="tabular-nums"
								/>
							</div>
							<div class="grid gap-1">
								<Label
									for="group-effect-offset-y"
									class="text-[0.625rem] font-normal text-muted-foreground"
								>
									Y
								</Label>
								<Input
									id="group-effect-offset-y"
									type="number"
									min={-MAX_SHADOW_OFFSET}
									max={MAX_SHADOW_OFFSET}
									step={1}
									value={offsetYText}
									oninput={(event) => (offsetYText = event.currentTarget.value)}
									onblur={normalizeNumbers}
									class="tabular-nums"
								/>
							</div>
						</div>
						<span class="text-[0.625rem] text-muted-foreground">
							Positive X moves right, positive Y moves down.
						</span>
					</div>

					<div class="grid gap-1.5">
						<div class="flex items-center justify-between gap-2">
							<Label for="group-effect-spread">Spread</Label>
							<span class="text-[0.625rem] tabular-nums text-muted-foreground">
								{spread} px
							</span>
						</div>
						<Input
							id="group-effect-spread"
							type="number"
							min={0}
							max={MAX_EFFECT_THICKNESS}
							step={1}
							value={spreadText}
							oninput={(event) => (spreadText = event.currentTarget.value)}
							onblur={normalizeNumbers}
							class="tabular-nums"
						/>
					</div>

					{@render colorPicker(
						"group-effect-shadow-color",
						"Color",
						shadowColor,
						(next) => (shadowColor = next),
					)}

					<div class="grid gap-1.5">
						<div class="flex items-center justify-between gap-2">
							<Label>Opacity</Label>
							<span class="text-[0.625rem] tabular-nums text-muted-foreground">
								{shadowOpacity}%
							</span>
						</div>
						<Slider
							id="group-effect-shadow-opacity"
							type="single"
							min={0}
							max={100}
							step={1}
							value={shadowOpacity}
							onValueChange={(value) =>
								changeSlider(value, (next) => (shadowOpacity = next))}
							aria-label="Shadow opacity"
						/>
					</div>
				{:else if kind === "color-replace"}
					<div class="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
						{@render colorPicker(
							"group-effect-from",
							"Replace",
							fromColor,
							(next) => (fromColor = next),
						)}
						<Button
							variant="ghost"
							size="icon-xs"
							class="mb-1 rounded-full text-muted-foreground"
							onclick={swapColors}
							title="Swap the replaced and replacement colors"
							aria-label="Swap colors"
						>
							<ArrowLeftRight class="size-3.5" />
						</Button>
						{@render colorPicker(
							"group-effect-to",
							"With",
							toColor,
							(next) => (toColor = next),
						)}
					</div>

					<div class="grid gap-1.5">
						<div class="flex items-center justify-between gap-2">
							<Label>Tolerance</Label>
							<span class="text-[0.625rem] tabular-nums text-muted-foreground">
								{tolerance}%
							</span>
						</div>
						<Slider
							type="single"
							min={0}
							max={100}
							step={1}
							value={tolerance}
							onValueChange={(value) =>
								changeSlider(value, (next) => (toleranceText = String(next)))}
							aria-label="Color match tolerance"
						/>
						<span class="text-[0.625rem] text-muted-foreground">
							0% matches exactly; higher values also replace nearby shades.
						</span>
					</div>

					<label
						class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
					>
						<span class="grid gap-0.5">
							<span class="text-xs font-medium">Preserve alpha</span>
							<span class="text-[0.625rem] text-muted-foreground">
								Keep soft pixel edges instead of making every match opaque.
							</span>
						</span>
						<Switch bind:checked={preserveAlpha} />
					</label>
				{:else if kind === "dither"}
					<div class="grid gap-1.5">
						<Label>Method</Label>
						{@render segmented(
							DITHER_METHODS,
							method,
							(id) => (method = id as DitherMethod),
							"grid-cols-2",
						)}
					</div>

					{#if method === "ordered"}
						<div class="grid gap-1.5">
							<Label>Ordered matrix</Label>
							{@render segmented(
								BAYER_MATRIX_OPTIONS,
								matrix,
								(id) => (matrix = id as BayerMatrixId),
								"grid-cols-3",
							)}
						</div>
					{:else}
						<label
							class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
						>
							<span class="grid gap-0.5">
								<span class="text-xs font-medium">Serpentine scan</span>
								<span class="text-[0.625rem] text-muted-foreground">
									Alternate row direction to break up directional artifacts.
								</span>
							</span>
							<Switch bind:checked={serpentine} />
						</label>
					{/if}

					<div class="grid gap-1.5">
						<Label>Target</Label>
						{@render segmented(
							DITHER_TARGETS,
							target,
							(id) => (target = id as DitherTarget),
							"grid-cols-2",
						)}
						<span class="text-[0.625rem] text-muted-foreground">
							{#if target === "palette"}
								{paletteAvailable
									? `${ditherPalette.length} colors captured from the active palette.`
									: "The captured palette has fewer than two colors; two-color mode is used."}
							{:else}
								The two swatches below define the output colors.
							{/if}
						</span>
					</div>

					{#if target === "two-color" || !paletteAvailable}
						<div class="grid grid-cols-2 gap-3">
							{@render colorPicker(
								"group-effect-dither-light",
								"Light",
								lightColor,
								(next) => (lightColor = next),
							)}
							{@render colorPicker(
								"group-effect-dither-dark",
								"Dark",
								darkColor,
								(next) => (darkColor = next),
							)}
						</div>
					{/if}
				{:else if kind === "gradient-map"}
					<GradientMapEditor bind:stops={gradientStops} bind:space={gradientSpace} />

					<div class="grid gap-1.5">
						<Label>Brightness</Label>
						{@render segmented(
							GRADIENT_MAP_SOURCES,
							gradientSource,
							(id) => (gradientSource = id as GradientMapSource),
							"grid-cols-2",
						)}
						<span class="text-[0.625rem] text-muted-foreground">
							{GRADIENT_MAP_SOURCES.find(
								(option) => option.id === gradientSource,
							)?.hint ?? ""}
						</span>
					</div>

					<label
						class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
					>
						<span class="grid gap-0.5">
							<span class="text-xs font-medium">Invert brightness</span>
							<span class="text-[0.625rem] text-muted-foreground">
								Use the low end of the gradient for bright pixels.
							</span>
						</span>
						<Switch bind:checked={gradientInvert} />
					</label>
				{:else if kind === "grayscale"}
					<div class="grid gap-1.5">
						<Label>Bit depth</Label>
						{@render segmented(
							GRAYSCALE_SEGMENTS,
							String(grayscaleBits),
							(id) => (grayscaleBits = normalizeGrayscaleBits(id)),
							"grid-cols-4",
						)}
						<span class="text-[0.625rem] text-muted-foreground">
							{1 << grayscaleBits} gray levels. Lower depths posterize the group
							into a hard monochrome ramp.
						</span>
					</div>

					<div
						class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
					>
						<span class="text-xs font-medium text-foreground">
							Perceptual luminance
						</span>
						<span>
							Each pixel becomes 0.2126·R + 0.7152·G + 0.0722·B, then snaps to
							the nearest ramp value. Alpha and transparency are preserved.
						</span>
					</div>
				{:else if kind === "color-blindness"}
					<div class="grid gap-1.5">
						<Label>Type</Label>
						{@render segmented(
							COLOR_BLINDNESS_OPTIONS,
							colorBlindness,
							(id) => (colorBlindness = normalizeColorBlindnessType(id)),
							"grid-cols-2",
						)}
						<span class="text-[0.625rem] text-muted-foreground">
							{COLOR_BLINDNESS_OPTIONS.find(
								(option) => option.id === colorBlindness,
							)?.description ?? ""}
						</span>
					</div>

					<div class="grid gap-1.5">
						<div class="flex items-center justify-between gap-2">
							<Label>Intensity</Label>
							<span class="text-[0.625rem] tabular-nums text-muted-foreground">
								{colorBlindnessIntensity}%
							</span>
						</div>
						<Slider
							type="single"
							min={0}
							max={100}
							step={1}
							value={colorBlindnessIntensity}
							onValueChange={(value) =>
								changeSlider(
									value,
									(next) => (colorBlindnessIntensity = next),
								)}
							aria-label="Color-blindness intensity"
						/>
						<span class="text-[0.625rem] text-muted-foreground">
							0% leaves colors unchanged; 100% applies the full simulation.
						</span>
					</div>

					<div
						class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
					>
						<span class="text-xs font-medium text-foreground">
							Accessibility check
						</span>
						<span>
							Protanopia, deuteranopia, and tritanopia use linear-light color
							matrices; grayscale keeps perceptual luminance. Alpha and
							transparency are preserved.
						</span>
					</div>
				{:else if kind === "gradient"}
					<GradientMapEditor bind:stops={gradientStops} bind:space={gradientSpace} />

					<div class="grid gap-1.5">
						<Label>Shape</Label>
						{@render segmented(
							GRADIENT_SHAPES,
							extra.gradientShape ?? "linear",
							(id) =>
								patchExtra({
									gradientShape: id as "linear" | "radial",
								}),
							"grid-cols-2",
						)}
					</div>

					<div class="grid gap-1.5">
						<Label>Repeat</Label>
						{@render segmented(
							GRADIENT_REPEATS,
							extra.gradientRepeat ?? "none",
							(id) =>
								patchExtra({
									gradientRepeat: id as
										| "none"
										| "repeat"
										| "mirrored"
										| "truncate",
								}),
							"grid-cols-2",
						)}
					</div>

					{@render toggle(
						"group-effect-gradient-dither",
						"Dither between stops",
						"Use a 4×4 ordered pattern instead of blending stop colors.",
						extra.gradientDither === true,
						(next) => patchExtra({ gradientDither: next }),
					)}

					{#if (extra.gradientShape ?? "linear") === "linear"}
						<div class="grid grid-cols-2 gap-2">
							{@render numberInput(
								"group-effect-gradient-pos",
								"Position",
								"gradientPosition",
								-0.5,
								0.5,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-size",
								"Size",
								"gradientSize",
								0.01,
								2,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-angle",
								"Angle",
								"gradientAngle",
								0,
								360,
								1,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-pivot-x",
								"Pivot X",
								"gradientPivotX",
								-2,
								3,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-pivot-y",
								"Pivot Y",
								"gradientPivotY",
								-2,
								3,
								0.01,
								false,
								"",
							)}
						</div>
					{:else}
						<div class="grid grid-cols-2 gap-2">
							{@render numberInput(
								"group-effect-gradient-center-x",
								"Center X",
								"gradientCenterX",
								-2,
								3,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-center-y",
								"Center Y",
								"gradientCenterY",
								-2,
								3,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-radius-x",
								"Radius X",
								"gradientRadiusX",
								0.01,
								4,
								0.01,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-gradient-radius-y",
								"Radius Y",
								"gradientRadiusY",
								0.01,
								4,
								0.01,
								false,
								"",
							)}
						</div>
					{/if}

					{@render toggle(
						"group-effect-gradient-mask",
						"Color masking",
						"Only paint pixels close to the mask color.",
						extra.gradientMaskEnabled === true,
						(next) => patchExtra({ gradientMaskEnabled: next }),
					)}
					{#if extra.gradientMaskEnabled}
						{@render colorPicker(
							"group-effect-gradient-mask-color",
							"Mask color",
							extra.gradientMaskColor ?? "#000000",
							(next) => patchExtra({ gradientMaskColor: next }),
						)}
						{@render sliderInput(
							"group-effect-gradient-mask-tolerance",
							"Mask tolerance",
							extra.gradientMaskTolerance ?? 0,
							0,
							100,
							1,
							(next) =>
								patchExtra({
									gradientMaskTolerance: Math.round(next),
								}),
							"%",
						)}
					{/if}
					<span class="text-[0.625rem] text-muted-foreground">
						This procedural gradient fills the group's whole rectangle;
						enable color masking to limit it to matching pixels.
					</span>
				{:else if kind === "offset-scale"}
					<div class="grid grid-cols-2 gap-2">
						{@render numberInput(
							"group-effect-offset-x",
							"Offset X",
							"offsetX",
							-2048,
							2048,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-offset-y",
							"Offset Y",
							"offsetY",
							-2048,
							2048,
							1,
							true,
							"",
						)}
					</div>
					{@render numberInput(
						"group-effect-scale",
						"Scale",
						"scale",
						MIN_SCALE,
						MAX_SCALE,
						0.05,
						false,
						"1× keeps the original size; values above 1× zoom in.",
					)}
					{@render toggle(
						"group-effect-wrap-around",
						"Wrap around",
						"Repeat pixels through the opposite edges instead of leaving transparent space.",
						extra.wrapAround === true,
						(next) => patchExtra({ wrapAround: next }),
					)}
				{:else if kind === "corner-pin"}
					<div class="grid grid-cols-2 gap-2">
						{@render numberInput(
							"group-effect-corner-tl-x",
							"Top left X",
							"cornerTopLeftX",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-tl-y",
							"Top left Y",
							"cornerTopLeftY",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-tr-x",
							"Top right X",
							"cornerTopRightX",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-tr-y",
							"Top right Y",
							"cornerTopRightY",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-bl-x",
							"Bottom left X",
							"cornerBottomLeftX",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-bl-y",
							"Bottom left Y",
							"cornerBottomLeftY",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-br-x",
							"Bottom right X",
							"cornerBottomRightX",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-corner-br-y",
							"Bottom right Y",
							"cornerBottomRightY",
							MIN_CORNER_COORD,
							MAX_CORNER_COORD,
							0.01,
							false,
							"",
						)}
					</div>
					<Button variant="outline" size="sm" onclick={resetCornerPin}>
						Reset corners
					</Button>
					<span class="text-[0.625rem] text-muted-foreground">
						Corner positions are normalized to the group rectangle: 0,0 is
						top-left and 1,1 is bottom-right.
					</span>
				{:else if kind === "flat-to-isometric"}
					<div class="grid grid-cols-3 gap-2">
						{@render numberInput(
							"group-effect-iso-origin",
							"Origin X",
							"isoOrigin",
							0,
							MAX_ISO_ORIGIN,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-iso-step",
							"Iso step",
							"isoStep",
							0,
							MAX_ISO_STEP,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-iso-deadzone",
							"Deadzone",
							"isoDeadzone",
							0,
							MAX_ISO_DEADZONE,
							1,
							true,
							"",
						)}
					</div>
					<span class="text-[0.625rem] text-muted-foreground">
						Shifts pixels vertically away from the origin column to fake an
						isometric projection. A step of 0 disables the effect.
					</span>
				{:else if kind === "convolution-matrix"}
					<div class="flex flex-wrap gap-1">
						{#each KERNEL_PRESETS as preset (preset.label)}
							<Button
								variant="outline"
								size="sm"
								onclick={() => applyKernelPreset(preset)}
							>
								{preset.label}
							</Button>
						{/each}
					</div>
					<div class="grid gap-1.5">
						<Label>3×3 kernel</Label>
						<div class="grid grid-cols-3 gap-1">
							{#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as cell (cell)}
								<EffectNumberInput
									id={`group-effect-kernel-${cell}`}
									value={Number(extra.kernel?.[cell] ?? (cell === 4 ? 1 : 0))}
									min={-MAX_KERNEL_VALUE}
									max={MAX_KERNEL_VALUE}
									step={0.1}
									onChange={(next) => setKernelCell(cell, next)}
									class="text-center"
								/>
							{/each}
						</div>
					</div>
					{@render numberInput(
						"group-effect-kernel-normalization",
						"Normalization",
						"kernelNormalization",
						-MAX_KERNEL_VALUE,
						MAX_KERNEL_VALUE,
						0.1,
						false,
						"Each weighted sum is divided by this value.",
					)}
				{:else if kind === "invert-colors"}
					<div class="grid gap-2">
						{@render toggle(
							"group-effect-invert-red",
							"Red",
							"Invert the red channel.",
							extra.invertRed !== false,
							(next) => patchExtra({ invertRed: next }),
						)}
						{@render toggle(
							"group-effect-invert-green",
							"Green",
							"Invert the green channel.",
							extra.invertGreen !== false,
							(next) => patchExtra({ invertGreen: next }),
						)}
						{@render toggle(
							"group-effect-invert-blue",
							"Blue",
							"Invert the blue channel.",
							extra.invertBlue !== false,
							(next) => patchExtra({ invertBlue: next }),
						)}
						{@render toggle(
							"group-effect-invert-alpha",
							"Alpha",
							"Invert transparency as well.",
							extra.invertAlpha === true,
							(next) => patchExtra({ invertAlpha: next }),
						)}
					</div>
				{:else if kind === "desaturate"}
					<div class="grid gap-2">
						{@render toggle(
							"group-effect-desat-red",
							"Red",
							"Replace red with linear-light luminance.",
							extra.desatRed !== false,
							(next) => patchExtra({ desatRed: next }),
						)}
						{@render toggle(
							"group-effect-desat-green",
							"Green",
							"Replace green with linear-light luminance.",
							extra.desatGreen !== false,
							(next) => patchExtra({ desatGreen: next }),
						)}
						{@render toggle(
							"group-effect-desat-blue",
							"Blue",
							"Replace blue with linear-light luminance.",
							extra.desatBlue !== false,
							(next) => patchExtra({ desatBlue: next }),
						)}
						{@render toggle(
							"group-effect-desat-alpha",
							"Alpha",
							"Also set alpha to the desaturated luminance.",
							extra.desatAlpha === true,
							(next) => patchExtra({ desatAlpha: next }),
						)}
					</div>
				{:else if kind === "hsv"}
					{@render sliderInput(
						"group-effect-hue",
						"Hue",
						extra.hueShift ?? 0,
						-180,
						180,
						1,
						(next) => patchExtra({ hueShift: Math.round(next) }),
						"°",
					)}
					{@render sliderInput(
						"group-effect-saturation",
						"Saturation",
						extra.saturationShift ?? 0,
						-100,
						100,
						1,
						(next) => patchExtra({ saturationShift: Math.round(next) }),
						"",
					)}
					{@render sliderInput(
						"group-effect-value",
						"Value",
						extra.valueShift ?? 0,
						-100,
						100,
						1,
						(next) => patchExtra({ valueShift: Math.round(next) }),
						"",
					)}
					{@render toggle(
						"group-effect-hsv-wrap",
						"Wrap overflowing values",
						"Roll hue, saturation, or value over instead of clamping.",
						extra.hsvWrap === true,
						(next) => patchExtra({ hsvWrap: next }),
					)}
				{:else if kind === "brightness-contrast"}
					<div class="grid grid-cols-2 gap-2">
						{@render numberInput(
							"group-effect-bc-brightness",
							"Brightness",
							"bcBrightness",
							-1,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-contrast",
							"Contrast",
							"bcContrast",
							0,
							3,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-saturation",
							"Saturation",
							"bcSaturation",
							0,
							3,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-tint-factor",
							"Tint amount",
							"bcTintFactor",
							0,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-red-value",
							"Red weight",
							"bcRedValue",
							0,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-green-value",
							"Green weight",
							"bcGreenValue",
							0,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-blue-value",
							"Blue weight",
							"bcBlueValue",
							0,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-red-shift",
							"Red shift",
							"bcRedShift",
							-1,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-green-shift",
							"Green shift",
							"bcGreenShift",
							-1,
							1,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-bc-blue-shift",
							"Blue shift",
							"bcBlueShift",
							-1,
							1,
							0.01,
							false,
							"",
						)}
					</div>
					{@render colorPicker(
						"group-effect-bc-tint-color",
						"Tint color",
						extra.bcTintColor ?? "#ffffff",
						(next) => patchExtra({ bcTintColor: next }),
					)}
					{@render toggle(
						"group-effect-bc-wrap",
						"Wrap overflowing shifts",
						"Channel shifts roll over instead of clamping.",
						extra.bcWrap === true,
						(next) => patchExtra({ bcWrap: next }),
					)}
				{:else if kind === "color-curves"}
					<div class="grid gap-1.5">
						<Label>Channel</Label>
						{@render segmented(
							CURVE_OPTIONS,
							activeCurve,
							(id) => (activeCurve = id as ColorCurveKey),
							"grid-cols-4",
						)}
					</div>
					<CurveEditor
						points={colorCurves[activeCurve] ?? createIdentityCurve()}
						onChange={updateActiveCurve}
						label={COLOR_CURVE_LABELS[activeCurve]}
					/>
					<Button
						variant="outline"
						size="sm"
						onclick={() => (colorCurves = defaultColorCurves())}
					>
						Reset all curves
					</Button>
					<span class="text-[0.625rem] text-muted-foreground">
						R, G, B, and alpha curves run first, then hue/saturation/value,
						then the RGB master curve. Every curve starts as a straight
						identity line.
					</span>
				{:else if kind === "luma"}
					<div
						class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
					>
						<span class="text-xs font-medium text-foreground">Luma</span>
						<span>
							Converts each opaque pixel to Rec. 709 luminance
							(0.2126·R + 0.7152·G + 0.0722·B) while preserving alpha and
							transparency.
						</span>
					</div>
				{:else if kind === "palettize"}
					<div class="flex items-center justify-between gap-2">
						<span class="text-xs text-muted-foreground">
							{(extra.palette ?? []).length} palette colors captured
						</span>
						<Button
							variant="outline"
							size="sm"
							onclick={() =>
								patchExtra({
									palette: [...editor.activePalette.colors],
								})}
						>
							Capture active palette
						</Button>
					</div>
					{#if (extra.palette ?? []).length > 0}
						<div class="flex flex-wrap gap-1">
							{#each (extra.palette ?? []).slice(0, 64) as swatch (swatch)}
								<span
									class="size-4 rounded-sm border"
									style:background={swatch}
									title={swatch}
								></span>
							{/each}
						</div>
					{/if}
					<span class="text-[0.625rem] text-muted-foreground">
						Maps every non-transparent pixel to the perceptually nearest
						(OKLab) color in the captured palette while keeping alpha.
					</span>
				{:else if kind === "posterize"}
					{@render numberInput(
						"group-effect-posterize-colors",
						"Color levels",
						"posterizeColors",
						1,
						MAX_POSTERIZE_COLORS,
						1,
						true,
						"Number of quantized steps per RGB channel.",
					)}
					{@render numberInput(
						"group-effect-posterize-dither",
						"Dither intensity",
						"posterizeDither",
						0,
						MAX_POSTERIZE_DITHER,
						0.01,
						false,
						"0 disables dithering; 0.5 is the strongest checkerboard offset.",
					)}
				{:else if kind === "gaussian-blur"}
					<div class="grid gap-1.5">
						<Label>Blur type</Label>
						{@render segmented(
							BLUR_TYPES,
							extra.blurType ?? "xor",
							(id) =>
								patchExtra({ blurType: id as GaussianBlurType }),
							"grid-cols-2",
						)}
						<span class="text-[0.625rem] text-muted-foreground">
							{blurTypeHint}
						</span>
					</div>
					{@render sliderInput(
						"group-effect-blur-amount",
						"Amount",
						extra.blurAmount ?? 4,
						0,
						MAX_BLUR_AMOUNT,
						1,
						(next) => patchExtra({ blurAmount: Math.round(next) }),
						" px",
					)}
					{#if (extra.blurType ?? "xor") === "nodev-single"}
						{@render numberInput(
							"group-effect-blur-radius",
							"Radius",
							"blurRadius",
							0,
							MAX_BLUR_RADIUS,
							0.1,
							false,
							"Scales the radial sampling distance.",
						)}
					{:else if (extra.blurType ?? "xor") === "monk" || (extra.blurType ?? "xor") === "nodev-multi"}
						<div class="grid grid-cols-2 gap-2">
							{@render numberInput(
								"group-effect-blur-dir-x",
								"Direction X",
								"blurDirectionX",
								-MAX_BLUR_DIRECTION,
								MAX_BLUR_DIRECTION,
								0.1,
								false,
								"",
							)}
							{@render numberInput(
								"group-effect-blur-dir-y",
								"Direction Y",
								"blurDirectionY",
								-MAX_BLUR_DIRECTION,
								MAX_BLUR_DIRECTION,
								0.1,
								false,
								"",
							)}
						</div>
					{/if}
				{:else if kind === "pixelize"}
					<div class="grid grid-cols-2 gap-2">
						{@render numberInput(
							"group-effect-pixel-size-x",
							"Pixel width",
							"pixelSizeX",
							1,
							MAX_PIXEL_SIZE,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-pixel-size-y",
							"Pixel height",
							"pixelSizeY",
							1,
							MAX_PIXEL_SIZE,
							1,
							true,
							"",
						)}
					</div>
					<span class="text-[0.625rem] text-muted-foreground">
						Blocks of this size sample one pixel at their center, producing
						chunky pixel art from the group's composite.
					</span>
				{:else if kind === "index-map"}
					<div class="grid gap-2">
						<Label for="group-effect-index-map-file">Lookup map</Label>
						<Input
							id="group-effect-index-map-file"
							type="file"
							accept="image/*"
							onchange={importIndexMap}
						/>
						{#if (extra.indexMapWidth ?? 0) > 0 && (extra.indexMapHeight ?? 0) > 0}
							<div class="flex items-center justify-between gap-2 text-[0.625rem] text-muted-foreground">
								<span>
									{extra.indexMapWidth}×{extra.indexMapHeight} map loaded
								</span>
								<Button variant="outline" size="sm" onclick={clearIndexMap}>
									Clear map
								</Button>
							</div>
						{:else}
							<span class="text-[0.625rem] text-muted-foreground">
								No map loaded. Import an image to use it as an index lookup
								texture; the effect is a no-op until one is selected.
							</span>
						{/if}
						{#if indexMapError}
							<span class="text-[0.625rem] text-destructive" role="alert">
								{indexMapError}
							</span>
						{/if}
					</div>
					<div class="grid gap-2">
						{@render toggle(
							"group-effect-index-wrap",
							"Wrap around",
							"Wrap lookup coordinates outside the map.",
							extra.indexMapWrap === true,
							(next) => patchExtra({ indexMapWrap: next }),
						)}
						{@render toggle(
							"group-effect-index-include-alpha",
							"Include alpha",
							"Use the map color's alpha instead of the source alpha.",
							extra.indexMapIncludeAlpha === true,
							(next) => patchExtra({ indexMapIncludeAlpha: next }),
						)}
						{@render toggle(
							"group-effect-index-pixel-default",
							"Pixel position for transparent",
							"Transparent pixels look up their canvas position.",
							extra.indexMapPixelDefault === true,
							(next) => patchExtra({ indexMapPixelDefault: next }),
						)}
						{@render toggle(
							"group-effect-index-intermediate",
							"Show lookup coordinates",
							"Preview the computed lookup coordinates as red/green.",
							extra.indexMapIntermediate === true,
							(next) => patchExtra({ indexMapIntermediate: next }),
						)}
					</div>
					<div class="grid grid-cols-2 gap-2">
						{@render numberInput(
							"group-effect-index-offset-x",
							"Offset X",
							"indexMapOffsetX",
							-2048,
							2048,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-index-offset-y",
							"Offset Y",
							"indexMapOffsetY",
							-2048,
							2048,
							1,
							true,
							"",
						)}
						{@render numberInput(
							"group-effect-index-scale-x",
							"Scale X",
							"indexMapScaleX",
							-100,
							100,
							0.01,
							false,
							"",
						)}
						{@render numberInput(
							"group-effect-index-scale-y",
							"Scale Y",
							"indexMapScaleY",
							-100,
							100,
							0.01,
							false,
							"",
						)}
					</div>
					<span class="text-[0.625rem] text-muted-foreground">
						The red and green channels (0–255) select X/Y coordinates in the
						lookup map, scaled around the map center.
					</span>
				{:else}
					<div class="grid gap-1.5">
						<Label for="group-effect-shader">GLSL source</Label>
						<ShaderEditor
							id="group-effect-shader"
							bind:source={shaderSource}
							error={shaderError}
							minHeight="16rem"
						/>
					</div>
				{/if}
			</div>

			<div class="grid content-start gap-3">
				<div
					class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
				>
					<span class="text-xs font-medium text-foreground">How it works</span>
					<span>
						Blocks run left-to-right on the group's composite. Inner groups
						apply their stacks before outer groups.
					</span>
					<span>
						Disabled blocks stay in place but are skipped. Removing a block
						discards its settings immediately.
					</span>
					<span>
						Baking writes this effect into every visible paint layer inside the
						group, across all frames, then removes the block. It is one undoable
						step.
					</span>
				</div>

				<div class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem]">
					<span class="text-xs font-medium">Current summary</span>
					<span class="text-muted-foreground">
						{groupEffectSummary({
							id: activeEffect?.id ?? "",
							kind,
							enabled: true,
							options: currentOptions(),
						})}
					</span>
					<span class="text-muted-foreground">
						{bakeableLayers} visible paint {bakeableLayers === 1 ? "layer" : "layers"}
						inside this group.
					</span>
				</div>

				{#if feedback}
					<p class="text-[0.6875rem] text-muted-foreground" aria-live="polite">
						{feedback}
					</p>
				{/if}
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button
				variant="outline"
				onclick={bake}
				disabled={bakeableLayers === 0}
				title="Write this effect into the group's layers and remove the block."
			>
				Bake effect
			</Button>
			<Button onclick={apply}>Apply changes</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
