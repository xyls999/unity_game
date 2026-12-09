// 代码说明：玩家生命值：处理受伤、回血、死亡和护盾交互。
// 所在路径：Assets\Scripts\PlayerHealth.cs
using UnityEngine;
using System.Collections;

public class PlayerHealth : MonoBehaviour, ITakenDamage
{
    [Header("生命值")]
    [SerializeField] private int maxHp;
    [SerializeField] private int hp;
    [Header("受伤保护")]
    [Tooltip("受伤后禁止攻击/射击等动作的短恢复窗口。")]
    [SerializeField] private float hurtRecoverDuration = 0.25f;
    [Tooltip("开局保护时间，避免出生后立即被敌人或弹幕命中。")]
    [SerializeField] private float startupInvincibleTime = 3.5f;

    public bool isAttacked;
    public bool isAttack { get { return isAttacked; } set { isAttacked = value; } }

    public bool isRollingInvincible { get; private set; }
    public bool IsHurtRecovering { get; private set; }
    public bool IsDead => hp <= 0;

    private Animator anim;
    private Coroutine rollInvincibleCoroutine;
    private Coroutine hurtRecoverCoroutine;
    private PlayerShield playerShield;

    private void Start()
    {
        hp = maxHp;
        anim = GetComponent<Animator>();
        playerShield = GetComponent<PlayerShield>();
        if (playerShield == null)
            playerShield = gameObject.AddComponent<PlayerShield>();

        if (startupInvincibleTime > 0f)
            // 开局短暂无敌复用翻滚无敌通道，避免出生点附近敌人立刻造成伤害。
            SetRollInvincible(startupInvincibleTime);
    }

    public void TakenDamage(int _amount)
    {
        // 死亡、受击无敌、翻滚无敌和护盾都会吞掉本次伤害。
        if (hp <= 0 || isAttack || isRollingInvincible || (playerShield != null && playerShield.IsShieldActive))
            return;

        // 结算界面期间不再扣血，防止胜利/失败动画之后状态被额外伤害覆盖。
        var ui = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();
        if (ui != null && (ui.isGameOver || ui.isVictory))
            return;

        // 扣血、受击动画、长无敌和短动作恢复分开处理，便于移动/武器系统只读取所需状态。
        if (anim != null)
            anim.SetTrigger("isHurt");
        hp = Mathf.Max(0, hp - _amount);
        StartCoroutine(InvincibleCo());
        StartHurtRecover();
        if (ui != null)
            ui.UpdateHp(hp);
        Debug.Log("玩家受伤");

        if (ScreenFX.instance != null)
            ScreenFX.instance.DamageFlash(Color.red, 0.4f, 0.3f);

        if (hp <= 0)
        {
            if (ui != null && !ui.isGameOver)
                ui.GameOverAnimation();
            CameraController cameraController = FindObjectOfType<CameraController>();
            if (cameraController != null)
                cameraController.CameraShake(0.05f);
        }
    }

    public void Heal(int amount)
    {
        // 治疗不会超过最大生命值，并立即同步 UI。
        var ui = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();
        hp = Mathf.Min(hp + amount, maxHp);
        if (ui != null)
            ui.UpdateHp(hp);
    }

    public void SetRollInvincible(float duration)
    {
        if (duration <= 0f)
            return;

        // 翻滚或开局保护重复触发时，以最新持续时间覆盖旧协程。
        if (rollInvincibleCoroutine != null)
            StopCoroutine(rollInvincibleCoroutine);
        rollInvincibleCoroutine = StartCoroutine(RollInvincibleCo(duration));
    }

    private void StartHurtRecover()
    {
        if (hurtRecoverCoroutine != null)
            StopCoroutine(hurtRecoverCoroutine);

        hurtRecoverCoroutine = StartCoroutine(HurtRecoverCo());
    }

    private IEnumerator InvincibleCo()
    {
        // 受击后的较长无敌窗口，防止玩家被同一波敌人连续扣血。
        isAttack = true;
        yield return new WaitForSeconds(2.0f);
        isAttack = false;
    }

    private IEnumerator RollInvincibleCo(float duration)
    {
        isRollingInvincible = true;
        yield return new WaitForSeconds(duration);
        isRollingInvincible = false;
    }

    private IEnumerator HurtRecoverCo()
    {
        // 受伤恢复窗口用于阻止攻击/射击等动作，持续时间比无敌更短。
        IsHurtRecovering = true;
        yield return new WaitForSeconds(hurtRecoverDuration);
        IsHurtRecovering = false;
        hurtRecoverCoroutine = null;
    }
}
