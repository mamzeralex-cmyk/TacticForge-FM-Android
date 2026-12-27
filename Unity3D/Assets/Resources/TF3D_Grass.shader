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

            fixed4 frag(v2f input) : SV_Target
            {(v2f input) : SV_Target
            {
                // Twelve broad, stable mowing bands across the 105m pitch.
                float bandIndex = floor((input.worldPos.z + 52.5) /
                                        max(_BandLength, 1.0));
                float bandParity = fmod(abs(bandIndex), 2.0);
                float mowing = lerp(1.0 - _StripeStrength,
                                    1.0 + _StripeStrength, bandParity);

                // Mobile path: broad mowing bands only. Avoid per-pixel hash,
                // nested sine and value-noise work on GLES3 fragment processors.
                float turfVariation = 1.0;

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
