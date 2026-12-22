<script lang="ts">
	import Brush from "@lucide/svelte/icons/brush";
	import Eraser from "@lucide/svelte/icons/eraser";
	import PaintBucket from "@lucide/svelte/icons/paint-bucket";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import X from "@lucide/svelte/icons/x";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		cloneTexture3d,
		createSolidTexture3d,
		stampTextureAtUV,
	} from "$lib/editor/mesh3d.js";
	import { drawScaled } from "$lib/editor/render.js";
	import {
		resolveObject3d,
		type Texture3D,
	} from "$lib/editor/scene3d.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	let wasOpen = false;
	let lastKey = "";
	let draft = $state<Texture3D | null>(null);
	let originalPixels = $state<Uint32Array | null>(null);
	let dirty = $state(false);
	let tool = $state<"pencil" | "eraser">("pencil");
	let brushSize = $state(1);
	let previewCanvas = $state<HTMLCanvasElement | null>(null);
	let painting = $state(false);
	let lastPoint: { x: number; y: number } | null = null;
	let baseHadTexture = $state(false);
	let targetLabel = $state("Material texture");

	function resolveTargetTexture(): Texture3D | null {
		const target = editor.textureEditorTarget;
		if (!target) return null;
		const layer = editor.doc.layers.find((item) => item.id === target.layerId);
		if (!layer?.scene3d) return null;
		const object = layer.scene3d.objects.find((entry) => entry.id === target.objectId);
		if (!object) return null;
		const resolved = resolveObject3d(layer.scene3d, object, editor.activeFrame);
		if (target.surfaceIndex === null) return resolved.material?.albedoTexture ?? null;
		return resolved.surfaces?.[target.surfaceIndex]?.material.albedoTexture ?? null;
	}

	function initFromTarget(): void {
		const target = editor.textureEditorTarget;
		const layer = target
			? editor.doc.layers.find((item) => item.id === target.layerId)
			: null;
		const object = target
			? layer?.scene3d?.objects.find((entry) => entry.id === target.objectId)
			: null;
		if (!target || !object) {
			draft = null;
			dirty = false;
			return;
		}
		targetLabel =
			target.surfaceIndex === null
				? `${object.name} material`
				: `${object.name} surface ${target.surfaceIndex + 1} material`;
		const existing = resolveTargetTexture();
		baseHadTexture = !!existing;
		const base = existing ?? createSolidTexture3d(64, 64, "#ffffffff");
		draft = cloneTexture3d(base);
		originalPixels = new Uint32Array(draft.pixels);
		dirty = false;
		tool = "pencil";
		brushSize = 1;
	}

	$effect(() => {
		const key = `${open}:${editor.textureEditorTarget?.layerId ?? ""}:${editor.textureEditorTarget?.objectId ?? ""}:${editor.textureEditorTarget?.surfaceIndex ?? ""}:${editor.activeFrame}`;
		if (open && (!wasOpen || key !== lastKey)) {
			initFromTarget();
			lastKey = key;
		}
		wasOpen = open;
	});

	let displayWidth = 264;
	let ratio = $derived(draft ? draft.height / Math.max(1, draft.width) : 1);
	let displayHeight = $derived(Math.round(displayWidth * ratio));

	$effect(() => {
		if (!previewCanvas || !draft) return;
		void dirty;
		drawScaled(
			previewCanvas,
			draft.pixels,
			draft.width,
			draft.height,
			displayWidth,
			displayHeight,
		);
	});

	function paintColor(erase: boolean): number {
		return erase ? 0 : editor.currentColor;
	}

	function stampAt(point: { x: number; y: number }, erase: boolean): void {
		if (!draft) return;
		const width = draft.width;
		const height = draft.height;
		const u = (point.x + 0.5) / width;
		const v = (point.y + 0.5) / height;
		const stamp = stampTextureAtUV(
			draft,
			u,
			v,
			paintColor(erase),
			brushSize,
			erase,
		);
		if (!stamp.changed) return;
		draft = stamp.texture;
		dirty = true;
	}

	function pointFromEvent(event: PointerEvent): { x: number; y: number } | null {
		if (!previewCanvas || !draft) return null;
		const rect = previewCanvas.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return null;
		const x = Math.floor(((event.clientX - rect.left) / rect.width) * draft.width);
		const y = Math.floor(((event.clientY - rect.top) / rect.height) * draft.height);
		if (x < 0 || y < 0 || x >= draft.width || y >= draft.height) return null;
		return { x, y };
	}

	function beginPaint(event: PointerEvent): void {
		if (!draft) return;
		if (event.button !== 0 && event.button !== 2) return;
		event.preventDefault();
		const point = pointFromEvent(event);
		if (!point) return;
		painting = true;
		lastPoint = point;
		const erase = tool === "eraser" || event.button === 2;
		stampAt(point, erase);
		try {
			previewCanvas?.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic events may not support capture.
		}
	}

	function movePaint(event: PointerEvent): void {
		if (!painting || !draft) return;
		const point = pointFromEvent(event);
		if (!point) return;
		const erase = tool === "eraser" || event.buttons === 2;
		if (lastPoint) {
			const dx = point.x - lastPoint.x;
			const dy = point.y - lastPoint.y;
			const steps = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
			for (let step = 1; step <= steps; step++) {
				stampAt(
					{
						x: Math.round(lastPoint.x + (dx * step) / steps),
						y: Math.round(lastPoint.y + (dy * step) / steps),
					},
					erase,
				);
			}
		} else {
			stampAt(point, erase);
		}
		lastPoint = point;
	}

	function endPaint(event: PointerEvent): void {
		if (!painting) return;
		painting = false;
		lastPoint = null;
		try {
			if (previewCanvas?.hasPointerCapture(event.pointerId)) {
				previewCanvas.releasePointerCapture(event.pointerId);
			}
		} catch {
			// Ignore capture release failures.
		}
	}

	function fillAll(): void {
		if (!draft) return;
		const next = cloneTexture3d(draft);
		next.pixels.fill(paintColor(false) >>> 0);
		draft = next;
		dirty = true;
	}

	function resetDraft(): void {
		if (!draft || !originalPixels) return;
		draft = {
			width: draft.width,
			height: draft.height,
			pixels: new Uint32Array(originalPixels),
		};
		dirty = false;
	}

	function resizeDraft(width: number, height: number): void {
		if (!draft) return;
		const nextWidth = Math.max(1, Math.min(512, Math.round(width)));
		const nextHeight = Math.max(1, Math.min(512, Math.round(height)));
		if (nextWidth === draft.width && nextHeight === draft.height) return;
		const pixels = new Uint32Array(nextWidth * nextHeight);
		const fill = editor.currentColor;
		pixels.fill(fill >>> 0);
		for (let y = 0; y < Math.min(nextHeight, draft.height); y++) {
			for (let x = 0; x < Math.min(nextWidth, draft.width); x++) {
				pixels[y * nextWidth + x] = draft.pixels[y * draft.width + x] ?? 0;
			}
		}
		draft = { width: nextWidth, height: nextHeight, pixels };
		dirty = true;
	}

	let widthInput = $state(64);
	let heightInput = $state(64);
	$effect(() => {
		if (draft) {
			widthInput = draft.width;
			heightInput = draft.height;
		}
	});

	function cancel(): void {
		open = false;
	}

	function apply(): void {
		const target = editor.textureEditorTarget;
		if (!target || !draft) {
			open = false;
			return;
		}
		const layer = editor.doc.layers.find((item) => item.id === target.layerId);
		if (layer && editor.activeLayerId !== layer.id) editor.selectLayer(layer.id);
		const changed = dirty || !baseHadTexture;
		if (changed) {
			editor.set3dMaterialTexture(
				target.objectId,
				target.surfaceIndex,
				editor.active3dLayer?.id === target.layerId ? draft : cloneTexture3d(draft),
				{
					frame: editor.activeFrame,
					recordHistory: true,
					label: "Edit 3D texture",
				},
			);
		}
		open = false;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Edit texture</Dialog.Title>
			<Dialog.Description>
				{targetLabel} · {draft?.width ?? 0}×{draft?.height ?? 0} · frame {editor.activeFrame + 1}
			</Dialog.Description>
		</Dialog.Header>

		{#if !draft}
			<p class="text-xs text-muted-foreground">
				The texture target is no longer available.
			</p>
		{:else}
			<div class="grid gap-3">
				<div class="flex flex-wrap items-center gap-1.5">
					<Button
						variant={tool === "pencil" ? "secondary" : "outline"}
						size="sm"
						onclick={() => (tool = "pencil")}
						aria-pressed={tool === "pencil"}
					>
						<Brush class="size-3.5" />
						Pencil
					</Button>
					<Button
						variant={tool === "eraser" ? "secondary" : "outline"}
						size="sm"
						onclick={() => (tool = "eraser")}
						aria-pressed={tool === "eraser"}
					>
						<Eraser class="size-3.5" />
						Eraser
					</Button>
					<Button variant="outline" size="sm" onclick={fillAll}>
						<PaintBucket class="size-3.5" />
						Fill
					</Button>
					<Button
						variant="ghost"
						size="sm"
						class="ml-auto text-muted-foreground"
						disabled={!dirty}
						onclick={resetDraft}
						title="Revert unsaved changes"
					>
						<RotateCcw class="size-3.5" />
						Reset
					</Button>
				</div>

				<div class="flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2">
					<label class="flex items-center gap-1.5 text-xs">
						<span class="text-muted-foreground">Brush</span>
						<input
							type="number"
							min="1"
							max="32"
							class="h-7 w-16 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={brushSize}
						/>
						<span class="text-muted-foreground">px</span>
					</label>
					<label class="flex items-center gap-1.5 text-xs">
						<span class="text-muted-foreground">W</span>
						<input
							type="number"
							min="1"
							max="512"
							class="h-7 w-16 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={widthInput}
						/>
					</label>
					<label class="flex items-center gap-1.5 text-xs">
						<span class="text-muted-foreground">H</span>
						<input
							type="number"
							min="1"
							max="512"
							class="h-7 w-16 rounded-md border border-input bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={heightInput}
						/>
					</label>
					<Button
						variant="outline"
						size="xs"
						class="h-7"
						onclick={() => resizeDraft(widthInput, heightInput)}
					>
						Resize
					</Button>
					<div class="ml-auto flex items-center gap-1.5 text-xs">
						<span class="text-muted-foreground">Color</span>
						<span
							class="alpha-checker inline-block size-6 overflow-hidden rounded border"
							title={editor.primaryColor}
						>
							<span
								class="block size-full"
								style:background={editor.primaryColor}
								style:opacity={editor.alpha / 255}
							></span>
						</span>
					</div>
				</div>

				<div class="flex justify-center rounded-lg border p-3">
					<div class="alpha-checker inline-block overflow-hidden rounded-md border shadow-inner">
						<canvas
							bind:this={previewCanvas}
							class="block cursor-crosshair touch-none [image-rendering:pixelated]"
							style:width={`${displayWidth}px`}
							style:height={`${displayHeight}px`}
							onpointerdown={beginPaint}
							onpointermove={movePaint}
							onpointerup={endPaint}
							onpointercancel={endPaint}
							oncontextmenu={(event) => event.preventDefault()}
							aria-label="Editable 3D material texture"
						></canvas>
					</div>
				</div>
				<p class="text-[0.625rem] text-muted-foreground">
					Left-click paints the primary color; right-click erases. Changes are
					keyed on the active frame when applied.
				</p>
			</div>
		{/if}

		<Dialog.Footer>
			<Button variant="outline" onclick={cancel}>
				<X class="size-3.5" />
				Cancel
			</Button>
			<Button onclick={apply} disabled={!draft || !(dirty || !baseHadTexture)}>
				Apply texture
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
