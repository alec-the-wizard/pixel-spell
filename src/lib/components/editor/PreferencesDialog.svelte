<script lang="ts">
	import Accessibility from "@lucide/svelte/icons/accessibility";
	import ArrowLeftRight from "@lucide/svelte/icons/arrow-left-right";
	import Check from "@lucide/svelte/icons/check";
	import Download from "@lucide/svelte/icons/download";
	import FileCog from "@lucide/svelte/icons/file-cog";
	import Grid2x2 from "@lucide/svelte/icons/grid-2x2";
	import Monitor from "@lucide/svelte/icons/monitor";
	import Moon from "@lucide/svelte/icons/moon";
	import Palette from "@lucide/svelte/icons/palette";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import Sun from "@lucide/svelte/icons/sun";
	import Upload from "@lucide/svelte/icons/upload";
	import { untrack } from "svelte";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as Dialog from "$lib/components/ui/dialog/index.js";
	import { Input } from "$lib/components/ui/input/index.js";
	import { Label } from "$lib/components/ui/label/index.js";
	import { Slider } from "$lib/components/ui/slider/index.js";
	import { Switch } from "$lib/components/ui/switch/index.js";
	import {
		EXPORT_SETTINGS_FILENAME,
		loadStoredExportConfig,
		parseExportSettingsIni,
		resolveExportConfig,
		serializeExportConfig,
	} from "$lib/editor/export-settings.js";
	import { importStoredExportSettings } from "$lib/editor/export-settings-store.svelte.js";
	import {
		CHECKER_PIXEL_MAX,
		CHECKER_PIXEL_MIN,
		CUSTOM_THEME_FIELDS,
		DEFAULT_CHECKER_PIXEL_HEIGHT,
		DEFAULT_CHECKER_PIXEL_WIDTH,
		normalizeCheckerPixelSize,
		preferences,
		UI_SCALE_MAX,
		UI_SCALE_MIN,
		UI_SCALE_STEP,
		type CheckerMode,
		type ThemeMode,
	} from "$lib/editor/preferences.svelte.js";
	import {
		GLOBAL_SETTINGS_FILENAME,
		applyGlobalSettingsIni,
		serializeGlobalSettingsIni,
	} from "$lib/editor/settings-files.js";
	import { cn } from "$lib/utils.js";
	import PreferenceColorInput from "./PreferenceColorInput.svelte";

	let { open = $bindable(false) } = $props();

	type CategoryId =
		| "general"
		| "theme"
		| "canvas"
		| "accessibility"
		| "presets"
		| "reset";

	const CATEGORIES: {
		id: CategoryId;
		label: string;
		description: string;
		icon: typeof Settings2;
	}[] = [
		{
			id: "general",
			label: "General",
			description: "Interface scale and startup behavior.",
			icon: Settings2,
		},
		{
			id: "theme",
			label: "Theme",
			description: "Light, dark, or a custom color scheme.",
			icon: Palette,
		},
		{
			id: "canvas",
			label: "Canvas",
			description: "Checkerboard behavior and colors.",
			icon: Grid2x2,
		},
		{
			id: "accessibility",
			label: "Accessibility",
			description: "Motion and comfort settings.",
			icon: Accessibility,
		},
		{
			id: "presets",
			label: "Presets",
			description: "Import and export portable .ini settings files.",
			icon: FileCog,
		},
		{
			id: "reset",
			label: "Reset",
			description: "Restore settings to their defaults.",
			icon: RotateCcw,
		},
	];

	const THEME_OPTIONS: {
		id: ThemeMode;
		label: string;
		description: string;
		icon: typeof Sun;
	}[] = [
		{
			id: "light",
			label: "Light",
			description: "Bright workspace chrome.",
			icon: Sun,
		},
		{
			id: "dark",
			label: "Dark",
			description: "Dim workspace chrome.",
			icon: Moon,
		},
		{
			id: "custom",
			label: "Custom",
			description: "Choose your own colors.",
			icon: Palette,
		},
	];

	const CHECKER_MODES: {
		id: CheckerMode;
		label: string;
		description: string;
		icon: typeof Monitor;
	}[] = [
		{
			id: "screen",
			label: "Screen space",
			description: "Checker squares keep the same size at every zoom level.",
			icon: Monitor,
		},
		{
			id: "pixel",
			label: "Pixel aligned",
			description: "Checker squares stay anchored to canvas pixels and scale with zoom.",
			icon: Grid2x2,
		},
	];

	const RESET_SECTIONS: {
		id: "general" | "theme" | "canvas" | "accessibility";
		label: string;
		description: string;
		isDefault: () => boolean;
		reset: () => void;
	}[] = [
		{
			id: "general",
			label: "General",
			description: "Interface scale and startup behavior.",
			isDefault: () => preferences.generalIsDefault,
			reset: () => preferences.resetGeneral(),
		},
		{
			id: "theme",
			label: "Theme",
			description: "Theme mode and custom theme colors.",
			isDefault: () => preferences.themeIsDefault,
			reset: () => preferences.resetTheme(),
		},
		{
			id: "canvas",
			label: "Canvas",
			description: "Checkerboard behavior and colors.",
			isDefault: () => preferences.canvasIsDefault,
			reset: () => preferences.resetCanvas(),
		},
		{
			id: "accessibility",
			label: "Accessibility",
			description: "Reduced motion setting.",
			isDefault: () => preferences.accessibilityIsDefault,
			reset: () => preferences.resetAccessibility(),
		},
	];

	let activeCategory = $state<CategoryId>("general");
	let globalSettingsInput = $state<HTMLInputElement>();
	let exportSettingsInput = $state<HTMLInputElement>();
	let presetsStatus = $state<{
		kind: "success" | "error";
		message: string;
	} | null>(null);

	function downloadTextFile(filename: string, text: string): void {
		const url = URL.createObjectURL(
			new Blob([text], { type: "text/plain;charset=utf-8" }),
		);
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		link.rel = "noopener";
		document.body.appendChild(link);
		link.click();
		link.remove();
		window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
	}

	function exportGlobalSettings(): void {
		downloadTextFile(GLOBAL_SETTINGS_FILENAME, serializeGlobalSettingsIni());
		presetsStatus = {
			kind: "success",
			message: `Exported global settings to ${GLOBAL_SETTINGS_FILENAME}.`,
		};
	}

	function exportPresetSettings(): void {
		const config = resolveExportConfig(loadStoredExportConfig());
		downloadTextFile(EXPORT_SETTINGS_FILENAME, serializeExportConfig(config));
		presetsStatus = {
			kind: "success",
			message: `Exported export settings to ${EXPORT_SETTINGS_FILENAME}.`,
		};
	}

	async function onGlobalSettingsInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		try {
			const result = applyGlobalSettingsIni(await file.text());
			if (!result.recognized) {
				presetsStatus = {
					kind: "error",
					message: "That file does not contain Pixel Spell global settings.",
				};
				return;
			}
			presetsStatus = {
				kind: "success",
				message: `Imported ${result.applied} setting${result.applied === 1 ? "" : "s"} from ${file.name}.`,
			};
		} catch {
			presetsStatus = {
				kind: "error",
				message: "That settings file could not be read.",
			};
		}
	}

	async function onExportSettingsInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;
		try {
			const partial = parseExportSettingsIni(await file.text());
			if (Object.keys(partial).length === 0) {
				presetsStatus = {
					kind: "error",
					message: "That file does not contain Pixel Spell export settings.",
				};
				return;
			}
			importStoredExportSettings(partial);
			presetsStatus = {
				kind: "success",
				message: `Imported export settings from ${file.name}.`,
			};
		} catch {
			presetsStatus = {
				kind: "error",
				message: "That settings file could not be read.",
			};
		}
	}

	let activeInfo = $derived(
		CATEGORIES.find((category) => category.id === activeCategory) ??
			CATEGORIES[0]!,
	);

	let checkerWidthText = $state(
		untrack(() => String(preferences.checkerPixelWidth)),
	);
	let checkerHeightText = $state(
		untrack(() => String(preferences.checkerPixelHeight)),
	);

	$effect(() => {
		checkerWidthText = String(preferences.checkerPixelWidth);
	});

	$effect(() => {
		checkerHeightText = String(preferences.checkerPixelHeight);
	});

	function handleCheckerWidthInput(event: Event): void {
		const text = (event.currentTarget as HTMLInputElement).value;
		checkerWidthText = text;
		if (text.trim() === "") return;
		const value = Number(text);
		if (!Number.isFinite(value)) return;
		preferences.setCheckerPixelWidth(value);
	}

	function commitCheckerWidth(): void {
		const value = normalizeCheckerPixelSize(
			checkerWidthText,
			preferences.checkerPixelWidth,
		);
		preferences.setCheckerPixelWidth(value);
		checkerWidthText = String(preferences.checkerPixelWidth);
	}

	function handleCheckerHeightInput(event: Event): void {
		const text = (event.currentTarget as HTMLInputElement).value;
		checkerHeightText = text;
		if (text.trim() === "") return;
		const value = Number(text);
		if (!Number.isFinite(value)) return;
		preferences.setCheckerPixelHeight(value);
	}

	function commitCheckerHeight(): void {
		const value = normalizeCheckerPixelSize(
			checkerHeightText,
			preferences.checkerPixelHeight,
		);
		preferences.setCheckerPixelHeight(value);
		checkerHeightText = String(preferences.checkerPixelHeight);
	}

	function handleReducedMotionChange(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		preferences.setReducedMotion(input.checked);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		class="max-h-[calc(100svh-2rem)] gap-0 overflow-hidden p-0 sm:max-w-3xl"
	>
		<div class="flex min-h-[26rem] max-h-[calc(100svh-2rem)] min-w-0">
			<aside class="flex w-44 shrink-0 flex-col border-r bg-muted/25 p-3">
				<Dialog.Header class="gap-1 px-1 pb-3">
					<Dialog.Title class="text-sm font-semibold">Preferences</Dialog.Title>
					<Dialog.Description class="text-[0.6875rem]">
						Workspace settings.
					</Dialog.Description>
				</Dialog.Header>
				<nav class="grid gap-1" aria-label="Preference categories">
					{#each CATEGORIES as category (category.id)}
						{@const Icon = category.icon}
						<button
							type="button"
							class={cn(
								"flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
								activeCategory === category.id
									? "bg-accent font-medium text-foreground"
									: "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
							)}
							aria-current={activeCategory === category.id ? "page" : undefined}
							onclick={() => (activeCategory = category.id)}
						>
							<Icon class="size-3.5 shrink-0" />
							<span class="truncate">{category.label}</span>
						</button>
					{/each}
				</nav>
			</aside>

			<div class="flex min-h-0 min-w-0 flex-1 flex-col">
				<div class="min-h-0 flex-1 overflow-y-auto p-5 pr-10">
					<div class="grid gap-4">
						<div class="grid gap-1">
							<h2 class="text-sm font-semibold">{activeInfo.label}</h2>
							<p class="text-xs text-muted-foreground">
								{activeInfo.description}
							</p>
						</div>

						{#if activeCategory === "general"}
							<div class="grid gap-3">
								<section class="rounded-lg border">
									<div class="grid gap-3 p-3">
										<div class="flex items-start justify-between gap-3">
											<div class="grid gap-0.5">
												<span class="text-xs font-medium">Interface scale</span>
												<span class="text-[0.625rem] text-muted-foreground">
													Scales panels, controls, and text across the workspace.
												</span>
											</div>
											<span
												class="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[0.625rem] tabular-nums text-muted-foreground"
											>
												{preferences.uiScale}%
											</span>
										</div>
										<Slider
											type="single"
											min={UI_SCALE_MIN}
											max={UI_SCALE_MAX}
											step={UI_SCALE_STEP}
											value={preferences.uiScale}
											onValueChange={(value) =>
												preferences.setUiScale(value)}
											aria-label="Interface scale"
										/>
										<div
											class="flex justify-between font-mono text-[0.625rem] tabular-nums text-muted-foreground"
										>
											<span>{UI_SCALE_MIN}%</span>
											<span>150%</span>
											<span>{UI_SCALE_MAX}%</span>
										</div>
									</div>
								</section>

								<section class="rounded-lg border">
									<label
										class="flex cursor-pointer items-start justify-between gap-3 p-3"
									>
										<span class="grid gap-0.5">
											<span class="text-xs font-medium">
												Open last project on startup
											</span>
											<span class="text-[0.625rem] text-muted-foreground">
												Reopen the most recently active project when Pixel Spell
												starts. Unsaved recovery still appears first.
											</span>
										</span>
										<Switch
											checked={preferences.openLastProjectOnStartup}
											onCheckedChange={(checked) =>
												preferences.setOpenLastProjectOnStartup(checked)}
											aria-label="Open last project on startup"
											class="mt-0.5"
										/>
									</label>
								</section>
							</div>
						{:else if activeCategory === "theme"}
							<div class="grid gap-3">
								<div class="grid grid-cols-3 gap-2">
									{#each THEME_OPTIONS as option (option.id)}
										{@const Icon = option.icon}
										{@const selected = preferences.themeMode === option.id}
										<button
											type="button"
											class={cn(
												"flex flex-col items-start gap-2 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
												selected
													? "border-primary bg-primary/5 ring-1 ring-primary"
													: "hover:bg-accent/50",
											)}
											aria-pressed={selected}
											onclick={() => preferences.setThemeMode(option.id)}
										>
											<span class="flex w-full items-center justify-between">
												<Icon
													class={cn(
														"size-4",
														selected
															? "text-primary"
															: "text-muted-foreground",
													)}
												/>
												{#if selected}
													<Check class="size-3.5 text-primary" />
												{/if}
											</span>
											<span class="grid gap-0.5">
												<span class="text-xs font-medium">{option.label}</span>
												<span class="text-[0.625rem] text-muted-foreground">
													{option.description}
												</span>
											</span>
										</button>
									{/each}
								</div>

								{#if preferences.themeMode === "custom"}
									<section class="grid gap-3 rounded-lg border p-3">
										<div class="grid gap-0.5">
											<span class="text-xs font-medium">Custom colors</span>
											<span class="text-[0.625rem] text-muted-foreground">
												Changes apply immediately across the interface. Primary
												button text contrast is chosen automatically.
											</span>
										</div>
										<div class="grid gap-3 sm:grid-cols-2">
											{#each CUSTOM_THEME_FIELDS as field (field.key)}
												<PreferenceColorInput
													id={`preference-theme-${field.key}`}
													label={field.label}
													description={field.description}
													value={preferences.customTheme[field.key]}
													onchange={(value) =>
														preferences.setCustomThemeColor(field.key, value)}
												/>
											{/each}
										</div>
									</section>
								{:else}
									<p class="text-[0.625rem] text-muted-foreground">
										Choose Custom to pick your own workspace colors. The built-in
										Light and Dark themes follow the app palette.
									</p>
								{/if}
							</div>
						{:else if activeCategory === "canvas"}
							<div class="grid gap-3">
								<div class="grid grid-cols-2 gap-2">
									{#each CHECKER_MODES as option (option.id)}
										{@const Icon = option.icon}
										{@const selected = preferences.checkerMode === option.id}
										<button
											type="button"
											class={cn(
												"flex flex-col items-start gap-2 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
												selected
													? "border-primary bg-primary/5 ring-1 ring-primary"
													: "hover:bg-accent/50",
											)}
											aria-pressed={selected}
											onclick={() =>
												preferences.setCheckerMode(option.id)}
										>
											<span class="flex w-full items-center justify-between">
												<Icon
													class={cn(
														"size-4",
														selected
															? "text-primary"
															: "text-muted-foreground",
													)}
												/>
												{#if selected}
													<Check class="size-3.5 text-primary" />
												{/if}
											</span>
											<span class="grid gap-0.5">
												<span class="text-xs font-medium">{option.label}</span>
												<span class="text-[0.625rem] text-muted-foreground">
													{option.description}
												</span>
											</span>
										</button>
									{/each}
								</div>

								{#if preferences.checkerMode === "pixel"}
									<section class="grid gap-3 rounded-lg border p-3">
										<div class="grid gap-0.5">
											<span class="text-xs font-medium">Checker square size</span>
											<span class="text-[0.625rem] text-muted-foreground">
												Width and height of each checker square in canvas pixels.
												The checkerboard scales with canvas zoom.
											</span>
										</div>
										<div class="grid grid-cols-2 gap-3">
											<div class="grid gap-1.5">
												<Label for="preference-checker-width">Width</Label>
												<Input
													id="preference-checker-width"
													type="number"
													min={CHECKER_PIXEL_MIN}
													max={CHECKER_PIXEL_MAX}
													step={1}
													value={checkerWidthText}
													oninput={handleCheckerWidthInput}
													onblur={commitCheckerWidth}
													onkeydown={(event) => {
														if (event.key === "Enter") event.currentTarget.blur();
													}}
													class="h-8 font-mono text-xs tabular-nums"
												/>
												<span class="text-[0.625rem] text-muted-foreground">
													{CHECKER_PIXEL_MIN}–{CHECKER_PIXEL_MAX} px
												</span>
											</div>
											<div class="grid gap-1.5">
												<Label for="preference-checker-height">Height</Label>
												<Input
													id="preference-checker-height"
													type="number"
													min={CHECKER_PIXEL_MIN}
													max={CHECKER_PIXEL_MAX}
													step={1}
													value={checkerHeightText}
													oninput={handleCheckerHeightInput}
													onblur={commitCheckerHeight}
													onkeydown={(event) => {
														if (event.key === "Enter") event.currentTarget.blur();
													}}
													class="h-8 font-mono text-xs tabular-nums"
												/>
												<span class="text-[0.625rem] text-muted-foreground">
													{CHECKER_PIXEL_MIN}–{CHECKER_PIXEL_MAX} px
												</span>
											</div>
										</div>
										<p class="text-[0.625rem] text-muted-foreground">
											Defaults to {DEFAULT_CHECKER_PIXEL_WIDTH} ×
											{DEFAULT_CHECKER_PIXEL_HEIGHT} px. Width and height can
											differ to create rectangular checker squares.
										</p>
									</section>
								{/if}

								<section class="grid gap-3 rounded-lg border p-3">
									<div class="flex items-start justify-between gap-3">
										<div class="grid gap-0.5">
											<span class="text-xs font-medium">Checkerboard colors</span>
											<span class="text-[0.625rem] text-muted-foreground">
												These colors belong to the canvas and never follow the
												light, dark, or custom theme.
											</span>
										</div>
										<Button
											variant="ghost"
											size="xs"
											disabled={preferences.checkerLight === preferences.checkerDark}
											onclick={() => preferences.swapCheckerColors()}
											title="Swap checkerboard colors"
										>
											<ArrowLeftRight class="size-3" />
											Swap
										</Button>
									</div>

									<div class="grid gap-3 sm:grid-cols-2">
										<PreferenceColorInput
											id="preference-checker-light"
											label="Color 1"
											description="First checkerboard tone."
											value={preferences.checkerLight}
											onchange={(value) => preferences.setCheckerLight(value)}
										/>
										<PreferenceColorInput
											id="preference-checker-dark"
											label="Color 2"
											description="Second checkerboard tone."
											value={preferences.checkerDark}
											onchange={(value) => preferences.setCheckerDark(value)}
										/>
									</div>

									<div class="grid gap-1.5">
										<span class="text-[0.625rem] text-muted-foreground">
											Preview at 1× canvas zoom
										</span>
										<div
											class="checkerboard h-16 rounded-lg border"
											style={preferences.checkerMode === "pixel"
												? `--checker-tile-width: ${2 * preferences.checkerPixelWidth}px; --checker-tile-height: ${2 * preferences.checkerPixelHeight}px`
												: "--checker-tile-width: 16px; --checker-tile-height: 16px"}
											aria-hidden="true"
										></div>
									</div>
								</section>
							</div>
						{:else if activeCategory === "accessibility"}
							<div class="grid gap-3">
								<section class="rounded-lg border">
									<label
										class="flex cursor-pointer items-start justify-between gap-3 p-3"
									>
										<span class="grid gap-0.5">
											<span class="text-xs font-medium">Reduced motion</span>
											<span class="text-[0.625rem] text-muted-foreground">
												Disable smooth sliding animations when the Timeline,
												Tileset, and 3D Objects panels are shown or hidden.
											</span>
										</span>
										<input
											type="checkbox"
											class="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
											checked={preferences.reducedMotion}
											onchange={handleReducedMotionChange}
											aria-label="Reduced motion"
										/>
									</label>
								</section>
							</div>
						{:else if activeCategory === "presets"}
							<div class="grid gap-3">
								<section class="grid gap-3 rounded-lg border p-3">
									<div class="grid gap-0.5">
										<span class="text-xs font-medium">Global settings</span>
										<span class="text-[0.625rem] text-muted-foreground">
											Export or import workspace preferences, theme, grid,
											tools, keybindings, and other global options as
											<span class="font-mono text-foreground/80"
												>{GLOBAL_SETTINGS_FILENAME}</span
											>. Settings that are not present in the file stay
											unchanged.
										</span>
									</div>
									<div class="flex flex-wrap items-center gap-2">
										<Button
											variant="outline"
											size="sm"
											onclick={() => globalSettingsInput?.click()}
											title={`Import ${GLOBAL_SETTINGS_FILENAME}`}
										>
											<Upload class="size-3.5" />
											Import global settings
										</Button>
										<Button
											variant="outline"
											size="sm"
											onclick={exportGlobalSettings}
											title={`Download ${GLOBAL_SETTINGS_FILENAME}`}
										>
											<Download class="size-3.5" />
											Export global settings
										</Button>
									</div>
								</section>

								<section class="grid gap-3 rounded-lg border p-3">
									<div class="grid gap-0.5">
										<span class="text-xs font-medium">Export presets</span>
										<span class="text-[0.625rem] text-muted-foreground">
											Export or import the current export configuration as
											<span class="font-mono text-foreground/80"
												>{EXPORT_SETTINGS_FILENAME}</span
											>. Missing frames, layers, slices, or options are ignored
											when the file is applied to a document.
										</span>
									</div>
									<div class="flex flex-wrap items-center gap-2">
										<Button
											variant="outline"
											size="sm"
											onclick={() => exportSettingsInput?.click()}
											title={`Import ${EXPORT_SETTINGS_FILENAME}`}
										>
											<Upload class="size-3.5" />
											Import export settings
										</Button>
										<Button
											variant="outline"
											size="sm"
											onclick={exportPresetSettings}
											title={`Download ${EXPORT_SETTINGS_FILENAME}`}
										>
											<Download class="size-3.5" />
											Export export settings
										</Button>
									</div>
								</section>

								{#if presetsStatus}
									<p
										role="status"
										class={presetsStatus.kind === "error"
											? "text-[0.6875rem] text-destructive"
											: "text-[0.6875rem] text-muted-foreground"}
									>
										{presetsStatus.message}
									</p>
								{/if}

								<input
									bind:this={globalSettingsInput}
									type="file"
									accept=".ini,text/plain"
									class="hidden"
									onchange={onGlobalSettingsInput}
								/>
								<input
									bind:this={exportSettingsInput}
									type="file"
									accept=".ini,text/plain"
									class="hidden"
									onchange={onExportSettingsInput}
								/>
							</div>
						{:else}
							<div class="grid gap-3">
								<section
									class="flex items-start justify-between gap-3 rounded-lg border p-3"
								>
									<div class="grid gap-0.5">
										<span class="text-xs font-medium">Reset all settings</span>
										<span class="text-[0.625rem] text-muted-foreground">
											Restore General, Theme, Canvas, and Accessibility preferences
											to their defaults.
										</span>
									</div>
									<Button
										variant="destructive"
										size="sm"
										disabled={preferences.allDefault}
										onclick={() => preferences.resetAll()}
									>
										<RotateCcw class="size-3.5" />
										Reset all
									</Button>
								</section>

								<div class="grid gap-2">
									{#each RESET_SECTIONS as section (section.id)}
										<section
											class="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5"
										>
											<div class="grid gap-0.5">
												<span class="text-xs font-medium">{section.label}</span>
												<span class="text-[0.625rem] text-muted-foreground">
													{section.description}
												</span>
											</div>
											<Button
												variant="outline"
												size="sm"
												disabled={section.isDefault()}
												onclick={section.reset}
											>
												<RotateCcw class="size-3.5" />
												Reset {section.label.toLowerCase()}
											</Button>
										</section>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				</div>

				<div
					class="flex shrink-0 items-center justify-end border-t bg-muted/25 px-4 py-3"
				>
					<Button onclick={() => (open = false)}>Done</Button>
				</div>
			</div>
		</div>
	</Dialog.Content>
</Dialog.Root>
