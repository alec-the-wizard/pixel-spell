<script lang="ts">
	import { onMount, untrack } from "svelte";
	import FileUp from "@lucide/svelte/icons/file-up";
	import * as Tooltip from "$lib/components/ui/tooltip/index.js";
	import AboutDialog from "$lib/components/editor/AboutDialog.svelte";
	import ColorBlindnessDialog from "$lib/components/editor/ColorBlindnessDialog.svelte";
	import ColorReplaceDialog from "$lib/components/editor/ColorReplaceDialog.svelte";
	import CommandPalette from "$lib/components/editor/CommandPalette.svelte";
	import CustomShaderDialog from "$lib/components/editor/CustomShaderDialog.svelte";
	import DropShadowDialog from "$lib/components/editor/DropShadowDialog.svelte";
	import DitherDialog from "$lib/components/editor/DitherDialog.svelte";
	import EffectFxDialog from "$lib/components/editor/EffectFxDialog.svelte";
	import GradientMapDialog from "$lib/components/editor/GradientMapDialog.svelte";
	import GrayscaleDialog from "$lib/components/editor/GrayscaleDialog.svelte";
	import GridSettingsDialog from "$lib/components/editor/GridSettingsDialog.svelte";
	import HistoryDialog from "$lib/components/editor/HistoryDialog.svelte";
	import LazyExportDialog from "$lib/components/editor/LazyExportDialog.svelte";
	import LazyTimelapseDialog from "$lib/components/editor/LazyTimelapseDialog.svelte";
	import LazyImportDialog from "$lib/components/editor/LazyImportDialog.svelte";
	import OutlineDialog from "$lib/components/editor/OutlineDialog.svelte";
	import PreferencesDialog from "$lib/components/editor/PreferencesDialog.svelte";
	import RecoveryDialog from "$lib/components/editor/RecoveryDialog.svelte";
	import TimelineDock from "$lib/components/editor/TimelineDock.svelte";
	import TweeningDialog from "$lib/components/editor/TweeningDialog.svelte";
	import TilesetDock from "$lib/components/editor/TilesetDock.svelte";
	import Object3DDock from "$lib/components/editor/Object3DDock.svelte";
	import TextureEditorDialog from "$lib/components/editor/TextureEditorDialog.svelte";
	import TilePropertiesDialog from "$lib/components/editor/TilePropertiesDialog.svelte";
	import TilesetExportDialog from "$lib/components/editor/TilesetExportDialog.svelte";
	import TilesetImportDialog from "$lib/components/editor/TilesetImportDialog.svelte";
	import ProjectPropertiesDialog from "$lib/components/editor/ProjectPropertiesDialog.svelte";
	import SlicePropertiesDialog from "$lib/components/editor/SlicePropertiesDialog.svelte";
	import TilesetPropertiesDialog from "$lib/components/editor/TilesetPropertiesDialog.svelte";
	import CanvasStage from "$lib/components/editor/CanvasStage.svelte";
	import LeftPanel from "$lib/components/editor/LeftPanel.svelte";
	import MenuBar from "$lib/components/editor/MenuBar.svelte";
	import NewDocumentDialog from "$lib/components/editor/NewDocumentDialog.svelte";
	import ProjectTabs from "$lib/components/editor/ProjectTabs.svelte";
	import ResizeCanvasDialog from "$lib/components/editor/ResizeCanvasDialog.svelte";
	import ScaleCanvasDialog from "$lib/components/editor/ScaleCanvasDialog.svelte";
	import ShortcutsDialog from "$lib/components/editor/ShortcutsDialog.svelte";
	import ToolStrip from "$lib/components/editor/ToolStrip.svelte";
	import {
		AUTOSAVE_INTERVAL_MS,
		clearAutosaves,
		clearLastProject,
		loadRecoveryProjects,
		readLastProject,
		type RecoveredProject,
	} from "$lib/editor/autosave.js";
	import {
		desktopApi,
		pathStem,
		type PixelSpellDesktopApi,
	} from "$lib/desktop/desktop.js";
	import { COMMAND_BY_ID, setCommandHost } from "$lib/editor/commands.js";
	import { isAudioLayer } from "$lib/editor/audio.js";
	import {
		is3dLayer,
		isGroupLayer,
	} from "$lib/editor/doc.js";
	import { isTilemapLayer } from "$lib/editor/tilemap.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import { layout } from "$lib/editor/layout.svelte.js";
	import {
		applyPreferencesToDocument,
		preferences,
	} from "$lib/editor/preferences.svelte.js";
	import { panelSlide } from "$lib/editor/panel-motion.js";
	import { parseProject, readProjectFile } from "$lib/editor/file.js";
	import { parseExportSettingsIni } from "$lib/editor/export-settings.js";
	import { importStoredExportSettings } from "$lib/editor/export-settings-store.svelte.js";
	import { IMPORT_ACCEPT } from "$lib/editor/import.js";
	import { comboFromEvent, keybindings } from "$lib/editor/keybindings.svelte.js";
	import {
		applyGlobalSettingsIni,
		detectIniSettingsTypes,
	} from "$lib/editor/settings-files.js";
	import { isSelectionTool } from "$lib/editor/tools.js";
	import type { ToolId } from "$lib/editor/types.js";

	let newDialogOpen = $state(false);
	let commandPaletteOpen = $state(false);
	let shortcutsOpen = $state(false);
	let aboutOpen = $state(false);
	let preferencesOpen = $state(false);
	let importDialogOpen = $state(false);
	let exportDialogOpen = $state(false);
	let timelapseDialogOpen = $state(false);
	let scaleCanvasOpen = $state(false);
	let resizeCanvasOpen = $state(false);
	let importFile = $state<File | null>(null);
	let importInput: HTMLInputElement | undefined;
	let projectInput: HTMLInputElement | undefined;
	let draggingFile = $state(false);
	let dragDepth = 0;
	let recoveryOpen = $state(false);
	let recoveredProjects = $state<RecoveredProject[]>([]);
	let initialProjectIds: string[] = [];

	onMount(() => {
		let disposed = false;
		editor.ensureEnabledTool();
		initialProjectIds = editor.projects.map((project) => project.id);

		const autosaveTimer = window.setInterval(
			() => editor.autosaveNow(),
			AUTOSAVE_INTERVAL_MS,
		);
		const flushAutosave = (): void => editor.autosaveNow();
		const flushWhenHidden = (): void => {
			if (document.visibilityState === "hidden") editor.autosaveNow();
		};

		window.addEventListener("pagehide", flushAutosave);
		document.addEventListener("visibilitychange", flushWhenHidden);

		const desktopCleanups: (() => void)[] = [];
		const api = desktopApi();
		if (api) {
			void api.ready();
			desktopCleanups.push(
				api.onMenuCommand((commandId) => {
					const command = COMMAND_BY_ID[commandId];
					if (!command) return;
					if (command.enabled && !command.enabled()) return;
					command.run();
				}),
				api.onOpenPath((filePath) => {
					void editor.openProjectFromPath(filePath);
				}),
				api.onBeforeClose(() => {
					void closeDesktopWindow(api);
				}),
			);
		}

		void Promise.all([loadRecoveryProjects(), readLastProject()]).then(
			async ([projects, last]) => {
				if (disposed) return;
				if (projects.length > 0) {
					recoveredProjects = projects;
					recoveryOpen = true;
					return;
				}
				if (!preferences.openLastProjectOnStartup || !last) return;
				let project = null;
				let filePath = last.filePath;
				const api = desktopApi();
				if (api && last.filePath) {
					try {
						const read = await api.readProjectFile(last.filePath);
						if (read.ok && read.data) {
							const parsed = parseProject(read.data);
							if (parsed) {
								project = parsed;
								filePath = read.path ?? last.filePath;
							}
						}
					} catch {
						// Fall back to the last stored snapshot below.
					}
				}
				if (disposed) return;
				if (!project) project = parseProject(last.bytes);
				if (!project) {
					void clearLastProject();
					return;
				}
				const opened = editor.openProject(project, {
					...(filePath ? { filePath } : {}),
				});
				for (const id of initialProjectIds) {
					if (
						editor.projects.some((entry) => entry.id === id) &&
						!editor.isProjectModified(id)
					) {
						editor.closeProject(id);
					}
				}
				editor.selectProject(opened);
			},
		);

		return () => {
			disposed = true;
			window.clearInterval(autosaveTimer);
			window.removeEventListener("pagehide", flushAutosave);
			document.removeEventListener("visibilitychange", flushWhenHidden);
			for (const cleanup of desktopCleanups) cleanup();
		};
	});

	async function closeDesktopWindow(api: PixelSpellDesktopApi): Promise<void> {
		// Flush the crash-recovery snapshot before showing the native prompt.
		editor.autosaveNow();
		// Duplicate views share one project, so name each dirty project once.
		const dirtyGroups = new Map<string, string>();
		for (const project of editor.projects) {
			if (!editor.isProjectDirty(project.id)) continue;
			const sharedId = project.sharedId ?? project.id;
			if (!dirtyGroups.has(sharedId)) {
				dirtyGroups.set(sharedId, editor.projectName(project.id));
			}
		}
		const dirtyNames = [...dirtyGroups.values()];
		if (dirtyNames.length === 0) {
			api.closeWindow(true);
			return;
		}
		try {
			const allowed = await api.confirmClose(dirtyNames);
			api.closeWindow(allowed);
		} catch {
			api.closeWindow(false);
		}
	}

	async function restoreRecoveredProjects(): Promise<void> {
		const recovered = recoveredProjects;
		if (recovered.length === 0) {
			recoveryOpen = false;
			return;
		}

		const preferred =
			recovered.find((entry) => entry.record.active) ?? recovered[0]!;
		let preferredId: string | null = null;

		for (const entry of recovered) {
			const id = editor.openProject(entry.project, {
				dirty: true,
				...(entry.record.filePath ? { filePath: entry.record.filePath } : {}),
			});
			if (entry === preferred) preferredId = id;
		}

		// The untouched project from this launch is replaced by the recovery tabs.
		for (const id of initialProjectIds) {
			if (
				editor.projects.some((project) => project.id === id) &&
				!editor.isProjectModified(id)
			) {
				editor.closeProject(id);
			}
		}
		if (preferredId) editor.selectProject(preferredId);

		await clearAutosaves();
		recoveryOpen = false;
		recoveredProjects = [];
		editor.autosaveAll();
	}

	async function discardRecoveredProjects(): Promise<void> {
		recoveryOpen = false;
		recoveredProjects = [];
		await clearAutosaves();
		await clearLastProject();
	}

	function showImport(file: File): void {
		importFile = file;
		importDialogOpen = true;
	}

	function openImportUrl(): void {
		importFile = null;
		importDialogOpen = true;
	}

	function openImportPicker(): void {
		importInput?.click();
	}

	function openProjectPicker(): void {
		const api = desktopApi();
		if (api) {
			void openDesktopProjectDialog(api);
			return;
		}
		projectInput?.click();
	}

	async function openDesktopProjectDialog(
		api: PixelSpellDesktopApi,
	): Promise<void> {
		const result = await api.openProjectDialog();
		if (result.canceled) return;
		if (result.error || !result.data) {
			window.alert(result.error ?? "That project could not be opened.");
			return;
		}
		const project = parseProject(result.data);
		if (!project) {
			window.alert("That file could not be opened as a Pixel Spell project.");
			return;
		}
		if (/^Untitled( \d+)?$/.test(project.name) && result.name) {
			project.name = result.name;
		}
		editor.openProject(project, { filePath: result.path });
	}

	function isProjectFile(file: File): boolean {
		return file.name.toLowerCase().endsWith(".pixelspell");
	}

	function isIniSettingsFile(file: File): boolean {
		return file.name.toLowerCase().endsWith(".ini");
	}

	async function openDroppedSettings(file: File): Promise<void> {
		let text: string;
		try {
			text = await file.text();
		} catch {
			window.alert("That settings file could not be read.");
			return;
		}
		const types = detectIniSettingsTypes(text);
		if (!types.global && !types.export) {
			window.alert("That file does not contain Pixel Spell settings.");
			return;
		}
		if (types.global) applyGlobalSettingsIni(text);
		if (types.export) {
			const partial = parseExportSettingsIni(text);
			if (Object.keys(partial).length > 0) {
				importStoredExportSettings(partial);
			}
		}
	}

	async function openDroppedProject(file: File): Promise<void> {
		const api = desktopApi();
		const filePath = api?.getPathForFile(file);
		if (filePath) {
			await editor.openProjectFromPath(filePath);
			return;
		}
		try {
			const project = await readProjectFile(file);
			if (!project) {
				window.alert("That file could not be opened as a Pixel Spell project.");
				return;
			}
			if (/^Untitled( \d+)?$/.test(project.name)) {
				project.name = pathStem(file.name);
			}
			editor.openProject(project);
		} catch {
			window.alert("That file could not be read. It may be corrupted or too large.");
		}
	}

	async function onProjectInput(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (!file) return;

		try {
			const project = await readProjectFile(file);
			if (!project) {
				window.alert("That file could not be opened as a Pixel Spell project.");
				return;
			}
			editor.openProject(project);
		} catch {
			window.alert("That file could not be read. It may be corrupted or too large.");
		}
	}

	function onImportInput(event: Event): void {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = "";
		if (file) showImport(file);
	}

	function dragHasFiles(event: DragEvent): boolean {
		const types = event.dataTransfer?.types;
		return types ? Array.from(types).includes("Files") : false;
	}

	function handleDragEnter(event: DragEvent): void {
		if (!dragHasFiles(event)) return;
		event.preventDefault();
		dragDepth++;
		draggingFile = true;
	}

	function handleDragOver(event: DragEvent): void {
		if (!dragHasFiles(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
	}

	function handleDragLeave(event: DragEvent): void {
		if (!draggingFile) return;
		event.preventDefault();
		dragDepth = Math.max(0, dragDepth - 1);
		if (dragDepth === 0) draggingFile = false;
	}

	function handleDrop(event: DragEvent): void {
		if (!dragHasFiles(event)) return;
		event.preventDefault();
		dragDepth = 0;
		draggingFile = false;
		const files = Array.from(event.dataTransfer?.files ?? []);
		const projects = files.filter(isProjectFile);
		if (projects.length > 0) {
			for (const file of projects) void openDroppedProject(file);
			return;
		}
		const settingsFiles = files.filter(isIniSettingsFile);
		if (settingsFiles.length > 0) {
			for (const file of settingsFiles) void openDroppedSettings(file);
			return;
		}
		const file = files[0];
		if (file) showImport(file);
	}

	type ActiveLayerKind = "pixel" | "group" | "tilemap" | "3d" | "audio";
	let lastLayerKind: ActiveLayerKind | null = null;

	$effect(() => {
		// Switching to a 3D layer selects the 3D Shape Edit tool; leaving one
		// restores a paint tool when the 3D tool is no longer appropriate.
		const layer = editor.activeLayer;
		const kind: ActiveLayerKind = !layer
			? "pixel"
			: isGroupLayer(layer)
				? "group"
				: isAudioLayer(layer)
					? "audio"
					: is3dLayer(layer)
						? "3d"
						: isTilemapLayer(layer)
							? "tilemap"
							: "pixel";
		if (lastLayerKind === null) {
			lastLayerKind = kind;
			return;
		}
		if (lastLayerKind === kind) return;
		const previous = lastLayerKind;
		lastLayerKind = kind;
		untrack(() => editor.handleActiveLayerKindChange(previous, kind));
	});

	$effect(() => {
		// Any direct stop (playback end, tool switch, history restore) also
		// silences animation audio voices.
		if (!editor.playing) editor.stopPlaybackAudio();
	});

	$effect(() => {
		// Workspace appearance preferences: UI scale, light/dark/custom theme
		// tokens, and checkerboard colors. Reading them here tracks edits.
		preferences.uiScale;
		preferences.themeMode;
		preferences.themeSignature;
		preferences.checkerMode;
		preferences.checkerLight;
		preferences.checkerDark;
		applyPreferencesToDocument();
	});

	$effect(() => {
		// Grid preferences are workspace state and persist locally. The effect
		// also catches direct bindings from the View menu and the canvas pill.
		editor.showGrid;
		editor.showPixelGrid;
		editor.gridColor;
		editor.gridAlpha;
		editor.pixelGridColor;
		editor.pixelGridAlpha;
		editor.gridMode;
		editor.gridWidth;
		editor.gridHeight;
		editor.gridOffsetX;
		editor.gridOffsetY;
		editor.gridHexOrientation;
		editor.persistGridSettings();
	});

	$effect(() => {
		// Rulers and their guides share one workspace toggle, disabled by default.
		editor.showRulers;
		editor.persistRulerSettings();
	});

	$effect(() => {
		// Text tool content, font choice, and layout are workspace preferences.
		editor.textContent;
		editor.textFontId;
		editor.textFontSize;
		editor.textLineHeight;
		editor.textAntialias;
		editor.persistTextSettings();
	});

	$effect(() => {
		// Pointer-following crosshair guides are an independent view option.
		editor.showMouseGuides;
		editor.persistMouseGuideSettings();
	});

	$effect(() => {
		// Slice outlines outside the Slice tool are an independent view option.
		editor.showSlices;
		editor.persistShowSlices();
	});

	$effect(() => {
		// Capture a recovery snapshot shortly after drawing pauses. The interval
		// in onMount covers longer, continuous editing sessions.
		editor.revision;
		editor.structureRevision;
		if (!editor.dirty) return;
		const timer = window.setTimeout(() => editor.autosaveNow(), 1200);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		// The Electron window follows the document title, so the dirty dot and
		// active project name stay visible in the taskbar.
		document.title = `${editor.dirty ? "• " : ""}${editor.name} — Pixel Spell`;
	});

	$effect(() => {
		const api = desktopApi();
		if (!api) return;
		api.setMenuState({
			canUndo: editor.canUndo,
			canRedo: editor.canRedo,
			hasSelection: editor.canCopySelection,
			hasClipboard: editor.canPasteSelection,
			singleFrameSelected: editor.selectedFrameCount === 1,
			colorMode: editor.colorMode,
			showGrid: editor.showGrid,
			showPixelGrid: editor.showPixelGrid,
			showRulers: editor.showRulers,
			showMouseGuides: editor.showMouseGuides,
			showSlices: editor.showSlices,
			showPreview: editor.showPreview,
			showBrushPreview: editor.showBrushPreview,
			showReferenceBoard: editor.showReferenceBoard,
			showTimeline: editor.showTimeline,
			showTileset: editor.showTileset,
			show3dObjects: editor.show3dObjects,
			doubleTool: editor.doubleToolEnabled,
			playing: editor.playing,
			desktopAutosave: editor.desktopAutosave,
			hasFile: !!editor.activeFilePath,
		});
	});

	const NON_TEXT_INPUT_TYPES = new Set([
		"button",
		"checkbox",
		"color",
		"file",
		"hidden",
		"image",
		"radio",
		"range",
		"reset",
		"submit",
	]);

	function isTypingTarget(target: EventTarget | null): boolean {
		const element = target as HTMLElement | null;
		if (!element) return false;
		if (element.isContentEditable) return true;

		if (element.tagName === "TEXTAREA" || element.tagName === "SELECT") return true;
		if (element.tagName !== "INPUT") return false;

		return !NON_TEXT_INPUT_TYPES.has((element as HTMLInputElement).type);
	}

	/** The first image file in an OS clipboard payload, if there is one. */
	function clipboardImageFile(event: ClipboardEvent): File | null {
		const data = event.clipboardData;
		if (!data) return null;

		for (const item of Array.from(data.items ?? [])) {
			if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
			const file = item.getAsFile();
			if (file) return file;
		}

		const fallback = data.files?.[0];
		return fallback && fallback.type.startsWith("image/") ? fallback : null;
	}

	function handlePaste(event: ClipboardEvent): void {
		// Text fields keep their native paste behavior, and dialogs own theirs.
		if (isTypingTarget(event.target)) return;
		const element = event.target as HTMLElement | null;
		if (element instanceof Element && element.closest('[role="dialog"]')) return;

		const image = clipboardImageFile(event);
		if (image) {
			event.preventDefault();
			showImport(image);
			return;
		}

		// No image on the OS clipboard, so paste the in-app selection instead.
		if (editor.canPasteSelection) {
			event.preventDefault();
			editor.pasteSelection();
		}
	}

	setCommandHost({
		openNewProject: () => (newDialogOpen = true),
		openProject: openProjectPicker,
		openImport: openImportPicker,
		openImportUrl,
		openExport: () => (exportDialogOpen = true),
		openTimelapse: () => (timelapseDialogOpen = true),
		openScaleCanvas: () => (scaleCanvasOpen = true),
		openResizeCanvas: () => (resizeCanvasOpen = true),
		openGridSettings: () => (editor.gridSettingsOpen = true),
		openOutline: () => (editor.effectOutlineOpen = true),
		openDropShadow: () => (editor.effectDropShadowOpen = true),
		openColorReplace: () => (editor.effectColorReplaceOpen = true),
		openDither: () => (editor.effectDitherOpen = true),
		openGradientMap: () => (editor.effectGradientMapOpen = true),
		openGrayscale: () => (editor.effectGrayscaleOpen = true),
		openColorBlindness: () => (editor.effectColorBlindnessOpen = true),
		openCustomShader: () => (editor.effectCustomShaderOpen = true),
		openTweening: () => (editor.tweeningOpen = true),
		openEffectFx: (kind) => editor.openEffectFx(kind),
		openShortcuts: () => (shortcutsOpen = true),
		openPreferences: () => (preferencesOpen = true),
		openAbout: () => (aboutOpen = true),
		openCommandPalette: () => (commandPaletteOpen = true),
	});

	const HELD_TOOL_MODIFIERS: { key: string; tool: ToolId }[] = [
		{ key: "Alt", tool: "eyedropper" },
		{ key: "Control", tool: "move" },
	];

	/**
	 * Modifier-only holds are intentionally not keybindings: Alt forces the
	 * eyedropper and Ctrl forces Move until the key is released.
	 */
	function handleTemporaryToolKeydown(event: KeyboardEvent): void {
		if (event.repeat) return;
		const entry = HELD_TOOL_MODIFIERS.find((item) => item.key === event.key);
		if (!entry) return;
		if (isTypingTarget(event.target)) return;
		// The Isometric Box tool owns Alt (move shape) and Ctrl (remove the last
		// point) while a multi-click box is in progress.
		if (editor.tool === "isometric-box" && editor.isometricBoxActive) return;
		// Alt/Ctrl modifiers superpose on an active selection-handle drag (Alt
		// switches scaling to center-anchored) without swapping tools.
		if (editor.selectionTransformActive) return;
		if (
			entry.key === "Control" &&
			(isSelectionTool(editor.tool) ||
				(editor.doubleToolEnabled &&
					(isSelectionTool(editor.leftTool) ||
						isSelectionTool(editor.rightTool))))
		) {
			return;
		}
		const element = event.target as HTMLElement | null;
		if (
			element instanceof Element &&
			element.closest('[role="dialog"], [role="menu"]')
		) {
			return;
		}
		editor.beginTemporaryTool(entry.tool);
	}

	function handleKeyup(event: KeyboardEvent): void {
		if (event.key === "Alt") editor.endTemporaryTool("eyedropper");
		else if (event.key === "Control") editor.endTemporaryTool("move");
		// Alt on Windows reaches the browser as AltGr (Ctrl+Alt) and never
		// releases cleanly while another app owns the keyboard.
		else if (event.key === "AltGraph") editor.cancelTemporaryTools();
	}

	function handleWindowBlur(): void {
		editor.cancelTemporaryTools();
	}

	function handleKeydown(event: KeyboardEvent): void {
		handleTemporaryToolKeydown(event);

		const combo = comboFromEvent(event);
		if (!combo) return;

		const commandId = keybindings.commandForCombo(combo);
		if (!commandId) return;
		const command = COMMAND_BY_ID[commandId];
		if (!command) return;

		const isPalette = commandId === "app.command-palette";
		if (isTypingTarget(event.target) && !isPalette) return;

		const element = event.target as HTMLElement | null;
		// Let focused buttons and links handle Space/Enter themselves instead
		// of also toggling playback or a tool.
		if (
			(element?.tagName === "BUTTON" || element?.tagName === "A") &&
			(event.key === " " || event.key === "Enter")
		) {
			return;
		}
		// A dialog owns its own keyboard interactions.
		if (
			element instanceof Element &&
			element.closest('[role="dialog"], [role="menu"]')
		) {
			return;
		}

		if (command.ignoreRepeat && event.repeat) {
			event.preventDefault();
			return;
		}
		if (command.enabled && !command.enabled()) return;
		// Paste is decided by the window paste event, which can also see files.
		if (command.deferToPasteEvent) return;

		event.preventDefault();
		command.run();
	}
</script>

{#snippet toolStrip(side: "left" | "right")}
	<ToolStrip {side} />
{/snippet}

{#snippet leftPanel(side: "left" | "right")}
	<LeftPanel {side} />
{/snippet}

{#snippet projectTabs()}
	<ProjectTabs onNew={() => (newDialogOpen = true)} />
{/snippet}

{#snippet canvasTimelineColumn()}
	<div class="flex min-h-0 min-w-0 flex-1 flex-col">
		<CanvasStage />
		{#if editor.showTimeline}
			<div
				class="grid min-h-0 min-w-0 shrink-0"
				transition:panelSlide={{
					side: "bottom",
					reducedMotion: preferences.reducedMotion,
				}}
			>
				<TimelineDock side="bottom" />
			</div>
		{/if}
	</div>
{/snippet}

{#snippet sidePanel(side: "left" | "right" | "bottom")}
	{#if editor.showTileset}
		<div
			class="grid min-h-0 min-w-0 shrink-0"
			transition:panelSlide={{
				side,
				reducedMotion: preferences.reducedMotion,
			}}
		>
			<TilesetDock {side} />
		</div>
	{:else if editor.show3dObjects}
		<div
			class="grid min-h-0 min-w-0 shrink-0"
			transition:panelSlide={{
				side,
				reducedMotion: preferences.reducedMotion,
			}}
		>
			<Object3DDock {side} />
		</div>
	{/if}
{/snippet}

{#snippet standardWorkspace(
	tilesetSide: "left" | "right",
	tilesetFirst: boolean,
)}
	<main class="flex min-w-0 flex-1 flex-col">
		{@render projectTabs()}
		<div class="flex min-h-0 min-w-0 flex-1">
			{#if tilesetFirst}
				{@render sidePanel(tilesetSide)}
			{/if}
			{@render canvasTimelineColumn()}
			{#if !tilesetFirst}
				{@render sidePanel(tilesetSide)}
			{/if}
		</div>
	</main>
{/snippet}

<Tooltip.Provider delayDuration={300}>
	<div class="flex h-svh flex-col overflow-hidden bg-background text-foreground">
		<MenuBar
			onNew={() => (newDialogOpen = true)}
			onOpen={openProjectPicker}
			onImport={openImportPicker}
			onImportUrl={openImportUrl}
			onExport={() => (exportDialogOpen = true)}
			onExportTimelapse={() => (timelapseDialogOpen = true)}
			onCommandPalette={() => (commandPaletteOpen = true)}
			onShortcuts={() => (shortcutsOpen = true)}
			onPreferences={() => (preferencesOpen = true)}
			onAbout={() => (aboutOpen = true)}
			onScaleCanvas={() => (scaleCanvasOpen = true)}
			onResizeCanvas={() => (resizeCanvasOpen = true)}
			onProjectProperties={() => (editor.projectPropertiesOpen = true)}
			onGridSettings={() => (editor.gridSettingsOpen = true)}
			onOutline={() => (editor.effectOutlineOpen = true)}
			onDropShadow={() => (editor.effectDropShadowOpen = true)}
			onColorReplace={() => (editor.effectColorReplaceOpen = true)}
			onDither={() => (editor.effectDitherOpen = true)}
			onGradientMap={() => (editor.effectGradientMapOpen = true)}
			onGrayscale={() => (editor.effectGrayscaleOpen = true)}
			onColorBlindness={() => (editor.effectColorBlindnessOpen = true)}
			onCustomShader={() => (editor.effectCustomShaderOpen = true)}
			onTweening={() => (editor.tweeningOpen = true)}
			onEffectFx={(kind) => editor.openEffectFx(kind)}
			onHistory={() => (editor.historyOpen = true)}
		/>

		<div class="flex min-h-0 flex-1">
			{#if layout.preset === "mirrored"}
				{@render standardWorkspace("left", true)}
				{@render leftPanel("right")}
				{@render toolStrip("right")}
			{:else if layout.preset === "a"}
				{@render toolStrip("left")}
				{@render leftPanel("left")}
				<main class="flex min-w-0 flex-1 flex-col">
					{@render projectTabs()}
					<div class="flex min-h-0 min-w-0 flex-1">
						<div class="flex min-h-0 min-w-0 flex-1 flex-col">
							<CanvasStage />
							{#if editor.showTileset}
								<div
									class="grid min-h-0 min-w-0 shrink-0"
									transition:panelSlide={{
										side: "bottom",
										reducedMotion: preferences.reducedMotion,
									}}
								>
									<TilesetDock side="bottom" />
								</div>
							{:else if editor.show3dObjects}
								<div
									class="grid min-h-0 min-w-0 shrink-0"
									transition:panelSlide={{
										side: "bottom",
										reducedMotion: preferences.reducedMotion,
									}}
								>
									<Object3DDock side="bottom" />
								</div>
							{/if}
						</div>
						{#if editor.showTimeline}
							<div
								class="grid min-h-0 min-w-0 shrink-0"
								transition:panelSlide={{
									side: "right",
									reducedMotion: preferences.reducedMotion,
								}}
							>
								<TimelineDock side="right" />
							</div>
						{/if}
					</div>
				</main>
			{:else if layout.preset === "b"}
				{@render leftPanel("left")}
				{@render standardWorkspace("right", false)}
				{@render toolStrip("right")}
			{:else if layout.preset === "c"}
				{@render toolStrip("left")}
				{@render standardWorkspace("right", false)}
				{@render leftPanel("right")}
			{:else}
				{@render toolStrip("left")}
				{@render leftPanel("left")}
				{@render standardWorkspace("right", false)}
			{/if}
		</div>
	</div>

	<NewDocumentDialog bind:open={newDialogOpen} />
	<CommandPalette bind:open={commandPaletteOpen} />
	<ShortcutsDialog bind:open={shortcutsOpen} />
	<PreferencesDialog bind:open={preferencesOpen} />
	<AboutDialog bind:open={aboutOpen} />
	<LazyImportDialog bind:open={importDialogOpen} file={importFile} />
	<LazyExportDialog bind:open={exportDialogOpen} />
	<LazyTimelapseDialog bind:open={timelapseDialogOpen} />
	<ScaleCanvasDialog bind:open={scaleCanvasOpen} />
	<ResizeCanvasDialog bind:open={resizeCanvasOpen} />
	<GridSettingsDialog bind:open={editor.gridSettingsOpen} />
	<OutlineDialog bind:open={editor.effectOutlineOpen} />
	<DropShadowDialog bind:open={editor.effectDropShadowOpen} />
	<ColorReplaceDialog bind:open={editor.effectColorReplaceOpen} />
	<DitherDialog bind:open={editor.effectDitherOpen} />
	<GradientMapDialog bind:open={editor.effectGradientMapOpen} />
	<GrayscaleDialog bind:open={editor.effectGrayscaleOpen} />
	<ColorBlindnessDialog bind:open={editor.effectColorBlindnessOpen} />
	<CustomShaderDialog bind:open={editor.effectCustomShaderOpen} />
	<TweeningDialog bind:open={editor.tweeningOpen} />
	<EffectFxDialog bind:open={editor.effectFxOpen} kind={editor.effectFxKind} />
	<HistoryDialog bind:open={editor.historyOpen} />
	<ProjectPropertiesDialog bind:open={editor.projectPropertiesOpen} />
	<SlicePropertiesDialog bind:open={editor.slicePropertiesOpen} />
	<TilesetPropertiesDialog bind:open={editor.tilesetPropertiesOpen} />
	<TilePropertiesDialog bind:open={editor.tilePropertiesOpen} />
	<TilesetImportDialog bind:open={editor.tilesetImportOpen} />
	<TilesetExportDialog bind:open={editor.tilesetExportOpen} />
	<TextureEditorDialog bind:open={editor.textureEditorOpen} />
	<RecoveryDialog
		bind:open={recoveryOpen}
		projects={recoveredProjects}
		onRestore={restoreRecoveredProjects}
		onDiscard={discardRecoveredProjects}
	/>

	{#if draggingFile}
		<div
			class="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-background/70 p-6 backdrop-blur-sm"
		>
			<div
				class="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-primary/60 bg-background/90 px-8 py-6 text-center shadow-lg"
			>
				<FileUp class="size-6 text-primary" />
				<p class="text-sm font-medium">Drop to import</p>
				<p class="max-w-xs text-xs text-muted-foreground">
					Pixel Spell projects, images, audio files, GIMP/JASC/HEX palettes,
					and .ini settings files
				</p>
			</div>
		</div>
	{/if}

	<input
		bind:this={importInput}
		type="file"
		accept={IMPORT_ACCEPT}
		class="hidden"
		onchange={onImportInput}
	/>
	<input
		bind:this={projectInput}
		type="file"
		accept=".pixelspell,application/octet-stream"
		class="hidden"
		onchange={onProjectInput}
	/>
</Tooltip.Provider>

<svelte:window
	onkeydown={handleKeydown}
	onkeyup={handleKeyup}
	onblur={handleWindowBlur}
	oncontextmenucapture={(event) => event.preventDefault()}
	onpaste={handlePaste}
	ondragenter={handleDragEnter}
	ondragover={handleDragOver}
	ondragleave={handleDragLeave}
	ondrop={handleDrop}
/>
