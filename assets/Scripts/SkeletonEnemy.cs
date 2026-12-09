// 代码说明：骷髅敌人：近战状态机敌人，围绕玩家分位移动并攻击。
// 所在路径：Assets\Scripts\SkeletonEnemy.cs

using UnityEngine;

/// <summary>
/// 标准近战骷髅。
/// 在感知距离内追击玩家，优先占据近战槽位，进入攻击距离后按 StatefulEnemy 的攻击延迟/冷却结算伤害。
/// </summary>
[RequireComponent(typeof(SpriteRenderer))]
public class SkeletonEnemy : StatefulEnemy
{
    [Header("行为")]
    public float idleDuration = 0.8f;
    public float chaseDistance = 6f;

    [Header("音效")]
    public AudioClip attackSound;

    [Header("视觉效果")]
    public float flashDuration = 0.1f;

    private float idleTimer;
    private bool canSeePlayer;
    private float flashTimer;

    protected override void Start()
    {
        base.Start();
        idleTimer = idleDuration;
    }

    protected override void Update()
    {
        base.Update();
        UpdateFlashEffect();
    }

    protected override void StateUpdate()
    {
        // 这个覆盖版本增加“感知距离”和“巡逻式 Idle 等待”，避免骷髅在远距离无条件追玩家。
        if (target == null || isDead)
            return;

        float distance = Vector2.Distance(transform.position, target.position);
        canSeePlayer = distance <= chaseDistance;

        // 骷髅只在感知范围内追击；追击时优先抢占玩家周围分位点，避免近战单位重叠。
        switch (currentState)
        {
            case EnemyState.Idle:
                idleTimer -= Time.deltaTime;
                if (canSeePlayer && idleTimer <= 0f)
                {
                    ChangeState(EnemyState.Move);
                }
                break;
            case EnemyState.Move:
                if (!canSeePlayer)
                {
                    ChangeState(EnemyState.Idle);
                    idleTimer = idleDuration;
                    return;
                }

                if (!MoveToMeleeSlot(1.35f, 8))
                    MoveToTarget();
                if (distance <= attackRange)
                {
                    ChangeState(EnemyState.Attack);
                }
                break;
            case EnemyState.Attack:
                attackTimer += Time.deltaTime;
                if (!attackHitTriggered && attackTimer >= attackDelay)
                {
                    PerformAttack();
                    attackHitTriggered = true;
                }
                if (attackTimer >= attackCooldown)
                {
                    ChangeState(distance <= attackRange ? EnemyState.Attack : EnemyState.Move);
                }
                break;
            case EnemyState.Hurt:
                if (animator.IsAnimationComplete())
                {
                    ChangeState(canSeePlayer ? EnemyState.Move : EnemyState.Idle);
                }
                break;
            case EnemyState.Die:
                break;
        }
    }

    protected override void OnTakenDamageEffect()
    {
        ApplyFlashEffect();
    }

    protected override void PerformAttack()
    {
        // 伤害仍由基类做距离和受击锁判断，这里只叠加骷髅自己的攻击音效。
        base.PerformAttack();
        if (attackSound != null)
        {
            AudioSource.PlayClipAtPoint(attackSound, transform.position, 0.3f);
        }
    }

    protected override void ChangeState(EnemyState newState)
    {
        base.ChangeState(newState);

        if (newState == EnemyState.Idle)
        {
            idleTimer = idleDuration;
        }
    }

    private void ApplyFlashEffect()
    {
        // 骷髅使用 SpriteRenderer 材质闪白表现硬直，不额外改变状态机逻辑。
        if (spriteRenderer != null)
        {
            spriteRenderer.material.SetFloat("_FlashAmount", 1);
            flashTimer = flashDuration;
        }
    }

    private void UpdateFlashEffect()
    {
        if (flashTimer > 0f)
        {
            flashTimer -= Time.deltaTime;
            if (flashTimer <= 0f && spriteRenderer != null)
            {
                spriteRenderer.material.SetFloat("_FlashAmount", 0);
            }
        }
    }
}
