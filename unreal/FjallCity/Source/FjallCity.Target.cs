using UnrealBuildTool;

public class FjallCityTarget : TargetRules
{
    public FjallCityTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("FjallCity");
    }
}
