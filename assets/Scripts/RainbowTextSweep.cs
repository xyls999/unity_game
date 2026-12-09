// 代码说明：彩虹文字效果：为 UI 文本提供颜色扫光表现。
// 所在路径：Assets\Scripts\RainbowTextSweep.cs

using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// UGUI Text 的顶点颜色特效。用于胜利标题等重点文字，在不改文本内容和材质的前提下
/// 按横向位置给每个顶点分配调色板颜色，形成像素化扫光。
/// </summary>
[ExecuteAlways]
[DisallowMultipleComponent]
[RequireComponent(typeof(Text))]
public class RainbowTextSweep : BaseMeshEffect
{
    // scrollSpeed 控制扫光位移速度，cycleWidth 控制一个颜色循环覆盖的 UI 宽度。
    [SerializeField] private float scrollSpeed = 0.42f;
    [SerializeField] private float cycleWidth = 260f;
    [SerializeField] private int pixelColumns = 18;
    [SerializeField] private Color[] sweepPalette;

    protected override void Awake()
    {
        base.Awake();
        EnsurePalette();
    }

    protected override void OnEnable()
    {
        base.OnEnable();
        EnsurePalette();
        graphic?.SetVerticesDirty();
    }

    private void OnValidate()
    {
        EnsurePalette();
        graphic?.SetVerticesDirty();
    }

    private void Update()
    {
        if (!isActiveAndEnabled || graphic == null)
            return;

        graphic.SetVerticesDirty();
    }

    public override void ModifyMesh(VertexHelper vh)
    {
        if (!IsActive() || vh.currentVertCount == 0)
            return;

        EnsurePalette();

        // 直接改写 UI 顶点颜色，不改 Text 文本内容；unscaledTime 可让胜利界面暂停时仍然扫光。
        // pixelColumns 把渐变离散成色块，和像素风 UI 更一致。
        UIVertex vertex = default;
        float width = Mathf.Max(1f, cycleWidth);
        float offset = Time.unscaledTime * scrollSpeed;
        int columns = Mathf.Max(4, pixelColumns);

        for (int i = 0; i < vh.currentVertCount; i++)
        {
            vh.PopulateUIVertex(ref vertex, i);

            float normalizedX = Mathf.Repeat((vertex.position.x / width) + 0.5f + offset, 1f);
            float steppedX = Mathf.Floor(normalizedX * columns) / Mathf.Max(1, columns - 1);
            Color baseColor = vertex.color;
            int paletteIndex = Mathf.Clamp(Mathf.RoundToInt(steppedX * (sweepPalette.Length - 1)), 0, sweepPalette.Length - 1);
            Color stripe = sweepPalette[paletteIndex];
            stripe.a = baseColor.a;
            vertex.color = stripe;

            vh.SetUIVertex(vertex, i);
        }
    }

    private void EnsurePalette()
    {
        // 未配置调色板时使用默认暖色到冷色的扫光序列，避免空数组导致顶点取色失败。
        if (sweepPalette != null && sweepPalette.Length >= 2)
            return;

        sweepPalette = CreateDefaultPalette();
    }

    private Color[] CreateDefaultPalette()
    {
        return new[]
        {
            new Color(1f, 0.56f, 0.30f),
            new Color(1f, 0.83f, 0.29f),
            new Color(0.65f, 0.95f, 0.45f),
            new Color(0.36f, 0.86f, 1f)
        };
    }
}
