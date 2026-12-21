let idCounter = 0;

/** Generates a short unique id with a readable prefix. */
export function uid(prefix: string): string {
	idCounter = (idCounter + 1) % 1_000_000;
	return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}
