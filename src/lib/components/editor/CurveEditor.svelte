<script lang="ts">
	import { Button } from "$lib/components/ui/button/index.js";
	import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
	import {
		MAX_CURVE_POINTS,
		createIdentityCurve,
		normalizeColorCurve,
	} from "$lib/editor/effect-filters.js";
	import type { CurvePoint } from "$lib/editor/types.js";

	let {
		points,
		onChange,
		label = "Curve",
	}: {
		points: CurvePoint[];
		onChange: (points: CurvePoint[]) => void;
		label?: string;
	} = $props();

	let svg = $state<SVGSVGElement | null>(null);
	let dragIndex = $state<number | null>(null);

	let normalized = $derived(normalizeColorCurve(points));
	let path = $derived(
		normalized
			.map(
				(point, index) =>
					`${index === 0 ? "M" : "L"} ${(point.x * 100).toFixed(2)} ${((1 - point.y) * 100).toFixed(2)}`,
			)
			.join(" "),
	);

	function pointFromEvent(event: PointerEvent): CurvePoint {
		const rect = svg?.getBoundingClientRect();
		if (!rect || rect.width <= 0 || rect.height <= 0) {
			return { x: 0, y: 0 };
		}
		return {
			x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
			y: Math.max(
				0,
				Math.min(1, 1 - (event.clientY - rect.top) / rect.height),
			),
		};
	}

	function updatePoint(index: number, next: CurvePoint): void {
		const current = normalized;
		if (!current[index]) return;
		const isFirst = index === 0;
		const isLast = index === current.length - 1;
		const prev = current[index - 1];
		const after = current[index + 1];
		let x = next.x;
		let y = Math.max(0, Math.min(1, next.y));
		if (isFirst) x = 0;
		else if (isLast) x = 1;
		else {
			const minX = (prev?.x ?? 0) + 0.005;
			const maxX = (after?.x ?? 1) - 0.005;
			x = Math.max(minX, Math.min(maxX, x));
		}
		onChange(
			current.map((point, currentIndex) =>
				currentIndex === index ? { x, y } : { ...point },
			),
		);
	}

	function handleSvgPointerDown(event: PointerEvent): void {
		if (event.button !== 0) return;
		const current = normalized;
		if (current.length >= MAX_CURVE_POINTS) return;
		const next = pointFromEvent(event);
		const pointsWithNew = normalizeColorCurve(
			[...current, { x: next.x, y: next.y }].sort((a, b) => a.x - b.x),
		);
		const addedIndex = pointsWithNew.findIndex(
			(point) =>
				Math.abs(point.x - next.x) < 1e-4 &&
				Math.abs(point.y - next.y) < 1e-4,
		);
		onChange(pointsWithNew);
		dragIndex = addedIndex >= 0 ? addedIndex : null;
		if (dragIndex !== null) {
			svg?.setPointerCapture(event.pointerId);
		}
		event.preventDefault();
	}

	function handlePointPointerDown(
		event: PointerEvent,
		index: number,
	): void {
		if (event.button !== 0) return;
		event.stopPropagation();
		dragIndex = index;
		svg?.setPointerCapture(event.pointerId);
		event.preventDefault();
	}

	function handlePointerMove(event: PointerEvent): void {
		if (dragIndex === null) return;
		updatePoint(dragIndex, pointFromEvent(event));
		event.preventDefault();
	}

	function handlePointerUp(event: PointerEvent): void {
		if (dragIndex === null) return;
		dragIndex = null;
		if (svg?.hasPointerCapture(event.pointerId)) {
			svg.releasePointerCapture(event.pointerId);
		}
	}

	function removePoint(event: MouseEvent, index: number): void {
		event.stopPropagation();
		const current = normalized;
		if (index <= 0 || index >= current.length - 1) return;
		onChange(current.filter((_, currentIndex) => currentIndex !== index));
	}

	function reset(): void {
		onChange(createIdentityCurve());
	}
</script>

<div class="grid gap-2">
	<div class="flex items-center justify-between gap-2">
		<span class="text-xs font-medium">{label}</span>
		<Button
			variant="ghost"
			size="icon-xs"
			onclick={reset}
			title="Reset this curve to a straight line"
			aria-label={`Reset ${label} curve`}
		>
			<RotateCcw class="size-3.5" />
		</Button>
	</div>
	<svg
		bind:this={svg}
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		class="h-40 w-full cursor-crosshair touch-none rounded-md border bg-background"
		role="img"
		aria-label={`${label} curve editor`}
		onpointerdown={handleSvgPointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
		onpointercancel={handlePointerUp}
	>
		<line
			x1="0"
			y1="100"
			x2="100"
			y2="0"
			class="stroke-border"
			stroke-width="0.5"
			vector-effect="non-scaling-stroke"
		/>
		{#each [25, 50, 75] as grid (grid)}
			<line
				x1={grid}
				y1="0"
				x2={grid}
				y2="100"
				class="stroke-border/60"
				stroke-width="0.5"
				vector-effect="non-scaling-stroke"
			/>
			<line
				x1="0"
				y1={grid}
				x2="100"
				y2={grid}
				class="stroke-border/60"
				stroke-width="0.5"
				vector-effect="non-scaling-stroke"
			/>
		{/each}
		<path
			d={path}
			fill="none"
			class="stroke-primary"
			stroke-width="2"
			vector-effect="non-scaling-stroke"
		/>
		{#each normalized as point, index (index)}
			<circle
				cx={point.x * 100}
				cy={(1 - point.y) * 100}
				r="3.2"
				class="cursor-grab fill-background stroke-primary"
				stroke-width="1.6"
				vector-effect="non-scaling-stroke"
				role="button"
				tabindex="-1"
				aria-label={`Curve point ${index + 1}`}
				onpointerdown={(event) => handlePointPointerDown(event, index)}
				ondblclick={(event) => removePoint(event, index)}
				oncontextmenu={(event) => {
					event.preventDefault();
					removePoint(event, index);
				}}
			/>
		{/each}
	</svg>
	<span class="text-[0.625rem] text-muted-foreground">
		Drag points to reshape the curve. Click empty space to add a point;
		double-click or right-click a point to remove it.
	</span>
</div>
