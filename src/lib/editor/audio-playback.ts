import {
	audioLayerGain,
	audioLayerPan,
	audioLayerWindow,
	isAudioLayerAudible,
	type AudioClipWindow,
} from "./audio.js";
import type { AudioSource, Layer, PixelDoc } from "./types.js";

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | null {
	const scope = globalThis as typeof globalThis & {
		AudioContext?: AudioContextConstructor;
		webkitAudioContext?: AudioContextConstructor;
	};
	return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

let playbackContext: AudioContext | null = null;
let playbackGeneration = 0;
let activeSession: PlaybackSession | null = null;

const decodedBuffers = new WeakMap<
	Uint8Array,
	{ promise: Promise<AudioBuffer> }
>();
const reversedBuffers = new WeakMap<AudioBuffer, AudioBuffer>();

function getDecodedBuffer(
	context: AudioContext,
	source: AudioSource,
): Promise<AudioBuffer> {
	const bytes = source.bytes;
	const cached = decodedBuffers.get(bytes);
	if (cached) return cached.promise;
	const promise = (async () => {
		try {
			const copy = bytes.slice().buffer;
			return await context.decodeAudioData(copy);
		} catch (error) {
			decodedBuffers.delete(bytes);
			throw error;
		}
	})();
	decodedBuffers.set(bytes, { promise });
	return promise;
}

function getReversedBuffer(
	context: AudioContext,
	buffer: AudioBuffer,
): AudioBuffer {
	const cached = reversedBuffers.get(buffer);
	if (cached) return cached;
	const reversed = context.createBuffer(
		buffer.numberOfChannels,
		buffer.length,
		buffer.sampleRate,
	);
	for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
		const source = buffer.getChannelData(channel);
		const target = reversed.getChannelData(channel);
		for (let index = 0; index < source.length; index++) {
			target[index] = source[source.length - 1 - index]!;
		}
	}
	reversedBuffers.set(buffer, reversed);
	return reversed;
}

function ensurePlaybackContext(): AudioContext | null {
	if (playbackContext && playbackContext.state !== "closed") return playbackContext;
	const Ctor = audioContextConstructor();
	if (!Ctor) return null;
	try {
		playbackContext = new Ctor();
	} catch {
		playbackContext = null;
	}
	return playbackContext;
}

interface Voice {
	layerId: string;
	source: AudioBufferSourceNode;
	gain: GainNode;
	panner: StereoPannerNode | null;
}

export type AudioPlaybackDirection =
	| "forward"
	| "backward"
	| "ping-pong"
	| "ping-pong-reverse";

export type AudioPhaseDirection = "forward" | "backward";

interface PlaybackPhase {
	/** Document timeline time where the phase starts. */
	from: number;
	/** Document timeline time where the phase ends. */
	to: number;
	backward: boolean;
}

interface PlaybackSession {
	generation: number;
	doc: PixelDoc;
	context: AudioContext;
	destination: AudioNode;
	voices: Voice[];
	onTime:
		| ((time: number | null, direction?: AudioPhaseDirection) => void)
		| null;
	loop: boolean;
	direction: AudioPlaybackDirection;
	loopStart: number;
	rangeEnd: number;
	startTime: number;
	completedPhases: number;
	tickTimer: ReturnType<typeof setInterval> | null;
	stopped: boolean;
}

function clearSessionTimers(session: PlaybackSession): void {
	if (session.tickTimer !== null) {
		clearInterval(session.tickTimer);
		session.tickTimer = null;
	}
}

function stopVoice(voice: Voice): void {
	try {
		voice.source.stop();
	} catch {
		// Already ended or never started.
	}
	try {
		voice.source.disconnect();
		voice.gain.disconnect();
		voice.panner?.disconnect();
	} catch {
		// Nodes may already be disconnected.
	}
}

function disposeSession(session: PlaybackSession, notify: boolean): void {
	if (session.stopped) return;
	session.stopped = true;
	clearSessionTimers(session);
	for (const voice of session.voices) stopVoice(voice);
	session.voices = [];
	if (activeSession === session) activeSession = null;
	if (notify) session.onTime?.(null);
}

/** Stops every audio preview/playback voice and clears the playhead timer. */
export function stopAudioPlayback(notify = false): void {
	playbackGeneration++;
	const session = activeSession;
	activeSession = null;
	if (session) disposeSession(session, notify);
}

/** Silences active voices belonging to layers that were muted or deleted. */
export function stopAudioLayers(layerIds: Iterable<string>, notify = false): void {
	const ids = new Set(layerIds);
	if (ids.size === 0) return;
	const session = activeSession;
	if (!session) return;
	session.voices = session.voices.filter((voice) => {
		if (!ids.has(voice.layerId)) return true;
		stopVoice(voice);
		return false;
	});
	if (notify) session.onTime?.(null);
}

function connectVoice(
	context: AudioContext,
	destination: AudioNode,
	layerId: string,
	buffer: AudioBuffer,
	window: AudioClipWindow,
	layer: Layer,
	when: number,
	started: Voice[],
): Voice {
	const source = context.createBufferSource();
	source.buffer = buffer;
	source.playbackRate.value = window.playbackRate;
	const gain = context.createGain();
	gain.gain.value = audioLayerGain(layer);
	let panner: StereoPannerNode | null = null;
	if (typeof context.createStereoPanner === "function") {
		panner = context.createStereoPanner();
		panner.pan.value = audioLayerPan(layer);
		gain.connect(panner);
		panner.connect(destination);
	} else {
		gain.connect(destination);
	}
	source.connect(gain);
	const start = when + window.delay;
	const stop = start + window.documentDuration + 0.015;
	source.start(start, Math.max(0, window.offset));
	try {
		source.stop(stop);
	} catch {
		// If stop is unsupported the source simply plays to its end.
	}
	const voice: Voice = { layerId, source, gain, panner };
	source.onended = () => {
		try {
			source.disconnect();
			gain.disconnect();
			panner?.disconnect();
		} catch {
			// Ignore double-disconnect when the session is torn down.
		}
	};
	started.push(voice);
	return voice;
}

interface PendingLayer {
	layer: Layer;
	buffer: AudioBuffer;
	window: AudioClipWindow;
}

async function resolvePendingLayers(
	context: AudioContext,
	doc: PixelDoc,
	phaseFrom: number,
	phaseTo: number,
	backward: boolean,
): Promise<PendingLayer[]> {
	const low = Math.min(phaseFrom, phaseTo);
	const high = Math.max(phaseFrom, phaseTo);
	const phaseDuration = high - low;
	const targets: {
		layer: Layer;
		window: AudioClipWindow;
		backward: boolean;
	}[] = [];
	for (const layer of doc.layers) {
		if (!isAudioLayerAudible(doc, layer) || !layer.audio) continue;
		const forward = audioLayerWindow(doc, layer, low, high);
		if (!forward) continue;
		if (!backward) {
			targets.push({ layer, window: forward, backward: false });
			continue;
		}
		// Backward playback uses the reversed buffer: the segment that ended the
		// forward window is played first, and the delay is measured from `high`.
		const delay = Math.max(
			0,
			phaseDuration - forward.delay - forward.documentDuration,
		);
		targets.push({
			layer,
			window: {
				...forward,
				delay,
			},
			backward: true,
		});
	}
	if (targets.length === 0) return [];
	const resolved = await Promise.all(
		targets.map(async (target) => {
			try {
				const normal = await getDecodedBuffer(
					context,
					target.layer.audio!,
				);
				if (!target.backward) {
					return {
						layer: target.layer,
						buffer: normal,
						window: target.window,
					};
				}
				const sourceHi =
					(target.window.offset ?? 0) + target.window.sourceDuration;
				const reversedOffset = Math.max(
					0,
					Math.min(normal.duration, normal.duration - sourceHi),
				);
				return {
					layer: target.layer,
					buffer: getReversedBuffer(context, normal),
					window: {
						...target.window,
						offset: reversedOffset,
					},
				};
			} catch {
				return null;
			}
		}),
	);
	return resolved.filter((entry): entry is PendingLayer => entry !== null);
}

function firstPhase(session: PlaybackSession): PlaybackPhase {
	const backward =
		session.direction === "backward" ||
		session.direction === "ping-pong-reverse";
	if (backward) {
		return {
			from: session.startTime,
			to: session.loopStart,
			backward: true,
		};
	}
	return {
		from: session.startTime,
		to: session.rangeEnd,
		backward: false,
	};
}

function nextPhase(
	session: PlaybackSession,
	completed: PlaybackPhase,
): PlaybackPhase | null {
	if (completed.to === completed.from) return null;
	const isPingPong =
		session.direction === "ping-pong" ||
		session.direction === "ping-pong-reverse";
	if (!isPingPong) {
		if (!session.loop) return null;
		if (session.direction === "backward") {
			return {
				from: session.rangeEnd,
				to: session.loopStart,
				backward: true,
			};
		}
		return {
			from: session.loopStart,
			to: session.rangeEnd,
			backward: false,
		};
	}
	// Non-looping ping-pong makes one forward and one backward pass; looping
	// ping-pong keeps alternating between them indefinitely.
	if (!session.loop && session.completedPhases >= 2) return null;
	if (completed.backward) {
		return {
			from: session.loopStart,
			to: session.rangeEnd,
			backward: false,
		};
	}
	return {
		from: session.rangeEnd,
		to: session.loopStart,
		backward: true,
	};
}

async function schedulePhase(
	session: PlaybackSession,
	phase: PlaybackPhase,
): Promise<void> {
	if (session.stopped || session.generation !== playbackGeneration) return;
	const pending = await resolvePendingLayers(
		session.context,
		session.doc,
		phase.from,
		phase.to,
		phase.backward,
	);
	if (session.stopped || session.generation !== playbackGeneration) return;
	clearSessionTimers(session);
	const context = session.context;
	const base = context.currentTime + 0.015;
	for (const entry of pending) {
		const voice = connectVoice(
			context,
			session.destination,
			entry.layer.id,
			entry.buffer,
			entry.window,
			entry.layer,
			base,
			session.voices,
		);
		// Ensure naturally ended voices do not accumulate across long animations.
		const cleanup = voice.source;
		cleanup.addEventListener("ended", () => {
			session.voices = session.voices.filter((item) => item !== voice);
		});
	}
	const duration = Math.max(0, Math.abs(phase.to - phase.from));
	const phaseDirection: AudioPhaseDirection = phase.backward
		? "backward"
		: "forward";
	const startedAt =
		(typeof performance !== "undefined" ? performance.now() : Date.now()) + 15;
	const tick = () => {
		if (session.stopped || session.generation !== playbackGeneration) return;
		const now =
			typeof performance !== "undefined" ? performance.now() : Date.now();
		const elapsed = Math.max(0, (now - startedAt) / 1000);
		if (duration > 0 && elapsed < duration) {
			const progress = elapsed / duration;
			session.onTime?.(
				phase.from + (phase.to - phase.from) * progress,
				phaseDirection,
			);
			return;
		}
		session.completedPhases++;
		const next = nextPhase(session, phase);
		if (next) {
			clearSessionTimers(session);
			void schedulePhase(session, next);
			return;
		}
		session.onTime?.(null);
		disposeSession(session, false);
	};
	session.onTime?.(phase.from, phaseDirection);
	if (duration <= 0) {
		// Empty ranges still advance to the next phase (or finish) cleanly.
		tick();
		return;
	}
	session.tickTimer = setInterval(tick, 33);
}

export interface AudioRangePlaybackOptions {
	direction?: AudioPlaybackDirection;
	loop?: boolean;
	/** Lower timeline bound used when looping or pausing inside a range. */
	loopStart?: number;
	/** Initial document time for the first phase. */
	startTime?: number;
	onTime?: (time: number | null, direction?: AudioPhaseDirection) => void;
}

function normalizeDirection(
	value: AudioPlaybackDirection | undefined,
): AudioPlaybackDirection {
	switch (value) {
		case "backward":
		case "ping-pong":
		case "ping-pong-reverse":
			return value;
		default:
			return "forward";
	}
}

/**
 * Plays every unmuted audio layer over a document timeline window (seconds).
 * Supports forward, backward, and ping-pong passes (including reversed audio
 * buffers for backward phases). Returns false when the document has no
 * audible audio layers or Web Audio is unavailable.
 */
export function playAudioRange(
	doc: PixelDoc,
	rangeStart: number,
	rangeEnd: number,
	options: AudioRangePlaybackOptions = {},
): boolean {
	const context = ensurePlaybackContext();
	if (!context) return false;
	const hasAudible = doc.layers.some(
		(layer) => isAudioLayerAudible(doc, layer) && layer.audio,
	);
	if (!hasAudible) {
		stopAudioPlayback();
		options.onTime?.(null);
		return false;
	}
	const rawStart = Number.isFinite(rangeStart) ? rangeStart : 0;
	const rawEnd = Number.isFinite(rangeEnd) ? rangeEnd : rawStart;
	const start = Math.max(0, Math.min(rawStart, rawEnd));
	const end = Math.max(0, Math.max(rawStart, rawEnd));
	const loopStart = Math.max(start, Math.min(end, options.loopStart ?? start));
	const direction = normalizeDirection(options.direction);
	const defaultStart =
		direction === "backward" || direction === "ping-pong-reverse"
			? end
			: start;
	const startTime = Math.max(
		loopStart,
		Math.min(end, options.startTime ?? defaultStart),
	);
	stopAudioPlayback(false);
	void context.resume?.().catch(() => {});
	const generation = ++playbackGeneration;
	const session: PlaybackSession = {
		generation,
		doc,
		context,
		destination: context.destination,
		voices: [],
		onTime: options.onTime ?? null,
		loop: options.loop === true,
		direction,
		loopStart,
		rangeEnd: end,
		startTime,
		completedPhases: 0,
		tickTimer: null,
		stopped: false,
	};
	activeSession = session;
	const phase = firstPhase(session);
	const phaseDirection: AudioPhaseDirection = phase.backward
		? "backward"
		: "forward";
	options.onTime?.(phase.from, phaseDirection);
	void schedulePhase(session, phase);
	return true;
}

export interface AudioExportHandle {
	/** Audio tracks to add to the recorder's MediaStream. */
	audioTracks: MediaStreamTrack[];
	/** Schedules the mixed audio; call immediately before/after recording starts. */
	start: () => void;
	/** Stops sources and closes the offline export context. */
	stop: () => void;
}

/**
 * Builds a real-time audio mix for video export. The caller records the
 * returned audio tracks together with the canvas video track.
 */
export async function prepareAudioExport(
	doc: PixelDoc,
	rangeStart: number,
	rangeEnd: number,
): Promise<AudioExportHandle | null> {
	const Ctor = audioContextConstructor();
	if (!Ctor) return null;
	let context: AudioContext;
	try {
		context = new Ctor();
	} catch {
		return null;
	}
	const start = Math.max(0, Number.isFinite(rangeStart) ? rangeStart : 0);
	const end = Math.max(start, Number.isFinite(rangeEnd) ? rangeEnd : start);
	const pending = await resolvePendingLayers(context, doc, start, end, false);
	if (pending.length === 0) {
		void context.close?.().catch(() => {});
		return null;
	}
	const destination = context.createMediaStreamDestination();
	const audioTracks = destination.stream.getAudioTracks();
	let sources: Voice[] = [];
	let started = false;
	let stopped = false;
	return {
		audioTracks,
		start: () => {
			if (started || stopped) return;
			started = true;
			void context.resume?.().catch(() => {});
			const base = context.currentTime + 0.02;
			for (const entry of pending) {
				const voice = connectVoice(
					context,
					destination,
					entry.layer.id,
					entry.buffer,
					entry.window,
					entry.layer,
					base,
					sources,
				);
				void voice;
			}
		},
		stop: () => {
			if (stopped) return;
			stopped = true;
			for (const voice of sources) stopVoice(voice);
			sources = [];
			for (const track of audioTracks) {
				try {
					track.stop();
				} catch {
					// Ignore already-stopped tracks.
				}
			}
			void context.close?.().catch(() => {});
		},
	};
}

/** True when the document has any unmuted audio layer with a sound. */
export function hasAudibleAudio(doc: PixelDoc): boolean {
	return doc.layers.some(
		(layer) => isAudioLayerAudible(doc, layer) && layer.audio,
	);
}
