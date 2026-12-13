// <copyright file="MultiLanguageTextboxValueConverter.cs" company="Our.Umbraco">
// Copyright (c) Dave Woestenborghs &amp; Contributors
// </copyright>

using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Extensions;

namespace Our.Umbraco.MultilanguageTextbox.Core;

/// <summary>
/// Represents the multi language text box value converter.
/// </summary>
public class MultiLanguageTextboxValueConverter : PropertyValueConverterBase
{
    private readonly IVariationContextAccessor variationContextAccessor;
    private readonly IJsonSerializer jsonSerializer;
    private readonly ILogger<MultiLanguageTextboxValueConverter> logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="MultiLanguageTextboxValueConverter"/> class.
    /// </summary>
    /// <param name="variationContextAccessor">The variation context accessor.</param>
    /// <param name="jsonSerializer">The JSON serializer.</param>
    public MultiLanguageTextboxValueConverter(
        IVariationContextAccessor variationContextAccessor,
        IJsonSerializer jsonSerializer)
        : this(variationContextAccessor, jsonSerializer, NullLogger<MultiLanguageTextboxValueConverter>.Instance)
    {
    }

    /// <summary>
    /// Initializes a new instance of the <see cref="MultiLanguageTextboxValueConverter"/> class.
    /// </summary>
    /// <param name="variationContextAccessor">The variation context accessor.</param>
    /// <param name="jsonSerializer">The JSON serializer.</param>
    /// <param name="logger">The logger.</param>
    [ActivatorUtilitiesConstructor]
    public MultiLanguageTextboxValueConverter(
        IVariationContextAccessor variationContextAccessor,
        IJsonSerializer jsonSerializer,
        ILogger<MultiLanguageTextboxValueConverter> logger)
    {
        this.variationContextAccessor = variationContextAccessor;
        this.jsonSerializer = jsonSerializer;
        this.logger = logger;
    }

    /// <inheritdoc />
    public override bool IsConverter(IPublishedPropertyType propertyType) =>
        Constants.PropertyEditorAlias.Equals(propertyType.EditorUiAlias);

    /// <inheritdoc />
    public override Type GetPropertyValueType(IPublishedPropertyType propertyType) => typeof(string);

    /// <summary>
    /// Gets the property cache level: <see cref="PropertyCacheLevel.None"/>.
    /// </summary>
    /// <param name="propertyType">The property type.</param>
    /// <returns><see cref="PropertyCacheLevel.None"/>.</returns>
    /// <remarks>
    /// The property is invariant, but the converted text depends on the culture being viewed. Any cached value could be
    /// served to a request or read in another culture, so the value is never cached.
    /// </remarks>
    public override PropertyCacheLevel GetPropertyCacheLevel(IPublishedPropertyType propertyType) => PropertyCacheLevel.None;

    /// <inheritdoc />
    public override bool? IsValue(object? value, PropertyValueLevel level)
    {
        if (level != PropertyValueLevel.Source)
        {
            return base.IsValue(value, level);
        }

        // Decide at source level with a definite answer, so Umbraco never falls through to the object level.
        var cultureTexts = this.Parse(value?.ToString(), out _);

        return !string.IsNullOrWhiteSpace(this.FindText(cultureTexts));
    }

    /// <inheritdoc />
    public override object? ConvertSourceToIntermediate(
        IPublishedElement owner,
        IPublishedPropertyType propertyType,
        object? source,
        bool preview) =>
        source?.ToString();

    /// <inheritdoc />
    public override object ConvertIntermediateToObject(
        IPublishedElement owner,
        IPublishedPropertyType propertyType,
        PropertyCacheLevel referenceCacheLevel,
        object? inter,
        bool preview)
    {
        var cultureTexts = this.Parse(inter?.ToString(), out var exception);

        if (exception is not null)
        {
            this.logger.LogWarning(
                exception,
                "Could not read the Multilanguage Textbox value of property {PropertyAlias}.",
                propertyType.Alias);
        }

        return this.FindText(cultureTexts) ?? string.Empty;
    }

    private List<MultiLanguageTextboxData>? Parse(string? source, out Exception? exception)
    {
        exception = null;

        if (string.IsNullOrWhiteSpace(source))
        {
            return null;
        }

        try
        {
            return this.jsonSerializer.Deserialize<List<MultiLanguageTextboxData>>(source);
        }
        catch (Exception ex)
        {
            exception = ex;
            return null;
        }
    }

    private string? FindText(List<MultiLanguageTextboxData>? cultureTexts)
    {
        if (cultureTexts is null || cultureTexts.Count == 0)
        {
            return null;
        }

        var currentCulture = this.variationContextAccessor.VariationContext?.Culture ?? string.Empty;

        return cultureTexts.FirstOrDefault(x => x?.Culture?.InvariantEquals(currentCulture) == true)?.Text;
    }
}
