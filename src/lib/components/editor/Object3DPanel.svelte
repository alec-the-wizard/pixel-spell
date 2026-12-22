<script lang="ts">
	import Box from "@lucide/svelte/icons/box";
	import Camera from "@lucide/svelte/icons/camera";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import Circle from "@lucide/svelte/icons/circle";
	import CloudSun from "@lucide/svelte/icons/cloud-sun";
	import Cylinder from "@lucide/svelte/icons/cylinder";
	import Donut from "@lucide/svelte/icons/donut";
	import Lightbulb from "@lucide/svelte/icons/lightbulb";
	import PackageOpen from "@lucide/svelte/icons/package-open";
	import PackagePlus from "@lucide/svelte/icons/package-plus";
	import Pill from "@lucide/svelte/icons/pill";
	import Plus from "@lucide/svelte/icons/plus";
	import Spotlight from "@lucide/svelte/icons/spotlight";
	import Square from "@lucide/svelte/icons/square";
	import Sun from "@lucide/svelte/icons/sun";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import Triangle from "@lucide/svelte/icons/triangle";
	import Type from "@lucide/svelte/icons/type";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import {
		ensureCustomFontLibraryLoaded,
		ensureTextFontLoaded,
		fontLibrary,
	} from "$lib/editor/font-library.svelte.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { MODEL_FILE_ACCEPT } from "$lib/editor/model3d-import.js";
	import {
		CAMERA_PROPERTY_DESCRIPTORS,
		ENVIRONMENT_PROPERTY_DESCRIPTORS,
		OBJECT_CREATE_TYPES,
		OBJECT_TYPE_LABELS,
		objectPropertyDescriptors,
		type Object3DType,
		type ObjectPropertyDescriptor,
		type SceneObject3D,
	} from "$lib/editor/scene3d.js";
	import { cn } from "$lib/utils.js";
	import Object3DPropertyRow from "./Object3DPropertyRow.svelte";

	const LIGHT_TYPES: Object3DType[] = [
		"directional-light",
		"spot-light",
		"omni-light",
	];
	const PRIMITIVE_TYPES = OBJECT_CREATE_TYPES.filter(
		(type) => type !== "mesh" && !LIGHT_TYPES.includes(type),
	);

	let {
		orientation = "vertical",
	}: { orientation?: "vertical" | "horizontal" } = $props();
	let horizontal = $derived(orientation === "horizontal");

	let modelInput = $state<HTMLInputElement | null>(null);
	let modelImporting = $state(false);

	$effect(() => {
		void ensureCustomFontLibraryLoaded();
	});

	$effect(() => {
		void fontLibrary.customLoaded;
		void fontLibrary.revision;
		for (const font of fontLibrary.custom) {
			void ensureTextFontLoaded(font.id);
		}
	});

	const OBJECT_ICON: Record<Object3DType, typeof Box> = {
		box: Box,
		sphere: Circle,
		capsule: Pill,
		cylinder: Cylinder,
		prism: Triangle,
		torus: Donut,
		plane: Square,
		text: Type,
		mesh: PackageOpen,
		"directional-light": Sun,
		"spot-light": Spotlight,
		"omni-light": Lightbulb,
	};

	let scene = $derived(editor.active3dScene);
	let layer = $derived(editor.active3dLayer);
	let rows = $derived(editor.object3dTree);
	let selectedId = $derived(editor.active3dObjectId);
	let selectedObject = $derived(editor.active3dResolvedObject);
	let selectedBase = $derived(editor.active3dObject);

	function addObject(type: Object3DType): void {
		if (type === "mesh") {
			modelInput?.click();
			return;
		}
		editor.add3dObject(type);
	}

	async function onModelFiles(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		input.value = "";
		if (files.length === 0) return;
		modelImporting = true;
		try {
			await editor.import3dModelFiles(files);
		} catch (error) {
			window.alert(error instanceof Error ? error.message : String(error));
		} finally {
			modelImporting = false;
		}
	}

	function removeSelected(): void {
		if (!selectedId) return;
		editor.remove3dObject(selectedId);
	}

	function iconFor(type: Object3DType) {
		return OBJECT_ICON[type] ?? Box;
	}

	interface PropertySection {
		title: string;
		targetId: string;
		descriptors: ObjectPropertyDescriptor[];
	}

	function sectionsForObject(object: SceneObject3D): PropertySection[] {
		const descriptors = objectPropertyDescriptors(object);
		const transform: ObjectPropertyDescriptor[] = [];
		const mesh: ObjectPropertyDescriptor[] = [];
		const light: ObjectPropertyDescriptor[] = [];
		const materials = new Map<string, ObjectPropertyDescriptor[]>();
		const lightPaths = new Set([
			"light_color",
			"light_energy",
			"light_specular",
			"light_indirect_energy",
			"shadow_enabled",
			"shadow_opacity",
			"shadow_blur",
			"shadow_bias",
			"sky_mode",
			"omni_range",
			"omni_attenuation",
			"spot_range",
			"spot_attenuation",
			"spot_angle",
			"spot_angle_attenuation",
		]);
		for (const descriptor of descriptors) {
			const path = descriptor.path;
			if (lightPaths.has(path)) {
				light.push(descriptor);
				continue;
			}
			const materialMatch = path.match(
				/^(mesh:(?:surface_(\d+)\/)?)material:/,
			);
			if (materialMatch) {
				const prefix = materialMatch[1]!;
				const list = materials.get(prefix) ?? [];
				list.push(descriptor);
				materials.set(prefix, list);
				continue;
			}
			if (path.startsWith("mesh:")) {
				mesh.push(descriptor);
				continue;
			}
			transform.push(descriptor);
		}
		const sections: PropertySection[] = [];
		if (transform.length > 0) {
			sections.push({ title: "Transform", targetId: object.id, descriptors: transform });
		}
		if (light.length > 0) {
			sections.push({
				title: OBJECT_TYPE_LABELS[object.type],
				targetId: object.id,
				descriptors: light,
			});
		}
		if (mesh.length > 0) {
			sections.push({
				title: object.type === "text" ? "Text mesh" : "Mesh",
				targetId: object.id,
				descriptors: mesh,
			});
		}
		for (const [prefix, list] of materials) {
			const surfaceMatch = prefix.match(/^mesh:surface_(\d+)\//);
			const title = surfaceMatch
				? `Surface ${Number(surfaceMatch[1]) + 1} material`
				: "Material";
			sections.push({ title, targetId: object.id, descriptors: list });
		}
		if (object.type === "mesh" && (object.surfaces?.length ?? 0) === 0) {
			sections.push({
				title: "Mesh",
				targetId: object.id,
				descriptors: [],
			});
		}
		return sections;
	}

	let sections = $derived.by<PropertySection[]>(() => {
		if (!scene || !selectedBase) return [];
		void editor.revision;
		const object = editor.active3dResolvedObject ?? selectedBase;
		return sectionsForObject(object);
	});

	let totalTriangles = $derived.by(() => {
		void editor.revision;
		const object = editor.active3dResolvedObject ?? selectedBase;
		if (!object) return 0;
		let count = 0;
		for (const surface of object.surfaces ?? []) {
			count += Math.floor(surface.indices.length / 3);
		}
		return count;
	});
</script>

<header class="flex h-11 shrink-0 items-center gap-2 border-b px-3">
	<div class="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
		<Box class="size-4" />
	</div>
	<div class="min-w-0 flex-1">
		<div class="flex items-center gap-1.5">
			<span class="truncate text-xs font-medium">3D Objects</span>
			{#if scene}
				<span class="truncate font-mono text-[0.625rem] text-muted-foreground">
					{scene.objects.length}
				</span>
			{/if}
		</div>
		<p class="truncate text-[0.625rem] text-muted-foreground">
			{layer ? `${layer.name} · Frame ${editor.activeFrame + 1}` : "No 3D layer selected"}
		</p>
	</div>
	<Button
		variant="ghost"
		size="icon-xs"
		class="shrink-0 text-muted-foreground"
		onclick={() => editor.setShow3dObjects(false)}
		title="Hide 3D Objects panel"
		aria-label="Hide 3D Objects panel"
	>
		<ChevronDown class="size-3.5" />
	</Button>
</header>

{#if !layer || !scene}
	<div class="grid flex-1 place-items-center p-6 text-center">
		<div class="grid gap-2">
			<p class="text-sm font-medium">No 3D layer active</p>
			<p class="max-w-56 text-xs text-muted-foreground">
				Select a 3D layer or add one from the timeline to edit its objects.
			</p>
			<Button size="sm" onclick={() => editor.add3dLayer()}>
				<PackagePlus class="size-4" />
				Add 3D Layer
			</Button>
		</div>
	</div>
{:else}
	<div
		class={cn(
			"flex min-h-0 min-w-0 flex-1",
			horizontal ? "flex-row" : "flex-col",
		)}
	>
		<!-- First half: object list and add/remove controls -->
		<section
			class={cn(
				"flex min-h-0 min-w-0 flex-1 basis-0 flex-col",
				horizontal ? "border-r" : "border-b",
			)}
		>
			<div class="flex h-9 shrink-0 items-center gap-1 border-b px-2">
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="outline"
								size="xs"
								class="h-7 min-w-0 flex-1 justify-between gap-1 px-2 text-[0.6875rem]"
								title="Add a new 3D object, light, or model"
							>
								<span class="flex items-center gap-1.5 truncate">
									<Plus class="size-3.5" />
									Add 3D object
								</span>
								<ChevronDown class="size-3 shrink-0 opacity-70" />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content class="max-h-80 w-52 overflow-y-auto" align="start">
						<DropdownMenu.Label>Primitives &amp; text</DropdownMenu.Label>
						{#each PRIMITIVE_TYPES as type (type)}
							{@const Icon = iconFor(type)}
							<DropdownMenu.Item onSelect={() => addObject(type)}>
								<Icon class="size-3.5 text-muted-foreground" />
								{OBJECT_TYPE_LABELS[type]}
							</DropdownMenu.Item>
						{/each}
						<DropdownMenu.Separator />
						<DropdownMenu.Label>Models</DropdownMenu.Label>
						<DropdownMenu.Item onSelect={() => addObject("mesh")}>
							<PackageOpen class="size-3.5 text-muted-foreground" />
							Custom model…
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Label>Lights</DropdownMenu.Label>
						{#each LIGHT_TYPES as type (type)}
							{@const Icon = iconFor(type)}
							<DropdownMenu.Item onSelect={() => addObject(type)}>
								<Icon class="size-3.5 text-muted-foreground" />
								{OBJECT_TYPE_LABELS[type]}
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
				<Button
					variant="ghost"
					size="icon-xs"
					class="size-7 shrink-0 text-muted-foreground hover:text-destructive"
					disabled={!selectedId}
					onclick={removeSelected}
					title={selectedId ? "Remove selected 3D object" : "Select an object to remove it"}
					aria-label="Remove selected 3D object"
				>
					<Trash2 class="size-3.5" />
				</Button>
				<input
					bind:this={modelInput}
					type="file"
					accept={MODEL_FILE_ACCEPT}
					multiple
					class="hidden"
					onchange={onModelFiles}
				/>
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto p-1.5">
				<button
					type="button"
					class={cn(
						"flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[0.6875rem] transition-colors",
						selectedId === null
							? "bg-primary/15 text-foreground"
							: "text-muted-foreground hover:bg-muted/60",
					)}
					onclick={() => editor.select3dObject(null)}
					title="Camera & Environment properties"
				>
					<Camera class="size-3.5 shrink-0 text-muted-foreground" />
					<span class="min-w-0 flex-1 truncate">Scene</span>
					<span class="shrink-0 text-[0.5625rem] text-muted-foreground">Camera · Environment</span>
				</button>
				{#if rows.length === 0}
					<div class="mt-3 rounded-md border border-dashed p-3 text-center">
						<p class="text-[0.6875rem] text-muted-foreground">
							No 3D objects yet. Use <span class="font-medium text-foreground">Add 3D object</span>
							to add a primitive, light, text, or model.
						</p>
					</div>
				{:else}
					<div class="mt-1 space-y-0.5" role="listbox" aria-label="3D objects">
						{#each rows as row (row.object.id)}
							{@const Icon = iconFor(row.object.type)}
							<button
								type="button"
								role="option"
								aria-selected={selectedId === row.object.id}
								class={cn(
									"flex w-full items-center gap-1.5 rounded-md py-1.5 pr-2 text-left text-[0.6875rem] transition-colors",
									selectedId === row.object.id
										? "bg-primary/15 text-foreground"
										: row.object.visible
											? "text-foreground/90 hover:bg-muted/60"
											: "text-muted-foreground/70 hover:bg-muted/60",
								)}
								style:padding-left={`${8 + row.depth * 14}px`}
								onclick={() => editor.select3dObject(row.object.id)}
								title={`${row.object.name} · ${OBJECT_TYPE_LABELS[row.object.type]}`}
							>
								<Icon class="size-3.5 shrink-0 text-muted-foreground" />
								<span class="min-w-0 flex-1 truncate">{row.object.name}</span>
								<span class="shrink-0 text-[0.5625rem] text-muted-foreground">
									{OBJECT_TYPE_LABELS[row.object.type]}
								</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</section>

		<!-- Second half: selected object / camera & environment properties -->
		<section class="flex min-h-0 min-w-0 flex-1 basis-0 flex-col">
			<div class="flex h-8 shrink-0 items-center justify-between gap-2 border-b px-2.5">
				<span class="truncate text-[0.6875rem] font-medium">
					{#if selectedBase}
						{selectedBase.name}
					{:else}
						Camera &amp; Environment
					{/if}
				</span>
				<span class="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[0.5625rem] text-muted-foreground">
					Frame {editor.activeFrame + 1} keys
				</span>
			</div>
			<div class="min-h-0 flex-1 space-y-3 overflow-y-auto p-2.5">
				{#if selectedBase && selectedObject}
					{#if selectedBase.type === "mesh"}
						<div class="rounded-md border border-dashed px-2 py-1.5 text-[0.625rem] text-muted-foreground">
							{selectedObject.surfaces?.length ?? 0} surface{(selectedObject.surfaces?.length ?? 0) === 1 ? "" : "s"}
							· {totalTriangles} triangles
						</div>
					{/if}
					{#each sections as section (section.title)}
						<div class="space-y-2">
							<div class="flex items-center gap-1.5">
								<span class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
									{section.title}
								</span>
								<span class="h-px flex-1 bg-border"></span>
							</div>
							{#if section.descriptors.length === 0}
								<p class="text-[0.625rem] text-muted-foreground">
									Import an OBJ, glTF, or GLB model to add geometry.
								</p>
							{:else}
								<div class="grid gap-2">
									{#each section.descriptors as descriptor (descriptor.path)}
										<Object3DPropertyRow
											targetId={section.targetId}
											{descriptor}
										/>
									{/each}
								</div>
							{/if}
						</div>
					{/each}
				{:else}
					<div class="rounded-md border border-dashed px-2 py-1.5 text-[0.625rem] text-muted-foreground">
						No object selected. Edit the shared camera and world environment
						below, or click a 3D object to edit its properties.
					</div>
					<div class="space-y-2">
						<div class="flex items-center gap-1.5">
							<Camera class="size-3 text-muted-foreground" />
							<span class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
								Camera
							</span>
							<span class="h-px flex-1 bg-border"></span>
						</div>
						<div class="grid gap-2">
							{#each CAMERA_PROPERTY_DESCRIPTORS as descriptor (descriptor.path)}
								<Object3DPropertyRow targetId="camera" {descriptor} />
							{/each}
						</div>
					</div>
					<div class="space-y-2">
						<div class="flex items-center gap-1.5">
							<CloudSun class="size-3 text-muted-foreground" />
							<span class="text-[0.625rem] font-semibold uppercase tracking-wide text-muted-foreground">
								Environment
							</span>
							<span class="h-px flex-1 bg-border"></span>
						</div>
						<div class="grid gap-2">
							{#each ENVIRONMENT_PROPERTY_DESCRIPTORS as descriptor (descriptor.path)}
								<Object3DPropertyRow targetId="environment" {descriptor} />
							{/each}
						</div>
					</div>
				{/if}
				{#if modelImporting}
					<p class="text-[0.625rem] text-muted-foreground">Loading model…</p>
				{/if}
			</div>
		</section>
	</div>
{/if}
