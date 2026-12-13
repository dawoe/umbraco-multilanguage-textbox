using System.Text.Json;
using Umbraco.Cms.Core;
using Umbraco.Cms.Core.Cache;
using Umbraco.Cms.Core.DeliveryApi;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.Models;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.Notifications;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.PublishedCache;
using Umbraco.Cms.Core.Serialization;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Core.Sync;
using Umbraco.Cms.Tests.Common.Builders;
using Umbraco.Cms.Tests.Common.Builders.Extensions;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Our.Umbraco.MultilanguageTextbox.Integration.Tests;

/// <summary>
/// Saves and publishes content and media with Multilanguage Textbox values, for both data type kinds, and reads them
/// back from the published caches per culture, both as the converted value and as Delivery API values.
/// </summary>
/// <remarks>
/// The properties are invariant: the culture whose text is shown comes from the variation context, as on a site.
/// </remarks>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest)]
internal sealed class PublishedValueTests : UmbracoIntegrationTest
{
    private const string PackageAlias = "Our.Umbraco.MultilanguageTextbox";
    private const string PlainJsonAlias = "Umbraco.Plain.Json";

    private const string NewKindAlias = "newKind";
    private const string UpgradedKindAlias = "upgradedKind";
    private const string AltTextAlias = "altText";

    private const string English = "en-US";
    private const string Dutch = "nl-NL";
    private const string French = "fr-BE";

    private Guid _contentKey;
    private Guid _mediaKey;
    private Guid _newKindDataTypeKey;

    private IVariationContextAccessor VariationContextAccessor => GetRequiredService<IVariationContextAccessor>();

    protected override void CustomTestSetup(IUmbracoBuilder builder)
    {
        // Publishing and saving must refresh the caches the published caches read (see LocalServerMessenger).
        builder.Services.AddUnique<IServerMessenger, LocalServerMessenger>();
        builder.AddNotificationHandler<ContentTreeChangeNotification, ContentTreeChangeDistributedCacheNotificationHandler>();
        builder.AddNotificationHandler<MediaTreeChangeNotification, MediaTreeChangeDistributedCacheNotificationHandler>();
    }

    [SetUp]
    public async Task CreateContent()
    {
        await CreateLanguage(Dutch, true);
        await CreateLanguage(French, false);

        // New kind: stored by Umbraco's plain JSON schema, edited by the package's UI.
        var newKind = await CreateDataType(
            "Multilanguage textbox (new)",
            PlainJsonAlias,
            new Dictionary<string, object> { ["isMandatoryLanguageRequired"] = true, ["useTextArea"] = true });
        _newKindDataTypeKey = newKind.Key;

        // Upgraded kind: a data type created before the package moved to the plain JSON schema.
        var upgradedKind = await CreateDataType("Multilanguage textbox (upgraded)", PackageAlias, new Dictionary<string, object>());

        var contentType = new ContentTypeBuilder()
            .WithAlias("mltbTest")
            .WithName("Multilanguage textbox test")
            .WithAllowAsRoot(true)
            .AddPropertyGroup()
                .WithAlias("content")
                .WithName("Content")
                .WithSupportsPublishing(true)
                .AddPropertyType()
                    .WithAlias(NewKindAlias)
                    .WithName("New kind")
                    .WithPropertyEditorAlias(PlainJsonAlias)
                    .WithValueStorageType(ValueStorageType.Ntext)
                    .WithDataTypeId(newKind.Id)
                    .Done()
                .AddPropertyType()
                    .WithAlias(UpgradedKindAlias)
                    .WithName("Upgraded kind")
                    .WithPropertyEditorAlias(PackageAlias)
                    .WithValueStorageType(ValueStorageType.Ntext)
                    .WithDataTypeId(upgradedKind.Id)
                    .Done()
                .Done()
            .Build();

        var contentTypeResult = await GetRequiredService<IContentTypeService>().CreateAsync(contentType, Constants.Security.SuperUserKey);
        Assert.That(contentTypeResult.Success, Is.True, $"Creating the content type failed: {contentTypeResult.Result}");

        var mediaType = new MediaTypeBuilder()
            .WithAlias("mltbImage")
            .WithName("Multilanguage textbox image")
            .WithAllowAsRoot(true)
            .AddPropertyGroup()
                .WithAlias("media")
                .WithName("Media")
                .AddPropertyType()
                    .WithAlias(AltTextAlias)
                    .WithName("Alt text")
                    .WithPropertyEditorAlias(PlainJsonAlias)
                    .WithValueStorageType(ValueStorageType.Ntext)
                    .WithDataTypeId(newKind.Id)
                    .Done()
                .Done()
            .Build();

        var mediaTypeResult = await GetRequiredService<IMediaTypeService>().CreateAsync(mediaType, Constants.Security.SuperUserKey);
        Assert.That(mediaTypeResult.Success, Is.True, $"Creating the media type failed: {mediaTypeResult.Result}");

        _contentKey = CreatePublishedContent(contentType, content =>
        {
            content.SetValue(NewKindAlias, StoredValue((English, "Hello"), (Dutch, "Hallo")));
            content.SetValue(UpgradedKindAlias, StoredValue((English, "Legacy EN")));
        });

        _mediaKey = CreateMedia(mediaType, media => media.SetValue(AltTextAlias, StoredValue((Dutch, "Alt NL"))));
    }

    [TearDown]
    public void ResetVariationContext() => VariationContextAccessor.VariationContext = null;

    [TestCase(English, "Hello")]
    [TestCase(Dutch, "Hallo")]
    [TestCase(French, "")]
    public async Task New_Kind_Returns_Text_Per_Culture(string culture, string expected)
    {
        var content = await GetPublishedContent();

        SetCulture(culture);

        Assert.That(content.GetProperty(NewKindAlias)!.GetValue(), Is.EqualTo(expected));
    }

    [TestCase(English, "Legacy EN")]
    [TestCase(Dutch, "")]
    [TestCase(French, "")]
    public async Task Upgraded_Kind_Returns_Text_Per_Culture(string culture, string expected)
    {
        var content = await GetPublishedContent();

        SetCulture(culture);

        Assert.That(content.GetProperty(UpgradedKindAlias)!.GetValue(), Is.EqualTo(expected));
    }

    [TestCase(UpgradedKindAlias, Dutch)]
    [TestCase(NewKindAlias, French)]
    public async Task HasValue_False_For_Culture_Without_Text(string alias, string culture)
    {
        var content = await GetPublishedContent();

        SetCulture(English);
        var englishHasValue = content.GetProperty(alias)!.HasValue();

        SetCulture(culture);
        var hasValue = content.GetProperty(alias)!.HasValue();

        Assert.Multiple(() =>
        {
            Assert.That(englishHasValue, Is.True, $"{alias} under {English}");
            Assert.That(hasValue, Is.False, $"{alias} under {culture}");
        });
    }

    // Review Focus 2: one published item read under two cultures in one process.
    [Test]
    public async Task Same_Item_Read_In_Two_Cultures_In_Sequence()
    {
        var content = await GetPublishedContent();
        var property = content.GetProperty(NewKindAlias)!;
        var reads = new List<(object? Value, bool HasValue)>();

        foreach (var culture in new[] { English, Dutch, English })
        {
            SetCulture(culture);
            reads.Add((property.GetValue(), property.HasValue()));
        }

        Assert.Multiple(() =>
        {
            Assert.That(reads.Select(read => read.Value).ToArray(), Is.EqualTo(new[] { "Hello", "Hallo", "Hello" }));
            Assert.That(reads.Select(read => read.HasValue).ToArray(), Is.All.True);
        });
    }

    [Test]
    public async Task Media_Alt_Text_Per_Culture()
    {
        var media = await GetRequiredService<IPublishedMediaCache>().GetByIdAsync(_mediaKey);
        Assert.That(media, Is.Not.Null, "The media item is not in the published media cache.");
        var property = media!.GetProperty(AltTextAlias)!;

        SetCulture(Dutch);
        var dutch = (property.GetValue(), property.HasValue());

        SetCulture(English);
        var english = (property.GetValue(), property.HasValue());

        Assert.Multiple(() =>
        {
            Assert.That(dutch, Is.EqualTo(((object?)"Alt NL", true)), Dutch);
            Assert.That(english, Is.EqualTo(((object?)string.Empty, false)), English);
        });
    }

    [Test]
    public async Task Configuration_Round_Trips()
    {
        var dataType = await GetRequiredService<IDataTypeService>().GetAsync(_newKindDataTypeKey);

        Assert.That(dataType, Is.Not.Null);
        Assert.Multiple(() =>
        {
            Assert.That(dataType!.EditorAlias, Is.EqualTo(PlainJsonAlias));
            Assert.That(dataType.EditorUiAlias, Is.EqualTo(PackageAlias));
            Assert.That(dataType.ConfigurationData["isMandatoryLanguageRequired"], Is.EqualTo(true));
            Assert.That(dataType.ConfigurationData["useTextArea"], Is.EqualTo(true));
        });
    }

    [TestCase(NewKindAlias, English, "Hello")]
    [TestCase(NewKindAlias, Dutch, "Hallo")]
    [TestCase(UpgradedKindAlias, English, "Legacy EN")]
    public async Task DeliveryApi_Text_For_Culture(string alias, string culture, string expected)
    {
        var content = await GetPublishedContent();

        SetCulture(culture);
        var value = GetRequiredService<IApiPropertyRenderer>().GetPropertyValue(content.GetProperty(alias)!, false);

        Assert.That(value, Is.EqualTo(expected));
    }

    [TestCase(UpgradedKindAlias, Dutch)]
    [TestCase(NewKindAlias, French)]
    public async Task DeliveryApi_Null_For_Culture_Without_Text(string alias, string culture)
    {
        var content = await GetPublishedContent();

        SetCulture(culture);
        var value = GetRequiredService<IApiPropertyRenderer>().GetPropertyValue(content.GetProperty(alias)!, false);

        Assert.That(value, Is.Null);
    }

    private static string StoredValue(params (string Culture, string Text)[] texts) =>
        JsonSerializer.Serialize(texts.Select(text => new { culture = text.Culture, text = text.Text }));

    private void SetCulture(string culture) => VariationContextAccessor.VariationContext = new VariationContext(culture);

    private async Task CreateLanguage(string isoCode, bool isMandatory)
    {
        var language = new LanguageBuilder()
            .WithCultureInfo(isoCode)
            .WithIsMandatory(isMandatory)
            .Build();

        var result = await GetRequiredService<ILanguageService>().CreateAsync(language, Constants.Security.SuperUserKey);
        Assert.That(result.Success, Is.True, $"Creating language {isoCode} failed: {result.Status}");
    }

    private async Task<IDataType> CreateDataType(string name, string editorAlias, Dictionary<string, object> configuration)
    {
        var editor = GetRequiredService<PropertyEditorCollection>()[editorAlias];
        Assert.That(editor, Is.Not.Null, $"The data editor {editorAlias} is not registered.");

        var dataType = new DataType(editor!, GetRequiredService<IConfigurationEditorJsonSerializer>())
        {
            Name = name,
            EditorUiAlias = PackageAlias,
            ConfigurationData = configuration,
        };

        var result = await GetRequiredService<IDataTypeService>().CreateAsync(dataType, Constants.Security.SuperUserKey);
        Assert.That(result.Success, Is.True, $"Creating data type {name} failed: {result.Status}");

        return result.Result;
    }

    private Guid CreatePublishedContent(IContentType contentType, Action<IContent> setValues)
    {
        var contentService = GetRequiredService<IContentService>();
        var content = new ContentBuilder()
            .WithContentType(contentType)
            .WithName("Multilanguage textbox test")
            .WithParentId(Constants.System.Root)
            .Build();
        setValues(content);

        var saved = contentService.Save(content);
        Assert.That(saved.Success, Is.True, $"Saving the content failed: {saved.Result}");

        var published = contentService.Publish(content, ["*"]);
        Assert.That(published.Success, Is.True, $"Publishing the content failed: {published.Result}");

        return content.Key;
    }

    private Guid CreateMedia(IMediaType mediaType, Action<IMedia> setValues)
    {
        var media = new MediaBuilder()
            .WithMediaType(mediaType)
            .WithName("Multilanguage textbox image")
            .Build();
        setValues(media);

        var saved = GetRequiredService<IMediaService>().Save(media);
        Assert.That(saved.Success, Is.True, $"Saving the media failed: {saved.Result}");

        return media.Key;
    }

    private async Task<IPublishedContent> GetPublishedContent()
    {
        var content = await GetRequiredService<IPublishedContentCache>().GetByIdAsync(_contentKey);
        Assert.That(content, Is.Not.Null, "The content is not in the published cache.");

        return content!;
    }
}
