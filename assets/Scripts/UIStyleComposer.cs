// 代码说明：UI 样式组合器：运行时统一部分 UI 的视觉风格。
// 所在路径：Assets\Scripts\UIStyleComposer.cs

using System;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// 运行时 UI 主题兜底器。它根据对象名和文本内容统一字体、字号、描边、阴影和面板底色，
/// 主要用于保证菜单、暂停、胜利/失败界面在不同场景组合下仍保持一致风格。
/// </summary>
[DisallowMultipleComponent]
[RequireComponent(typeof(Canvas))]
public class UIStyleComposer : MonoBehaviour
{
    [Header("字体组合")]
    [SerializeField] private Font titleFont;
    [SerializeField] private Font bodyFont;

    [Header("文字颜色")]
    [SerializeField] private Color titleTextColor = new Color(1f, 0.9216f, 0.0157f, 1f);
    [SerializeField] private Color bodyTextColor = new Color(0.961f, 0.949f, 0.882f, 1f);
    [SerializeField] private Color mutedTextColor = new Color(0.72f, 0.82f, 0.9f, 1f);
    [SerializeField] private Color dangerTextColor = new Color(1f, 0.43f, 0.35f, 1f);

    [Header("面板颜色")]
    [SerializeField] private Color panelMaskColor = new Color(0.07f, 0.10f, 0.20f, 0.82f);
    [SerializeField] private Color panelBorderColor = new Color(0.35f, 0.78f, 1f, 0.95f);

    [Header("字号设置")]
    [SerializeField] private int titleFontSize = 72;
    [SerializeField] private int subtitleFontSize = 36;
    [SerializeField] private int bodyFontSize = 34;
    [SerializeField] private int buttonFontSize = 34;

    private readonly string[] _titleKeyWords =
    {
        "Title",
        "Game Over",
        "VICTORY",
        "PAUSED",
        "SLASH SLASH"
    };

    private readonly string[] _panelKeyWords =
    {
        "Game Over Panel",
        "Victory Panel",
        "Pause Panel",
        "Settings Panel",
        "HowToPlay Panel"
    };

    private void Awake()
    {
        ApplyUITheme();
    }

    private void OnTransformChildrenChanged()
    {
        // 部分面板会在运行时创建或重新挂载子对象，子节点变化后重新应用主题。
        ApplyUITheme();
    }

    /// <summary>
    /// 统一应用运行时 UI 主题。
    /// 这个脚本用于修复合并项目后不同 prefab 风格不一致的问题：
    /// 文本、按钮、面板会按名字和内容分类后套用统一字体大小、颜色和背景。
    /// </summary>
    public void ApplyUITheme()
    {
        // 场景中的菜单和终局 UI 可能由不同 Prefab 组合而成，这里统一补齐字体、描边和面板底色。
        ApplyTextStyles();
        ApplyPanelStyles();
    }

    /// <summary>
    /// 遍历场景内所有 Text 并按用途套样式。
    /// 分类依据主要是对象名和文本内容，因此不会依赖具体层级，
    /// 适合处理运行时创建或不同 prefab 来源的 UI 元素。
    /// </summary>
    private void ApplyTextStyles()
    {
        var texts = GetComponentsInChildren<Text>(true);

        foreach (var text in texts)
        {
            if (text == null)
                continue;

            var textName = text.gameObject.name;
            var content = (text.text ?? string.Empty).ToUpperInvariant();

            if (textName == "Score Text")
            {
                ApplyScoreTextStyle(text);
                continue;
            }

            // 通过对象名和现有英文文案识别用途，避免依赖额外组件或手动逐项配置。
            var isTitle = IsTitle(textName, content);
            var isButton = IsButton(textName, content);
            var isMuted = IsMuted(textName);
            var isDanger = IsDanger(content);

            text.font = PickFont(isTitle ? titleFont : bodyFont);
            text.fontSize = ResolveSize(textName, content, isTitle, isButton);
            text.color = ResolveColor(isTitle, isMuted, isDanger);
            text.alignment = TextAnchor.MiddleCenter;
            text.supportRichText = true;
            text.raycastTarget = false;

            AddOutlineIfMissing(text);
            AddShadowIfMissing(text);
        }
    }

    private void ApplyScoreTextStyle(Text text)
    {
        text.font = PickFont(bodyFont);
        text.fontSize = 34;
        text.color = bodyTextColor;
        text.alignment = TextAnchor.UpperLeft;
        text.supportRichText = true;
        text.horizontalOverflow = HorizontalWrapMode.Overflow;
        text.verticalOverflow = VerticalWrapMode.Truncate;
        text.raycastTarget = false;

        AddOutlineIfMissing(text);
        AddShadowIfMissing(text);
    }

    /// <summary>
    /// 给结算、暂停、设置等面板补齐统一背景。
    /// 如果面板没有 Image，会按需添加；如果已有 Image，则只调整颜色，
    /// 避免破坏原本按钮/文本的层级结构。
    /// </summary>
    private void ApplyPanelStyles()
    {
        var images = GetComponentsInChildren<Image>(true);

        foreach (var image in images)
        {
            if (image == null)
                continue;

            var name = image.gameObject.name;

            if (IsPanel(name) && image.GetComponentInParent<Canvas>() == this.GetComponent<Canvas>())
            {
                // 只处理当前 Canvas 下的指定面板，避免影响嵌套 Canvas 或其他插件 UI。
                image.color = panelMaskColor;

                var outline = image.GetComponent<Outline>();
                if (outline == null)
                    outline = image.gameObject.AddComponent<Outline>();

                if (outline != null)
                {
                    outline.effectColor = panelBorderColor;
                    outline.effectDistance = new Vector2(2f, 2f);
                }
            }
        }
    }

    private bool IsTitle(string name, string content)
    {
        // 这些关键字是场景对象名或现有 UI 文本，不做本地化，避免破坏运行时样式匹配。
        foreach (var keyword in _titleKeyWords)
        {
            if (name.Contains(keyword, StringComparison.Ordinal) || content.Contains(keyword.ToUpperInvariant(), StringComparison.Ordinal))
                return true;
        }

        return false;
    }

    private bool IsButton(string name, string content)
    {
        return name.Contains("Button", StringComparison.Ordinal)
            || content is "START GAME" or "QUICK START" or "NEW GAME" or "RESTART" or "MENU" or "CONTINUE" or "QUIT" or "CLOSE";
    }

    private bool IsMuted(string name)
    {
        return name.Contains("Label", StringComparison.Ordinal)
            || name.Contains("Panel", StringComparison.Ordinal)
            || name.Contains("Volume", StringComparison.Ordinal);
    }

    private bool IsDanger(string content)
    {
        return content.Contains("GAME OVER", StringComparison.Ordinal) || content.Contains("VICTORY", StringComparison.Ordinal);
    }

    private bool IsPanel(string name)
    {
        foreach (var panel in _panelKeyWords)
        {
            if (name == panel)
                return true;
        }

        return false;
    }

    /// <summary>
    /// 根据 UI 语义决定字号。
    /// 标题优先放大，按钮保持易点击的中等字号，分数/波次等 HUD 文本再按名称单独处理，
    /// 这样不需要给每个 Text 手工配置不同样式。
    /// </summary>
    private int ResolveSize(string name, string content, bool isTitle, bool isButton)
    {
        // 字号规则按用途分层：标题最大，按钮次之，普通说明文字使用 bodyFontSize。
        if (isTitle)
            return titleFontSize;

        if (content is "START GAME" or "HOW TO PLAY" or "QUIT" or "CLOSE" or "RESTART" or "MENU" or "CONTINUE")
            return buttonFontSize;

        if (isButton)
            return buttonFontSize;

        if (name.Contains("Subtitle", StringComparison.Ordinal) || content.Contains("2D TOP-DOWN SHOOTER") )
            return subtitleFontSize;

        return bodyFontSize;
    }

    private Font PickFont(Font preferred)
    {
        return preferred != null ? preferred : Resources.GetBuiltinResource<Font>("Arial.ttf");
    }

    private Color ResolveColor(bool isTitle, bool isMuted, bool isDanger)
    {
        if (isDanger)
            return dangerTextColor;

        if (isTitle)
            return titleTextColor;

        return isMuted ? mutedTextColor : bodyTextColor;
    }

    private void AddOutlineIfMissing(Text text)
    {
        // 只在缺少效果时添加组件，避免反复进入场景时堆叠多个 Outline。
        var outline = text.GetComponent<Outline>();
        if (outline == null)
        {
            outline = text.gameObject.AddComponent<Outline>();
        }

        outline.effectColor = new Color(0f, 0f, 0f, 0.55f);
        outline.effectDistance = new Vector2(2f, -2f);
    }

    private void AddShadowIfMissing(Text text)
    {
        var shadow = text.GetComponent<Shadow>();
        if (shadow == null)
        {
            shadow = text.gameObject.AddComponent<Shadow>();
        }

        shadow.effectColor = new Color(0f, 0f, 0f, 0.4f);
        shadow.effectDistance = new Vector2(1.5f, -1.5f);
    }
}
