// 代码说明：暂停菜单：控制暂停、继续、返回菜单等 UI 行为。
// 所在路径：Assets\Scripts\PauseMenu.cs

using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

/// <summary>
/// 战斗场景中的暂停界面控制器。它负责 ESC/Cancel 热键、暂停面板生命周期、
/// 设置面板音量同步，以及重开/返回菜单时恢复时间缩放。
/// </summary>
public class PauseMenu : MonoBehaviour
{
    public static PauseMenu instance;

    [Header("面板")]
    public GameObject pausePanel;
    public GameObject settingsPanel;

    [Header("音量")]
    public Slider bgmVolumeSlider;
    public Slider sfxVolumeSlider;

    [Header("暂停界面")]
    public Text pauseTitleText;

    private bool isPaused;
    private Coroutine pauseIntroCoroutine;
    private int lastToggleFrame = -1;
    private EnemyManager enemyManager;

    public bool IsPaused => isPaused;

    private void Awake()
    {
        // 暂停菜单是场景内单例，不跨场景保留；重复实例会导致 ESC 一次触发多次 Toggle。
        if (instance == null)
            instance = this;
        else if (instance != this)
        {
            Destroy(gameObject);
            return;
        }

        enemyManager = FindObjectOfType<EnemyManager>();
    }

    private void OnDestroy()
    {
        if (instance == this)
            instance = null;
    }

    private void Start()
    {
        RefreshPauseTitle();
    }

    private void RefreshPauseTitle()
    {
        if (pauseTitleText == null && pausePanel != null)
            pauseTitleText = pausePanel.transform.Find("Pause Title")?.GetComponent<Text>();

        if (pauseTitleText != null)
            pauseTitleText.raycastTarget = false;
    }

    private void Update()
    {
        if (Input.GetKeyDown(KeyCode.Escape) || Input.GetButtonDown("Cancel"))
            TryHandlePauseHotkey();
    }

    private void OnGUI()
    {
        // 兼容旧输入路径：某些平台或焦点状态下 OnGUI 比 Update 更早收到 Escape。
        Event current = Event.current;
        if (current == null)
            return;

        if (current.type == EventType.KeyDown && current.keyCode == KeyCode.Escape)
            TryHandlePauseHotkey();
    }

    private void TryHandlePauseHotkey()
    {
        // Update 和 OnGUI 可能在同一帧都收到 Escape，用帧号去重避免暂停后立刻恢复。
        if (Time.frameCount == lastToggleFrame)
            return;

        // 胜利或失败面板已经接管输入时，不允许再次打开暂停菜单。
        if (UIManager.instance != null && (UIManager.instance.isGameOver || UIManager.instance.isVictory))
            return;

        lastToggleFrame = Time.frameCount;
        TogglePause();
    }

    public void TogglePause()
    {
        // 暂停只负责菜单状态；如果回合间隔或终局本身也在冻结时间，恢复时要尊重那些状态。
        // 因此从暂停恢复时不是无条件 Time.timeScale = 1，而是先询问 ShouldKeepGameplayFrozen。
        isPaused = !isPaused;

        if (isPaused)
        {
            Time.timeScale = 0f;
            RefreshPauseTitle();
            if (pausePanel != null)
            {
                pausePanel.SetActive(true);
                pausePanel.transform.SetAsLastSibling();
                if (pauseIntroCoroutine != null)
                    StopCoroutine(pauseIntroCoroutine);
                pauseIntroCoroutine = StartCoroutine(PlayPausePanelIntro());
            }
        }
        else
        {
            if (!ShouldKeepGameplayFrozen())
                Time.timeScale = 1f;
            if (pausePanel != null)
                pausePanel.SetActive(false);
            if (settingsPanel != null)
                settingsPanel.SetActive(false);

            if (UIManager.instance != null)
                UIManager.instance.RefreshRoundCountdownAppearance();
        }
    }

    private bool ShouldKeepGameplayFrozen()
    {
        // 继续游戏时先检查其他系统是否仍要求冻结玩法，避免倒计时或终局被提前恢复。
        if (UIManager.instance != null && (UIManager.instance.isGameOver || UIManager.instance.isVictory))
            return true;

        if (enemyManager == null)
            enemyManager = FindObjectOfType<EnemyManager>();

        return enemyManager != null && enemyManager.IsPausingGameplayForIntermission;
    }

    private IEnumerator PlayPausePanelIntro()
    {
        if (pausePanel == null)
            yield break;

        var group = pausePanel.GetComponent<CanvasGroup>();
        if (group == null)
            group = pausePanel.AddComponent<CanvasGroup>();

        var titleRect = pausePanel.transform.Find("Pause Title") as RectTransform;
        var continueRect = pausePanel.transform.Find("Continue Button") as RectTransform;
        var restartRect = pausePanel.transform.Find("Restart Button") as RectTransform;
        var menuRect = pausePanel.transform.Find("Menu Button") as RectTransform;

        var titleTarget = titleRect != null ? titleRect.anchoredPosition : Vector2.zero;
        var continueTarget = continueRect != null ? continueRect.anchoredPosition : Vector2.zero;
        var restartTarget = restartRect != null ? restartRect.anchoredPosition : Vector2.zero;
        var menuTarget = menuRect != null ? menuRect.anchoredPosition : Vector2.zero;

        Vector2 offset = new Vector2(0f, 14f);
        if (titleRect != null) titleRect.anchoredPosition = titleTarget + offset;
        if (continueRect != null) continueRect.anchoredPosition = continueTarget + offset;
        if (restartRect != null) restartRect.anchoredPosition = restartTarget + offset;
        if (menuRect != null) menuRect.anchoredPosition = menuTarget + offset;

        group.alpha = 0f;

        // 暂停时 Time.timeScale 为 0，因此入场动画必须使用 unscaledDeltaTime；
        // 这里只移动标题和常用按钮，避免改变面板结构或按钮事件绑定。
        const float duration = 0.14f;
        float elapsed = 0f;

        while (elapsed < duration)
        {
            elapsed += Time.unscaledDeltaTime;
            float t = Mathf.Clamp01(elapsed / duration);
            float eased = 1f - Mathf.Pow(1f - t, 3f);

            group.alpha = eased;
            if (titleRect != null) titleRect.anchoredPosition = Vector2.LerpUnclamped(titleTarget + offset, titleTarget, eased);
            if (continueRect != null) continueRect.anchoredPosition = Vector2.LerpUnclamped(continueTarget + offset, continueTarget, eased);
            if (restartRect != null) restartRect.anchoredPosition = Vector2.LerpUnclamped(restartTarget + offset, restartTarget, eased);
            if (menuRect != null) menuRect.anchoredPosition = Vector2.LerpUnclamped(menuTarget + offset, menuTarget, eased);

            yield return null;
        }

        group.alpha = 1f;
        if (titleRect != null) titleRect.anchoredPosition = titleTarget;
        if (continueRect != null) continueRect.anchoredPosition = continueTarget;
        if (restartRect != null) restartRect.anchoredPosition = restartTarget;
        if (menuRect != null) menuRect.anchoredPosition = menuTarget;
        pauseIntroCoroutine = null;
    }

    public void Continue()
    {
        // Continue 按钮复用 TogglePause 的恢复流程：先把状态设为已暂停，下一步切回未暂停。
        isPaused = true;
        TogglePause();
    }

    public void Restart()
    {
        // 场景重载前必须恢复时间，避免新场景 Start/协程在暂停时间轴中启动。
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }

    public void ReturnToMenu()
    {
        // 返回主菜单同样先释放暂停；主菜单 Start 会按自己的规则重新冻结时间轴。
        Time.timeScale = 1f;
        SceneManager.LoadScene(0);
    }

    public void OpenSettings()
    {
        // 打开设置前同步当前音量，保证滑条显示的是 AudioManager 中的真实值。
        if (AudioManager.instance != null)
        {
            if (bgmVolumeSlider != null)
                bgmVolumeSlider.value = AudioManager.instance.GetBGMVolume();
            if (sfxVolumeSlider != null)
                sfxVolumeSlider.value = AudioManager.instance.GetSFXVolume();
        }

        if (settingsPanel != null)
            settingsPanel.SetActive(true);
    }

    public void CloseSettings()
    {
        if (settingsPanel != null)
            settingsPanel.SetActive(false);
    }

    public void OnBGMVolumeChanged(float value)
    {
        if (AudioManager.instance != null)
            AudioManager.instance.SetBGMVolume(value);
    }

    public void OnSFXVolumeChanged(float value)
    {
        if (AudioManager.instance != null)
            AudioManager.instance.SetSFXVolume(value);
    }
}
