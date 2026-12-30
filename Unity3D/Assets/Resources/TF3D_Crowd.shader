Shader "TacticForge/CrowdUnlit"
{
    Properties
    {
        _CheerAmount ("Crowd Cheer", Range(0, 1)) = 0.16
    }

    SubShader
    {
        Tags { "RenderType" = "Opaque" "Queue" = "Geometry" }
        LOD 100

        Pass
        {
            Cull Off
            ZWrite On
            Blend Off

            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            float _CheerAmount;

            struct appdata
            {
                float4 vertex : POSITION;
                fixed4 color : COLOR;
                float2 crowdData : TEXCOORD1;
            };

            struct v2f
            {
                float4 position : SV_POSITION;
                fixed4 color : COLOR;
            };

            v2f vert(appdata input)
            {
                v2f output;
                float bob = sin(_Time.y * 1.65 + input.crowdData.x) *
                    (0.004 + _CheerAmount * 0.035) * input.crowdData.y;
                input.vertex.y += bob;
                output.position = UnityObjectToClipPos(input.vertex);
                output.color = input.color;
                return output;
            }

            fixed4 frag(v2f input) : SV_Target
            {
                return input.color;
            }
            ENDCG
        }
    }

    Fallback Off
}
