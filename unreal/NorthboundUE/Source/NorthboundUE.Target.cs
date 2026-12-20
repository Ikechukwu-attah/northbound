using UnrealBuildTool;
using System.Collections.Generic;
public class NorthboundUETarget : TargetRules
{
    public NorthboundUETarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("NorthboundUE");
    }
}
