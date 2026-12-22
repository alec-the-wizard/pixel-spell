<script lang="ts">
	import Pause from "@lucide/svelte/icons/pause";
	import Play from "@lucide/svelte/icons/play";
	import { Button } from "$lib/components/ui/button/index.js";
	import CanvasTransformPreview from "$lib/components/editor/CanvasTransformPreview.svelte";
	import EffectNumberInput from "$lib/components/editor/EffectNumberInput.svelte";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { MAX_PROJECT_FRAMES } from "$lib/editor/file.js";
	import {
		TWEEN_MAX_FRAMES,
		TWEEN_MAX_MOVE,
		TWEEN_MAX_ROTATION,
		TWEEN_MAX_SCALE,
		TWEEN_MAX_SKEW,
		TWEEN_MIN_FRAMES,
		TWEEN_MIN_MOVE,
		TWEEN_MIN_ROTATION,
		TWEEN_MIN_SCALE,
		TWEEN_MIN_SKEW,
		defaultTweenOptions,
		normalizeTweenOptions,
		parseTweenEasing,
		tweenEasingId,
		type TweenEasingDirection,
		type TweenEasingFamily,
		type TweenOptions,
		type TweenPlacement,
	} from "$lib/editor/tween.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	const EASING_FAMILIES: { id: TweenEasingFamily; label: string }[] = [
		{ id: "linear", label: "Linear" },
		{ id: "sine", label: "Sine" },
		{ id: "quad", label: "Quad" },
		{ id: "cubic", label: "Cubic" },
		{ id: "quart", label: "Quart" },
		{ id: "quint", label: "Quint" },
		{ id: "expo", label: "Expo" },
		{ id: "circ", label: "Circ" },
	];

	const EASING_DIRECTIONS: { id: TweenEasingDirection; label: string }[] = [
		{ id: "in", label: "In" },
		{ id: "out", label: "Out" },
		{ id: "in-out", label: "In-out" },
		{ id: "out-in", label: "Out-in" },
	];

	const PLACEMENTS: {
		id: TweenPlacement;
		label: string;
		description: string;
	}[] = [
		{
			id: "future",
			label: "Use future frames",
			description:
				"Overwrite future frames with the non-transparent pixels of the transformed current frame. Adds frames at the end only when needed.",
		},
		{
			id: "before",
			label: "Create new frames before current",
			description:
				"Insert new frames before the selected frame. The animation starts transformed and ends on the untouched current frame.",
		},
	];

	let frameCount = $state(4);
	let moveX = $state(0);
	let moveY = $state(0);
	let scaleX = $state(100);
	let scaleY = $state(100);
	let rotation = $state(0);
	let skewX = $state(0);
	let skewY = $state(0);
	let easingFamily = $state<TweenEasingFamily>("linear");
	let easingDirection = $state<TweenEasingDirection>("in-out");
	let easing = $derived(tweenEasingId(easingFamily, easingDirection));
	let placement = $state<TweenPlacement>("future");
	let previewIndex = $state(0);
	let playing = $state(true);
	let feedback = $state("");
	let wasOpen = false;

	let options = $derived<TweenOptions>({
		frames: frameCount,
		moveX,
		moveY,
		scaleX,
		scaleY,
		rotation,
		skewX,
		skewY,
		easing,
		placement,
	});
	let normalized = $derived(normalizeTweenOptions(options));
	let selectedFrames = $derived(editor.selectedFrameIndices);
	let singleFrame = $derived(selectedFrames.length === 1);
	let frameIndex = $derived(selectedFrames[0] ?? editor.activeFrame);
	let targets = $derived(editor.tweenTargetLayers());
	let previewFrames = $derived.by(() => {
		if (!open) return [];
		return editor.previewTween(normalized);
	});
	let previewPixels = $derived(previewFrames[previewIndex] ?? null);
	let framesNeeded = $derived.by(() => {
		if (!singleFrame) return 0;
		if (normalized.placement === "before") return normalized.frames - 1;
		return Math.max(0, frameIndex + normalized.frames - editor.doc.frames.length);
	});
	let frameLimitReached = $derived(
		editor.doc.frames.length + framesNeeded > MAX_PROJECT_FRAMES,
	);
	let existingFutureCount = $derived.by(() => {
		if (!singleFrame) return 0;
		return Math.max(
			0,
			Math.min(
				normalized.frames - 1,
				editor.doc.frames.length - frameIndex - 1,
			),
		);
	});
	let canApply = $derived(
		singleFrame &&
			targets.length > 0 &&
			frameCount >= TWEEN_MIN_FRAMES &&
			!frameLimitReached,
	);
	let targetMessage = $derived.by(() => {
		if (!singleFrame) return "Select exactly one frame to enable tweening.";
		if (targets.length === 0) {
			return "No visible, unlocked paint layers are selected.";
		}
		const layers = targets.length === 1 ? "layer" : "layers";
		return `${targets.length} selected ${layers} · frame ${frameIndex + 1}`;
	});
	let placementSummary = $derived.by(() => {
		if (!singleFrame) return "";
		const generated = normalized.frames - 1;
		if (normalized.placement === "before") {
			const label = generated === 1 ? "frame" : "frames";
			return `Insert ${generated} new ${label} before frame ${frameIndex + 1}.`;
		}
		const overwritten = Math.min(generated, existingFutureCount);
		const created = generated - overwritten;
		const overwriteLabel = overwritten === 1 ? "frame" : "frames";
		const createdLabel = created === 1 ? "frame" : "frames";
		return created > 0
			? `Overwrite ${overwritten} future ${overwriteLabel} and create ${created} new ${createdLabel}.`
			: `Overwrite ${overwritten} future ${overwriteLabel}.`;
	});
	let previewInterval = $derived(
		Math.max(40, 1000 / Math.max(1, editor.doc.fps)),
	);

	$effect(() => {
		if (open && !wasOpen) {
			const defaults = defaultTweenOptions();
			frameCount = defaults.frames;
			moveX = defaults.moveX;
			moveY = defaults.moveY;
			scaleX = defaults.scaleX;
			scaleY = defaults.scaleY;
			rotation = defaults.rotation;
			skewX = defaults.skewX;
			skewY = defaults.skewY;
			const parsedEasing = parseTweenEasing(defaults.easing);
			easingFamily = parsedEasing.family;
			easingDirection = parsedEasing.direction;
			placement = defaults.placement;
			previewIndex = 0;
			playing = true;
			feedback = "";
		}
		wasOpen = open;
	});

	$effect(() => {
		if (!open || !playing) return;
		const count = previewFrames.length;
		if (count <= 1) return;
		const id = window.setInterval(() => {
			previewIndex = (previewIndex + 1) % count;
		}, previewInterval);
		return () => window.clearInterval(id);
	});

	$effect(() => {
		if (previewIndex >= previewFrames.length) previewIndex = 0;
	});

	function resetTransform(): void {
		moveX = 0;
		moveY = 0;
		scaleX = 100;
		scaleY = 100;
		rotation = 0;
		skewX = 0;
		skewY = 0;
	}

	function apply(): void {
		if (!canApply) return;
		const count = editor.applyTween(normalized);
		if (count > 0) {
			open = false;
			return;
		}
		feedback = frameLimitReached
			? `The project frame limit (${MAX_PROJECT_FRAMES}) would be exceeded.`
			: "Could not create tweened frames. Check the selected frame and layers.";
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-4xl">
		<Dialog.Header>
			<Dialog.Title>Tweening</Dialog.Title>
			<Dialog.Description>
				Generate frames by moving, scaling, rotating, and skewing the selected
				layers of one frame with the RotSprite rotation algorithm.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-1.5">
			<div class="flex items-center justify-between gap-2">
				<Label>Animated preview</Label>
				<div class="flex items-center gap-2">
					<span class="text-[0.625rem] tabular-nums text-muted-foreground">
						Frame {previewFrames.length > 0 ? previewIndex + 1 : 0}/{previewFrames.length}
					</span>
					<Button
						variant={playing ? "secondary" : "outline"}
						size="icon-xs"
						class="rounded-full"
						onclick={() => (playing = !playing)}
						title={playing ? "Pause the preview" : "Play the preview"}
						aria-label={playing ? "Pause the preview" : "Play the preview"}
						aria-pressed={playing}
					>
						{#if playing}
							<Pause class="size-3.5" />
						{:else}
							<Play class="size-3.5" />
						{/if}
					</Button>
				</div>
			</div>
			<CanvasTransformPreview
				pixels={previewPixels}
				width={editor.doc.width}
				height={editor.doc.height}
				stageHeight={180}
				maxWidth={680}
				label="Tweening preview"
			/>
		</div>

		<div class="grid gap-4 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
			<div class="grid content-start gap-3">
				<div class="grid grid-cols-3 gap-2">
					<div class="grid gap-1">
						<Label for="tween-frames">Total frames</Label>
						<EffectNumberInput
							id="tween-frames"
							value={frameCount}
							min={TWEEN_MIN_FRAMES}
							max={TWEEN_MAX_FRAMES}
							step={1}
							integer
							onChange={(next) => (frameCount = next)}
						/>
					</div>
					<div class="grid gap-1">
						<Label for="tween-easing">Easing</Label>
						<select
							id="tween-easing"
							class="h-9 w-full cursor-pointer rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
							value={easingFamily}
							onchange={(event) =>
								(easingFamily = (event.currentTarget as HTMLSelectElement)
									.value as TweenEasingFamily)}
						>
							{#each EASING_FAMILIES as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
					<div class="grid gap-1">
						<Label for="tween-easing-direction">Direction</Label>
						<select
							id="tween-easing-direction"
							class={cn(
								"h-9 w-full cursor-pointer rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
								easingFamily === "linear" &&
									"cursor-not-allowed opacity-50",
							)}
							value={easingDirection}
							disabled={easingFamily === "linear"}
							onchange={(event) =>
								(easingDirection = (
									event.currentTarget as HTMLSelectElement
								).value as TweenEasingDirection)}
						>
							{#each EASING_DIRECTIONS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
				</div>
				<p class="text-[0.625rem] text-muted-foreground">
					Total frames includes the current frame ({TWEEN_MIN_FRAMES}–
					{TWEEN_MAX_FRAMES}).
				</p>

				<div class="grid gap-2 rounded-lg border p-3">
					<div class="flex items-center justify-between gap-2">
						<Label>Transformation</Label>
						<Button variant="outline" size="sm" onclick={resetTransform}>
							Reset
						</Button>
					</div>

					<div class="grid grid-cols-2 gap-2">
						<div class="grid gap-1">
							<Label for="tween-move-x">Move X (px)</Label>
							<EffectNumberInput
								id="tween-move-x"
								value={moveX}
								min={TWEEN_MIN_MOVE}
								max={TWEEN_MAX_MOVE}
								step={1}
								integer
								onChange={(next) => (moveX = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-move-y">Move Y (px)</Label>
							<EffectNumberInput
								id="tween-move-y"
								value={moveY}
								min={TWEEN_MIN_MOVE}
								max={TWEEN_MAX_MOVE}
								step={1}
								integer
								onChange={(next) => (moveY = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-scale-x">Scale X (%)</Label>
							<EffectNumberInput
								id="tween-scale-x"
								value={scaleX}
								min={TWEEN_MIN_SCALE}
								max={TWEEN_MAX_SCALE}
								step={1}
								onChange={(next) => (scaleX = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-scale-y">Scale Y (%)</Label>
							<EffectNumberInput
								id="tween-scale-y"
								value={scaleY}
								min={TWEEN_MIN_SCALE}
								max={TWEEN_MAX_SCALE}
								step={1}
								onChange={(next) => (scaleY = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-rotation">Rotation (°)</Label>
							<EffectNumberInput
								id="tween-rotation"
								value={rotation}
								min={TWEEN_MIN_ROTATION}
								max={TWEEN_MAX_ROTATION}
								step={1}
								onChange={(next) => (rotation = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-skew-x">Skew X (°)</Label>
							<EffectNumberInput
								id="tween-skew-x"
								value={skewX}
								min={TWEEN_MIN_SKEW}
								max={TWEEN_MAX_SKEW}
								step={1}
								onChange={(next) => (skewX = next)}
							/>
						</div>
						<div class="grid gap-1">
							<Label for="tween-skew-y">Skew Y (°)</Label>
							<EffectNumberInput
								id="tween-skew-y"
								value={skewY}
								min={TWEEN_MIN_SKEW}
								max={TWEEN_MAX_SKEW}
								step={1}
								onChange={(next) => (skewY = next)}
							/>
						</div>
					</div>
					<p class="text-[0.625rem] text-muted-foreground">
						The far end of the generated animation reaches this full transform
						(the final future frame, or the first inserted frame). Scaling,
						rotation, and skew pivot around the selected layers' combined
						content center.
					</p>
				</div>
			</div>

			<div class="grid content-start gap-3">
				<div class="grid gap-1.5">
					<Label>Placement</Label>
					<div class="grid gap-1.5">
						{#each PLACEMENTS as option (option.id)}
							<button
								type="button"
								class={cn(
									"grid gap-0.5 rounded-lg border p-2.5 text-left transition-colors",
									placement === option.id
										? "border-primary bg-accent text-foreground"
										: "text-muted-foreground hover:bg-accent/60",
								)}
								aria-pressed={placement === option.id}
								onclick={() => (placement = option.id)}
							>
								<span class="text-xs font-medium">{option.label}</span>
								<span class="text-[0.625rem] leading-snug">
									{option.description}
								</span>
							</button>
						{/each}
					</div>
				</div>

				<div class="grid gap-1 rounded-lg border px-3 py-2.5 text-[0.625rem] text-muted-foreground">
					<span class="text-xs font-medium text-foreground">Apply to</span>
					<span
						class={cn(
							!singleFrame || targets.length === 0
								? "text-destructive"
								: "text-muted-foreground",
						)}
					>
						{targetMessage}
					</span>
					{#if singleFrame}
						<span>{placementSummary}</span>
						<span>
							Only selected layers are transformed; other layers stay untouched
							(or are copied unchanged into newly created frames).
						</span>
						<span>
							The generated range becomes the frame selection. Applying records
							one undoable step.
						</span>
					{/if}
					{#if frameLimitReached}
						<span class="text-destructive">
							The project frame limit ({MAX_PROJECT_FRAMES}) would be exceeded.
						</span>
					{/if}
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
			<Button onclick={apply} disabled={!canApply}>
				Apply tween
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
