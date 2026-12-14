/**
 * Installed font discovery for the desktop app.
 *
 * The renderer only receives font-family names; Chromium resolves installed
 * families itself, so font files never need to cross the IPC boundary. Font
 * files are read just far enough to parse their `name` table (including every
 * face in a TTC/OTC collection).
 */

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { open, readdir, type FileHandle } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

const FONT_EXTENSION_RE = /\.(ttf|otf|ttc|otc)$/i;
const MAX_NAME_TABLE_BYTES = 1024 * 1024;
const MAX_COLLECTION_FACES = 512;
const PARSE_BATCH_SIZE = 24;

function runCommand(file: string, args: string[]): Promise<string> {
	return new Promise((resolve) => {
		execFile(
			file,
			args,
			{
				encoding: "utf8",
				windowsHide: true,
				timeout: 8000,
				maxBuffer: 8 * 1024 * 1024,
			},
			(error, stdout) => resolve(error ? "" : String(stdout)),
		);
	});
}

async function addFontDirectory(
	directory: string,
	depth: number,
	files: Set<string>,
): Promise<void> {
	let entries;
	try {
		entries = await readdir(directory, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		const fullPath = path.join(directory, entry.name);
		if (entry.isDirectory()) {
			if (depth > 0) await addFontDirectory(fullPath, depth - 1, files);
		} else if (entry.isFile() && FONT_EXTENSION_RE.test(entry.name)) {
			files.add(path.resolve(fullPath));
		}
	}
}

async function collectWindowsFontFiles(files: Set<string>): Promise<void> {
	const systemRoot = process.env.SystemRoot || process.env.WINDIR || "C:\\Windows";
	const fontsDir = path.join(systemRoot, "Fonts");
	const registryKeys = [
		"HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
		"HKCU\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts",
	];
	for (const key of registryKeys) {
		const output = await runCommand("reg", ["query", key]);
		for (const line of output.split(/\r?\n/)) {
			const match = line.match(/^\s*.+?\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/);
			if (!match) continue;
			let value = match[1]!.trim().replace(/^"|"$/g, "");
			value = value.replace(/%([^%]+)%/g, (whole, name: string) => {
				return process.env[name] ?? whole;
			});
			if (!value) continue;
			const filePath = path.isAbsolute(value) ? value : path.join(fontsDir, value);
			if (FONT_EXTENSION_RE.test(filePath) && existsSync(filePath)) {
				files.add(path.resolve(filePath));
			}
		}
	}
	await addFontDirectory(fontsDir, 2, files);
	if (process.env.LOCALAPPDATA) {
		await addFontDirectory(
			path.join(process.env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts"),
			2,
			files,
		);
	}
}

async function collectLinuxFontFiles(files: Set<string>): Promise<void> {
	const listed = await runCommand("fc-list", ["--format=%{file}\\n"]);
	for (const line of listed.split(/\r?\n/)) {
		const filePath = line.trim();
		if (filePath && FONT_EXTENSION_RE.test(filePath) && existsSync(filePath)) {
			files.add(path.resolve(filePath));
		}
	}
	const home = homedir();
	for (const directory of [
		"/usr/share/fonts",
		"/usr/local/share/fonts",
		path.join(home, ".local/share/fonts"),
		path.join(home, ".fonts"),
	]) {
		await addFontDirectory(directory, 4, files);
	}
}

async function collectDarwinFontFiles(files: Set<string>): Promise<void> {
	const home = homedir();
	for (const directory of [
		"/System/Library/Fonts",
		"/Library/Fonts",
		path.join(home, "Library/Fonts"),
	]) {
		await addFontDirectory(directory, 4, files);
	}
}

async function collectFontFiles(): Promise<string[]> {
	const files = new Set<string>();
	if (process.platform === "win32") await collectWindowsFontFiles(files);
	else if (process.platform === "darwin") await collectDarwinFontFiles(files);
	else await collectLinuxFontFiles(files);
	return [...files];
}

async function readRange(
	handle: FileHandle,
	position: number,
	length: number,
): Promise<Buffer> {
	if (!Number.isFinite(position) || position < 0 || length <= 0) {
		return Buffer.alloc(0);
	}
	const buffer = Buffer.alloc(length);
	const { bytesRead } = await handle.read(buffer, 0, length, position);
	return bytesRead < length ? buffer.subarray(0, bytesRead) : buffer;
}

function decodeUtf16Be(bytes: Buffer): string {
	const length = bytes.length - (bytes.length % 2);
	let text = "";
	for (let offset = 0; offset < length; offset += 2) {
		text += String.fromCharCode(bytes.readUInt16BE(offset));
	}
	return text;
}

function parseNameTable(data: Buffer): string | null {
	if (data.length < 6) return null;
	const count = data.readUInt16BE(2);
	const storageOffset = data.readUInt16BE(4);
	const best = new Map<number, { score: number; text: string }>();

	for (let index = 0; index < count; index++) {
		const record = 6 + index * 12;
		if (record + 12 > data.length) break;
		const platformId = data.readUInt16BE(record);
		const encodingId = data.readUInt16BE(record + 2);
		const languageId = data.readUInt16BE(record + 4);
		const nameId = data.readUInt16BE(record + 6);
		const length = data.readUInt16BE(record + 8);
		const offset = data.readUInt16BE(record + 10);
		if (nameId !== 1 && nameId !== 2 && nameId !== 16 && nameId !== 17) continue;
		const start = storageOffset + offset;
		if (length <= 0 || start < 0 || start + length > data.length) continue;

		let text: string;
		let score = 0;
		if (
			platformId === 0 ||
			(platformId === 3 &&
				(encodingId === 0 || encodingId === 1 || encodingId === 10))
		) {
			text = decodeUtf16Be(data.subarray(start, start + length));
			score += 5;
			if (platformId === 3 && languageId === 0x0409) score += 5;
			else if (platformId === 3 && (languageId & 0xff) === 0x09) score += 3;
		} else if (platformId === 1 && encodingId === 0) {
			text = data.toString("latin1", start, start + length);
			score += 2;
			if (languageId === 0) score += 4;
		} else {
			continue;
		}
		text = text.replace(/\0/g, "").replace(/\s+/g, " ").trim();
		if (!text) continue;
		if (nameId === 16 || nameId === 17) score += 2;

		const current = best.get(nameId);
		if (!current || score > current.score) {
			best.set(nameId, { score, text });
		}
	}

	const family = best.get(16)?.text ?? best.get(1)?.text ?? "";
	return family || null;
}

async function faceFamily(handle: FileHandle, faceOffset: number): Promise<string | null> {
	const header = await readRange(handle, faceOffset, 12);
	if (header.length < 12) return null;
	const numTables = header.readUInt16BE(4);
	if (numTables <= 0 || numTables > 256) return null;
	const directory = await readRange(handle, faceOffset + 12, numTables * 16);
	if (directory.length < numTables * 16) return null;
	for (let index = 0; index < numTables; index++) {
		const record = index * 16;
		const tag = directory.toString("latin1", record, record + 4);
		if (tag !== "name") continue;
		const tableOffset = directory.readUInt32BE(record + 8);
		const tableLength = Math.min(directory.readUInt32BE(record + 12), MAX_NAME_TABLE_BYTES);
		if (tableLength <= 0) return null;
		const nameData = await readRange(handle, tableOffset, tableLength);
		return parseNameTable(nameData);
	}
	return null;
}

async function familiesFromFontFile(filePath: string): Promise<string[]> {
	const handle = await open(filePath, "r");
	try {
		const header = await readRange(handle, 0, 12);
		if (header.length < 12) return [];
		const faceOffsets: number[] = [];
		if (header.toString("latin1", 0, 4) === "ttcf") {
			const numFonts = Math.min(header.readUInt32BE(8), MAX_COLLECTION_FACES);
			if (numFonts <= 0) return [];
			const offsetTable = await readRange(handle, 12, numFonts * 4);
			for (let index = 0; index < numFonts; index++) {
				const at = index * 4;
				if (at + 4 > offsetTable.length) break;
				faceOffsets.push(offsetTable.readUInt32BE(at));
			}
		} else {
			faceOffsets.push(0);
		}

		const families: string[] = [];
		for (const offset of faceOffsets) {
			const family = await faceFamily(handle, offset);
			if (family) families.push(family);
		}
		return families;
	} finally {
		await handle.close();
	}
}

async function computeSystemFonts(): Promise<string[]> {
	const files = await collectFontFiles();
	const families = new Set<string>();
	for (let index = 0; index < files.length; index += PARSE_BATCH_SIZE) {
		const batch = files.slice(index, index + PARSE_BATCH_SIZE);
		const results = await Promise.all(
			batch.map(async (filePath) => {
				try {
					return await familiesFromFontFile(filePath);
				} catch {
					return [];
				}
			}),
		);
		for (const names of results) {
			for (const name of names) families.add(name);
		}
	}
	return [...families].sort((a, b) =>
		a.localeCompare(b, undefined, { sensitivity: "base" }),
	);
}

let cachedSystemFonts: Promise<string[]> | null = null;

/** Lists installed font families, cached for the lifetime of the process. */
export function listSystemFonts(): Promise<string[]> {
	if (!cachedSystemFonts) {
		cachedSystemFonts = computeSystemFonts().catch(() => []);
	}
	return cachedSystemFonts;
}
