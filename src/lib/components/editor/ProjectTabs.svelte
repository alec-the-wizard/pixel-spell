<script lang="ts">
	import Columns2 from "@lucide/svelte/icons/columns-2";
	import Plus from "@lucide/svelte/icons/plus";
	import X from "@lucide/svelte/icons/x";
	import { tick } from "svelte";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { cn } from "$lib/utils.js";

	let { onNew }: { onNew: () => void } = $props();

	let closeDialogOpen = $state(false);
	let pendingCloseId = $state<string | null>(null);
	let pendingName = $state("");
	let editingId = $state<string | null>(null);
	let renameDraft = $state("");
	let renameInput = $state<HTMLInputElement | null>(null);

	let tabStrip = $state<HTMLDivElement | null>(null);
	let draggingId = $state<string | null>(null);
	/** Insertion gap among the project tabs while a tab drag is in progress. */
	let dropIndex = $state<number | null>(null);
	/** Right-click menu for a project tab, positioned in viewport coordinates. */
	let tabMenu = $state<{ id: string; x: number; y: number } | null>(null);
	let tabMenuElement = $state<HTMLDivElement | null>(null);

	/** Number of tab midpoints the pointer has passed from the left. */
	function insertionIndex(clientX: number): number {
		if (!tabStrip) return editor.projects.length;
		const items = tabStrip.querySelectorAll<HTMLElement>("[data-project-tab]");
		let index = 0;
		for (const item of items) {
			const rect = item.getBoundingClientRect();
			if (clientX > rect.left + rect.width / 2) index++;
			else break;
		}
		return index;
	}

	function handleDragStart(event: DragEvent, id: string): void {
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
		dropIndex = insertionIndex(event.clientX);

		// Keep auto-scrolling while a tab is dragged past the visible edge.
		if (tabStrip) {
			const rect = tabStrip.getBoundingClientRect();
			const edge = 32;
			if (event.clientX < rect.left + edge) tabStrip.scrollLeft -= 12;
			else if (event.clientX > rect.right - edge) tabStrip.scrollLeft += 12;
		}
	}

	function handleDrop(event: DragEvent): void {
		if (!draggingId) return;
		event.preventDefault();
		editor.moveProject(draggingId, dropIndex ?? insertionIndex(event.clientX));
		handleDragEnd();
	}

	function handleDragEnd(): void {
		draggingId = null;
		dropIndex = null;
	}

	function startRename(id: string): void {
		if (editor.activeProjectId !== id) editor.selectProject(id);
		editingId = id;
		renameDraft = editor.projectName(id);
		tick().then(() => {
			renameInput?.focus();
			renameInput?.select();
		});
	}

	function commitRename(): void {
		if (!editingId) return;
		editingId = null;
		editor.renameProject(renameDraft);
	}

	function cancelRename(): void {
		editingId = null;
	}

	function requestClose(id: string): void {
		if (editor.projects.length === 1 && !editor.isProjectModified(id)) return;
		// Closing one of several views of the same project never loses work, so
		// only the last view asks to confirm unsaved changes.
		if (!editor.isLastViewOfProject(id) || !editor.isProjectDirty(id)) {
			editor.closeProject(id);
			return;
		}
		pendingCloseId = id;
		pendingName = editor.projectName(id);
		closeDialogOpen = true;
	}

	function cancelClose(): void {
		closeDialogOpen = false;
		pendingCloseId = null;
	}

	function confirmClose(): void {
		const id = pendingCloseId;
		closeDialogOpen = false;
		pendingCloseId = null;
		if (id) editor.closeProject(id);
	}

	function openTabMenu(event: MouseEvent, id: string): void {
		event.preventDefault();
		event.stopPropagation();
		tabMenu = { id, x: event.clientX, y: event.clientY };
	}

	function duplicateTabView(id: string): void {
		tabMenu = null;
		editor.duplicateView(id);
	}

	function closeFromTabMenu(id: string): void {
		tabMenu = null;
		requestClose(id);
	}

	/** Keeps the measured context menu inside the viewport. */
	$effect(() => {
		const menu = tabMenuElement;
		if (!menu || !tabMenu) return;
		const margin = 8;
		const maxX = Math.max(margin, window.innerWidth - menu.offsetWidth - margin);
		const maxY = Math.max(margin, window.innerHeight - menu.offsetHeight - margin);
		const x = Math.min(Math.max(margin, tabMenu.x), maxX);
		const y = Math.min(Math.max(margin, tabMenu.y), maxY);
		if (x !== tabMenu.x || y !== tabMenu.y) {
			tabMenu = { ...tabMenu, x, y };
		}
	});

	function handleWindowPointerDown(event: PointerEvent): void {
		if (!tabMenu) return;
		const target = event.target;
		if (target instanceof Element && target.closest("[data-project-menu]")) return;
		tabMenu = null;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (!tabMenu || event.key !== "Escape") return;
		event.stopImmediatePropagation();
		tabMenu = null;
	}

	$effect(() => {
		editor.activeProjectId;
		editor.projects.length;
		tick().then(() => {
			document
				.querySelector('[role="tab"][aria-selected="true"]')
				?.scrollIntoView({ block: "nearest", inline: "nearest" });
		});
	});
</script>

<div class="flex h-11 shrink-0 items-end gap-1 bg-background pr-2">
	<div
		bind:this={tabStrip}
		role="tablist"
		tabindex="-1"
		aria-label="Projects"
		class="no-scrollbar flex h-full min-w-0 flex-1 items-end gap-1 overflow-x-auto pl-2"
		ondragover={handleDragOver}
		ondrop={handleDrop}
	>
		{#each editor.projects as project, index (project.id)}
			{@const active = project.id === editor.activeProjectId}
			{@const name = editor.projectName(project.id)}
			{@const dirty = editor.isProjectDirty(project.id)}
			{@const filePath = editor.projectFilePath(project.id)}
			{@const sharedView = editor.projectViewCount(project.id) > 1}
			{@const closeDisabled =
				editor.projects.length === 1 && !editor.isProjectModified(project.id)}

			<div
				role="presentation"
				data-project-tab
				oncontextmenu={(event) => openTabMenu(event, project.id)}
				class={cn(
					"group relative flex h-8 min-w-0 max-w-52 shrink-0 items-center rounded-t-md border text-xs transition-colors",
					active
						? "border-border/60 border-b-0 bg-muted/20 text-foreground"
						: "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
					draggingId === project.id && "opacity-40",
				)}
			>
				{#if dropIndex === index}
					<span
						class="pointer-events-none absolute -left-1 inset-y-1 z-10 w-0.5 rounded-full bg-primary"
						aria-hidden="true"
					></span>
				{/if}
				{#if editingId === project.id}
					<div class="flex min-w-0 flex-1 items-center py-1 pl-2.5 pr-1">
						<input
							bind:this={renameInput}
							bind:value={renameDraft}
							maxlength={60}
							class="h-6 w-full min-w-0 rounded border bg-background px-1 text-xs outline-none focus:ring-1 focus:ring-ring"
							aria-label={`Rename ${name}`}
							onblur={commitRename}
							onkeydown={(event) => {
								if (event.key === "Enter") {
									event.preventDefault();
									commitRename();
								} else if (event.key === "Escape") {
									event.preventDefault();
									cancelRename();
								}
							}}
						/>
					</div>
				{:else}
					<button
						type="button"
						role="tab"
						aria-selected={active}
						draggable="true"
						class="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 rounded-tl-md py-1.5 pl-2.5 pr-1 text-left outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
						ondragstart={(event) => handleDragStart(event, project.id)}
						ondragend={handleDragEnd}
						onclick={() => editor.selectProject(project.id)}
						ondblclick={(event) => {
							event.stopPropagation();
							startRename(project.id);
						}}
						title={`${name} — double-click to rename${sharedView ? " · shared view" : ""}${filePath ? `\n${filePath}` : ""}`}
					>
						{#if sharedView}
							<Columns2
								class="size-3 shrink-0 text-muted-foreground"
								aria-hidden="true"
							/>
						{/if}
						<span class="max-w-36 truncate">{name}</span>
						{#if dirty}
							<span
								class="size-1.5 shrink-0 rounded-full bg-primary"
								title="Unsaved changes"
							></span>
						{/if}
					</button>
				{/if}

				<button
					type="button"
					class={cn(
						"mr-1 grid size-5 shrink-0 place-items-center rounded-sm transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-30",
						active ? "opacity-70" : "opacity-50 group-hover:opacity-100",
					)}
					onclick={(event) => {
						event.stopPropagation();
						requestClose(project.id);
					}}
					disabled={closeDisabled}
					aria-label={`Close ${name}`}
					title={closeDisabled ? "The only project cannot be closed" : `Close ${name}`}
				>
					<X class="size-3" />
				</button>
				{#if index === editor.projects.length - 1 &&
					dropIndex === editor.projects.length}
					<span
						class="pointer-events-none absolute -right-1 inset-y-1 z-10 w-0.5 rounded-full bg-primary"
						aria-hidden="true"
					></span>
				{/if}
			</div>
		{/each}
	</div>

	<Button
		variant="ghost"
		size="icon-xs"
		class="mb-1.5 shrink-0 text-muted-foreground"
		onclick={onNew}
		title="New project"
		aria-label="New project"
	>
		<Plus class="size-3.5" />
	</Button>
</div>

{#if tabMenu}
	{@const menuId = tabMenu.id}
	{@const canClose = !(
		editor.projects.length === 1 && !editor.isProjectModified(menuId)
	)}
	<div
		bind:this={tabMenuElement}
		data-project-menu
		class="fixed z-50 w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-lg"
		role="menu"
		aria-label="Project tab actions"
		style:left={`${tabMenu.x}px`}
		style:top={`${tabMenu.y}px`}
	>
		<button
			type="button"
			role="menuitem"
			class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors outline-none hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40"
			disabled={!canClose}
			onclick={() => closeFromTabMenu(menuId)}
		>
			<X class="size-3.5 text-muted-foreground" />
			Close
		</button>
		<button
			type="button"
			role="menuitem"
			class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors outline-none hover:bg-accent hover:text-accent-foreground"
			onclick={() => duplicateTabView(menuId)}
		>
			<Columns2 class="size-3.5 text-muted-foreground" />
			Duplicate View
		</button>
	</div>
{/if}

<Dialog.Root bind:open={closeDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Close “{pendingName}”?</Dialog.Title>
			<Dialog.Description>
				This project has unsaved changes. Closing it will discard them.
			</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer>
			<Button variant="outline" onclick={cancelClose}>Cancel</Button>
			<Button variant="destructive" onclick={confirmClose}>
				Close without saving
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<svelte:window
	onpointerdown={handleWindowPointerDown}
	onkeydown={handleWindowKeydown}
/>
