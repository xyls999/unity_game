// 代码说明：玩家近战输入：控制斩击触发、攻击节奏和动画状态。
// 所在路径：Assets\Scripts\PlayerAttack.cs
using UnityEngine;

// 该脚本挂在玩家的空物体节点上，实际斩击表现由其子物体 Slash 承担。
public class PlayerAttack : MonoBehaviour
{
    [Header("攻击流程")]
    [Tooltip("允许攻击输入提前缓存的时间，主要用于衔接上一刀结束后的下一刀。")]
    [SerializeField] private float inputBufferWindow = 0.35f;
    [Tooltip("斩击动画或事件异常时的兜底结束时间，防止攻击状态永久卡住。")]
    [SerializeField] private float attackFailsafeDuration = 0.4f;
    [SerializeField] private bool combatDebugLogging;

    private Transform slashTransform;
    private Animator slashAnimator;
    private Collider2D slashCollider;
    private Slash slashComponent;
    private PlayerHealth playerHealth;
    private PlayerMovement playerMovement;
    private PlayerWeaponSwitcher weaponSwitcher;
    private UIManager uiManager;

    private bool attackInProgress;
    private bool queuedAttack;
    private bool slashSubscribed;
    private float queuedAttackExpireTime;
    private float attackStartedAt;

    private void Awake()
    {
        CacheReferences();
        ForceStopAttackVisual();
    }

    private void OnEnable()
    {
        CacheReferences();
    }

    private void OnDisable()
    {
        UnsubscribeSlash();
        ClearQueuedAttack("component_disabled");
        attackInProgress = false;
    }

    /// <summary>
    /// 近战输入与攻击生命周期入口。
    /// 玩家按下攻击键时先进入缓冲，再由 TryConsumeQueuedAttack 判断是否能开打；
    /// 攻击进行中还会持续检查动画/碰撞体状态，防止动画事件丢失导致攻击永久卡住。
    /// </summary>
    private void Update()
    {
        CacheReferences();

        if (Input.GetMouseButtonDown(0))
        {
            // 左键只负责提出攻击请求；是否立即出刀由缓冲、武器模式和状态锁统一判断。
            if (!IsMeleeModeActive())
            {
                ClearQueuedAttack("weapon_mode_ranged");
            }
            else if (IsHardInputBlocked())
            {
                ClearQueuedAttack("hard_blocked_click");
            }
            else
            {
                QueueAttackRequest("left_click");
            }
        }

        if (IsHardInputBlocked())
        {
            ClearQueuedAttack("hard_blocked_state");
            return;
        }

        if (slashTransform != null && !attackInProgress && slashTransform.gameObject.activeSelf)
        {
            // 如果 Slash 因动画事件丢失或热重载残留在场景中，这里主动收尾，避免持续伤害框。
            ForceStopAttackVisual();
            LogState("已恢复异常残留的 Slash 激活状态。");
        }

        if (attackInProgress)
        {
            if (slashTransform == null || !slashTransform.gameObject.activeSelf)
            {
                FinishAttackCycle("slash_inactive");
            }
            else if (Time.unscaledTime - attackStartedAt >= attackFailsafeDuration)
            {
                ForceEndAttack("failsafe_timeout");
            }
        }

        TryConsumeQueuedAttack();
    }

    private void QueueAttackRequest(string reason)
    {
        // 输入缓冲让玩家略早点击也能衔接下一次近战，避免动画边界处漏输入。
        queuedAttack = true;
        queuedAttackExpireTime = Time.unscaledTime + inputBufferWindow;
        LogState("已缓存攻击输入，来源：" + reason + "。");
        TryConsumeQueuedAttack();
    }

    /// <summary>
    /// 尝试消费近战攻击缓冲。
    /// 这个缓冲让玩家在翻滚结束、武器切换结束或 UI 阻挡解除前后的点击更顺手；
    /// 但过期后会清除，避免旧输入在很久以后突然触发攻击。
    /// </summary>
    private void TryConsumeQueuedAttack()
    {
        if (!queuedAttack)
            return;

        // 缓冲只解决“略早输入”的手感问题，过期后不再替玩家补打一刀。
        if (Time.unscaledTime > queuedAttackExpireTime)
        {
            ClearQueuedAttack("buffer_expired");
            return;
        }

        if (!CanStartAttack())
            return;

        BeginAttack();
    }

    /// <summary>
    /// 判断是否可以开始近战攻击。
    /// 近战需要同时满足：当前是近战模式、玩家未死亡/未受击/未翻滚、UI 不阻挡输入、
    /// slash 组件可用且没有正在执行的攻击。
    /// </summary>
    private bool CanStartAttack()
    {
        // 近战只能在武器模式、UI 状态、受伤恢复和翻滚都允许时启动。
        if (!IsMeleeModeActive())
            return false;

        if (IsHardInputBlocked())
            return false;

        if (attackInProgress)
            return false;

        if (playerHealth != null && playerHealth.IsHurtRecovering)
            return false;

        if (playerMovement != null && playerMovement.IsRolling)
            return false;

        return slashTransform != null && Camera.main != null;
    }

    private bool IsHardInputBlocked()
    {
        uiManager = UIManager.instance != null ? UIManager.instance : uiManager;
        if (uiManager == null)
            uiManager = FindObjectOfType<UIManager>();

        if (uiManager != null)
            return uiManager.IsGameplayInputBlocked();

        return Time.timeScale <= 0f;
    }

    /// <summary>
    /// 启动一次近战攻击。
    /// 这里会面向鼠标旋转斩击、启用动画/碰撞窗口，并记录开始时间；
    /// 后续由 Slash 的结束事件或超时兜底共同结束本次攻击周期。
    /// </summary>
    private void BeginAttack()
    {
        if (slashTransform == null)
            return;

        // 每次攻击都重新朝向鼠标并重启动画，保证连续点击时斩击从第一帧播放。
        RotateAttackToMouse();

        GameObject slashObject = slashTransform.gameObject;
        if (slashObject.activeSelf)
            slashObject.SetActive(false);

        slashObject.SetActive(true);

        if (slashAnimator != null)
        {
            slashAnimator.Rebind();
            slashAnimator.Update(0f);
            slashAnimator.Play(0, 0, 0f);
            slashAnimator.Update(0f);
        }

        if (slashComponent != null)
            slashComponent.RefreshBoostVisual();

        if (slashCollider != null)
            slashCollider.enabled = true;

        if (slashComponent != null)
            slashComponent.BeginProjectileClearWindow();

        // 状态在视觉、动画、碰撞体和清弹窗口都启动后才置为攻击中，便于异常时统一回滚。
        queuedAttack = false;
        attackInProgress = true;
        attackStartedAt = Time.unscaledTime;
        LogState("攻击开始。");
    }

    private void RotateAttackToMouse()
    {
        if (Camera.main == null)
            return;

        Vector2 difference = Camera.main.ScreenToWorldPoint(Input.mousePosition) - transform.position;
        float rotZ = Mathf.Atan2(difference.y, difference.x) * Mathf.Rad2Deg;
        transform.rotation = Quaternion.Euler(0, 0, rotZ);
    }

    private void ForceEndAttack(string reason)
    {
        LogState("强制结束攻击：" + reason + "。");

        if (slashComponent != null && slashTransform != null && slashTransform.gameObject.activeSelf)
        {
            slashComponent.EndAttack();
            return;
        }

        ForceStopAttackVisual();
        FinishAttackCycle(reason);
    }

    private void HandleSlashEnded()
    {
        FinishAttackCycle("animation_event");
    }

    /// <summary>
    /// 收尾一次近战攻击。
    /// 不管是动画正常结束、被武器切换打断、玩家受击取消还是超时兜底，
    /// 都应走这个统一出口，确保碰撞体关闭、状态位清理、缓冲输入不会残留。
    /// </summary>
    private void FinishAttackCycle(string reason)
    {
        if (!attackInProgress)
            return;

        // 攻击结束后立刻尝试消费仍有效的缓冲输入，实现轻量连击手感。
        attackInProgress = false;
        ForceStopAttackVisual();
        LogState("攻击结束：" + reason + "。");
        TryConsumeQueuedAttack();
    }

    private void ForceStopAttackVisual()
    {
        // 关闭碰撞体和 Slash 物体，防止动画结束后仍保留伤害判定。
        if (slashCollider != null)
            slashCollider.enabled = false;

        if (slashTransform != null)
            slashTransform.gameObject.SetActive(false);
    }

    private void CacheReferences()
    {
        // 允许美术层级缺少固定命名时退回第一个子物体，提高预制体兼容性。
        if (slashTransform == null)
        {
            slashTransform = transform.Find("Slash");
            if (slashTransform == null && transform.childCount > 0)
                slashTransform = transform.GetChild(0);
        }

        if (slashTransform != null)
        {
            if (slashAnimator == null)
                slashAnimator = slashTransform.GetComponent<Animator>();
            if (slashCollider == null)
                slashCollider = slashTransform.GetComponent<Collider2D>();
            if (slashComponent == null)
                slashComponent = slashTransform.GetComponent<Slash>();
        }

        if (playerHealth == null)
            playerHealth = GetComponentInParent<PlayerHealth>();
        if (playerMovement == null)
            playerMovement = GetComponentInParent<PlayerMovement>();
        if (weaponSwitcher == null)
            weaponSwitcher = GetComponent<PlayerWeaponSwitcher>();

        SubscribeSlash();
    }

    private bool IsMeleeModeActive()
    {
        return weaponSwitcher == null || weaponSwitcher.IsMeleeActive;
    }

    private void SubscribeSlash()
    {
        if (slashSubscribed || slashComponent == null)
            return;

        slashComponent.AttackEnded += HandleSlashEnded;
        slashSubscribed = true;
    }

    private void UnsubscribeSlash()
    {
        if (!slashSubscribed || slashComponent == null)
            return;

        slashComponent.AttackEnded -= HandleSlashEnded;
        slashSubscribed = false;
    }

    private void ClearQueuedAttack(string reason)
    {
        if (!queuedAttack)
            return;

        queuedAttack = false;
        LogState("已清除缓存攻击：" + reason + "。");
    }

    public void CancelAttackState(string reason)
    {
        // 武器切换、禁用或外部打断时调用：同时清掉缓冲和当前 Slash，避免跨模式遗留判定。
        ClearQueuedAttack(reason);

        if (attackInProgress)
            ForceEndAttack(reason);
        else
            ForceStopAttackVisual();

        attackInProgress = false;
    }

    private void LogState(string message)
    {
        if (!combatDebugLogging)
            return;

        bool hurtRecovering = playerHealth != null && playerHealth.IsHurtRecovering;
        bool rolling = playerMovement != null && playerMovement.IsRolling;
        bool slashActive = slashTransform != null && slashTransform.gameObject.activeSelf;
        bool uiBlocked = uiManager != null && uiManager.IsGameplayInputBlocked();

        Debug.Log(
            "[PlayerAttack] " + message +
            " | 已缓存=" + queuedAttack +
            " 攻击中=" + attackInProgress +
            " 受伤恢复=" + hurtRecovering +
            " 翻滚中=" + rolling +
            " Slash激活=" + slashActive +
            " UI阻塞=" + uiBlocked);
    }
}
