# Delivery API

The property is part of the content that the
[Umbraco Delivery API](https://docs.umbraco.com/umbraco-cms/reference/content-delivery-api) returns, once the
Delivery API is enabled on the site. Nothing needs to be configured for the Multilanguage Textbox.

## The shape

The property is a string with the text of the requested language, or `null` when that language has no text. Ask for a
language with the `Accept-Language` header:

```http
GET /umbraco/delivery/api/v2/content/item/{id}
Accept-Language: nl-NL
```

The properties appear under `properties` of the content item, named by the property alias:

```json
{
  "properties": {
    "title": "Hallo",
    "intro": null
  }
}
```

| The requested language | The property |
|---|---|
| has text | That text, as a string. |
| has no text (no entry, empty or only spaces) | `null` |
| any, and the property is empty or its stored value cannot be read | `null` |

There is no fallback to the default language: a language without text returns `null`, also when the default language
has text.

## Before 18.1.0

Earlier versions returned `""` instead of `null` for a language without text. Clients that compare with `""` should
treat `null` and `""` alike; see [Upgrading](upgrading.md).
