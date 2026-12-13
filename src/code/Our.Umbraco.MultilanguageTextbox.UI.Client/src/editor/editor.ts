import {
    html,
    css,
    nothing,
    customElement,
    property,
    state,
    repeat,
    live,
} from '@umbraco-cms/backoffice/external/lit';
import { UmbLitElement } from '@umbraco-cms/backoffice/lit-element';
import { UmbChangeEvent } from '@umbraco-cms/backoffice/event';
import type {
    UmbPropertyEditorConfigCollection,
    UmbPropertyEditorUiElement,
} from '@umbraco-cms/backoffice/property-editor';
import {
    UMB_APP_LANGUAGE_CONTEXT,
    type UmbLanguageDetailModel,
} from '@umbraco-cms/backoffice/language';
import {
    UMB_VALIDATION_EMPTY_LOCALIZATION_KEY,
    UmbFormControlMixin,
    type UmbFormControlMixinElement,
} from '@umbraco-cms/backoffice/validation';
import type { HTMLElementConstructor } from '@umbraco-cms/backoffice/extension-api';

import {
    getText,
    hasAnyText,
    missingMandatoryLanguages,
    parseValue,
    setText,
    toStoredValue,
    type MultilanguageTextboxValue,
} from './value.ts';

export type { MultilanguageTextboxValue, MultilanguageTextboxValueItem } from './value.ts';

const FormControlElement: HTMLElementConstructor<
    UmbFormControlMixinElement<MultilanguageTextboxValue | undefined>
> &
    typeof UmbLitElement = UmbFormControlMixin<
    MultilanguageTextboxValue | undefined,
    typeof UmbLitElement
>(UmbLitElement);

@customElement('multilanguage-textbox-editor-ui')
export default class MultilanguageTextboxEditorUIElement
    extends FormControlElement
    implements UmbPropertyEditorUiElement {
    @state()
    private _useTextArea = false;

    @state()
    private _isMandatoryLanguageRequired = false;

    /** Set by the parent property element when the property is marked as mandatory. */
    @property({ type: Boolean })
    public mandatory = false;

    /**
     * Set by the parent property element when the current user may read but not change the property (for example a
     * granular property value permission without write). The fields are shown read-only and input changes nothing.
     */
    @property({ type: Boolean, reflect: true })
    public readonly = false;

    /**
     * Set by the parent property element to override the default mandatory message. Defaults to Umbraco's own
     * "empty value" localization key, which the validation message element translates.
     */
    @property({ type: String })
    public mandatoryMessage: string = UMB_VALIDATION_EMPTY_LOCALIZATION_KEY;

    @state()
    private _languages: UmbLanguageDetailModel[] = [];

    @property({ attribute: false })
    public set config(config: UmbPropertyEditorConfigCollection | undefined) {
        this._useTextArea = config?.getValueByAlias<boolean>('useTextArea') ?? false;
        this._isMandatoryLanguageRequired =
            config?.getValueByAlias<boolean>('isMandatoryLanguageRequired') ?? false;
    }

    constructor() {
        super();

        this.consumeContext(UMB_APP_LANGUAGE_CONTEXT, (appLanguageContext) => {
            this.observe(
                appLanguageContext?.languages,
                (languages) => {
                    this._languages = languages ?? [];
                },
                'observeLanguages',
            );
        });

        // "valueMissing" validator: blocks save when the property is mandatory
        // and no culture has a non-empty value.
        this.addValidator(
            'valueMissing',
            () => this.mandatoryMessage,
            () => this.mandatory && !this.#hasAnyValue(),
        );

        // Custom validator: when mandatory languages are required (and the
        // property itself is not mandatory), every mandatory language must have
        // a non-empty value.
        this.addValidator(
            'customError',
            () => this.#missingMandatoryLanguagesMessage(),
            () =>
                !this.mandatory &&
                this._isMandatoryLanguageRequired &&
                this.#missingMandatoryLanguages().length > 0,
        );
    }

    // No re-validation call is needed here: UmbFormControlMixin re-runs every validator in its updated() callback
    // after each Lit update, and everything the validators read (value, mandatory, _isMandatoryLanguageRequired,
    // _languages) is a Lit property or state. The mixin documents its protected _runValidators() as only needed for
    // validator inputs that do not trigger a Lit update.

    #hasAnyValue(): boolean {
        return hasAnyText(parseValue(this.value));
    }

    #missingMandatoryLanguages(): UmbLanguageDetailModel[] {
        return missingMandatoryLanguages(this._languages, parseValue(this.value));
    }

    #missingMandatoryLanguagesMessage(): string {
        const names = this.#missingMandatoryLanguages().map((l) => l.name).join(', ');
        return this.localize.term('multilanguageTextbox_mandatoryLanguagesMissing', names);
    }

    #getTextFor(culture: string): string {
        return getText(parseValue(this.value), culture);
    }

    #onInput(culture: string, e: Event) {
        if (this.readonly) return;

        const target = e.target as HTMLInputElement | HTMLTextAreaElement;
        const text = target.value ?? '';

        // Nothing is stored when no language has text left.
        this.value = toStoredValue(setText(parseValue(this.value), culture, text));
        this.dispatchEvent(new UmbChangeEvent());
    }

    #isLanguageRequired(language: UmbLanguageDetailModel): boolean {
        // When the property itself is mandatory, individual language fields are
        // not required (the valueMissing validator enforces "at least one").
        if (this.mandatory) return false;
        return this._isMandatoryLanguageRequired && language.isMandatory;
    }

    override render() {
        if (this._languages.length === 0) {
            return html`<em>${this.localize.term('multilanguageTextbox_loadingLanguages')}</em>`;
        }

        return html`
            <div class="fields">
                ${repeat(
                    this._languages,
                    (l) => l.unique,
                    (l) => this.#renderField(l),
                )}
            </div>
        `;
    }

    #renderField(language: UmbLanguageDetailModel) {
        const required = this.#isLanguageRequired(language);
        const value = this.#getTextFor(language.unique);
        const id = `input-${language.unique}`;

        return html`
            <uui-form-layout-item>
                <uui-label slot="label" for=${id}>
                    ${language.name}${required ? html` <span class="req">*</span>` : nothing}
                </uui-label>

                ${this._useTextArea
                    ? html`
                          <uui-textarea
                              id=${id}
                              .value=${live(value)}
                              ?required=${required}
                              ?readonly=${this.readonly}
                              @input=${(e: Event) => this.#onInput(language.unique, e)}
                          ></uui-textarea>
                      `
                    : html`
                          <uui-input
                              id=${id}
                              .value=${live(value)}
                              ?required=${required}
                              ?readonly=${this.readonly}
                              @input=${(e: Event) => this.#onInput(language.unique, e)}
                          ></uui-input>
                      `}
            </uui-form-layout-item>
        `;
    }

    static styles = css`
        :host {
            display: block;
        }
        .fields {
            display: flex;
            flex-direction: column;
            gap: var(--uui-size-space-3, 12px);
        }
        uui-input,
        uui-textarea {
            width: 100%;
        }
        .req {
            color: var(--uui-color-danger, #d42054);
        }
    `;
}

declare global {
    interface HTMLElementTagNameMap {
        'multilanguage-textbox-editor-ui': MultilanguageTextboxEditorUIElement;
    }
}
