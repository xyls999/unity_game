// 代码说明：弓箭手箭矢：负责飞行、命中墙体/角色后的爆炸与销毁。
// 所在路径：Assets\Scripts\Arrow.cs

using UnityEngine;
using UnityEngine.Tilemaps;

/// <summary>
/// 弓箭手发射的箭矢。
/// 生成后短暂关闭碰撞体并忽略发射者，随后负责玩家命中、墙体命中、镜头震动和自毁。
/// </summary>
public class Arrow : MonoBehaviour
{
    public float damage = 1f;
    public GameObject hitEffect;

    private const float ArrowHitRadius = 0.04f;
    private static readonly Vector2 ArrowHitOffset = new Vector2(0.06f, 0f);

    private Collider2D archerColliderToIgnore;
    private Collider2D arrowCollider;
    private Vector3 previousPosition;

    private void Start()
    {
        // 刚生成时箭通常还贴近弓箭手，短暂禁用触发器可以避免出生帧误判。
        previousPosition = transform.position;

        arrowCollider = GetComponent<Collider2D>();
        if (arrowCollider != null)
        {
            ConfigureHitCollider();
            arrowCollider.enabled = false;
            StartCoroutine(ReenableColliderAfterDelay(0.08f));
        }
    }

    private void Update()
    {
        StopIfWallWasCrossed();
        previousPosition = transform.position;
    }

    public void SetArcherToIgnore(Collider2D archerCollider)
    {
        // ArcherEnemy 生成箭后把自己的 Collider 传进来，形成“只忽略发射者”的局部规则。
        archerColliderToIgnore = archerCollider;
        if (archerColliderToIgnore != null && arrowCollider != null)
        {
            Physics2D.IgnoreCollision(archerColliderToIgnore, arrowCollider);
        }
    }

    private System.Collections.IEnumerator ReenableColliderAfterDelay(float delay)
    {
        yield return new WaitForSeconds(delay);
        if (arrowCollider != null)
            arrowCollider.enabled = true;
    }

    /// <summary>
    /// 配置箭矢碰撞体为触发器，避免箭刚生成时和弓箭手自身碰撞。
    /// </summary>
    private void ConfigureHitCollider()
    {
        CircleCollider2D circleCollider = arrowCollider as CircleCollider2D;
        if (circleCollider == null)
            return;

        circleCollider.radius = ArrowHitRadius;
        circleCollider.offset = ArrowHitOffset;
    }

    /// <summary>
    /// 箭矢命中入口：处理玩家、墙体和障碍物碰撞，并触发爆炸/销毁。
    /// </summary>
    private void OnTriggerEnter2D(Collider2D other)
    {
        // 忽略发射这支箭的弓箭手，避免刚离弦就命中自己。
        if (other == archerColliderToIgnore)
            return;

        if (ProjectileCollisionUtility.IsWallOrObstacle(other))
        {
            if (hitEffect != null) Instantiate(hitEffect, transform.position, Quaternion.identity);
            Destroy(gameObject);
            return;
        }

        if (other.CompareTag("Player"))
        {
            ITakenDamage damageable = other.GetComponent<ITakenDamage>();
            if (damageable != null)
            {
                damageable.TakenDamage((int)damage);
                if (hitEffect != null) Instantiate(hitEffect, transform.position, Quaternion.identity);
                // 命中玩家后尝试触发镜头震动，找不到控制器也不影响伤害结算。
                var cam = FindObjectOfType<CameraController>();
                if (cam != null) cam.CameraShake(0.3f);
                Destroy(gameObject);
            }
        }
    }

    private void StopIfWallWasCrossed()
    {
        // Rigidbody 速度较高时 Trigger 可能跨过薄墙；用上一帧到当前帧的射线补一次墙体命中。
        if (ProjectileCollisionUtility.TryHitWallBetween(previousPosition, transform.position, arrowCollider, out RaycastHit2D hit))
        {
            if (hitEffect != null)
                Instantiate(hitEffect, hit.point, Quaternion.identity);

            Destroy(gameObject);
        }
    }
}

public static class ProjectileCollisionUtility
{
    /// <summary>
    /// 投射物共享的墙体/障碍物识别逻辑。
    /// 兼容 Tag 为 Wall、对象名含 Wall 或 Block 的旧场景对象，避免每种投射物各写一套判断。
    /// </summary>
    public static bool IsWallOrObstacle(Collider2D collider)
    {
        if (collider == null)
            return false;

        Transform cursor = collider.transform;
        while (cursor != null)
        {
            if (HasTag(cursor, "Wall") || HasNameToken(cursor, "Wall") || HasNameToken(cursor, "Block"))
                return true;

            cursor = cursor.parent;
        }

        return false;
    }

    private static bool HasTag(Transform target, string tag)
    {
        if (target == null)
            return false;

        try
        {
            return target.CompareTag(tag);
        }
        catch (UnityException)
        {
            return false;
        }
    }

    private static bool HasNameToken(Transform target, string token)
    {
        return target != null && target.name.IndexOf(token, System.StringComparison.OrdinalIgnoreCase) >= 0;
    }

    public static bool TryHitWallBetween(Vector2 from, Vector2 to, Collider2D selfCollider, out RaycastHit2D hit)
    {
        // 射线检测只用于墙体补偿，不处理玩家命中，避免绕过各投射物自己的伤害/无敌判断。
        Vector2 delta = to - from;
        float distance = delta.magnitude;
        if (distance <= 0.0001f)
        {
            hit = default;
            return false;
        }

        RaycastHit2D[] hits = Physics2D.RaycastAll(from, delta / distance, distance);
        for (int i = 0; i < hits.Length; i++)
        {
            Collider2D hitCollider = hits[i].collider;
            if (hitCollider == null || hitCollider == selfCollider)
                continue;

            if (IsWallOrObstacle(hitCollider))
            {
                hit = hits[i];
                return true;
            }
        }

        hit = default;
        return false;
    }
}
