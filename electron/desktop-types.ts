/** Shared IPC types for the Electron main process and preload bridge. */

export interface DesktopMenuState {
	canUndo: boolean;
	canRedo: boolean;
	hasSelection: boolean;
	hasClipboard: boolean;
	singleFrameSelected: boolean;
	colorMode: "rgba" | "indexed";
	showGrid: boolean;
	showPixelGrid: boolean;
	showRulers: boolean;
	showMouseGuides: boolean;
	showSlices: boolean;
	showPreview: boolean;
	showBrushPreview: boolean;
	showReferenceBoard: boolean;
	showTimeline: boolean;
	showTileset: boolean;
	show3dObjects: boolean;
	doubleTool: boolean;
	playing: boolean;
	desktopAutosave: boolean;
	hasFile: boolean;
}

export interface DesktopRecentFile {
	path: string;
	name: string;
	openedAt: number;
}

export interface DesktopProjectBytes {
	canceled: boolean;
	path?: string;
	name?: string;
	data?: Uint8Array;
	error?: string;
}

export interface DesktopReadResult {
	ok: boolean;
	path?: string;
	name?: string;
	data?: Uint8Array;
	error?: string;
}

export interface DesktopSaveResult {
	canceled?: boolean;
	ok: boolean;
	path?: string;
	name?: string;
	error?: string;
}

export interface DesktopWriteResult {
	ok: boolean;
	path?: string;
	error?: string;
}

export const DEFAULT_MENU_STATE: DesktopMenuState = {
	canUndo: false,
	canRedo: false,
	hasSelection: false,
	hasClipboard: false,
	singleFrameSelected: false,
	colorMode: "rgba",
	showGrid: false,
	showPixelGrid: false,
	showRulers: false,
	showMouseGuides: false,
	showSlices: true,
	showPreview: false,
	showBrushPreview: true,
	showReferenceBoard: false,
	showTimeline: true,
	showTileset: false,
	show3dObjects: false,
	doubleTool: false,
	playing: false,
	desktopAutosave: false,
	hasFile: false,
};
