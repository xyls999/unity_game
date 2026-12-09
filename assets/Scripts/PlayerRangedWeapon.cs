// 代码说明：玩家远程武器：负责瞄准、射击、对象池、冷却、三连发和射击反馈。
// 所在路径：Assets\Scripts\PlayerRangedWeapon.cs
using UnityEngine;
using UnityEngine.SceneManagement;

public class PlayerRangedWeapon : MonoBehaviour
{
    private const int ProjectileVisualLayer = 8;
    private const int ProjectileSortingOrder = 50;
    private const string ProjectileSortingLayerName = "Default";

    [Header("引用")]
    [SerializeField] private Transform firePoint;
    [SerializeField] private Transform muzzleFlashPoint;
    [SerializeField] private SpriteRenderer weaponSpriteRenderer;
    [SerializeField] private GameObject projectilePrefab;
    [SerializeField] private GameObject impactEffectPrefab;
    [SerializeField] private GameObject muzzleFlashPrefab;
    [SerializeField] private Camera mainCamera;

    [Header("投射物")]
    [SerializeField] private int damage = 15;
    [SerializeField] private float speed = 16f;
    [SerializeField] private float lifeTime = 2f;
    [Tooltip("两次实际发射之间的最小间隔。")]
    [SerializeField] private float cooldown = 0.22f;
    [Tooltip("允许提前点击等待冷却结束的射击输入缓冲时间。")]
    [SerializeField] private float queuedWindow = 0.12f;
    [SerializeField] private float flashLife = 0.08f;
    [Tooltip("启用后玩家子弹从对象池取出，命中/超时后回收。")]
    [SerializeField] private bool usePool = true;
    [SerializeField] private int poolCount = 12;
    [SerializeField] private float projectileVisualScale = 1.35f;
    [SerializeField] private bool showDebug;
    [SerializeField] private float boostedSpreadAngle = 12f;

    [Header("行为")]
    [SerializeField] private bool allowShootWhileRolling = false;

    private ObjectPool pool;
    private ObjectPool damageNumPool;
    private PlayerHealth playerHealth;
    private PlayerMovement playerMovement;
    private CameraController cameraController;
    private UIManager uiManager;
    private PlayerWeaponSwitcher weaponSwitcher;
    private Slash meleeSlash;
    private bool queuedShot;
    private float queueExpiresAt;
    private float nextShotAt;
    private bool damageBoostActive;

    private void Awake()
    {
        playerHealth = GetComponentInParent<PlayerHealth>();
        playerMovement = GetComponentInParent<PlayerMovement>();
        cameraController = FindObjectOfType<CameraController>();
        uiManager = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();
        weaponSwitcher = GetComponentInParent<PlayerWeaponSwitcher>();

        EnsurePointFallbacks();
    }

    private void Start()
    {
        if (mainCamera == null)
            mainCamera = Camera.main;

        CleanupStrayRuntimeClones();

        if (usePool && projectilePrefab != null)
            pool = ObjectPool.CreatePool(projectilePrefab, poolCount, transform);

        EnsureCombatFxPools();
    }

    private void OnDestroy()
    {
        if (pool != null)
        {
            pool.Clear();
        }
    }

    /// <summary>
    /// 远程武器输入入口。
    /// 鼠标按下时不一定能立刻射击，因此先进入 queuedShot 缓冲；
    /// 后续 TryConsumeQueuedShot 会在冷却、模式、暂停和玩家状态都允许时消费这次输入。
    /// </summary>
    private void Update()
    {
        if (!IsRangedModeActive())
        {
            // 离开远程模式时清掉待发射输入，防止切回来后立即走火。
            queuedShot = false;
            return;
        }

        if (Input.GetMouseButtonDown(0))
        {
            // 左键先进入射击缓冲，真正开火仍要等冷却、受伤恢复、翻滚和 UI 状态放行。
            if (CanShootNow(false))
            {
                QueueShot();
            }
            else
            {
                queuedShot = false;
            }
        }

        if (!queuedShot)
            return;

        if (Time.unscaledTime > queueExpiresAt)
        {
            queuedShot = false;
            return;
        }

        TryConsumeQueuedShot();
    }

    private void QueueShot()
    {
        queuedShot = true;
        queueExpiresAt = Time.unscaledTime + queuedWindow;

        if (showDebug)
            Debug.Log("[PlayerRangedWeapon] 已缓存射击输入。");
    }

    /// <summary>
    /// 尝试消费远程攻击缓冲。
    /// 这样玩家在冷却快结束或切换到远程武器的瞬间点击，也不会因为差几帧而丢输入；
    /// 超过 queueDuration 后会丢弃，避免很久之前的点击在条件恢复后突然开火。
    /// </summary>
    private void TryConsumeQueuedShot()
    {
        if (!queuedShot)
            return;

        // 缓冲期内每帧尝试消费；冷却刚结束即可发射，不需要玩家再次点击。
        if (!CanShootNow(true))
            return;

        if (Time.unscaledTime < nextShotAt)
            return;

        FireFromMouse();
        queuedShot = false;
        nextShotAt = Time.unscaledTime + cooldown;
    }

    /// <summary>
    /// 集中判断当前是否允许射击。
    /// 包含 UI 阻挡、武器模式、玩家死亡/翻滚/受击、冷却等条件；
    /// 统一入口能避免 Update、缓冲消费和外部取消逻辑各自判断导致状态不一致。
    /// </summary>
    private bool CanShootNow(bool checkCooldown)
    {
        // 射击许可统一检查模式、冷却、暂停、受伤恢复、翻滚和 UI 阻塞。
        if (showDebug && Time.frameCount % 120 == 1)
            EnsureReferences();

        if (!IsRangedModeActive())
            return false;

        if (firePoint == null || projectilePrefab == null)
            return false;

        if (mainCamera == null)
            mainCamera = Camera.main;

        if (mainCamera == null)
            return false;

        if (checkCooldown && Time.unscaledTime < nextShotAt)
            return false;

        if (Time.timeScale <= 0f)
            return false;

        if (playerHealth != null && playerHealth.IsHurtRecovering)
            return false;

        if (!allowShootWhileRolling && playerMovement != null && playerMovement.IsRolling)
            return false;

        if (uiManager == null)
            uiManager = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();

        if (uiManager != null && uiManager.IsGameplayInputBlocked())
            return false;

        return true;
    }

    private void EnsureReferences()
    {
        if (firePoint == null)
            firePoint = transform;

        if (mainCamera == null)
            mainCamera = Camera.main;

        if (cameraController == null)
            cameraController = FindObjectOfType<CameraController>();

        if (uiManager == null)
            uiManager = UIManager.instance != null ? UIManager.instance : FindObjectOfType<UIManager>();

        if (playerHealth == null)
            playerHealth = GetComponentInParent<PlayerHealth>();

        if (playerMovement == null)
            playerMovement = GetComponentInParent<PlayerMovement>();
        if (weaponSwitcher == null)
            weaponSwitcher = GetComponentInParent<PlayerWeaponSwitcher>();
    }

    private void EnsurePointFallbacks()
    {
        // 引用缺失时尽量从父节点查找常见挂点，保证旧预制体也能正常发射。
        if (firePoint == null)
        {
            Transform fallback = transform.parent != null ? transform.parent.Find("Fire Point") : null;
            firePoint = fallback != null ? fallback : transform;
        }

        if (muzzleFlashPoint == null && transform.parent != null)
            muzzleFlashPoint = transform.parent.Find("Muzzle Flash Point");

        if (weaponSpriteRenderer == null)
            weaponSpriteRenderer = GetComponent<SpriteRenderer>();

        if (meleeSlash == null && transform.parent != null)
        {
            Transform slashTransform = transform.parent.Find("Slash");
            if (slashTransform != null)
                meleeSlash = slashTransform.GetComponent<Slash>();
        }
    }

    /// <summary>
    /// 根据鼠标位置计算射击方向，并在伤害强化时发射三连发散射弹。
    /// </summary>
    /// <summary>
    /// 根据鼠标方向发射子弹。
    /// 这里只负责计算方向和三连发角度，真正生成/配置投射物交给 FireShot 和 ConfigureShot，
    /// 以便普通射击、散射和后续扩展共用同一套对象池初始化流程。
    /// </summary>
    private void FireFromMouse()
    {
        if (mainCamera == null)
            mainCamera = Camera.main;

        if (mainCamera == null || firePoint == null)
            return;

        Vector3 mouseWorld = mainCamera.ScreenToWorldPoint(Input.mousePosition);
        Vector2 direction = ((Vector2)(mouseWorld - firePoint.position)).normalized;

        if (direction == Vector2.zero)
            direction = transform.right;

        float angle = Mathf.Atan2(direction.y, direction.x) * Mathf.Rad2Deg;
        bool isBoostedVolley = damageBoostActive;
        if (isBoostedVolley)
        {
            FireShot(direction, angle - boostedSpreadAngle, true);
            FireShot(direction, angle, true);
            FireShot(direction, angle + boostedSpreadAngle, true);
        }
        else
        {
            FireShot(direction, angle, false);
        }

        PlayFireFeedback(angle);

        if (showDebug)
            Debug.Log("[PlayerRangedWeapon] 已按方向发射：" + direction);
    }

    /// <summary>
    /// 创建或复用一颗玩家子弹，并按指定角度计算实际飞行方向。
    /// 末尾布尔参数用于强化三连发，避免只有一颗子弹能造成有效伤害。
    /// </summary>
    /// <summary>
    /// 从对象池取出投射物并发射。
    /// 旧项目 prefab 可能自带 Bullet 脚本，因此这里会先移除旧逻辑，
    /// 再配置当前项目使用的 PlayerProjectile，避免两套子弹逻辑同时生效。
    /// </summary>
    private void FireShot(Vector2 baseDirection, float angle, bool bypassTargetInvulnerability)
    {
        Quaternion shotRotation = Quaternion.Euler(0f, 0f, angle);
        Vector2 shotDirection = Quaternion.Euler(0f, 0f, angle) * Vector2.right;
        if (shotDirection == Vector2.zero)
            shotDirection = baseDirection;

        Vector3 shotPos = firePoint.position;

        GameObject shot = usePool && pool != null
            ? pool.Get(shotPos, shotRotation)
            : Instantiate(projectilePrefab, shotPos, shotRotation);

        if (shot == null)
            return;

        EnsureLegacyBulletRemoved(shot);
        ConfigureShot(shot, shotDirection.normalized, shotRotation, bypassTargetInvulnerability);
    }

    private void EnsureLegacyBulletRemoved(GameObject shot)
    {
        Bullet[] legacyBullets = shot.GetComponents<Bullet>();
        if (legacyBullets == null || legacyBullets.Length <= 0)
            return;

        foreach (var legacyBullet in legacyBullets)
            legacyBullet.enabled = false;
    }

    /// <summary>
    /// 配置子弹的伤害、速度、方向、命中特效、伤害数字对象池和目标无敌处理。
    /// </summary>
    /// <summary>
    /// 配置单个投射物的运行参数。
    /// 包括位置、旋转、速度、伤害、池引用、命中特效和伤害数字池；
    /// 投射物被对象池重复利用，所以每次发射都必须完整覆盖上一次残留状态。
    /// </summary>
    private void ConfigureShot(GameObject shot, Vector2 direction, Quaternion shotRotation, bool bypassTargetInvulnerability)
    {
        if (shot == null)
            return;

        PlayerProjectile proj = shot.GetComponent<PlayerProjectile>();
        if (proj == null)
        {
            if (showDebug)
                Debug.LogWarning("[PlayerRangedWeapon] 池化投射物缺少 PlayerProjectile，已自动添加。");

            proj = shot.AddComponent<PlayerProjectile>();
        }

        int boostedDamage = Mathf.Max(1, Mathf.RoundToInt(damage * ResolveDamageMultiplier()));

        // 先停用再写入位置、外观和 Init 数据，确保池化对象不会带着上一发的速度/命中设置出场。
        shot.SetActive(false);
        shot.transform.position = firePoint.position;
        shot.transform.rotation = shotRotation;
        shot.transform.localScale = Vector3.one * projectileVisualScale;
        EnsureProjectileVisuals(shot);
        proj.Init(
            direction,
            boostedDamage,
            speed,
            lifeTime,
            transform.root != null ? transform.root.gameObject : gameObject,
            usePool ? pool : null,
            impactEffectPrefab,
            damageNumPool,
            bypassTargetInvulnerability);
        shot.SetActive(true);
    }

    private void EnsureProjectileVisuals(GameObject shot)
    {
        if (shot == null)
            return;

        shot.layer = ProjectileVisualLayer;

        SpriteRenderer shotRenderer = shot.GetComponent<SpriteRenderer>();
        if (shotRenderer == null)
            return;

        shotRenderer.enabled = true;
        shotRenderer.sortingLayerName = ProjectileSortingLayerName;
        shotRenderer.sortingOrder = ProjectileSortingOrder;
        shotRenderer.color = Color.white;
    }

    /// <summary>
    /// 初始化战斗反馈对象池。
    /// 远程伤害数字复用近战 Slash 上的表现 prefab，集中放到 CombatFxRoot 下，
    /// 可以减少运行时 Instantiate/Destroy，也方便场景层级保持整洁。
    /// </summary>
    private void EnsureCombatFxPools()
    {
        // 远程伤害数字复用近战的 damageCanvas，统一战斗反馈的对象池根节点。
        EnsurePointFallbacks();

        if (damageNumPool != null)
            return;

        if (meleeSlash == null || meleeSlash.damageCanvas == null)
            return;

        Transform combatFxRoot = GetOrCreateCombatFxRoot();
        damageNumPool = ObjectPool.CreatePool(meleeSlash.damageCanvas, 20, combatFxRoot);
    }

    private Transform GetOrCreateCombatFxRoot()
    {
        // 远程与近战共用同一个战斗特效根节点，便于运行时克隆体集中管理。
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

    private void CleanupStrayRuntimeClones()
    {
        // 清理编辑器停止/重开后可能残留在场景根节点的运行时克隆体。
        Scene activeScene = gameObject.scene;
        GameObject[] roots = activeScene.GetRootGameObjects();

        for (int i = 0; i < roots.Length; i++)
        {
            GameObject root = roots[i];
            if (root == null)
                continue;

            if (!root.name.Contains("(Clone)"))
                continue;

            bool isProjectileClone = root.GetComponent<PlayerProjectile>() != null;
            bool isRangedFxClone = root.name.Contains("Shot Effect") || root.name.Contains("FireEffect");

            if (!isProjectileClone && !isRangedFxClone)
                continue;

            Destroy(root);
        }
    }

    private void PlayFireFeedback(float angle)
    {
        if (muzzleFlashPrefab != null && muzzleFlashPoint != null)
        {
            GameObject flash = Instantiate(
                muzzleFlashPrefab,
                muzzleFlashPoint.position,
                Quaternion.Euler(0f, 0f, angle));

            // 如果特效预制体自带 Destroyer，就让它自行管理生命周期。
            if (flash != null && flash.GetComponent<Destroyer>() == null && flashLife > 0f)
                Destroy(flash, flashLife);
        }

        if (cameraController != null)
            cameraController.CameraShake(0.01f);
    }

    private bool IsRangedModeActive()
    {
        return weaponSwitcher == null || weaponSwitcher.IsRangedActive;
    }

    public void CancelQueuedShot()
    {
        queuedShot = false;
    }

    public void SetWeaponActive(bool active)
    {
        // 武器切换只显隐远程武器贴图，不启停脚本，避免对象池和冷却状态被反复重建。
        if (weaponSpriteRenderer == null)
            weaponSpriteRenderer = GetComponent<SpriteRenderer>();

        if (weaponSpriteRenderer != null)
            weaponSpriteRenderer.enabled = active;
    }

    /// <summary>
    /// 接收伤害强化状态，用于切换普通单发和强化三连发射击。
    /// </summary>
    public void SetDamageBoostActive(bool active)
    {
        damageBoostActive = active;
    }

    private float ResolveDamageMultiplier()
    {
        // 优先使用全局倍率，若没有 GameManager 再回退到玩家身上的强化组件。
        if (GameManager.instance != null)
            return GameManager.instance.damageMultiplier;

        PlayerDamageBoost boost = GetComponentInParent<PlayerDamageBoost>();
        return boost != null ? boost.DamageMultiplier : 1f;
    }
}
