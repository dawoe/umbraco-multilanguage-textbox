import type { UmbLocalizationDictionary } from '@umbraco-cms/backoffice/localization-api';

export default {
    multilanguageTextbox: {
        loadingLanguages: 'Loading languages...',
        // %0% is the comma-separated list of language names.
        mandatoryLanguagesMissing: 'The following mandatory language(s) are required: %0%',
        settingMandatoryLanguagesLabel: 'Make mandatory language(s) required',
        settingMandatoryLanguagesDescription:
            'Make mandatory language(s) required. Is only applicable if the property is not marked as mandatory.',
        settingUseTextAreaLabel: 'Use text area',
        settingUseTextAreaDescription: 'Use a text area instead of text input field.',
    },
} satisfies UmbLocalizationDictionary;
