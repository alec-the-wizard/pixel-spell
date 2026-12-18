<script lang="ts">
	import { untrack } from "svelte";
	import { Input } from "$lib/components/ui/input/index.js";
	import { cn } from "$lib/utils.js";

	let {
		id,
		value,
		min,
		max,
		step,
		integer = false,
		onChange,
		class: className,
	}: {
		id: string;
		value: number;
		min: number;
		max: number;
		step: number;
		integer?: boolean;
		onChange: (next: number) => void;
		class?: string;
	} = $props();

	let lastValue = $state(untrack(() => value));
	let text = $state(untrack(() => String(value)));

	$effect(() => {
		if (value !== lastValue) {
			lastValue = value;
			text = String(value);
		}
	});

	function handleInput(event: Event & { currentTarget: HTMLInputElement }): void {
		const raw = event.currentTarget.value;
		text = raw;
		if (raw.trim() === "") return;
		const parsed = Number(raw);
		if (!Number.isFinite(parsed)) return;
		const clamped = Math.max(
			min,
			Math.min(max, integer ? Math.round(parsed) : parsed),
		);
		if (clamped !== parsed) {
			text = String(clamped);
			if (clamped !== value) onChange(clamped);
			return;
		}
		if (clamped !== value) {
			lastValue = clamped;
			onChange(clamped);
		}
	}

	function handleBlur(): void {
		text = String(value);
	}
</script>

<Input
	{id}
	type="number"
	{min}
	{max}
	{step}
	value={text}
	oninput={handleInput}
	onblur={handleBlur}
	class={cn("tabular-nums", className)}
/>
