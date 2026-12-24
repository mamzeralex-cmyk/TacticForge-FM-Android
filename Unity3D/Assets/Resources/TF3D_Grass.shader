Shader "TacticForge/Grass"
{
    Properties
    {
        [MainColor] _Color ("Grass Base Color", Color) = (0.055, 0.31, 0.075, 1)
        _BandLength ("Mowing Band Length", Range(5, 12)) = 8.75
        _StripeStrength ("Mowing Contrast", Range(0, 0.20)) = 0.13
        _GrainStrength ("Turf Grain", Range(0, 0.30)) = 0.22
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" }
        LOD 100

        Pass
        {
            Cull Back
            ZWrite On

            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma target 3.0
            #include "UnityCG.cginc"

            fixed4 _Color;
            half _BandLength;
            half _StripeStrength;
            half _GrainStrength;

            struct appdata
            {
                float4 vertex : POSITION;
            };

            struct v2f
            {
                float4 position : SV_POSITION;
                float3 worldPos : TEXCOORD0;
            };

            v2f vert(appdata input)
            {
                v2f output;
                output.position = UnityObjectToClipPos(input.vertex);
                output.worldPos = mul(unity_ObjectToWorld, input.vertex).xyz;
                return output;
            }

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

            fixed4 frag(v2f input) : SV_Target
            {
                // Twelve broad, stable mowing bands across the 105m pitch.
                float bandIndex = floor((input.worldPos.z + 52.5) /
                                        max(_BandLength, 1.0));
                float bandParity = fmod(abs(bandIndex), 2.0);
                float mowing = lerp(1.0 - _StripeStrength,
                                    1.0 + _StripeStrength, bandParity);

                // Low-frequency variation and a fine blade ripple add life without
                // textures, extra meshes, lighting dependence or additional draw calls.
                float grain = valueNoise(input.worldPos.xz * 1.65);
                float fineBlade = sin(input.worldPos.x * 33.0 +
                                      sin(input.worldPos.z * 2.4) * 1.6) * 0.005;
                float turfVariation = 0.96 +
                    (grain - 0.5) * _GrainStrength * 0.32 + fineBlade;

                float centreLift = 0.98 +
                    0.02 * saturate(1.0 - abs(input.worldPos.x) / 34.0);
                float3 grassColor = _Color.rgb * mowing *
                                    turfVariation * centreLift;

                // Return the configured green directly. The previous Standard
                // surface shader washed the pitch out to white on the device.
                return fixed4(saturate(grassColor), _Color.a);
            }
            ENDCG
        }
    }

    Fallback "Unlit/Color"
}
