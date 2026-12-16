<script lang="ts">
	import Check from "@lucide/svelte/icons/check";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import Search from "@lucide/svelte/icons/search";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import Upload from "@lucide/svelte/icons/upload";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { isDesktop } from "$lib/desktop/desktop.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		BUILTIN_TEXT_FONTS,
		DEFAULT_TEXT_FONT_ID,
		FONT_FILE_ACCEPT,
		addCustomFont,
		deleteCustomFont,
		ensureTextFontLoaded,
		fontFamilyStyle,
		fontLibrary,
		loadSystemFonts,
		type TextFont,
	} from "$lib/editor/font-library.svelte.js";
	import { cn } from "$lib/utils.js";

	let { open = $bindable(false) } = $props();

	const SYSTEM_RESULT_LIMIT = 80;
	const desktop = isDesktop();
	let query = $state("");
	let importing = $state(false);
	let error = $state("");
	let fileInput = $state<HTMLInputElement>();
	let wasOpen = false;

	function matches(font: TextFont, needle: string): boolean {
		if (!needle) return true;
		return [font.name, font.credit ?? "", font.license ?? "", font.source]
			.join(" ")
			.toLowerCase()
			.includes(needle);
	}

	let needle = $derived(query.trim().toLowerCase());
	let builtins = $derived(
		BUILTIN_TEXT_FONTS.filter((font) => matches(font, needle)),
	);
	let customFonts = $derived(
		fontLibrary.custom.filter((font) => matches(font, needle)),
	);
	let systemFonts = $derived(
		fontLibrary.system.filter((font) => matches(font, needle)),
	);
	let visibleSystemFonts = $derived(
		systemFonts.slice(0, SYSTEM_RESULT_LIMIT),
	);
	let hasAnyResult = $derived(
		builtins.length > 0 ||
			customFonts.length > 0 ||
			systemFonts.length > 0,
	);

	$effect(() => {
		if (!open) {
			wasOpen = false;
			return;
		}
		if (wasOpen) return;
		wasOpen = true;
		query = "";
		error = "";
		for (const font of BUILTIN_TEXT_FONTS) void ensureTextFontLoaded(font.id);
		for (const font of fontLibrary.custom) void ensureTextFontLoaded(font.id);
		if (desktop) void loadSystemFonts();
	});

	function selectFont(font: TextFont): void {
		editor.setTextFont(font.id);
		void ensureTextFontLoaded(font.id);
		open = false;
	}

	function removeCustomFont(font: TextFont): void {
		if (editor.textFontId === font.id) editor.setTextFont(DEFAULT_TEXT_FONT_ID);
		deleteCustomFont(font.id);
	}

	async function onFontFile(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		importing = true;
		error = "";
		try {
			const font = await addCustomFont(file);
			editor.setTextFont(font.id);
			void ensureTextFontLoaded(font.id);
		} catch (cause) {
			error =
				cause instanceof Error ? cause.message : "That font file could not be added.";
		} finally {
			importing = false;
		}
	}
</script>

{#snippet fontRow(font: TextFont, removable: boolean)}
	<div
		class={cn(
			"flex items-center gap-1 rounded-lg border p-1 transition-colors",
			editor.textFontId === font.id
				? "border-primary/50 bg-primary/5"
				: "hover:bg-muted/60",
		)}
	>
		<button
			type="button"
			class="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
			onclick={() => selectFont(font)}
			aria-pressed={editor.textFontId === font.id}
		>
			<span class="min-w-0 flex-1">
				<span class="flex items-center gap-2">
					<span class="truncate text-xs font-medium">{font.name}</span>
					{#if font.source === "builtin"}
						<span
							class="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[0.5625rem] uppercase tracking-wide text-muted-foreground"
						>
							Built-in
						</span>
					{:else if font.source === "custom"}
						<span
							class="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[0.5625rem] uppercase tracking-wide text-muted-foreground"
						>
							Custom
						</span>
					{/if}
				</span>
				<span
					class="mt-0.5 block truncate text-[0.9375rem] leading-6 text-foreground"
					style={fontFamilyStyle(font)}
				>
					The quick brown fox 0123
				</span>
				{#if font.credit || font.license}
					<span class="block text-[0.625rem] text-muted-foreground">
						{#if font.credit}By {font.credit}{/if}
						{#if font.credit && font.license} · {/if}
						{#if font.license}{font.license}{/if}
					</span>
				{/if}
			</span>
			{#if editor.textFontId === font.id}
				<Check class="size-4 shrink-0 text-primary" aria-hidden="true" />
			{/if}
		</button>
		{#if removable}
			<Button
				variant="ghost"
				size="icon-xs"
				class="shrink-0 text-muted-foreground hover:text-destructive"
				onclick={() => removeCustomFont(font)}
				title={`Remove ${font.name}`}
				aria-label={`Remove ${font.name}`}
			>
				<Trash2 class="size-3.5" />
			</Button>
		{/if}
	</div>
{/snippet}

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>Fonts</Dialog.Title>
			<Dialog.Description>
				Choose a built-in pixel font, add your own font file, or pick an installed
				desktop font.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-3">
			<div class="flex items-center gap-2">
				<div class="relative min-w-0 flex-1">
					<Search
						class="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
					/>
					<Input
						bind:value={query}
						placeholder="Search fonts…"
						autocomplete="off"
						class="h-8 pl-8"
						aria-label="Search fonts"
					/>
				</div>
				<Button
					variant="outline"
					size="sm"
					disabled={importing}
					onclick={() => fileInput?.click()}
				>
					{#if importing}
						<LoaderCircle class="size-3.5 animate-spin" />
						Adding…
					{:else}
						<Upload class="size-3.5" />
						Add font file…
					{/if}
				</Button>
				<input
					bind:this={fileInput}
					type="file"
					accept={FONT_FILE_ACCEPT}
					class="hidden"
					onchange={onFontFile}
				/>
			</div>

			{#if error}
				<p class="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
					{error}
				</p>
			{/if}

			<div class="-mr-1 max-h-[55vh] space-y-4 overflow-y-auto pr-1">
				{#if builtins.length > 0}
					<section class="space-y-1.5">
						<div class="flex items-center justify-between gap-3 px-1">
							<h3 class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
								Pixel fonts
							</h3>
							<span class="text-[0.625rem] text-muted-foreground">16 px native grid</span>
						</div>
						<div class="grid gap-1.5">
							{#each builtins as font (font.id)}
								{@render fontRow(font, false)}
							{/each}
						</div>
					</section>
				{/if}

				<section class="space-y-1.5">
					<div class="flex items-center justify-between gap-3 px-1">
						<h3 class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
							My fonts
						</h3>
						<span class="text-[0.625rem] text-muted-foreground">Saved in this browser</span>
					</div>
					{#if customFonts.length > 0}
						<div class="grid gap-1.5">
							{#each customFonts as font (font.id)}
								{@render fontRow(font, true)}
							{/each}
						</div>
					{:else if !needle}
						<div
							class="rounded-lg border border-dashed bg-muted/20 px-3 py-4 text-center text-[0.6875rem] text-muted-foreground"
						>
							No custom fonts yet. Use <span class="font-medium text-foreground">Add font file…</span>
							to load a TTF, OTF, TTC, OTC, WOFF, or WOFF2 font.
						</div>
					{/if}
				</section>

				{#if desktop}
					<section class="space-y-1.5">
						<div class="flex items-center justify-between gap-3 px-1">
							<h3 class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
								Installed system fonts
							</h3>
							{#if fontLibrary.systemLoaded}
								<span class="text-[0.625rem] text-muted-foreground">
									{systemFonts.length} found
								</span>
							{/if}
						</div>

						{#if fontLibrary.systemLoading && fontLibrary.system.length === 0}
							<div class="flex items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-5 text-xs text-muted-foreground">
								<LoaderCircle class="size-4 animate-spin" />
								Reading installed fonts…
							</div>
						{:else if fontLibrary.systemError}
							<div class="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
								<span>{fontLibrary.systemError}</span>
								<Button variant="outline" size="sm" onclick={() => void loadSystemFonts()}>
									Retry
								</Button>
							</div>
						{:else if systemFonts.length > 0}
							<div class="grid gap-1.5">
								{#each visibleSystemFonts as font (font.id)}
									{@render fontRow(font, false)}
								{/each}
							</div>
							{#if systemFonts.length > visibleSystemFonts.length}
								<p class="px-1 text-[0.625rem] text-muted-foreground">
									Showing {visibleSystemFonts.length} of {systemFonts.length} fonts. Type to
									narrow the list.
								</p>
							{/if}
						{:else if fontLibrary.systemLoaded && !needle}
							<p class="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
								No installed fonts were found.
							</p>
						{/if}
					</section>
				{/if}

				{#if !hasAnyResult && !fontLibrary.systemLoading}
					<p class="rounded-md border border-dashed px-3 py-5 text-center text-xs text-muted-foreground">
						No fonts match “{query}”.
					</p>
				{/if}
			</div>

			<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
				Built-in fonts are by Daniel Linssen and licensed as CC0. Custom font files are
				stored in this browser; installed fonts are available in the desktop app.
			</p>
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Done</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
