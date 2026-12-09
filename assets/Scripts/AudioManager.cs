// 代码说明：音频管理器：集中播放和管理游戏中的音效或背景声音。
// 所在路径：Assets\Scripts\AudioManager.cs

using UnityEngine;

/// <summary>
/// 跨场景保留的音频入口。菜单、暂停设置和战斗反馈都通过这里读写音量，
/// 避免每个场景各自维护 AudioSource 后出现音量不同步或音效互相覆盖。
/// </summary>
public class AudioManager : MonoBehaviour
{
    // 简单单例供 UI 按钮、掉落反馈等脚本直接访问；Awake 中会销毁重复实例。
    public static AudioManager instance;

    [Header("音频源")]
    // BGM 使用独立 AudioSource 并开启 loop，避免和短促 SFX 共用声道造成截断。
    [SerializeField] private AudioSource bgmSource;
    // SFX 源池按索引轮换复用；连续攻击、连击或受击时允许多个音效自然重叠。
    [SerializeField] private AudioSource[] sfxSources;
    [SerializeField] private int sfxSourceCount = 6;

    [Header("音量")]
    [SerializeField] private float bgmVolume = 0.5f;
    [SerializeField] private float sfxVolume = 0.7f;

    private int sfxIndex;

    private void Awake()
    {
        // AudioManager 需要跨主菜单和战斗场景存在；重复实例通常来自新场景预置体，直接移除。
        if (instance == null)
        {
            instance = this;
        }
        else
        {
            if (instance != this)
            {
                Destroy(gameObject);
                return;
            }
        }

        DontDestroyOnLoad(gameObject);

        // 未在 Inspector 指定 BGM 源时自动创建，保证菜单和战斗场景都能播放背景音乐。
        if (bgmSource == null)
        {
            GameObject bgmGo = new GameObject("BGM_Source");
            bgmGo.transform.SetParent(transform);
            bgmSource = bgmGo.AddComponent<AudioSource>();
            bgmSource.loop = true;
            bgmSource.playOnAwake = false;
        }
        bgmSource.volume = bgmVolume;

        // 音效使用多个 AudioSource 轮换播放，避免连续攻击或受击音效互相截断。
        if (sfxSources == null || sfxSources.Length == 0)
        {
            sfxSources = new AudioSource[sfxSourceCount];
            for (int i = 0; i < sfxSourceCount; i++)
            {
                GameObject sfxGo = new GameObject($"SFX_Source_{i}");
                sfxGo.transform.SetParent(transform);
                sfxSources[i] = sfxGo.AddComponent<AudioSource>();
                sfxSources[i].playOnAwake = false;
            }
        }

        // 统一应用音效音量，后续滑条修改也会同步到每个音效源。
        foreach (AudioSource sfx in sfxSources)
        {
            sfx.volume = sfxVolume;
        }

        LoadVolumeSettings();
    }

    public void PlayBGM(AudioClip clip, bool loop = true)
    {
        if (clip == null) return;

        // 同一首 BGM 已经播放时不重启，避免切换场景或重复调用时音乐从头开始。
        if (bgmSource.clip == clip && bgmSource.isPlaying)
            return;

        bgmSource.clip = clip;
        bgmSource.loop = loop;
        bgmSource.volume = bgmVolume;
        bgmSource.Play();
    }

    public void StopBGM()
    {
        if (bgmSource != null)
            bgmSource.Stop();
    }

    public void PlaySFX(AudioClip clip)
    {
        if (clip == null || sfxSources.Length == 0) return;

        // 每次播放后推进索引，让多个短音效可以在不同 AudioSource 上重叠；
        // PlayOneShot 不依赖 source.clip，但保留赋值方便在 Inspector 中排查最近播放的音效。
        AudioSource source = sfxSources[sfxIndex];
        source.clip = clip;
        source.volume = sfxVolume;
        source.PlayOneShot(clip);

        sfxIndex = (sfxIndex + 1) % sfxSources.Length;
    }

    public void SetBGMVolume(float volume)
    {
        // 对外入口统一 Clamp，防止 UI 滑条、测试脚本或 PlayerPrefs 异常值把音量写出 0-1。
        bgmVolume = Mathf.Clamp01(volume);
        if (bgmSource != null)
            bgmSource.volume = bgmVolume;
        PlayerPrefs.SetFloat("BGMVolume", bgmVolume);
    }

    public void SetSFXVolume(float volume)
    {
        // SFX 音量保存的是全局音效强度，必须同步到源池中每一个可复用 AudioSource。
        sfxVolume = Mathf.Clamp01(volume);
        foreach (AudioSource sfx in sfxSources)
        {
            sfx.volume = sfxVolume;
        }
        PlayerPrefs.SetFloat("SFXVolume", sfxVolume);
    }

    public float GetBGMVolume() => bgmVolume;
    public float GetSFXVolume() => sfxVolume;

    private void LoadVolumeSettings()
    {
        // PlayerPrefs 保存玩家在菜单或暂停设置中调整过的音量。
        if (PlayerPrefs.HasKey("BGMVolume"))
            SetBGMVolume(PlayerPrefs.GetFloat("BGMVolume"));
        if (PlayerPrefs.HasKey("SFXVolume"))
            SetSFXVolume(PlayerPrefs.GetFloat("SFXVolume"));
    }
}
