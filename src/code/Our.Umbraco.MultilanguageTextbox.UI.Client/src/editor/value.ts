export interface MultilanguageTextboxValueItem {
    culture: string;
    text: string;
}

export type MultilanguageTextboxValue = MultilanguageTextboxValueItem[];

export interface LanguageInfo {
    unique: string;
    name: string;
    isMandatory: boolean;
}

const sameCulture = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/** Normalizes a raw property value (array, JSON string or anything else) to a value array. */
export function parseValue(raw: unknown): MultilanguageTextboxValue {
    let source: unknown = raw;

    if (typeof source === 'string') {
        if (source.trim().length === 0) return [];
        try {
            source = JSON.parse(source);
        } catch {
            return [];
        }
    }

    if (!Array.isArray(source)) return [];

    return source
        .filter(
            (item): item is MultilanguageTextboxValueItem =>
                item !== null && typeof item === 'object' && typeof item.culture === 'string',
        )
        .map((item) => ({ culture: item.culture, text: typeof item.text === 'string' ? item.text : '' }));
}

export function getText(value: MultilanguageTextboxValue, culture: string): string {
    return value.find((v) => sameCulture(v.culture, culture))?.text ?? '';
}

export function setText(
    value: MultilanguageTextboxValue,
    culture: string,
    text: string,
): MultilanguageTextboxValue {
    const next = [...value];
    const idx = next.findIndex((v) => sameCulture(v.culture, culture));
    if (idx >= 0) {
        next[idx] = { culture, text };
    } else {
        next.push({ culture, text });
    }
    return next;
}

export function hasAnyText(value: MultilanguageTextboxValue): boolean {
    return value.some((v) => (v.text ?? '').trim().length > 0);
}

/**
 * The value to store: `undefined` (nothing) when no language has text (empty or only whitespace), otherwise the value
 * unchanged, so an all-empty editor does not save an array of empty texts.
 */
export function toStoredValue(value: MultilanguageTextboxValue): MultilanguageTextboxValue | undefined {
    return hasAnyText(value) ? value : undefined;
}

export function missingMandatoryLanguages<T extends LanguageInfo = LanguageInfo>(
    languages: T[],
    value: MultilanguageTextboxValue,
): T[] {
    return languages.filter((l) => l.isMandatory && getText(value, l.unique).trim().length === 0);
}
