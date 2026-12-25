<script lang="ts">
	import { onMount } from "svelte";
	import {
		audioLayerGain,
		audioLayerSpeed,
		audioLayerStartFrame,
		audioPeakAt,
	} from "$lib/editor/audio.js";
	import { editor } from "$lib/editor/editor.svelte.js";
	import type { Layer } from "$lib/editor/types.js";

	let {
		layer,
		firstFrame,
		lastFrame,
	}: {
		layer: Layer;
		firstFrame: number;
		lastFrame: number;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let resizeRevision = $state(0);

	onMount(() => {
		if (!canvas) return;
		const observer = new ResizeObserver(() => {
			resizeRevision++;
		});
		observer.observe(canvas);
		return () => observer.disconnect();
	});

	function handlePointerDown(event: PointerEvent): void {
		if (!canvas || event.button !== 0) return;
		const rect = canvas.getBoundingClientRect();
		if (rect.width <= 0) return;
		const visibleCount = Math.max(1, lastFrame - firstFrame + 1);
		const offset = Math.max(
			0,
			Math.min(
				visibleCount - 1,
				Math.floor(((event.clientX - rect.left) / rect.width) * visibleCount),
			),
		);
		const frameIndex = Math.max(
			0,
			Math.min(editor.doc.frames.length - 1, firstFrame + offset),
		);
		if (event.shiftKey) editor.selectFrame(frameIndex, { extend: true });
		else editor.selectFrame(frameIndex);
	}

	function draw(): void {
		if (!canvas) return;
		const cssWidth = canvas.clientWidth;
		const cssHeight = canvas.clientHeight;
		if (cssWidth <= 0 || cssHeight <= 0) return;
		const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
		const backingWidth = Math.max(1, Math.round(cssWidth * dpr));
		const backingHeight = Math.max(1, Math.round(cssHeight * dpr));
		if (canvas.width !== backingWidth) canvas.width = backingWidth;
		if (canvas.height !== backingHeight) canvas.height = backingHeight;
		const context = canvas.getContext("2d");
		if (!context) return;
		context.setTransform(dpr, 0, 0, dpr, 0, 0);
		context.clearRect(0, 0, cssWidth, cssHeight);

		const doc = editor.doc;
		const totalFrames = doc.frames.length;
		const fps = Math.max(1, Math.min(60, doc.fps || 12));
		const visibleCount = Math.max(1, lastFrame - firstFrame + 1);
		const frameWidth = cssWidth / visibleCount;
		const styles = getComputedStyle(canvas);
		const mutedColor = styles.color || "rgb(110, 110, 110)";
		const primary =
			getComputedStyle(document.documentElement)
				.getPropertyValue("--primary")
				.trim() || mutedColor;

		// Selected frame columns get a subtle primary wash.
		const selected = new Set(editor.frameSelection);
		context.fillStyle = primary;
		for (let frame = firstFrame; frame <= lastFrame; frame++) {
			const frameId = doc.frames[frame]?.id;
			if (!frameId || !selected.has(frameId)) continue;
			context.globalAlpha = 0.1;
			context.fillRect(
				(frame - firstFrame) * frameWidth,
				0,
				frameWidth,
				cssHeight,
			);
		}
		context.globalAlpha = 1;

		// Frame boundaries align the waveform to the timeline columns.
		context.strokeStyle = mutedColor;
		context.globalAlpha = 0.16;
		context.lineWidth = 1;
		for (let offset = 0; offset <= visibleCount; offset++) {
			const x = Math.round(offset * frameWidth) + 0.5;
			context.beginPath();
			context.moveTo(x, 0);
			context.lineTo(x, cssHeight);
			context.stroke();
		}
		context.globalAlpha = 1;

		const source = layer.audio;
		if (!source) return;
		const startTime =
			audioLayerStartFrame(layer, totalFrames) / fps;
		const speed = audioLayerSpeed(layer);
		const gain = audioLayerGain(layer);
		const playhead = editor.audioPlayheadTime ?? editor.activeFrame / fps;
		const backwardPlayback =
			editor.audioPlayheadTime !== null && editor.audioPlayheadBackward;
		const centerY = cssHeight / 2;
		const maxAmplitude = cssHeight * 0.4;
		const audible = layer.visible !== false;

		// Center line for silence/empty regions.
		context.strokeStyle = mutedColor;
		context.globalAlpha = audible ? 0.25 : 0.12;
		context.lineWidth = 1;
		context.beginPath();
		context.moveTo(0, Math.round(centerY) + 0.5);
		context.lineTo(cssWidth, Math.round(centerY) + 0.5);
		context.stroke();
		context.globalAlpha = 1;

		const barSpacing = cssWidth > 240 ? 2 : 1.5;
		const barWidth = Math.max(1, barSpacing - 0.5);
		for (let x = 0; x < cssWidth; x += barSpacing) {
			const timelineTime = (firstFrame + (x + barSpacing / 2) / frameWidth) / fps;
			const sourceTime = (timelineTime - startTime) * speed;
			let amplitude = 0;
			if (sourceTime >= 0 && sourceTime <= source.duration) {
				const fraction = sourceTime / Math.max(0.0001, source.duration);
				amplitude = Math.min(1, audioPeakAt(source, fraction) * gain);
			}
			if (amplitude <= 0.001) continue;
			const played =
				playhead !== null &&
				(backwardPlayback
					? timelineTime >= playhead - 0.0001
					: timelineTime <= playhead + 0.0001);
			context.fillStyle = played ? primary : mutedColor;
			context.globalAlpha = played ? (audible ? 1 : 0.3) : audible ? 0.65 : 0.28;
			const halfHeight = Math.max(0.75, amplitude * maxAmplitude);
			context.fillRect(
				x,
				centerY - halfHeight,
				barWidth,
				halfHeight * 2,
			);
		}
		context.globalAlpha = 1;

		// Playhead marker shows exactly which part is being played.
		if (playhead !== null) {
			const playheadX = (playhead * fps - firstFrame) * frameWidth;
			if (playheadX >= 0 && playheadX <= cssWidth) {
				context.fillStyle = primary;
				context.fillRect(Math.round(playheadX) - 1, 0, 2, cssHeight);
			}
		}
	}

	$effect(() => {
		const element = canvas;
		if (!element) return;
		// Dependencies for repainting the waveform.
		resizeRevision;
		const audio = layer.audio;
		layer.audioStartFrame;
		layer.audioSpeed;
		layer.audioGain;
		layer.visible;
		editor.doc.frames.length;
		editor.doc.fps;
		editor.frameSelection;
		editor.activeFrame;
		editor.playing;
		editor.audioPlayheadTime;
		editor.audioPlayheadBackward;
		editor.darkTheme;
		if (audio) {
			audio.duration;
			audio.peaks.length;
		}
		const frameId = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(frameId);
	});
</script>

<canvas
	bind:this={canvas}
	class="audio-visualizer block size-full cursor-pointer text-muted-foreground"
	data-audio-waveform={layer.id}
	onpointerdown={handlePointerDown}
	aria-label={`Audio waveform for ${layer.name}${layer.audio ? `: ${layer.audio.name}` : ""}`}
></canvas>
