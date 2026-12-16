<script lang="ts">
	import ToolOptions from "./ToolOptions.svelte";
	import ColorPanel from "./ColorPanel.svelte";

	let { side = "left" }: { side?: "left" | "right" } = $props();
</script>

<aside
	class="flex w-72 shrink-0 flex-col bg-background {side === 'left' ? 'border-r' : 'border-l'}"
>
	<ToolOptions />
	<ColorPanel />
</aside>
