import MultilanguageTextboxEditorUIElement from "./editor";

const ui: UmbExtensionManifest = {
  type: "propertyEditorUi",
  alias: "Our.Umbraco.MultilanguageTextbox",
  name: "Multilanguage Textbox Property Editor",
  element: MultilanguageTextboxEditorUIElement,
  meta: {
    label: "Multilanguage Textbox",
    icon: "icon-indent",
    group: "common",
    propertyEditorSchemaAlias: "Umbraco.Plain.Json",
    // The editor renders its fields read-only itself, so umb-property draws no blocking overlay over it and the user
    // can still select and copy the texts.
    supportsReadOnly: true,
    settings: {
      properties: [
        {
          alias: "isMandatoryLanguageRequired",
          label: "#multilanguageTextbox_settingMandatoryLanguagesLabel",
          // Descriptions are rendered as Umbraco Flavored Markdown, which localizes {#key}.
          description: "{#multilanguageTextbox_settingMandatoryLanguagesDescription}",
          propertyEditorUiAlias: "Umb.PropertyEditorUi.Toggle",
        },
        {
          alias: "useTextArea",
          label: "#multilanguageTextbox_settingUseTextAreaLabel",
          description: "{#multilanguageTextbox_settingUseTextAreaDescription}",
          propertyEditorUiAlias: "Umb.PropertyEditorUi.Toggle",
        },
      ],
    },
  },
};


export const manifests = [ui];
