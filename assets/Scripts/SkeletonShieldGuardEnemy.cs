// 代码说明：骷髅盾兵：具有冲刺、格挡玩家投射物和近战追击行为。
// 所在路径：Assets\Scripts\SkeletonShieldGuardEnemy.cs

using UnityEngine;
using System.Collections;

/// <summary>
/// 盾兵骷髅。
/// 在近战追击基础上增加冲刺攻击和正面投射物格挡：冲刺负责压迫玩家，格挡负责抵消玩家远程弹并打断当前冲刺。
/// </summary>
public class SkeletonShieldGuardEnemy : StatefulEnemy, IPlayerProjectileBlocker
{
    [Header("冲刺攻击")]
    public float chargeTriggerDistance = 5f;   // 进入追踪范围
    public float chargeAttackRange = 3f;        // 触发冲刺的距离
    public float chargeDistance = 3.5f;         // 每次攻击冲刺的固定距离
    public float chargeSpeed = 8f;              // 冲刺速度
    public float chargeAttackCooldown = 3f;      // 攻击冷却时间

    [Header("盾牌格挡")]
    public float projectileBlockCooldown = 0.2f;
    [Range(-1f, 1f)] public float projectileBlockFacingThreshold = 0.1f;
    [Min(1)] public int projectileBlockStartFrame = 5;

    private bool isCharging;
    private bool isProjectileBlocking;
    private float chargeCooldownTimer;
    private float projectileBlockCooldownTimer;
    private Rigidbody2D rb;

    protected override void Awake()
    {
        base.Awake();
        rb = GetComponent<Rigidbody2D>();
        hurtDuration = 0.2f; // 减短受击停顿
    }

    protected override void UpdateHurtTimer()
    {
        if (isCharging) return; // 冲刺期间保持攻击锁，避免受击锁被自动清除。
        base.UpdateHurtTimer();
    }

    /// <summary>
    /// 盾兵状态机：兼顾追击、冲刺、受击和投射物格挡。
    /// 冲刺前会检查视线，防止隔墙冲刺。
    /// </summary>
    protected override void StateUpdate()
    {
        if (target == null || isDead)
            return;

        if (projectileBlockCooldownTimer > 0f)
            projectileBlockCooldownTimer -= Time.deltaTime;

        if (isProjectileBlocking)
        {
            if (animator.IsAnimationComplete())
                EndProjectileBlock();
            return;
        }

        float distance = Vector2.Distance(transform.position, target.position);

        // 冷却计时
        if (chargeCooldownTimer > 0f)
            chargeCooldownTimer -= Time.deltaTime;

        switch (currentState)
        {
            case EnemyState.Idle:
                if (distance <= chargeTriggerDistance)
                    ChangeState(EnemyState.Move);
                break;

            case EnemyState.Move:
                if (!isCharging)
                {
                    if (distance <= chargeAttackRange && chargeCooldownTimer <= 0f)
                    {
                        // 进入攻击范围且冷却完毕，执行冲刺
                        if (EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
                        {
                            isCharging = true;
                            StartCoroutine(ChargeAttackRoutine());
                        }
                        else if (!MoveToMeleeSlot(1.6f, 8))
                        {
                            MoveToTarget();
                        }
                    }
                    else if (!MoveToMeleeSlot(1.6f, 8))
                    {
                        MoveToTarget();
                    }
                }
                break;

            case EnemyState.Hurt:
                if (animator.IsAnimationComplete())
                    ChangeState(EnemyState.Move);
                break;

            case EnemyState.Die:
                break;
        }
    }

    /// <summary>
    /// 盾兵冲刺协程：按动画阶段锁定方向、快速位移并检测命中。
    /// 冲刺过程中如果下一步不可走，会提前结束以避免穿墙。
    /// </summary>
    private IEnumerator ChargeAttackRoutine()
    {
        if (target == null || isDead)
        {
            isCharging = false;
            yield break;
        }

        // 锁定朝向玩家当前位置的方向，冲刺全程不改变
        Vector2 chargeDir = ((Vector2)target.position - (Vector2)transform.position).normalized;
        if (spriteRenderer != null)
            spriteRenderer.flipX = chargeDir.x < 0;

        // 播放攻击动画（只播一次）
        animator.SetState(AnimationState.Attack, true);
        isAttack = true;

        Vector3 startPos = transform.position;
        Vector3 endPos = startPos + (Vector3)(chargeDir * chargeDistance);

        // 用时间精确控制三段边界，避免帧索引轮询的执行顺序竞争问题
        // 攻击动画共 12 帧，12fps 时每帧 1/12 秒。
        // 阶段一：第 1~6 帧  (0~5)  = 6 帧 = 0.500 秒
        // 阶段二：第 7~9 帧  (6~8)  = 3 帧 = 0.250 秒
        // 阶段三：第 10~12 帧(9~11) = 3 帧 = 0.250 秒
        float fps = Mathf.Max(animator.framesPerSecond, 1f);
        float phase1Duration = 6f / fps;
        float phase2Duration = 3f / fps;

        // 阶段一：静止等待蓄力帧结束。
        float elapsed = 0f;
        while (!isDead && elapsed < phase1Duration)
        {
            elapsed += Time.deltaTime;
            yield return null;
        }

        // 阶段二：冲刺移动，严格限定在第二阶段时长内。
        elapsed = 0f;
        bool damageDealt = false;
        RoundTerrainManager terrain = FindObjectOfType<RoundTerrainManager>();

        while (!isDead && elapsed < phase2Duration)
        {
            elapsed += Time.deltaTime;
            Vector3 next = Vector3.MoveTowards(transform.position, endPos, chargeSpeed * Time.deltaTime);
            if (terrain != null && !terrain.IsWorldPositionWalkable(next, 0))
                break;
            // 同时更新 transform 和 rb，确保渲染位置与物理位置在同一帧生效
            transform.position = next;
            if (rb != null)
                rb.position = next;

            // 冲刺到一半时检测伤害
            float traveled = Vector3.Distance(startPos, transform.position);
            if (!damageDealt && traveled >= chargeDistance * 0.5f)
            {
                damageDealt = true;
                base.PerformAttack();
            }

            yield return null;
        }

        // 阶段二结束：不再继续移动，后续只等待动画自然收尾。
        if (!damageDealt)
            base.PerformAttack();

        // 阶段三：在当前位置等待动画自然播完。
        while (!isDead && !animator.IsAnimationComplete())
            yield return null;

        isAttack = false;
        isCharging = false;
        chargeCooldownTimer = chargeAttackCooldown; // 冷却期间仍可移动追玩家

        // 强制重置状态机以绕过 ChangeState 的同状态守卫
        if (!isDead)
        {
            currentState = EnemyState.Idle;
            ChangeState(EnemyState.Move);
        }
    }

    public override void TakenDamage(int _amount)
    {
        if (isCharging)
        {
            StopAllCoroutines();
            isCharging = false;
            isAttack = false;
            chargeCooldownTimer = chargeAttackCooldown;
        }

        base.TakenDamage(_amount);
    }

    public bool TryBlockPlayerProjectile(PlayerProjectile projectile, Collider2D hitCollider, Vector2 projectileDirection)
    {
        // 由玩家投射物命中时回调；只有非死亡/非硬直/非格挡状态且冷却结束时才允许进入格挡。
        if (isDead || isProjectileBlocking || currentState == EnemyState.Die || currentState == EnemyState.Hurt)
            return false;

        if (projectileBlockCooldownTimer > 0f || !IsProjectileInShieldArc(projectileDirection))
            return false;

        // 格挡优先级高于冲刺：命中盾面时立即停掉冲刺协程，避免同一帧既位移又播放格挡。
        if (isCharging)
        {
            StopAllCoroutines();
            isCharging = false;
            isAttack = false;
            chargeCooldownTimer = chargeAttackCooldown;
        }

        FaceProjectileSource(projectileDirection);
        isProjectileBlocking = true;
        projectileBlockCooldownTimer = projectileBlockCooldown;

        if (rb != null)
        {
            rb.velocity = Vector2.zero;
            rb.angularVelocity = 0f;
        }

        animator.SetStateAtFrame(AnimationState.Block, projectileBlockStartFrame - 1, true);
        return true;
    }

    private void EndProjectileBlock()
    {
        // 格挡动画播完后强制回到 Move，继续追击或重新选择冲刺时机。
        isProjectileBlocking = false;
        if (isDead)
            return;

        currentState = EnemyState.Idle;
        ChangeState(EnemyState.Move);
    }

    private bool IsProjectileInShieldArc(Vector2 projectileDirection)
    {
        // 用点乘判断投射物来源是否位于盾兵正面；threshold 越高，要求越接近正前方。
        if (projectileDirection.sqrMagnitude <= 0.0001f)
            return true;

        Vector2 frontDirection = GetFrontDirection();
        Vector2 sourceDirection = -projectileDirection.normalized;
        return Vector2.Dot(frontDirection, sourceDirection) >= projectileBlockFacingThreshold;
    }

    private Vector2 GetFrontDirection()
    {
        if (spriteRenderer == null)
            return Vector2.right;

        return spriteRenderer.flipX ? Vector2.left : Vector2.right;
    }

    private void FaceProjectileSource(Vector2 projectileDirection)
    {
        // 格挡前先转向弹源，保证视觉上的盾牌朝向和实际格挡方向一致。
        if (spriteRenderer == null || projectileDirection.sqrMagnitude <= 0.0001f)
            return;

        Vector2 sourceDirection = -projectileDirection.normalized;
        spriteRenderer.flipX = sourceDirection.x < 0f;
    }
}
