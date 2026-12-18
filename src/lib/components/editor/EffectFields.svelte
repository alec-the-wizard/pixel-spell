<script lang="ts">
	import { untrack } from "svelte";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import CurveEditor from "$lib/components/editor/CurveEditor.svelte";
	import EffectNumberInput from "$lib/components/editor/EffectNumberInput.svelte";
	import GradientMapEditor from "$lib/components/editor/GradientMapEditor.svelte";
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
	} from "$lib/editor/effect-filters.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		defaultGradientStops,
		normalizeGradientSpace,
		normalizeGradientStops,
		type GradientMapSpace,
	} from "$lib/editor/gradient-map.js";
	import type {
		ColorCurveKey,
		CurvePoint,
		GaussianBlurType,
		GradientStop,
		GroupEffectKind,
		GroupEffectOptions,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let {
		kind,
		options = $bindable<GroupEffectOptions>({}),
		effectKey = "",
	}: {
		kind: GroupEffectKind;
		options?: GroupEffectOptions;
		effectKey?: string;
	} = $props();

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

	let gradientStops = $state<GradientStop[]>(defaultGradientStops());
	let gradientSpace = $state<GradientMapSpace>("rgb");
	let activeCurve = $state<ColorCurveKey>("rgb");
	let indexMapError = $state("");
	let loadedKey = "";

	let colorCurves = $derived(options.curves ?? defaultColorCurves());
	let blurTypeHint = $derived(
		BLUR_TYPES.find((entry) => entry.id === (options.blurType ?? "xor"))
			?.hint ?? "",
	);

	function gradientMatches(
		first: readonly GradientStop[] | undefined,
		second: readonly GradientStop[],
	): boolean {
		if (!first || first.length !== second.length) return false;
		return first.every(
			(stop, index) =>
				stop.position === second[index]!.position &&
				stop.color === second[index]!.color,
		);
	}

	$effect(() => {
		const key = `${kind}:${effectKey}`;
		if (loadedKey !== key) {
			loadedKey = key;
			gradientStops = normalizeGradientStops(options.gradient);
			gradientSpace = normalizeGradientSpace(options.gradientSpace);
			activeCurve = "rgb";
			indexMapError = "";
			return;
		}
		if (kind === "gradient") {
			const localStops = untrack(() => gradientStops);
			const localSpace = untrack(() => gradientSpace);
			if (
				!gradientMatches(options.gradient, localStops) ||
				options.gradientSpace !== localSpace
			) {
				gradientStops = normalizeGradientStops(options.gradient);
				gradientSpace = normalizeGradientSpace(options.gradientSpace);
			}
		}
	});

	$effect(() => {
		if (loadedKey !== `${kind}:${effectKey}` || kind !== "gradient") return;
		const stops = gradientStops.map((stop) => ({ ...stop }));
		const space = gradientSpace;
		if (
			!gradientMatches(options.gradient, stops) ||
			options.gradientSpace !== space
		) {
			patch({ gradient: stops, gradientSpace: space });
		}
	});

	function patch(next: Partial<GroupEffectOptions>): void {
		options = { ...options, ...next };
	}

	function setKernelCell(index: number, next: number): void {
		const kernel = [
			...(options.kernel ?? [0, 0, 0, 0, 1, 0, 0, 0, 0]),
		];
		kernel[index] = next;
		patch({ kernel });
	}

	function applyKernelPreset(preset: {
		kernel: readonly number[];
		normalization: number;
	}): void {
		patch({
			kernel: [...preset.kernel],
			kernelNormalization: preset.normalization,
		});
	}

	function resetCornerPin(): void {
		patch({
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
		patch({
			curves: {
				...colorCurves,
				[activeCurve]: points.map((point) => ({ ...point })),
			},
		});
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
			const scale = Math.min(1, MAX_INDEX_MAP_DIMENSION / longest);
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
			patch({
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
		patch({
			indexMapPixels: "",
			indexMapWidth: 0,
			indexMapHeight: 0,
		});
	}

</script>

{#snippet segmented(
	optionsList: readonly { id: string; label: string }[],
	value: string,
	select: (id: string) => void,
	columns: string,
)}
	<div class={cn("grid gap-1 rounded-lg border p-1", columns)}>
		{#each optionsList as option (option.id)}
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
			value={Number(options[key] ?? 0)}
			{min}
			{max}
			{step}
			{integer}
			onChange={(next) =>
				patch({ [key]: next } as Partial<GroupEffectOptions>)}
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
		<Switch {id} {checked} onCheckedChange={(next) => set(next)} />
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

{#if kind === "gradient"}
	<GradientMapEditor bind:stops={gradientStops} bind:space={gradientSpace} />

	<div class="grid gap-1.5">
		<Label>Shape</Label>
		{@render segmented(
			GRADIENT_SHAPES,
			options.gradientShape ?? "linear",
			(id) =>
				patch({
					gradientShape: id as "linear" | "radial",
				}),
			"grid-cols-2",
		)}
	</div>

	<div class="grid gap-1.5">
		<Label>Repeat</Label>
		{@render segmented(
			GRADIENT_REPEATS,
			options.gradientRepeat ?? "none",
			(id) =>
				patch({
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
		options.gradientDither === true,
		(next) => patch({ gradientDither: next }),
	)}

	{#if (options.gradientShape ?? "linear") === "linear"}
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
		options.gradientMaskEnabled === true,
		(next) => patch({ gradientMaskEnabled: next }),
	)}
	{#if options.gradientMaskEnabled}
		{@render colorPicker(
			"group-effect-gradient-mask-color",
			"Mask color",
			options.gradientMaskColor ?? "#000000",
			(next) => patch({ gradientMaskColor: next }),
		)}
		{@render sliderInput(
			"group-effect-gradient-mask-tolerance",
			"Mask tolerance",
			options.gradientMaskTolerance ?? 0,
			0,
			100,
			1,
			(next) =>
				patch({
					gradientMaskTolerance: Math.round(next),
				}),
			"%",
		)}
	{/if}
	<span class="text-[0.625rem] text-muted-foreground">
		This procedural gradient fills the whole target area; enable color masking
		to limit it to matching pixels.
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
		options.wrapAround === true,
		(next) => patch({ wrapAround: next }),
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
		Corner positions are normalized to the group rectangle: 0,0 is top-left
		and 1,1 is bottom-right.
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
		Shifts pixels vertically away from the origin column to fake an isometric
		projection. A step of 0 disables the effect.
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
					value={Number(options.kernel?.[cell] ?? (cell === 4 ? 1 : 0))}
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
			options.invertRed !== false,
			(next) => patch({ invertRed: next }),
		)}
		{@render toggle(
			"group-effect-invert-green",
			"Green",
			"Invert the green channel.",
			options.invertGreen !== false,
			(next) => patch({ invertGreen: next }),
		)}
		{@render toggle(
			"group-effect-invert-blue",
			"Blue",
			"Invert the blue channel.",
			options.invertBlue !== false,
			(next) => patch({ invertBlue: next }),
		)}
		{@render toggle(
			"group-effect-invert-alpha",
			"Alpha",
			"Invert transparency as well.",
			options.invertAlpha === true,
			(next) => patch({ invertAlpha: next }),
		)}
	</div>
{:else if kind === "desaturate"}
	<div class="grid gap-2">
		{@render toggle(
			"group-effect-desat-red",
			"Red",
			"Replace red with linear-light luminance.",
			options.desatRed !== false,
			(next) => patch({ desatRed: next }),
		)}
		{@render toggle(
			"group-effect-desat-green",
			"Green",
			"Replace green with linear-light luminance.",
			options.desatGreen !== false,
			(next) => patch({ desatGreen: next }),
		)}
		{@render toggle(
			"group-effect-desat-blue",
			"Blue",
			"Replace blue with linear-light luminance.",
			options.desatBlue !== false,
			(next) => patch({ desatBlue: next }),
		)}
		{@render toggle(
			"group-effect-desat-alpha",
			"Alpha",
			"Also set alpha to the desaturated luminance.",
			options.desatAlpha === true,
			(next) => patch({ desatAlpha: next }),
		)}
	</div>
{:else if kind === "hsv"}
	{@render sliderInput(
		"group-effect-hue",
		"Hue",
		options.hueShift ?? 0,
		-180,
		180,
		1,
		(next) => patch({ hueShift: Math.round(next) }),
		"°",
	)}
	{@render sliderInput(
		"group-effect-saturation",
		"Saturation",
		options.saturationShift ?? 0,
		-100,
		100,
		1,
		(next) => patch({ saturationShift: Math.round(next) }),
		"",
	)}
	{@render sliderInput(
		"group-effect-value",
		"Value",
		options.valueShift ?? 0,
		-100,
		100,
		1,
		(next) => patch({ valueShift: Math.round(next) }),
		"",
	)}
	{@render toggle(
		"group-effect-hsv-wrap",
		"Wrap overflowing values",
		"Roll hue, saturation, or value over instead of clamping.",
		options.hsvWrap === true,
		(next) => patch({ hsvWrap: next }),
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
		options.bcTintColor ?? "#ffffff",
		(next) => patch({ bcTintColor: next }),
	)}
	{@render toggle(
		"group-effect-bc-wrap",
		"Wrap overflowing shifts",
		"Channel shifts roll over instead of clamping.",
		options.bcWrap === true,
		(next) => patch({ bcWrap: next }),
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
		onclick={() => patch({ curves: defaultColorCurves() })}
	>
		Reset all curves
	</Button>
	<span class="text-[0.625rem] text-muted-foreground">
		R, G, B, and alpha curves run first, then hue/saturation/value, then the
		RGB master curve. Every curve starts as a straight identity line.
	</span>
{:else if kind === "luma"}
	<div
		class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
	>
		<span class="text-xs font-medium text-foreground">Luma</span>
		<span>
			Converts each opaque pixel to Rec. 709 luminance (0.2126·R + 0.7152·G +
			0.0722·B) while preserving alpha and transparency.
		</span>
	</div>
{:else if kind === "palettize"}
	<div class="flex items-center justify-between gap-2">
		<span class="text-xs text-muted-foreground">
			{(options.palette ?? []).length} palette colors captured
		</span>
		<Button
			variant="outline"
			size="sm"
			onclick={() =>
				patch({
					palette: [...editor.activePalette.colors],
				})}
		>
			Capture active palette
		</Button>
	</div>
	{#if (options.palette ?? []).length > 0}
		<div class="flex flex-wrap gap-1">
			{#each (options.palette ?? []).slice(0, 64) as swatch (swatch)}
				<span
					class="size-4 rounded-sm border"
					style:background={swatch}
					title={swatch}
				></span>
			{/each}
		</div>
	{/if}
	<span class="text-[0.625rem] text-muted-foreground">
		Maps every non-transparent pixel to the perceptually nearest (OKLab) color
		in the captured palette while keeping alpha.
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
			options.blurType ?? "xor",
			(id) => patch({ blurType: id as GaussianBlurType }),
			"grid-cols-2",
		)}
		<span class="text-[0.625rem] text-muted-foreground">
			{blurTypeHint}
		</span>
	</div>
	{@render sliderInput(
		"group-effect-blur-amount",
		"Amount",
		options.blurAmount ?? 4,
		0,
		MAX_BLUR_AMOUNT,
		1,
		(next) => patch({ blurAmount: Math.round(next) }),
		" px",
	)}
	{#if (options.blurType ?? "xor") === "nodev-single"}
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
	{:else if (options.blurType ?? "xor") === "monk" || (options.blurType ?? "xor") === "nodev-multi"}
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
		Blocks of this size sample one pixel at their center, producing chunky
		pixel art from the source pixels.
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
		{#if (options.indexMapWidth ?? 0) > 0 && (options.indexMapHeight ?? 0) > 0}
			<div class="flex items-center justify-between gap-2 text-[0.625rem] text-muted-foreground">
				<span>{options.indexMapWidth}×{options.indexMapHeight} map loaded</span>
				<Button variant="outline" size="sm" onclick={clearIndexMap}>
					Clear map
				</Button>
			</div>
		{:else}
			<span class="text-[0.625rem] text-muted-foreground">
				No map loaded. Import an image to use it as an index lookup texture; the
				effect is a no-op until one is selected.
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
			options.indexMapWrap === true,
			(next) => patch({ indexMapWrap: next }),
		)}
		{@render toggle(
			"group-effect-index-include-alpha",
			"Include alpha",
			"Use the map color's alpha instead of the source alpha.",
			options.indexMapIncludeAlpha === true,
			(next) => patch({ indexMapIncludeAlpha: next }),
		)}
		{@render toggle(
			"group-effect-index-pixel-default",
			"Pixel position for transparent",
			"Transparent pixels look up their canvas position.",
			options.indexMapPixelDefault === true,
			(next) => patch({ indexMapPixelDefault: next }),
		)}
		{@render toggle(
			"group-effect-index-intermediate",
			"Show lookup coordinates",
			"Preview the computed lookup coordinates as red/green.",
			options.indexMapIntermediate === true,
			(next) => patch({ indexMapIntermediate: next }),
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
		The red and green channels (0–255) select X/Y coordinates in the lookup map,
		scaled around the map center.
	</span>
{/if}
