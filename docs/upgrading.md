# Upgrading

What changes for an existing site when you update the package. The stored value (a JSON array of
`{ "culture": "...", "text": "..." }`), the aliases and the data type configuration do not change in these versions,
so existing data types and content keep working without a migration.

## From Umbraco 13

When you upgrade a site from Umbraco 13, update the package to the version for your new Umbraco version: 17.x for
Umbraco 17, 18.x for Umbraco 18, 19.x for Umbraco 19. There is no package for Umbraco 14, 15 or 16 (see
[Which version do I need?](README.md#which-version-do-i-need)). The package runs no migration and you do not need to
recreate data types or re-enter content.

### Two kinds of data type

After the upgrade a site can have two kinds of Multilanguage Textbox data type side by side:

| Kind | Property editor alias (`EditorAlias`) | Property editor UI alias (`EditorUiAlias`) |
|---|---|---|
| Upgraded from Umbraco 13 | `Our.Umbraco.MultilanguageTextbox` | `Our.Umbraco.MultilanguageTextbox` |
| Created in Umbraco 14 or later | `Umbraco.Plain.Json` | `Our.Umbraco.MultilanguageTextbox` |

Umbraco's own upgrade gives an upgraded data type the UI alias of its property editor. Both kinds open in the same
editor, keep their settings (`isMandatoryLanguageRequired` and `useTextArea`), render the same text in views and
return the same Delivery API output. There is no need to convert one kind into the other.

### Content saved in Umbraco 13

Umbraco 13 stored an entry for every language, with `""` for the languages without text. These values are read as
they are: a language with `""` has no text, so `Value<string>()` returns `""` and, from 18.1.0, `HasValue()` is
`false` for it (see below).

## 19.0.0

The package now targets Umbraco 19 and .NET 11. Update Umbraco to 19 (and the project to .NET 11) and the package
to 19.x in the same change: the 18.x package only installs on Umbraco 18 and the 19.x package only on Umbraco 19, so
updating one without the other fails to restore. For Umbraco 18 keep the 18.x package. Nothing else changes: the stored value, the aliases, the data type configuration,
the rendering, `HasValue()` and the Delivery API output are the same as in 18.1.0.

## 18.1.0

### `HasValue()` answers for the language being viewed

The property is invariant: one stored value holds the text of every language, and the text shown is the one for the
language being viewed (the variation context's culture). `HasValue()` now answers for that language too.

- Before: `HasValue()` was `true` for any stored value except `[]`, even when the language being viewed had no text.
  On an English page, a media item with only Dutch alt text had a value, and `Value<string>("altText")` was `""`.
- Now: `HasValue()` is `false` when the language being viewed has no entry in the stored value, or its text is empty
  or only spaces, and when the property is empty (never set, `[]`) or its stored value cannot be read. Values saved
  by Umbraco 13 (every language present, unused ones as `""`) behave the same way: empty languages have no value.

What you see from `Value<string>(...)` without a `fallback:` argument does not change: the viewed language's text, or
`""`. Language fallback (`Fallback.ToLanguage`) still does not apply, because the property is invariant.

Umbraco only uses the converter's value when `HasValue()` is `true`; otherwise `Value<T>(alias, culture, segment,
fallback, defaultValue)` consults the published value fallback. Before, `HasValue()` was almost always `true`, so
`Fallback.ToDefaultValue` and `Fallback.ToAncestors` never took effect. Now views that pass
`fallback: Fallback.ToDefaultValue` or `Fallback.ToAncestors` get that fallback whenever the viewed language has no
text. For example, `image.Value<string>("altText", fallback: Fallback.ToDefaultValue, defaultValue: image.Name)`
used to render `""` and now renders the name, and a `Fallback.ToAncestors` lookup now walks up to the ancestors.

Check views that relied on `HasValue()` being `true` while the viewed language had no text, for example to render
an element that then turned out empty.

### Delivery API: `null` for a language without text

Umbraco's Delivery API only asks the value converter for a value when `HasValue()` is `true`, and returns `null`
otherwise. Because of the change above, a property now comes back as `null` (it was `""`) when the requested
language (`Accept-Language`) has no text, and when the property is empty. A language with text still returns that
text as a string.

Check API clients that compare the value with `""`: treat `null` and `""` alike.

### Nothing is stored when every language is empty

- Before: clearing every language in the editor saved an array of empty texts, such as
  `[{"culture":"en-US","text":""},{"culture":"nl-NL","text":""}]`.
- Now: when no language has text (every field empty or only spaces), the editor stores no value at all, the same as
  a property that was never filled in. As soon as one language has text, the value is stored as before, empty
  languages included.

Content saved earlier is not changed until it is edited and saved again. On the site and in the Delivery API both
forms already behave the same (no value), so only code that reads the raw stored value (for example the Management
API or the database) sees a difference: treat a missing value and an array of empty texts alike.

### The converted text is never cached

The property value converter now uses `PropertyCacheLevel.None`: the converted text is not cached, so the text of one
language can never be served for another. The value is read from the stored JSON on each access.

### Culture matching in the editor

The backoffice editor matches the stored culture case-insensitively. Before, a value stored as `nl-nl` showed an empty
Dutch field and typing appended a second `nl-NL` entry. Now the stored text shows in the field, and saving rewrites
that entry's culture to the language's own casing (`nl-NL`).

### Read-only fields

When the current user may read but not change the property (for example a granular property value permission with
read but not write), the editor now shows every language's field read-only and ignores input. Before, the fields were
not marked read-only and could still be typed in when reached with the keyboard. The texts can now also be selected
and copied: Umbraco no longer covers a read-only editor with a blocking overlay.

### Backoffice texts in English and Dutch

The editor's texts and the data type settings now follow the user's backoffice language, in English and Dutch
(other languages fall back to English). A mandatory property left empty now shows Umbraco's own "value cannot be
empty" message in the user's language, or the property's custom mandatory message when one is set (before: the
English text "This field is required.").

### Invalid stored JSON no longer throws

A stored value that is not valid JSON used to throw while rendering the view. It now renders as `""`, has no value
(`HasValue()` is `false`), and logs a warning naming the property alias, so you can find and fix the content.
