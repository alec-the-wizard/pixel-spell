<script lang="ts">
	import { untrack } from "svelte";
	import { Button } from "$lib/components/ui/button/index.js";
	import CanvasTransformPreview from "$lib/components/editor/CanvasTransformPreview.svelte";
	import EffectFields from "$lib/components/editor/EffectFields.svelte";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { maskEffectResult } from "$lib/editor/effect-filters.js";
	import {
		GROUP_EFFECT_LABELS,
		applyGroupEffect,
		defaultGroupEffectOptions,
		normalizeGroupEffectOptions,
	} from "$lib/editor/group-effects.js";
	import type {
		EffectScope,
		GroupEffect,
		GroupEffectKind,
		GroupEffectOptions,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let {
		open = $bindable(false),
		kind,
	}: {
		open?: boolean;
		kind: GroupEffectKind;
	} = $props();

	let options = $state<GroupEffectOptions>({});
	let scope = $state<EffectScope>("active-cel");
	let feedback = $state("");
	let runId = $state(0);
	let wasOpen = false;
	let lastKind: GroupEffectKind | null = null;

	let label = $derived(GROUP_EFFECT_LABELS[kind]);
	let targets = $derived(editor.effectTargetLayers(scope));
	let canApply = $derived(targets.length > 0);
	let targetMessage = $derived.by(() => {
		if (targets.length > 0) {
			const layers = targets.length === 1 ? "layer" : "layers";
			return `${targets.length} ${layers} · frame ${editor.activeFrame + 1}`;
		}
		return scope === "active-cel"
			? "The active cel cannot be edited. Unlock or show a paint layer, or apply to all visible layers."
			: "No visible, unlocked paint layers in this frame.";
	});

	let draftEffect = $derived<GroupEffect>({
		id: "destructive-effect",
		kind,
		enabled: true,
		options: normalizeGroupEffectOptions(
			kind,
			options,
			editor.activePalette.colors,
		),
	});

	let preview = $derived.by(() => {
		if (!open) return null;
		const effect = draftEffect;
		const mask = editor.selection;
		return editor.previewEffect(scope, (pixels) => {
			const result = applyGroupEffect(
				pixels,
				editor.doc.width,
				editor.doc.height,
				effect,
			);
			return maskEffectResult(pixels, result, mask);
		});
	});

	$effect(() => {
		const currentOpen = open;
		const currentKind = kind;
		if (currentOpen && (!wasOpen || lastKind !== currentKind)) {
			const paletteColors = untrack(() => [...editor.activePalette.colors]);
			options = normalizeGroupEffectOptions(
				currentKind,
				defaultGroupEffectOptions(currentKind, paletteColors),
				paletteColors,
			);
			scope = "active-cel";
			feedback = "";
			runId++;
		}
		wasOpen = currentOpen;
		lastKind = currentKind;
	});

	function apply(): void {
		if (!canApply) return;
		const effect = draftEffect;
		const mask = editor.selection;
		const changed = editor.applyEffect(
			scope,
			(pixels) => {
				const result = applyGroupEffect(
					pixels,
					editor.doc.width,
					editor.doc.height,
					effect,
				);
				return maskEffectResult(pixels, result, mask);
			},
			label,
		);
		if (changed > 0) {
			open = false;
			return;
		}
		feedback =
			"No pixels changed. Adjust the effect settings or try another scope.";
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title>{label}</Dialog.Title>
			<Dialog.Description>
				Apply {label} as a destructive effect to the active frame. The preview
				updates live and applying records one undoable step.
			</Dialog.Description>
		</Dialog.Header>

		<CanvasTransformPreview
			pixels={preview}
			width={editor.doc.width}
			height={editor.doc.height}
			label={`${label} preview`}
		/>

		<div class="grid gap-4 sm:grid-cols-2">
			<div class="grid content-start gap-3">
				<EffectFields
					{kind}
					bind:options={options}
					effectKey={`${kind}:${runId}`}
				/>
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
						{targetMessage}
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
							A selection is active, so only selected pixels can change.
						{:else}
							With no selection, the whole cel or visible layer set is processed.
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
			<Button onclick={apply} disabled={!canApply}>Apply effect</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
