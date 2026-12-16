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
		TileHexOrientation,
		TileShape,
	} from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let wasOpen = false;
	let selectedTilesetId = $state("");
	let tilesetName = $state("");
	let tileWidth = $state(16);
	let tileHeight = $state(16);
	let tileShape = $state<TileShape>("square");
	let tileHex = $state<TileHexOrientation>("pointy");
	let error = $state("");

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
			selectedTilesetId = editor.activeTileset?.id ?? tilesets[0]?.id ?? "";
			error = "";
			syncFields();
		}
		wasOpen = open;
	});

	$effect(() => {
		selectedTilesetId;
		if (!open) return;
		syncFields();
	});

	function syncFields(): void {
		const tileset =
			tilesets.find((entry) => entry.id === selectedTilesetId) ?? null;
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
		syncFields();
	}

	function duplicateTileset(): void {
		if (!selectedTileset) return;
		const clone = editor.duplicateTileset(selectedTileset.id);
		if (clone) {
			selectedTilesetId = clone.id;
			syncFields();
		}
	}

	function deleteTileset(): void {
		if (!selectedTileset) return;
		if (usedByLayers > 0) {
			error = "This tileset is used by a tilemap layer and cannot be deleted.";
			return;
		}
		if (tilesets.length <= 1) {
			error = "Keep at least one tileset in the project.";
			return;
		}
		if (editor.deleteTileset(selectedTileset.id)) {
			selectedTilesetId = tilesets[0]?.id ?? "";
			syncFields();
			error = "";
		}
	}

	function applyTileset(): void {
		if (!selectedTileset) return;
		error = "";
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
		syncFields();
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>Tileset properties</Dialog.Title>
			<Dialog.Description>
				Manage the tilesets used by tilemap layers, their tile geometry, and
				tile imports and exports.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-3 md:grid-cols-[13rem_1fr]">
			<div class="grid content-start gap-1">
				<div class="flex items-center justify-between px-1 pb-1">
					<span class="text-[0.625rem] font-medium uppercase tracking-wide text-muted-foreground">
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
						<span class="text-[0.625rem] text-muted-foreground">
							{tileset.tileWidth}×{tileset.tileHeight} · {tileset.tiles.length} tiles
							{#if placed > 0}
								· {placed} placed
							{/if}
						</span>
					</button>
				{/each}
				{#if tilesets.length === 0}
					<div class="rounded-md border border-dashed px-2 py-3 text-center text-[0.625rem] text-muted-foreground">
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
						<Label for="tileset-properties-name">Name</Label>
						<Input id="tileset-properties-name" bind:value={tilesetName} maxlength={60} />
					</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid gap-1.5">
							<Label for="tileset-properties-width">Tile width</Label>
							<Input
								id="tileset-properties-width"
								type="number"
								min={1}
								max={2048}
								bind:value={tileWidth}
							/>
						</div>
						<div class="grid gap-1.5">
							<Label for="tileset-properties-height">Tile height</Label>
							<Input
								id="tileset-properties-height"
								type="number"
								min={1}
								max={2048}
								bind:value={tileHeight}
							/>
						</div>
					</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid gap-1.5">
							<Label for="tileset-properties-shape">Shape</Label>
							<select
								id="tileset-properties-shape"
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
								<Label for="tileset-properties-hex">Orientation</Label>
								<select
									id="tileset-properties-hex"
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
					<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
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
					{#if error}
						<p class="text-[0.6875rem] text-destructive">{error}</p>
					{/if}
					<p class="text-[0.625rem] text-muted-foreground">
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

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Close</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
