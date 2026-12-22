import {
	loadStoredExportConfig,
	mergeExportConfigs,
	saveStoredExportConfig,
	type PartialExportConfig,
} from "./export-settings.js";

/** Bumped when an export settings file is imported outside the export dialog. */
export const exportSettingsEvents = $state({ importRevision: 0 });

/** Stores the current export dialog configuration as the global default. */
export function storeExportSettings(config: PartialExportConfig): void {
	saveStoredExportConfig(config);
}

/**
 * Merges a partial export settings file into the stored global default.
 * Only fields present in the imported file are changed.
 */
export function importStoredExportSettings(
	partial: PartialExportConfig,
	notify = true,
): void {
	const next = mergeExportConfigs(loadStoredExportConfig(), partial);
	saveStoredExportConfig(next);
	if (notify) exportSettingsEvents.importRevision++;
}
