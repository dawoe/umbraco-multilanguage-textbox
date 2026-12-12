using System.Text.Json;
using Microsoft.Extensions.Logging;
using Moq;
using Umbraco.Cms.Core.Models.PublishedContent;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Infrastructure.Serialization;

namespace Our.Umbraco.MultilanguageTextbox.Core.Tests;

[TestFixture]
public class MultiLanguageTextboxValueConverterTests
{
    private const string Alias = "Our.Umbraco.MultilanguageTextbox";
    private const string Value = "[{\"culture\":\"en-US\",\"text\":\"Hello\"},{\"culture\":\"nl-NL\",\"text\":\"Hallo\"}]";

    private Mock<ILogger<MultiLanguageTextboxValueConverter>> _logger = null!;

    [SetUp]
    public void SetUp() => _logger = new Mock<ILogger<MultiLanguageTextboxValueConverter>>();

    [Test]
    public void IsConverter_True_For_Ui_Alias_Only()
    {
        var converter = CreateConverter("nl-NL");
        Assert.Multiple(() =>
        {
            Assert.That(converter.IsConverter(CreatePropertyType()), Is.True);
            Assert.That(converter.IsConverter(CreatePropertyType("Umbraco.TextBox")), Is.False);
        });
    }

    [Test]
    public void IsConverter_True_For_Upgraded_Data_Type() =>
        Assert.That(CreateConverter("nl-NL").IsConverter(CreatePropertyType(Alias, Alias)), Is.True);

    [Test]
    public void PropertyValueType_Is_String() =>
        Assert.That(CreateConverter("nl-NL").GetPropertyValueType(CreatePropertyType()), Is.EqualTo(typeof(string)));

    // The converted text depends on the viewed culture while the property is invariant: never cache it.
    [Test]
    public void PropertyCacheLevel_Is_None() =>
        Assert.That(CreateConverter("nl-NL").GetPropertyCacheLevel(CreatePropertyType()), Is.EqualTo(PropertyCacheLevel.None));

    [TestCase("nl-NL", "Hallo")]
    [TestCase("en-US", "Hello")]
    public void Returns_Text_Of_Current_Culture(string culture, string expected) =>
        Assert.That(Convert(CreateConverter(culture), Value), Is.EqualTo(expected));

    [Test]
    public void Culture_Is_Matched_Case_Insensitively() =>
        Assert.That(
            Convert(CreateConverter("nl-NL"), "[{\"culture\":\"nl-nl\",\"text\":\"Hallo\"}]"),
            Is.EqualTo("Hallo"));

    [Test]
    public void Missing_Culture_Entry_Is_Empty_String() =>
        Assert.That(Convert(CreateConverter("fr-BE"), Value), Is.EqualTo(string.Empty));

    [Test]
    public void Null_Text_Is_Empty_String() =>
        Assert.That(
            Convert(CreateConverter("nl-NL"), "[{\"culture\":\"nl-NL\",\"text\":null}]"),
            Is.EqualTo(string.Empty));

    [TestCase(null)]
    [TestCase("")]
    [TestCase("  ")]
    [TestCase("[]")]
    public void Empty_Sources_Are_Empty_String(string? source) =>
        Assert.That(Convert(CreateConverter("nl-NL"), source), Is.EqualTo(string.Empty));

    [Test]
    public void Invalid_Json_Is_Empty_String_And_Logs_Warning()
    {
        var result = Convert(CreateConverter("nl-NL"), "[{");

        Assert.That(result, Is.EqualTo(string.Empty));
        _logger.Verify(
            x => x.Log(
                LogLevel.Warning,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((state, _) => state != null && state.ToString()!.Contains("altText")),
                It.IsAny<Exception?>(),
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }

    [Test]
    public void Non_Json_Text_Is_Empty_String() =>
        Assert.That(Convert(CreateConverter("nl-NL"), "hello"), Is.EqualTo(string.Empty));

    [TestCase(null)]
    [TestCase("")]
    [TestCase("  ")]
    [TestCase("[]")]
    [TestCase(" [ ] ")]
    public void IsValue_False_For_Empty_Sources(string? source) =>
        Assert.That(CreateConverter("nl-NL").IsValue(source, PropertyValueLevel.Source), Is.False);

    [Test]
    public void IsValue_False_For_Invalid_Json() =>
        Assert.That(CreateConverter("nl-NL").IsValue("[{", PropertyValueLevel.Source), Is.False);

    [Test]
    public void IsValue_False_When_Current_Culture_Missing() =>
        Assert.That(CreateConverter("fr-BE").IsValue(Value, PropertyValueLevel.Source), Is.False);

    [Test]
    public void IsValue_False_For_Whitespace_Text_Of_Current_Culture() =>
        Assert.That(
            CreateConverter("nl-NL").IsValue("[{\"culture\":\"nl-NL\",\"text\":\"  \"}]", PropertyValueLevel.Source),
            Is.False);

    [Test]
    public void IsValue_True_For_Text_Of_Current_Culture() =>
        Assert.That(CreateConverter("nl-NL").IsValue(Value, PropertyValueLevel.Source), Is.True);

    [Test]
    public void IsValue_Matches_Culture_Case_Insensitively() =>
        Assert.That(
            CreateConverter("nl-NL").IsValue("[{\"culture\":\"nl-nl\",\"text\":\"Hallo\"}]", PropertyValueLevel.Source),
            Is.True);

    [Test]
    public void V13_Shaped_Value_Empty_Culture_Has_No_Value()
    {
        const string v13 = "[{\"culture\":\"en-US\",\"text\":\"Hello\"},{\"culture\":\"nl-NL\",\"text\":\"\"}]";
        var converter = CreateConverter("nl-NL");

        Assert.Multiple(() =>
        {
            Assert.That(converter.IsValue(v13, PropertyValueLevel.Source), Is.False);
            Assert.That(Convert(converter, v13), Is.EqualTo(string.Empty));
        });
    }

    [Test]
    public void MultiLanguageTextboxData_Serializes_Culture_And_Text()
    {
        var json = JsonSerializer.Serialize(new MultiLanguageTextboxData { Culture = "nl-NL", Text = "Hallo" });

        Assert.That(json, Is.EqualTo("{\"culture\":\"nl-NL\",\"text\":\"Hallo\"}"));
    }

    private static IPublishedPropertyType CreatePropertyType(string editorUiAlias = Alias, string editorAlias = "Umbraco.Plain.Json")
    {
        var propertyType = new Mock<IPublishedPropertyType>();
        propertyType.SetupGet(x => x.EditorAlias).Returns(editorAlias);
        propertyType.SetupGet(x => x.EditorUiAlias).Returns(editorUiAlias);
        propertyType.SetupGet(x => x.Alias).Returns("altText");
        return propertyType.Object;
    }

    private static string? Convert(MultiLanguageTextboxValueConverter converter, string? source)
    {
        var propertyType = CreatePropertyType();
        var owner = Mock.Of<IPublishedElement>();
        var inter = converter.ConvertSourceToIntermediate(owner, propertyType, source, false);
        return converter.ConvertIntermediateToObject(owner, propertyType, PropertyCacheLevel.Element, inter, false) as string;
    }

    private MultiLanguageTextboxValueConverter CreateConverter(string culture)
    {
        var accessor = new Mock<IVariationContextAccessor>();
        accessor.SetupProperty(x => x.VariationContext, new VariationContext(culture));
        return new MultiLanguageTextboxValueConverter(
            accessor.Object,
            new SystemTextJsonSerializer(new DefaultJsonSerializerEncoderFactory()),
            _logger.Object);
    }
}
