# Multilanguage Textbox for Umbraco

[![PR validation](https://github.com/dawoe/umbraco-multilanguage-textbox/actions/workflows/pr-validation.yml/badge.svg)](https://github.com/dawoe/umbraco-multilanguage-textbox/actions/workflows/pr-validation.yml)
[![NuGet](https://img.shields.io/nuget/v/Our.Umbraco.MultilanguageTextbox.svg)](https://www.nuget.org/packages/Our.Umbraco.MultilanguageTextbox)
[![MyGet pre-release](https://img.shields.io/myget/dawoe-umbraco/vpre/Our.Umbraco.MultilanguageTextbox.svg)](https://www.myget.org/feed/dawoe-umbraco/package/nuget/Our.Umbraco.MultilanguageTextbox)

An Umbraco property editor that shows one text field per language of the site. Editors fill in the text for each
language in one property, and your views or the Delivery API return the text of the language being viewed. A typical
use is the alt text of an image in the media library, which has no language variants of its own.

Supports **Umbraco 19.x** (.NET 11). For Umbraco 18 use the 18.x package (branch `v18/develop`), for Umbraco 17 the
17.x package (branch `v17/develop`), for Umbraco 13 the 13.x package (branch `v13/develop`).

![The editor with a field per language](images/property-editor.jpg)

## Installation

```bash
dotnet add package Our.Umbraco.MultilanguageTextbox
```

If a project only renders the content and does not host the backoffice, `Our.Umbraco.MultilanguageTextbox.Core` is
enough.

## Usage

1. In Umbraco create a data type and choose **Multilanguage Textbox** as the property editor.
2. Optionally turn on **Make mandatory language(s) required** (every mandatory language needs text) or **Use text
   area** (a text area per language instead of a text field).
3. Add a property that uses the data type to a document type or a media type.

In a view, the value is the text of the language being viewed, or `""` when that language has no text (there is no
fallback to the default language):

```cshtml
@(Model.Value<string>("propertyAlias"))
```

Or with Models Builder:

```cshtml
@Model.PropertyAlias
```

## Documentation

See the [documentation](docs/README.md):

- [Getting started](docs/getting-started.md)
- [Configuration](docs/configuration.md)
- [Rendering in views](docs/rendering.md)
- [Delivery API](docs/delivery-api.md)
- [Upgrading](docs/upgrading.md)

## Changelog

### 19.0.0

- Support for Umbraco 19 (.NET 11)

### 18.1.0

- `HasValue()` and the Delivery API answer for the language being viewed: no text in that language means no value
  (`null` in the Delivery API)
- Nothing is stored when every language is empty
- Fallback arguments (`Fallback.ToDefaultValue`, `Fallback.ToAncestors`) now apply when the viewed language has no text
- The editor matches the stored culture case-insensitively
- The converted text is never cached, so one language's text cannot be served for another
- Read-only fields for users who may not change the property
- The editor and its settings in English and Dutch
- A stored value that is not valid JSON renders empty and logs a warning instead of throwing
- See [Upgrading](docs/upgrading.md) for the details

### 18.0.0

- Support for Umbraco 18

### 17.0.0

- Support for Umbraco 17

### 13.0.0

- Version compatible with Umbraco 13

### 12.1.0

- See 10.2.0

### 10.2.0

- Added option to use a text area instead of text input field

### 12.0.0

- Version compatible with Umbraco 12

### 11.0.0

- Version compatible with Umbraco 11

### 10.1.0

- Fixes issue #4

### 10.0.0

- Umbraco V10 support
- Converted UI project to razor class library

### 2.2.0

- Make validation of mandatory language work correctly

### 2.1.0

- Fix restore issues on linux

### 2.0.0

- Umbraco V9 support

### 1.0.0

- Initial release

## Development

The repository follows a `src/code`, `src/test` and `test-sites` layout, with a test site that has a committed
scenario database. See [CLAUDE.md](CLAUDE.md) for the build, test and release commands, and
[CONTRIBUTING.md](CONTRIBUTING.md) for issues and pull requests. `develop` is the integration branch; a push to it
publishes a pre-release to MyGet. Releases are published to nuget.org from `master`.

## Contact

Feel free to contact me on twitter : [@dawoe21](https://twitter.com/dawoe21)
