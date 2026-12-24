Shader "TacticForge/Grass"
{
    Properties
    {
        [MainColor] _Color ("Grass Base Color", Color) = (0.065, 0.37, 0.145, 1)
        _BandLength ("Mowing Band Length", Range(5, 12)) = 8.75
        _StripeStrength ("Mowing Contrast", Range(0, 0.18)) = 0.075
        _GrainStrength ("Turf Grain", Range(0, 0.25)) = 0.14
        _Smoothness ("Turf Smoothness", Range(0, 1)) = 0.08
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" }
        LOD 200

        CGPROGRAM
        #pragma surface surf Standard fullforwardshadows
        #pragma target 3.0

        fixed4 _Color;
        half _BandLength;
        half _StripeStrength;
        half _GrainStrength;
        half _Smoothness;

        struct Input
        {
            float3 worldPos;
        };

        float hash21(float2 point)
        {
            point = frac(point * float2(123.34, 456.21));
            point += dot(point, point + 45.32);
            return frac(point.x * point.y);
        }

        float valueNoise(float2 point)
        {
            float2 cell = floor(point);
            float2 local = frac(point);
            local = local * local * (3.0 - 2.0 * local);

            float a = hash21(cell);
            float b = hash21(cell + float2(1.0, 0.0));
            float c = hash21(cell + float2(0.0, 1.0));
            float d = hash21(cell + float2(1.0, 1.0));

            return lerp(lerp(a, b, local.x), lerp(c, d, local.x), local.y);
        }

        void surf(Input input, inout SurfaceOutputStandard output)
        {
            // Twelve broad alternating mowing bands run across the regulation pitch.
            float bandIndex = floor((input.worldPos.z + 52.5) / max(_BandLength, 1.0));
            float bandParity = fmod(abs(bandIndex), 2.0);
            float mowing = lerp(1.0 - _StripeStrength,
                                1.0 + _StripeStrength, bandParity);

            // Low-amplitude world-space grain breaks up the flat green surface without
            // adding texture memory, extra meshes or additional draw calls.
            float grain = valueNoise(input.worldPos.xz * 2.7);
            float fineBlade = sin(input.worldPos.x * 39.0 +
                                  sin(input.worldPos.z * 2.8) * 2.2) * 0.007;
            float turfVariation = 1.0 + (grain - 0.5) * _GrainStrength + fineBlade;

            output.Albedo = _Color.rgb * mowing * turfVariation;
            output.Metallic = 0.0;
            output.Smoothness = _Smoothness;
            output.Alpha = _Color.a;
        }
        ENDCG
    }

    Fallback "Diffuse"
}
