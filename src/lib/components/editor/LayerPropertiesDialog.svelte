<script lang="ts">
	import Ban from "@lucide/svelte/icons/ban";
	import BellPlus from "@lucide/svelte/icons/bell-plus";
	import Check from "@lucide/svelte/icons/check";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Scissors from "@lucide/svelte/icons/scissors";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import {
		AUDIO_IMPORT_ACCEPT,
		audioLayerGain,
		audioLayerPan,
		audioLayerSpeed,
		formatAudioDuration,
		isAudioLayer,
		loadAudioSource,
	} from "$lib/editor/audio.js";
	import { BLEND_MODE_LABELS, BLEND_MODES } from "$lib/editor/blend.js";
	import { isGroupLayer } from "$lib/editor/doc.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		TILE_HEX_ORIENTATIONS,
		TILE_SHAPES,
		isTilemapLayer,
	} from "$lib/editor/tilemap.js";
	import {
		LAYER_COLOR_PRESETS,
		layerColorName,
	} from "$lib/editor/layer-color.js";
	import type {
		AudioSource,
		BlendMode,
		TileHexOrientation,
		TileShape,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let name = $state("");
	let userData = $state("");
	let opacity = $state(100);
	let color = $state<string | null>(null);
	let blendMode = $state<BlendMode>("normal");
	let clipping = $state(false);
	let tileTilesetId = $state("");
	let tilePlaceOnly = $state(false);
	let tileWidth = $state(16);
	let tileHeight = $state(16);
	let tileShape = $state<TileShape>("square");
	let tileHex = $state<TileHexOrientation>("pointy");
	let audioSource = $state<AudioSource | null>(null);
	let audioDirty = $state(false);
	let audioStartFrame = $state(1);
	let audioGain = $state(100);
	let audioPan = $state(0);
	let audioSpeed = $state(1);
	let audioBusy = $state(false);
	let audioError = $state<string | null>(null);
	let audioInput = $state<HTMLInputElement | undefined>();
	let wasOpen = false;

	let layer = $derived(editor.activeLayer);
	let isGroup = $derived(isGroupLayer(editor.activeLayer));
	let isTilemap = $derived(isTilemapLayer(editor.activeLayer));
	let isAudio = $derived(isAudioLayer(editor.activeLayer));
	let tilesets = $derived(editor.doc.tilesets ?? []);

	let blendLabel = $derived(BLEND_MODE_LABELS[blendMode] ?? "Normal");

	$effect(() => {
		if (open && !wasOpen) {
			name = editor.activeLayer.name;
			userData = editor.activeLayer.userData ?? "";
			opacity = Math.round(editor.activeLayer.opacity * 100);
			color = editor.activeLayer.color ?? null;
			blendMode = editor.activeLayer.blendMode ?? "normal";
			clipping = editor.activeLayer.clipping === true;
			const active = editor.activeLayer;
			const tileset = active.tilesetId
				? tilesets.find((entry) => entry.id === active.tilesetId)
				: tilesets[0];
			tileTilesetId = tileset?.id ?? "";
			tilePlaceOnly = active.tilePlaceOnly === true;
			tileWidth = active.tileWidth ?? tileset?.tileWidth ?? 16;
			tileHeight = active.tileHeight ?? tileset?.tileHeight ?? 16;
			tileShape = active.tileShape ?? tileset?.shape ?? "square";
			tileHex = active.tileHexOrientation ?? tileset?.hexOrientation ?? "pointy";
			audioSource = active.audio ?? null;
			audioDirty = false;
			audioError = null;
			audioBusy = false;
			audioStartFrame =
				Math.max(
					0,
					Math.min(editor.frameCount - 1, Math.round(active.audioStartFrame ?? 0)),
				) + 1;
			audioGain = Math.round(audioLayerGain(active) * 100);
			audioPan = Math.round(audioLayerPan(active) * 100);
			audioSpeed = Math.round(audioLayerSpeed(active) * 100) / 100;
		}
		wasOpen = open;
	});

	function pickAudioFile(): void {
		audioInput?.click();
	}

	async function handleAudioInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		audioBusy = true;
		audioError = null;
		try {
			const bytes = new Uint8Array(await file.arrayBuffer());
			const source = await loadAudioSource(bytes, file.name, file.type);
			audioSource = source;
			audioDirty = true;
		} catch (error) {
			audioError =
				error instanceof Error
					? error.message
					: "This audio file could not be read.";
		} finally {
			audioBusy = false;
		}
	}

	function removeAudio(): void {
		audioSource = null;
		audioDirty = true;
		audioError = null;
	}

	function choose(next: string | null): void {
		color = next;
	}

	function apply(): void {
		const active = editor.activeLayer;
		const trimmed = name.trim();
		if (trimmed && trimmed !== active.name) {
			editor.renameLayer(active.id, trimmed);
		}
		editor.setLayerUserData(active.id, userData);
		if (!isAudio) {
			if (opacity !== Math.round(active.opacity * 100)) {
				editor.setLayerOpacity(active.id, opacity / 100);
			}
			editor.setLayerBlendMode(active.id, blendMode);
			if (clipping !== (active.clipping === true)) {
				editor.toggleLayerClipping(active.id);
			}
		}
		editor.setLayerColor(active.id, color);
		if (isTilemap) {
			if (tileTilesetId && tileTilesetId !== active.tilesetId) {
				editor.setLayerTileset(active.id, tileTilesetId);
			}
			const overrides = {
				tileWidth,
				tileHeight,
				shape: tileShape,
				hexOrientation: tileHex,
			};
			const changed =
				tilePlaceOnly !== (active.tilePlaceOnly === true) ||
				(tilePlaceOnly &&
					(tileWidth !== active.tileWidth ||
						tileHeight !== active.tileHeight ||
						tileShape !== active.tileShape ||
						tileHex !== (active.tileHexOrientation ?? "pointy")));
			if (changed) {
				editor.setTilemapPlaceOnly(active.id, tilePlaceOnly, overrides);
			}
		}
		if (isAudio) {
			const clampedFrame =
				Math.max(
					1,
					Math.min(editor.frameCount, Math.round(Number(audioStartFrame) || 1)),
				) - 1;
			const patch: {
				audio?: AudioSource | null;
				audioStartFrame?: number;
				audioGain?: number;
				audioPan?: number;
				audioSpeed?: number;
			} = {
				audioStartFrame: clampedFrame,
				audioGain: Math.max(0, Math.min(200, Number(audioGain) || 0)) / 100,
				audioPan: Math.max(-100, Math.min(100, Number(audioPan) || 0)) / 100,
				audioSpeed: Math.max(
					0.25,
					Math.min(4, Number(audioSpeed) || 1),
				),
			};
			if (audioDirty) patch.audio = audioSource;
			editor.updateAudioLayer(active.id, patch);
		}
		open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{isAudio ? "Audio layer properties" : isGroup ? "Group properties" : "Layer properties"}</Dialog.Title>
			<Dialog.Description>
				{#if isAudio}
					Set the name, audio file, starting frame, gain, pan, and speed for {layer.name}.
				{:else}
					Set the name, opacity, blend mode, and timeline identity color for {layer.name}.
				{/if}
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-4">
			<div class="grid gap-1.5">
				<Label for="layer-name">Name</Label>
				<Input
					id="layer-name"
					bind:value={name}
					maxlength={60}
					autocomplete="off"
				/>
			</div>

			<div class="grid gap-1.5">
				<Label for="layer-user-data">User data</Label>
				<Input
					id="layer-user-data"
					bind:value={userData}
					maxlength={500}
					placeholder="Optional metadata"
					autocomplete="off"
				/>
				<p class="text-[0.625rem] text-muted-foreground">
					Single-line metadata saved with this layer in project files.
				</p>
			</div>

			{#if isAudio}
				<div class="grid gap-3 rounded-lg border p-3">
					<div class="flex items-center justify-between gap-2">
						<Label for="layer-audio-file">Audio file</Label>
						<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
							{audioSource
								? formatAudioDuration(audioSource.duration)
								: "No sound set"}
						</span>
					</div>
					{#if audioSource}
						<div class="flex min-w-0 items-center gap-2 rounded-md border bg-muted/30 px-2.5 py-2">
							<BellPlus class="size-4 shrink-0 text-primary" />
							<div class="min-w-0">
								<div class="truncate text-xs font-medium">{audioSource.name}</div>
								<div class="font-mono text-[0.625rem] text-muted-foreground">
									{formatAudioDuration(audioSource.duration)}
									{#if audioSource.channels}
										· {audioSource.channels} ch
									{/if}
									{#if audioSource.sampleRate}
										· {(audioSource.sampleRate / 1000).toFixed(1)} kHz
									{/if}
								</div>
							</div>
						</div>
					{:else}
						<div class="flex items-center gap-2 rounded-md border border-dashed px-2.5 py-2 text-xs text-muted-foreground">
							<BellPlus class="size-4 shrink-0 text-muted-foreground" />
							No audio file selected. Choose a sound to enable this layer.
						</div>
					{/if}
					<div class="flex flex-wrap items-center gap-2">
						<Button
							variant="outline"
							size="sm"
							disabled={audioBusy}
							onclick={pickAudioFile}
						>
							<BellPlus class="size-3.5" />
							{audioBusy
								? "Reading audio…"
								: audioSource
									? "Replace audio…"
									: "Choose audio…"}
						</Button>
						{#if audioSource}
							<Button variant="ghost" size="sm" onclick={removeAudio}>
								Remove audio
							</Button>
						{/if}
					</div>
					<input
						bind:this={audioInput}
						id="layer-audio-file"
						type="file"
						accept={AUDIO_IMPORT_ACCEPT}
						class="hidden"
						aria-label="Audio file"
						onchange={handleAudioInput}
					/>
					{#if audioError}
						<p class="text-xs text-destructive">{audioError}</p>
					{/if}
				</div>

				<div class="grid grid-cols-2 gap-2">
					<div class="grid gap-1.5">
						<Label for="layer-audio-start-frame">Starting frame</Label>
						<Input
							id="layer-audio-start-frame"
							type="number"
							min={1}
							max={editor.frameCount}
							step={1}
							bind:value={audioStartFrame}
							class="tabular-nums"
						/>
					</div>
					<div class="grid content-start gap-1">
						<span class="text-xs font-medium">Timing</span>
						<p class="text-[0.625rem] leading-snug text-muted-foreground">
							{editor.frameCount} frames at {editor.doc.fps} fps
							({formatAudioDuration(editor.frameCount / Math.max(1, editor.doc.fps))}
							timeline). Frame 1 is the first frame.
						</p>
					</div>
				</div>

				<div class="grid gap-1.5">
					<div class="flex items-center justify-between">
						<Label for="layer-audio-gain">Gain</Label>
						<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
							{audioGain}%
						</span>
					</div>
					<Input
						id="layer-audio-gain"
						type="number"
						min={0}
						max={200}
						step={1}
						bind:value={audioGain}
						class="tabular-nums"
					/>
				</div>

				<div class="grid gap-1.5">
					<div class="flex items-center justify-between">
						<Label for="layer-audio-pan">Pan</Label>
						<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
							{audioPan > 0 ? `+${audioPan}` : audioPan}%
						</span>
					</div>
					<Input
						id="layer-audio-pan"
						type="number"
						min={-100}
						max={100}
						step={1}
						bind:value={audioPan}
						class="tabular-nums"
					/>
				</div>

				<div class="grid gap-1.5">
					<div class="flex items-center justify-between">
						<Label for="layer-audio-speed">Speed</Label>
						<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
							{Number(audioSpeed).toFixed(2)}×
						</span>
					</div>
					<Input
						id="layer-audio-speed"
						type="number"
						min={0.25}
						max={4}
						step={0.05}
						bind:value={audioSpeed}
						class="tabular-nums"
					/>
				</div>
			{/if}

			{#if !isAudio}
			<div class="grid gap-1.5">
				<div class="flex items-center justify-between">
					<Label for="layer-opacity">Opacity</Label>
					<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
						{opacity}%
					</span>
				</div>
				<Slider
					id="layer-opacity"
					type="single"
					min={0}
					max={100}
					step={1}
					bind:value={opacity}
				/>
			</div>

			<div class="grid grid-cols-2 gap-3">
				<div class="grid gap-1.5">
					<Label>Blend mode</Label>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger
							class="flex h-8 items-center justify-between gap-1 rounded-md border px-2 text-xs outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
						>
							<span class="truncate">{blendLabel}</span>
							<ChevronDown class="size-3.5 text-muted-foreground" />
						</DropdownMenu.Trigger>
						<DropdownMenu.Content class="max-h-72 w-44 overflow-y-auto">
							<DropdownMenu.Label>Blend mode</DropdownMenu.Label>
							<DropdownMenu.RadioGroup
								value={blendMode}
								onValueChange={(value) => (blendMode = value as BlendMode)}
							>
								{#each BLEND_MODES as mode (mode)}
									<DropdownMenu.RadioItem value={mode} closeOnSelect>
										{BLEND_MODE_LABELS[mode]}
									</DropdownMenu.RadioItem>
								{/each}
							</DropdownMenu.RadioGroup>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>

				<div class="grid content-between gap-1.5">
					<Label>Clipping</Label>
					<label
						class="flex h-8 cursor-pointer items-center gap-2 rounded-md text-xs text-muted-foreground"
						title="Clip this layer to the composited content below it"
					>
						<Scissors class="size-3.5" />
						Clip to below
						<Switch
							class="ml-auto"
							checked={clipping}
							onCheckedChange={(value) => (clipping = value)}
						/>
					</label>
				</div>
			</div>
			{/if}

			{#if isTilemap}
				<div class="grid gap-3 rounded-lg border p-3">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium">Tilemap</span>
						<span class="text-[0.625rem] text-muted-foreground">
							{layer.tilemaps?.length ?? 0} frames
						</span>
					</div>
					<div class="grid gap-1.5">
						<Label for="layer-tileset">Tileset</Label>
						<select
							id="layer-tileset"
							class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={tileTilesetId}
						>
							{#each tilesets as tileset (tileset.id)}
								<option value={tileset.id}>{tileset.name}</option>
							{/each}
						</select>
					</div>
					<label class="flex items-center justify-between gap-3 text-xs text-muted-foreground">
						<span>
							Place-only mode
							<span class="block text-[0.625rem]">Use a layer-specific grid size and shape.</span>
						</span>
						<Switch
							checked={tilePlaceOnly}
							onCheckedChange={(checked) => (tilePlaceOnly = checked)}
							aria-label="Place-only mode"
						/>
					</label>
					{#if tilePlaceOnly}
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1.5">
								<Label for="layer-tile-width">Tile width</Label>
								<Input
									id="layer-tile-width"
									type="number"
									min={1}
									max={2048}
									bind:value={tileWidth}
								/>
							</div>
							<div class="grid gap-1.5">
								<Label for="layer-tile-height">Tile height</Label>
								<Input
									id="layer-tile-height"
									type="number"
									min={1}
									max={2048}
									bind:value={tileHeight}
								/>
							</div>
						</div>
						<div class="grid grid-cols-2 gap-2">
							<div class="grid gap-1.5">
								<Label for="layer-tile-shape">Shape</Label>
								<select
									id="layer-tile-shape"
									class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
									bind:value={tileShape}
								>
									{#each TILE_SHAPES as entry (entry.id)}
										<option value={entry.id}>{entry.label}</option>
									{/each}
								</select>
							</div>
							{#if tileShape === "hexagonal"}
								<div class="grid gap-1.5">
									<Label for="layer-tile-hex">Orientation</Label>
									<select
										id="layer-tile-hex"
										class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
										bind:value={tileHex}
									>
										{#each TILE_HEX_ORIENTATIONS as entry (entry.id)}
											<option value={entry.id}>{entry.label}</option>
										{/each}
									</select>
								</div>
							{/if}
						</div>
					{/if}
				</div>
			{/if}

			<div class="grid gap-2">
				<div class="flex items-center justify-between">
					<Label>Color</Label>
					<span class="text-[0.625rem] text-muted-foreground">
						{color ? layerColorName(color) : "No color"}
					</span>
				</div>

				<div class="grid grid-cols-6 gap-1.5">
					{#each LAYER_COLOR_PRESETS as preset (preset.value)}
						<button
							type="button"
							class={cn(
								"flex aspect-square items-center justify-center rounded-md border border-black/10 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring dark:border-white/10",
								color === preset.value &&
									"ring-2 ring-ring ring-offset-2 ring-offset-background",
							)}
							style:background={preset.value}
							title={preset.name}
							aria-label={`${preset.name} layer color`}
							aria-pressed={color === preset.value}
							onclick={() => choose(preset.value)}
						>
							{#if color === preset.value}
								<Check class="size-3.5 text-black/70" />
							{/if}
						</button>
					{/each}
				</div>

				<div class="flex items-center gap-2">
					<Button
						variant="outline"
						size="sm"
						disabled={!color}
						onclick={() => choose(null)}
					>
						<Ban class="size-3.5" />
						No color
					</Button>
					<label
						class="ml-auto flex h-8 cursor-pointer items-center gap-2 rounded-md border px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
						title="Pick a custom layer color"
					>
						<input
							type="color"
							class="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
							value={color ?? "#8b8b8b"}
							aria-label="Custom layer color"
							onchange={(event) => choose(event.currentTarget.value)}
						/>
						Custom
					</label>
				</div>

				<p class="text-[0.625rem] text-muted-foreground">
					The color shades this {isGroup ? "group's" : "layer's"} header and
					timeline track. It is never exported.
				</p>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button onclick={apply} disabled={audioBusy}>Apply</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
