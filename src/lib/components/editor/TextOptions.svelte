<script lang="ts">
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import { Button } from "$lib/components/ui/button/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		BUILTIN_TEXT_FONTS,
		DEFAULT_TEXT_FONT_ID,
		ensureTextFontLoaded,
		findTextFont,
		fontLibrary,
	} from "$lib/editor/font-library.svelte.js";
	import {
		TEXT_LINE_HEIGHT_MAX,
		TEXT_LINE_HEIGHT_MIN,
		TEXT_MAX_LENGTH,
		TEXT_SIZE_MAX,
		TEXT_SIZE_MIN,
	} from "$lib/editor/text.js";
	import FontPickerDialog from "./FontPickerDialog.svelte";
	import OptionLabel from "./OptionLabel.svelte";

	let fontPickerOpen = $state(false);
	let sizeText = $state(String(editor.textFontSize));

	let currentFont = $derived.by(() => {
		fontLibrary.revision;
		return (
			findTextFont(editor.textFontId) ??
			BUILTIN_TEXT_FONTS.find((font) => font.id === DEFAULT_TEXT_FONT_ID) ??
			BUILTIN_TEXT_FONTS[0]!
		);
	});
	let fontSourceLabel = $derived.by(() => {
		const font = currentFont;
		if (font.source === "builtin") {
			return `${font.credit ?? "Built-in"} · ${font.license ?? "CC0"}`;
		}
		if (font.source === "custom") return "Custom font · stored in this browser";
		return "Installed system font";
	});

	$effect(() => {
		sizeText = String(editor.textFontSize);
	});

	$effect(() => {
		const id = editor.textFontId;
		fontLibrary.customLoaded;
		fontLibrary.revision;
		// A stored font can disappear if browser storage is cleared or a bundled
		// font is removed; fall back to the built-in default.
		if (fontLibrary.customLoaded && !findTextFont(id)) {
			editor.setTextFont(DEFAULT_TEXT_FONT_ID);
			return;
		}
		void ensureTextFontLoaded(editor.textFontId);
	});

	function onTextInput(event: Event): void {
		editor.setTextContent((event.currentTarget as HTMLTextAreaElement).value);
	}

	function commitSize(): void {
		editor.setTextSize(Number(sizeText));
		sizeText = String(editor.textFontSize);
	}
</script>

<div class="space-y-5">
	<div class="space-y-2">
		<div class="flex items-center justify-between">
			<label for="text-tool-content" class="text-xs font-medium">Text</label>
			<span class="text-[0.625rem] tabular-nums text-muted-foreground">
				{editor.textContent.length}/{TEXT_MAX_LENGTH}
			</span>
		</div>
		<textarea
			id="text-tool-content"
			class="flex min-h-20 w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
			rows="3"
			maxlength={TEXT_MAX_LENGTH}
			spellcheck="false"
			placeholder="Type text…"
			value={editor.textContent}
			oninput={onTextInput}
		></textarea>
		<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
			Press Enter for a new line. The text stays here while you place copies on the canvas.
		</p>
	</div>

	<div class="space-y-2.5">
		<span class="text-xs font-medium">Font</span>
		<Button
			variant="outline"
			class="h-auto w-full justify-between gap-2 px-3 py-2"
			onclick={() => (fontPickerOpen = true)}
			aria-label="Choose font"
		>
			<span class="min-w-0 text-left">
				<span class="block truncate text-xs font-medium">{currentFont.name}</span>
				<span class="block truncate text-[0.625rem] font-normal text-muted-foreground">
					{fontSourceLabel}
				</span>
			</span>
			<ChevronDown class="size-3.5 shrink-0 text-muted-foreground" />
		</Button>
		{#if currentFont.source === "builtin"}
			<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
				Built-in pixel fonts use a 16 px cell; 16, 32, 48… px stay perfectly crisp.
			</p>
		{/if}
	</div>

	<div class="space-y-2.5">
		<div class="flex items-center justify-between gap-3">
			<span class="text-xs font-medium">Size</span>
			<div class="flex items-center gap-1.5">
				<Input
					type="number"
					min={TEXT_SIZE_MIN}
					max={TEXT_SIZE_MAX}
					step={1}
					value={sizeText}
					oninput={(event) => (sizeText = event.currentTarget.value)}
					onchange={commitSize}
					onblur={commitSize}
					class="h-7 w-16 px-2 text-right font-mono text-[0.6875rem] tabular-nums"
					aria-label="Font size in pixels"
				/>
				<span class="text-[0.625rem] text-muted-foreground">px</span>
			</div>
		</div>
		<Slider
			type="single"
			min={TEXT_SIZE_MIN}
			max={TEXT_SIZE_MAX}
			step={1}
			bind:value={editor.textFontSize}
		/>
	</div>

	<div class="space-y-2.5">
		<div class="flex items-center justify-between">
			<span class="text-xs font-medium">Line height</span>
			<span
				class="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
			>
				{editor.textLineHeight.toFixed(2)}×
			</span>
		</div>
		<Slider
			type="single"
			min={TEXT_LINE_HEIGHT_MIN}
			max={TEXT_LINE_HEIGHT_MAX}
			step={0.05}
			bind:value={editor.textLineHeight}
		/>
	</div>

	<div
		class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
	>
		<OptionLabel
			label="Anti-alias"
			help="Blend partially covered edges smoothly. Turn off for crisp 1-bit pixel edges."
		/>
		<Switch bind:checked={editor.textAntialias} aria-label="Anti-alias text" />
	</div>

	<div class="rounded-lg border border-dashed bg-muted/30 p-3">
		<p class="text-[0.625rem] leading-relaxed text-muted-foreground">
			Hover the canvas to preview the text. Click to place it with the primary color;
			right-click uses the secondary color. Placements are clipped to the selection and
			respect alpha lock.
		</p>
	</div>
</div>

<FontPickerDialog bind:open={fontPickerOpen} />
