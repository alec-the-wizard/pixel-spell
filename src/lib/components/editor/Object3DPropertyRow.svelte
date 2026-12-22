<script lang="ts">
	import KeyRound from "@lucide/svelte/icons/key-round";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		BUILTIN_TEXT_FONTS,
		fontLibrary,
	} from "$lib/editor/font-library.svelte.js";
	import { decodeImageToTexture3d } from "$lib/editor/mesh3d.js";
	import {
		normalizeColor3d,
		type ObjectPropertyDescriptor,
		type Texture3D,
	} from "$lib/editor/scene3d.js";
	import { cn } from "$lib/utils.js";
	import TexturePreview from "./TexturePreview.svelte";

	let {
		targetId,
		descriptor,
	}: {
		targetId: string;
		descriptor: ObjectPropertyDescriptor;
	} = $props();

	let value = $derived(editor.get3dProperty(targetId, descriptor.path));
	let keyed = $derived(editor.has3dKey(targetId, descriptor.path));
	let tracked = $derived(editor.has3dTrack(targetId, descriptor.path));
	let fileInput = $state<HTMLInputElement | null>(null);
	let textureLoading = $state(false);

	const inputClass =
		"h-7 min-w-0 w-full rounded-md border border-input bg-background px-2 text-[0.6875rem] text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

	function commit(next: unknown): void {
		if (!editor.set3dProperty(targetId, descriptor.path, next)) return;
	}

	function commitNumber(raw: string): void {
		if (raw.trim() === "") return;
		const next = Number(raw);
		if (!Number.isFinite(next)) return;
		commit(next);
	}

	function commitVector(index: number, raw: string, length: number): void {
		if (raw.trim() === "") return;
		const nextNumber = Number(raw);
		if (!Number.isFinite(nextNumber)) return;
		const current = Array.isArray(value) ? [...(value as number[])] : [];
		while (current.length < length) current.push(0);
		current[index] = nextNumber;
		commit(current);
	}

	function vectorComponents(): number[] {
		if (Array.isArray(value)) return (value as number[]).map((entry) => Number(entry) || 0);
		return descriptor.kind === "vec2" ? [0, 0] : [0, 0, 0];
	}

	function commitColor(rgbHex: string, alphaPercent?: number): void {
		const normalized = normalizeColor3d(rgbHex, "#ffffff", false);
		if (descriptor.kind === "color-alpha") {
			const alpha = Math.max(
				0,
				Math.min(100, Math.round(alphaPercent ?? currentAlphaPercent())),
			);
			const alphaByte = Math.round((alpha / 100) * 255)
				.toString(16)
				.padStart(2, "0");
			commit(`${normalized}${alphaByte}`);
		} else {
			commit(normalized);
		}
	}

	function rgbHex(): string {
		if (typeof value !== "string") return "#ffffff";
		return normalizeColor3d(value, "#ffffff", false).slice(0, 7);
	}

	function currentAlphaPercent(): number {
		if (typeof value !== "string" || value.length < 9) return 100;
		const alpha = Number.parseInt(value.slice(7, 9), 16);
		return Number.isFinite(alpha) ? Math.round((alpha / 255) * 100) : 100;
	}

	function toggleKey(): void {
		editor.toggle3dKey(targetId, descriptor.path);
	}

	function textureValue(): Texture3D | null {
		return value &&
			typeof value === "object" &&
			(value as Texture3D).pixels instanceof Uint32Array
			? (value as Texture3D)
			: null;
	}

	function surfaceIndexFromPath(): number | null {
		const match = descriptor.path.match(/^mesh:surface_(\d+)\/material:/);
		return match ? Number(match[1]) : null;
	}

	function openEditor(): void {
		editor.openTextureEditor(targetId, surfaceIndexFromPath());
	}

	async function onTextureFile(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		textureLoading = true;
		try {
			const texture = await decodeImageToTexture3d(file);
			if (!texture) {
				window.alert("That image could not be decoded as a texture.");
				return;
			}
			commit(texture);
		} finally {
			textureLoading = false;
		}
	}

	function clearTexture(): void {
		commit(null);
	}

	let fonts = $derived.by(() => {
		void fontLibrary.revision;
		void fontLibrary.customLoaded;
		return [
			...BUILTIN_TEXT_FONTS,
			...fontLibrary.custom,
			...fontLibrary.system,
		];
	});
</script>

<div class="space-y-1">
	<div class="flex items-center justify-between gap-1">
		<span class="truncate text-[0.625rem] font-medium text-muted-foreground">
			{descriptor.label}
		</span>
		{#if descriptor.path !== "name"}
			<Button
				variant="ghost"
				size="icon-xs"
				class={cn(
					"size-5 shrink-0",
					keyed
						? "text-primary"
						: tracked
							? "text-primary/55"
							: "text-muted-foreground/60",
				)}
				onclick={toggleKey}
				title={keyed
					? "Keyed on this frame — click to remove this frame's key"
					: tracked
						? "Inherited from another frame's key — click to key this frame"
						: "Click to key this property on the current frame"}
				aria-label={`Toggle key for ${descriptor.label}`}
				aria-pressed={keyed}
			>
				<KeyRound class="size-2.5" />
			</Button>
		{/if}
	</div>

	{#if descriptor.kind === "boolean"}
		<Switch
			checked={value === true}
			onCheckedChange={(checked) => commit(checked)}
			aria-label={descriptor.label}
		/>
	{:else if descriptor.kind === "number" || descriptor.kind === "integer"}
		<input
			type="number"
			class={inputClass}
			step={descriptor.step ?? (descriptor.kind === "integer" ? 1 : 0.01)}
			min={descriptor.min}
			max={descriptor.max}
			value={typeof value === "number" ? Math.round(value * 1e6) / 1e6 : 0}
			onchange={(event) => commitNumber(event.currentTarget.value)}
			aria-label={descriptor.label}
		/>
	{:else if descriptor.kind === "vec2" || descriptor.kind === "vec3"}
		{@const length = descriptor.kind === "vec2" ? 2 : 3}
		<div class="grid gap-1" style:grid-template-columns={`repeat(${length}, minmax(0, 1fr))`}>
			{#each Array.from({ length }) as _, index (index)}
				<input
					type="number"
					class={cn(inputClass, "px-1.5 text-center")}
					step={descriptor.step ?? 0.01}
					value={Math.round((vectorComponents()[index] ?? 0) * 1e6) / 1e6}
					onchange={(event) =>
						commitVector(index, event.currentTarget.value, length)}
					aria-label={`${descriptor.label} ${["X", "Y", "Z"][index] ?? index + 1}`}
				/>
			{/each}
		</div>
	{:else if descriptor.kind === "color" || descriptor.kind === "color-alpha"}
		<div class="flex items-center gap-1.5">
			<input
				type="color"
				class="h-7 w-8 shrink-0 cursor-pointer rounded border border-input bg-background p-0.5"
				value={rgbHex()}
				onchange={(event) => commitColor(event.currentTarget.value)}
				aria-label={descriptor.label}
			/>
			<span class="min-w-0 flex-1 truncate font-mono text-[0.625rem] text-muted-foreground">
				{rgbHex()}
			</span>
			{#if descriptor.kind === "color-alpha"}
				<input
					type="number"
					class={cn(inputClass, "w-13 shrink-0 px-1 text-center")}
					min="0"
					max="100"
					step="1"
					value={currentAlphaPercent()}
					onchange={(event) =>
						commitColor(rgbHex(), Number(event.currentTarget.value))}
					title="Alpha %"
					aria-label={`${descriptor.label} alpha`}
				/>
			{/if}
		</div>
	{:else if descriptor.kind === "select"}
		<select
			class={inputClass}
			value={typeof value === "string" ? value : String(value ?? "")}
			onchange={(event) => commit(event.currentTarget.value)}
			aria-label={descriptor.label}
		>
			{#each descriptor.options ?? [] as option (option.id)}
				<option value={option.id}>{option.label}</option>
			{/each}
		</select>
	{:else if descriptor.kind === "textarea"}
		<textarea
			class={cn(inputClass, "h-auto min-h-14 resize-y py-1 leading-snug")}
			rows="2"
			value={typeof value === "string" ? value : ""}
			onchange={(event) => commit(event.currentTarget.value)}
			aria-label={descriptor.label}
		></textarea>
	{:else if descriptor.kind === "string"}
		<input
			type="text"
			class={inputClass}
			value={typeof value === "string" ? value : ""}
			onchange={(event) => commit(event.currentTarget.value)}
			aria-label={descriptor.label}
		/>
	{:else if descriptor.kind === "font"}
		<select
			class={inputClass}
			value={typeof value === "string" ? value : "Pixel Spell m5x7"}
			onchange={(event) => commit(event.currentTarget.value)}
			aria-label={descriptor.label}
		>
			{#if typeof value === "string" && !fonts.some((font) => font.family === value)}
				<option value={value}>{value}</option>
			{/if}
			{#each fonts as font (font.id)}
				<option value={font.family}>{font.name}</option>
			{/each}
		</select>
	{:else if descriptor.kind === "texture"}
		{@const texture = textureValue()}
		<div class="space-y-1.5 rounded-md border border-border/70 p-1.5">
			<div class="flex items-center gap-2">
				<TexturePreview {texture} size={34} />
				<div class="min-w-0 flex-1 text-[0.625rem] text-muted-foreground">
					{#if texture}
						<div class="truncate font-mono">
							{texture.width}×{texture.height}
						</div>
					{:else}
						<div class="truncate">No texture</div>
					{/if}
				</div>
			</div>
			<div class="grid grid-cols-2 gap-1">
				<Button
					variant="outline"
					size="xs"
					class="h-6 px-1.5 text-[0.625rem]"
					disabled={textureLoading}
					onclick={() => fileInput?.click()}
				>
					{texture ? "Replace…" : "Load…"}
				</Button>
				<Button
					variant="outline"
					size="xs"
					class="h-6 px-1.5 text-[0.625rem]"
					onclick={openEditor}
					title="Paint this texture pixel by pixel"
				>
					Edit…
				</Button>
				{#if texture}
					<Button
						variant="ghost"
						size="xs"
						class="col-span-2 h-6 px-1.5 text-[0.625rem] text-muted-foreground"
						onclick={clearTexture}
					>
						Clear texture
					</Button>
				{/if}
			</div>
			<input
				bind:this={fileInput}
				type="file"
				accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml"
				class="hidden"
				onchange={onTextureFile}
			/>
		</div>
	{/if}
</div>
