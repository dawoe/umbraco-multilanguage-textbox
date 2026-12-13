import { describe, expect, it } from 'vitest';
import {
    getText,
    hasAnyText,
    missingMandatoryLanguages,
    parseValue,
    setText,
    toStoredValue,
    type LanguageInfo,
    type MultilanguageTextboxValue,
} from './value';

describe('parseValue', () => {
    it('parseValue_Array_Returns_Copy', () => {
        const raw = [{ culture: 'en-US', text: 'Hello' }];
        const result = parseValue(raw);
        expect(result).toEqual(raw);
        expect(result).not.toBe(raw);
        expect(result[0]).not.toBe(raw[0]);
    });

    it('parseValue_Json_String', () => {
        expect(parseValue('[{"culture":"nl-NL","text":"Hallo"}]')).toEqual([
            { culture: 'nl-NL', text: 'Hallo' },
        ]);
    });

    it.each([null, undefined, '', '[]'])('parseValue_Empty_Inputs_Are_Empty (%s)', (raw) => {
        expect(parseValue(raw)).toEqual([]);
    });

    it('parseValue_Invalid_Json_Is_Empty', () => {
        expect(parseValue('{not json')).toEqual([]);
        expect(parseValue('{"culture":"en-US"}')).toEqual([]);
        expect(parseValue(42)).toEqual([]);
    });
});

describe('getText', () => {
    const value: MultilanguageTextboxValue = [{ culture: 'nl-nl', text: 'Hallo' }];

    it('getText_Matches_Culture_Case_Insensitively', () => {
        expect(getText(value, 'nl-NL')).toBe('Hallo');
    });

    it('getText_Unknown_Culture_Is_Empty', () => {
        expect(getText(value, 'fr-BE')).toBe('');
        expect(getText([], 'fr-BE')).toBe('');
    });
});

describe('setText', () => {
    it('setText_Updates_Existing', () => {
        const result = setText([{ culture: 'nl-nl', text: 'a' }], 'nl-NL', 'b');
        expect(result).toEqual([{ culture: 'nl-NL', text: 'b' }]);
    });

    it('setText_Appends_New', () => {
        const result = setText([{ culture: 'en-US', text: 'a' }], 'nl-NL', 'b');
        expect(result).toEqual([
            { culture: 'en-US', text: 'a' },
            { culture: 'nl-NL', text: 'b' },
        ]);
    });

    it('setText_Does_Not_Mutate', () => {
        const original: MultilanguageTextboxValue = [{ culture: 'en-US', text: 'a' }];
        const result = setText(original, 'en-US', 'b');
        expect(original).toEqual([{ culture: 'en-US', text: 'a' }]);
        expect(result).not.toBe(original);
    });
});

describe('hasAnyText', () => {
    it('hasAnyText_Ignores_Whitespace', () => {
        expect(hasAnyText([{ culture: 'en-US', text: '   ' }, { culture: 'nl-NL', text: '' }])).toBe(false);
        expect(hasAnyText([])).toBe(false);
        expect(hasAnyText([{ culture: 'en-US', text: ' x ' }])).toBe(true);
    });
});

describe('missingMandatoryLanguages', () => {
    it('missingMandatoryLanguages_Lists_Empty_Mandatory_Only', () => {
        const languages: LanguageInfo[] = [
            { unique: 'en-US', name: 'English', isMandatory: true },
            { unique: 'nl-NL', name: 'Dutch', isMandatory: true },
            { unique: 'fr-BE', name: 'French', isMandatory: false },
        ];
        const value: MultilanguageTextboxValue = [
            { culture: 'en-us', text: 'Hello' },
            { culture: 'nl-NL', text: '  ' },
        ];
        expect(missingMandatoryLanguages(languages, value).map((l) => l.unique)).toEqual(['nl-NL']);
    });
});

describe('toStoredValue', () => {
    it('toStoredValue_All_Empty_Is_Undefined', () => {
        expect(toStoredValue([])).toBeUndefined();
        expect(
            toStoredValue([
                { culture: 'en-US', text: '' },
                { culture: 'nl-NL', text: '' },
            ]),
        ).toBeUndefined();
    });

    it('toStoredValue_All_Whitespace_Is_Undefined', () => {
        expect(
            toStoredValue([
                { culture: 'en-US', text: '   ' },
                { culture: 'nl-NL', text: '\t\n' },
                { culture: 'fr-BE', text: '' },
            ]),
        ).toBeUndefined();
    });

    it('toStoredValue_Keeps_Value_With_Text', () => {
        const value: MultilanguageTextboxValue = [
            { culture: 'en-US', text: 'Hello' },
            { culture: 'nl-NL', text: '' },
            { culture: 'fr-BE', text: '  ' },
        ];
        expect(toStoredValue(value)).toBe(value);
        expect(value).toEqual([
            { culture: 'en-US', text: 'Hello' },
            { culture: 'nl-NL', text: '' },
            { culture: 'fr-BE', text: '  ' },
        ]);
    });
});
