// Backoffice UI translations of the package, section "multilanguageTextbox". A user's backoffice language falls
// back from its culture (for example nl-NL) to the language (nl), then to English.
const localizations: UmbExtensionManifest[] = [
    {
        type: 'localization',
        alias: 'Our.Umbraco.MultilanguageTextbox.Localization.En',
        name: 'Multilanguage Textbox English Localization',
        meta: { culture: 'en' },
        js: () => import('./en.ts'),
    },
    {
        type: 'localization',
        alias: 'Our.Umbraco.MultilanguageTextbox.Localization.Nl',
        name: 'Multilanguage Textbox Dutch Localization',
        meta: { culture: 'nl' },
        js: () => import('./nl.ts'),
    },
];

export const manifests = localizations;
