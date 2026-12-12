using System.Reflection;
using Umbraco.Cms.Core.PropertyEditors;

namespace Our.Umbraco.MultilanguageTextbox.Core.Tests;

[TestFixture]
public class DataEditorTests
{
    [Test]
    public void PropertyEditorAlias_Is_Package_Alias() =>
        Assert.That(Constants.PropertyEditorAlias, Is.EqualTo("Our.Umbraco.MultilanguageTextbox"));

    [Test]
    public void DataEditor_Attribute_Has_Alias_And_Json_ValueType()
    {
        var attribute = typeof(MultiLanguageTextboxDataEditor).GetCustomAttribute<DataEditorAttribute>();

        Assert.That(attribute, Is.Not.Null);
        Assert.Multiple(() =>
        {
            Assert.That(attribute!.Alias, Is.EqualTo("Our.Umbraco.MultilanguageTextbox"));
            Assert.That(attribute.ValueType, Is.EqualTo("JSON"));
        });
    }
}
