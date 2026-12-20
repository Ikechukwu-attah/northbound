using UnrealBuildTool;
using System.Collections.Generic;
public class NorthboundUEEditorTarget : TargetRules
{
    public NorthboundUEEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("NorthboundUE");
    }
}
