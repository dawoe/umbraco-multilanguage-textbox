# Configuration

The Multilanguage Textbox has two settings, on the data type. Both are off by default.

| Setting | Label in the backoffice | Effect |
|---|---|---|
| `isMandatoryLanguageRequired` | Make mandatory language(s) required | On: every mandatory language needs text. Only applies when the property itself is not mandatory. |
| `useTextArea` | Use text area | On: each language gets a multi-line text area instead of a single-line text field. |

Neither setting changes the stored value, so you can switch them on a data type that already has content. The
stored text of every language stays as it is.

## Required text

Which text is required depends on two things: whether the property is mandatory (on the document type or media type)
and whether **Make mandatory language(s) required** is on (on the data type). A language is mandatory when
**Mandatory language** is ticked for it under **Settings**, **Languages**.

| Property mandatory | Make mandatory language(s) required | What is required |
|---|---|---|
| No | Off | Nothing. |
| No | On | Text in every mandatory language. Their fields are marked with a `*`, and the validation message names the languages that still need text. |
| Yes | Off or on | Text in at least one language, any language. The setting is ignored. |

Text that is only spaces counts as no text. When a required text is missing, the property shows a validation message
and publishing is blocked. The message for a mandatory property is Umbraco's own "value cannot be empty" message, or
the property's custom validation message when you set one.

These checks run in the backoffice editor. Content saved in another way, for example from code or through the
Management API, is not checked for mandatory languages.

## Backoffice language

The editor's texts and the labels and descriptions of the two settings are in English and Dutch, following the
backoffice language of the user. Other backoffice languages show the English texts.
