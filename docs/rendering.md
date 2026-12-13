# Rendering in views

The package has a property value converter: the property's value in a view is a `string` with the text of the
language being viewed.

## The text of the language being viewed

```cshtml
@(Model.Value<string>("title"))
```

Razor reads `<string>` after a plain `@Model.Value` as an HTML tag, so wrap the call in `@( ... )`.

With Models Builder, the generated property is a `string`:

```cshtml
@Model.Title
```

The language being viewed is the culture of the current request: the culture of the domain the page is served on
(set under **Culture and Hostnames**), or the culture you set yourself on the variation context. The value is:

- the text the editor entered for that language, as it is stored (text of only spaces comes back as those spaces);
- `""` (an empty string, never `null`) when that language has no text, when the property is empty, and when the
  stored value cannot be read (corrupt data, which is also logged as a warning with the property alias).

There is **no automatic fallback** to the default language or to the language fallback set under **Settings**,
**Languages** (the property is invariant, so `Fallback.ToLanguage` does not apply). Without a `fallback:` argument,
a language without text gives `""`. For a fallback, pass one of Umbraco's built-in fallbacks, which is used when the
viewed language has no text (`HasValue()` is `false`):

```cshtml
@(Model.Value<string>("title", fallback: Fallback.ToDefaultValue, defaultValue: "Untitled"))
```

`Fallback.ToAncestors` works the same way. `Fallback` is
`Umbraco.Cms.Core.Models.PublishedContent.Fallback`, usually in scope in views; if it is not, add
`@using Umbraco.Cms.Core.Models.PublishedContent`. You can also write the fallback yourself with `HasValue()`
(below).

The culture is matched case-insensitively, so a value stored as `nl-nl` is found for the language `nl-NL`.

## HasValue()

`Model.HasValue("title")` answers for the language being viewed. It is `true` only when that language has text, and
`false` when:

- that language has no entry in the stored value, for example a language added after the content was saved;
- its text is empty or only spaces;
- the property is empty (never filled in, or `[]`);
- the stored value cannot be read.

Text of only spaces counts as no value for `HasValue()`, but `Value<string>()` returns the stored spaces as they
are (the editor can store them when another language has text). So decide whether to render with `HasValue()`, not
by comparing `Value<string>()` with `""`.

```cshtml
@if (Model.HasValue("title"))
{
    <h2>@(Model.Value<string>("title"))</h2>
}
```

## Media alt text

The property also works on a media type, for example an `altText` property on an image. The media item has no
language variants, but the property still returns the text of the language of the page being viewed:

```cshtml
@{
    var image = Model.Value<IPublishedContent>("image");
}
@if (image != null)
{
    <img src="@image.Url()" alt="@(image.Value<string>("altText"))" />
}
```

Here `image` is a picker of one media item. In Umbraco 19 that is the **Single Media Picker** data type
(`Umbraco.MediaPicker.Single`): the **Media Picker** data type (`Umbraco.MediaPicker3`) always picks several items,
so `Value<IPublishedContent>("image")` returns `null` for it. With a Media Picker, read the list instead:
`Model.Value<IEnumerable<IPublishedContent>>("image")?.FirstOrDefault()`.

On an English page this renders the English alt text, on a Dutch page the Dutch one, and an empty `alt` attribute
when the image has no alt text in the language of the page.

## The stored value

You do not need the raw value in a view, but code that reads it from the database or the Management API sees a JSON
array of `{ "culture", "text" }` entries:

```json
[
  { "culture": "en-US", "text": "Hello" },
  { "culture": "nl-NL", "text": "Hallo" }
]
```

A language without text can be missing from the array or have an empty `text`; treat both the same. A property in
which no language has text stores no value at all.
