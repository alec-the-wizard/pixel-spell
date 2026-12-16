<script lang="ts">
	import Download from "@lucide/svelte/icons/download";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { scalePixelsNearest } from "$lib/editor/canvas.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { fileBase } from "$lib/editor/file.js";
	import { drawPixels } from "$lib/editor/render.js";
	import {
		buildGodotTileset,
		buildTilemapJson,
		composeTilesetSheet,
	} from "$lib/editor/tilemap.js";
	import { cn } from "$lib/utils.js";

	type ExportFormat = "png" | "godot" | "json";

	let { open = $bindable(false) } = $props();

	const FORMATS: { id: ExportFormat; label: string; hint: string }[] = [
		{ id: "png", label: "PNG tileset", hint: "One image with every tile in a grid." },
		{
			id: "godot",
			label: "Godot .tres",
			hint: "TileSet resource referencing an exported PNG atlas.",
		},
		{
			id: "json",
			label: "Tilemap JSON",
			hint: "Every tilemap layer, grid, and tileset property as JSON.",
		},
	];

	let format = $state<ExportFormat>("png");
	let tilesetId = $state("");
	let columns = $state(8);
	let gap = $state(0);
	let scale = $state(1);
	let downloadPng = $state(true);
	let material = $state(false);
	let error = $state("");
	let wasOpen = false;

	let tilesets = $derived(editor.doc.tilesets ?? []);
	let tileset = $derived(
		tilesets.find((entry) => entry.id === tilesetId) ?? tilesets[0] ?? null,
	);

	$effect(() => {
		if (open && !wasOpen) {
			format = editor.tilesetExportFormat;
			tilesetId = editor.activeTileset?.id ?? tilesets[0]?.id ?? "";
			columns = Math.min(8, Math.max(1, tileset?.tiles.length ?? 8));
			gap = 0;
			scale = 1;
			downloadPng = true;
			error = "";
		}
		wasOpen = open;
	});

	function downloadBlob(fileName: string, blob: Blob): void {
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = fileName;
		link.rel = "noopener";
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}

	function downloadText(fileName: string, text: string, mime: string): void {
		downloadBlob(fileName, new Blob([text], { type: mime }));
	}

	async function exportPng(): Promise<void> {
		if (!tileset) {
			error = "There is no tileset to export.";
			return;
		}
		material = true;
		error = "";
		try {
			const sheet = composeTilesetSheet(tileset, columns, gap);
			const factor = Math.max(1, Math.min(8, Math.round(scale) || 1));
			const pixels =
				factor === 1
					? sheet.pixels
					: scalePixelsNearest(
							sheet.pixels,
							sheet.width,
							sheet.height,
							sheet.width * factor,
							sheet.height * factor,
						);
			const canvas = document.createElement("canvas");
			canvas.width = sheet.width * factor;
			canvas.height = sheet.height * factor;
			drawPixels(canvas, pixels, canvas.width, canvas.height);
			const blob = await new Promise<Blob | null>((resolve) =>
				canvas.toBlob(resolve, "image/png"),
			);
			if (!blob) throw new Error("PNG encoding failed");
			const base = fileBase(tileset.name);
			if (format !== "godot" || downloadPng) {
				downloadBlob(`${base}.png`, blob);
			}
			if (format === "godot") {
				downloadText(
					`${base}.tres`,
					buildGodotTileset(tileset, `res://${base}.png`, columns, gap),
					"text/plain",
				);
			}
			open = false;
		} catch {
			error = "The tileset could not be exported.";
		} finally {
			material = false;
		}
	}

	async function runExport(): Promise<void> {
		if (format === "json") {
			material = true;
			try {
				downloadText(
					`${fileBase(editor.name)}.tilemap.json`,
					buildTilemapJson(editor.doc),
					"application/json",
				);
				open = false;
			} catch {
				error = "The tilemap could not be exported.";
			} finally {
				material = false;
			}
			return;
		}
		await exportPng();
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Export tileset</Dialog.Title>
			<Dialog.Description>
				Write the tileset as a PNG atlas, a Godot TileSet resource, or a JSON
				tilemap snapshot.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-4">
			<div class="grid gap-1.5">
				<Label>Format</Label>
				<div class="grid gap-1.5">
					{#each FORMATS as entry (entry.id)}
						<button
							type="button"
							class={cn(
								"grid gap-0.5 rounded-lg border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
								format === entry.id
									? "border-primary bg-primary/10"
									: "hover:bg-accent",
							)}
							onclick={() => (format = entry.id)}
							aria-pressed={format === entry.id}
						>
							<span class="text-xs font-medium">{entry.label}</span>
							<span class="text-[0.625rem] text-muted-foreground">{entry.hint}</span>
						</button>
					{/each}
				</div>
			</div>

			{#if format !== "json"}
				<div class="grid gap-1.5">
					<Label for="tileset-export-target">Tileset</Label>
					<select
						id="tileset-export-target"
						class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
						bind:value={tilesetId}
					>
						{#each tilesets as entry (entry.id)}
							<option value={entry.id}>{entry.name}</option>
						{/each}
					</select>
					{#if tileset}
						<p class="text-[0.625rem] text-muted-foreground">
							{tileset.tiles.length} tiles · {tileset.tileWidth}×{tileset.tileHeight} ·
							{tileset.shape}
						</p>
					{/if}
				</div>

				<div class="grid grid-cols-3 gap-3">
					<div class="grid gap-1.5">
						<Label for="tileset-export-columns">Columns</Label>
						<Input
							id="tileset-export-columns"
							type="number"
							min={1}
							max={256}
							bind:value={columns}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="tileset-export-gap">Gap</Label>
						<Input
							id="tileset-export-gap"
							type="number"
							min={0}
							max={64}
							bind:value={gap}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="tileset-export-scale">Scale</Label>
						<Input
							id="tileset-export-scale"
							type="number"
							min={1}
							max={8}
							bind:value={scale}
						/>
					</div>
				</div>

				{#if format === "godot"}
					<label class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs">
						<span>Download the PNG atlas too</span>
						<Switch bind:checked={downloadPng} aria-label="Download PNG atlas" />
					</label>
				{/if}
			{:else}
				<p class="rounded-lg border bg-muted/30 px-3 py-2 text-[0.6875rem] leading-relaxed text-muted-foreground">
					The JSON includes every tileset and every tilemap layer frame, with
					tile indices, transforms, probabilities, and peering bits. It is
					written for engine import scripts.
				</p>
			{/if}

			{#if error}
				<p class="text-[0.6875rem] text-destructive">{error}</p>
			{/if}
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button onclick={() => void runExport()} disabled={material || (format !== "json" && !tileset)}>
				<Download class="size-4" />
				{format === "json" ? "Export JSON" : format === "godot" ? "Export .tres" : "Export PNG"}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
