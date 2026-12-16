<script lang="ts">
	import { Button } from "$lib/components/ui/button/index.js";
	import CanvasTransformPreview from "$lib/components/editor/CanvasTransformPreview.svelte";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import {
		COLOR_BLINDNESS_OPTIONS,
		normalizeColorBlindnessType,
		normalizeColorVisionIntensity,
		simulateColorVisionPixels,
		type ColorBlindnessType,
	} from "$lib/editor/colorblind.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import type { EffectScope } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let type = $state<ColorBlindnessType>("deuteranopia");
	let intensity = $state(100);
	let scope = $state<EffectScope>("active-cel");
	let feedback = $state("");
	let wasOpen = false;

	let targets = $derived(editor.effectTargetLayers(scope));
	let canApply = $derived(targets.length > 0 && intensity > 0);
	let description = $derived(
		COLOR_BLINDNESS_OPTIONS.find((option) => option.id === type)?.description ??
			"",
	);
	let targetMessage = $derived.by(() => {
		if (targets.length > 0) {
			const layers = targets.length === 1 ? "layer" : "layers";
			return `${targets.length} ${layers} · frame ${editor.activeFrame + 1}`;
		}
		return scope === "active-cel"
			? "The active cel cannot be edited. Unlock or show a paint layer, or apply to all visible layers."
			: "No visible, unlocked paint layers in this frame.";
	});

	function options() {
		return {
			type,
			intensity,
			mask: editor.selection,
		};
	}

	let preview = $derived.by(() => {
		if (!open) return null;
		const current = options();
		return editor.previewEffect(scope, (pixels) =>
			simulateColorVisionPixels(
				pixels,
				editor.doc.width,
				editor.doc.height,
				current,
			),
		);
	});

	$effect(() => {
		if (open && !wasOpen) {
			type = "deuteranopia";
			intensity = 100;
			scope = "active-cel";
			feedback = "";
		}
		wasOpen = open;
	});

	function changeIntensity(value: number | number[]): void {
		const next = Array.isArray(value) ? value[0] : value;
		if (next === undefined || !Number.isFinite(next)) return;
		intensity = normalizeColorVisionIntensity(next);
	}

	function apply(): void {
		if (!canApply) return;
		const current = options();
		const changed = editor.applyEffect(
			scope,
			(pixels) =>
				simulateColorVisionPixels(
					pixels,
					editor.doc.width,
					editor.doc.height,
					current,
				),
			"Color-blindness",
		);
		if (changed > 0) {
			open = false;
			return;
		}
		feedback =
			"No pixels changed. The artwork may already match this simulation.";
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>Color-blindness</Dialog.Title>
			<Dialog.Description>
				Simulate how the active frame looks with protanopia, deuteranopia,
				tritanopia, or grayscale. Intensity blends the simulation back toward the
				original colors, transparency is preserved, and a selection limits the
				result.
			</Dialog.Description>
		</Dialog.Header>

		<CanvasTransformPreview
			pixels={preview}
			width={editor.doc.width}
			height={editor.doc.height}
			label="Color-blindness preview"
		/>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="grid content-start gap-3">
				<div class="grid gap-1.5">
					<Label>Type</Label>
					<div class="grid grid-cols-2 gap-1 rounded-lg border p-1">
						{#each COLOR_BLINDNESS_OPTIONS as option (option.id)}
							<button
								type="button"
								class={cn(
									"rounded-md px-1.5 py-1 text-[0.6875rem] transition-colors",
									type === option.id
										? "bg-accent text-foreground"
										: "text-muted-foreground hover:bg-accent/60",
								)}
								aria-pressed={type === option.id}
								onclick={() => (type = normalizeColorBlindnessType(option.id))}
							>
								{option.label}
							</button>
						{/each}
					</div>
					<span class="text-[0.625rem] text-muted-foreground">{description}</span>
				</div>

				<div class="grid gap-1.5">
					<div class="flex items-center justify-between gap-2">
						<Label>Intensity</Label>
						<span class="text-[0.625rem] tabular-nums text-muted-foreground">
							{intensity}%
						</span>
					</div>
					<Slider
						type="single"
						min={0}
						max={100}
						step={1}
						value={intensity}
						onValueChange={changeIntensity}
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
						How the simulation works
					</span>
					<span>
						Color-blindness types use linear-light color matrices. Grayscale uses
						perceptual luminance (0.2126·R + 0.7152·G + 0.0722·B).
					</span>
					<span>
						Alpha is written back unchanged, so soft edges and transparent areas
						survive the conversion.
					</span>
				</div>
			</div>

			<div class="grid content-start gap-3">
				<div class="grid gap-1.5">
					<Label>Apply to</Label>
					<div class="grid grid-cols-2 gap-1 rounded-lg border p-1">
						<button
							type="button"
							class={cn(
								"rounded-md px-2 py-1 text-[0.6875rem] transition-colors",
								scope === "active-cel"
									? "bg-accent text-foreground"
									: "text-muted-foreground hover:bg-accent/60",
							)}
							aria-pressed={scope === "active-cel"}
							onclick={() => (scope = "active-cel")}
						>
							Active cel
						</button>
						<button
							type="button"
							class={cn(
								"rounded-md px-2 py-1 text-[0.6875rem] transition-colors",
								scope === "visible-layers"
									? "bg-accent text-foreground"
									: "text-muted-foreground hover:bg-accent/60",
							)}
							aria-pressed={scope === "visible-layers"}
							onclick={() => (scope = "visible-layers")}
						>
							All visible layers
						</button>
					</div>
					<span
						class={cn(
							"text-[0.625rem]",
							canApply ? "text-muted-foreground" : "text-destructive",
						)}
					>
						{intensity === 0 ? "Set an intensity above 0% to apply." : targetMessage}
					</span>
				</div>

				<div
					class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground"
				>
					<span class="text-xs font-medium text-foreground">How it works</span>
					<span>
						Only the active frame is affected. Hidden layers and locked layers
						are never modified.
					</span>
					<span>
						{#if editor.hasSelection}
							A selection is active, so only selected pixels are converted.
						{:else}
							With no selection, the whole cel or layer set is processed.
						{/if}
					</span>
					<span>Applying is a single undoable step.</span>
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
			<Button onclick={apply} disabled={!canApply}>Apply simulation</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
