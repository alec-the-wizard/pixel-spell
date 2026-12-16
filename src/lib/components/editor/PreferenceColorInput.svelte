<script lang="ts">
	import { untrack } from "svelte";
	import { normalizeHex } from "$lib/editor/color.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";

	let {
		id,
		label,
		description,
		value,
		onchange,
	}: {
		id: string;
		label: string;
		description?: string;
		value: string;
		onchange: (value: string) => void;
	} = $props();

	let text = $state(untrack(() => value));

	$effect(() => {
		text = value;
	});

	function handleTextInput(event: Event): void {
		text = (event.currentTarget as HTMLInputElement).value;
		const normalized = normalizeHex(text);
		if (normalized) onchange(normalized);
	}

	function commitText(): void {
		const normalized = normalizeHex(text);
		if (normalized) {
			text = normalized;
			onchange(normalized);
		} else {
			text = value;
		}
	}

	function handlePickerInput(event: Event): void {
		const normalized = normalizeHex(
			(event.currentTarget as HTMLInputElement).value,
		);
		if (!normalized) return;
		text = normalized;
		onchange(normalized);
	}
</script>

<div class="grid gap-1.5">
	<Label for={id}>{label}</Label>
	<div class="flex items-center gap-2">
		<label
			class="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-input focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-1 focus-within:ring-offset-background"
			title={`Choose ${label.toLowerCase()}`}
		>
			<span class="absolute inset-0" style:background={value}></span>
			<input
				type="color"
				class="absolute inset-0 size-full cursor-pointer opacity-0"
				value={value}
				oninput={handlePickerInput}
				aria-label={`${label} color picker`}
			/>
		</label>
		<Input
			{id}
			value={text}
			oninput={handleTextInput}
			onblur={commitText}
			onkeydown={(event) => {
				if (event.key === "Enter") event.currentTarget.blur();
			}}
			maxlength={7}
			spellcheck={false}
			autocomplete="off"
			class="h-8 font-mono text-xs"
		/>
	</div>
	{#if description}
		<p class="text-[0.625rem] text-muted-foreground">{description}</p>
	{/if}
</div>
