import { hsvToRgb, normalizeHex, rgbToHex } from "./color.js";
import { uid } from "./ids.js";
import { normalizeUserData } from "./slice.js";
import type { AnimationTag, TagDirection } from "./types.js";

export const MAX_TAG_NAME = 60;
export const MAX_TAGS = 1024;
export const MAX_TAG_REPEAT = 65535;

export const TAG_DIRECTIONS: { id: TagDirection; label: string }[] = [
	{ id: "forward", label: "Forward" },
	{ id: "reverse", label: "Reverse" },
	{ id: "ping-pong", label: "Ping-pong" },
	{ id: "ping-pong-reverse", label: "Ping-pong reverse" },
];

export const TAG_DIRECTION_LABELS: Record<TagDirection, string> = {
	forward: "Forward",
	reverse: "Reverse",
	"ping-pong": "Ping-pong",
	"ping-pong-reverse": "Ping-pong reverse",
};

export function normalizeTagDirection(value: unknown): TagDirection | undefined {
	return value === "forward" ||
		value === "reverse" ||
		value === "ping-pong" ||
		value === "ping-pong-reverse"
		? value
		: undefined;
}

export function normalizeTagColor(value: unknown): string | undefined {
	return typeof value === "string" ? (normalizeHex(value) ?? undefined) : undefined;
}

export function normalizeTagRepeat(value: unknown): number | undefined {
	if (!Number.isFinite(Number(value))) return undefined;
	const repeat = Math.max(
		0,
		Math.min(MAX_TAG_REPEAT, Math.round(Number(value))),
	);
	return repeat > 0 ? repeat : undefined;
}

/** Deterministic fallback tint for tags that do not carry an explicit color. */
export function defaultTagColor(name: string): string {
	let hash = 0;
	for (let index = 0; index < name.length; index++) {
		hash = (hash * 31 + name.charCodeAt(index)) % 360;
	}
	const { r, g, b } = hsvToRgb(hash, 0.65, 0.85);
	return rgbToHex(r, g, b);
}

export function tagColor(tag: Pick<AnimationTag, "name" | "color">): string {
	return tag.color ?? defaultTagColor(tag.name);
}

export function cloneAnimationTag(tag: AnimationTag): AnimationTag {
	return {
		id: tag.id,
		name: tag.name,
		from: tag.from,
		to: tag.to,
		...(tag.color ? { color: tag.color } : {}),
		...(tag.direction ? { direction: tag.direction } : {}),
		...(tag.repeat !== undefined ? { repeat: tag.repeat } : {}),
		...(tag.userData ? { userData: tag.userData } : {}),
	};
}

export interface AnimationTagOptions {
	name?: string;
	from: number;
	to: number;
	color?: string;
	direction?: TagDirection;
	repeat?: number;
	userData?: string;
}

export function createAnimationTag(
	options: AnimationTagOptions,
	index = 0,
): AnimationTag {
	const from = Math.max(0, Math.min(Math.round(options.from), Math.round(options.to)));
	const to = Math.max(Math.round(options.from), Math.round(options.to));
	const name =
		options.name?.trim().slice(0, MAX_TAG_NAME) || `Tag ${index + 1}`;
	const color = normalizeTagColor(options.color) ?? defaultTagColor(name);
	const direction = normalizeTagDirection(options.direction);
	const repeat = normalizeTagRepeat(options.repeat);
	const userData = normalizeUserData(options.userData);
	return {
		id: uid("tag"),
		name,
		from,
		to,
		color,
		...(direction ? { direction } : {}),
		...(repeat !== undefined ? { repeat } : {}),
		...(userData ? { userData } : {}),
	};
}

export function normalizeAnimationTag(
	value: unknown,
	frameCount: number,
	index = 0,
): AnimationTag | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as Partial<AnimationTag>;
	if (frameCount < 1) return null;
	const rawFrom = Number(raw.from);
	const rawTo = Number(raw.to);
	if (!Number.isFinite(rawFrom) || !Number.isFinite(rawTo)) return null;
	let from = Math.max(0, Math.min(frameCount - 1, Math.round(rawFrom)));
	let to = Math.max(0, Math.min(frameCount - 1, Math.round(rawTo)));
	if (from > to) [from, to] = [to, from];
	const name =
		typeof raw.name === "string" && raw.name.trim()
			? raw.name.trim().slice(0, MAX_TAG_NAME)
			: `Tag ${index + 1}`;
	const color = normalizeTagColor(raw.color) ?? defaultTagColor(name);
	const direction = normalizeTagDirection(raw.direction);
	const repeat = normalizeTagRepeat(raw.repeat);
	const userData = normalizeUserData(raw.userData);
	return {
		id: typeof raw.id === "string" && raw.id ? raw.id : uid("tag"),
		name,
		from,
		to,
		color,
		...(direction ? { direction } : {}),
		...(repeat !== undefined ? { repeat } : {}),
		...(userData ? { userData } : {}),
	};
}

export function normalizeTags(value: unknown, frameCount: number): AnimationTag[] {
	if (!Array.isArray(value)) return [];
	const tags: AnimationTag[] = [];
	const usedIds = new Set<string>();
	for (const entry of value) {
		if (tags.length >= MAX_TAGS) break;
		const tag = normalizeAnimationTag(entry, frameCount, tags.length);
		if (!tag) continue;
		if (usedIds.has(tag.id)) tag.id = uid("tag");
		usedIds.add(tag.id);
		tags.push(tag);
	}
	return tags;
}

export function tagFrames(tag: Pick<AnimationTag, "from" | "to">): number[] {
	const frames: number[] = [];
	for (let index = tag.from; index <= tag.to; index++) frames.push(index);
	return frames;
}

export function tagsCoveringFrame(
	tags: readonly AnimationTag[] | undefined,
	frameIndex: number,
): AnimationTag[] {
	return (tags ?? []).filter(
		(tag) => frameIndex >= tag.from && frameIndex <= tag.to,
	);
}

/**
 * Expands a tag range into playback order. Ping-pong directions omit the
 * repeated endpoint while looping and complete the full pass when one-shot.
 */
export function tagPlaybackSequence(
	indices: readonly number[],
	direction: TagDirection,
	loop: boolean,
): number[] {
	if (indices.length === 0) return [];
	if (indices.length === 1) return [indices[0]!];
	if (direction === "forward") return [...indices];
	if (direction === "reverse") return [...indices].reverse();

	if (direction === "ping-pong") {
		const bounce = indices.slice(1, -1).reverse();
		return loop
			? [...indices, ...bounce]
			: [...indices, ...bounce, indices[0]!];
	}
	const reversed = [...indices].reverse();
	const bounce = indices.slice(1, -1);
	return loop
		? [...reversed, ...bounce]
		: [...reversed, ...bounce, reversed[0]!];
}

export function repeatTagSequence(
	sequence: readonly number[],
	repeat: number | undefined,
): number[] {
	if (!repeat || repeat < 1 || sequence.length === 0) return [...sequence];
	const output: number[] = [];
	for (let pass = 0; pass < repeat; pass++) output.push(...sequence);
	return output;
}

/** Shifts/extents tags when `count` frames are inserted at `index`. */
export function shiftTagsForInsert(
	tags: readonly AnimationTag[] | undefined,
	index: number,
	count: number,
): AnimationTag[] {
	if (!tags || count <= 0) return (tags ?? []).map(cloneAnimationTag);
	return tags.map((tag) => {
		const next = cloneAnimationTag(tag);
		if (index <= next.from) {
			next.from += count;
			next.to += count;
		} else if (index <= next.to) {
			next.to += count;
		}
		return next;
	});
}

function splitTagByPositions(
	tag: AnimationTag,
	positions: number[],
): AnimationTag[] {
	if (positions.length === 0) return [];
	const sorted = [...new Set(positions)].sort((a, b) => a - b);
	const runs: { from: number; to: number }[] = [];
	for (const position of sorted) {
		const last = runs[runs.length - 1];
		if (last && position === last.to + 1) last.to = position;
		else runs.push({ from: position, to: position });
	}
	return runs.map((run, index) => ({
		...cloneAnimationTag(tag),
		id: index === 0 ? tag.id : uid("tag"),
		from: run.from,
		to: run.to,
	}));
}

/** Remaps tags through an old-index -> new-index (or null) mapping. */
export function remapTagsByIndexMap(
	tags: readonly AnimationTag[] | undefined,
	mapping: readonly (number | null)[],
): AnimationTag[] {
	if (!tags || tags.length === 0) return [];
	const output: AnimationTag[] = [];
	for (const tag of tags) {
		const positions: number[] = [];
		for (let index = tag.from; index <= tag.to; index++) {
			const mapped = mapping[index];
			if (mapped !== null && mapped !== undefined) positions.push(mapped);
		}
		output.push(...splitTagByPositions(tag, positions));
	}
	return output;
}

/** Removes deleted frame indices from tag ranges, splitting when necessary. */
export function tagsAfterDelete(
	tags: readonly AnimationTag[] | undefined,
	deleted: readonly number[],
	frameCount: number,
): AnimationTag[] {
	const removed = new Set(deleted);
	const mapping: (number | null)[] = [];
	let next = 0;
	for (let index = 0; index < frameCount; index++) {
		mapping.push(removed.has(index) ? null : next++);
	}
	return remapTagsByIndexMap(tags, mapping);
}

/** Reorders tag ranges with the frame permutation `order[newIndex] = oldIndex`. */
export function tagsAfterReorder(
	tags: readonly AnimationTag[] | undefined,
	order: readonly number[],
): AnimationTag[] {
	const mapping: (number | null)[] = [];
	order.forEach((oldIndex, newIndex) => {
		mapping[oldIndex] = newIndex;
	});
	return remapTagsByIndexMap(tags, mapping);
}

/** Copies the portions of tags overlapping a source range into a new range. */
export function cloneTagsForRange(
	tags: readonly AnimationTag[] | undefined,
	sourceStart: number,
	sourceEnd: number,
	targetStart: number,
): AnimationTag[] {
	if (!tags || sourceEnd < sourceStart) return [];
	const shift = targetStart - sourceStart;
	const output: AnimationTag[] = [];
	for (const tag of tags) {
		const from = Math.max(tag.from, sourceStart);
		const to = Math.min(tag.to, sourceEnd);
		if (from > to) continue;
		output.push({
			...cloneAnimationTag(tag),
			id: uid("tag"),
			from: from + shift,
			to: to + shift,
		});
	}
	return output;
}
