# Multilanguage Textbox documentation

**Our.Umbraco.MultilanguageTextbox** is an Umbraco property editor that shows one text field per language of the
site. Editors fill in the text for each language in one property, and your views or the Delivery API return the text
of the language being viewed. A typical use is the alt text of an image in the media library, which has no language
variants of its own.

It supports **Umbraco 19.x** on **.NET 11**.

## Which version do I need?

The package exists for Umbraco 13, 17, 18 and 19, each with the same major version number. There is no package for
Umbraco 14, 15 or 16.

| Your Umbraco version | Package version | Documentation |
|---|---|---|
| 19.x | 19.x | This documentation |
| 18.x | 18.x | [README for 18.x](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v18/develop/README.md) |
| 17.x | 17.x | [README for 17.x](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v17/develop/README.md) |
| 14.x, 15.x, 16.x | none | |
| 13.x | 13.x | [README for 13.x](https://github.com/dawoe/umbraco-multilanguage-textbox/blob/v13/develop/README.md) |

## Where to start

| You are | Start with |
|---|---|
| Installing the package and creating a data type | [Getting started](getting-started.md), then [Configuration](configuration.md) |
| A developer rendering the text in a view | [Rendering in views](rendering.md) |
| A developer building a headless front end | [Delivery API](delivery-api.md) |
| Updating from an earlier version, or from Umbraco 13 | [Upgrading](upgrading.md) |

## All pages

- [Getting started](getting-started.md): requirements, which package to install, the first data type and property.
- [Configuration](configuration.md): the two data type settings and how they work with a mandatory property.
- [Rendering in views](rendering.md): `Value<string>()`, Models Builder, `HasValue()` and media alt text.
- [Delivery API](delivery-api.md): the property per `Accept-Language`, and `null` for a language without text.
- [Upgrading](upgrading.md): data types from Umbraco 13, and the behaviour changes between versions.

## Help and source

- Source code, issues and releases: <https://github.com/dawoe/umbraco-multilanguage-textbox>
- Questions and bug reports: <https://github.com/dawoe/umbraco-multilanguage-textbox/issues>
