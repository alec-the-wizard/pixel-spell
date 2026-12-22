<script lang="ts">
	import ArrowLeftRight from "@lucide/svelte/icons/arrow-left-right";
	import Asterisk from "@lucide/svelte/icons/asterisk";
	import BetweenHorizontalStart from "@lucide/svelte/icons/between-horizontal-start";
	import Blend from "@lucide/svelte/icons/blend";
	import Blocks from "@lucide/svelte/icons/blocks";
	import Box from "@lucide/svelte/icons/box";
	import Brush from "@lucide/svelte/icons/brush";
	import Check from "@lucide/svelte/icons/check";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ClipboardPaste from "@lucide/svelte/icons/clipboard-paste";
	import CodeXml from "@lucide/svelte/icons/code-xml";
	import Columns2 from "@lucide/svelte/icons/columns-2";
	import Contrast from "@lucide/svelte/icons/contrast";
	import Copy from "@lucide/svelte/icons/copy";
	import Crop from "@lucide/svelte/icons/crop";
	import Crosshair from "@lucide/svelte/icons/crosshair";
	import DropletOff from "@lucide/svelte/icons/droplet-off";
	import Droplets from "@lucide/svelte/icons/droplets";
	import Eraser from "@lucide/svelte/icons/eraser";
	import Expand from "@lucide/svelte/icons/expand";
	import Eye from "@lucide/svelte/icons/eye";
	import FileDown from "@lucide/svelte/icons/file-down";
	import FileInput from "@lucide/svelte/icons/file-input";
	import FilePlus2 from "@lucide/svelte/icons/file-plus-2";
	import Film from "@lucide/svelte/icons/film";
	import FlipHorizontal2 from "@lucide/svelte/icons/flip-horizontal-2";
	import FlipVertical2 from "@lucide/svelte/icons/flip-vertical-2";
	import FolderOpen from "@lucide/svelte/icons/folder-open";
	import Frame from "@lucide/svelte/icons/frame";
	import Grid2x2 from "@lucide/svelte/icons/grid-2x2";
	import Grid3x3 from "@lucide/svelte/icons/grid-3x3";
	import History from "@lucide/svelte/icons/history";
	import Images from "@lucide/svelte/icons/images";
	import Info from "@lucide/svelte/icons/info";
	import Keyboard from "@lucide/svelte/icons/keyboard";
	import LayoutDashboard from "@lucide/svelte/icons/layout-dashboard";
	import LayoutGrid from "@lucide/svelte/icons/layout-grid";
	import Layers2 from "@lucide/svelte/icons/layers-2";
	import Slice from "@lucide/svelte/icons/slice";
	import Link2 from "@lucide/svelte/icons/link-2";
	import Lock from "@lucide/svelte/icons/lock";
	import MapIcon from "@lucide/svelte/icons/map";
	import Maximize2 from "@lucide/svelte/icons/maximize-2";
	import Moon from "@lucide/svelte/icons/moon";
	import Move from "@lucide/svelte/icons/move";
	import Palette from "@lucide/svelte/icons/palette";
	import PanelsTopLeft from "@lucide/svelte/icons/panels-top-left";
	import Rainbow from "@lucide/svelte/icons/rainbow";
	import Redo2 from "@lucide/svelte/icons/redo-2";
	import Replace from "@lucide/svelte/icons/replace";
	import Ruler from "@lucide/svelte/icons/ruler";
	import Save from "@lucide/svelte/icons/save";
	import Scaling from "@lucide/svelte/icons/scaling";
	import Scan from "@lucide/svelte/icons/scan";
	import ScanEye from "@lucide/svelte/icons/scan-eye";
	import Search from "@lucide/svelte/icons/search";
	import Settings2 from "@lucide/svelte/icons/settings-2";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";
	import Sparkles from "@lucide/svelte/icons/sparkles";
	import Spline from "@lucide/svelte/icons/spline";
	import SquareDashed from "@lucide/svelte/icons/square-dashed";
	import StairsArrowUpRight from "@lucide/svelte/icons/stairs-arrow-up-right";
	import Sun from "@lucide/svelte/icons/sun";
	import SunMedium from "@lucide/svelte/icons/sun-medium";
	import SunMoon from "@lucide/svelte/icons/sun-moon";
	import SwatchBook from "@lucide/svelte/icons/swatch-book";
	import Trash2 from "@lucide/svelte/icons/trash-2";
	import Undo2 from "@lucide/svelte/icons/undo-2";
	import WandSparkles from "@lucide/svelte/icons/wand-sparkles";
	import WavesHorizontal from "@lucide/svelte/icons/waves-horizontal";
	import ZoomIn from "@lucide/svelte/icons/zoom-in";
	import ZoomOut from "@lucide/svelte/icons/zoom-out";
	import { Button } from "$lib/components/ui/button/index.js";
	import * as DropdownMenu from "$lib/components/ui/dropdown-menu/index.js";
	import { Separator } from "$lib/components/ui/separator/index.js";
	import * as Tooltip from "$lib/components/ui/tooltip/index.js";
	import { desktopApi, isDesktop } from "$lib/desktop/desktop.js";
	import { keybindings } from "$lib/editor/keybindings.svelte.js";
	import {
		editor,
		RADIAL_SYMMETRY_MAX,
		RADIAL_SYMMETRY_MIN,
	} from "$lib/editor/editor.svelte.js";
	import { LAYOUT_PRESETS, layout } from "$lib/editor/layout.svelte.js";
	import { layerColorName } from "$lib/editor/layer-color.js";
	import type { ColorMode, GroupEffectKind } from "$lib/editor/types.js";

	let {
		onNew,
		onOpen,
		onImport,
		onImportUrl,
		onExport,
		onExportTimelapse,
		onCommandPalette,
		onShortcuts,
		onPreferences,
		onAbout,
		onScaleCanvas,
		onResizeCanvas,
		onProjectProperties,
		onGridSettings,
		onOutline,
		onDropShadow,
		onColorReplace,
		onDither,
		onGradientMap,
		onGrayscale,
		onColorBlindness,
		onCustomShader,
		onTweening,
		onEffectFx,
		onHistory,
	}: {
		onNew: () => void;
		onOpen: () => void;
		onImport: () => void;
		onImportUrl: () => void;
		onExport: () => void;
		onExportTimelapse: () => void;
		onCommandPalette: () => void;
		onShortcuts: () => void;
		onPreferences: () => void;
		onAbout: () => void;
		onScaleCanvas: () => void;
		onResizeCanvas: () => void;
		onProjectProperties: () => void;
		onGridSettings: () => void;
		onOutline: () => void;
		onDropShadow: () => void;
		onColorReplace: () => void;
		onDither: () => void;
		onGradientMap: () => void;
		onGrayscale: () => void;
		onColorBlindness: () => void;
		onCustomShader: () => void;
		onTweening: () => void;
		onEffectFx: (kind: GroupEffectKind) => void;
		onHistory: () => void;
	} = $props();

	let projectMenuOpen = $state(false);
	let cropContentEnabled = $state(false);
	let cropSelectionEnabled = $state(false);
	let cropCheckFrame = 0;
	let cursor = $derived(editor.cursor ?? editor.lastCursor);
	const RADIAL_COUNTS = Array.from(
		{ length: RADIAL_SYMMETRY_MAX - RADIAL_SYMMETRY_MIN + 1 },
		(_, index) => RADIAL_SYMMETRY_MIN + index,
	);

	$effect(() => {
		if (!projectMenuOpen) return;
		// Compute availability only while the menu is open; content bounds are
		// too expensive to scan on every menu-bar render.
		editor.revision;
		editor.structureRevision;
		editor.selectionRevision;
		if (cropCheckFrame) cancelAnimationFrame(cropCheckFrame);
		cropCheckFrame = requestAnimationFrame(() => {
			cropCheckFrame = 0;
			const content = editor.findContentBounds();
			cropContentEnabled =
				content !== null &&
				!(
					content.x === 0 &&
					content.y === 0 &&
					content.width === editor.doc.width &&
					content.height === editor.doc.height
				);
			const bounds = editor.selectionCropBounds();
			cropSelectionEnabled =
				bounds !== null &&
				!(
					bounds.x === 0 &&
					bounds.y === 0 &&
					bounds.width === editor.doc.width &&
					bounds.height === editor.doc.height
				);
		});
		return () => {
			if (cropCheckFrame) {
				cancelAnimationFrame(cropCheckFrame);
				cropCheckFrame = 0;
			}
		};
	});

	function activeRing(active: boolean): string {
		return active ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "";
	}

	function shortcutLabel(commandId: string): string {
		return keybindings.primaryLabel(commandId);
	}
</script>

<header class="flex h-11 shrink-0 items-center border-b bg-background px-2">
	<div class="flex shrink-0 items-center gap-2 pl-1 pr-2">
		<div class="grid size-6 place-items-center rounded-md bg-primary text-primary-foreground">
			<WandSparkles class="size-3.5" />
		</div>
		<span class="text-sm font-semibold tracking-tight">Pixel Spell</span>
	</div>

	<nav class="flex items-center" aria-label="Main menu">
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				File
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-56">
				<DropdownMenu.Item onSelect={onNew}>
					<FilePlus2 class="size-4" />
					New project…
					{#if shortcutLabel("file.new")}
						<DropdownMenu.Shortcut>{shortcutLabel("file.new")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onOpen}>
					<FolderOpen class="size-4" />
					Open project…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onImport}>
					<FileInput class="size-4" />
					Import…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onImportUrl}>
					<Link2 class="size-4" />
					Import from URL…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => void editor.saveToFile()}>
					<Save class="size-4" />
					Save project
					{#if shortcutLabel("file.save")}
						<DropdownMenu.Shortcut>{shortcutLabel("file.save")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				{#if isDesktop()}
					<DropdownMenu.Item
						onSelect={() => void editor.saveToFile({ saveAs: true })}
					>
						<Save class="size-4" />
						Save project as…
						{#if shortcutLabel("file.save-as")}
							<DropdownMenu.Shortcut>{shortcutLabel("file.save-as")}</DropdownMenu.Shortcut>
						{/if}
					</DropdownMenu.Item>
					{#if editor.activeFilePath}
						<DropdownMenu.Item
							onSelect={() => {
								const api = desktopApi();
								if (api && editor.activeFilePath) {
									void api.showItemInFolder(editor.activeFilePath);
								}
							}}
						>
							<FolderOpen class="size-4" />
							Show project in folder
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.CheckboxItem
						checked={editor.desktopAutosave}
						onCheckedChange={(checked) => editor.setDesktopAutosave(checked)}
					>
						<Save class="size-4" />
						Autosave to project file
					</DropdownMenu.CheckboxItem>
				{/if}
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={onExport}>
					<FileDown class="size-4" />
					Export…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onExportTimelapse}>
					<Film class="size-4" />
					Export timelapse…
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				Edit
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-56">
				<DropdownMenu.Item onSelect={() => editor.undo()} disabled={!editor.canUndo}>
					<Undo2 class="size-4" />
					Undo
					{#if shortcutLabel("edit.undo")}
						<DropdownMenu.Shortcut>{shortcutLabel("edit.undo")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.redo()} disabled={!editor.canRedo}>
					<Redo2 class="size-4" />
					Redo
					{#if shortcutLabel("edit.redo")}
						<DropdownMenu.Shortcut>{shortcutLabel("edit.redo")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={onHistory}>
					<History class="size-4" />
					History…
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={() => editor.copySelection()}
					disabled={!editor.canCopySelection}
				>
					<Copy class="size-4" />
					Copy selection
					{#if shortcutLabel("edit.copy-selection")}
						<DropdownMenu.Shortcut>{shortcutLabel("edit.copy-selection")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() => editor.pasteSelection()}
					disabled={!editor.canPasteSelection}
				>
					<ClipboardPaste class="size-4" />
					Paste selection
					{#if shortcutLabel("edit.paste-selection")}
						<DropdownMenu.Shortcut>{shortcutLabel("edit.paste-selection")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={() => editor.clearLayer()}>
					<Eraser class="size-4" />
					Clear layer
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.clearFrame()}>
					<Trash2 class="size-4" />
					Clear frame
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={onPreferences}>
					<Settings2 class="size-4" />
					Preferences…
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root bind:open={projectMenuOpen}>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				Project
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-60">
				<DropdownMenu.Item onSelect={onScaleCanvas}>
					<Scaling class="size-4" />
					Scale Canvas…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onResizeCanvas}>
					<Expand class="size-4" />
					Resize Canvas…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onProjectProperties}>
					<Settings2 class="size-4" />
					Project properties…
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.duplicateView()}>
					<Columns2 class="size-4" />
					Duplicate View
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => (editor.tilesetPropertiesOpen = true)}>
					<LayoutGrid class="size-4" />
					Tileset properties…
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={() => editor.cropToContent()}
					disabled={!cropContentEnabled}
					title="Trim transparent borders around all visible artwork. Board images are ignored."
				>
					<Scan class="size-4" />
					Crop to Content
				</DropdownMenu.Item>
				<DropdownMenu.Item
					onSelect={() => editor.cropToSelection()}
					disabled={!cropSelectionEnabled}
					title="Crop to the smallest rectangle containing the selected pixels."
				>
					<Crop class="size-4" />
					Crop to Selection
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger
						title="Switch how the document stores and enforces color."
					>
						<Palette class="size-4" />
						Color mode
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-44">
						<DropdownMenu.RadioGroup
							value={editor.colorMode}
							onValueChange={(value) =>
								editor.setColorMode(value as ColorMode)}
						>
							<DropdownMenu.RadioItem value="rgba" closeOnSelect>
								RGBA
							</DropdownMenu.RadioItem>
							<DropdownMenu.RadioItem value="indexed" closeOnSelect>
								Indexed
							</DropdownMenu.RadioItem>
						</DropdownMenu.RadioGroup>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				Effects
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-60">
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger title="Effects that build or shift pixels geometrically.">
						<Sparkles class="size-4" />
						Procedural
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-56">
						<DropdownMenu.Item onSelect={onOutline}>
							<SquareDashed class="size-4" />
							Outline…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onDropShadow}>
							<Layers2 class="size-4" />
							Drop shadow…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("gradient")}>
							<Rainbow class="size-4" />
							Gradient…
						</DropdownMenu.Item>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger title="Effects that move, scale, pin, or project pixels.">
						<Scaling class="size-4" />
						Transform
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-56">
						<DropdownMenu.Item onSelect={() => onEffectFx("offset-scale")}>
							<Move class="size-4" />
							Offset &amp; Scale…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("corner-pin")}>
							<Frame class="size-4" />
							Corner Pin…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("flat-to-isometric")}>
							<Box class="size-4" />
							Flat to Isometric…
						</DropdownMenu.Item>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger title="Effects that remap colors and tone.">
						<Palette class="size-4" />
						Color
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-60">
						<DropdownMenu.Item onSelect={() => onEffectFx("convolution-matrix")}>
							<Grid3x3 class="size-4" />
							Convolution Matrix…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("invert-colors")}>
							<SunMoon class="size-4" />
							Invert Colors…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("desaturate")}>
							<DropletOff class="size-4" />
							Desaturation…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("hsv")}>
							<SlidersHorizontal class="size-4" />
							Adjust Hue/Saturation/Value…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("brightness-contrast")}>
							<SunMedium class="size-4" />
							Adjust Brightness/Contrast…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("color-curves")}>
							<Spline class="size-4" />
							Color Curves…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("luma")}>
							<Sun class="size-4" />
							Luma…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("palettize")}>
							<SwatchBook class="size-4" />
							Palettize…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("posterize")}>
							<StairsArrowUpRight class="size-4" />
							Posterize…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onColorReplace}>
							<Replace class="size-4" />
							Color replace…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onDither}>
							<Grid2x2 class="size-4" />
							Dither…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onGradientMap}>
							<Blend class="size-4" />
							Gradient map…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onGrayscale}>
							<Contrast class="size-4" />
							Grayscale…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={onColorBlindness}>
							<Eye class="size-4" />
							Color-blindness…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("index-map")}>
							<MapIcon class="size-4" />
							Index Map…
						</DropdownMenu.Item>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger title="Effects that soften or block pixels.">
						<Droplets class="size-4" />
						Blur
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-56">
						<DropdownMenu.Item onSelect={() => onEffectFx("gaussian-blur")}>
							<WavesHorizontal class="size-4" />
							Gaussian Blur…
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => onEffectFx("pixelize")}>
							<Blocks class="size-4" />
							Pixelize…
						</DropdownMenu.Item>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={onCustomShader}>
					<CodeXml class="size-4" />
					Custom shader…
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item
					onSelect={onTweening}
					disabled={editor.selectedFrameCount !== 1}
					title={editor.selectedFrameCount === 1
						? "Generate transformed in-between frames from the selected frame."
						: "Select exactly one frame to enable tweening."}
				>
					<BetweenHorizontalStart class="size-4" />
					Tweening…
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				View
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-56">
				<DropdownMenu.Item onSelect={() => editor.zoomIn()}>
					<ZoomIn class="size-4" />
					Zoom in
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.zoomOut()}>
					<ZoomOut class="size-4" />
					Zoom out
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.fitToWindow()}>
					<Maximize2 class="size-4" />
					Fit to window
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Sub>
					<DropdownMenu.SubTrigger title="Show or hide workspace panels.">
						<LayoutDashboard class="size-4" />
						Panels
					</DropdownMenu.SubTrigger>
					<DropdownMenu.SubContent class="w-48">
						<DropdownMenu.CheckboxItem
							checked={editor.showTimeline}
							onCheckedChange={(checked) => editor.setShowTimeline(checked)}
						>
							<Layers2 class="size-4" />
							Show Timeline
						</DropdownMenu.CheckboxItem>
						<DropdownMenu.CheckboxItem
							checked={editor.showTileset}
							onCheckedChange={(checked) => editor.setShowTileset(checked)}
						>
							<LayoutGrid class="size-4" />
							Show Tileset
						</DropdownMenu.CheckboxItem>
						<DropdownMenu.CheckboxItem
							checked={editor.show3dObjects}
							onCheckedChange={(checked) => editor.setShow3dObjects(checked)}
						>
							<Box class="size-4" />
							Show 3D Objects
						</DropdownMenu.CheckboxItem>
					</DropdownMenu.SubContent>
				</DropdownMenu.Sub>
				<DropdownMenu.Separator />
				<DropdownMenu.CheckboxItem bind:checked={editor.showGrid}>
					<Grid2x2 class="size-4" />
					Show grid
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showPixelGrid}>
					<Grid3x3 class="size-4" />
					Show pixel grid
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showRulers}>
					<Ruler class="size-4" />
					Show rulers
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showMouseGuides}>
					<Crosshair class="size-4" />
					Show mouse guides
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showSlices}>
					<Slice class="size-4" />
					Show slices
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.Item onSelect={onGridSettings}>
					<Settings2 class="size-4" />
					Grid settings…
				</DropdownMenu.Item>
				<DropdownMenu.CheckboxItem bind:checked={editor.showPreview}>
					<ScanEye class="size-4" />
					Show preview
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showBrushPreview}>
					<Brush class="size-4" />
					Show brush preview
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.CheckboxItem bind:checked={editor.showReferenceBoard}>
					<Images class="size-4" />
					Show reference board
				</DropdownMenu.CheckboxItem>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={() => editor.toggleDoubleToolMode()}>
					<ArrowLeftRight class="size-4" />
					Double tool mode
					{#if editor.doubleToolEnabled}
						<Check class="ml-auto size-4" />
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => editor.toggleTheme()}>
					{#if editor.darkTheme}
						<Sun class="size-4" />
						Switch to light mode
					{:else}
						<Moon class="size-4" />
						Switch to dark mode
					{/if}
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class="h-8 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground"
			>
				Help
			</DropdownMenu.Trigger>
			<DropdownMenu.Content class="w-56">
				<DropdownMenu.Item onSelect={onCommandPalette}>
					<Search class="size-4" />
					Command palette…
					{#if shortcutLabel("app.command-palette")}
						<DropdownMenu.Shortcut>{shortcutLabel("app.command-palette")}</DropdownMenu.Shortcut>
					{/if}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onShortcuts}>
					<Keyboard class="size-4" />
					Keyboard shortcuts
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={onAbout}>
					<Info class="size-4" />
					About Pixel Spell
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</nav>

	<div class="flex min-w-0 flex-1 items-center justify-center px-3">
		<div
			class="flex min-w-0 items-center gap-2 rounded-md border bg-muted/20 px-2.5 py-1 font-mono text-[0.625rem] tabular-nums text-muted-foreground shadow-sm"
		>
			<span class="shrink-0 font-medium text-foreground">
				{editor.doc.width} × {editor.doc.height}
			</span>
			<span class="h-3 w-px shrink-0 bg-border" aria-hidden="true"></span>
			<span class="shrink-0" title="Cursor position">
				{cursor ? `${cursor.x}, ${cursor.y}` : "—, —"}
			</span>
			<span class="h-3 w-px shrink-0 bg-border" aria-hidden="true"></span>
			<span class="shrink-0">Frame {editor.activeFrame + 1} / {editor.frameCount}</span>
			<span class="h-3 w-px shrink-0 bg-border" aria-hidden="true"></span>
			<span
				class="flex min-w-0 max-w-40 items-center gap-1"
				title={`Current layer${editor.activeLayer.color ? ` · ${layerColorName(editor.activeLayer.color)}` : ""}`}
			>
				{#if editor.activeLayer.color}
					<span
						class="size-2 shrink-0 rounded-full border border-black/20 dark:border-white/30"
						style:background={editor.activeLayer.color}
						aria-hidden="true"
					></span>
				{/if}
				<span class="truncate">Layer: {editor.activeLayer.name}</span>
			</span>
		</div>
	</div>

	<div class="flex shrink-0 items-center gap-2 pr-1">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant={editor.lockAlpha ? "secondary" : "ghost"}
						size="icon-sm"
						class={`relative overflow-hidden text-muted-foreground ${activeRing(editor.lockAlpha)}`}
						onclick={() => (editor.lockAlpha = !editor.lockAlpha)}
						aria-label="Toggle alpha lock"
						aria-pressed={editor.lockAlpha}
					>
						<span class="alpha-checker pointer-events-none absolute inset-0" aria-hidden="true"
						></span>
						{#if editor.lockAlpha}
							<span
								class="pointer-events-none absolute inset-0 bg-primary/20"
								aria-hidden="true"
							></span>
						{/if}
						<Lock class="relative size-4 text-foreground" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				Lock alpha — transparent pixels cannot be modified
			</Tooltip.Content>
		</Tooltip.Root>

		<Separator orientation="vertical" class="mx-1 h-5" />

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class={`text-muted-foreground ${activeRing(editor.mirrorX)}`}
						onclick={() => editor.toggleMirror("x")}
						aria-label="Toggle X axis mirror"
						aria-pressed={editor.mirrorX}
					>
						<FlipHorizontal2 class="size-4" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				X axis mirror
			</Tooltip.Content>
		</Tooltip.Root>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class={`text-muted-foreground ${activeRing(editor.mirrorY)}`}
						onclick={() => editor.toggleMirror("y")}
						aria-label="Toggle Y axis mirror"
						aria-pressed={editor.mirrorY}
					>
						<FlipVertical2 class="size-4" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				Y axis mirror
			</Tooltip.Content>
		</Tooltip.Root>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class={`text-muted-foreground ${activeRing(editor.mirrorDiagonalDown)}`}
						onclick={() => editor.toggleMirror("diagonal-down")}
						aria-label="Toggle diagonal \ mirror"
						aria-pressed={editor.mirrorDiagonalDown}
					>
						<FlipHorizontal2 class="size-4 rotate-45" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				Diagonal \ mirror
			</Tooltip.Content>
		</Tooltip.Root>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class={`text-muted-foreground ${activeRing(editor.mirrorDiagonalUp)}`}
						onclick={() => editor.toggleMirror("diagonal-up")}
						aria-label="Toggle diagonal / mirror"
						aria-pressed={editor.mirrorDiagonalUp}
					>
						<FlipHorizontal2 class="size-4 -rotate-45" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				Diagonal / mirror
			</Tooltip.Content>
		</Tooltip.Root>

		<Separator orientation="vertical" class="mx-1 h-5" />

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class={`text-muted-foreground ${activeRing(editor.radialEnabled)}`}
						onclick={() => editor.toggleRadial()}
						aria-label="Toggle radial symmetry"
						aria-pressed={editor.radialEnabled}
					>
						<Asterisk class="size-4" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				{editor.radialEnabled
					? `Radial symmetry — ${editor.radialCount}-fold`
					: "Radial symmetry"}
			</Tooltip.Content>
		</Tooltip.Root>

		<DropdownMenu.Root>
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props: tooltipProps })}
						<DropdownMenu.Trigger>
							{#snippet child({ props: menuProps })}
								<Button
									{...tooltipProps}
									{...menuProps}
									variant="ghost"
									size="icon-sm"
									class="text-muted-foreground"
									aria-label="Radial symmetry settings"
								>
									<ChevronDown class="size-4" />
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
					Radial symmetry settings
				</Tooltip.Content>
			</Tooltip.Root>
			<DropdownMenu.Content class="w-44" side="bottom" align="end">
				<DropdownMenu.Label>Symmetry count</DropdownMenu.Label>
				<DropdownMenu.RadioGroup
					value={String(editor.radialCount)}
					onValueChange={(value) => editor.setRadialCount(Number(value))}
				>
					{#each RADIAL_COUNTS as count (count)}
						<DropdownMenu.RadioItem value={String(count)} closeOnSelect>
							{count}-fold
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<Separator orientation="vertical" class="mx-1 h-5" />

		<DropdownMenu.Root>
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props: tooltipProps })}
						<DropdownMenu.Trigger>
							{#snippet child({ props: menuProps })}
								<Button
									{...tooltipProps}
									{...menuProps}
									variant="ghost"
									size="icon-sm"
									class="text-muted-foreground"
									aria-label="Layout"
								>
									<PanelsTopLeft class="size-4" />
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
					Layout
				</Tooltip.Content>
			</Tooltip.Root>
			<DropdownMenu.Content class="w-44" side="bottom" align="end">
				<DropdownMenu.Label>Layout</DropdownMenu.Label>
				<DropdownMenu.RadioGroup
					value={layout.preset}
					onValueChange={(value) => layout.setPreset(value)}
				>
					{#each LAYOUT_PRESETS as preset (preset.id)}
						<DropdownMenu.RadioItem value={preset.id} closeOnSelect>
							{preset.label}
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.Content>
		</DropdownMenu.Root>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class="text-muted-foreground"
						onclick={() => editor.toggleTheme()}
						aria-label={editor.darkTheme ? "Switch to light mode" : "Switch to dark mode"}
					>
						{#if editor.darkTheme}
							<Sun class="size-4" />
						{:else}
							<Moon class="size-4" />
						{/if}
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={8} class="px-2 py-1 text-xs">
				{editor.darkTheme ? "Switch to light mode" : "Switch to dark mode"}
			</Tooltip.Content>
		</Tooltip.Root>
	</div>
</header>
