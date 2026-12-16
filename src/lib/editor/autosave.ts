import { parseProject, type LoadedProject } from "./file.js";

/** How often the workspace writes a recovery snapshot while there are edits. */
export const AUTOSAVE_INTERVAL_MS = 5000;

const DB_NAME = "pixel-spell-autosave";
const DB_VERSION = 2;
const STORE_NAME = "projects";
const LAST_PROJECT_STORE = "lastProject";
/** Refuse individual snapshots that would likely exhaust a browser quota. */
const MAX_RECORD_BYTES = 64 * 1024 * 1024;

/**
 * One unsaved project tab, serialized with the normal `.pixelspell` encoder.
 * The tab id is the IndexedDB primary key, so autosaves follow project tabs.
 */
export interface AutosaveRecord {
	id: string;
	name: string;
	bytes: Uint8Array;
	/** True for the project that was active when the snapshot was written. */
	active: boolean;
	/** Tab order at the time of the snapshot, used to restore the same order. */
	position: number;
	savedAt: number;
	/** Desktop project path, so a restored tab can keep saving in place. */
	filePath?: string;
}

/** A parsed autosave ready to preview and restore. */
export interface RecoveredProject {
	record: AutosaveRecord;
	project: LoadedProject;
}

/**
 * The most recently active project, stored separately from dirty recovery
 * snapshots so "Open last project on startup" can reopen a clean project too.
 */
export interface LastProjectRecord {
	id: "current";
	name: string;
	bytes: Uint8Array;
	filePath?: string;
	savedAt: number;
}

let databasePromise: Promise<IDBDatabase | null> | null = null;
/**
 * IndexedDB transactions are created when the queue reaches them, so a write
 * scheduled before an explicit delete always lands first.
 */
let operationQueue: Promise<void> = Promise.resolve();

function openDatabase(): Promise<IDBDatabase | null> {
	if (databasePromise) return databasePromise;

	databasePromise = new Promise((resolve) => {
		if (typeof indexedDB === "undefined") {
			resolve(null);
			return;
		}

		try {
			const request = indexedDB.open(DB_NAME, DB_VERSION);
			request.onupgradeneeded = () => {
				const database = request.result;
				if (!database.objectStoreNames.contains(STORE_NAME)) {
					database.createObjectStore(STORE_NAME, { keyPath: "id" });
				}
				if (!database.objectStoreNames.contains(LAST_PROJECT_STORE)) {
					database.createObjectStore(LAST_PROJECT_STORE, { keyPath: "id" });
				}
			};
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => resolve(null);
			request.onblocked = () => resolve(null);
		} catch {
			// Private browsing and sandboxed frames can reject the open call.
			resolve(null);
		}
	});

	return databasePromise;
}

function enqueue(operation: () => Promise<void>): Promise<void> {
	operationQueue = operationQueue.then(operation, operation).catch(() => {});
	return operationQueue;
}

function isAutosaveRecord(value: unknown): value is AutosaveRecord {
	if (!value || typeof value !== "object") return false;
	const record = value as Partial<AutosaveRecord>;
	return (
		typeof record.id === "string" &&
		record.id.length > 0 &&
		typeof record.name === "string" &&
		record.bytes instanceof Uint8Array &&
		record.bytes.length > 0 &&
		(record.position === undefined || typeof record.position === "number") &&
		typeof record.savedAt === "number" &&
		Number.isFinite(record.savedAt) &&
		(record.filePath === undefined || typeof record.filePath === "string")
	);
}

async function writeRecord(record: AutosaveRecord): Promise<void> {
	const database = await openDatabase();
	if (!database) return;

	await new Promise<void>((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(STORE_NAME, "readwrite");
		} catch {
			resolve();
			return;
		}
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => resolve();
		transaction.onabort = () => resolve();
		transaction.objectStore(STORE_NAME).put({
			...record,
			active: record.active === true,
		});
	});
}

async function deleteRecord(id: string): Promise<void> {
	const database = await openDatabase();
	if (!database) return;

	await new Promise<void>((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(STORE_NAME, "readwrite");
		} catch {
			resolve();
			return;
		}
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => resolve();
		transaction.onabort = () => resolve();
		transaction.objectStore(STORE_NAME).delete(id);
	});
}

async function clearRecords(): Promise<void> {
	const database = await openDatabase();
	if (!database) return;

	await new Promise<void>((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(STORE_NAME, "readwrite");
		} catch {
			resolve();
			return;
		}
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => resolve();
		transaction.onabort = () => resolve();
		transaction.objectStore(STORE_NAME).clear();
	});
}

async function readRecords(): Promise<AutosaveRecord[]> {
	const database = await openDatabase();
	if (!database) return [];

	return new Promise((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(STORE_NAME, "readonly");
		} catch {
			resolve([]);
			return;
		}
		const request = transaction.objectStore(STORE_NAME).getAll();
		request.onsuccess = () => {
			const records = Array.isArray(request.result) ? request.result : [];
			resolve(
				records
					.filter(isAutosaveRecord)
					.map((record) => ({
						...record,
						active: record.active === true,
						position: Number.isFinite(record.position)
							? Math.round(record.position)
							: 0,
					})),
			);
		};
		request.onerror = () => resolve([]);
		transaction.onabort = () => resolve([]);
	});
}

function isLastProjectRecord(value: unknown): value is LastProjectRecord {
	if (!value || typeof value !== "object") return false;
	const record = value as Partial<LastProjectRecord>;
	return (
		record.id === "current" &&
		typeof record.name === "string" &&
		record.bytes instanceof Uint8Array &&
		record.bytes.length > 0 &&
		(record.filePath === undefined || typeof record.filePath === "string") &&
		typeof record.savedAt === "number" &&
		Number.isFinite(record.savedAt)
	);
}

async function writeLastProjectRecord(record: LastProjectRecord): Promise<void> {
	const database = await openDatabase();
	if (!database) return;
	await new Promise<void>((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(LAST_PROJECT_STORE, "readwrite");
		} catch {
			resolve();
			return;
		}
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => resolve();
		transaction.onabort = () => resolve();
		transaction.objectStore(LAST_PROJECT_STORE).put(record);
	});
}

async function deleteLastProjectRecord(): Promise<void> {
	const database = await openDatabase();
	if (!database) return;
	await new Promise<void>((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(LAST_PROJECT_STORE, "readwrite");
		} catch {
			resolve();
			return;
		}
		transaction.oncomplete = () => resolve();
		transaction.onerror = () => resolve();
		transaction.onabort = () => resolve();
		transaction.objectStore(LAST_PROJECT_STORE).delete("current");
	});
}

async function readLastProjectRecord(): Promise<LastProjectRecord | null> {
	const database = await openDatabase();
	if (!database) return null;
	return new Promise((resolve) => {
		let transaction: IDBTransaction;
		try {
			transaction = database.transaction(LAST_PROJECT_STORE, "readonly");
		} catch {
			resolve(null);
			return;
		}
		const request = transaction.objectStore(LAST_PROJECT_STORE).get("current");
		request.onsuccess = () => {
			resolve(isLastProjectRecord(request.result) ? request.result : null);
		};
		request.onerror = () => resolve(null);
		transaction.onabort = () => resolve(null);
	});
}

/** Remembers the most recently active project for startup restoration. */
export function writeLastProject(
	record: Omit<LastProjectRecord, "id">,
): Promise<void> {
	if (
		record.bytes.length === 0 ||
		record.bytes.length > MAX_RECORD_BYTES
	) {
		return Promise.resolve();
	}
	const next: LastProjectRecord = { ...record, id: "current" };
	return enqueue(() => writeLastProjectRecord(next));
}

/** Removes the remembered last project (for example after Discard recovery). */
export function clearLastProject(): Promise<void> {
	return enqueue(deleteLastProjectRecord);
}

/** Reads the remembered last project, if one was stored. */
export function readLastProject(): Promise<LastProjectRecord | null> {
	return operationQueue.then(readLastProjectRecord);
}

/** Stores (or replaces) the autosave for one project tab. */
export function writeAutosave(record: AutosaveRecord): Promise<void> {
	if (record.bytes.length > MAX_RECORD_BYTES) return Promise.resolve();
	return enqueue(() => writeRecord(record));
}

/** Removes the autosave for a project that was saved or closed. */
export function deleteAutosave(id: string): Promise<void> {
	return enqueue(() => deleteRecord(id));
}

/** Removes every autosave after the user restores or discards them. */
export function clearAutosaves(): Promise<void> {
	return enqueue(clearRecords);
}

/**
 * Reads and parses every stored snapshot. Unreadable records are deleted so a
 * corrupt entry cannot prompt on every launch.
 */
export async function loadRecoveryProjects(): Promise<RecoveredProject[]> {
	try {
		const records = await readRecords();
		const recovered: RecoveredProject[] = [];
		const invalidIds: string[] = [];

		for (const record of records) {
			const project = parseProject(record.bytes);
			if (project) recovered.push({ record, project });
			else invalidIds.push(record.id);
		}

		for (const id of invalidIds) void deleteAutosave(id);

		recovered.sort(
			(a, b) =>
				a.record.position - b.record.position ||
				b.record.savedAt - a.record.savedAt,
		);
		return recovered;
	} catch {
		// Recovery is best-effort; never block startup on storage failures.
		return [];
	}
}
