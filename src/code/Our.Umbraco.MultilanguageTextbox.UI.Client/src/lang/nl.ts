import type { UmbLocalizationDictionary } from '@umbraco-cms/backoffice/localization-api';

export default {
    multilanguageTextbox: {
        loadingLanguages: 'Talen laden...',
        // %0% is the comma-separated list of language names.
        mandatoryLanguagesMissing: 'De volgende verplichte taal/talen zijn vereist: %0%',
        settingMandatoryLanguagesLabel: 'Verplichte taal/talen vereisen',
        settingMandatoryLanguagesDescription:
            'Maak de verplichte taal/talen vereist. Geldt alleen als de eigenschap niet als verplicht is gemarkeerd.',
        settingUseTextAreaLabel: 'Tekstgebied gebruiken',
        settingUseTextAreaDescription: 'Gebruik een tekstgebied in plaats van een tekstinvoerveld.',
    },
} satisfies UmbLocalizationDictionary;
