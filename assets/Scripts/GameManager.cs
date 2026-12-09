// 代码说明：游戏管理器：维护全局武器选择、强化倍率和场景绑定。
// 所在路径：Assets\Scripts\GameManager.cs

using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

/// <summary>
/// 战斗全局状态管理器。它保存当前远程武器选择、全局伤害/速度倍率，
/// 并在场景加载后重新绑定玩家武器表现，保证 UI、发射逻辑和武器 Sprite 同步。
/// </summary>
public class GameManager : MonoBehaviour
{
    public static GameManager instance;
    // bulletDatas 是武器轮换的数据源，selectBullet 是当前要实例化的子弹预制体。
    public BulletData[] bulletDatas;

    public GameObject selectBullet;
    public int index;
    public GameObject[] highlightFrames;

    [SerializeField] private SpriteRenderer weaponSR;
    public GameObject swapEffect;

    public BulletButton[] bulletButtons;

    [Header("全局倍率")]
    // 掉落道具和玩家状态通过这些倍率影响战斗计算；默认值 1 表示无加成。
    public float damageMultiplier = 1f;
    public float speedMultiplier = 1f;

    public bool IsDamageBoostActive { get; private set; }

    private Coroutine damageBoostCoroutine;
    private PlayerRangedWeapon boostedRangedWeapon;
    private Slash boostedSlash;

    private void Awake()
    {
        // GameManager 使用场景内单例。重复实例通常来自重载或误放预制体，必须移除以免倍率和武器状态分裂。
        if(instance == null)
        {
            instance = this;
        }
        else
        {
            if(instance != this)
            {
                Destroy(gameObject);
                return;
            }
        }

    }

    private void OnDestroy()
    {
        if (instance == this)
            instance = null;
    }

    private void OnEnable()
    {
        // 场景重载会生成新的 Player 和武器节点，监听 sceneLoaded 后重新绑定引用。
        SceneManager.sceneLoaded += OnSceneLoaded;
    }

    private void OnDisable()
    {
        SceneManager.sceneLoaded -= OnSceneLoaded;
    }

    private void Start()
    {
        index = 0;
        RefreshSceneBindings();
    }

    private void OnSceneLoaded(Scene scene, LoadSceneMode mode)
    {
        RefreshSceneBindings();
    }

    private void SelectBullet()
    {
        // 轮换当前子弹数据，并把选择结果同步到武器外观。
        index++;
        if(index >= bulletDatas.Length)
        {
            index = 0;
        }
        Debug.Log("当前武器索引：" + index);
        selectBullet = bulletDatas[index].bulletPrefab;
        ApplySelectedWeaponVisual();
    }

    private void UpdateSelectedFrame()
    {
        // 高亮框和按钮选择态需要同时刷新，保证 UI 数量显示跟当前武器一致。
        for(int i = 0; i < highlightFrames.Length; i++)
        {
            if(i == index)
            {
                highlightFrames[i].gameObject.SetActive(true);
                bulletButtons[i].isSelected = true;

                bulletButtons[i].UpdateBulletNum();
            }
            else
            {
                highlightFrames[i].SetActive(false);
                bulletButtons[i].isSelected = false;

                bulletButtons[i].UpdateBulletNum();
            }
        }
    }

    /// <summary>
    /// 临时伤害加成（用于掉落道具）
    /// </summary>
    public void ApplyDamageBoost(float multiplier, float duration)
    {
        // 新强化覆盖旧强化：先停掉旧协程，避免旧计时结束后把新强化提前清除。
        if (damageBoostCoroutine != null)
            StopCoroutine(damageBoostCoroutine);
        damageBoostCoroutine = StartCoroutine(DamageBoostCo(multiplier, duration > 0f ? duration : 10f));
    }

    IEnumerator DamageBoostCo(float multiplier, float duration)
    {
        // 伤害倍率、近战/远程武器高亮和玩家强化特效必须同时开关，保证数值和反馈一致。
        damageMultiplier = multiplier;
        IsDamageBoostActive = true;
        ApplyWeaponBoost(true);
        yield return new WaitForSeconds(duration);
        ApplyWeaponBoost(false);
        damageMultiplier = 1f;
        IsDamageBoostActive = false;
        damageBoostCoroutine = null;
    }

    /// <summary>
    /// 重置游戏状态（重新开始时调用）
    /// </summary>
    public void Reset()
    {
        index = 0;
        damageMultiplier = 1f;
        speedMultiplier = 1f;
        IsDamageBoostActive = false;

        if (damageBoostCoroutine != null)
        {
            StopCoroutine(damageBoostCoroutine);
            damageBoostCoroutine = null;
        }

        ApplyWeaponBoost(false);

        if (bulletDatas != null && bulletDatas.Length > 0)
        {
            selectBullet = bulletDatas[0].bulletPrefab;
        }

        ApplySelectedWeaponVisual();
    }

    private void RefreshSceneBindings()
    {
        // 场景重载后玩家实例会变化，因此需要重新查找武器 SpriteRenderer。
        weaponSR = ResolveWeaponSpriteRenderer();

        if (bulletDatas == null || bulletDatas.Length == 0)
        {
            selectBullet = null;
            return;
        }

        index = Mathf.Clamp(index, 0, bulletDatas.Length - 1);
        selectBullet = bulletDatas[index].bulletPrefab;
        ApplySelectedWeaponVisual();
    }

    private void ApplySelectedWeaponVisual()
    {
        if (weaponSR == null || bulletDatas == null || bulletDatas.Length == 0)
            return;

        // index 在外部按钮或重置流程中可能被修改，写 Sprite 前先夹取到数据范围内。
        index = Mathf.Clamp(index, 0, bulletDatas.Length - 1);
        weaponSR.sprite = bulletDatas[index].weaponSprite;
    }

    private SpriteRenderer ResolveWeaponSpriteRenderer()
    {
        // 优先绑定远程武器，其次绑定近战 Slash Point，最后退回玩家身上的任意 SpriteRenderer。
        GameObject player = GameObject.FindGameObjectWithTag("Player");
        if (player == null)
            return null;

        PlayerRangedWeapon rangedWeapon = player.GetComponentInChildren<PlayerRangedWeapon>(true);
        if (rangedWeapon != null)
        {
            SpriteRenderer rangedSprite = rangedWeapon.GetComponent<SpriteRenderer>();
            if (rangedSprite != null)
                return rangedSprite;
        }

        Transform slashPoint = player.transform.Find("Slash Point");
        if (slashPoint != null)
        {
            SpriteRenderer slashSprite = slashPoint.GetComponentInChildren<SpriteRenderer>(true);
            if (slashSprite != null)
                return slashSprite;
        }

        return player.GetComponentInChildren<SpriteRenderer>();
    }

    public void PlaySwapEffect(Vector3 position)
    {
        if (swapEffect == null)
            return;

        Instantiate(swapEffect, position, Quaternion.identity);
    }

    private void ApplyWeaponBoost(bool active)
    {
        // 强化状态同时同步到远程、近战和玩家身上的视觉反馈组件。
        // 这里每次按 Player Tag 重新查找，是为了兼容场景重载后旧引用失效的情况。
        GameObject player = GameObject.FindGameObjectWithTag("Player");
        if (player == null)
            return;

        boostedRangedWeapon = player.GetComponentInChildren<PlayerRangedWeapon>(true);
        if (boostedRangedWeapon != null)
            boostedRangedWeapon.SetDamageBoostActive(active);

        boostedSlash = player.GetComponentInChildren<Slash>(true);
        if (boostedSlash != null)
            boostedSlash.SetDamageBoostActive(active);

        PlayerBoostVisual boostVisual = player.GetComponent<PlayerBoostVisual>();
        if (boostVisual == null)
            boostVisual = player.AddComponent<PlayerBoostVisual>();
        boostVisual.SetBoostActive(active);
    }
}
