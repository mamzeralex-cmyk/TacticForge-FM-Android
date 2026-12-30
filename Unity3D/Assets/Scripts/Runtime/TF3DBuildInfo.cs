namespace TacticForge.Unity3D
{
    /// <summary>
    /// Build provenance shown on the TF3D PERF HUD so the installed APK can
    /// be identified on device. CI overwrites ShortSha with the real commit
    /// short hash before the Unity build (see build-unity3d-apk.yml); the
    /// committed value is only a local-development placeholder.
    /// </summary>
    public static class TF3DBuildInfo
    {
        public const string ShortSha = "localdev";
    }
}
