/**
 * Small, dependency-free INI reader/writer used by the portable settings files.
 *
 * Sections and keys are matched case-insensitively, while values keep their
 * original case. Comments start with `;` or `#`. Values containing line breaks,
 * leading/trailing whitespace, or a leading quote/comment marker are written as
 * JSON strings so arbitrary text round-trips losslessly.
 */

export class IniFile {
	#sections = new Map<string, Map<string, string>>();

	constructor(text: string) {
		this.parse(text);
	}

	parse(text: string): void {
		let current = "";
		const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
		for (const rawLine of lines) {
			const line = rawLine.trim();
			if (!line || line.startsWith(";") || line.startsWith("#")) continue;
			if (line.startsWith("[") && line.endsWith("]")) {
				current = line.slice(1, -1).trim().toLowerCase();
				if (!this.#sections.has(current)) {
					this.#sections.set(current, new Map());
				}
				continue;
			}
			const separator = rawLine.indexOf("=");
			if (separator < 0) continue;
			const key = rawLine.slice(0, separator).trim().toLowerCase();
			if (!key) continue;
			const value = decodeIniValue(rawLine.slice(separator + 1).trim());
			if (!this.#sections.has(current)) {
				this.#sections.set(current, new Map());
			}
			this.#sections.get(current)!.set(key, value);
		}
	}

	get(section: string, key: string): string | undefined {
		return this.#sections.get(section.toLowerCase())?.get(key.toLowerCase());
	}

	has(section: string, key: string): boolean {
		return this.#sections.get(section.toLowerCase())?.has(key.toLowerCase()) ?? false;
	}

	hasSection(section: string): boolean {
		return this.#sections.has(section.toLowerCase());
	}

	section(section: string): ReadonlyMap<string, string> | undefined {
		return this.#sections.get(section.toLowerCase());
	}

	entries(section: string): readonly [string, string][] {
		return [...(this.#sections.get(section.toLowerCase())?.entries() ?? [])];
	}
}

function decodeIniValue(value: string): string {
	if (
		value.length >= 2 &&
		value.startsWith('"') &&
		value.endsWith('"')
	) {
		try {
			const parsed: unknown = JSON.parse(value);
			if (typeof parsed === "string") return parsed;
		} catch {
			// Fall through to the raw text for malformed quotes.
		}
	}
	return value;
}

/** Encodes a scalar for an INI value position. */
export function encodeIniValue(value: string | number | boolean): string {
	if (typeof value === "boolean") return value ? "true" : "false";
	if (typeof value === "number") {
		return Number.isFinite(value) ? String(value) : "";
	}
	if (value === "") return "";
	if (
		/^\s|\s$/.test(value) ||
		/[\r\n]/.test(value) ||
		value.startsWith('"') ||
		value.startsWith(";") ||
		value.startsWith("#")
	) {
		return JSON.stringify(value);
	}
	return value;
}

/** Encodes a list of strings as either a readable comma list or a JSON array. */
export function encodeIniList(values: readonly string[]): string {
	if (values.length === 0) return "";
	const simple = values.every(
		(value) =>
			value.length > 0 &&
			!value.includes(",") &&
			!value.startsWith('"') &&
			!value.includes("\n") &&
			!value.includes("\r") &&
			value === value.trim(),
	);
	return simple ? values.join(",") : JSON.stringify([...values]);
}

/** Decodes a list written by `encodeIniList`. Comma lists stay whitespace-trimmed. */
export function decodeIniList(value: string | undefined): string[] {
	if (value === undefined) return [];
	const raw = value.trim();
	if (!raw) return [];
	if (raw.startsWith("[")) {
		try {
			const parsed: unknown = JSON.parse(raw);
			if (Array.isArray(parsed)) {
				return parsed
					.filter((entry): entry is string | number | boolean =>
						typeof entry === "string" ||
						typeof entry === "number" ||
						typeof entry === "boolean",
					)
					.map((entry) => String(entry));
			}
		} catch {
			// Fall through to a comma split.
		}
	}
	return raw
		.split(",")
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0);
}

export interface IniSectionData {
	name: string;
	entries: readonly [string, string | number | boolean][];
}

/** Writes sections in order with a short header comment. */
export function writeIni(
	sections: readonly IniSectionData[],
	header?: string,
): string {
	const lines: string[] = [];
	if (header) {
		for (const entry of header.split(/\r?\n/)) {
			lines.push(entry ? `; ${entry}` : ";");
		}
		lines.push("");
	}
	sections.forEach((section, sectionIndex) => {
		if (sectionIndex > 0) lines.push("");
		lines.push(`[${section.name}]`);
		for (const [key, value] of section.entries) {
			lines.push(`${key}=${encodeIniValue(value)}`);
		}
	});
	return `${lines.join("\n")}\n`;
}
