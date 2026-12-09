// 代码说明：玩家斩击：负责近战判定、强化范围和清除敌方子弹。
// 所在路径：Assets\Scripts\Slash.cs
using System;
using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;

public class Slash : MonoBehaviour
{
    // 动画事件调用 EndAttack 后通过该事件通知 PlayerAttack 收尾，解耦动画物体和输入脚本。
    public event Action AttackEnded;

    [Header("近战伤害")]
    [SerializeField] private int minAttack, maxAttack;
    private int attackDamage;

    public GameObject damageCanvas;

    public GameObject hitEffect;
    public Transform hitTrans;

    [Header("清除敌方投射物")]
    [SerializeField] private bool clearEnemyProjectiles = true;
    [SerializeField] private float projectileClearRadius = 2.2f;
    [SerializeField] private float projectileClearWindow = 0.22f;
    [SerializeField] private float projectileClearPulseInterval = 0.03f;
    [SerializeField] private LayerMask projectileClearMask = ~0;
    [SerializeField] private GameObject projectileClearEffect;
    [SerializeField] private float projectileClearEffectScale = 1.4f;
    [SerializeField] private float boostedRangeMultiplier = 1.5f;
    [SerializeField] private float boostedEffectScaleMultiplier = 1.25f;

    private ObjectPool damageNumPool;
    private ObjectPool hitEffectPool;
    private Coroutine projectileClearRoutine;
    private bool projectileClearEffectPlayed;
    private BoxCollider2D boxCollider;
    private Vector3 baseLocalScale;
    private Vector2 baseColliderSize;
    private Vector2 baseColliderOffset;
    private float baseProjectileClearRadius;
    private bool baseRangeCached;
    private bool damageBoostActive;

    private void Start()
    {
        CacheBaseRange();

        // 近战命中特效和伤害数字统一挂到场景根节点，避免跟随玩家层级缩放。
        Transform combatFxRoot = GetOrCreateCombatFxRoot();

        damageNumPool = ObjectPool.CreatePool(damageCanvas, 20, combatFxRoot);
        if (hitEffect != null)
            hitEffectPool = ObjectPool.CreatePool(hitEffect, 10, combatFxRoot);
    }

    public void EndAttack()
    {
        // 动画事件调用这里，关闭清弹窗口并通知 PlayerAttack 结束本轮攻击。
        StopProjectileClearWindow();
        gameObject.SetActive(false);
        AttackEnded?.Invoke();
    }

    /// <summary>
    /// 在近战攻击开始时开启一个短暂清弹窗口。
    /// 这样玩家只要攻击时机接近，就能清除附近敌方投射物。
    /// </summary>
    public void BeginProjectileClearWindow()
    {
        if (!clearEnemyProjectiles)
            return;

        StopProjectileClearWindow();
        projectileClearEffectPlayed = false;
        projectileClearRoutine = StartCoroutine(ProjectileClearWindowRoutine());
    }

    /// <summary>
    /// 同时检查斩击命中点和斩击根节点附近的敌方投射物，提高近战清弹容错。
    /// </summary>
    public bool ClearEnemyProjectiles()
    {
        if (!clearEnemyProjectiles || projectileClearRadius <= 0f)
            return false;

        bool clearedAtHitPoint = ClearEnemyProjectilesAt(GetProjectileClearCenter());
        bool clearedAtSlashRoot = false;

        if (Vector2.Distance(GetProjectileClearCenter(), transform.position) > 0.1f)
            clearedAtSlashRoot = ClearEnemyProjectilesAt(transform.position);

        bool clearedAny = clearedAtHitPoint || clearedAtSlashRoot;
        if (clearedAny)
        {
            SpawnProjectileClearEffect();
            ShakeCamera(0.18f);
        }

        return clearedAny;
    }

    private IEnumerator ProjectileClearWindowRoutine()
    {
        float elapsed = 0f;
        float pulseTimer = 0f;

        // 清弹窗口内高频多次检测，弥补投射物高速移动带来的帧间错过。
        while (elapsed <= projectileClearWindow)
        {
            if (pulseTimer <= 0f)
            {
                ClearEnemyProjectiles();
                pulseTimer = projectileClearPulseInterval;
            }

            elapsed += Time.deltaTime;
            pulseTimer -= Time.deltaTime;
            yield return null;
        }

        projectileClearRoutine = null;
    }

    private void StopProjectileClearWindow()
    {
        if (projectileClearRoutine == null)
            return;

        StopCoroutine(projectileClearRoutine);
        projectileClearRoutine = null;
    }

    private bool ClearEnemyProjectilesAt(Vector2 center)
    {
        // 使用 OverlapCircleAll 做范围清弹，命中对象再由 TryClearEnemyProjectile 判断是否真是敌方弹体。
        Collider2D[] hits = Physics2D.OverlapCircleAll(center, projectileClearRadius, projectileClearMask);
        bool clearedAny = false;

        for (int i = 0; i < hits.Length; i++)
        {
            if (TryClearEnemyProjectile(hits[i]))
                clearedAny = true;
        }

        return clearedAny;
    }

    private Vector2 GetProjectileClearCenter()
    {
        if (hitTrans != null)
            return hitTrans.position;

        return transform.position;
    }

    private ITakenDamage ResolveEnemy(Collider2D other)
    {
        // 命中点可能是敌人子碰撞体，向父节点查找 ITakenDamage 才能兼容复杂敌人预制体。
        for (Transform target = other != null ? other.transform : null; target != null; target = target.parent)
        {
            ITakenDamage enemy = target.GetComponent<ITakenDamage>();
            if (enemy != null)
                return enemy;
        }

        return null;
    }

    private void OnTriggerEnter2D(Collider2D other)
    {
        // 斩击触发器同时承担敌人受击和打墙反馈；清弹逻辑在攻击窗口协程里独立轮询。
        ITakenDamage enemy = ResolveEnemy(other);
        if(enemy != null)
        {
            // 每次命中随机取近战伤害区间，并叠加全局/玩家伤害倍率。
            float mult = ResolveDamageMultiplier();
            attackDamage = (int)(UnityEngine.Random.Range(minAttack, maxAttack) * mult);

            if(!enemy.isAttack)
            {
                enemy.TakenDamage(attackDamage);
                ShakeCamera(0.4f);

                if (hitEffectPool != null)
                    hitEffectPool.Get(hitTrans.position, Quaternion.identity);
                else if (hitEffect != null)
                    Instantiate(hitEffect, hitTrans.position, Quaternion.identity);

                if (damageNumPool != null)
                {
                    DamageNum damagable = damageNumPool.Get(other.transform.position, Quaternion.identity).GetComponent<DamageNum>();
                    if (damagable != null)
                    {
                        damagable.Init(damageNumPool);
                        damagable.ShowDamage(attackDamage);
                    }
                }

                Transform enemyTransform = (enemy as Component)?.transform;
                if (enemyTransform == null)
                    return;

                Vector2 enemyPos = enemyTransform.position;
                Vector2 difference = enemyPos - (Vector2)transform.position;
                difference.Normalize();
                // 命中后轻微推开敌人，提供近战打击反馈。
                enemyTransform.position = new Vector2(enemyTransform.position.x + difference.x / 2,
                                                       enemyTransform.position.y + difference.y / 2);
            }
        }

        if(other.CompareTag("Wall"))
        {
            ShakeCamera(0.5f);

            if (hitEffectPool != null)
                hitEffectPool.Get(hitTrans.position, Quaternion.identity);
            else if (hitEffect != null)
                Instantiate(hitEffect, hitTrans.position, Quaternion.identity);
        }
    }

    /// <summary>
    /// 判断碰撞体是否属于敌方投射物，并执行销毁或对召唤物造成高额伤害。
    /// </summary>
    private bool TryClearEnemyProjectile(Collider2D hit)
    {
        if (hit == null)
            return false;

        Transform projectileRoot = FindProjectileRoot(hit.transform);
        if (projectileRoot == null)
            return false;

        DarkFairyProjectile spiritProjectile = projectileRoot.GetComponent<DarkFairyProjectile>();
        if (spiritProjectile != null)
        {
            spiritProjectile.TakenDamage(9999);
            return true;
        }

        Destroy(projectileRoot.gameObject);
        return true;
    }

    private Transform FindProjectileRoot(Transform start)
    {
        // 只清敌方投射物；玩家自己的 PlayerProjectile 明确排除。
        for (Transform current = start; current != null; current = current.parent)
        {
            if (current.GetComponent<PlayerProjectile>() != null)
                return null;

            if (current.GetComponent<WizardBullet>() != null || current.GetComponent<Arrow>() != null || current.GetComponent<DarkFairyProjectile>() != null)
                return current;
        }

        return null;
    }

    private void SpawnProjectileClearEffect()
    {
        if (projectileClearEffectPlayed)
            return;

        // 一次攻击窗口只生成一次清弹特效，避免多脉冲检测造成视觉刷屏。
        GameObject effect = projectileClearEffect != null ? projectileClearEffect : hitEffect;
        if (effect == null)
            return;

        Vector3 effectPosition = GetProjectileClearCenter();
        GameObject instance = Instantiate(effect, effectPosition, Quaternion.identity);
        float effectScale = projectileClearEffectScale * GetBoostVisualMultiplier(boostedEffectScaleMultiplier);
        instance.transform.localScale *= effectScale;
        Destroy(instance, 0.5f);
        projectileClearEffectPlayed = true;
    }

    private void ShakeCamera(float amount)
    {
        CameraController cameraController = FindObjectOfType<CameraController>();
        if (cameraController != null)
            cameraController.CameraShake(amount);
    }

    private float ResolveDamageMultiplier()
    {
        if (GameManager.instance != null)
            return GameManager.instance.damageMultiplier;

        PlayerDamageBoost boost = GetComponentInParent<PlayerDamageBoost>();
        return boost != null ? boost.DamageMultiplier : 1f;
    }

    private Transform GetOrCreateCombatFxRoot()
    {
        Scene activeScene = gameObject.scene;
        GameObject[] roots = activeScene.GetRootGameObjects();

        for (int i = 0; i < roots.Length; i++)
        {
            if (roots[i].name == "CombatFxRoot")
                return roots[i].transform;
        }

        GameObject combatFxRoot = new GameObject("CombatFxRoot");
        SceneManager.MoveGameObjectToScene(combatFxRoot, activeScene);
        combatFxRoot.transform.position = Vector3.zero;
        combatFxRoot.transform.rotation = Quaternion.identity;
        combatFxRoot.transform.localScale = Vector3.one;
        return combatFxRoot.transform;
    }

    /// <summary>
    /// 接收伤害强化状态，同步扩大斩击范围、清弹范围和强化视觉比例。
    /// </summary>
    public void SetDamageBoostActive(bool active)
    {
        CacheBaseRange();
        damageBoostActive = active;
        ApplyBoostVisualScale();

        if (active)
        {
            float multiplier = Mathf.Max(1f, boostedRangeMultiplier);
            projectileClearRadius = baseProjectileClearRadius * multiplier;

            if (boxCollider != null)
            {
                boxCollider.size = baseColliderSize;
                boxCollider.offset = baseColliderOffset;
            }

            return;
        }

        projectileClearRadius = baseProjectileClearRadius;

        if (boxCollider != null)
        {
            boxCollider.size = baseColliderSize;
            boxCollider.offset = baseColliderOffset;
        }
    }

    public void RefreshBoostVisual()
    {
        // PlayerAttack 每次出刀前调用，确保激活/停用 Slash 后视觉比例仍与强化状态一致。
        CacheBaseRange();
        ApplyBoostVisualScale();
    }

    private void ApplyBoostVisualScale()
    {
        // 这里只缩放视觉根节点，碰撞器尺寸保持基准值，避免强化结束后累计缩放误差。
        float multiplier = GetBoostVisualMultiplier(boostedRangeMultiplier);
        transform.localScale = baseLocalScale * multiplier;
    }

    private float GetBoostVisualMultiplier(float boostedMultiplier)
    {
        if (!damageBoostActive)
            return 1f;

        return Mathf.Max(1f, boostedMultiplier);
    }

    private void CacheBaseRange()
    {
        if (baseRangeCached)
            return;

        // 首次缓存原始范围，强化结束后按这些基准值恢复。
        boxCollider = GetComponent<BoxCollider2D>();
        baseLocalScale = transform.localScale;
        baseProjectileClearRadius = projectileClearRadius;

        if (boxCollider != null)
        {
            baseColliderSize = boxCollider.size;
            baseColliderOffset = boxCollider.offset;
        }

        baseRangeCached = true;
    }
}
