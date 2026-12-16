<script lang="ts">
	import Upload from "@lucide/svelte/icons/upload";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		TILE_HEX_ORIENTATIONS,
		TILE_SHAPES,
		sliceTilesetImage,
	} from "$lib/editor/tilemap.js";
	import type { TileHexOrientation, TileShape } from "$lib/editor/types.js";

	let { open = $bindable(false) } = $props();

	let targetId = $state("new");
	let name = $state("Imported tileset");
	let tileWidth = $state(16);
	let tileHeight = $state(16);
	let shape = $state<TileShape>("square");
	let hexOrientation = $state<TileHexOrientation>("pointy");
	let source = $state<{
		pixels: Uint32Array;
		width: number;
		height: number;
		fileName: string;
	} | null>(null);
	let error = $state("");
	let importing = $state(false);
	let input = $state<HTMLInputElement | undefined>();
	let wasOpen = false;

	let existing = $derived(editor.doc.tilesets ?? []);
	let target = $derived(
		targetId === "new"
			? null
			: existing.find((tileset) => tileset.id === targetId) ?? null,
	);
	let effectiveWidth = $derived(
		target ? target.tileWidth : Math.max(1, Math.round(tileWidth) || 1),
	);
	let effectiveHeight = $derived(
		target ? target.tileHeight : Math.max(1, Math.round(tileHeight) || 1),
	);
	let columns = $derived(
		source ? Math.floor(source.width / effectiveWidth) : 0,
	);
	let rows = $derived(source ? Math.floor(source.height / effectiveHeight) : 0);
	let tileCount = $derived(Math.max(0, columns * rows));

	$effect(() => {
		if (open && !wasOpen) {
			source = null;
			error = "";
			targetId = existing[0]?.id ?? "new";
			name = "Imported tileset";
			const active = editor.activeTileset;
			tileWidth = active?.tileWidth ?? 16;
			tileHeight = active?.tileHeight ?? 16;
			shape = active?.shape ?? "square";
			hexOrientation = active?.hexOrientation ?? "pointy";
		}
		wasOpen = open;
	});

	async function readFile(file: File): Promise<void> {
		error = "";
		try {
			let bitmap: ImageBitmap | null = null;
			try {
				if (typeof createImageBitmap === "function") {
					bitmap = await createImageBitmap(file);
				}
			} catch {
				// Fall through to the <img> decoder for formats like SVG.
			}
			let sourceImage: CanvasImageSource;
			let width = 0;
			let height = 0;
			if (bitmap) {
				sourceImage = bitmap;
				width = bitmap.width;
				height = bitmap.height;
			} else {
				const url = URL.createObjectURL(file);
				try {
					const image = new Image();
					image.decoding = "async";
					image.src = url;
					await image.decode();
					sourceImage = image;
					width = image.naturalWidth || image.width;
					height = image.naturalHeight || image.height;
				} finally {
					URL.revokeObjectURL(url);
				}
			}
			if (width <= 0 || height <= 0) throw new Error("Image has no size");
			const canvas = document.createElement("canvas");
			canvas.width = width;
			canvas.height = height;
			const context = canvas.getContext("2d", { willReadFrequently: true });
			if (!context) throw new Error("Canvas is not available");
			context.imageSmoothingEnabled = false;
			context.drawImage(sourceImage, 0, 0);
			const data = context.getImageData(0, 0, width, height);
			source = {
				pixels: new Uint32Array(data.data.buffer),
				width,
				height,
				fileName: file.name,
			};
			bitmap?.close();
		} catch {
			source = null;
			error = "That image could not be decoded.";
		}
	}

	async function onInput(event: Event): Promise<void> {
		const element = event.currentTarget as HTMLInputElement;
		const file = element.files?.[0];
		element.value = "";
		if (file) await readFile(file);
	}

	function importTiles(): void {
		if (!source) {
			error = "Choose an image first.";
			return;
		}
		if (tileCount <= 0) {
			error = "The image is smaller than one tile.";
			return;
		}
		importing = true;
		try {
			let tileset = target;
			if (!tileset) {
				tileset = editor.addTileset(
					name.trim() || "Imported tileset",
					effectiveWidth,
					effectiveHeight,
					shape,
					hexOrientation,
				);
				targetId = tileset.id;
			}
			const tiles = sliceTilesetImage(
				source.pixels,
				source.width,
				source.height,
				tileset.tileWidth,
				tileset.tileHeight,
				columns,
				rows,
			);
			editor.appendTiles(tileset.id, tiles);
			editor.activeTilesetId = tileset.id;
			editor.setTileTransform(0);
			editor.setShowTileset(true);
			open = false;
		} catch {
			error = "The tileset could not be imported.";
		} finally {
			importing = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Import tileset</Dialog.Title>
			<Dialog.Description>
				Slice an image into tiles and append them to a tileset. The image is
				read left-to-right, top-to-bottom.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-4">
			<div class="grid gap-1.5">
				<Label for="tileset-import-target">Destination</Label>
				<select
					id="tileset-import-target"
					class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
					bind:value={targetId}
				>
					<option value="new">New tileset</option>
					{#each existing as tileset (tileset.id)}
						<option value={tileset.id}>{tileset.name}</option>
					{/each}
				</select>
			</div>

			{#if !target}
				<div class="grid gap-3 rounded-lg border p-3">
					<div class="grid gap-1.5">
						<Label for="tileset-import-name">Name</Label>
						<Input id="tileset-import-name" bind:value={name} maxlength={60} />
					</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid gap-1.5">
							<Label for="tileset-import-width">Tile width</Label>
							<Input
								id="tileset-import-width"
								type="number"
								min={1}
								max={2048}
								bind:value={tileWidth}
							/>
						</div>
						<div class="grid gap-1.5">
							<Label for="tileset-import-height">Tile height</Label>
							<Input
								id="tileset-import-height"
								type="number"
								min={1}
								max={2048}
								bind:value={tileHeight}
							/>
						</div>
					</div>
					<div class="grid grid-cols-2 gap-3">
						<div class="grid gap-1.5">
							<Label for="tileset-import-shape">Shape</Label>
							<select
								id="tileset-import-shape"
								class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
								bind:value={shape}
							>
								{#each TILE_SHAPES as entry (entry.id)}
									<option value={entry.id}>{entry.label}</option>
								{/each}
							</select>
						</div>
						{#if shape === "hexagonal"}
							<div class="grid gap-1.5">
								<Label for="tileset-import-hex">Orientation</Label>
								<select
									id="tileset-import-hex"
									class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
									bind:value={hexOrientation}
								>
									{#each TILE_HEX_ORIENTATIONS as entry (entry.id)}
										<option value={entry.id}>{entry.label}</option>
									{/each}
								</select>
							</div>
						{/if}
					</div>
				</div>
			{:else}
				<p class="rounded-lg border bg-muted/30 px-3 py-2 text-[0.6875rem] text-muted-foreground">
					Appending to <span class="font-medium text-foreground">{target.name}</span>
					({target.tileWidth}×{target.tileHeight}, {target.shape}). The tileset's
					size and shape cannot change during an import.
				</p>
			{/if}

			<div class="grid gap-2">
				<Button variant="outline" onclick={() => input?.click()}>
					<Upload class="size-4" />
					Choose image…
				</Button>
				<input
					bind:this={input}
					type="file"
					accept="image/*"
					class="hidden"
					onchange={onInput}
				/>
				{#if source}
					<p class="text-[0.6875rem] text-muted-foreground">
						{source.fileName} · {source.width}×{source.height} · {columns} × {rows}
						tiles ({tileCount})
					</p>
				{/if}
				{#if error}
					<p class="text-[0.6875rem] text-destructive">{error}</p>
				{/if}
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button
				onclick={importTiles}
				disabled={importing || !source || tileCount <= 0}
			>
				Import {tileCount > 0 ? `${tileCount} tiles` : "tiles"}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
