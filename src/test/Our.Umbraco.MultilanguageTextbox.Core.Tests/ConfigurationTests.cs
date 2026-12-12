using Moq;
using Umbraco.Cms.Core.IO;
using Umbraco.Cms.Infrastructure.Serialization;

namespace Our.Umbraco.MultilanguageTextbox.Core.Tests;

[TestFixture]
public class ConfigurationTests
{
    [Test]
    public void Configuration_Defaults_Are_False()
    {
        var configuration = new MultiLanguageTextboxConfiguration();

        Assert.Multiple(() =>
        {
            Assert.That(configuration.IsMandatoryLanguageRequired, Is.False);
            Assert.That(configuration.UseTextArea, Is.False);
        });
    }

    [Test]
    public void ConfigurationEditor_Maps_Both_Keys()
    {
        var editor = new MultiLanguageTextboxConfigurationEditor(Mock.Of<IIOHelper>());
        var serializer = new SystemTextConfigurationEditorJsonSerializer(new DefaultJsonSerializerEncoderFactory());

        var result = editor.ToConfigurationObject(
            new Dictionary<string, object> { ["isMandatoryLanguageRequired"] = true, ["useTextArea"] = true },
            serializer);

        Assert.That(result, Is.TypeOf<MultiLanguageTextboxConfiguration>());
        var configuration = (MultiLanguageTextboxConfiguration)result!;
        Assert.Multiple(() =>
        {
            Assert.That(configuration.IsMandatoryLanguageRequired, Is.True);
            Assert.That(configuration.UseTextArea, Is.True);
        });
    }
}
