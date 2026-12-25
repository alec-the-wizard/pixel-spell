import type { AudioSource, Layer, PixelDoc } from "./types.js";

/** File extensions accepted as audio imports and drag-and-drop files. */
export const AUDIO_EXTENSIONS = [
	"wav",
	"wave",
	"mp3",
	"ogg",
	"oga",
	"opus",
	"m4a",
	"aac",
	"flac",
	"weba",
	"aiff",
	"aif",
] as const;

const AUDIO_EXTENSION_SET = new Set<string>(AUDIO_EXTENSIONS);

/** Maximum size of one imported audio file. */
export const MAX_AUDIO_FILE_BYTES = 64 * 1024 * 1024;
/** Total embedded audio bytes permitted in one project file. */
export const MAX_TOTAL_AUDIO_BYTES = 256 * 1024 * 1024;
/** Waveform bucket count stored with each audio source. */
export const AUDIO_PEAK_BUCKETS = 512;

export const MIN_AUDIO_SPEED = 0.25;
export const MAX_AUDIO_SPEED = 4;
export const MAX_AUDIO_GAIN = 2;
export const MIN_AUDIO_GAIN = 0;

/** HTML file-input accept list for audio files. */
export const AUDIO_IMPORT_ACCEPT = [
	...AUDIO_EXTENSIONS.map((extension) => `.${extension}`),
	"audio/*",
]
	.join(",");

const MIME_BY_EXTENSION: Record<string, string> = {
	wav: "audio/wav",
	wave: "audio/wav",
	mp3: "audio/mpeg",
	ogg: "audio/ogg",
	oga: "audio/ogg",
	opus: "audio/ogg",
	m4a: "audio/mp4",
	aac: "audio/aac",
	flac: "audio/flac",
	weba: "audio/webm",
	aiff: "audio/aiff",
	aif: "audio/aiff",
};

const EXTENSION_BY_MIME: Record<string, string> = {
	"audio/wav": "wav",
	"audio/wave": "wav",
	"audio/x-wav": "wav",
	"audio/vnd.wave": "wav",
	"audio/mpeg": "mp3",
	"audio/mp3": "mp3",
	"audio/ogg": "ogg",
	"audio/opus": "opus",
	"audio/mp4": "m4a",
	"audio/x-m4a": "m4a",
	"audio/aac": "aac",
	"audio/flac": "flac",
	"audio/x-flac": "flac",
	"audio/webm": "weba",
	"audio/aiff": "aiff",
	"audio/x-aiff": "aiff",
};

/** True for a supported audio extension (without requiring the dot). */
export function isAudioExtension(extension: string): boolean {
	return AUDIO_EXTENSION_SET.has(extension.toLowerCase().replace(/^\./, ""));
}

/** MIME type used when an imported audio file has no declared MIME type. */
export function audioMimeForExtension(extension: string): string {
	return MIME_BY_EXTENSION[extension.toLowerCase().replace(/^\./, "")] ?? "audio/mpeg";
}

/** Extension corresponding to a known audio MIME type, if any. */
export function audioExtensionForMime(mime: string): string {
	return EXTENSION_BY_MIME[mime.toLowerCase().split(";")[0]!.trim()] ?? "";
}

function startsWithBytes(bytes: Uint8Array, signature: readonly number[]): boolean {
	if (bytes.length < signature.length) return false;
	return signature.every((byte, index) => bytes[index] === byte);
}

function startsWithText(bytes: Uint8Array, text: string): boolean {
	if (bytes.length < text.length) return false;
	for (let index = 0; index < text.length; index++) {
		if (String.fromCharCode(bytes[index]!).toLowerCase() !== text[index]) return false;
	}
	return true;
}

/** Detects a supported audio container from its magic bytes. */
export function sniffAudioExtension(bytes: Uint8Array): string {
	// RIFF/WAVE or little-endian WAVE aliases.
	if (startsWithText(bytes, "riff") && startsWithText(bytes.subarray(8), "wave")) {
		return "wav";
	}
	if (startsWithBytes(bytes, [0x49, 0x44, 0x33])) return "mp3"; // ID3 tag
	if (startsWithBytes(bytes, [0xff, 0xfb]) || startsWithBytes(bytes, [0xff, 0xf3]) || startsWithBytes(bytes, [0xff, 0xf2])) {
		return "mp3";
	}
	if (startsWithText(bytes, "oggS")) return "ogg";
	if (startsWithText(bytes, "fLaC")) return "flac";
	if (startsWithText(bytes, "FORM") && startsWithText(bytes.subarray(8), "aiff")) {
		return "aiff";
	}
	if (startsWithText(bytes.subarray(4), "ftyp")) {
		const brand = String.fromCharCode(
			bytes[8] ?? 0,
			bytes[9] ?? 0,
			bytes[10] ?? 0,
			bytes[11] ?? 0,
		).toLowerCase();
		if (brand === "m4a " || brand === "m4b " || brand === "mp42" || brand === "isom") {
			return "m4a";
		}
	}
	if (startsWithBytes(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "weba";
	return "";
}

export function normalizeAudioPeaks(
	peaks: readonly number[] | undefined,
	bucketCount = AUDIO_PEAK_BUCKETS,
): number[] {
	const count = Math.max(1, Math.min(4096, Math.round(bucketCount) || AUDIO_PEAK_BUCKETS));
	const output = new Array<number>(count).fill(0);
	if (!peaks || peaks.length === 0) return output;
	if (peaks.length === count) {
		return peaks.map((value) =>
			Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0,
		);
	}
	for (let index = 0; index < count; index++) {
		const sourceIndex = Math.min(
			peaks.length - 1,
			Math.floor((index / count) * peaks.length),
		);
		const value = peaks[sourceIndex];
		output[index] =
			value !== undefined && Number.isFinite(value)
				? Math.max(0, Math.min(1, value))
				: 0;
	}
	return output;
}

/** Computes normalized peak buckets from one or more decoded channel buffers. */
export function computeAudioPeaks(
	channels: readonly Float32Array[],
	bucketCount = AUDIO_PEAK_BUCKETS,
): number[] {
	const count = Math.max(1, Math.min(4096, Math.round(bucketCount) || AUDIO_PEAK_BUCKETS));
	const peaks = new Array<number>(count).fill(0);
	if (channels.length === 0) return peaks;
	let frameCount = Infinity;
	for (const channel of channels) frameCount = Math.min(frameCount, channel.length);
	if (!Number.isFinite(frameCount) || frameCount <= 0) return peaks;

	let maxPeak = 0;
	// Very long clips are sampled at a bounded frame count; peak buckets stay
	// representative without blocking the UI.
	const stride = Math.max(1, Math.floor(frameCount / 2_000_000));
	for (let frame = 0; frame < frameCount; frame += stride) {
		let amplitude = 0;
		for (const channel of channels) {
			const value = Math.abs(channel[frame] ?? 0);
			if (value > amplitude) amplitude = value;
		}
		if (amplitude > maxPeak) maxPeak = amplitude;
		const bucket = Math.min(count - 1, Math.floor((frame / frameCount) * count));
		if (amplitude > peaks[bucket]!) peaks[bucket] = amplitude;
	}
	if (maxPeak > 0) {
		for (let index = 0; index < count; index++) {
			peaks[index] = Math.max(0, Math.min(1, peaks[index]! / maxPeak));
		}
	}
	return peaks;
}

interface ParsedWav {
	duration: number;
	sampleRate: number;
	channels: number;
	peaks: number[];
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
	let text = "";
	for (let index = 0; index < length && offset + index < bytes.length; index++) {
		text += String.fromCharCode(bytes[offset + index]!);
	}
	return text;
}

function readU16(bytes: Uint8Array, offset: number): number {
	return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readU32(bytes: Uint8Array, offset: number): number {
	return (
		((bytes[offset] ?? 0) |
			((bytes[offset + 1] ?? 0) << 8) |
			((bytes[offset + 2] ?? 0) << 16) |
			((bytes[offset + 3] ?? 0) << 24)) >>>
		0
	);
}

/**
 * Parses an uncompressed PCM/float WAV file directly (no browser APIs), which
 * also lets deterministic benchmarks and restricted environments analyze WAV
 * imports. Returns null for unsupported or malformed containers.
 */
export function parseWavAudio(bytes: Uint8Array): ParsedWav | null {
	if (bytes.length < 44) return null;
	if (readAscii(bytes, 0, 4) !== "RIFF" || readAscii(bytes, 8, 4) !== "WAVE") {
		return null;
	}
	let format = 0;
	let channels = 0;
	let sampleRate = 0;
	let blockAlign = 0;
	let bitsPerSample = 0;
	let dataOffset = -1;
	let dataLength = 0;

	let offset = 12;
	while (offset + 8 <= bytes.length) {
		const id = readAscii(bytes, offset, 4);
		const size = readU32(bytes, offset + 4);
		const dataStart = offset + 8;
		const available = Math.min(size, bytes.length - dataStart);
		if (id === "fmt " && available >= 16) {
			format = readU16(bytes, dataStart);
			channels = readU16(bytes, dataStart + 2);
			sampleRate = readU32(bytes, dataStart + 4);
			blockAlign = readU16(bytes, dataStart + 12);
			bitsPerSample = readU16(bytes, dataStart + 14);
			// WAVE_FORMAT_EXTENSIBLE stores the real format in its subformat GUID.
			if (format === 0xfffe && available >= 26) {
				format = readU16(bytes, dataStart + 24);
			}
		} else if (id === "data") {
			dataOffset = dataStart;
			dataLength = available;
		}
		offset = dataStart + size + (size & 1);
	}
	if (dataOffset < 0 || channels < 1 || channels > 32 || sampleRate < 1) return null;
	if (format !== 1 && format !== 3) return null;
	if (![8, 16, 24, 32].includes(bitsPerSample)) return null;
	const bytesPerSample = bitsPerSample / 8;
	const frameSize = blockAlign > 0 ? blockAlign : channels * bytesPerSample;
	if (frameSize < channels * bytesPerSample) return null;
	const frameCount = Math.floor(dataLength / frameSize);
	if (frameCount < 1) return null;

	const peaks = new Array<number>(AUDIO_PEAK_BUCKETS).fill(0);
	const stride = Math.max(1, Math.floor(frameCount / 2_000_000));
	let maxPeak = 0;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	for (let frame = 0; frame < frameCount; frame += stride) {
		let amplitude = 0;
		for (let channel = 0; channel < channels; channel++) {
			const sampleOffset = dataOffset + frame * frameSize + channel * bytesPerSample;
			let value = 0;
			if (format === 3 && bitsPerSample === 32) {
				value = view.getFloat32(sampleOffset, true);
			} else if (bitsPerSample === 8) {
				value = ((bytes[sampleOffset] ?? 128) - 128) / 128;
			} else if (bitsPerSample === 16) {
				value = view.getInt16(sampleOffset, true) / 32768;
			} else if (bitsPerSample === 24) {
				const raw =
					(bytes[sampleOffset] ?? 0) |
					((bytes[sampleOffset + 1] ?? 0) << 8) |
					((bytes[sampleOffset + 2] ?? 0) << 16);
				const signed = raw & 0x800000 ? raw | 0xff000000 : raw;
				value = signed / 8388608;
			} else {
				value = view.getInt32(sampleOffset, true) / 2147483648;
			}
			const absolute = Math.abs(value);
			if (absolute > amplitude) amplitude = absolute;
		}
		if (amplitude > maxPeak) maxPeak = amplitude;
		const bucket = Math.min(
			AUDIO_PEAK_BUCKETS - 1,
			Math.floor((frame / frameCount) * AUDIO_PEAK_BUCKETS),
		);
		if (amplitude > peaks[bucket]!) peaks[bucket] = amplitude;
	}
	if (maxPeak > 0) {
		for (let index = 0; index < AUDIO_PEAK_BUCKETS; index++) {
			peaks[index] = Math.max(0, Math.min(1, peaks[index]! / maxPeak));
		}
	}
	return {
		duration: frameCount / sampleRate,
		sampleRate,
		channels,
		peaks,
	};
}

function decodeWithAudioContext(bytes: Uint8Array): Promise<AudioBuffer> {
	const scope = globalThis as typeof globalThis & {
		AudioContext?: typeof AudioContext;
		webkitAudioContext?: typeof AudioContext;
	};
	const AudioContextCtor = scope.AudioContext ?? scope.webkitAudioContext;
	if (!AudioContextCtor) {
		return Promise.reject(new Error("Web Audio decoding is not available."));
	}
	const context = new AudioContextCtor();
	// decodeAudioData detaches its input, so hand it a disposable copy; the
	// original bytes stay untouched for the saved project file.
	const copy = bytes.slice().buffer;
	const promise = context.decodeAudioData(copy);
	return promise.finally(() => {
		void context.close?.().catch(() => {});
	});
}

/**
 * Analyzes encoded audio bytes into an immutable project audio source. WAV is
 * parsed directly; compressed formats use the browser's Web Audio decoder.
 */
export async function loadAudioSource(
	bytes: Uint8Array,
	fileName: string,
	mime?: string,
): Promise<AudioSource> {
	if (bytes.length === 0) throw new Error("The audio file is empty.");
	if (bytes.length > MAX_AUDIO_FILE_BYTES) {
		throw new Error(
			`Audio files must be smaller than ${Math.round(MAX_AUDIO_FILE_BYTES / (1024 * 1024))} MB.`,
		);
	}
	const extension =
		sniffAudioExtension(bytes) ||
		fileName.split(".").pop()?.toLowerCase() ||
		audioExtensionForMime(mime ?? "");
	const resolvedMime =
		mime && mime.startsWith("audio/")
			? mime
			: audioMimeForExtension(extension || "mp3");
	const name = fileName.trim().slice(0, 160) || "Audio";

	const wav =
		extension === "wav" || extension === "wave" ? parseWavAudio(bytes) : null;
	if (wav) {
		return {
			name,
			mime: resolvedMime,
			bytes,
			duration: wav.duration,
			peaks: wav.peaks,
			sampleRate: wav.sampleRate,
			channels: wav.channels,
		};
	}

	let buffer: AudioBuffer;
	try {
		buffer = await decodeWithAudioContext(bytes);
	} catch {
		throw new Error(
			"This audio file could not be decoded. Choose a WAV, MP3, OGG, M4A, or FLAC file.",
		);
	}
	const channels: Float32Array[] = [];
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		channels.push(buffer.getChannelData(channel));
	}
	const duration = Number.isFinite(buffer.duration)
		? buffer.duration
		: buffer.length / Math.max(1, buffer.sampleRate);
	return {
		name,
		mime: resolvedMime,
		bytes,
		duration,
		peaks: computeAudioPeaks(channels),
		sampleRate: buffer.sampleRate,
		channels: buffer.numberOfChannels,
	};
}

/** True for an audio layer node. */
export function isAudioLayer(layer: Layer | null | undefined): boolean {
	return !!layer && layer.isAudio === true;
}

/** Zero-based starting frame, clamped to the document's current frame range. */
export function audioLayerStartFrame(layer: Layer, frameCount: number): number {
	const last = Math.max(0, frameCount - 1);
	const raw = Number(layer.audioStartFrame ?? 0);
	return Number.isFinite(raw) ? Math.max(0, Math.min(last, Math.round(raw))) : 0;
}

export function audioLayerGain(layer: Layer): number {
	const raw = Number(layer.audioGain ?? 1);
	return Number.isFinite(raw)
		? Math.max(MIN_AUDIO_GAIN, Math.min(MAX_AUDIO_GAIN, raw))
		: 1;
}

export function audioLayerPan(layer: Layer): number {
	const raw = Number(layer.audioPan ?? 0);
	return Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
}

export function audioLayerSpeed(layer: Layer): number {
	const raw = Number(layer.audioSpeed ?? 1);
	return Number.isFinite(raw)
		? Math.max(MIN_AUDIO_SPEED, Math.min(MAX_AUDIO_SPEED, raw))
		: 1;
}

/** Effective timeline duration of a document at its fps. */
export function audioTimelineDuration(doc: PixelDoc): number {
	const fps = Math.max(1, Math.min(60, doc.fps || 12));
	return Math.max(0, doc.frames.length) / fps;
}

/** Start position of a frame on the audio timeline (seconds at timeline fps). */
export function audioFrameTime(doc: PixelDoc, frameIndex: number): number {
	const fps = Math.max(1, Math.min(60, doc.fps || 12));
	return Math.max(0, frameIndex) / fps;
}

/** Timeline time where an audio layer starts (seconds). */
export function audioLayerStartTime(doc: PixelDoc, layer: Layer): number {
	return audioFrameTime(
		doc,
		audioLayerStartFrame(layer, doc.frames.length),
	);
}

/** Timeline time where the clip naturally ends, before timeline clipping. */
export function audioLayerEndTime(doc: PixelDoc, layer: Layer): number {
	if (!layer.audio) return audioLayerStartTime(doc, layer);
	const speed = audioLayerSpeed(layer);
	return audioLayerStartTime(doc, layer) + layer.audio.duration / speed;
}

/**
 * Source playback time corresponding to a document timeline time, or null
 * before the layer starts and after the clip ends.
 */
export function audioSourceTimeAt(
	doc: PixelDoc,
	layer: Layer,
	documentTime: number,
): number | null {
	if (!layer.audio) return null;
	const sourceTime =
		(documentTime - audioLayerStartTime(doc, layer)) * audioLayerSpeed(layer);
	if (sourceTime < 0 || sourceTime > layer.audio.duration) return null;
	return sourceTime;
}

/** Samples the normalized peak array at a 0..1 fraction of the clip. */
export function audioPeakAt(source: AudioSource, fraction: number): number {
	if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) return 0;
	const peaks = source.peaks;
	if (peaks.length === 0) return 0;
	const position = fraction * (peaks.length - 1);
	const index = Math.floor(position);
	const value = peaks[index] ?? 0;
	if (index >= peaks.length - 1) return value;
	const next = peaks[index + 1] ?? value;
	const mix = position - index;
	return value + (next - value) * mix;
}

export interface AudioTimeRange {
	start: number;
	end: number;
}

/** Timeline span (seconds) covered by the selected frame indices. */
export function audioSelectionTimeRange(
	doc: PixelDoc,
	frameIndices: readonly number[],
): AudioTimeRange | null {
	if (frameIndices.length === 0 || doc.frames.length === 0) return null;
	const valid = frameIndices
		.filter((index) => Number.isInteger(index) && index >= 0 && index < doc.frames.length)
		.sort((a, b) => a - b);
	if (valid.length === 0) return null;
	return {
		start: audioFrameTime(doc, valid[0]!),
		end: audioFrameTime(doc, valid[valid.length - 1]! + 1),
	};
}

export interface AudioClipWindow {
	/** Seconds to wait after the requested range starts before playing. */
	delay: number;
	/** Offset inside the source clip, in source seconds. */
	offset: number;
	/** Played span in document/timeline seconds. */
	documentDuration: number;
	/** Played span in source-buffer seconds (before playbackRate). */
	sourceDuration: number;
	playbackRate: number;
}

/**
 * Intersects an audio layer with a document timeline window. Returns null when
 * the list is empty or the clip does not overlap the range.
 */
export function audioLayerWindow(
	doc: PixelDoc,
	layer: Layer,
	rangeStart: number,
	rangeEnd: number,
): AudioClipWindow | null {
	const source = layer.audio;
	if (!source) return null;
	const startTime = audioLayerStartTime(doc, layer);
	const speed = audioLayerSpeed(layer);
	const endTime = startTime + source.duration / speed;
	const from = Math.max(rangeStart, startTime, 0);
	const to = Math.min(rangeEnd, endTime);
	if (to <= from || to <= rangeStart) return null;
	const offset = Math.max(0, (from - startTime) * speed);
	const sourceDuration = Math.min(
		source.duration - offset,
		(to - from) * speed,
	);
	if (sourceDuration <= 0) return null;
	return {
		delay: Math.max(0, from - rangeStart),
		offset,
		documentDuration: sourceDuration / speed,
		sourceDuration,
		playbackRate: speed,
	};
}

function parentVisible(doc: PixelDoc, layer: Layer): boolean {
	const byId = new Map(doc.layers.map((item) => [item.id, item]));
	let parentId = layer.parentId;
	let guard = 0;
	while (parentId && guard++ < 64) {
		const parent = byId.get(parentId);
		if (!parent || parent.visible === false) return false;
		parentId = parent.parentId;
	}
	return true;
}

/** True when an audio layer is unmuted (its eye and ancestor groups are on). */
export function isAudioLayerAudible(doc: PixelDoc, layer: Layer): boolean {
	if (!isAudioLayer(layer) || !layer.audio || layer.visible === false) return false;
	return parentVisible(doc, layer);
}

/** All unmuted audio layers that currently have a sound assigned. */
export function audibleAudioLayers(doc: PixelDoc): Layer[] {
	return doc.layers.filter((layer) => isAudioLayerAudible(doc, layer));
}

/** Formats seconds as `m:ss.s` for property and import previews. */
export function formatAudioDuration(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds < 0) return "0:00.0";
	const minutes = Math.floor(seconds / 60);
	const remainder = seconds - minutes * 60;
	return `${minutes}:${remainder.toFixed(1).padStart(4, "0")}`;
}

/** True when any layer uses audio. */
export function hasAudioLayers(doc: PixelDoc): boolean {
	return doc.layers.some(isAudioLayer);
}

