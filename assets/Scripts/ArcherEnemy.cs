// 代码说明：弓箭手敌人：负责保持距离、寻找射击位置并发射箭矢。
// 所在路径：Assets\Scripts\ArcherEnemy.cs

using UnityEngine;

/// <summary>
/// 弓箭手远程敌人。
/// 核心设计是“保持距离再攻击”：太远追击、太近后撤、视线或站位差时重新找射击点，最后按攻击动画节奏生成箭矢。
/// </summary>
public class ArcherEnemy : StatefulEnemy
{
    [Header("弓箭手行为")]
    public GameObject arrowPrefab;
    public float keepDistance = 4f;
    public float shootingRange = 10f;
    public float arrowSpeed = 12f;
    [SerializeField] private float idealShootDistance = 6.2f;
    [SerializeField] private float repositionInterval = 1.2f;
    [SerializeField] private float goodEnoughRangedScore = 6f;

    private float repositionTimer;

    /// <summary>
    /// 弓箭手状态机：距离过远时追击，距离过近时后撤，视线/站位不好时重新找射击点。
    /// </summary>
    protected override void StateUpdate()
    {
        // 远程单位不使用基类的简单“到攻击距离就打”，而是把站位质量纳入 Move 状态决策。
        if (target == null || isDead)
            return;

        repositionTimer -= Time.deltaTime;
        float distance = Vector2.Distance(transform.position, target.position);

        switch (currentState)
        {
            case EnemyState.Idle:
                if (distance <= shootingRange)
                {
                    ChangeState(EnemyState.Move);
                }
                break;
            case EnemyState.Move:
                if (distance > shootingRange)
                {
                    MoveToTarget();
                }
                else if (distance < keepDistance)
                {
                    MoveAwayFromTarget();
                }
                else if (ShouldReposition())
                {
                    MoveToBestRangedPosition();
                }
                else
                {
                    ChangeState(EnemyState.Attack);
                }
                break;
            case EnemyState.Attack:
                attackTimer += Time.deltaTime;
                if (!attackHitTriggered && attackTimer >= attackDelay)
                {
                    // attackDelay 对齐拉弓/放箭的关键帧，避免进入 Attack 状态瞬间就生成箭矢。
                    PerformAttack();
                    attackHitTriggered = true;
                }
                if (attackTimer >= attackCooldown)
                {
                    ChangeState(EnemyState.Move);
                }
                break;
            case EnemyState.Hurt:
                if (animator.IsAnimationComplete())
                {
                    ChangeState(EnemyState.Move);
                }
                break;
        }
    }

    /// <summary>
    /// 当玩家靠得太近时沿可走路径后撤，保持远程敌人的安全距离。
    /// </summary>
    protected void MoveAwayFromTarget()
    {
        if (target == null) return;
        Vector2 direction = (transform.position - target.position).normalized;
        bool moved = pathAgent != null && pathAgent.MoveAwayFrom(target.position, keepDistance, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, (Vector2)transform.position + direction, moveSpeed * Time.deltaTime);
        if (spriteRenderer != null)
            spriteRenderer.flipX = direction.x < 0;
        animator.SetState(AnimationState.Walk);
    }

    /// <summary>
    /// 发射箭矢，并在发射前确认玩家没有被墙体遮挡。
    /// </summary>
    protected override void PerformAttack()
    {
        if (target == null || arrowPrefab == null)
            return;

        if (!EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
        {
            ChangeState(EnemyState.Move);
            return;
        }

        Vector2 direction = (target.position - transform.position).normalized;
        // 生成点向前偏移，减少箭矢刚生成时和弓箭手碰撞体重叠。
        Vector3 spawnPos = transform.position + (Vector3)(direction * 0.8f);
        GameObject arrow = Instantiate(arrowPrefab, spawnPos, Quaternion.identity);

        // 如果仍然重叠，就沿射击方向小步前推，直到脱离碰撞或达到尝试上限。
        Collider2D archerCol = GetComponent<Collider2D>();
        Collider2D arrowCol = arrow.GetComponent<Collider2D>();
        if (archerCol != null && arrowCol != null)
        {
            const int maxAttempts = 6;
            int attempts = 0;
            while (arrowCol.bounds.Intersects(archerCol.bounds) && attempts < maxAttempts)
            {
                spawnPos += (Vector3)(direction * 0.15f);
                arrow.transform.position = spawnPos;
                attempts++;
            }
            Physics2D.IgnoreCollision(archerCol, arrowCol);
        }

        // 同步给 Arrow 脚本，后续触发检测也能忽略发射者。
        Arrow arrowScript = arrow.GetComponent<Arrow>();
        if (arrowScript != null)
        {
            arrowScript.SetArcherToIgnore(archerCol);
        }

        Rigidbody2D rb = arrow.GetComponent<Rigidbody2D>();
        if (rb != null)
        {
            float angle = Mathf.Atan2(direction.y, direction.x) * Mathf.Rad2Deg;
            arrow.transform.rotation = Quaternion.AngleAxis(angle, Vector3.forward);
            rb.velocity = direction * arrowSpeed;
        }
    }

    /// <summary>
    /// 判断当前射击位置是否需要调整，避免弓箭手在差位置持续攻击。
    /// </summary>
    private bool ShouldReposition()
    {
        // repositionTimer 限制站位评分频率，避免每帧采样造成性能浪费和敌人抖动。
        if (target == null)
            return false;

        if (!EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
            return true;

        if (repositionTimer > 0f)
            return false;

        repositionTimer = repositionInterval;
        float currentScore = EnemyTacticalPositioning.ScoreRangedPosition(
            transform.position,
            target.position,
            transform.position,
            keepDistance,
            idealShootDistance,
            shootingRange);
        return currentScore < goodEnoughRangedScore;
    }

    /// <summary>
    /// 移动到评分最高的远程攻击点；找不到时退回到后撤逻辑。
    /// </summary>
    private void MoveToBestRangedPosition()
    {
        if (target == null)
            return;

        if (!EnemyTacticalPositioning.TryFindBestRangedPosition(
            transform.position,
            target.position,
            keepDistance,
            idealShootDistance,
            shootingRange,
            out Vector3 bestPosition,
            out _))
        {
            MoveAwayFromTarget();
            return;
        }

        bool moved = pathAgent != null && pathAgent.MoveToTacticalPoint(bestPosition, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, bestPosition, moveSpeed * Time.deltaTime);
        if (spriteRenderer != null)
            spriteRenderer.flipX = target.position.x < transform.position.x;
        animator.SetState(AnimationState.Walk);
    }
}
