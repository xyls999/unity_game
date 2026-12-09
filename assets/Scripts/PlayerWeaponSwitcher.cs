// 代码说明：玩家武器切换：管理近战/远程模式切换和对应 UI/武器显隐。
// 所在路径：Assets\Scripts\PlayerWeaponSwitcher.cs
using UnityEngine;

public enum PlayerWeaponMode
{
    // 枚举值被 UI/输入逻辑读取，不依赖字符串，便于后续扩展更多武器模式。
    Melee = 0,
    Ranged = 1
}

public class PlayerWeaponSwitcher : MonoBehaviour
{
    [Header("引用")]
    [SerializeField] private PlayerAttack meleeAttack;
    [SerializeField] private PlayerRangedWeapon rangedWeapon;
    [SerializeField] private KeyCode toggleKey = KeyCode.Tab;
    [SerializeField] private bool startWithMelee = true;
    [SerializeField] private bool showDebug;

    private UIManager uiManager;
    private PlayerWeaponMode currentMode;

    public PlayerWeaponMode CurrentMode => currentMode;
    public bool IsMeleeActive => currentMode == PlayerWeaponMode.Melee;
    public bool IsRangedActive => currentMode == PlayerWeaponMode.Ranged;

    private void Awake()
    {
        CacheReferences();
        currentMode = startWithMelee ? PlayerWeaponMode.Melee : PlayerWeaponMode.Ranged;
        ApplyModeVisuals();
    }

    private void OnEnable()
    {
        CacheReferences();
        ApplyModeVisuals();
    }

    private void Update()
    {
        if (!Input.GetKeyDown(toggleKey))
            return;

        // Tab 只在正常 gameplay 状态下生效，暂停和结算界面不允许切换。
        if (!CanToggle())
            return;

        ToggleMode();
    }

    public void ToggleMode()
    {
        SetMode(IsMeleeActive ? PlayerWeaponMode.Ranged : PlayerWeaponMode.Melee, true);
    }

    public void SetMode(PlayerWeaponMode newMode, bool playSwapEffect)
    {
        CacheReferences();

        if (currentMode == newMode)
        {
            ApplyModeVisuals();
            return;
        }

        currentMode = newMode;

        // 切换武器时取消旧模式的未完成输入，避免近战/远程状态互相串联。
        if (meleeAttack != null)
            meleeAttack.CancelAttackState("weapon_switch");

        if (rangedWeapon != null)
            rangedWeapon.CancelQueuedShot();

        ApplyModeVisuals();

        if (playSwapEffect && GameManager.instance != null)
            GameManager.instance.PlaySwapEffect(transform.root.position);

        if (showDebug)
            Debug.Log("[PlayerWeaponSwitcher] 已切换到 " + currentMode);
    }

    private bool CanToggle()
    {
        if (Time.timeScale <= 0f)
            return false;

        if (uiManager == null)
            uiManager = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();

        if (uiManager != null && uiManager.IsGameplayInputBlocked())
            return false;

        return true;
    }

    private void CacheReferences()
    {
        // 允许引用在 Inspector 配置，也允许运行时从当前玩家层级自动补齐。
        if (meleeAttack == null)
            meleeAttack = GetComponent<PlayerAttack>();

        if (rangedWeapon == null)
            rangedWeapon = GetComponentInChildren<PlayerRangedWeapon>(true);

        if (uiManager == null)
            uiManager = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();
    }

    private void ApplyModeVisuals()
    {
        // 近战 Slash 本身由 PlayerAttack 控制，这里只处理远程武器外观显隐。
        if (rangedWeapon != null)
            rangedWeapon.SetWeaponActive(IsRangedActive);
    }
}
