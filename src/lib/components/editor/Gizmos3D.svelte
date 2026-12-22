<script lang="ts">
	import { editor } from "$lib/editor/editor.svelte.js";
	import {
		buildGizmoGeometry,
		type Gizmo3DGeometry,
	} from "$lib/editor/gizmo3d.js";

	let { zoom = 1 }: { zoom?: number } = $props();

	let geometry = $derived.by<Gizmo3DGeometry | null>(() => {
		// Explicitly track render invalidation signals; the scene lives inside the
		// reactive document proxy, so canvas edits bump revision.
		void editor.revision;
		void editor.structureRevision;
		const layer = editor.active3dLayer;
		if (!layer?.scene3d) return null;
		return buildGizmoGeometry(
			layer.scene3d,
			editor.activeFrame,
			editor.doc.width,
			editor.doc.height,
			zoom,
			editor.active3dObjectId,
			editor.hovered3dObjectId,
		);
	});

	let unit = $derived(1 / Math.max(0.01, zoom));
</script>

{#if geometry && (geometry.origin || geometry.bounds.length > 0 || geometry.lights.length > 0)}
	<svg
		class="pointer-events-none absolute inset-0 block overflow-visible"
		width="100%"
		height="100%"
		viewBox={`0 0 ${editor.doc.width} ${editor.doc.height}`}
		preserveAspectRatio="none"
		aria-hidden="true"
	>
		{#if geometry.bounds.length > 0}
			<g fill="none" stroke-linecap="round">
				{#each geometry.bounds as bound (bound.objectId)}
					{#each bound.edges as edge, index (`${bound.objectId}-${index}`)}
						<line
							x1={edge[0].x}
							y1={edge[0].y}
							x2={edge[1].x}
							y2={edge[1].y}
							stroke={bound.selected ? "#ffffff" : "#9ca3af"}
							stroke-width={(bound.selected ? 1.2 : 1) * unit}
							opacity={bound.selected ? 0.95 : 0.8}
						/>
					{/each}
				{/each}
			</g>
		{/if}

		{#if geometry.origin}
			<g fill="none" stroke-linecap="round" stroke-linejoin="round">
				{#each geometry.arrows as arrow (arrow.handle)}
					<line
						x1={arrow.from.x}
						y1={arrow.from.y}
						x2={arrow.to.x}
						y2={arrow.to.y}
						stroke={arrow.color}
						stroke-width={1.8 * unit}
					/>
					<polygon
						points={arrow.head.map((point) => `${point.x},${point.y}`).join(" ")}
						fill={arrow.color}
						stroke={arrow.color}
						stroke-width={0.4 * unit}
					/>
				{/each}

				{#each geometry.scales as scale (scale.handle)}
					<circle
						cx={scale.center.x}
						cy={scale.center.y}
						r={scale.radius}
						fill={scale.color}
						fill-opacity="0.28"
						stroke={scale.color}
						stroke-width={1.2 * unit}
					/>
					<text
						x={scale.center.x}
						y={scale.center.y}
						fill={scale.color}
						font-size={8 * unit}
						font-family="sans-serif"
						font-weight="700"
						text-anchor="middle"
						dominant-baseline="central"
					>{scale.label}</text>
				{/each}

				{#each geometry.rotations as rotation (rotation.handle)}
					<polyline
						points={rotation.points.map((point) => `${point.x},${point.y}`).join(" ")}
						stroke={rotation.color}
						stroke-width={1.3 * unit}
						opacity="0.85"
					/>
				{/each}

				<circle
					cx={geometry.origin.x}
					cy={geometry.origin.y}
					r={2.2 * unit}
					fill="#f97316"
					stroke="#111827"
					stroke-width={0.6 * unit}
				/>
			</g>
		{/if}

		{#each geometry.lights as light (light.objectId)}
			<g
				transform={`translate(${light.position.x} ${light.position.y})`}
				stroke={light.color}
				fill="none"
				stroke-width={1.3 * unit}
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				{#if light.type === "directional-light"}
					<circle cx="0" cy="0" r={light.radius * 0.45} fill={light.color} stroke="none" />
					{#each [0, 45, 90, 135, 180, 225, 270, 315] as angle (angle)}
						<line
							x1={Math.cos((angle * Math.PI) / 180) * light.radius * 0.65}
							y1={Math.sin((angle * Math.PI) / 180) * light.radius * 0.65}
							x2={Math.cos((angle * Math.PI) / 180) * light.radius}
							y2={Math.sin((angle * Math.PI) / 180) * light.radius}
						/>
					{/each}
				{:else if light.type === "spot-light"}
					<circle cx="0" cy="0" r={light.radius * 0.5} fill={light.color} stroke="none" />
					<path
						d={`M ${-light.radius * 0.45} ${light.radius * 0.35} L ${-light.radius} ${light.radius} L ${light.radius} ${light.radius} L ${light.radius * 0.45} ${light.radius * 0.35} Z`}
					/>
				{:else}
					<circle cx="0" cy="0" r={light.radius * 0.62} />
					<line x1="0" y1={-light.radius * 0.3} x2="0" y2={light.radius * 0.3} />
					<line x1={-light.radius * 0.3} y1="0" x2={light.radius * 0.3} y2="0" />
				{/if}
				{#if light.arrow}
					<line
						x1={light.arrow.from.x - light.position.x}
						y1={light.arrow.from.y - light.position.y}
						x2={light.arrow.to.x - light.position.x}
						y2={light.arrow.to.y - light.position.y}
						stroke={light.color}
						stroke-width={1.4 * unit}
					/>
					<polygon
						points={light.arrow.head
							.map(
								(point) =>
									`${point.x - light.position.x},${point.y - light.position.y}`,
							)
							.join(" ")}
						fill={light.color}
						stroke="none"
					/>
				{/if}
			</g>
		{/each}
	</svg>
{/if}
