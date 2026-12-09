// 代码说明：玩家投射物：处理玩家子弹飞行、命中、伤害和墙体碰撞。
// 所在路径：Assets\Scripts\PlayerProjectile.cs
using UnityEngine;

[RequireComponent(typeof(Rigidbody2D), typeof(Collider2D))]
public class PlayerProjectile : MonoBehaviour
{
    private enum DamageHitResult
    {
        // None 表示没有可伤害目标；Blocked 表示被盾兵等逻辑拦截但子弹仍应消失。
        None,
        Damaged,
        Blocked,
        InvulnerableTarget
    }

    public const float DefaultSpeed = 16f;
    public const float DefaultLifeTime = 2f;
    public const int DefaultDamage = 15;
    private static readonly Vector2 DefaultHitboxSize = new Vector2(0.22f, 0.18f);

    [Header("运行时数据")]
    [Tooltip("当前飞行方向，对象池复用时由 Init 重置。")]
    [SerializeField] private Vector2 direction = Vector2.right;
    [SerializeField] private float speed = DefaultSpeed;
    [SerializeField] private float lifeTime = DefaultLifeTime;
    [SerializeField] private int damage = DefaultDamage;
    [SerializeField] private bool destroyOnWall = true;

    [Header("命中反馈")]
    [Tooltip("发射者根对象，用于过滤玩家自己的碰撞体。")]
    [SerializeField] private GameObject owner;
    [Tooltip("该投射物所属对象池；为空时命中或超时会直接销毁。")]
    [SerializeField] private ObjectPool returnPool;
    [SerializeField] private GameObject impactEffect;
    [SerializeField] private ObjectPool damageNumPool;
    [SerializeField] private float impactEffectScale = 2.2f;

    [Header("命中规则")]
    [SerializeField] private LayerMask collisionLayers = ~0;
    [SerializeField] private string ownerTag = "Player";
    [Tooltip("强化散射弹使用：允许绕过目标短暂无敌，让多颗子弹都能结算。")]
    [SerializeField] private bool bypassTargetInvulnerability;

    private Rigidbody2D rb;
    private Collider2D collider2D;
    private float aliveSeconds;
    private bool initialized;

    private void Awake()
    {
        rb = GetComponent<Rigidbody2D>();
        collider2D = GetComponent<Collider2D>();

        // 玩家子弹使用触发器和连续检测，减少高速飞行时穿透目标的概率。
        if (rb != null)
        {
            rb.gravityScale = 0f;
            rb.constraints = RigidbodyConstraints2D.FreezeRotation;
            rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
            rb.interpolation = RigidbodyInterpolation2D.None;
        }

        if (collider2D != null)
        {
            collider2D.isTrigger = true;

            BoxCollider2D boxCollider = collider2D as BoxCollider2D;
            if (boxCollider != null)
                boxCollider.size = DefaultHitboxSize;
        }
    }

    public void Init(
        Vector2 moveDirection,
        int shotDamage,
        float shotSpeed,
        float shotLifeTime,
        GameObject shotOwner,
        ObjectPool pool,
        GameObject hitEffect,
        ObjectPool damagePool,
        bool bypassInvulnerability = false)
    {
        // 对象池复用时所有运行时参数都必须重新写入，避免继承上一发子弹状态。
        direction = moveDirection.sqrMagnitude > 0f ? moveDirection.normalized : Vector2.right;
        damage = shotDamage > 0 ? shotDamage : DefaultDamage;
        speed = shotSpeed > 0f ? shotSpeed : DefaultSpeed;
        lifeTime = shotLifeTime > 0f ? shotLifeTime : DefaultLifeTime;
        owner = shotOwner;
        returnPool = pool;
        impactEffect = hitEffect;
        damageNumPool = damagePool;
        bypassTargetInvulnerability = bypassInvulnerability;

        if (rb != null)
        {
            rb.velocity = Vector2.zero;
            rb.angularVelocity = 0f;
            rb.velocity = direction * speed;
        }
    }

    private void OnEnable()
    {
        // 每次激活都重新开始生命周期计时，池化回收后再次取出也能正常超时。
        if (lifeTime <= 0f)
            lifeTime = DefaultLifeTime;

        aliveSeconds = 0f;
        initialized = true;
        enabled = true;

        if (rb != null)
        {
            rb.velocity = direction * speed;
            rb.angularVelocity = 0f;
        }

        if (collider2D != null && !collider2D.isTrigger)
            collider2D.isTrigger = true;
    }

    private void OnDisable()
    {
        if (rb != null)
        {
            rb.velocity = Vector2.zero;
            rb.angularVelocity = 0f;
        }

        initialized = false;
    }

    private void Update()
    {
        if (!initialized)
            return;

        aliveSeconds += Time.deltaTime;
        if (aliveSeconds >= lifeTime)
            RecycleOrDestroy();
    }

    /// <summary>
    /// 玩家子弹命中入口：区分墙体、敌人、盾兵格挡和其他碰撞目标。
    /// </summary>
    private void OnTriggerEnter2D(Collider2D other)
    {
        if (!initialized || other == null)
            return;

        if (other.gameObject == null)
            return;

        if (!IsLayerAllowed(other.gameObject.layer))
            return;

        if (IsOwner(other.transform))
            return;

        bool shouldDestroy = false;

        // 先尝试伤害/格挡，再按墙体或阻挡标签决定是否停止飞行。
        DamageHitResult damageResult = TryDealDamage(other);

        if (damageResult == DamageHitResult.Damaged || damageResult == DamageHitResult.Blocked)
            shouldDestroy = true;
        else if (damageResult == DamageHitResult.None && ShouldStopAtHit(other.tag))
            shouldDestroy = true;

        if (shouldDestroy && destroyOnWall)
            SpawnImpactFxAndRecycle();
        else if (shouldDestroy && !destroyOnWall)
            RecycleOrDestroy();
    }

    private DamageHitResult TryDealDamage(Collider2D hitCollider)
    {
        // 从命中的碰撞体向父节点查找，兼容敌人把受击组件挂在根节点的层级。
        Transform node = hitCollider.transform;
        while (node != null)
        {
            IPlayerProjectileBlocker projectileBlocker = node.GetComponent<IPlayerProjectileBlocker>();
            if (projectileBlocker != null && projectileBlocker.TryBlockPlayerProjectile(this, hitCollider, direction))
                return DamageHitResult.Blocked;

            ITakenDamage damageTarget = node.GetComponent<ITakenDamage>();
            if (damageTarget != null)
            {
                if (damageTarget.isAttack && !bypassTargetInvulnerability)
                    return DamageHitResult.InvulnerableTarget;

                if (!TryDealBypassDamage(damageTarget))
                    damageTarget.TakenDamage(damage);

                SpawnDamageNumber(hitCollider.transform.position);
                return DamageHitResult.Damaged;
            }

            node = node.parent;
        }

        return DamageHitResult.None;
    }

    private bool TryDealBypassDamage(ITakenDamage damageTarget)
    {
        if (!bypassTargetInvulnerability)
            return false;

        // 强化三连发允许绕过目标短暂无敌，确保多颗散射弹各自能结算伤害。
        StatefulEnemy statefulEnemy = damageTarget as StatefulEnemy;
        if (statefulEnemy != null)
        {
            statefulEnemy.TakenDamage(damage, true);
            return true;
        }

        if (damageTarget.isAttack)
            damageTarget.isAttack = false;

        damageTarget.TakenDamage(damage);
        return true;
    }

    private bool ShouldStopAtHit(string tagName)
    {
        return tagName == "Enemy" || tagName == "Wall" || tagName == "Block";
    }

    private bool IsLayerAllowed(int layer)
    {
        return ((1 << layer) & collisionLayers.value) != 0;
    }

    private bool IsOwner(Transform other)
    {
        if (owner == null)
            return false;

        // 沿父级检查 owner 和 ownerTag，避免子碰撞体误伤发射者。
        Transform cursor = other;
        while (cursor != null)
        {
            if (cursor.gameObject == owner)
                return true;

            if (!string.IsNullOrEmpty(ownerTag) && cursor.CompareTag(ownerTag))
                return true;

            cursor = cursor.parent;
        }

        return false;
    }

    /// <summary>
    /// 播放命中特效后回收到对象池，若没有对象池则销毁。
    /// </summary>
    private void SpawnImpactFxAndRecycle()
    {
        if (impactEffect != null)
        {
            GameObject fx = Instantiate(impactEffect, transform.position, Quaternion.identity);
            fx.transform.localScale = Vector3.one * impactEffectScale;
            Destroy(fx, 0.5f);
        }

        RecycleOrDestroy();
    }

    private void SpawnDamageNumber(Vector3 position)
    {
        if (damageNumPool == null)
            return;

        // 伤害数字也走对象池，避免远程连射时频繁 Instantiate/Destroy。
        GameObject damageGo = damageNumPool.Get(position, Quaternion.identity);
        DamageNum damageNum = damageGo != null ? damageGo.GetComponent<DamageNum>() : null;
        if (damageNum == null)
            return;

        damageNum.Init(damageNumPool);
        damageNum.ShowDamage(damage);
    }

    /// <summary>
    /// 统一回收或销毁子弹，保证对象池和普通实例化两种模式都能工作。
    /// </summary>
    private void RecycleOrDestroy()
    {
        initialized = false;

        if (rb != null)
            rb.velocity = Vector2.zero;

        if (returnPool != null)
            returnPool.Return(gameObject);
        else
            Destroy(gameObject);
    }
}
