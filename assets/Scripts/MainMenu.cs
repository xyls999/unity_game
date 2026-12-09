// 代码说明：主菜单逻辑：处理开始游戏、退出和场景切换。
// 所在路径：Assets\Scripts\MainMenu.cs

using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

/// <summary>
/// 主菜单按钮的事件接收器。它只负责菜单内面板开关、音量设置和场景跳转，
/// 真正的战斗初始化由目标游戏场景中的 GameManager、EnemyManager 和 UIManager 接管。
/// </summary>
public class MainMenu : MonoBehaviour
{
    [Header("面板")]
    public GameObject mainPanel;
    public GameObject howToPlayPanel;

    [Header("设置")]
    public Slider bgmVolumeSlider;
    public Slider sfxVolumeSlider;

    private void Start()
    {
        // 主菜单使用暂停时间轴：从战斗返回菜单时，确保旧场景遗留的时间缩放不会让菜单逻辑异常。
        Time.timeScale = 0;

        if (mainPanel != null)
            mainPanel.SetActive(true);
        if (howToPlayPanel != null)
            howToPlayPanel.SetActive(false);

        // 初始化音量滑条
        if (AudioManager.instance != null)
        {
            if (bgmVolumeSlider != null)
                bgmVolumeSlider.value = AudioManager.instance.GetBGMVolume();
            if (sfxVolumeSlider != null)
                sfxVolumeSlider.value = AudioManager.instance.GetSFXVolume();
        }
    }

    /// <summary>
    /// 开始游戏
    /// </summary>
    public void StartGame()
    {
        // 进入游戏场景前恢复时间缩放，否则玩家、敌人和波次计时会保持暂停。
        Time.timeScale = 1;
        SceneManager.LoadScene(1);
        // AudioManager 切换 BGM 在游戏场景中处理
    }

    /// <summary>
    /// 切换操作说明面板
    /// </summary>
    public void HowToPlay()
    {
        // 操作说明作为主菜单的子面板切换，不改变当前菜单的暂停状态，也不触发场景加载。
        if (howToPlayPanel != null)
            howToPlayPanel.SetActive(!howToPlayPanel.activeSelf);
    }

    /// <summary>
    /// 退出游戏
    /// </summary>
    public void QuitGame()
    {
#if UNITY_EDITOR
        UnityEditor.EditorApplication.isPlaying = false;
#else
        Application.Quit();
#endif
    }

    public void OnBGMVolumeChanged(float value)
    {
        // 滑条事件只转发给 AudioManager，持久化和 Clamp 都集中在那里处理。
        if (AudioManager.instance != null)
            AudioManager.instance.SetBGMVolume(value);
    }

    public void OnSFXVolumeChanged(float value)
    {
        if (AudioManager.instance != null)
            AudioManager.instance.SetSFXVolume(value);
    }
}
