<script lang="ts">
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import type { ColorMode } from "$lib/editor/types.js";

	let { open = $bindable(false) } = $props();

	let wasOpen = false;
	let name = $state("");
	let width = $state(32);
	let height = $state(32);
	let fps = $state(12);
	let colorMode = $state<ColorMode>("rgba");
	let userData = $state("");

	$effect(() => {
		if (open && !wasOpen) {
			name = editor.name;
			width = editor.doc.width;
			height = editor.doc.height;
			fps = editor.doc.fps;
			colorMode = editor.colorMode;
			userData = editor.doc.userData ?? "";
		}
		wasOpen = open;
	});

	function apply(): void {
		const trimmed = name.trim();
		if (trimmed && trimmed !== editor.name) editor.renameProject(trimmed);
		editor.setProjectUserData(userData);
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
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Project properties</Dialog.Title>
			<Dialog.Description>
				Project-wide settings for the active tab. Tilesets are managed in the
				separate Tileset properties dialog.
			</Dialog.Description>
		</Dialog.Header>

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
			<p class="-mt-2 text-[0.625rem] text-muted-foreground">
				Changing the canvas size crops or extends every layer around the center,
				like Resize Canvas.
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
			<div class="grid gap-1.5">
				<Label for="project-properties-user-data">User data</Label>
				<Input
					id="project-properties-user-data"
					bind:value={userData}
					maxlength={500}
					placeholder="Optional metadata"
					autocomplete="off"
				/>
				<p class="text-[0.625rem] text-muted-foreground">
					Single-line metadata saved with this project.
				</p>
			</div>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button onclick={apply}>Apply</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
