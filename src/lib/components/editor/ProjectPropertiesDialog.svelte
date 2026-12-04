<script lang="ts">
	import Copy from "@lucide/svelte/icons/copy";
	import Download from "@lucide/svelte/icons/download";
	import Plus from "@lucide/svelte/icons/plus";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import Upload from "@lucide/svelte/icons/upload";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { fileBase } from "$lib/editor/file.js";
	import {
		TILE_HEX_ORIENTATIONS,
		TILE_SHAPES,
		tilesetUsage,
	} from "$lib/editor/tilemap.js";
	import type {
		ColorMode,
		TileHexOrientation,
		TileShape,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let tab = $state<"general" | "tilesets">("general");
	let wasOpen = false;

	let name = $state("");
	let width = $state(32);
	let height = $state(32);
	let fps = $state(12);
	let colorMode = $state<ColorMode>("rgba");

	let selectedTilesetId = $state("");
	let tilesetName = $state("");
	let tileWidth = $state(16);
	let tileHeight = $state(16);
	let tileShape = $state<TileShape>("square");
	let tileHex = $state<TileHexOrientation>("pointy");
	let geometryError = $state("");

	let tilesets = $derived(editor.doc.tilesets ?? []);
	let selectedTileset = $derived(
		tilesets.find((tileset) => tileset.id === selectedTilesetId) ?? tilesets[0] ?? null,
	);
	let usage = $derived(tilesetUsage(editor.doc));
	let usedByLayers = $derived(
		editor.doc.layers.filter(
			(layer) => layer.tilesetId === selectedTileset?.id,
		).length,
	);

	$effect(() => {
		if (open && !wasOpen) {
			tab = "general";
			name = editor.name;
			width = editor.doc.width;
			height = editor.doc.height;
			fps = editor.doc.fps;
			colorMode = editor.colorMode;
			selectedTilesetId = editor.activeTileset?.id ?? tilesets[0]?.id ?? "";
			syncTilesetFields();
		}
		wasOpen = open;
	});

	$effect(() => {
		// Keep the geometry controls in sync when selection changes.
		selectedTilesetId;
		if (!open) return;
		syncTilesetFields();
	});

	function syncTilesetFields(): void {
		const tileset = tilesets.find((entry) => entry.id === selectedTilesetId) ?? null;
		if (!tileset) {
			tilesetName = "";
			tileWidth = 16;
			tileHeight = 16;
			tileShape = "square";
			tileHex = "pointy";
			return;
		}
		tilesetName = tileset.name;
		tileWidth = tileset.tileWidth;
		tileHeight = tileset.tileHeight;
		tileShape = tileset.shape;
		tileHex = tileset.hexOrientation ?? "pointy";
	}

	function applyGeneral(): void {
		const trimmed = name.trim();
		if (trimmed && trimmed !== editor.name) editor.renameProject(trimmed);
		if (Number.isFinite(fps) && Math.round(fps) !== editor.doc.fps) {
			editor.setFps(fps);
		}
		if (
			Number.isFinite(width) &&
			Number.isFinite(height) &&
			(Math.round(width) !== editor.doc.width ||
				Math.round(height) !== editor.doc.height)
		) {
			editor.resizeCanvas(width, height, 0.5, 0.5);
		}
		if (colorMode !== editor.colorMode) editor.setColorMode(colorMode);
		open = false;
	}

	function chooseTileset(id: string): void {
		selectedTilesetId = id;
		editor.setActiveTileset(id);
	}

	function addTileset(): void {
		const tileset = editor.addTileset(
			`Tileset ${tilesets.length + 1}`,
			tileWidth || 16,
			tileHeight || 16,
			"square",
		);
		selectedTilesetId = tileset.id;
		editor.setActiveTileset(tileset.id);
		syncTilesetFields();
	}

	function duplicateTileset(): void {
		if (!selectedTileset) return;
		const clone = editor.duplicateTileset(selectedTileset.id);
		if (clone) {
			selectedTilesetId = clone.id;
			syncTilesetFields();
		}
	}

	function deleteTileset(): void {
		if (!selectedTileset) return;
		if (usedByLayers > 0) {
			geometryError = "This tileset is used by a tilemap layer and cannot be deleted.";
			return;
		}
		if (tilesets.length <= 1) {
			geometryError = "Keep at least one tileset in the project.";
			return;
		}
		if (editor.deleteTileset(selectedTileset.id)) {
			selectedTilesetId = tilesets[0]?.id ?? "";
			syncTilesetFields();
			geometryError = "";
		}
	}

	function applyTileset(): void {
		if (!selectedTileset) return;
		geometryError = "";
		const trimmed = tilesetName.trim();
		if (trimmed && trimmed !== selectedTileset.name) {
			editor.renameTileset(selectedTileset.id, trimmed);
		}
		editor.setTilesetGeometry(
			selectedTileset.id,
			tileWidth,
			tileHeight,
			tileShape,
			tileHex,
		);
		syncTilesetFields();
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>Project properties</Dialog.Title>
			<Dialog.Description>
				Project-wide settings and the tilesets used by tilemap layers.
			</Dialog.Description>
		</Dialog.Header>

		<div class="mb-4 flex gap-1 rounded-lg border p-1">
			<button
				type="button"
				class={cn(
					"flex-1 rounded-md px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
					tab === "general" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
				)}
				onclick={() => (tab = "general")}
			>
				General
			</button>
			<button
				type="button"
				class={cn(
					"flex-1 rounded-md px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
					tab === "tilesets" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent",
				)}
				onclick={() => (tab = "tilesets")}
			>
				Tilesets
				<span class="ml-1 font-mono text-[10px] opacity-70">{tilesets.length}</span>
			</button>
		</div>

		{#if tab === "general"}
			<div class="grid gap-4">
				<div class="grid gap-1.5">
					<Label for="project-properties-name">Project name</Label>
					<Input id="project-properties-name" bind:value={name} maxlength={60} />
				</div>
				<div class="grid grid-cols-2 gap-3">
					<div class="grid gap-1.5">
						<Label for="project-properties-width">Canvas width</Label>
						<Input
							id="project-properties-width"
							type="number"
							min={1}
							max={2048}
							bind:value={width}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="project-properties-height">Canvas height</Label>
						<Input
							id="project-properties-height"
							type="number"
							min={1}
							max={2048}
							bind:value={height}
						/>
					</div>
				</div>
				<p class="-mt-2 text-[10px] text-muted-foreground">
					Changing the canvas size crops or extends every layer around the
					center, like Resize Canvas.
				</p>
				<div class="grid grid-cols-2 gap-3">
					<div class="grid gap-1.5">
						<Label for="project-properties-fps">Frames per second</Label>
						<Input
							id="project-properties-fps"
							type="number"
							min={1}
							max={60}
							bind:value={fps}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="project-properties-mode">Color mode</Label>
						<select
							id="project-properties-mode"
							class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={colorMode}
						>
							<option value="rgba">RGBA</option>
							<option value="indexed">Indexed</option>
						</select>
					</div>
				</div>
			</div>
		{:else}
			<div class="grid gap-3 md:grid-cols-[13rem_1fr]">
				<div class="grid content-start gap-1">
					<div class="flex items-center justify-between px-1 pb-1">
						<span class="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
							Project tilesets
						</span>
						<Button
							variant="ghost"
							size="icon-xs"
							class="text-muted-foreground"
							onclick={addTileset}
							title="New tileset"
							aria-label="New tileset"
						>
							<Plus class="size-3.5" />
						</Button>
					</div>
					{#each tilesets as tileset (tileset.id)}
						{@const counts = usage.get(tileset.id)}
						{@const placed = counts
							? [...counts.values()].reduce((sum, value) => sum + value, 0)
							: 0}
						<button
							type="button"
							class={cn(
								"grid gap-0.5 rounded-md border px-2 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
								selectedTileset?.id === tileset.id
									? "border-primary bg-primary/10"
									: "border-transparent hover:bg-accent",
							)}
							onclick={() => chooseTileset(tileset.id)}
							aria-pressed={selectedTileset?.id === tileset.id}
						>
							<span class="truncate text-xs font-medium">{tileset.name}</span>
							<span class="text-[10px] text-muted-foreground">
								{tileset.tileWidth}×{tileset.tileHeight} · {tileset.tiles.length} tiles
								{#if placed > 0}
									· {placed} placed
								{/if}
							</span>
						</button>
					{/each}
					{#if tilesets.length === 0}
						<div class="rounded-md border border-dashed px-2 py-3 text-center text-[10px] text-muted-foreground">
							No tilesets. Create one to start a tilemap.
						</div>
					{/if}
				</div>

				{#if selectedTileset}
					<div class="grid content-start gap-3 rounded-lg border p-3">
						<div class="flex gap-1">
							<Button
								variant="outline"
								size="sm"
								onclick={duplicateTileset}
								title="Duplicate this tileset"
							>
								<Copy class="size-3.5" />
								Duplicate
							</Button>
							<Button
								variant="outline"
								size="sm"
								onclick={deleteTileset}
								disabled={usedByLayers > 0 || tilesets.length <= 1}
								title={usedByLayers > 0 ? "Used by a tilemap layer" : "Delete this tileset"}
							>
								<Trash2 class="size-3.5" />
								Delete
							</Button>
						</div>

						<div class="grid gap-1.5">
							<Label for="project-tileset-name">Name</Label>
							<Input id="project-tileset-name" bind:value={tilesetName} maxlength={60} />
						</div>
						<div class="grid grid-cols-2 gap-3">
							<div class="grid gap-1.5">
								<Label for="project-tileset-width">Tile width</Label>
								<Input
									id="project-tileset-width"
									type="number"
									min={1}
									max={2048}
									bind:value={tileWidth}
								/>
							</div>
							<div class="grid gap-1.5">
								<Label for="project-tileset-height">Tile height</Label>
								<Input
									id="project-tileset-height"
									type="number"
									min={1}
									max={2048}
									bind:value={tileHeight}
								/>
							</div>
						</div>
						<div class="grid grid-cols-2 gap-3">
							<div class="grid gap-1.5">
								<Label for="project-tileset-shape">Shape</Label>
								<select
									id="project-tileset-shape"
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
									<Label for="project-tileset-hex">Orientation</Label>
									<select
										id="project-tileset-hex"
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
						<p class="text-[10px] leading-relaxed text-muted-foreground">
							Changing the tile size scales every tile image and re-grids the
							tilemap layers that use this tileset. Tile indices are kept.
						</p>
						<div class="flex flex-wrap gap-1">
							<Button
								variant="outline"
								size="sm"
								onclick={() => (editor.tilesetImportOpen = true)}
							>
								<Upload class="size-3.5" />
								Import tiles…
							</Button>
							<Button
								variant="outline"
								size="sm"
								onclick={() => (editor.tilesetExportOpen = true)}
							>
								<Download class="size-3.5" />
								Export…
							</Button>
							<Button variant="secondary" size="sm" onclick={applyTileset}>
								Apply tileset
							</Button>
						</div>
						{#if geometryError}
							<p class="text-[11px] text-destructive">{geometryError}</p>
						{/if}
						<p class="text-[10px] text-muted-foreground">
							{usedByLayers} tilemap {usedByLayers === 1 ? "layer uses" : "layers use"}
							this tileset · {selectedTileset.tiles.length} tiles ·
							{fileBase(selectedTileset.name)}.png
						</p>
					</div>
				{:else}
					<div class="grid place-items-center rounded-lg border border-dashed p-6 text-center">
						<div class="grid gap-2">
							<p class="text-sm font-medium">Create a tileset</p>
							<p class="text-xs text-muted-foreground">
								Tilesets hold equally sized tile images. A tilemap layer paints
								these tiles into a grid.
							</p>
							<Button size="sm" onclick={addTileset}>
								<Plus class="size-4" />
								New tileset
							</Button>
						</div>
					</div>
				{/if}
			</div>
		{/if}

		<Dialog.Footer>
			{#if tab === "general"}
				<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
				<Button onclick={applyGeneral}>Apply</Button>
			{:else}
				<Button variant="outline" onclick={() => (open = false)}>Close</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
