<script lang="ts">
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		TILE_DIRECTION_LABELS,
		detectTilePeering,
	} from "$lib/editor/tilemap.js";
	import { cn } from "$lib/utils.js";
	import TileThumb from "./TileThumb.svelte";

	let { open = $bindable(false) } = $props();

	let tileset = $derived(editor.activeTileset);
	let tileIndex = $derived(
		Math.max(0, Math.min(editor.tileSelection[0] ?? 0, (tileset?.tiles.length ?? 1) - 1)),
	);
	let tile = $derived(tileset?.tiles[tileIndex] ?? null);
	let probability = $state(1);
	let peering = $state(0);
	let wasOpen = false;
	let lastKey = "";

	$effect(() => {
		const key = `${open}:${tileset?.id ?? ""}:${tileIndex}`;
		if (open && (!wasOpen || key !== lastKey)) {
			probability = tile?.probability ?? 1;
			peering = tile?.peering ?? 0;
			lastKey = key;
		}
		wasOpen = open;
	});

	function commit(): void {
		editor.updateTileProperties(tileIndex, {
			probability,
			peering,
		});
	}

	function toggleBit(direction: number): void {
		peering ^= 1 << direction;
		commit();
	}

	function clearBits(): void {
		peering = 0;
		commit();
	}

	function detect(): void {
		if (!tileset) return;
		peering = detectTilePeering(tileset, tileIndex);
		commit();
	}

	function removeTile(): void {
		if (!tileset) return;
		if (editor.deleteTiles(tileset.id, [tileIndex]) > 0) open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Tile properties</Dialog.Title>
			<Dialog.Description>
				Set the random placement weight and autotiling peering bits for tile
				{tileIndex}.
			</Dialog.Description>
		</Dialog.Header>

		{#if !tileset || !tile}
			<p class="text-xs text-muted-foreground">No tile is selected.</p>
		{:else}
			<div class="grid gap-4">
				<div class="flex items-center gap-3 rounded-lg border p-3">
					<div class="alpha-checker grid size-16 place-items-center overflow-hidden rounded-md border">
						<TileThumb
							pixels={tile.pixels}
							width={tileset.tileWidth}
							height={tileset.tileHeight}
							revision={editor.revision}
							class="h-full w-full object-contain"
						/>
					</div>
					<div class="min-w-0 flex-1 text-xs">
						<p class="font-medium">{tileset.name} · tile {tileIndex}</p>
						<p class="text-muted-foreground">
							{tileset.tileWidth}×{tileset.tileHeight} · {tileset.shape}
							{#if tileset.hexOrientation}
								({tileset.hexOrientation})
							{/if}
						</p>
						<p class="mt-1 font-mono text-[0.625rem] text-muted-foreground">
							{editor.activeTilesetUsage.get(tileIndex) ?? 0} placed
						</p>
					</div>
				</div>

				<div class="grid gap-1.5">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium">Placement weight</span>
						<span class="font-mono text-[0.625rem] tabular-nums text-muted-foreground">
							{probability.toFixed(2)}
						</span>
					</div>
					<Slider
						type="single"
						min={0}
						max={10}
						step={0.05}
						bind:value={probability}
						onValueChange={commit}
					/>
					<p class="text-[0.625rem] text-muted-foreground">
						Used when several tiles are selected and the tile pencil picks one
						at random. Zero disables the tile.
					</p>
				</div>

				<div class="grid gap-2">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium">Autotile peering bits</span>
						<div class="flex gap-1">
							<Button variant="outline" size="sm" onclick={detect}>
								Detect edges
							</Button>
							<Button variant="ghost" size="sm" onclick={clearBits}>
								Clear
							</Button>
						</div>
					</div>
					<div class="grid grid-cols-4 gap-1.5">
						{#each TILE_DIRECTION_LABELS as label, direction (label)}
							<button
								type="button"
								class={cn(
									"flex h-9 items-center justify-center gap-1 rounded-md border text-[0.6875rem] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
									(peering & (1 << direction)) !== 0
										? "border-primary bg-primary/15 text-foreground"
										: "text-muted-foreground hover:bg-accent",
								)}
								onclick={() => toggleBit(direction)}
								aria-pressed={(peering & (1 << direction)) !== 0}
								title={`Connect toward ${label}`}
							>
								{label}
							</button>
						{/each}
					</div>
					<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
						A bit means the tile connects to that neighbor. With autotiling
						enabled, drawing picks the tile whose bits match the surrounding
						placed tiles.
					</p>
				</div>
			</div>
		{/if}

		<Dialog.Footer>
			<Button
				variant="outline"
				size="sm"
				class="mr-auto text-destructive hover:text-destructive"
				onclick={removeTile}
				disabled={!tile || (tileset?.tiles.length ?? 0) <= 1}
				title={!tile || (tileset?.tiles.length ?? 0) <= 1
					? "A tileset must keep at least one tile"
					: "Delete this tile and clear the cells that use it"}
			>
				<Trash2 class="size-3.5" />
				Delete tile
			</Button>
			<Button variant="outline" onclick={() => (open = false)}>Close</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
