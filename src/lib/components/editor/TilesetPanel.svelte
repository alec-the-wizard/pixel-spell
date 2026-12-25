<script lang="ts">
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Copy from "@lucide/svelte/icons/copy";
	import Download from "@lucide/svelte/icons/download";
	import FileJson from "@lucide/svelte/icons/file-json";
	import FlipHorizontal2 from "@lucide/svelte/icons/flip-horizontal-2";
	import FlipVertical2 from "@lucide/svelte/icons/flip-vertical-2";
	import LayoutGrid from "@lucide/svelte/icons/layout-grid";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import RotateCw from "@lucide/svelte/icons/rotate-cw";
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import Upload from "@lucide/svelte/icons/upload";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import * as Tooltip from "$lib/components/ui/tooltip/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		TILE_DIRECTION_LABELS,
		flipTileTransform,
		rotateTileTransform,
	} from "$lib/editor/tilemap.js";
	import { TOOL_BY_ID } from "$lib/editor/tools.js";
	import type { ToolId } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";
	import TileThumb from "./TileThumb.svelte";
	import ToolIcon from "./ToolIcon.svelte";

	const LEFT_SLOT_COLOR = "var(--primary)";
	const RIGHT_SLOT_COLOR = "#f97316";

	const TILE_TOOLS: ToolId[] = ["tile-pencil", "tile-eraser", "tile-picker"];

	let {
		orientation = "vertical",
	}: { orientation?: "vertical" | "horizontal" } = $props();
	let horizontal = $derived(orientation === "horizontal");

	let tileset = $derived(editor.activeTileset);
	let layer = $derived(editor.activeTilemapLayer);
	let usage = $derived(editor.activeTilesetUsage);
	let selectedSet = $derived(new Set(editor.tileSelection));
	let hasTilemap = $derived(!!editor.doc.layers.some((item) => item.isTilemap));
	let removableTiles = $derived(
		tileset
			? editor.tileSelection.filter(
					(index) => index >= 0 && index < tileset.tiles.length,
				)
			: [],
	);
	let canDeleteTile = $derived(
		!!tileset && tileset.tiles.length - removableTiles.length >= 1,
	);

	$effect(() => {
		// Keep the workspace tile selection valid when the active layer changes
		// to a different tileset (or a different project is activated).
		const active = editor.activeTileset;
		if (!active) return;
		if (editor.activeTilesetId !== active.id) editor.activeTilesetId = active.id;
		const valid = editor.tileSelection.filter(
			(index) => index >= 0 && index < active.tiles.length,
		);
		if (valid.length === 0) {
			editor.tileSelection = [0];
		} else if (
			valid.length !== editor.tileSelection.length ||
			valid.some((value, index) => value !== editor.tileSelection[index])
		) {
			editor.tileSelection = valid;
		}
	});

	function chooseTileTool(tool: ToolId, button: 0 | 2 = 0): void {
		if (editor.doubleToolEnabled) {
			if (button === 2) editor.setRightTool(tool);
			else editor.setLeftTool(tool);
			return;
		}
		editor.setTool(tool);
	}

	function slotStyle(tool: ToolId): string {
		if (!editor.doubleToolEnabled) return "";
		const styles: string[] = [];
		if (editor.leftTool === tool) styles.push(`box-shadow: inset 0 0 0 1px ${LEFT_SLOT_COLOR};`);
		if (editor.rightTool === tool) styles.push(`box-shadow: inset 0 0 0 1px ${RIGHT_SLOT_COLOR};`);
		return styles.join(" ");
	}

	function chooseTileset(id: string): void {
		if (!id) return;
		if (layer) editor.setLayerTileset(layer.id, id);
		else editor.setActiveTileset(id);
	}

	function selectTile(index: number, event: MouseEvent): void {
		const additive = event.shiftKey || event.ctrlKey || event.metaKey;
		editor.selectTile(index, additive ? "toggle" : "replace");
	}

	function openTileProperties(index: number): void {
		editor.selectTile(index, "replace");
		editor.tilePropertiesOpen = true;
	}

	function duplicateTile(): void {
		if (!tileset) return;
		const index = editor.tileSelection[0] ?? 0;
		editor.duplicateTile(tileset.id, index);
	}

	function deleteSelectedTiles(): void {
		if (!tileset || !canDeleteTile) return;
		if (editor.deleteTiles(tileset.id, removableTiles) > 0) {
			editor.tilePropertiesOpen = false;
		}
	}

	function tileTitle(index: number): string {
		const tile = tileset?.tiles[index];
		const parts = [`Tile ${index}`];
		const count = usage.get(index) ?? 0;
		if (count > 0) parts.push(`${count} placed`);
		if (tile?.peering) {
			const directions = TILE_DIRECTION_LABELS.filter(
				(_label, direction) => (tile.peering ?? 0) & (1 << direction),
			);
			if (directions.length > 0) parts.push(`connects ${directions.join(" ")}`);
		}
		if ((tile?.probability ?? 1) !== 1) {
			parts.push(`weight ${tile?.probability ?? 1}`);
		}
		return parts.join(" · ");
	}
</script>

{#snippet footerBar()}
	<div class="flex shrink-0 items-center gap-1 border-t px-2 py-1.5">
		<span class="truncate text-[0.625rem] text-muted-foreground">
			{editor.tileSelection.length} selected
			{#if editor.tileSelection.length > 1}
				· random weighted
			{/if}
		</span>
		<Button
			variant="ghost"
			size="icon-xs"
			class="ml-auto text-muted-foreground"
			onclick={duplicateTile}
			title="Duplicate selected tile"
			aria-label="Duplicate selected tile"
		>
			<Copy class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={deleteSelectedTiles}
			disabled={!canDeleteTile}
			title={canDeleteTile
				? "Delete selected tile"
				: "At least one tile must remain"}
			aria-label="Delete selected tile"
		>
			<Trash2 class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="text-muted-foreground"
			onclick={() => (editor.tilePropertiesOpen = true)}
			title="Selected tile properties (probability and peering bits)"
			aria-label="Selected tile properties"
		>
			<Settings2 class="size-3.5" />
		</Button>
	</div>
{/snippet}

<section class="flex min-h-0 flex-1 flex-col">
	<header class="flex h-11 shrink-0 items-center gap-2 border-b px-3">
		<div class="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
			<LayoutGrid class="size-4" />
		</div>
		<div class="min-w-0 flex-1">
			<div class="flex items-center gap-1.5">
				<span class="truncate text-xs font-medium">Tileset</span>
				{#if tileset}
					<span class="truncate font-mono text-[0.625rem] text-muted-foreground">
						{tileset.tileWidth}×{tileset.tileHeight}
					</span>
				{/if}
			</div>
			<p class="truncate text-[0.625rem] text-muted-foreground">
				{layer ? `${layer.name} · ${layer.tilePlaceOnly ? "Place-only" : "Tilemap"}` : hasTilemap ? "Select a tilemap layer" : "No tilemap layers yet"}
			</p>
		</div>
		<Button
			variant="ghost"
			size="icon-xs"
			class="shrink-0 text-muted-foreground"
			onclick={() => (editor.tilesetPropertiesOpen = true)}
			title="Tileset properties"
			aria-label="Tileset properties"
		>
			<Settings2 class="size-3.5" />
		</Button>
		<Button
			variant="ghost"
			size="icon-xs"
			class="shrink-0 text-muted-foreground"
			onclick={() => editor.setShowTileset(false)}
			title="Hide Tileset panel"
			aria-label="Hide Tileset panel"
		>
			<ChevronDown class="size-3.5" />
		</Button>
	</header>

	{#if !tileset}
		<div class="grid flex-1 place-items-center p-6 text-center">
			<div class="grid gap-2">
				<p class="text-sm font-medium">No tileset yet</p>
				<p class="text-xs text-muted-foreground">
					Create a tilemap layer to start placing tiles, or import a tileset
					from the tileset properties dialog.
				</p>
				<Button size="sm" onclick={() => editor.addTilemap()}>
					<LayoutGrid class="size-4" />
					New tilemap layer
				</Button>
			</div>
		</div>
	{:else}
		<div
			class={cn(
				"flex min-h-0 flex-1",
				horizontal ? "flex-row" : "flex-col",
			)}
		>
			<div
				class={cn(
					horizontal
						? "flex w-72 shrink-0 flex-col overflow-y-auto border-r"
						: "contents",
				)}
			>
			<div class="flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-1.5">
				{#if editor.doc.tilesets && editor.doc.tilesets.length > 1}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger
							class="flex h-7 max-w-[11rem] items-center gap-1 rounded-md border px-2 text-[0.6875rem] outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
							title="Choose the tileset used by this tilemap layer"
						>
							<span class="truncate">{tileset.name}</span>
							<ChevronDown class="size-3 shrink-0 text-muted-foreground" />
						</DropdownMenu.Trigger>
						<DropdownMenu.Content class="max-h-72 w-52 overflow-y-auto" align="start">
							<DropdownMenu.Label>Tilesets</DropdownMenu.Label>
							<DropdownMenu.RadioGroup
								value={tileset.id}
								onValueChange={chooseTileset}
							>
								{#each editor.doc.tilesets ?? [] as entry (entry.id)}
									<DropdownMenu.RadioItem value={entry.id} closeOnSelect>
										<span class="truncate">{entry.name}</span>
									</DropdownMenu.RadioItem>
								{/each}
							</DropdownMenu.RadioGroup>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => (editor.tilesetPropertiesOpen = true)}>
								<Settings2 class="size-4" />
								Manage tilesets…
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				{:else}
					<span class="max-w-[10rem] truncate rounded-md border px-2 py-1 text-[0.6875rem]">
						{tileset.name}
					</span>
				{/if}
				<span class="ml-auto font-mono text-[0.625rem] tabular-nums text-muted-foreground">
					{tileset.tiles.length} tiles
				</span>
			</div>

			<div class="flex shrink-0 flex-wrap items-center gap-0.5 border-b px-2 py-1.5">
				{#each TILE_TOOLS as tool (tool)}
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									variant={editor.tool === tool ? "secondary" : "ghost"}
									size="icon-xs"
									class="text-muted-foreground"
									style={slotStyle(tool)}
									onclick={() => chooseTileTool(tool)}
									oncontextmenu={(event) => {
										if (!editor.doubleToolEnabled) return;
										event.preventDefault();
										chooseTileTool(tool, 2);
									}}
									aria-label={TOOL_BY_ID[tool].label}
									aria-pressed={editor.tool === tool}
								>
									<ToolIcon {tool} class="size-3.5" />
								</Button>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="bottom" sideOffset={6} class="px-2 py-1 text-xs">
							{TOOL_BY_ID[tool].label}
							{#if editor.doubleToolEnabled}
								<span class="text-muted-foreground"> · right-click for the orange slot</span>
							{/if}
						</Tooltip.Content>
					</Tooltip.Root>
				{/each}

				<span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>

				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground"
								onclick={() =>
									editor.setTileTransform(
										rotateTileTransform(editor.tileTransform, -1),
									)}
								aria-label="Rotate tile left"
							>
								<RotateCcw class="size-3.5" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6} class="px-2 py-1 text-xs">
						Rotate new tiles left
					</Tooltip.Content>
				</Tooltip.Root>
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground"
								onclick={() =>
									editor.setTileTransform(
										rotateTileTransform(editor.tileTransform, 1),
									)}
								aria-label="Rotate tile right"
							>
								<RotateCw class="size-3.5" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6} class="px-2 py-1 text-xs">
						Rotate new tiles right
					</Tooltip.Content>
				</Tooltip.Root>
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground"
								onclick={() => editor.toggleTileFlip("horizontal")}
								aria-label="Flip tiles horizontally"
							>
								<FlipHorizontal2 class="size-3.5" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6} class="px-2 py-1 text-xs">
						Flip new tiles horizontally
					</Tooltip.Content>
				</Tooltip.Root>
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground"
								onclick={() => editor.toggleTileFlip("vertical")}
								aria-label="Flip tiles vertically"
							>
								<FlipVertical2 class="size-3.5" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6} class="px-2 py-1 text-xs">
						Flip new tiles vertically
					</Tooltip.Content>
				</Tooltip.Root>
			</div>

			<div class="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-1.5">
				<label class="flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
					<Switch
						checked={editor.tileAutotile}
						onCheckedChange={(checked) => (editor.tileAutotile = checked)}
						aria-label="Autotiling"
					/>
					Autotiling
				</label>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger
						class="flex h-7 items-center gap-1 rounded-md px-1.5 text-[0.6875rem] text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
					>
						<Upload class="size-3.5" />
						Import / export
						<ChevronDown class="size-3" />
					</DropdownMenu.Trigger>
					<DropdownMenu.Content class="w-56" align="end">
						<DropdownMenu.Item onSelect={() => (editor.tilesetImportOpen = true)}>
							<Upload class="size-4" />
							Import tileset…
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onSelect={() => {
								editor.tilesetExportFormat = "png";
								editor.tilesetExportOpen = true;
							}}
						>
							<Download class="size-4" />
							Export tileset PNG…
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onSelect={() => {
								editor.tilesetExportFormat = "godot";
								editor.tilesetExportOpen = true;
							}}
						>
							<Download class="size-4" />
							Export Godot TileSet…
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onSelect={() => {
								editor.tilesetExportFormat = "json";
								editor.tilesetExportOpen = true;
							}}
						>
							<FileJson class="size-4" />
							Export tilemap JSON…
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => (editor.tilesetPropertiesOpen = true)}>
							<Settings2 class="size-4" />
							Manage tilesets…
						</DropdownMenu.Item>
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</div>

			{#if !layer}
				<div class="shrink-0 border-b bg-muted/30 px-3 py-2 text-[0.625rem] leading-relaxed text-muted-foreground">
					Select a tilemap layer to paint. Tile tools only work on tilemap
					layers; pixel layers keep the normal tools.
				</div>
			{:else if layer.tilePlaceOnly}
				<div class="shrink-0 border-b bg-muted/30 px-3 py-2 text-[0.625rem] leading-relaxed text-muted-foreground">
					Place-only mode: this layer uses its own grid size and shape and
					cannot edit the tileset.
				</div>
			{/if}

			{#if horizontal}
				{@render footerBar()}
			{/if}
			</div>

			<div
				class={cn(
					"min-h-0 overflow-auto p-2",
					horizontal ? "min-w-0 flex-1" : "flex-1",
				)}
			>
				<div
					class="grid gap-1"
					style:grid-template-columns="repeat(auto-fill, minmax(42px, 1fr))"
				>
					{#each tileset.tiles as tile, index (index)}
						{@const selected = selectedSet.has(index)}
						{@const count = usage.get(index) ?? 0}
						<button
							type="button"
							class={cn(
								"alpha-checker relative aspect-square overflow-hidden rounded-md border outline-none transition-shadow hover:ring-2 hover:ring-primary/40 focus-visible:ring-2 focus-visible:ring-ring",
								selected
									? "border-primary ring-2 ring-primary/70"
									: "border-border",
							)}
							onclick={(event) => selectTile(index, event)}
							ondblclick={() => openTileProperties(index)}
							oncontextmenu={(event) => {
								event.preventDefault();
								editor.selectTile(index, "replace");
								editor.tilePropertiesOpen = true;
							}}
							title={tileTitle(index)}
							aria-label={tileTitle(index)}
							aria-pressed={selected}
						>
							<TileThumb
								pixels={tile.pixels}
								width={tileset.tileWidth}
								height={tileset.tileHeight}
								revision={editor.revision}
								class="absolute inset-0 h-full w-full object-contain"
							/>
							{#if (tile.peering ?? 0) !== 0}
								<span
									class="pointer-events-none absolute left-0.5 top-0.5 size-1.5 rounded-full bg-primary"
									title="Has autotile peering bits"
									aria-hidden="true"
								></span>
							{/if}
							{#if count > 0}
								<span
									class="pointer-events-none absolute bottom-0 right-0 rounded-tl bg-background/85 px-1 font-mono text-[0.5rem] tabular-nums text-muted-foreground"
								>
									{count}
								</span>
							{/if}
						</button>
					{/each}
				</div>
			</div>

			{#if !horizontal}
				{@render footerBar()}
			{/if}
		</div>
	{/if}
</section>
