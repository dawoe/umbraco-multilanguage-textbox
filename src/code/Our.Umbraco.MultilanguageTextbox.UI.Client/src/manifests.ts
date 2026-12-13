import type { UmbBackofficeExtensionRegistry } from "@umbraco-cms/backoffice/extension-registry";
import { manifests as EditorManifests } from "./editor/manifests";
import { manifests as LocalizationManifests } from "./lang/manifests";

export function registerManifest(registry: UmbBackofficeExtensionRegistry) {
  registry.registerMany([
    ...LocalizationManifests,
    ...EditorManifests,
  ]);
}
