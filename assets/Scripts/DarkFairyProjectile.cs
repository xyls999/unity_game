// 代码说明：Dark Fairy 召唤物/投射物：控制追踪、接触伤害、受击和生命周期。
// 所在路径：Assets\Scripts\DarkFairyProjectile.cs

using System;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

[RequireComponent(typeof(SpriteRenderer))]
[RequireComponent(typeof(Collider2D))]
[RequireComponent(typeof(Rigidbody2D))]
/// <summary>
/// Dark Fairy 二阶段召唤的追踪幽灵。
/// 它既是敌方投射物也是可被攻击的小单位：出生动画后追踪玩家，接触造成伤害，受击可硬直，死亡播放消散动画。
/// </summary>
public class DarkFairyProjectile : MonoBehaviour, ITakenDamage
{
    private enum SpiritState
    {
        // Summoned 播出生动画，Chase 执行追踪和接触伤害，Hurt 短暂硬直，Die 等待死亡动画后销毁。
        Summoned,
        Chase,
        Hurt,
        Die
    }

    private static readonly int FlashAmountId = Shader.PropertyToID("_FlashAmount");

    [Header("幽灵数值")]
    [SerializeField] private int maxHp = 2;
    [SerializeField] private float chaseSpeed = 2.4f;
    [SerializeField] private int contactDamage = 1;
    [SerializeField] private float contactDamageCooldown = 0.9f;
    [SerializeField] private float summonLifetime = 10f;

    [Header("动画")]
    [SerializeField] private float animationFps = 12f;
    [SerializeField] private string resourcesRoot = "Enemies/DarkFairy/Spirits";
    [SerializeField] private GameObject hitEffect;

    private Rigidbody2D rb;
    private SpriteRenderer spriteRenderer;
    private Transform target;
    private GameObject owner;

    private Sprite[] summonFrames;
    private Sprite[] idleFrames;
    private Sprite[] hurtFrames;
    private Sprite[] dieFrames;
    private Sprite[] currentFrames;

    private SpiritState currentState;
    private float animationTimer;
    private int animationFrameIndex;
    private bool animationCompleted;
    private float stateTimer;
    private float touchCooldownTimer;
    private float lifeTimer;
    private int currentHp;
    private bool isDead;
    private bool damageLocked;
    private Collider2D spiritCollider;

    public bool isAttack
    {
        get => damageLocked;
        set => damageLocked = value;
    }

    private void Awake()
    {
        // 召唤物使用触发器和无重力 Rigidbody，避免被物理碰撞推开，只由脚本控制追踪位移。
        rb = GetComponent<Rigidbody2D>();
        spriteRenderer = GetComponent<SpriteRenderer>();
        LoadAnimationFrames();

        spiritCollider = GetComponent<Collider2D>();
        if (spiritCollider != null)
        {
            spiritCollider.isTrigger = true;
        }

        if (rb != null)
        {
            rb.gravityScale = 0f;
            rb.freezeRotation = true;
        }
    }

    private void OnEnable()
    {
        ResetSpirit();
    }

    /// <summary>
    /// 灵体投射物的状态推进入口。
    /// 召唤前摇结束后进入追踪状态；追踪期间会累计寿命并持续尝试靠近玩家；
    /// 受伤和死亡状态会优先播放动画，避免被击杀后仍继续造成碰撞伤害。
    /// </summary>
    private void Update()
    {
        UpdateAnimation();

        if (currentState == SpiritState.Die)
            return;

        stateTimer += Time.deltaTime;
        touchCooldownTimer -= Time.deltaTime;
        lifeTimer -= Time.deltaTime;

        // 召唤物有最大存活时间，避免 Boss 战中残留过多追踪单位。
        if (lifeTimer <= 0f && !isDead)
        {
            Die();
            return;
        }

        if (target == null)
        {
            target = GameObject.FindGameObjectWithTag("Player")?.transform;
        }

        switch (currentState)
        {
            case SpiritState.Summoned:
                if (animationCompleted)
                {
                    ChangeState(SpiritState.Chase, true);
                }
                break;
            case SpiritState.Chase:
                UpdateChaseState();
                break;
            case SpiritState.Hurt:
                if (animationCompleted)
                {
                    ClearFlash();
                    isAttack = false;
                    ChangeState(SpiritState.Chase, true);
                }
                break;
        }
    }

    /// <summary>
    /// Boss 生成灵体后的初始化入口。
    /// ownerObject 用来忽略施法者自身碰撞，damageOverride 让 Boss 可以按阶段调整召唤物伤害，
    /// 而不需要为每个阶段维护不同 prefab。
    /// </summary>
    public void Initialize(int damageOverride, GameObject ownerObject)
    {
        // Boss 生成时注入伤害和 owner，owner 用于接触检测时忽略召唤者本体。
        owner = ownerObject;
        if (damageOverride > 0)
        {
            contactDamage = damageOverride;
        }

        ResetSpirit();
    }

    public void TakenDamage(int amount)
    {
        if (isDead || currentState == SpiritState.Die)
            return;

        currentHp -= amount;
        isAttack = true;
        ApplyFlash();

        if (currentHp <= 0)
        {
            Die();
            return;
        }

        ChangeState(SpiritState.Hurt, true);
    }

    private void ResetSpirit()
    {
        // 兼容未来对象池复用：每次启用/初始化都重置血量、锁、寿命和初始动画状态。
        currentHp = maxHp;
        isDead = false;
        isAttack = false;
        stateTimer = 0f;
        touchCooldownTimer = 0f;
        lifeTimer = summonLifetime;
        target = GameObject.FindGameObjectWithTag("Player")?.transform;
        ClearFlash();
        ChangeState(SpiritState.Summoned, true);
    }

    /// <summary>
    /// 追踪玩家的运行逻辑。
    /// 灵体会朝目标移动但不会使用复杂寻路，它本身是压迫走位的临时威胁；
    /// 如果目标丢失或寿命耗尽，会进入死亡流程清理。
    /// </summary>
    private void UpdateChaseState()
    {
        if (target == null)
            return;

        // 追踪时用射线补偿高速穿墙：如果本帧路径穿过墙体，直接在碰撞点死亡。
        Vector2 direction = (target.position - transform.position);
        if (direction.sqrMagnitude > 0.001f)
        {
            direction.Normalize();
            Vector2 nextPosition = rb.position + direction * chaseSpeed * Time.deltaTime;
            if (ProjectileCollisionUtility.TryHitWallBetween(rb.position, nextPosition, spiritCollider, out RaycastHit2D hit))
            {
                transform.position = hit.point;
                Die();
                return;
            }

            rb.MovePosition(nextPosition);
            spriteRenderer.flipX = direction.x < 0f;
        }
    }

    /// <summary>
    /// 灵体状态切换统一入口。
    /// 每次切状态都会重置计时和动画帧，确保召唤、追踪、受伤、死亡的表现不会互相残留。
    /// </summary>
    private void ChangeState(SpiritState newState, bool forceRestart = false)
    {
        if (!forceRestart && currentState == newState)
            return;

        currentState = newState;
        stateTimer = 0f;

        switch (newState)
        {
            case SpiritState.Summoned:
                PlayFrames(summonFrames, false, forceRestart);
                break;
            case SpiritState.Chase:
                PlayFrames(idleFrames, true, forceRestart);
                break;
            case SpiritState.Hurt:
                PlayFrames(hurtFrames, false, forceRestart);
                break;
            case SpiritState.Die:
                PlayFrames(dieFrames, false, forceRestart);
                rb.velocity = Vector2.zero;
                break;
        }
    }

    private void Die()
    {
        // 进入死亡后只保留动画播放，不再追踪或造成接触伤害。
        if (isDead)
            return;

        isDead = true;
        isAttack = true;
        ClearFlash();
        ChangeState(SpiritState.Die, true);
        float delay = Mathf.Max(GetCurrentAnimationLength(), 0.6f);
        Destroy(gameObject, delay);
    }

    /// <summary>
    /// 持续接触玩家时造成伤害。
    /// 使用 Stay 而不是 Enter，是为了处理玩家和灵体已经重叠生成/移动的情况；
    /// touchCooldownTimer 防止每帧都扣血，形成可控的持续接触伤害。
    /// </summary>
    private void OnTriggerStay2D(Collider2D other)
    {
        if (currentState != SpiritState.Chase || touchCooldownTimer > 0f)
            return;

        // 忽略召唤者本体；碰到墙体则自毁，碰到玩家按接触冷却结算伤害。
        if (owner != null && other.gameObject == owner)
            return;

        if (ProjectileCollisionUtility.IsWallOrObstacle(other))
        {
            Die();
            return;
        }

        if (!other.CompareTag("Player"))
            return;

        ITakenDamage damageable = other.GetComponent<ITakenDamage>();
        if (damageable == null || damageable.isAttack)
            return;

        damageable.TakenDamage(contactDamage);
        touchCooldownTimer = contactDamageCooldown;

        if (hitEffect != null)
        {
            Instantiate(hitEffect, other.transform.position, Quaternion.identity);
        }

        FindObjectOfType<CameraController>()?.CameraShake(0.25f);
    }

    /// <summary>
    /// 加载灵体动画帧。
    /// 与 Boss 一样，这里使用 Resources 中的 Sprite 序列手动播放，
    /// 所以必须保证帧排序稳定，否则召唤/死亡动画会乱序。
    /// </summary>
    private void LoadAnimationFrames()
    {
        // Resources 路径是美术资源约定，Summoned/Idle/Hurt/Die 四组帧对应 SpiritState。
        summonFrames = LoadSortedSprites($"{resourcesRoot}/Summoned");
        idleFrames = LoadSortedSprites($"{resourcesRoot}/Idle");
        hurtFrames = LoadSortedSprites($"{resourcesRoot}/Hurt");
        dieFrames = LoadSortedSprites($"{resourcesRoot}/Die");
    }

    private Sprite[] LoadSortedSprites(string resourcesPath)
    {
        return Resources.LoadAll<Sprite>(resourcesPath)
            .Where(sprite => sprite != null)
            .OrderBy(sprite => GetNamePrefix(sprite.name), StringComparer.OrdinalIgnoreCase)
            .ThenBy(sprite => GetTrailingNumber(sprite.name))
            .ThenBy(sprite => sprite.name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private string GetNamePrefix(string spriteName)
    {
        if (string.IsNullOrEmpty(spriteName))
            return string.Empty;

        int index = spriteName.Length - 1;
        while (index >= 0 && char.IsDigit(spriteName[index]))
        {
            index--;
        }

        return spriteName.Substring(0, index + 1);
    }

    private int GetTrailingNumber(string spriteName)
    {
        if (string.IsNullOrEmpty(spriteName))
            return int.MaxValue;

        Match match = Regex.Match(spriteName, @"(\d+)$");
        if (!match.Success)
            return int.MaxValue;

        return int.TryParse(match.Groups[1].Value, out int value) ? value : int.MaxValue;
    }

    private void PlayFrames(Sprite[] frames, bool loop, bool forceRestart = false)
    {
        if (!forceRestart && currentFrames == frames)
            return;

        currentFrames = frames;
        animationTimer = 0f;
        animationFrameIndex = 0;
        animationCompleted = frames == null || frames.Length == 0;

        if (currentFrames != null && currentFrames.Length > 0)
        {
            spriteRenderer.sprite = currentFrames[0];
        }
        else
        {
            spriteRenderer.sprite = null;
        }

        if (loop)
        {
            animationCompleted = false;
        }
    }

    private void UpdateAnimation()
    {
        // Chase 状态循环播放 Idle 帧，其余状态播放到最后一帧后标记完成，由状态机决定下一步。
        if (currentFrames == null || currentFrames.Length == 0 || animationCompleted)
            return;

        animationTimer += Time.deltaTime;
        float frameDuration = 1f / Mathf.Max(animationFps, 1f);
        if (animationTimer < frameDuration)
            return;

        animationTimer -= frameDuration;
        animationFrameIndex++;

        bool loop = currentState == SpiritState.Chase;
        if (animationFrameIndex >= currentFrames.Length)
        {
            if (loop)
            {
                animationFrameIndex = 0;
            }
            else
            {
                animationFrameIndex = currentFrames.Length - 1;
                animationCompleted = true;
            }
        }

        spriteRenderer.sprite = currentFrames[animationFrameIndex];
    }

    private float GetCurrentAnimationLength()
    {
        if (currentFrames == null || currentFrames.Length == 0)
            return 0f;

        return currentFrames.Length / Mathf.Max(animationFps, 1f);
    }

    private void ApplyFlash()
    {
        if (spriteRenderer != null && spriteRenderer.material != null && spriteRenderer.material.HasProperty(FlashAmountId))
        {
            spriteRenderer.material.SetFloat(FlashAmountId, 1f);
        }
    }

    private void ClearFlash()
    {
        if (spriteRenderer != null && spriteRenderer.material != null && spriteRenderer.material.HasProperty(FlashAmountId))
        {
            spriteRenderer.material.SetFloat(FlashAmountId, 0f);
        }
    }
}
