// 代码说明：UI 管理器：更新血量、分数、倒计时、胜利/失败和 HUD 布局。
// 所在路径：Assets\Scripts\UIManager.cs

using System.Collections;
using UnityEngine;
using UnityEngine.UI;
using UnityEngine.SceneManagement;

/// <summary>
/// 战斗 HUD 和终局面板的集中管理器。负责血量、波次、分数、连击、回合倒计时、
/// 失败/胜利面板生命周期，以及这些面板对输入和时间缩放的影响。
/// </summary>
public class UIManager : MonoBehaviour
{
    public Text waveText;
    public static UIManager instance;

    public Image[] hpImages;
    public Animator gameOverAnim;

    [Header("游戏状态")]
    // 终局状态由玩家死亡或 EnemyManager 胜利流程设置，其他脚本用它判断是否需要屏蔽输入。
    [HideInInspector] public bool isGameOver;
    [HideInInspector] public bool isVictory;

    [Header("分数与连击")]
    public Text scoreText;
    public Text comboText;
    [SerializeField] private float comboDisplayDuration = 1.5f;

    [Header("回合倒计时")]
    public Text roundCountdownText;
    [SerializeField] private int roundCountdownFontSizeOffset = 96;
    [SerializeField] private float roundCountdownFontScale = 1.45f;
    [SerializeField] private Color roundCountdownColor = new Color(1f, 0.89f, 0.17f, 1f);

    [Header("胜利界面")]
    public GameObject victoryPanel;
    public Text victoryScoreText;
    public Text victoryWaveText;

    [Header("失败界面")]
    public GameObject gameOverPanel;

    private Coroutine comboHideCoroutine;
    private Coroutine gameOverIntroCoroutine;
    private const string RoundCountdownObjectName = "Round Countdown Text";
    private Canvas cachedCanvas;
    private bool gameplayHudRaycastsPrepared;

    private void OnEnable()
    {
        // OnEnable 兜底设置 instance，适配场景对象被禁用再启用的情况。
        if (instance == null)
            instance = this;

        if (Application.isPlaying)
            ResetRuntimeState();
    }

    private void Awake()
    {
        // UIManager 不跨场景保留；如果场景里出现重复实例，保留当前实例以避免旧引用控制新面板。
        if (instance != null && instance != this)
        {
            Destroy(instance.gameObject);
        }

        instance = this;
        ResetRuntimeState();
        EnsureRoundCountdownText();
        EnsureGameplayHudLayout();
        EnsureGameplayHudRaycasts();
    }

    /// <summary>
    /// 重置 UI 运行时状态，避免重新开始或切换场景后残留旧的面板状态。
    /// </summary>
    /// <summary>
    /// 场景重新进入或重开时恢复 UI 运行态。
    /// 这里会关闭胜利/失败面板、清理倒计时和连击显示，并恢复 Time.timeScale，
    /// 防止上一次结算留下的暂停或遮挡影响新一局。
    /// </summary>
    public void ResetRuntimeState()
    {
        // 重开/重进场景时统一收起所有终局 UI，并恢复时间轴，避免上一局面板残留。
        Time.timeScale = 1f;
        isGameOver = false;
        isVictory = false;

        if (gameOverPanel != null)
        {
            gameOverPanel.SetActive(false);
            SetPanelRaycastState(gameOverPanel, false);
        }

        if (victoryPanel != null)
        {
            victoryPanel.SetActive(false);
            SetPanelRaycastState(victoryPanel, false);
        }

        if (comboText != null)
            comboText.gameObject.SetActive(false);

        if (gameOverAnim != null)
            gameOverAnim.enabled = false;

        if (roundCountdownText != null)
            roundCountdownText.gameObject.SetActive(false);

        if (gameOverIntroCoroutine != null)
        {
            StopCoroutine(gameOverIntroCoroutine);
            gameOverIntroCoroutine = null;
        }

    }

    private void SetPanelRaycastState(GameObject panel, bool canBlockInput)
    {
        if (panel == null)
            return;

        // 终局面板需要阻挡底层 HUD 和玩家输入，隐藏时则释放射线，避免不可见面板吞掉按钮点击。
        var canvasGroup = panel.GetComponent<CanvasGroup>();
        if (canvasGroup == null)
        {
            canvasGroup = panel.AddComponent<CanvasGroup>();
        }

        if (canvasGroup == null)
            return;

        canvasGroup.interactable = canBlockInput;
        canvasGroup.blocksRaycasts = canBlockInput;

        if (!canBlockInput)
            canvasGroup.alpha = 1f;
    }

    /// <summary>
    /// 判断当前 UI 是否应该阻挡玩家输入。
    /// 玩家攻击/射击会调用它，避免在暂停、失败、胜利或菜单面板打开时仍然触发战斗操作。
    /// </summary>
    public bool IsGameplayInputBlocked()
    {
        // 暂停、胜利和失败都属于全局输入锁定状态，玩家移动/攻击逻辑可统一查询这里。
        if (Time.timeScale <= 0f)
            return true;

        if (isGameOver || isVictory)
            return true;

        return false;
    }

    private void OnDestroy()
    {
        if (instance == this)
            instance = null;
    }

    private void Start()
    {
        if (instance == null)
            instance = this;

        EnsureGameplayHudLayout();
    }

    /// <summary>
    /// 刷新当前波次显示，让玩家知道已经进入第几轮战斗。
    /// </summary>
    public void UpdateWaveText(int _num)
    {
        if (waveText != null)
        {
            if (_num <= 9)
                waveText.text = "WAVE 0" + _num.ToString();
            else
                waveText.text = "WAVE " + _num.ToString();
        }
    }

    /// <summary>
    /// 根据玩家当前生命值刷新右上角心形血量显示。
    /// </summary>
    public void UpdateHp(int _hp)
    {
        if (hpImages == null) return;
        for (int i = 0; i < hpImages.Length; i++)
        {
            if (hpImages[i] == null) continue;
            if (i < _hp)
                hpImages[i].gameObject.SetActive(true);
            else
                hpImages[i].gameObject.SetActive(false);
        }
    }

    /// <summary>
    /// 进入失败结算流程。
    /// 失败面板不仅要播放动画，还要保证按钮可点击、HUD 不再吞输入，
    /// 并把时间冻结到结算态，避免敌人和投射物继续推进。
    /// </summary>
    public void GameOverAnimation()
    {
        // 失败界面使用 unscaled time 播放入场动画，因此先冻结玩法时间，再单独启用 UI 动画。
        Time.timeScale = 0;
        isGameOver = true;
        HideRoundCountdown();

        if (gameOverPanel != null)
        {
            gameOverPanel.SetActive(true);
            SetPanelRaycastState(gameOverPanel, true);
            gameOverPanel.transform.SetAsLastSibling();
        }

        if (gameOverAnim != null)
        {
            gameOverAnim.Rebind();
            gameOverAnim.Update(0f);
            gameOverAnim.enabled = false;
        }

        EnsureRestartButtonClickable();
        EnsureGameOverVisible();
        StartCoroutine(EnsureGameOverVisibleNextFrame());

        if (gameOverIntroCoroutine != null)
            StopCoroutine(gameOverIntroCoroutine);
        gameOverIntroCoroutine = StartCoroutine(PlayGameOverIntro());
    }

    private void EnsureRestartButtonClickable()
    {
        if (gameOverPanel == null)
            return;

        // GameOver 动画或样式脚本可能改过按钮透明度/射线状态，这里保证最终按钮一定可点。
        var restartButton = gameOverPanel.transform.Find("Restart Button")?.GetComponent<Button>();
        if (restartButton == null)
            return;

        restartButton.interactable = true;

        var image = restartButton.GetComponent<Image>();
        if (image != null)
        {
            image.raycastTarget = true;
            if (image.color.a <= 0.001f)
                image.color = new Color(0.09f, 0.14f, 0.23f, 0.92f);
            restartButton.targetGraphic = image;
            return;
        }

        var text = restartButton.GetComponent<Text>();
        if (text != null)
        {
            text.raycastTarget = true;
            restartButton.targetGraphic = text;
        }
    }

    private void EnsureGameOverVisible()
    {
        if (gameOverPanel == null)
            return;

        // 失败面板可能继承旧动画中的离屏坐标，显示前把关键元素拉回可视区域。
        var textRect = gameOverPanel.transform.Find("Game Over Text") as RectTransform;
        var buttonRect = gameOverPanel.transform.Find("Restart Button") as RectTransform;

        if (textRect != null && Mathf.Abs(textRect.anchoredPosition.y) > 350f)
        {
            textRect.anchoredPosition = new Vector2(textRect.anchoredPosition.x, 191f);
        }

        if (buttonRect != null && Mathf.Abs(buttonRect.anchoredPosition.y) > 350f)
        {
            buttonRect.anchoredPosition = new Vector2(buttonRect.anchoredPosition.x, -92f);
        }
    }

    private IEnumerator EnsureGameOverVisibleNextFrame()
    {
        yield return null;

        EnsureGameOverVisible();
    }

    private IEnumerator PlayGameOverIntro()
    {
        if (gameOverPanel == null)
            yield break;

        var panelGroup = gameOverPanel.GetComponent<CanvasGroup>();
        if (panelGroup == null)
            panelGroup = gameOverPanel.AddComponent<CanvasGroup>();

        var textRect = gameOverPanel.transform.Find("Game Over Text") as RectTransform;
        var buttonRect = gameOverPanel.transform.Find("Restart Button") as RectTransform;

        var textTarget = textRect != null ? textRect.anchoredPosition : Vector2.zero;
        var buttonTarget = buttonRect != null ? buttonRect.anchoredPosition : Vector2.zero;

        if (textRect != null)
            textRect.anchoredPosition = textTarget + new Vector2(0f, 18f);
        if (buttonRect != null)
            buttonRect.anchoredPosition = buttonTarget + new Vector2(0f, 18f);

        panelGroup.alpha = 0f;

        // 面板在暂停时间轴中淡入，保证死亡瞬间的 UI 反馈不会被 Time.timeScale 影响。
        const float duration = 0.16f;
        float elapsed = 0f;

        while (elapsed < duration)
        {
            elapsed += Time.unscaledDeltaTime;
            float t = Mathf.Clamp01(elapsed / duration);
            float eased = 1f - Mathf.Pow(1f - t, 3f);

            panelGroup.alpha = eased;

            if (textRect != null)
                textRect.anchoredPosition = Vector2.LerpUnclamped(textTarget + new Vector2(0f, 18f), textTarget, eased);
            if (buttonRect != null)
                buttonRect.anchoredPosition = Vector2.LerpUnclamped(buttonTarget + new Vector2(0f, 18f), buttonTarget, eased);

            yield return null;
        }

        panelGroup.alpha = 1f;
        if (textRect != null)
            textRect.anchoredPosition = textTarget;
        if (buttonRect != null)
            buttonRect.anchoredPosition = buttonTarget;

        gameOverIntroCoroutine = null;
    }

    /// <summary>
    /// 显示波次切换或开局倒计时，暂停期间也能给玩家明确反馈。
    /// </summary>
    /// <summary>
    /// 显示波次倒计时。
    /// 倒计时文本可能在旧场景中没有手工挂引用，因此这里会懒加载/创建并统一套样式，
    /// 让 EnemyManager 可以只关心数字，不关心 UI 结构是否完整。
    /// </summary>
    public void ShowRoundCountdown(int remainingSeconds)
    {
        var countdownText = EnsureRoundCountdownText();
        if (countdownText == null) return;

        ApplyRoundCountdownStyle(countdownText);
        countdownText.text = remainingSeconds > 0 ? remainingSeconds.ToString() : "0";
        countdownText.gameObject.SetActive(true);
    }

    public void HideRoundCountdown()
    {
        // 倒计时只隐藏对象，不清空文本；下次 ShowRoundCountdown 会覆盖剩余秒数。
        if (roundCountdownText != null)
            roundCountdownText.gameObject.SetActive(false);
    }

    public void RefreshRoundCountdownAppearance()
    {
        if (roundCountdownText == null)
            return;

        // 暂停恢复后重新应用样式，避免 UIStyleComposer 或布局刷新改掉字体/颜色。
        ApplyRoundCountdownStyle(roundCountdownText);
        roundCountdownText.SetAllDirty();
    }

    private Text EnsureRoundCountdownText()
    {
        if (roundCountdownText != null)
        {
            ApplyRoundCountdownStyle(roundCountdownText);
            return roundCountdownText;
        }

        var canvas = GetGameplayCanvas();
        if (canvas == null)
            return null;

        // 倒计时文本可在场景漏配时自动创建，保持波次间隔反馈始终可见。
        var obj = new GameObject(RoundCountdownObjectName);
        obj.transform.SetParent(canvas.transform, false);

        var text = obj.AddComponent<Text>();
        text.raycastTarget = false;
        ApplyRoundCountdownStyle(text);

        var outline = text.gameObject.AddComponent<Outline>();
        outline.effectColor = new Color(0f, 0f, 0f, 0.7f);
        outline.effectDistance = new Vector2(3f, -3f);

        var rect = text.GetComponent<RectTransform>();
        rect.anchorMin = new Vector2(0.5f, 0.5f);
        rect.anchorMax = new Vector2(0.5f, 0.5f);
        rect.pivot = new Vector2(0.5f, 0.5f);
        rect.anchoredPosition = Vector2.zero;
        rect.sizeDelta = new Vector2(420f, 220f);
        obj.transform.SetSiblingIndex(canvas.transform.childCount - 1);
        roundCountdownText = text;
        roundCountdownText.gameObject.SetActive(false);
        roundCountdownText.text = "3";

        return roundCountdownText;
    }

    private void ApplyRoundCountdownStyle(Text text)
    {
        if (text == null) return;

        // 优先继承 waveText 的字体和溢出策略，让倒计时与波次 HUD 视觉统一。
        if (waveText != null)
        {
            text.font = waveText.font;
            int scaledSize = Mathf.RoundToInt(waveText.fontSize * roundCountdownFontScale);
            text.fontSize = Mathf.Max(1, Mathf.Max(waveText.fontSize + roundCountdownFontSizeOffset, scaledSize));
            text.color = roundCountdownColor;
            text.alignment = waveText.alignment;
            text.fontStyle = waveText.fontStyle;
            text.horizontalOverflow = waveText.horizontalOverflow;
            text.verticalOverflow = waveText.verticalOverflow;
        }
        else
        {
            text.font = Resources.GetBuiltinResource<Font>("Arial.ttf");
            text.fontSize = Mathf.RoundToInt(72 * roundCountdownFontScale);
            text.color = roundCountdownColor;
            text.alignment = TextAnchor.MiddleCenter;
        }

        text.resizeTextForBestFit = false;
        text.resizeTextMinSize = 10;
        text.resizeTextMaxSize = text.fontSize;
    }

    private void EnsureGameplayHudRaycasts()
    {
        if (gameplayHudRaycastsPrepared)
            return;

        var canvas = GetGameplayCanvas();
        if (canvas == null)
            return;

        // HUD 文本和血量图标不需要接收点击；关闭射线后暂停/终局按钮更容易稳定命中。
        var graphics = canvas.GetComponentsInChildren<Graphic>(true);
        for (int i = 0; i < graphics.Length; i++)
        {
            Graphic graphic = graphics[i];
            if (graphic == null)
                continue;

            if (graphic.GetComponent<Selectable>() != null)
                continue;

            graphic.raycastTarget = false;
        }

        gameplayHudRaycastsPrepared = true;
    }

    /// <summary>
    /// 运行时修正 HUD 布局。
    /// 由于项目经历过合并，部分 UI 可能来自 prefab，部分来自场景对象；
    /// 这里统一锚点、位置和尺寸，避免不同分辨率下血量、分数和倒计时相互遮挡。
    /// </summary>
    private void EnsureGameplayHudLayout()
    {
        // 运行时修正 HUD 锚点，避免不同分辨率下分数和血量条漂移到屏幕中间。
        const float healthBarWidth = 170f;
        const float healthBarHeight = 68f;
        const float heartWidth = 32f;
        const float heartHeight = 28f;
        float[] heartPositions = { -34f, -2f, 30f };

        if (scoreText != null)
        {
            RectTransform scoreRect = scoreText.GetComponent<RectTransform>();
            if (scoreRect != null)
            {
                scoreRect.anchorMin = new Vector2(0f, 1f);
                scoreRect.anchorMax = new Vector2(0f, 1f);
                scoreRect.pivot = new Vector2(0f, 1f);
                scoreRect.anchoredPosition = new Vector2(16f, -12f);
                scoreRect.sizeDelta = new Vector2(180f, 40f);
            }

            scoreText.alignment = TextAnchor.UpperLeft;
            scoreText.fontSize = 34;
            scoreText.horizontalOverflow = HorizontalWrapMode.Overflow;
            scoreText.verticalOverflow = VerticalWrapMode.Truncate;
            scoreText.raycastTarget = false;
        }

        if (hpImages == null || hpImages.Length == 0 || hpImages[0] == null)
            return;

        Transform panel = hpImages[0].transform.parent;
        if (panel == null)
            return;

        Transform healthBar = panel.parent;
        RectTransform healthRect = healthBar != null ? healthBar.GetComponent<RectTransform>() : null;
        if (healthRect != null)
        {
            healthRect.anchorMin = new Vector2(1f, 1f);
            healthRect.anchorMax = new Vector2(1f, 1f);
            healthRect.pivot = new Vector2(1f, 1f);
            healthRect.anchoredPosition = new Vector2(-16f, -14f);
            healthRect.sizeDelta = new Vector2(healthBarWidth, healthBarHeight);

            Image healthImage = healthRect.GetComponent<Image>();
            if (healthImage != null)
            {
                healthImage.preserveAspect = false;
                healthImage.raycastTarget = false;
            }
        }

        RectTransform panelRect = panel.GetComponent<RectTransform>();
        if (panelRect != null)
        {
            panelRect.anchorMin = new Vector2(0.5f, 0.5f);
            panelRect.anchorMax = new Vector2(0.5f, 0.5f);
            panelRect.pivot = new Vector2(0.5f, 0.5f);
            panelRect.anchoredPosition = Vector2.zero;
            panelRect.sizeDelta = new Vector2(healthBarWidth, healthBarHeight);
        }

        for (int i = 0; i < hpImages.Length; i++)
        {
            Image hpImage = hpImages[i];
            if (hpImage == null)
                continue;

            RectTransform hpRect = hpImage.GetComponent<RectTransform>();
            if (hpRect != null)
            {
                hpRect.anchorMin = new Vector2(0.5f, 0.5f);
                hpRect.anchorMax = new Vector2(0.5f, 0.5f);
                hpRect.pivot = new Vector2(0.5f, 0.5f);
                float x = i < heartPositions.Length ? heartPositions[i] : heartPositions[heartPositions.Length - 1];
                hpRect.anchoredPosition = new Vector2(x, 0f);
                hpRect.sizeDelta = new Vector2(heartWidth, heartHeight);
            }

            hpImage.preserveAspect = true;
            hpImage.raycastTarget = false;
        }
    }

    private Canvas GetGameplayCanvas()
    {
        if (cachedCanvas != null)
            return cachedCanvas;

        cachedCanvas = FindObjectOfType<Canvas>();
        return cachedCanvas;
    }

    /// <summary>
    /// 显示胜利界面，通常由 EnemyManager 在最终波清空后触发。
    /// </summary>
    /// <summary>
    /// 进入胜利结算流程。
    /// 胜利时会冻结时间、关闭普通 HUD 交互、刷新最终分数/波次，
    /// 并确保面板中的按钮和文本布局在运行时仍然可见可点。
    /// </summary>
    public void VictoryScreen()
    {
        // 胜利是终局状态：冻结玩法、隐藏回合倒计时，再把胜利面板提升到最上层接收按钮输入。
        Time.timeScale = 0;
        isVictory = true;
        HideRoundCountdown();

        if (victoryPanel != null)
        {
            victoryPanel.SetActive(true);
            SetPanelRaycastState(victoryPanel, true);
            victoryPanel.transform.SetAsLastSibling();
            EnsureVictoryCardLayout();
            EnsureVictoryTitlePresentation();
        }

        if (victoryScoreText != null && ScoreManager.instance != null)
        {
            victoryScoreText.text = "SCORE " + ScoreManager.instance.GetScore();
        }

        if (victoryWaveText != null)
        {
            var enemyManager = FindObjectOfType<EnemyManager>();
            if (enemyManager != null)
                victoryWaveText.text = "WAVE " + enemyManager.MaxWaves + " / " + enemyManager.MaxWaves;
            else
                victoryWaveText.text = "WAVE 2 / 2";
        }
    }

    private void EnsureVictoryCardLayout()
    {
        if (victoryPanel == null)
            return;

        // 胜利卡片由脚本兜底排版，防止 Prefab 或场景中手动调整后文字、按钮相互遮挡。
        var card = victoryPanel.transform.Find("Victory Card") as RectTransform;
        if (card == null)
            return;

        card.anchorMin = new Vector2(0.5f, 0.5f);
        card.anchorMax = new Vector2(0.5f, 0.5f);
        card.pivot = new Vector2(0.5f, 0.5f);
        card.anchoredPosition = new Vector2(0f, 14f);
        card.sizeDelta = new Vector2(740f, 430f);

        ApplyVictoryChildRect("Victory Title", new Vector2(0f, 138f), new Vector2(660f, 198f));
        ApplyVictoryChildRect("Victory Score Text", new Vector2(0f, 8f), new Vector2(560f, 54f));
        ApplyVictoryChildRect("Victory Wave Text", new Vector2(0f, -42f), new Vector2(560f, 42f));
        ApplyVictoryChildRect("Victory Restart Button", new Vector2(-150f, -142f), new Vector2(230f, 68f));
        ApplyVictoryChildRect("Victory Menu Button", new Vector2(150f, -142f), new Vector2(230f, 68f));
    }

    private void ApplyVictoryChildRect(string childName, Vector2 anchoredPosition, Vector2 sizeDelta)
    {
        if (victoryPanel == null)
            return;

        // 胜利面板结构以 Victory Card 为根，子节点名称是场景 UI 约定，不在这里翻译。
        var child = victoryPanel.transform.Find("Victory Card/" + childName) as RectTransform;
        if (child == null)
            return;

        child.anchorMin = new Vector2(0.5f, 0.5f);
        child.anchorMax = new Vector2(0.5f, 0.5f);
        child.pivot = new Vector2(0.5f, 0.5f);
        child.anchoredPosition = anchoredPosition;
        child.sizeDelta = sizeDelta;
    }

    private void EnsureVictoryTitlePresentation()
    {
        if (victoryPanel == null)
            return;

        var title = victoryPanel.transform.Find("Victory Card/Victory Title");
        if (title == null)
            title = victoryPanel.transform.Find("Victory Title");
        if (title == null)
            return;

        var titleText = title.GetComponent<Text>();
        if (titleText == null)
            return;

        if (waveText != null && waveText.font != null)
            titleText.font = waveText.font;

        titleText.text = "WIN";
        titleText.raycastTarget = false;
        titleText.fontSize = 132;
        titleText.color = new Color(1f, 0.96f, 0.72f, 1f);

        var titleRect = title.GetComponent<RectTransform>();
        if (titleRect != null)
        {
            titleRect.anchorMin = new Vector2(0.5f, 0.5f);
            titleRect.anchorMax = new Vector2(0.5f, 0.5f);
            titleRect.pivot = new Vector2(0.5f, 0.5f);
            titleRect.anchoredPosition = new Vector2(0f, 138f);
            titleRect.sizeDelta = new Vector2(660f, 198f);
        }

        // 胜利标题运行时补 RainbowTextSweep，避免要求场景手动挂载特效组件。
        var rainbow = title.GetComponent<RainbowTextSweep>();
        if (rainbow == null)
            rainbow = title.gameObject.AddComponent<RainbowTextSweep>();
        rainbow.enabled = true;

        titleText.SetAllDirty();
        if (titleRect != null)
            LayoutRebuilder.ForceRebuildLayoutImmediate(titleRect);
        Canvas.ForceUpdateCanvases();
    }

    /// <summary>
    /// 刷新左上角分数显示。
    /// </summary>
    public void UpdateScoreDisplay(int score)
    {
        if (scoreText != null)
            scoreText.text = score.ToString();
    }

    /// <summary>
    /// 显示连击提示，并在连击中断后隐藏。
    /// </summary>
    /// <summary>
    /// 显示连击提示。
    /// 每次新的连击都会重置隐藏协程，使提示在连续击杀时持续可见；
    /// 如果连击中断，则由 ScoreManager 的规则决定是否重新开始计数。
    /// </summary>
    public void ShowCombo(int comboCount)
    {
        if (comboText == null) return;

        string multiplier = "x" + (1 + comboCount / 3);
        comboText.text = $"{comboCount} COMBO {multiplier}";
        comboText.gameObject.SetActive(true);

        if (comboHideCoroutine != null)
            StopCoroutine(comboHideCoroutine);
        comboHideCoroutine = StartCoroutine(HideComboAfterDelay());
    }

    IEnumerator HideComboAfterDelay()
    {
        // 连击提示只停留固定时长；真正的连击是否仍有效由 ScoreManager 的 comboTimer 决定。
        yield return new WaitForSeconds(comboDisplayDuration);
        if (comboText != null)
            comboText.gameObject.SetActive(false);
    }

    /// <summary>
    /// 重置并返回到当前关卡
    /// </summary>
    public void RestartGame()
    {
        Time.timeScale = 1;
        SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }

    /// <summary>
    /// 返回主菜单
    /// </summary>
    public void ReturnToMenu()
    {
        Time.timeScale = 1;
        SceneManager.LoadScene(0);
    }

}
