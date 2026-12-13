# Multilanguage Textbox for Umbraco

An Umbraco property editor that shows one text field per language of the site. Editors fill in the text for each
language in one property, and your views or the Delivery API return the text of the language being viewed. A typical
use is the alt text of an image in the media library, which has no language variants of its own.

Supports **Umbraco 19.x** (.NET 11). For Umbraco 18 use the 18.x package, for Umbraco 17 the 17.x package, for
Umbraco 13 the 13.x package. There is no package for Umbraco 14, 15 or 16.

## Installation

```bash
dotnet add package Our.Umbraco.MultilanguageTextbox
```

If a project only renders the content and does not host the backoffice, `Our.Umbraco.MultilanguageTextbox.Core` is
enough.

## Usage

1. In the backoffice create a data type and choose **Multilanguage Textbox** as the property editor.
2. Optionally turn on **Make mandatory language(s) required** or **Use text area**.
3. Add a property that uses the data type to a document type or a media type.

Render the text of the language being viewed in a view:

```cshtml
@(Model.Value<string>("propertyAlias"))
```

Or with Models Builder:

```cshtml
@Model.PropertyAlias
```

The value is `""` when the language being viewed has no text, and `HasValue("propertyAlias")` is then `false`. There
is no fallback to the default language. In the Delivery API the property is a string for the requested language
(`Accept-Language`), or `null` when that language has no text.

## Documentation

- [Getting started](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/master/docs/getting-started.md)
- [Configuration](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/master/docs/configuration.md)
- [Rendering in views](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/master/docs/rendering.md)
- [Delivery API](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/master/docs/delivery-api.md)
- [Upgrading](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/master/docs/upgrading.md)

Source code, issues and releases: <https://github.com/dawoe/umbraco-multilanguage-textbox>
