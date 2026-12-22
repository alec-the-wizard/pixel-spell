<script lang="ts">
	import GripVertical from "@lucide/svelte/icons/grip-vertical";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { keybindings } from "$lib/editor/keybindings.svelte.js";
	import { toolLayout } from "$lib/editor/tool-layout.svelte.js";
	import { isLayerSpecificTool } from "$lib/editor/tools.js";
	import type { ToolId } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";
	import ToolIcon from "./ToolIcon.svelte";

	let { open = $bindable(false) } = $props();

	let draggingId = $state<ToolId | null>(null);
	/** Insertion index among the listed tools while a drag is in progress. */
	let dropIndex = $state<number | null>(null);
	let listEl = $state<HTMLDivElement | null>(null);

	// Panel-owned tools (tile tools and 3D Shape Edit) never appear in this list.
	const tools = $derived(
		toolLayout.tools.filter((tool) => !isLayerSpecificTool(tool.id)),
	);

	function shortcutLabel(id: string): string {
		return keybindings.primaryLabel(`tool.${id}`) || "Unbound";
	}

	function setEnabled(id: ToolId, enabled: boolean): void {
		toolLayout.setEnabled(id, enabled);
		editor.ensureEnabledTool();
	}

	function resetAll(): void {
		toolLayout.reset();
		editor.ensureEnabledTool();
	}

	/** Number of listed tools whose midpoint sits above the pointer. */
	function insertionIndex(clientY: number): number {
		if (!listEl) return tools.length;
		const items = listEl.querySelectorAll<HTMLElement>("[data-tool-row]");
		let index = 0;
		for (const item of items) {
			const rect = item.getBoundingClientRect();
			if (clientY > rect.top + rect.height / 2) index++;
			else break;
		}
		return index;
	}

	function handleDragStart(event: DragEvent, id: ToolId): void {
		if ((event.target as HTMLElement | null)?.closest('[role="switch"]')) {
			event.preventDefault();
			return;
		}
		draggingId = id;
		dropIndex = null;
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = "move";
			event.dataTransfer.setData("text/plain", id);
		}
	}

	function handleDragOver(event: DragEvent): void {
		if (!draggingId) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
		dropIndex = insertionIndex(event.clientY);
	}

	function handleDrop(event: DragEvent): void {
		if (!draggingId) return;
		event.preventDefault();
		const index = dropIndex ?? insertionIndex(event.clientY);
		const next = tools[index];
		const target = next
			? toolLayout.order.indexOf(next.id)
			: toolLayout.order.length;
		toolLayout.moveTool(draggingId, target);
		handleDragEnd();
	}

	function handleDragEnd(): void {
		draggingId = null;
		dropIndex = null;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Tools</Dialog.Title>
			<Dialog.Description>
				Choose which tools appear in the tool strip. Drag tools here or in the strip to
				reorder them.
			</Dialog.Description>
		</Dialog.Header>

		<div
			bind:this={listEl}
			class="-mr-1 max-h-[52vh] overflow-x-hidden overflow-y-auto pr-1"
			role="group"
			aria-label="Tools"
			ondragover={handleDragOver}
			ondrop={handleDrop}
		>
			{#each tools as tool, index (tool.id)}
				<div class="relative" data-tool-row>
					{#if dropIndex === index}
						<span
							class="pointer-events-none absolute inset-x-0 -top-0.5 z-10 h-0.5 rounded-full bg-primary"
							aria-hidden="true"
						></span>
					{/if}
					<label
						class={cn(
							"flex min-h-10 cursor-grab items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-muted/60 active:cursor-grabbing",
							draggingId === tool.id && "opacity-40",
						)}
						draggable="true"
						ondragstart={(event) => handleDragStart(event, tool.id)}
						ondragend={handleDragEnd}
					>
						<GripVertical class="size-3.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
						<span
							class="grid size-7 shrink-0 place-items-center rounded-md border bg-muted/40 text-muted-foreground"
						>
							<ToolIcon tool={tool.id} class="size-4" />
						</span>
						<span class="min-w-0 flex-1 truncate text-sm">{tool.label}</span>
						<kbd
							class="shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] text-muted-foreground"
						>
							{shortcutLabel(tool.id)}
						</kbd>
						<Switch
							checked={toolLayout.isEnabled(tool.id)}
							disabled={toolLayout.enabledCount <= 1 && toolLayout.isEnabled(tool.id)}
							onCheckedChange={(value) => setEnabled(tool.id, value)}
							aria-label={`Show ${tool.label} in the tool strip`}
						/>
					</label>
					{#if index === tools.length - 1 && dropIndex === tools.length}
						<span
							class="pointer-events-none absolute inset-x-0 -bottom-0.5 z-10 h-0.5 rounded-full bg-primary"
							aria-hidden="true"
						></span>
					{/if}
				</div>
			{/each}
		</div>

		<Dialog.Footer class="justify-between sm:justify-between">
			<Button variant="outline" onclick={resetAll}>
				<RotateCcw class="size-3.5" />
				Restore defaults
			</Button>
			<Button onclick={() => (open = false)}>Done</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
