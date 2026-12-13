# Getting started

This guide takes an Umbraco 19 site to a working Multilanguage Textbox.

## Requirements

- Umbraco 19.x on .NET 11. For Umbraco 18, 17 or 13, use the package version with the same major number (see
  [Which version do I need?](README.md#which-version-do-i-need)).
- The languages of the site under **Settings**, **Languages**. The editor shows one field for every language there,
  so a site usually has more than one.

## 1. Install the package

```bash
dotnet add package Our.Umbraco.MultilanguageTextbox
```

The package contains the property editor, its backoffice client and the value converter. No other setup is needed:
there is nothing to add to `Program.cs`.

Install `Our.Umbraco.MultilanguageTextbox.Core` alone only in a project that renders the content but does not host
the backoffice. It has the value converter, but not the editor UI.

## 2. Create a data type

1. Go to **Settings**, **Data Types** and create a data type.
2. Choose **Multilanguage Textbox** as the property editor and name the data type, for example
   "Multilanguage Textbox".
3. Set the two settings if you need them (see [Configuration](configuration.md)):
   - **Make mandatory language(s) required**: every mandatory language needs text.
   - **Use text area**: a multi-line text area per language instead of a single-line text field.
4. Save.

## 3. Add a property

Add a property that uses the data type to a document type or a media type, for example `altText` on an image media
type.

The property holds the text of every language in one value, so leave it shared between languages (do not let it vary
by culture), also on a document type that varies by culture. Umbraco lets editors change a shared property only from
the default language, unless `Umbraco:CMS:Content:AllowEditInvariantFromNonDefault` is `true` in `appsettings.json`.

Make the property mandatory if text is required: publishing is then blocked until at least one language has text.

## 4. Render it

Editors fill in the text per language in the backoffice. Output the text of the language being viewed in a view as
described in [Rendering in views](rendering.md), or read it from the [Delivery API](delivery-api.md).
