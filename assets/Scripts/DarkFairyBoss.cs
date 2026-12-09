// 代码说明：Dark Fairy Boss 主逻辑：控制 Boss 状态机、二阶段、血条、施法、召唤和死亡。
// 所在路径：Assets\Scripts\DarkFairyBoss.cs

using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.Serialization;
using UnityEngine.UI;

[RequireComponent(typeof(SpriteRenderer))]
[RequireComponent(typeof(Rigidbody2D))]
[RequireComponent(typeof(Collider2D))]
/// <summary>
/// Dark Fairy Boss 主控制器。
/// 手动加载 Resources 精灵帧并驱动 Boss 状态机，覆盖移动、传送、施法、近战、二阶段召唤、受伤、变身和死亡。
/// </summary>
public class DarkFairyBoss : MonoBehaviour, ITakenDamage
{
    private enum BossState
    {
        // Transform 是阶段切换状态；Die 是终态，其余状态由 Update 中的计时器和动画完成度驱动。
        Idle,
        Move,
        TeleportOut,
        TeleportIn,
        SpellCast,
        CloseAttack,
        SummonSpirits,
        Hurt,
        Transform,
        Die
    }

    private static readonly int FlashAmountId = Shader.PropertyToID("_FlashAmount");

    [Header("引用")]
    [FormerlySerializedAs("projectilePrefab")]
    [SerializeField] private GameObject summonPrefab;
    [SerializeField] private GameObject explosionEffect;
    [SerializeField] private GameObject hitEffect;

    [Header("资源路径")]
    [SerializeField] private string phase1ResourceRoot = "Enemies/DarkFairy/Phase1";
    [SerializeField] private string phase2ResourceRoot = "Enemies/DarkFairy/Phase2";
    [SerializeField] private string transformResourcePath = "Enemies/DarkFairy/Transform";
    [SerializeField] private string phase1SpellResourcePath = "Enemies/DarkFairy/Phase1/Spell";
    [SerializeField] private string phase2SpellResourcePath = "Enemies/DarkFairy/Phase2/Spell";

    [Header("基础数值")]
    [SerializeField] private int maxHp = 300;
    [SerializeField] private float phaseTwoHealthRatio = 0.5f;
    [SerializeField] private float moveSpeed = 1.8f;
    [SerializeField] private float preferredMinDistance = 3f;
    [SerializeField] private float preferredMaxDistance = 7f;
    [SerializeField] private float contactDamageCooldown = 1f;

    [Header("血条")]
    [SerializeField] private bool showHealthBar = true;
    [SerializeField] private Vector2 screenHealthBarSize = new Vector2(520f, 14f);
    [SerializeField] private float screenHealthBarTopOffset = 18f;
    [SerializeField] private Color healthBarBackgroundColor = new Color(0.08f, 0.05f, 0.09f, 0.85f);
    [SerializeField] private Color phaseOneHealthColor = new Color(0.78f, 0.16f, 0.78f, 0.95f);
    [SerializeField] private Color phaseTwoHealthColor = new Color(0.95f, 0.12f, 0.2f, 0.95f);

    [Header("法术攻击")]
    [SerializeField] private float attackCooldown = 2.4f;
    [SerializeField] private int spellDamage = 1;
    [SerializeField] private float spellSpawnHeight = 1.6f;
    [SerializeField] private float spellHitRadius = 0.85f;

    [Header("近身攻击")]
    [SerializeField] private int closeAttackDamage = 1;
    [SerializeField] private float closeAttackRange = 1.8f;

    [Header("召唤攻击")]
    [SerializeField] private int summonDamage = 1;
    [SerializeField] private int phase2SummonCount = 2;
    [SerializeField] private int maxActiveSummons = 4;
    [SerializeField] private float summonHeightOffset = 1.8f;
    [SerializeField] private float summonHorizontalSpacing = 0.85f;
    [SerializeField] private float phase2SummonChance = 0.45f;

    [Header("传送")]
    [SerializeField] private bool useTeleportMovement = true;
    [SerializeField] private float teleportDistance = 4.5f;
    [SerializeField] private float teleportCooldown = 3f;

    private SpriteRenderer spriteRenderer;
    private Rigidbody2D rb;
    private EnemyPathAgent pathAgent;
    private Transform target;

    private Sprite[] phase1IdleFrames;
    private Sprite[] phase1TeleportFrames;
    private Sprite[] phase1TeleportInFrames;
    private Sprite[] phase1CastFrames;
    private Sprite[] phase1CloseAttackFrames;
    private Sprite[] phase1HurtFrames;
    private Sprite[] phase2IdleFrames;
    private Sprite[] phase2CastFrames;
    private Sprite[] phase2SummonFrames;
    private Sprite[] phase2HurtFrames;
    private Sprite[] phase2DieFrames;
    private Sprite[] transformFrames;

    private Sprite[] currentFrames;
    private float currentAnimationFps = 12f;
    private bool currentAnimationLoop = true;
    private float animationTimer;
    private int animationFrameIndex;
    private bool animationCompleted;

    private readonly List<DarkFairyProjectile> activeSummons = new List<DarkFairyProjectile>();

    private BossState currentState;
    private float stateTimer;
    private float attackTimer;
    private float contactDamageTimer;
    private float teleportTimer;
    private int currentHp;
    private bool phaseTwoActive;
    private bool attackReleased;
    private bool isDead;
    private bool isDamaged;
    private GameObject healthBarCanvasObject;
    private RectTransform healthBarFillRect;
    private Image healthBarFillImage;

    public bool isAttack
    {
        get => isDamaged;
        set => isDamaged = value;
    }

    private void Awake()
    {
        // Boss 不使用 Animator Controller，而是在运行时加载 Sprite[]，所以 Awake 阶段先准备渲染/物理/寻路和帧资源。
        spriteRenderer = GetComponent<SpriteRenderer>();
        rb = GetComponent<Rigidbody2D>();
        pathAgent = GetComponent<EnemyPathAgent>();
        if (pathAgent == null)
            pathAgent = gameObject.AddComponent<EnemyPathAgent>();
        LoadAnimationFrames();
    }

    private void Start()
    {
        // Start 负责战斗实例初始化：血量、玩家引用、Boss 血条和初始 Idle 状态。
        currentHp = maxHp;
        target = GameObject.FindGameObjectWithTag("Player")?.transform;
        InitializeHealthBar();
        UpdateHealthBar();
        ChangeState(BossState.Idle, true);
    }

    /// <summary>
    /// Boss 每帧状态机入口。
    /// Dark Fairy 的行为由状态驱动：移动/传送/施法/近战/召唤/变身/死亡互斥执行，
    /// 因此 Update 只负责推进当前状态和动画，不在多个地方同时发起技能。
    /// </summary>
    private void Update()
    {
        UpdateAnimation();

        if (currentState == BossState.Die)
            return;

        stateTimer += Time.deltaTime;
        contactDamageTimer -= Time.deltaTime;

        // 这些状态由动画完成度驱动，完成前不进入常规移动/攻击决策。
        switch (currentState)
        {
            case BossState.Hurt:
                if (animationCompleted)
                {
                    ClearFlash();
                    isAttack = false;
                    ChangeState(BossState.Idle);
                }
                return;
            case BossState.Transform:
                if (animationCompleted)
                {
                    phaseTwoActive = true;
                    isAttack = false;
                    UpdateHealthBar();
                    ChangeState(BossState.Idle);
                }
                return;
            case BossState.TeleportOut:
                UpdateTeleportOutState();
                return;
            case BossState.TeleportIn:
                UpdateTeleportInState();
                return;
        }

        if (isDead)
            return;

        attackTimer += Time.deltaTime;
        teleportTimer -= Time.deltaTime;

        if (target == null)
        {
            target = GameObject.FindGameObjectWithTag("Player")?.transform;
            return;
        }

        CleanupSummons();
        FaceTarget();

        // 常规战斗循环：等待冷却、调整距离，然后根据阶段选择施法、近战或召唤。
        switch (currentState)
        {
            case BossState.Idle:
                UpdateIdleState();
                break;
            case BossState.Move:
                UpdateMoveState();
                break;
            case BossState.SpellCast:
                UpdateSpellCastState();
                break;
            case BossState.CloseAttack:
                UpdateCloseAttackState();
                break;
            case BossState.SummonSpirits:
                UpdateSummonState();
                break;
        }
    }

    /// <summary>
    /// 待机状态会决定下一步是重新站位还是发起攻击。
    /// Boss 需要维持 preferredMinDistance 到 preferredMaxDistance 的作战距离，
    /// 太近会后撤，太远会靠近，距离合适才进入技能决策。
    /// </summary>
    private void UpdateIdleState()
    {
        if (attackTimer >= attackCooldown)
        {
            BeginAttack();
            return;
        }

        float distance = Vector2.Distance(transform.position, target.position);
        bool outsidePreferredRange = distance < preferredMinDistance || distance > preferredMaxDistance;
        if (!outsidePreferredRange)
            return;

        if (!phaseTwoActive && useTeleportMovement && teleportTimer <= 0f)
        {
            ChangeState(BossState.TeleportOut);
            return;
        }

        ChangeState(BossState.Move);
    }

    private void UpdateMoveState()
    {
        float distance = Vector2.Distance(transform.position, target.position);

        if (attackTimer >= attackCooldown)
        {
            BeginAttack();
            return;
        }

        MoveToPreferredDistance(distance);

        if (distance >= preferredMinDistance && distance <= preferredMaxDistance)
        {
            ChangeState(BossState.Idle);
        }
    }

    private void UpdateTeleportOutState()
    {
        if (!animationCompleted)
            return;

        TeleportAroundTarget();
        teleportTimer = teleportCooldown;
        ChangeState(BossState.TeleportIn, true);
    }

    private void UpdateTeleportInState()
    {
        if (animationCompleted)
        {
            ChangeState(BossState.Idle);
        }
    }

    private void UpdateSpellCastState()
    {
        // 法术释放点按动画总时长的比例计算，保证不同阶段帧数变化时命中节奏仍跟随动画。
        float animationLength = GetCurrentAnimationLength();
        float releaseThreshold = animationLength > 0f ? animationLength * 0.78f : 0.2f;

        if (!attackReleased && stateTimer >= releaseThreshold)
        {
            SpawnSpellAbovePlayer();
            attackReleased = true;
        }

        if (animationCompleted)
        {
            ChangeState(BossState.Idle);
        }
    }

    private void UpdateCloseAttackState()
    {
        // 近战命中点比法术更靠前，表现为挥击前段命中，而不是动画结束才结算。
        float animationLength = GetCurrentAnimationLength();
        float hitThreshold = animationLength > 0f ? animationLength * 0.32f : 0.12f;

        if (!attackReleased && stateTimer >= hitThreshold)
        {
            PerformCloseAttack();
            attackReleased = true;
        }

        if (animationCompleted)
        {
            ChangeState(BossState.Idle);
        }
    }

    private void UpdateSummonState()
    {
        // 召唤物生成同样绑定动画进度，避免进入状态瞬间就刷出幽灵。
        float animationLength = GetCurrentAnimationLength();
        float releaseThreshold = animationLength > 0f ? animationLength * 0.72f : 0.2f;

        if (!attackReleased && stateTimer >= releaseThreshold)
        {
            SummonSpiritsAbovePlayer();
            attackReleased = true;
        }

        if (animationCompleted)
        {
            ChangeState(BossState.Idle);
        }
    }

    /// <summary>
    /// 根据当前阶段、距离和召唤物数量选择 Boss 的下一次攻击。
    /// 一阶段偏施法/近战，二阶段会加入更高权重的召唤行为。
    /// </summary>
    /// <summary>
    /// Boss 技能选择入口。
    /// 第一阶段主要在传送、远程法术和近战之间切换；第二阶段会加入召唤。
    /// 这里集中判断距离、冷却、召唤数量上限，避免多个技能在同一帧同时释放。
    /// </summary>
    private void BeginAttack()
    {
        attackTimer = 0f;

        float distance = target == null ? float.MaxValue : Vector2.Distance(transform.position, target.position);
        if (!phaseTwoActive)
        {
            ChangeState(distance <= closeAttackRange ? BossState.CloseAttack : BossState.SpellCast, true);
            return;
        }

        bool canSummon = summonPrefab != null && activeSummons.Count < maxActiveSummons;
        if (canSummon && UnityEngine.Random.value < phase2SummonChance)
        {
            ChangeState(BossState.SummonSpirits, true);
        }
        else
        {
            ChangeState(BossState.SpellCast, true);
        }
    }

    /// <summary>
    /// 让 Boss 保持与玩家的理想战斗距离。
    /// 距离过近时后撤，距离过远时靠近，并优先使用路径代理避免卡墙。
    /// </summary>
    /// <summary>
    /// 将 Boss 拉回理想作战距离。
    /// 优先使用 EnemyPathAgent 绕开地形障碍；如果寻路失败，才退回简单方向移动，
    /// 这样能减少 Boss 被新地形卡住后完全不行动的情况。
    /// </summary>
    private void MoveToPreferredDistance(float distance)
    {
        Vector2 toTarget = target.position - transform.position;
        Vector2 moveDirection = Vector2.zero;

        if (distance > preferredMaxDistance)
        {
            moveDirection = toTarget.normalized;
        }
        else if (distance < preferredMinDistance)
        {
            moveDirection = (-toTarget).normalized;
        }

        float correctionDistance = Mathf.Max(1f, Mathf.Abs(distance - Mathf.Clamp(distance, preferredMinDistance, preferredMaxDistance)));
        Vector2 destination = rb.position + moveDirection * correctionDistance;
        bool moved = pathAgent != null && pathAgent.MoveTo(destination, moveSpeed);
        if (!moved)
            rb.MovePosition(rb.position + moveDirection * moveSpeed * Time.deltaTime);
    }

    /// <summary>
    /// 在玩家周围选择可走位置进行传送，避免 Boss 传送进墙体或不可达区域。
    /// </summary>
    /// <summary>
    /// 在玩家周围寻找传送落点。
    /// 传送点不是完全随机，而是借助战术采样选择可行走位置，
    /// 既保证视觉上的突然性，也避免直接传进墙体、障碍或不可玩区域。
    /// </summary>
    private void TeleportAroundTarget()
    {
        if (target == null)
            return;

        if (EnemyTacticalPositioning.TryFindBossTeleportPoint(target.position, teleportDistance, out Vector3 safePoint))
        {
            transform.position = safePoint;
            if (rb != null)
                rb.position = safePoint;
            return;
        }

        Vector2 offset = UnityEngine.Random.insideUnitCircle.normalized * teleportDistance;
        if (offset.sqrMagnitude < 0.01f)
            offset = Vector2.right * teleportDistance;

        transform.position = (Vector2)target.position + offset;
        if (rb != null)
            rb.position = transform.position;
    }

    /// <summary>
    /// 在玩家上方生成 Boss 法术落点。
    /// 实际伤害由 DarkFairySpell 根据动画进度触发，而不是生成瞬间立刻命中。
    /// </summary>
    /// <summary>
    /// 生成延迟落点法术。
    /// 法术对象只负责表现和最终命中判定，Boss 本体在动画接近释放帧时实例化它，
    /// 这样玩家能通过前摇读到技能，而不是在施法开始瞬间立刻受伤。
    /// </summary>
    private void SpawnSpellAbovePlayer()
    {
        if (target == null)
            return;

        string spellPath = phaseTwoActive ? phase2SpellResourcePath : phase1SpellResourcePath;
        Vector3 spawnPosition = target.position + Vector3.up * spellSpawnHeight;

        GameObject spellObject = new GameObject(phaseTwoActive ? "DarkFairySpellPhase2" : "DarkFairySpellPhase1");
        spellObject.transform.position = spawnPosition;
        spellObject.transform.localScale = transform.localScale;

        SpriteRenderer spellRenderer = spellObject.AddComponent<SpriteRenderer>();
        spellRenderer.sortingLayerID = spriteRenderer.sortingLayerID;
        spellRenderer.sortingOrder = spriteRenderer.sortingOrder + 1;

        DarkFairySpell spell = spellObject.AddComponent<DarkFairySpell>();
        spell.Initialize(spellPath, spellDamage, spellHitRadius, hitEffect, spellRenderer);
    }

    private void PerformCloseAttack()
    {
        // 近战只在当前距离仍然有效时结算，玩家在出手前撤出范围就不会受伤。
        if (target == null)
            return;

        float distance = Vector2.Distance(transform.position, target.position);
        if (distance > closeAttackRange)
            return;

        ITakenDamage damageable = target.GetComponent<ITakenDamage>();
        if (damageable == null || damageable.isAttack)
            return;

        damageable.TakenDamage(closeAttackDamage);

        if (hitEffect != null)
        {
            Instantiate(hitEffect, target.position, Quaternion.identity);
        }

        FindObjectOfType<CameraController>()?.CameraShake(0.35f);
    }

    /// <summary>
    /// 二阶段召唤 Dark Fairy spirit，并限制同时存在的召唤物数量。
    /// </summary>
    /// <summary>
    /// 二阶段召唤灵体。
    /// 召唤物数量会受 maxActiveSummons 限制，防止场上投射物无限堆叠；
    /// 横向排布围绕玩家展开，用于压缩玩家走位空间而不是单点秒杀。
    /// </summary>
    private void SummonSpiritsAbovePlayer()
    {
        if (summonPrefab == null || target == null)
            return;

        CleanupSummons();

        int desiredCount = phase2SummonCount;
        int availableSlots = Mathf.Max(0, maxActiveSummons - activeSummons.Count);
        int summonCount = Mathf.Min(desiredCount, availableSlots);
        if (summonCount <= 0)
            return;

        Vector3 center = target.position + Vector3.up * summonHeightOffset;
        float totalWidth = summonHorizontalSpacing * Mathf.Max(0, summonCount - 1);

        for (int i = 0; i < summonCount; i++)
        {
            float offsetX = summonCount == 1 ? 0f : -totalWidth * 0.5f + summonHorizontalSpacing * i;
            Vector3 spawnPosition = center + Vector3.right * offsetX;
            GameObject summonObject = Instantiate(summonPrefab, spawnPosition, Quaternion.identity);
            DarkFairyProjectile summon = summonObject.GetComponent<DarkFairyProjectile>();
            if (summon != null)
            {
                summon.Initialize(summonDamage, gameObject);
                activeSummons.Add(summon);
            }
        }
    }

    /// <summary>
    /// Boss 受伤入口：更新血量、刷新血条，并在达到阈值时触发二阶段变身。
    /// </summary>
    /// <summary>
    /// Boss 受伤入口。
    /// 这里同时处理扣血、闪白反馈、血条刷新和二阶段阈值切换；
    /// 变身只触发一次，避免多段伤害在同一帧反复进入 PhaseTwo。
    /// </summary>
    public void TakenDamage(int amount)
    {
        if (isDead || currentState == BossState.Transform || currentState == BossState.Die)
            return;

        currentHp -= amount;
        currentHp = Mathf.Max(currentHp, 0);
        isAttack = true;
        ApplyFlash();

        int phaseTwoThreshold = GetPhaseTwoThreshold();
        if (!phaseTwoActive && currentHp <= phaseTwoThreshold)
        {
            currentHp = Mathf.Max(currentHp, phaseTwoThreshold);
            UpdateHealthBar();
            ChangeState(BossState.Transform, true);
            return;
        }

        if (currentHp <= 0)
        {
            UpdateHealthBar();
            Die();
            return;
        }

        UpdateHealthBar();
        ChangeState(BossState.Hurt, true);
    }

    private void Die()
    {
        // Boss 死亡时清理所有仍存活的召唤物和血条，避免胜利后场景残留可伤害对象。
        isDead = true;
        isAttack = true;
        ClearFlash();
        DestroyActiveSummons();
        UpdateHealthBar();
        if (healthBarCanvasObject != null)
            healthBarCanvasObject.SetActive(false);

        if (explosionEffect != null)
        {
            Instantiate(explosionEffect, transform.position, Quaternion.identity);
        }

        ChangeState(BossState.Die, true);
        StartCoroutine(DestroyAfterDelay(Mathf.Max(GetCurrentAnimationLength(), 0.8f)));
    }

    private IEnumerator DestroyAfterDelay(float delay)
    {
        yield return new WaitForSeconds(delay);
        Destroy(gameObject);
    }

    /// <summary>
    /// Boss 状态切换统一入口。
    /// 所有状态的计时器、释放标记和动画都在这里重置，
    /// 避免某个技能残留 attackReleased 或 stateTimer 影响下一个状态。
    /// </summary>
    private void ChangeState(BossState newState, bool force = false)
    {
        if (!force && currentState == newState)
            return;

        // Boss 使用资源帧手动播放动画；切状态时同步清理计时器和“已释放攻击”标记。
        currentState = newState;
        stateTimer = 0f;
        attackReleased = false;

        switch (newState)
        {
            case BossState.Idle:
                rb.velocity = Vector2.zero;
                PlayFrames(phaseTwoActive ? phase2IdleFrames : phase1IdleFrames, phaseTwoActive ? 8f : 12f, true, force);
                break;
            case BossState.Move:
                PlayFrames(phaseTwoActive ? phase2IdleFrames : phase1IdleFrames, phaseTwoActive ? 8f : 12f, true, force);
                break;
            case BossState.TeleportOut:
                rb.velocity = Vector2.zero;
                PlayFrames(phase1TeleportFrames, 18f, false, force);
                break;
            case BossState.TeleportIn:
                rb.velocity = Vector2.zero;
                PlayFrames(phase1TeleportInFrames, 18f, false, force);
                break;
            case BossState.SpellCast:
                rb.velocity = Vector2.zero;
                PlayFrames(phaseTwoActive ? phase2CastFrames : phase1CastFrames, 12f, false, force);
                break;
            case BossState.CloseAttack:
                rb.velocity = Vector2.zero;
                PlayFrames(phase1CloseAttackFrames, 14f, false, force);
                break;
            case BossState.SummonSpirits:
                rb.velocity = Vector2.zero;
                PlayFrames(phase2SummonFrames, 12f, false, force);
                break;
            case BossState.Hurt:
                rb.velocity = Vector2.zero;
                PlayFrames(phaseTwoActive ? phase2HurtFrames : phase1HurtFrames, 10f, false, force);
                break;
            case BossState.Transform:
                rb.velocity = Vector2.zero;
                PlayFrames(transformFrames, 14f, false, force);
                break;
            case BossState.Die:
                rb.velocity = Vector2.zero;
                PlayFrames(phase2DieFrames.Length > 0 ? phase2DieFrames : transformFrames, 12f, false, force);
                break;
        }
    }

    private int GetPhaseTwoThreshold()
    {
        float safeRatio = Mathf.Clamp01(phaseTwoHealthRatio);
        return Mathf.Clamp(Mathf.CeilToInt(maxHp * safeRatio), 1, Mathf.Max(1, maxHp));
    }

    /// <summary>
    /// 运行时创建 Boss 专属血条，避免普通关卡 UI 依赖不存在的 Boss 对象。
    /// </summary>
    private void InitializeHealthBar()
    {
        if (!showHealthBar || healthBarCanvasObject != null)
            return;

        healthBarCanvasObject = new GameObject("Dark Fairy Boss Health UI");
        Canvas canvas = healthBarCanvasObject.AddComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        canvas.sortingOrder = 200;

        CanvasScaler scaler = healthBarCanvasObject.AddComponent<CanvasScaler>();
        scaler.uiScaleMode = CanvasScaler.ScaleMode.ConstantPixelSize;
        scaler.scaleFactor = 1f;

        GameObject root = new GameObject("Boss Health Bar");
        root.transform.SetParent(healthBarCanvasObject.transform, false);
        RectTransform rootRect = root.AddComponent<RectTransform>();
        Vector2 barSize = GetFixedHealthBarSize();
        rootRect.anchorMin = new Vector2(0.5f, 1f);
        rootRect.anchorMax = new Vector2(0.5f, 1f);
        rootRect.pivot = new Vector2(0.5f, 1f);
        rootRect.anchoredPosition = new Vector2(0f, -screenHealthBarTopOffset);
        rootRect.sizeDelta = barSize;

        GameObject background = new GameObject("Background");
        background.transform.SetParent(root.transform, false);
        RectTransform backgroundRect = background.AddComponent<RectTransform>();
        backgroundRect.anchorMin = Vector2.zero;
        backgroundRect.anchorMax = Vector2.one;
        backgroundRect.offsetMin = Vector2.zero;
        backgroundRect.offsetMax = Vector2.zero;
        Image backgroundImage = background.AddComponent<Image>();
        backgroundImage.color = healthBarBackgroundColor;
        backgroundImage.raycastTarget = false;

        GameObject fill = new GameObject("Fill");
        fill.transform.SetParent(root.transform, false);
        healthBarFillRect = fill.AddComponent<RectTransform>();
        healthBarFillRect.anchorMin = Vector2.zero;
        healthBarFillRect.anchorMax = Vector2.one;
        healthBarFillRect.offsetMin = Vector2.zero;
        healthBarFillRect.offsetMax = Vector2.zero;
        healthBarFillImage = fill.AddComponent<Image>();
        healthBarFillImage.color = phaseOneHealthColor;
        healthBarFillImage.type = Image.Type.Simple;
        healthBarFillImage.raycastTarget = false;
    }

    /// <summary>
    /// 按当前血量缩放 Boss 血条填充宽度，并根据阶段切换血条颜色。
    /// </summary>
    private void UpdateHealthBar()
    {
        if (healthBarFillRect == null || healthBarFillImage == null)
            return;

        float fillAmount = maxHp > 0 ? Mathf.Clamp01((float)currentHp / maxHp) : 0f;
        healthBarFillRect.anchorMin = Vector2.zero;
        healthBarFillRect.anchorMax = new Vector2(fillAmount, 1f);
        healthBarFillRect.offsetMin = Vector2.zero;
        healthBarFillRect.offsetMax = Vector2.zero;
        healthBarFillImage.color = phaseTwoActive ? phaseTwoHealthColor : phaseOneHealthColor;
    }

    private Vector2 GetFixedHealthBarSize()
    {
        float maxWidth = Mathf.Max(240f, Screen.width - 160f);
        float width = Mathf.Clamp(screenHealthBarSize.x, 240f, maxWidth);
        float height = Mathf.Clamp(screenHealthBarSize.y, 8f, 24f);
        return new Vector2(width, height);
    }

    private void OnDestroy()
    {
        if (healthBarCanvasObject != null)
            Destroy(healthBarCanvasObject);
    }

    /// <summary>
    /// 从 Resources 加载各阶段动画帧。
    /// Dark Fairy 没使用 Animator Controller，而是直接按 Sprite 数组播放，
    /// 因此加载、排序和反向帧都必须在脚本中维护。
    /// </summary>
    private void LoadAnimationFrames()
    {
        // Resources 路径字符串是资源加载契约，不能本地化；这里只按阶段和动作分别加载帧数组。
        phase1IdleFrames = LoadSortedSprites($"{phase1ResourceRoot}/Idle");
        phase1TeleportFrames = LoadSortedSprites($"{phase1ResourceRoot}/Move");
        phase1TeleportInFrames = ReverseFrames(phase1TeleportFrames);
        phase1CastFrames = LoadSortedSprites($"{phase1ResourceRoot}/Cast");
        phase1CloseAttackFrames = LoadSortedSprites($"{phase1ResourceRoot}/CloseAttack");
        phase1HurtFrames = LoadSortedSprites($"{phase1ResourceRoot}/Hurt");

        phase2IdleFrames = LoadSortedSprites($"{phase2ResourceRoot}/Idle");
        phase2CastFrames = LoadSortedSprites($"{phase2ResourceRoot}/Cast");
        phase2SummonFrames = LoadSortedSprites($"{phase2ResourceRoot}/SummonSpirits");
        phase2HurtFrames = LoadSortedSprites($"{phase2ResourceRoot}/Hurt");
        phase2DieFrames = LoadSortedSprites($"{phase2ResourceRoot}/Die");
        transformFrames = LoadSortedSprites(transformResourcePath);
    }

    private Sprite[] LoadSortedSprites(string resourcesPath)
    {
        // 精灵按名称前缀和尾部数字排序，保证切片导入顺序变化时动画仍按帧号播放。
        return Resources.LoadAll<Sprite>(resourcesPath)
            .Where(sprite => sprite != null)
            .OrderBy(sprite => GetNamePrefix(sprite.name), StringComparer.OrdinalIgnoreCase)
            .ThenBy(sprite => GetTrailingNumber(sprite.name))
            .ThenBy(sprite => sprite.name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private Sprite[] ReverseFrames(Sprite[] frames)
    {
        if (frames == null || frames.Length == 0)
            return Array.Empty<Sprite>();

        Sprite[] reversed = new Sprite[frames.Length];
        for (int i = 0; i < frames.Length; i++)
        {
            reversed[i] = frames[frames.Length - 1 - i];
        }

        return reversed;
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

    private void PlayFrames(Sprite[] frames, float fps, bool loop, bool forceRestart = false)
    {
        if (!forceRestart && currentFrames == frames)
            return;

        currentFrames = frames;
        currentAnimationFps = fps;
        currentAnimationLoop = loop;
        animationTimer = 0f;
        animationFrameIndex = 0;
        animationCompleted = currentFrames == null || currentFrames.Length == 0;

        if (currentFrames != null && currentFrames.Length > 0)
        {
            spriteRenderer.sprite = currentFrames[0];
        }
    }

    private void UpdateAnimation()
    {
        if (currentFrames == null || currentFrames.Length == 0 || animationCompleted)
            return;

        animationTimer += Time.deltaTime;
        float frameDuration = 1f / Mathf.Max(currentAnimationFps, 1f);
        if (animationTimer < frameDuration)
            return;

        animationTimer -= frameDuration;
        animationFrameIndex++;

        if (animationFrameIndex >= currentFrames.Length)
        {
            if (currentAnimationLoop)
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

        return currentFrames.Length / Mathf.Max(currentAnimationFps, 1f);
    }

    private void FaceTarget()
    {
        if (target == null || spriteRenderer == null)
            return;

        spriteRenderer.flipX = target.position.x < transform.position.x;
    }

    private void CleanupSummons()
    {
        activeSummons.RemoveAll(summon => summon == null);
    }

    private void DestroyActiveSummons()
    {
        for (int i = 0; i < activeSummons.Count; i++)
        {
            if (activeSummons[i] != null)
            {
                Destroy(activeSummons[i].gameObject);
            }
        }

        activeSummons.Clear();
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

    private void OnCollisionStay2D(Collision2D collision)
    {
        // Boss 本体接触伤害带冷却，避免物理持续接触时每帧扣血。
        if (contactDamageTimer > 0f)
            return;

        Collider2D other = collision.collider;
        if (!other.CompareTag("Player"))
            return;

        ITakenDamage damageable = other.GetComponent<ITakenDamage>();
        if (damageable == null || damageable.isAttack)
            return;

        if (hitEffect != null)
        {
            Instantiate(hitEffect, transform.position, Quaternion.identity);
        }

        FindObjectOfType<CameraController>()?.CameraShake(0.4f);
        damageable.TakenDamage(1);
        contactDamageTimer = contactDamageCooldown;
    }
}
