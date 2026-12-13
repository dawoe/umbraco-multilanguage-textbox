using Umbraco.Cms.Core;
using Umbraco.Cms.Core.DependencyInjection;
using Umbraco.Cms.Core.PropertyEditors;
using Umbraco.Cms.Core.Services;
using Umbraco.Cms.Tests.Common.Testing;
using Umbraco.Cms.Tests.Integration.Testing;

namespace Our.Umbraco.MultilanguageTextbox.Integration.Tests;

/// <summary>
/// Smoke tests that boot Umbraco on SQLite with the package in.
/// </summary>
/// <remarks>
/// <c>Boot = true</c> starts the real Umbraco runtime. By default the test base replaces the runtime with a mock.
/// </remarks>
[TestFixture]
[UmbracoTest(Database = UmbracoTestOptions.Database.NewSchemaPerTest, Boot = true)]
internal sealed class PackageBootTests : UmbracoIntegrationTest
{
    // UmbracoIntegrationTest does not run composers by itself; a real site does.
    protected override void CustomTestSetup(IUmbracoBuilder builder) => builder.AddComposers();

    [Test]
    public void Umbraco_Boots_With_Package()
    {
        var runtimeState = GetRequiredService<IRuntimeState>();
        var propertyEditors = GetRequiredService<PropertyEditorCollection>();

        Assert.Multiple(() =>
        {
            Assert.That(runtimeState.Level, Is.EqualTo(RuntimeLevel.Run));
            Assert.That(propertyEditors.Select(editor => editor.Alias), Does.Contain("Our.Umbraco.MultilanguageTextbox"));
        });
    }
}
