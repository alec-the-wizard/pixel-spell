<script lang="ts">
	import Plus from "@lucide/svelte/icons/plus";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		MAX_TAG_NAME,
		MAX_TAG_REPEAT,
		TAG_DIRECTIONS,
		defaultTagColor,
		tagColor,
	} from "$lib/editor/tags.js";
	import type { AnimationTag, TagDirection } from "$lib/editor/types.js";
	import { cn } from "$lib/utils.js";

	let {
		open = $bindable(false),
		selectedTagId = $bindable<string | null>(null),
		createNew = false,
	} = $props();

	let mode = $state<"edit" | "create">("edit");
	let currentId = $state<string | null>(null);
	let name = $state("");
	let from = $state(1);
	let to = $state(1);
	let color = $state("#3b82f6");
	let direction = $state<"" | TagDirection>("");
	let repeat = $state<string | number>("");
	let userData = $state("");
	let error = $state<string | null>(null);
	let wasOpen = false;

	let tags = $derived(editor.tags);
	let frameCount = $derived(editor.doc.frames.length);

	function loadTag(tag: AnimationTag): void {
		mode = "edit";
		currentId = tag.id;
		selectedTagId = tag.id;
		name = tag.name;
		from = tag.from + 1;
		to = tag.to + 1;
		color = tagColor(tag);
		direction = tag.direction ?? "";
		repeat = tag.repeat ?? "";
		userData = tag.userData ?? "";
		error = null;
	}

	function startCreate(): void {
		mode = "create";
		currentId = null;
		selectedTagId = null;
		const selected = editor.selectedFrameIndices;
		const start =
			selected.length > 0 ? selected[0]! + 1 : editor.activeFrame + 1;
		const end =
			selected.length > 0
				? selected[selected.length - 1]! + 1
				: editor.activeFrame + 1;
		name = `Tag ${tags.length + 1}`;
		from = Math.min(start, end);
		to = Math.max(start, end);
		color = defaultTagColor(name);
		direction = "";
		repeat = "";
		userData = "";
		error = null;
	}

	$effect(() => {
		if (open && !wasOpen) {
			if (createNew) {
				startCreate();
				wasOpen = open;
				return;
			}
			const requested = selectedTagId
				? tags.find((tag) => tag.id === selectedTagId)
				: undefined;
			if (requested) {
				loadTag(requested);
			} else if (tags.length > 0) {
				const active = editor
					.tagsAtFrame(editor.activeFrame)
					.find((tag) => tags.some((item) => item.id === tag.id));
				loadTag(active ?? tags[0]!);
			} else {
				startCreate();
			}
		}
		wasOpen = open;
	});

	function apply(): void {
		const trimmedName = name.trim().slice(0, MAX_TAG_NAME);
		if (!trimmedName) {
			error = "Tag name cannot be empty.";
			return;
		}
		const start = Math.min(Number(from), Number(to));
		const end = Math.max(Number(from), Number(to));
		if (
			!Number.isFinite(start) ||
			!Number.isFinite(end) ||
			start < 1 ||
			end > frameCount
		) {
			error = `Frames must be between 1 and ${frameCount}.`;
			return;
		}
		const parsedRepeat =
			String(repeat ?? "").trim() === ""
				? null
				: Math.round(Number(repeat));
		if (
			parsedRepeat !== null &&
			(!Number.isFinite(parsedRepeat) ||
				parsedRepeat < 0 ||
				parsedRepeat > MAX_TAG_REPEAT)
		) {
			error = `Repeat must be between 0 and ${MAX_TAG_REPEAT}.`;
			return;
		}
		const options = {
			name: trimmedName,
			from: start - 1,
			to: end - 1,
			color,
			direction: direction || null,
			repeat: parsedRepeat,
			userData: userData.trim() || null,
		};
		if (mode === "create") {
			const created = editor.addTag({
				name: options.name,
				from: options.from,
				to: options.to,
				color: options.color,
				direction: options.direction ?? undefined,
				repeat: options.repeat ?? undefined,
				userData: options.userData ?? undefined,
			});
			if (!created) {
				error = "The tag could not be created.";
				return;
			}
			selectedTagId = created.id;
		} else if (currentId) {
			editor.updateTag(currentId, options);
		}
		open = false;
	}

	function removeCurrent(): void {
		if (!currentId) return;
		const index = tags.findIndex((tag) => tag.id === currentId);
		if (index < 0) return;
		editor.deleteTag(currentId);
		const next = editor.tags[Math.min(index, editor.tags.length - 1)];
		if (next) loadTag(next);
		else startCreate();
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Animation tags</Dialog.Title>
			<Dialog.Description>
				Tags are named frame ranges. Ranges may overlap and each tag can have its own color,
				direction, repeat count, and user data.
			</Dialog.Description>
		</Dialog.Header>

		<div class="grid gap-4">
			<div class="grid gap-2">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium">Tags</span>
					<Button variant="outline" size="sm" onclick={startCreate}>
						<Plus class="size-3.5" />
						New tag
					</Button>
				</div>
				<div class="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-md border p-2">
					{#if tags.length === 0}
						<span class="text-xs text-muted-foreground">No tags yet.</span>
					{/if}
					{#each tags as tag (tag.id)}
						<button
							type="button"
							class={cn(
								"flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-left text-xs transition-colors hover:bg-accent",
								mode === "edit" && currentId === tag.id
									? "border-primary bg-primary/10"
									: "border-border",
							)}
							onclick={() => loadTag(tag)}
							title={`${tag.name} · frames ${tag.from + 1}–${tag.to + 1}`}
						>
							<span
								class="size-2 shrink-0 rounded-full"
								style:background={tagColor(tag)}
							></span>
							<span class="truncate">{tag.name}</span>
							<span class="shrink-0 font-mono text-[0.625rem] text-muted-foreground">
								{tag.from + 1}–{tag.to + 1}
							</span>
						</button>
					{/each}
				</div>
			</div>

			<div class="grid gap-4 rounded-md border p-3">
				<div class="flex items-center justify-between gap-2">
					<span class="text-xs font-medium">
						{mode === "create" ? "New tag" : "Tag properties"}
					</span>
					{#if mode === "edit" && currentId}
						<Button
							variant="ghost"
							size="sm"
							class="text-destructive hover:text-destructive"
							onclick={removeCurrent}
						>
							<Trash2 class="size-3.5" />
							Delete
						</Button>
					{/if}
				</div>

				<div class="grid gap-1.5">
					<Label for="tag-name">Name</Label>
					<Input
						id="tag-name"
						bind:value={name}
						maxlength={MAX_TAG_NAME}
						autocomplete="off"
					/>
				</div>

				<div class="grid grid-cols-3 gap-3">
					<div class="grid gap-1.5">
						<Label for="tag-from">From frame</Label>
						<Input
							id="tag-from"
							type="number"
							min={1}
							max={frameCount}
							bind:value={from}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="tag-to">To frame</Label>
						<Input
							id="tag-to"
							type="number"
							min={1}
							max={frameCount}
							bind:value={to}
						/>
					</div>
					<div class="grid gap-1.5">
						<Label for="tag-color">Color</Label>
						<div class="flex items-center gap-2">
							<input
								id="tag-color"
								type="color"
								class="h-9 w-12 cursor-pointer rounded-md border bg-background p-1"
								bind:value={color}
							/>
							<Input bind:value={color} maxlength={7} class="font-mono text-xs" />
						</div>
					</div>
				</div>

				<div class="grid grid-cols-2 gap-3">
					<div class="grid gap-1.5">
						<Label for="tag-direction">Direction</Label>
						<select
							id="tag-direction"
							class="h-9 rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
							bind:value={direction}
						>
							<option value="">Use document mode</option>
							{#each TAG_DIRECTIONS as option (option.id)}
								<option value={option.id}>{option.label}</option>
							{/each}
						</select>
					</div>
					<div class="grid gap-1.5">
						<Label for="tag-repeat">Repeat</Label>
						<Input
							id="tag-repeat"
							type="number"
							min={0}
							max={MAX_TAG_REPEAT}
							bind:value={repeat}
							placeholder="Document loop setting"
						/>
					</div>
				</div>

				<div class="grid gap-1.5">
					<Label for="tag-user-data">User data</Label>
					<Input
						id="tag-user-data"
						bind:value={userData}
						maxlength={500}
						placeholder="Optional metadata"
						autocomplete="off"
					/>
				</div>
			</div>

			{#if error}
				<p class="text-xs text-destructive">{error}</p>
			{/if}
		</div>

		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<Button onclick={apply}>{mode === "create" ? "Create" : "Apply"}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
