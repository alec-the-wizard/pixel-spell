<script module lang="ts">
	/** Horizontal pixels added per nesting level in the layer column. */
	export const LAYER_INDENT = 12;
</script>

<script lang="ts">
	import BellPlus from "@lucide/svelte/icons/bell-plus";
	import Blend from "@lucide/svelte/icons/blend";
	import Blocks from "@lucide/svelte/icons/blocks";
	import Box from "@lucide/svelte/icons/box";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import CodeXml from "@lucide/svelte/icons/code-xml";
	import Contrast from "@lucide/svelte/icons/contrast";
	import DropletOff from "@lucide/svelte/icons/droplet-off";
	import Droplets from "@lucide/svelte/icons/droplets";
	import Ellipsis from "@lucide/svelte/icons/ellipsis";
	import Eye from "@lucide/svelte/icons/eye";
	import EyeOff from "@lucide/svelte/icons/eye-off";
	import Flame from "@lucide/svelte/icons/flame";
	import Frame from "@lucide/svelte/icons/frame";
	import FunnelPlus from "@lucide/svelte/icons/funnel-plus";
	import Grid2x2 from "@lucide/svelte/icons/grid-2x2";
	import Grid3x3 from "@lucide/svelte/icons/grid-3x3";
	import GripVertical from "@lucide/svelte/icons/grip-vertical";
	import Layers2 from "@lucide/svelte/icons/layers-2";
	import LetterZ from "@lucide/svelte/icons/letter-z";
	import Link2 from "@lucide/svelte/icons/link-2";
	import Link2Off from "@lucide/svelte/icons/link-2-off";
	import Lock from "@lucide/svelte/icons/lock";
	import LockOpen from "@lucide/svelte/icons/lock-open";
	import Map from "@lucide/svelte/icons/map";
	import Move from "@lucide/svelte/icons/move";
	import Opacity from "@lucide/svelte/icons/opacity";
	import Palette from "@lucide/svelte/icons/palette";
	import Pencil from "@lucide/svelte/icons/pencil";
	import Rainbow from "@lucide/svelte/icons/rainbow";
	import Replace from "@lucide/svelte/icons/replace";
	import Scissors from "@lucide/svelte/icons/scissors";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import Sparkles from "@lucide/svelte/icons/sparkles";
	import Spline from "@lucide/svelte/icons/spline";
	import SquareDashed from "@lucide/svelte/icons/square-dashed";
	import StairsArrowUpRight from "@lucide/svelte/icons/stairs-arrow-up-right";
	import Sun from "@lucide/svelte/icons/sun";
	import SunMedium from "@lucide/svelte/icons/sun-medium";
	import SunMoon from "@lucide/svelte/icons/sun-moon";
	import SwatchBook from "@lucide/svelte/icons/swatch-book";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import WavesHorizontal from "@lucide/svelte/icons/waves-horizontal";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import { BLEND_MODE_LABELS } from "$lib/editor/blend.js";
	import {
		AUDIO_IMPORT_ACCEPT,
		audioLayerGain,
		audioLayerPan,
		audioLayerSpeed,
		isAudioLayer,
		loadAudioSource,
	} from "$lib/editor/audio.js";
	import { isGroupLayer } from "$lib/editor/doc.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { preferences } from "$lib/editor/preferences.svelte.js";
	import {
		GROUP_EFFECT_CATEGORIES,
		GROUP_EFFECT_KINDS,
		GROUP_EFFECT_LABELS,
		groupEffectSummary,
	} from "$lib/editor/group-effects.js";
	import { layerTint } from "$lib/editor/layer-color.js";
	import type {
		GroupEffect,
		GroupEffectKind,
		Layer,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";
	import AudioVisualizer from "./AudioVisualizer.svelte";
	import CelThumb from "./CelThumb.svelte";

	let {
		layer,
		depth = 0,
		dragging = false,
		isDragSource = false,
		dropMode = null,
		firstFrame,
		lastFrame,
		onCelPointerDown,
		onCelPointerEnter,
		onCelContextMenu,
		onCelDoubleClick,
		onLayerContextMenu,
		onLayerProperties,
		onEditEffect,
		onDragStart,
		onDragOver,
		onDrop,
		onDragEnd,
	}: {
		layer: Layer;
		depth?: number;
		dragging?: boolean;
		isDragSource?: boolean;
		dropMode?: "before" | "after" | "into" | null;
		firstFrame: number;
		lastFrame: number;
		onCelPointerDown: (
			event: PointerEvent,
			layerId: string,
			frameIndex: number,
		) => void;
		onCelPointerEnter: (layerId: string, frameIndex: number) => void;
		onCelContextMenu: (
			event: MouseEvent,
			layerId: string,
			frameIndex: number,
		) => void;
		onCelDoubleClick?: (layerId: string, frameIndex: number) => void;
		onLayerContextMenu: (event: MouseEvent, layer: Layer) => void;
		onLayerProperties: (layer: Layer) => void;
		onEditEffect?: (layerId: string, effectId: string) => void;
		onDragStart?: (event: DragEvent) => void;
		onDragOver?: (mode: "before" | "after" | "into" | null) => void;
		onDrop?: (mode: "before" | "after" | "into") => void;
		onDragEnd?: () => void;
	} = $props();

	let isGroup = $derived(isGroupLayer(layer));
	let isAudio = $derived(isAudioLayer(layer));
	let activeRow = $derived(layer.id === editor.activeLayerId);
	let uiScale = $derived(preferences.scale);

	const effectSections = GROUP_EFFECT_CATEGORIES.map((category) => ({
		...category,
		effects: GROUP_EFFECT_KINDS.filter(
			(option) => option.category === category.id,
		),
	}));
	const ungroupedEffects = GROUP_EFFECT_KINDS.filter(
		(option) => option.category === null,
	);
	let selectedRow = $derived(editor.isLayerSelected(layer.id));

	let visibleFrames = $derived(
		lastFrame >= firstFrame
			? editor.doc.frames.slice(firstFrame, lastFrame + 1)
			: [],
	);
	let trailingFrames = $derived(
		Math.max(0, editor.doc.frames.length - 1 - lastFrame),
	);
	let visibleFrameSpan = $derived(
		Math.max(1, lastFrame >= firstFrame ? lastFrame - firstFrame + 1 : 0),
	);

	let audioInput = $state<HTMLInputElement | undefined>();
	let audioBusy = $state(false);

	function pickAudioFile(): void {
		audioInput?.click();
	}

	async function handleAudioInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		audioBusy = true;
		try {
			const bytes = new Uint8Array(await file.arrayBuffer());
			const source = await loadAudioSource(bytes, file.name, file.type);
			editor.setAudioSource(layer.id, source);
		} catch (error) {
			window.alert(
				error instanceof Error
					? error.message
					: "This audio file could not be read.",
			);
		} finally {
			audioBusy = false;
		}
	}

	let headerBackground = $derived.by(() => {
		if (selectedRow || !layer.color) return undefined;
		return layerTint(layer.color, 16);
	});

	/** Row header use the same selection tint as selected cels. */
	let headerClass = $derived(
		selectedRow ? "bg-primary/15" : "bg-background",
	);

	/** One entry per nesting level, used to draw IDE-style indent guides. */
	let indentLevels = $derived(
		Array.from({ length: Math.max(0, depth) }, (_, level) => level),
	);

	let dropShadow = $derived(
		dropMode === "before"
			? "inset 0 2px 0 0 var(--primary)"
			: dropMode === "after"
				? "inset 0 -2px 0 0 var(--primary)"
				: dropMode === "into"
					? "inset 0 0 0 2px var(--primary)"
					: undefined,
	);
	let sourceDim = $derived(dragging && isDragSource);

	/** Layer color tint for cells that are not part of the selection. */
	function cellBackground(selected: boolean): string | undefined {
		if (selected || !layer.color) return undefined;
		return layerTint(layer.color, 9);
	}

	/** Row controls (visibility, lock, collapse) must not select the row. */
	function isControlTarget(event: Event): boolean {
		return !!(event.target as HTMLElement | null)?.closest(
			"[data-layer-control]",
		);
	}

	function handleHeaderClick(event: MouseEvent): void {
		if (isControlTarget(event)) return;
		if (event.shiftKey) {
			editor.extendLayerSelection(layer.id);
		} else {
			editor.selectLayer(layer.id);
		}
	}

	function handleHeaderDoubleClick(event: MouseEvent): void {
		if (isControlTarget(event)) return;
		event.stopPropagation();
		onLayerProperties(layer);
	}

	function handleHeaderContextMenu(event: MouseEvent): void {
		event.preventDefault();
		onLayerContextMenu(event, layer);
	}

	function subtitle(): string {
		if (isAudio) {
			if (!layer.audio) return "Audio ? no sound";
			const parts = [layer.audio.name];
			const gain = Math.round(audioLayerGain(layer) * 100);
			if (gain !== 100) parts.push(`gain ${gain}%`);
			const pan = Math.round(audioLayerPan(layer) * 100);
			if (pan !== 0) parts.push(`pan ${pan > 0 ? "+" : ""}${pan}`);
			const speed = audioLayerSpeed(layer);
			if (speed !== 1) parts.push(`speed ${speed.toFixed(2)}?`);
			return parts.join(" ? ");
		}
		const parts = [`${Math.round(layer.opacity * 100)}%`];
		const mode = layer.blendMode ?? "normal";
		if (mode !== "normal") parts.push(BLEND_MODE_LABELS[mode]);
		if (layer.clipping) parts.push("Clipped");
		if (isGroup) parts.push("Group");
		if (layer.isTilemap) parts.push("Tilemap");
		return parts.join(" · ");
	}

	function dragMode(event: DragEvent): "before" | "after" | "into" {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const ratio =
			rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
		if (isGroup && ratio > 0.28 && ratio < 0.72) return "into";
		return ratio < 0.5 ? "before" : "after";
	}

	function handleDragOver(event: DragEvent): void {
		if (!dragging) return;
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = isDragSource ? "none" : "move";
		}
		onDragOver?.(isDragSource ? null : dragMode(event));
	}

	function handleDrop(event: DragEvent): void {
		if (!dragging || isDragSource) return;
		event.preventDefault();
		onDrop?.(dragMode(event));
	}

	let effectDragId = $state<string | null>(null);
	let effectDrop = $state<{ id: string; side: "before" | "after" } | null>(null);

	function beginEffectDrag(event: DragEvent, effectId: string): void {
		event.stopPropagation();
		effectDragId = effectId;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", effectId);
		}
	}

	function effectDragOver(event: DragEvent, effectId: string): void {
		if (!effectDragId || effectDragId === effectId) return;
		event.preventDefault();
		event.stopPropagation();
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		effectDrop = {
			id: effectId,
			side:
				event.clientX < rect.left + rect.width / 2 ? "before" : "after",
		};
		if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
	}

	function finishEffectDrag(event: DragEvent, effectId: string): void {
		if (!effectDragId) return;
		event.preventDefault();
		event.stopPropagation();
		const side =
			effectDrop?.id === effectId ? effectDrop.side : "after";
		editor.moveGroupEffect(layer.id, effectDragId, effectId, side);
		effectDragId = null;
		effectDrop = null;
	}

	function endEffectDrag(): void {
		effectDragId = null;
		effectDrop = null;
	}

	function addEffect(kind: GroupEffectKind): void {
		const id = editor.addGroupEffect(layer.id, kind);
		if (id) onEditEffect?.(layer.id, id);
	}

	function effectDropShadow(effect: GroupEffect): string | undefined {
		if (effectDrop?.id !== effect.id) return undefined;
		return effectDrop.side === "before"
			? "inset 2px 0 0 0 var(--primary)"
			: "inset -2px 0 0 0 var(--primary)";
	}
</script>

{#snippet effectIcon(kind: GroupEffectKind, className: string)}
	{#if kind === "outline"}
		<SquareDashed class={className} />
	{:else if kind === "drop-shadow"}
		<Layers2 class={className} />
	{:else if kind === "gradient"}
		<Rainbow class={className} />
	{:else if kind === "offset-scale"}
		<Move class={className} />
	{:else if kind === "corner-pin"}
		<Frame class={className} />
	{:else if kind === "flat-to-isometric"}
		<Box class={className} />
	{:else if kind === "convolution-matrix"}
		<Grid3x3 class={className} />
	{:else if kind === "invert-colors"}
		<SunMoon class={className} />
	{:else if kind === "desaturate"}
		<DropletOff class={className} />
	{:else if kind === "hsv"}
		<SlidersHorizontal class={className} />
	{:else if kind === "brightness-contrast"}
		<SunMedium class={className} />
	{:else if kind === "color-curves"}
		<Spline class={className} />
	{:else if kind === "luma"}
		<Sun class={className} />
	{:else if kind === "palettize"}
		<SwatchBook class={className} />
	{:else if kind === "posterize"}
		<StairsArrowUpRight class={className} />
	{:else if kind === "gradient-map"}
		<Blend class={className} />
	{:else if kind === "color-replace"}
		<Replace class={className} />
	{:else if kind === "dither"}
		<Grid2x2 class={className} />
	{:else if kind === "grayscale"}
		<Contrast class={className} />
	{:else if kind === "color-blindness"}
		<Eye class={className} />
	{:else if kind === "index-map"}
		<Map class={className} />
	{:else if kind === "gaussian-blur"}
		<WavesHorizontal class={className} />
	{:else if kind === "pixelize"}
		<Blocks class={className} />
	{:else if kind === "custom-shader"}
		<CodeXml class={className} />
	{:else}
		<Sparkles class={className} />
	{/if}
{/snippet}

{#snippet groupEffects()}
	<div class="flex h-full min-w-0 items-center gap-1.5 px-2">
		{#each layer.effects ?? [] as effect (effect.id)}
			<div
				class={cn(
					"flex h-8 max-w-56 shrink-0 items-center rounded-md border bg-background shadow-sm",
					!effect.enabled && "opacity-45",
				)}
				role="group"
				aria-label={`${GROUP_EFFECT_LABELS[effect.kind]} effect block`}
				style:box-shadow={effectDropShadow(effect)}
				ondragover={(event) => effectDragOver(event, effect.id)}
				ondrop={(event) => finishEffectDrag(event, effect.id)}
			>
				<span
					class="flex h-full cursor-grab items-center pl-1.5 pr-0.5 text-muted-foreground/70"
					title="Drag to reorder effects"
					role="button"
					tabindex="-1"
					aria-label={`Reorder ${GROUP_EFFECT_LABELS[effect.kind]}`}
					draggable="true"
					ondragstart={(event) => beginEffectDrag(event, effect.id)}
					ondragend={endEffectDrag}
				>
					<GripVertical class="size-3" />
				</span>
				<button
					type="button"
					class="flex h-full min-w-0 items-center gap-1 rounded-sm px-1 text-[0.625rem] font-medium outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
					title={`${GROUP_EFFECT_LABELS[effect.kind]} · ${groupEffectSummary(effect)}. Click to customize.`}
					onclick={() => onEditEffect?.(layer.id, effect.id)}
				>
					{@render effectIcon(effect.kind, "size-3 shrink-0 text-primary")}
					<span class="truncate">{GROUP_EFFECT_LABELS[effect.kind]}</span>
				</button>
				<Button
					variant="ghost"
					size="icon-xs"
					class="size-6 shrink-0 text-muted-foreground"
					title={effect.enabled ? `Disable ${GROUP_EFFECT_LABELS[effect.kind]}` : `Enable ${GROUP_EFFECT_LABELS[effect.kind]}`}
					aria-label={effect.enabled ? `Disable ${GROUP_EFFECT_LABELS[effect.kind]}` : `Enable ${GROUP_EFFECT_LABELS[effect.kind]}`}
					aria-pressed={effect.enabled}
					onclick={() => editor.toggleGroupEffect(layer.id, effect.id)}
				>
					{#if effect.enabled}
						<Eye class="size-3" />
					{:else}
						<EyeOff class="size-3" />
					{/if}
				</Button>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						class="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
						aria-label={`${GROUP_EFFECT_LABELS[effect.kind]} options`}
						title="Effect actions"
					>
						<Ellipsis class="size-3.5" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content class="w-44" align="start">
						<DropdownMenu.Item
							onSelect={() => onEditEffect?.(layer.id, effect.id)}
						>
							<Pencil class="size-3.5" />
							Edit effect…
						</DropdownMenu.Item>
						<DropdownMenu.Item
							disabled={!effect.enabled}
							onSelect={() => editor.bakeGroupEffect(layer.id, effect.id)}
						>
							<Flame class="size-3.5" />
							Bake effect
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Item
							class="text-destructive"
							onSelect={() => editor.removeGroupEffect(layer.id, effect.id)}
						>
							<Trash2 class="size-3.5" />
							Remove effect
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>
		{/each}

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				aria-label="Add group effect"
				title="Add group effect"
			>
				<FunnelPlus class="size-4" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-44" align="start">
				<DropdownMenu.Label>Add effect block</DropdownMenu.Label>
				{#each effectSections as category (category.id)}
					<DropdownMenu.Sub>
						<DropdownMenu.SubTrigger>
							{#if category.id === "procedural"}
								<Sparkles class="size-3.5 text-muted-foreground" />
							{:else if category.id === "transform"}
								<Move class="size-3.5 text-muted-foreground" />
							{:else if category.id === "blur"}
								<Droplets class="size-3.5 text-muted-foreground" />
							{:else}
								<Palette class="size-3.5 text-muted-foreground" />
							{/if}
							{category.label}
						</DropdownMenu.SubTrigger>
						<DropdownMenu.SubContent class="w-44">
							{#each category.effects as option (option.id)}
								<DropdownMenu.Item onSelect={() => addEffect(option.id)}>
									{@render effectIcon(option.id, "size-3.5 text-muted-foreground")}
									{option.label}
								</DropdownMenu.Item>
							{/each}
						</DropdownMenu.SubContent>
					</DropdownMenu.Sub>
				{/each}
				{#if ungroupedEffects.length > 0}
					<DropdownMenu.Separator />
					{#each ungroupedEffects as option (option.id)}
						<DropdownMenu.Item onSelect={() => addEffect(option.id)}>
							{@render effectIcon(option.id, "size-3.5 text-muted-foreground")}
							{option.label}
						</DropdownMenu.Item>
					{/each}
				{/if}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
{/snippet}

{#snippet indentGuides()}
	{#if indentLevels.length > 0}
		<span class="pointer-events-none absolute inset-0" aria-hidden="true">
			{#each indentLevels as level (level)}
				<span
					class="absolute inset-y-2.5 w-px rounded-full bg-muted-foreground/30"
					style:left={`${(10 + level * LAYER_INDENT) * uiScale}px`}
				></span>
			{/each}
		</span>
	{/if}
{/snippet}

{#if isGroup}
	<tr
		class={cn(sourceDim && "opacity-40")}
		ondragover={handleDragOver}
		ondrop={handleDrop}
	>
		<th
			scope="row"
			class={cn(
				"sticky left-0 z-10 h-14 w-[var(--layer-col-width)] min-w-[var(--layer-col-width)] max-w-[var(--layer-col-width)] border-b border-r p-0 text-left align-middle",
				!layer.color && headerClass,
			)}
			style:background={headerBackground}
			style:box-shadow={dropShadow}
			draggable="true"
			ondragstart={(event) => onDragStart?.(event)}
			ondragend={() => onDragEnd?.()}
			onclick={handleHeaderClick}
			ondblclick={handleHeaderDoubleClick}
			oncontextmenu={handleHeaderContextMenu}
		>
			<div
				class="relative flex h-14 items-center gap-1"
				style:padding-left={`${(4 + depth * LAYER_INDENT) * uiScale}px`}
			>
				{@render indentGuides()}
				<Button
					variant="ghost"
					size="icon-xs"
					class="size-7 shrink-0 text-muted-foreground"
					title={layer.collapsed ? "Expand group" : "Collapse group"}
					aria-label={layer.collapsed ? "Expand group" : "Collapse group"}
					data-layer-control
					onclick={() => editor.toggleGroupCollapsed(layer.id)}
				>
					{#if layer.collapsed}
						<ChevronRight class="size-3.5" />
					{:else}
						<ChevronDown class="size-3.5" />
					{/if}
				</Button>
				<Button
					variant="ghost"
					size="icon-xs"
					class={cn(
						"size-7 shrink-0",
						layer.visible ? "text-foreground" : "text-muted-foreground",
					)}
					title={isAudio
						? layer.visible
							? `Mute ${layer.name}`
							: `Unmute ${layer.name}`
						: layer.visible
							? `Hide ${layer.name}`
							: `Show ${layer.name}`}
					aria-label={isAudio
						? layer.visible
							? `Mute ${layer.name}`
							: `Unmute ${layer.name}`
						: layer.visible
							? `Hide ${layer.name}`
							: `Show ${layer.name}`}
					aria-pressed={isAudio ? layer.visible : undefined}
					data-layer-control
					onclick={() => editor.toggleLayerVisibility(layer.id)}
				>
					{#if layer.visible}
						<Eye class="size-3.5" />
					{:else}
						<EyeOff class="size-3.5" />
					{/if}
				</Button>

				<Button
					variant="ghost"
					size="icon-xs"
					class={cn(
						"size-7 shrink-0",
						layer.locked ? "text-foreground" : "text-muted-foreground",
					)}
					title={layer.locked ? "Unlock group" : "Lock group"}
					aria-label={layer.locked ? "Unlock group" : "Lock group"}
					aria-pressed={layer.locked}
					data-layer-control
					onclick={() => editor.toggleLayerLock(layer.id)}
				>
					{#if layer.locked}
						<Lock class="size-3.5" />
					{:else}
						<LockOpen class="size-3.5" />
					{/if}
				</Button>

				<div class="min-w-0 flex-1 pr-2">
					<span class="block truncate text-xs font-medium">
						{layer.name}
					</span>
					<span class="block truncate text-[0.625rem] text-muted-foreground">
						{subtitle()}
					</span>
				</div>
			</div>
		</th>
		<td
			colspan={editor.doc.frames.length + 2}
			class="h-14 overflow-hidden border-b p-0"
			style:background={layer.color ? layerTint(layer.color, 9) : undefined}
		>
			{@render groupEffects()}
		</td>
	</tr>
{:else}
	<tr
		class={cn(sourceDim && "opacity-40")}
		ondragover={handleDragOver}
		ondrop={handleDrop}
	>
		<th
			scope="row"
			class={cn(
				"sticky left-0 z-10 h-14 w-[var(--layer-col-width)] min-w-[var(--layer-col-width)] max-w-[var(--layer-col-width)] border-b border-r p-0 text-left align-middle",
				!layer.color && headerClass,
			)}
			style:background={headerBackground}
			style:box-shadow={dropShadow}
			draggable="true"
			ondragstart={(event) => onDragStart?.(event)}
			ondragend={() => onDragEnd?.()}
			onclick={handleHeaderClick}
			ondblclick={handleHeaderDoubleClick}
			oncontextmenu={handleHeaderContextMenu}
		>
			<div
				class="relative flex h-14 items-center gap-1 pr-2"
				style:padding-left={`${(4 + depth * LAYER_INDENT) * uiScale}px`}
			>
				{@render indentGuides()}

				<Button
					variant="ghost"
					size="icon-xs"
					class={cn(
						"size-7 shrink-0",
						layer.visible ? "text-foreground" : "text-muted-foreground",
					)}
					title={isAudio
						? layer.visible
							? `Mute ${layer.name}`
							: `Unmute ${layer.name}`
						: layer.visible
							? `Hide ${layer.name}`
							: `Show ${layer.name}`}
					aria-label={isAudio
						? layer.visible
							? `Mute ${layer.name}`
							: `Unmute ${layer.name}`
						: layer.visible
							? `Hide ${layer.name}`
							: `Show ${layer.name}`}
					aria-pressed={isAudio ? layer.visible : undefined}
					data-layer-control
					onclick={() => editor.toggleLayerVisibility(layer.id)}
				>
					{#if layer.visible}
						<Eye class="size-3.5" />
					{:else}
						<EyeOff class="size-3.5" />
					{/if}
				</Button>

				<Button
					variant="ghost"
					size="icon-xs"
					class={cn(
						"size-7 shrink-0",
						layer.locked ? "text-foreground" : "text-muted-foreground",
					)}
					title={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
					aria-label={layer.locked
						? `Unlock ${layer.name}`
						: `Lock ${layer.name}`}
					aria-pressed={layer.locked}
					data-layer-control
					onclick={() => editor.toggleLayerLock(layer.id)}
				>
					{#if layer.locked}
						<Lock class="size-3.5" />
					{:else}
						<LockOpen class="size-3.5" />
					{/if}
				</Button>

				{#if !isGroup && !isAudio}
					<Button
						variant="ghost"
						size="icon-xs"
						class={cn(
							"size-7 shrink-0",
							layer.continuous ? "text-foreground" : "text-muted-foreground",
						)}
						title={layer.continuous
							? `Stop linking new cels on ${layer.name}`
							: `Link new cels on ${layer.name}`}
						aria-label={layer.continuous
							? `Unlink new cels on ${layer.name}`
							: `Link new cels on ${layer.name}`}
						aria-pressed={layer.continuous === true}
						data-layer-control
						onclick={() => editor.toggleLayerContinuous(layer.id)}
					>
						{#if layer.continuous}
							<Link2 class="size-3.5" />
						{:else}
							<Link2Off class="size-3.5" />
						{/if}
					</Button>
				{/if}

				{#if layer.clipping}
					<Scissors
						class="size-3.5 shrink-0 text-primary"
						aria-label="Clips to layer below"
					/>
				{/if}

				<div class="min-w-0 flex-1">
					<span class="flex min-w-0 items-center gap-1">
						<span class="truncate text-xs font-medium">{layer.name}</span>
					</span>
					<span class="block truncate text-[0.625rem] text-muted-foreground">
						{subtitle()}
					</span>
				</div>
			</div>
		</th>

		{#if isAudio}
			{#if firstFrame > 0}
				<td
					colspan={firstFrame}
					class="h-14 border-b"
					style:background={layer.color ? layerTint(layer.color, 9) : undefined}
				></td>
			{/if}
			<td
				colspan={visibleFrameSpan}
				class="relative h-14 border-b border-r p-0"
				style:background={layer.color ? layerTint(layer.color, 9) : undefined}
				oncontextmenu={(event) => onLayerContextMenu(event, layer)}
			>
				{#if layer.audio}
					<AudioVisualizer
						{layer}
						{firstFrame}
						lastFrame={Math.max(firstFrame, lastFrame)}
					/>
				{:else}
					<div class="absolute inset-0 flex items-center justify-center gap-2 px-2">
						<button
							type="button"
							class="flex h-9 max-w-full items-center gap-1.5 rounded-md border border-dashed border-border bg-background/70 px-3 text-xs font-medium text-muted-foreground outline-none transition-colors hover:border-primary/50 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
							title="Import audio file"
							aria-label={`Import audio file into ${layer.name}`}
							disabled={audioBusy}
							onclick={pickAudioFile}
						>
							<BellPlus class="size-4 shrink-0 text-primary" />
							<span class="truncate">
								{audioBusy ? "Reading audio…" : "Import audio file"}
							</span>
						</button>
						<input
							bind:this={audioInput}
							type="file"
							accept={AUDIO_IMPORT_ACCEPT}
							class="hidden"
							aria-label={`Choose audio file for ${layer.name}`}
							onchange={handleAudioInput}
						/>
					</div>
				{/if}
			</td>
		{:else}
			{#if firstFrame > 0}
				<td
					colspan={firstFrame}
					class="h-14 border-b"
					style:background={layer.color ? layerTint(layer.color, 9) : undefined}
				></td>
			{/if}

			{#each visibleFrames as frame, offset (frame.id)}
				{@const index = firstFrame + offset}
				{@const activeFrame = index === editor.activeFrame}
				{@const activeCel = activeRow && activeFrame}
				{@const selectedFrame = editor.isFrameSelected(index)}
				{@const selectedCel = selectedRow || selectedFrame}
				{@const cel = layer.cels[index] ?? null}
				{@const celProps = editor.getCelProps(layer.id, index)}
				{@const celLink = editor.getCelLinkInfo(layer.id, index)}
				{@const linkedLeft = editor.isCelLinkedTo(layer.id, index, -1)}
				{@const linkedRight = editor.isCelLinkedTo(layer.id, index, 1)}

				<td
					class={cn(
						"relative h-14 w-14 min-w-14 border-b border-r",
						selectedCel && "bg-primary/15",
					)}
					style:background={cellBackground(selectedCel)}
					onpointerenter={() => onCelPointerEnter(layer.id, index)}
				>
					{#if linkedLeft}
						<span
							class="pointer-events-none absolute left-0 top-1/2 h-0.5 w-2 -translate-y-1/2 rounded-full bg-blue-500"
							style:background={celLink?.color ?? undefined}
							aria-hidden="true"
						></span>
					{/if}
					{#if linkedRight}
						<span
							class="pointer-events-none absolute right-0 top-1/2 h-0.5 w-2 -translate-y-1/2 rounded-full bg-blue-500"
							style:background={celLink?.color ?? undefined}
							aria-hidden="true"
						></span>
					{/if}

					<div class="absolute inset-0 flex items-center justify-center">
						<button
							type="button"
							class={cn(
								"checkerboard relative size-11 select-none overflow-hidden rounded-md transition-colors",
								activeCel
									? "border-2 border-primary"
									: "border border-border/60 hover:border-muted-foreground/40",
							)}
							onpointerdown={(event) => onCelPointerDown(event, layer.id, index)}
							onclick={(event) => {
								// Mouse selection happens on pointerdown so dragging a block
								// works; keep keyboard activation working.
								if (event.detail === 0) editor.selectCel(layer.id, index);
							}}
							ondblclick={() => onCelDoubleClick?.(layer.id, index)}
							oncontextmenu={(event) => onCelContextMenu(event, layer.id, index)}
							aria-label={`${layer.name}, frame ${index + 1}`}
							aria-pressed={activeCel}
							title={`${layer.name} · frame ${index + 1}${editor.tagsAtFrame(index).length ? ` · ${editor.tagsAtFrame(index).map((tag) => tag.name).join(", ")}` : ""} · ${Math.round(editor.frameDurationAt(index))} ms${cel && (cel.x !== 0 || cel.y !== 0 || cel.width !== editor.doc.width || cel.height !== editor.doc.height) ? ` · offset ${cel.x}, ${cel.y} · ${cel.width}×${cel.height}` : ""}${celLink ? ` · linked with frame${celLink.members.length === 2 ? "" : "s"} ${celLink.members.map((member) => member + 1).join(", ")}` : ""}`}
						>
							<CelThumb {layer} frame={index} />
						</button>
					</div>

					{#if celLink}
						<span
							class="pointer-events-none absolute right-0 top-0 z-10 flex size-4 items-center justify-center rounded-bl border border-border bg-background/90 shadow-sm"
							style:color={celLink.color}
							title={`Linked with frames ${celLink.members.map((member) => member + 1).join(", ")}`}
						>
							<Link2 class="size-3" aria-label="Linked cel" />
						</span>
					{/if}
					{#if celProps?.opacity !== undefined}
						<span
							class="pointer-events-none absolute bottom-0 left-0 z-10 flex size-4 items-center justify-center rounded border bg-background/90 shadow-sm"
						>
							<Opacity
								class="size-3 text-primary"
								aria-label="Custom cel opacity"
							/>
						</span>
					{/if}
					{#if celProps?.zIndex !== undefined}
						<span
							class="pointer-events-none absolute bottom-0 right-0 z-10 flex size-4 items-center justify-center rounded border bg-background/90 shadow-sm"
						>
							<LetterZ
								class="size-3 text-primary"
								aria-label="Custom cel z-index"
							/>
						</span>
					{/if}
				</td>
			{/each}
		{/if}

		{#if trailingFrames > 0}
			<td
				colspan={trailingFrames}
				class="h-14 border-b"
				style:background={layer.color ? layerTint(layer.color, 9) : undefined}
			></td>
		{/if}

		<td
			class="h-14 w-10 min-w-10 border-b"
			style:background={layer.color ? layerTint(layer.color, 9) : undefined}
		></td>
		<td
			class="h-14 border-b"
			style:background={layer.color ? layerTint(layer.color, 9) : undefined}
		></td>
	</tr>
{/if}
