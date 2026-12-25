import { cubicOut } from "svelte/easing";
import { slide, type TransitionConfig } from "svelte/transition";

export type PanelSlideSide = "left" | "right" | "bottom";

export interface PanelSlideParams {
	side: PanelSlideSide;
	reducedMotion?: boolean;
	duration?: number;
	delay?: number;
}

/**
 * Slides a docked panel out of its flex slot while collapsing its footprint.
 * Reduced motion skips the animation and removes the panel immediately.
 */
export function panelSlide(
	node: Element,
	{
		side,
		reducedMotion = false,
		duration = 180,
		delay = 0,
	}: PanelSlideParams,
): TransitionConfig {
	if (reducedMotion) return { delay: 0, duration: 0 };

	const horizontal = side === "left" || side === "right";
	const style = getComputedStyle(node);
	const dimension =
		parseFloat(horizontal ? style.width : style.height) || 0;
	const sign = side === "left" ? -1 : 1;
	const axis = horizontal ? "X" : "Y";
	const base = slide(node, {
		axis: horizontal ? "x" : "y",
		duration,
		delay,
		easing: cubicOut,
	});
	const baseCss = base.css;

	return {
		...base,
		css: (t, u) => {
			const css =
				typeof baseCss === "function"
					? baseCss(t, u)
					: (baseCss ?? "");
			return `${css} transform: translate${axis}(${dimension * u * sign}px);`;
		},
	};
}
