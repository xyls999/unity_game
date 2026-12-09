// 代码说明：敌人波次管理器：负责波次生成、地形切换、出生点修正和胜利触发。
// 所在路径：Assets\Scripts\EnemyManager.cs

using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Events;

/// <summary>
/// 关卡波次管理器。
/// 负责首波倒计时、波次清空检测、普通波/最终 Boss 波选择、地形刷新、出生点安全修正和胜利事件触发。
/// </summary>
public class EnemyManager : MonoBehaviour
{
    [Header("波次预制体与出生点")]
    public Transform[] randTrans;
    public GameObject[] enemyWaves;

    [Header("胜利")]
    [SerializeField] private int maxWaves = 2;
    public UnityEvent onVictory;
    public bool isVictory;
    public int MaxWaves => maxWaves;
    public bool IsIntermissionActive => isIntermission;
    public bool IsPausingGameplayForIntermission => isIntermission && pauseDuringIntermission;

    [Header("回合地形")]
    [SerializeField] private bool randomizeTerrainPerWave = true;
    [SerializeField] private bool forceTerrainManager = true;

    [Header("生成安全")]
    [SerializeField] private float minSpawnDistanceFromPlayer = 6f;

    [Header("回合间隔")]
    [SerializeField] private bool showRoundIntermissionCountdown = true;
    [SerializeField] private float intermissionSeconds = 3f;
    [SerializeField] private float intermissionStartDelay = 1f;
    [Tooltip("加载下一张地图/波次后，进入倒计时暂停窗口前的延迟。")]
    [SerializeField] private float intermissionPostLoadDelay = 0f;
    [SerializeField] private bool pauseDuringIntermission = true;
    [SerializeField] private bool useStartupCountdown = true;

    private GameObject enemyWave;
    private bool isCompleted;
    private bool isIntermission;
    private RoundTerrainManager terrainManager;
    private Coroutine intermissionCoroutine;
    private int randWaveNum;
    private Transform playerTransform;
    private bool initialWaveSpawned;
    private readonly Dictionary<GameObject, Vector2[]> waveEnemyLocalOffsets = new Dictionary<GameObject, Vector2[]>();

    [HideInInspector] public int waveNum;

    private void Awake()
    {
        waveNum = 1;
        isVictory = false;
    }

    private void Start()
    {
        // 开局先缓存玩家和地形管理器，再根据配置决定是否显示第一波倒计时。
        playerTransform = GameObject.FindGameObjectWithTag("Player")?.transform;

        if (forceTerrainManager && terrainManager == null)
            terrainManager = FindObjectOfType<RoundTerrainManager>();

        if (useStartupCountdown)
            intermissionCoroutine = StartCoroutine(BeginFirstWaveWithCountdown());
        else
            SpawnInitialWave();
    }

    /// <summary>
    /// 每帧监控当前波次是否清空。
    /// EnemyManager 不直接订阅每个敌人的死亡事件，而是通过波次根节点下是否还有敌人对象判断，
    /// 这样兼容普通敌人、Boss、召唤物清理以及旧 prefab 中没有事件分发的情况。
    /// </summary>
    private void Update()
    {
        // 当前波次根节点的子物体清空即视为本波结束；具体敌人死亡销毁由各敌人脚本负责。
        if (isVictory) return;

        if (enemyWave != null && enemyWave.transform.childCount == 0)
        {
            isCompleted = true;
        }

        if (!isCompleted || isIntermission)
            return;

        if (intermissionCoroutine == null)
        {
            intermissionCoroutine = StartCoroutine(RoundIntermission());
        }
    }

    /// <summary>
    /// 生成下一波敌人，或在超过最大波次时触发胜利。
    /// 波次生成前会同步地形，生成后会稳定敌人的出生位置。
    /// </summary>
    /// <summary>
    /// 生成下一波敌人的主入口。
    /// 调用顺序很重要：先推进波次和地形，再选择 prefab，最后实例化并做位置修正；
    /// 如果先生成敌人再改地形，敌人可能直接出生在新障碍或墙体内。
    /// </summary>
    private void SpawnNextWave()
    {
        waveNum++;

        if (waveNum > maxWaves)
        {
            TriggerVictory();
            return;
        }

        if (UIManager.instance != null)
            UIManager.instance.UpdateWaveText(waveNum);

        if (randomizeTerrainPerWave && EnsureTerrainManager())
            terrainManager.ChangeTerrainForWave(waveNum);

        GameObject wavePrefab = GetWavePrefabForCurrentWave();
        Vector3 spawnPosition = ChooseSpawnPosition(wavePrefab);
        if (wavePrefab != null)
        {
            enemyWave = Instantiate(wavePrefab, spawnPosition, Quaternion.identity);
            StabilizeWaveSpawn(enemyWave);
        }
        isCompleted = false;
    }

    private void SpawnInitialWave()
    {
        // 第一波固定使用 enemyWaves[0]，便于教学/节奏控制；后续普通波才随机。
        if (initialWaveSpawned)
            return;

        if (UIManager.instance != null)
            UIManager.instance.UpdateWaveText(waveNum);

        GameObject wavePrefab = GetInitialWavePrefab();
        if (wavePrefab != null)
        {
            Vector3 spawnPosition = ChooseSpawnPosition(wavePrefab);
            enemyWave = Instantiate(wavePrefab, spawnPosition, Quaternion.identity);
            StabilizeWaveSpawn(enemyWave);
        }

        isCompleted = false;
        initialWaveSpawned = true;
    }

    private GameObject GetInitialWavePrefab()
    {
        if (enemyWaves == null || enemyWaves.Length == 0)
            return null;

        return enemyWaves[0];
    }

    private GameObject GetWavePrefabForCurrentWave()
    {
        // 最后一波强制使用数组最后一个 prefab，通常用于 Boss；中间波从普通波范围随机。
        if (enemyWaves == null || enemyWaves.Length == 0)
            return null;

        if (IsFinalWave())
            return enemyWaves[enemyWaves.Length - 1];

        randWaveNum = GetRandomNormalWaveIndex();
        return enemyWaves[randWaveNum];
    }

    private int GetRandomNormalWaveIndex()
    {
        if (enemyWaves == null || enemyWaves.Length <= 1)
            return 0;

        int bossWaveIndex = enemyWaves.Length - 1;
        return Random.Range(0, bossWaveIndex);
    }

    private bool IsFinalWave()
    {
        return maxWaves > 0 && waveNum >= maxWaves;
    }

    /// <summary>
    /// 从候选出生点中选择距离玩家足够远、且整组敌人能放进可玩区域的位置。
    /// 如果没有完美点，会选择最安全的 fallback。
    /// </summary>
    /// <summary>
    /// 从预设出生点中选择一个尽量安全的位置。
    /// 优先满足与玩家的距离和地形合法性；如果所有点都不完美，
    /// 会保留“相对最安全”的候选，后续再通过 GetAdjustedSpawnPosition 和 StabilizeWaveSpawn 做二次修正。
    /// </summary>
    private Vector3 ChooseSpawnPosition(GameObject wavePrefab)
    {
        if (randTrans == null || randTrans.Length == 0)
            return transform.position;

        if (randomizeTerrainPerWave)
            EnsureTerrainManager();

        if (playerTransform == null)
            playerTransform = GameObject.FindGameObjectWithTag("Player")?.transform;

        List<Vector3> safePoints = new List<Vector3>(randTrans.Length);
        List<Vector3> validPoints = new List<Vector3>(randTrans.Length);
        Vector3 bestPoint = GetAdjustedSpawnPosition(wavePrefab, randTrans[0].position);
        float bestDistance = playerTransform != null
            ? Vector2.Distance(bestPoint, playerTransform.position)
            : 0f;

        for (int i = 0; i < randTrans.Length; i++)
        {
            Transform candidate = randTrans[i];
            Vector3 candidatePosition = GetAdjustedSpawnPosition(wavePrefab, candidate.position);
            float distance = playerTransform != null
                ? Vector2.Distance(candidatePosition, playerTransform.position)
                : 0f;

            bool terrainSafe = IsSpawnPointValidForWave(wavePrefab, candidatePosition);
            bool distanceSafe = playerTransform == null || minSpawnDistanceFromPlayer <= 0f || distance >= minSpawnDistanceFromPlayer;

            if (terrainSafe)
                safePoints.Add(candidatePosition);

            if (terrainSafe && distanceSafe)
                validPoints.Add(candidatePosition);

            if (distance > bestDistance)
            {
                bestDistance = distance;
                bestPoint = candidatePosition;
            }
        }

        if (validPoints.Count > 0)
            return validPoints[Random.Range(0, validPoints.Count)];

        if (safePoints.Count > 0)
        {
            Vector3 safestPoint = safePoints[0];
            float safestDistance = playerTransform != null
                ? Vector2.Distance(safestPoint, playerTransform.position)
                : 0f;

            for (int i = 1; i < safePoints.Count; i++)
            {
                float distance = playerTransform != null
                    ? Vector2.Distance(safePoints[i], playerTransform.position)
                    : 0f;
                if (distance > safestDistance)
                {
                    safestDistance = distance;
                    safestPoint = safePoints[i];
                }
            }

            return safestPoint;
        }

        return bestPoint;
    }

    /// <summary>
    /// 根据整组敌人的本地偏移修正波次根节点位置。
    /// wave prefab 往往是一组敌人的集合，如果只修正根节点中心，边缘敌人仍可能越界；
    /// 因此这里会计算所有子敌人的偏移包围盒，把整组敌人夹回可玩区域内。
    /// </summary>
    private Vector3 GetAdjustedSpawnPosition(GameObject wavePrefab, Vector3 desiredPosition)
    {
        if (wavePrefab == null || terrainManager == null)
            return desiredPosition;

        Vector2[] offsets = GetWaveEnemyLocalOffsets(wavePrefab);
        if (offsets.Length == 0)
            return desiredPosition;

        BoundsInt bounds = terrainManager.GetPlayableCellBounds(2);
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return desiredPosition;

        float minOffsetX = float.MaxValue;
        float maxOffsetX = float.MinValue;
        float minOffsetY = float.MaxValue;
        float maxOffsetY = float.MinValue;

        for (int i = 0; i < offsets.Length; i++)
        {
            Vector2 offset = offsets[i];
            if (offset.x < minOffsetX) minOffsetX = offset.x;
            if (offset.x > maxOffsetX) maxOffsetX = offset.x;
            if (offset.y < minOffsetY) minOffsetY = offset.y;
            if (offset.y > maxOffsetY) maxOffsetY = offset.y;
        }

        float minWorldX = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMin, 0)).x;
        float maxWorldX = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMax - 1, bounds.yMin, 0)).x;
        float minWorldY = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMin, 0)).y;
        float maxWorldY = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMax - 1, 0)).y;

        desiredPosition.x = Mathf.Clamp(desiredPosition.x, minWorldX - minOffsetX, maxWorldX - maxOffsetX);
        desiredPosition.y = Mathf.Clamp(desiredPosition.y, minWorldY - minOffsetY, maxWorldY - maxOffsetY);
        desiredPosition.z = 0f;

        if (IsSpawnPointValidForWave(wavePrefab, desiredPosition))
            return desiredPosition;

        Vector3 center = terrainManager.GetPlayableAreaCenterWorld();
        for (int attempt = 0; attempt < 8; attempt++)
        {
            Vector3 direction = center - desiredPosition;
            if (direction.sqrMagnitude <= 0.001f)
                break;

            direction.z = 0f;
            direction.Normalize();
            desiredPosition += direction * 1.25f;

            if (IsSpawnPointValidForWave(wavePrefab, desiredPosition))
                break;
        }

        return desiredPosition;
    }

    private void EnsureWaveSpawnDistance(GameObject waveRoot)
    {
        // 实例化后再次检查最近敌人与玩家距离，不够远时整体推开波次根节点。
        if (waveRoot == null || playerTransform == null || minSpawnDistanceFromPlayer <= 0f)
            return;

        for (int attempt = 0; attempt < 4; attempt++)
        {
            Transform closestEnemy = null;
            float closestDistance = float.MaxValue;

            var transforms = waveRoot.GetComponentsInChildren<Transform>(true);
            for (int i = 0; i < transforms.Length; i++)
            {
                Transform candidate = transforms[i];
                if (candidate == null || !candidate.CompareTag("Enemy"))
                    continue;

                float distance = Vector2.Distance(candidate.position, playerTransform.position);
                if (distance < closestDistance)
                {
                    closestDistance = distance;
                    closestEnemy = candidate;
                }
            }

            if (closestEnemy == null || closestDistance >= minSpawnDistanceFromPlayer)
                return;

            Vector3 pushDirection = waveRoot.transform.position - playerTransform.position;
            if (pushDirection.sqrMagnitude <= 0.001f)
                pushDirection = closestEnemy.position - playerTransform.position;
            if (pushDirection.sqrMagnitude <= 0.001f)
                pushDirection = Vector3.right;

            pushDirection.z = 0f;
            pushDirection.Normalize();

            float pushDistance = (minSpawnDistanceFromPlayer - closestDistance) + 1f;
            waveRoot.transform.position += pushDirection * pushDistance;
        }
    }

    /// <summary>
    /// 波间休息流程。
    /// 这个协程负责暂停/恢复玩法时间、显示倒计时、触发地形变化并生成下一波；
    /// 使用 unscaled time 是为了在 Time.timeScale = 0 的暂停状态下倒计时仍能正常推进。
    /// </summary>
    private IEnumerator RoundIntermission()
    {
        // 波间流程使用 Realtime 等待，可以在 Time.timeScale=0 的暂停倒计时中继续推进 UI 秒数。
        isIntermission = true;

        if (UIManager.instance != null)
            UIManager.instance.HideRoundCountdown();

        float startDelay = Mathf.Max(0f, intermissionStartDelay);
        if (startDelay > 0f)
            yield return new WaitForSecondsRealtime(startDelay);

        var uiManager = UIManager.instance;
        if (uiManager != null && (uiManager.isGameOver || uiManager.isVictory))
        {
            isIntermission = false;
            intermissionCoroutine = null;
            yield break;
        }

        SpawnNextWave();
        if (uiManager != null && (uiManager.isGameOver || uiManager.isVictory))
        {
            isIntermission = false;
            intermissionCoroutine = null;
            yield break;
        }

        float postLoadDelay = Mathf.Max(0f, intermissionPostLoadDelay);
        if (postLoadDelay > 0f)
            yield return new WaitForSecondsRealtime(postLoadDelay);

        float targetTime = Mathf.Max(0f, intermissionSeconds);
        int remainingSeconds = Mathf.Max(1, Mathf.CeilToInt(targetTime));

        if (pauseDuringIntermission)
            Time.timeScale = 0f;

        while (remainingSeconds > 0 && enemyWaves.Length > 0)
        {
            if (showRoundIntermissionCountdown && UIManager.instance != null)
                UIManager.instance.ShowRoundCountdown(remainingSeconds);

            yield return WaitForCountdownSecond();
            remainingSeconds--;
        }

        if (showRoundIntermissionCountdown && UIManager.instance != null)
            UIManager.instance.HideRoundCountdown();

        if (pauseDuringIntermission && Time.timeScale <= 0f && !IsPauseMenuOpen())
            Time.timeScale = 1f;

        if (uiManager != null && (uiManager.isGameOver || uiManager.isVictory))
        {
            isIntermission = false;
            intermissionCoroutine = null;
            yield break;
        }
        isIntermission = false;
        intermissionCoroutine = null;
    }

    /// <summary>
    /// 首波开局倒计时。
    /// 第一波不经过“上一波清空”的判定，所以单独使用这个协程完成 UI 倒计时、
    /// 暂停保护和首波生成，保证玩家进入主场景后不会立刻被敌人贴脸。
    /// </summary>
    private IEnumerator BeginFirstWaveWithCountdown()
    {
        // 首波倒计时和波间倒计时分开，是为了先展示 UI 再生成第一波，避免玩家开局立刻被包围。
        isIntermission = true;

        if (UIManager.instance != null)
            UIManager.instance.HideRoundCountdown();

        float targetTime = Mathf.Max(0f, intermissionSeconds);
        int remainingSeconds = Mathf.Max(1, Mathf.CeilToInt(targetTime));

        if (pauseDuringIntermission)
            Time.timeScale = 0f;

        // 等场景完成首帧初始化后再开始倒计时，避免 UI 和管理器引用还没准备好。
        yield return null;

        while (remainingSeconds > 0)
        {
            if (showRoundIntermissionCountdown && UIManager.instance != null)
                UIManager.instance.ShowRoundCountdown(remainingSeconds);

            yield return WaitForCountdownSecond();
            remainingSeconds--;
        }

        if (showRoundIntermissionCountdown && UIManager.instance != null)
            UIManager.instance.HideRoundCountdown();

        if (pauseDuringIntermission && Time.timeScale <= 0f && !IsPauseMenuOpen())
            Time.timeScale = 1f;

        SpawnInitialWave();
        isIntermission = false;
        intermissionCoroutine = null;
    }

    /// <summary>
    /// 最后一波清空后统一触发胜利状态和胜利事件。
    /// 使用 isVictory/isCompleted 防止胜利流程重复执行。
    /// </summary>
    private void TriggerVictory()
    {
        isVictory = true;
        isCompleted = false;
        isIntermission = false;
        if (intermissionCoroutine != null)
        {
            StopCoroutine(intermissionCoroutine);
            intermissionCoroutine = null;
        }

        onVictory?.Invoke();
        if (UIManager.instance != null)
            UIManager.instance.VictoryScreen();
    }

    public void Reset()
    {
        if (intermissionCoroutine != null)
        {
            StopCoroutine(intermissionCoroutine);
            intermissionCoroutine = null;
        }

        isIntermission = false;
        isCompleted = false;
        initialWaveSpawned = false;
    }

    private IEnumerator WaitForCountdownSecond()
    {
        // 使用 realtime 手动累计，并在暂停菜单打开时停止扣秒，避免菜单暂停消耗波间准备时间。
        float remaining = 1f;
        float lastRealtime = Time.realtimeSinceStartup;

        while (remaining > 0f)
        {
            float now = Time.realtimeSinceStartup;

            if (!IsPauseMenuOpen())
                remaining -= now - lastRealtime;

            lastRealtime = now;

            yield return null;
        }
    }

    /// <summary>
    /// 敌人波次实例化后做二次校正，确保整组敌人没有刷在墙内或地图外。
    /// </summary>
    /// <summary>
    /// 对刚实例化的整波敌人做最终稳定化处理。
    /// 包括把越界敌人挪回可行走区域、按玩家距离推开整组敌人、刷新敌人本地偏移缓存；
    /// 这是为了兼容 prefab 本身摆放不规整或地形波次变化导致的出生点偏移。
    /// </summary>
    private void StabilizeWaveSpawn(GameObject waveRoot)
    {
        if (waveRoot == null)
            return;

        for (int attempt = 0; attempt < 12; attempt++)
        {
            EnsureWaveSpawnDistance(waveRoot);
            ClampWaveRootToPlayableBounds(waveRoot);
            RepositionInvalidEnemiesInsidePlayableArea(waveRoot);

            if (IsWavePlacementValid(waveRoot))
                return;

            NudgeWaveTowardPlayableArea(waveRoot);
            ClampWaveRootToPlayableBounds(waveRoot);
            RepositionInvalidEnemiesInsidePlayableArea(waveRoot);

            if (IsWavePlacementValid(waveRoot))
                return;
        }

        ClampWaveRootToPlayableBounds(waveRoot);
        RepositionInvalidEnemiesInsidePlayableArea(waveRoot);
    }

    private bool IsSpawnPointValidForWave(GameObject wavePrefab, Vector3 rootPosition)
    {
        // 检查整组敌人的 local offset，而不是只检查根节点，防止波次 prefab 的边缘敌人刷进墙里。
        if (wavePrefab == null || terrainManager == null)
            return true;

        Vector2[] offsets = GetWaveEnemyLocalOffsets(wavePrefab);
        if (offsets.Length == 0)
            return terrainManager.IsWorldPositionWalkable(rootPosition, 1);

        for (int i = 0; i < offsets.Length; i++)
        {
            Vector3 testPosition = rootPosition + (Vector3)offsets[i];
            if (!terrainManager.IsWorldPositionWalkable(testPosition, 1))
                return false;
        }

        return true;
    }

    private bool IsWavePlacementValid(GameObject waveRoot)
    {
        if (waveRoot == null || terrainManager == null)
            return true;

        var transforms = waveRoot.GetComponentsInChildren<Transform>(true);
        bool foundEnemy = false;
        for (int i = 0; i < transforms.Length; i++)
        {
            Transform candidate = transforms[i];
            if (candidate == null || !candidate.CompareTag("Enemy"))
                continue;

            foundEnemy = true;
            if (!terrainManager.IsWorldPositionWalkable(candidate.position, 1))
                return false;
        }

        return !foundEnemy || terrainManager.IsWorldPositionWalkable(waveRoot.transform.position, 1);
    }

    /// <summary>
    /// 扫描波次内每个敌人，将不可走或越界的敌人移动到最近可用格子。
    /// </summary>
    private void RepositionInvalidEnemiesInsidePlayableArea(GameObject waveRoot)
    {
        if (waveRoot == null || terrainManager == null)
            return;

        HashSet<Vector3Int> occupiedCells = BuildOccupiedEnemyCells(waveRoot);
        var transforms = waveRoot.GetComponentsInChildren<Transform>(true);
        for (int i = 0; i < transforms.Length; i++)
        {
            Transform candidate = transforms[i];
            if (candidate == null || candidate == waveRoot.transform || !candidate.CompareTag("Enemy"))
                continue;

            if (terrainManager.IsWorldPositionWalkable(candidate.position, 1))
                continue;

            Vector3Int oldCell = WorldToPlayableCell(candidate.position);
            occupiedCells.Remove(oldCell);

            if (TryFindNearestValidEnemySpawn(candidate.position, occupiedCells, out Vector3 safePosition, out Vector3Int safeCell))
            {
                candidate.position = safePosition;
                occupiedCells.Add(safeCell);
            }
            else
            {
                Vector3 fallback = FindBestFallbackEnemySpawn(candidate.position);
                candidate.position = fallback;
                occupiedCells.Add(WorldToPlayableCell(fallback));
            }
        }
    }

    private HashSet<Vector3Int> BuildOccupiedEnemyCells(GameObject waveRoot)
    {
        HashSet<Vector3Int> occupiedCells = new HashSet<Vector3Int>();
        if (waveRoot == null || terrainManager == null)
            return occupiedCells;

        var transforms = waveRoot.GetComponentsInChildren<Transform>(true);
        for (int i = 0; i < transforms.Length; i++)
        {
            Transform candidate = transforms[i];
            if (candidate == null || candidate == waveRoot.transform || !candidate.CompareTag("Enemy"))
                continue;

            occupiedCells.Add(WorldToPlayableCell(candidate.position));
        }

        return occupiedCells;
    }

    /// <summary>
    /// 在可玩区域中寻找距离原位置最近、远离玩家且不与其他敌人重叠的出生格。
    /// </summary>
    /// <summary>
    /// 在 preferredPosition 周围搜索最近的合法敌人出生点。
    /// 搜索时会避开已经被同一波其他敌人占用的格子，并尽量满足与玩家的最小距离，
    /// 避免整波敌人被修正到同一个安全点上重叠。
    /// </summary>
    private bool TryFindNearestValidEnemySpawn(Vector3 preferredPosition, HashSet<Vector3Int> occupiedCells, out Vector3 safePosition, out Vector3Int safeCell)
    {
        safePosition = preferredPosition;
        safeCell = default;

        if (terrainManager == null)
            return false;

        BoundsInt bounds = terrainManager.GetPlayableCellBounds(2);
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return false;

        Vector3 playerPosition = playerTransform != null ? playerTransform.position : Vector3.zero;
        bool requirePlayerDistance = playerTransform != null && minSpawnDistanceFromPlayer > 0f;
        float bestScore = float.MaxValue;
        bool found = false;

        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                Vector3Int cell = new Vector3Int(x, y, 0);
                if (occupiedCells != null && occupiedCells.Contains(cell))
                    continue;

                Vector3 world = terrainManager.GetCellCenterWorld(cell);
                if (!terrainManager.IsWorldPositionWalkable(world, 1))
                    continue;

                float playerDistance = requirePlayerDistance ? Vector2.Distance(world, playerPosition) : minSpawnDistanceFromPlayer;
                if (requirePlayerDistance && playerDistance < minSpawnDistanceFromPlayer)
                    continue;

                float score = ((Vector2)(world - preferredPosition)).sqrMagnitude;
                if (score < bestScore)
                {
                    bestScore = score;
                    safePosition = world;
                    safeCell = cell;
                    found = true;
                }
            }
        }

        if (found)
            return true;

        if (TryFindNearestWalkableCell(preferredPosition, occupiedCells, 0, false, playerPosition, out safePosition, out safeCell))
            return true;

        return false;
    }

    private Vector3 FindBestFallbackEnemySpawn(Vector3 preferredPosition)
    {
        if (TryFindNearestWalkableCell(preferredPosition, null, 0, false, Vector3.zero, out Vector3 safePosition, out _))
            return safePosition;

        return terrainManager != null ? terrainManager.GetPlayableAreaCenterWorld() : preferredPosition;
    }

    /// <summary>
    /// 通用的邻近可行走格搜索。
    /// 按半径从近到远扫描，优先返回离期望位置最近的格子；
    /// 这是出生点、越界修正和 fallback 逻辑共用的安全网。
    /// </summary>
    private bool TryFindNearestWalkableCell(
        Vector3 preferredPosition,
        HashSet<Vector3Int> occupiedCells,
        int clearanceTiles,
        bool requirePlayerDistance,
        Vector3 playerPosition,
        out Vector3 safePosition,
        out Vector3Int safeCell)
    {
        safePosition = preferredPosition;
        safeCell = default;

        if (terrainManager == null)
            return false;

        BoundsInt bounds = terrainManager.GetPlayableCellBounds(2);
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return false;

        float bestScore = float.MaxValue;
        bool found = false;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                Vector3Int cell = new Vector3Int(x, y, 0);
                if (occupiedCells != null && occupiedCells.Contains(cell))
                    continue;

                Vector3 world = terrainManager.GetCellCenterWorld(cell);
                if (!terrainManager.IsWorldPositionWalkable(world, clearanceTiles))
                    continue;

                if (requirePlayerDistance && Vector2.Distance(world, playerPosition) < minSpawnDistanceFromPlayer)
                    continue;

                float score = ((Vector2)(world - preferredPosition)).sqrMagnitude;
                if (score < bestScore)
                {
                    bestScore = score;
                    safePosition = world;
                    safeCell = cell;
                    found = true;
                }
            }
        }

        return found;
    }

    private Vector3Int WorldToPlayableCell(Vector3 worldPosition)
    {
        if (terrainManager == null)
            return Vector3Int.zero;

        BoundsInt bounds = terrainManager.GetPlayableCellBounds(0);
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return Vector3Int.zero;

        Vector3Int bestCell = new Vector3Int(bounds.xMin, bounds.yMin, 0);
        float bestDistance = float.MaxValue;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                Vector3Int cell = new Vector3Int(x, y, 0);
                float distance = ((Vector2)(terrainManager.GetCellCenterWorld(cell) - worldPosition)).sqrMagnitude;
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    bestCell = cell;
                }
            }
        }

        return bestCell;
    }

    private void NudgeWaveTowardPlayableArea(GameObject waveRoot)
    {
        if (waveRoot == null || terrainManager == null)
            return;

        Vector3 center = terrainManager.GetPlayableAreaCenterWorld();
        Vector3 direction = center - waveRoot.transform.position;
        if (direction.sqrMagnitude <= 0.001f)
            direction = Vector3.right;

        direction.z = 0f;
        direction.Normalize();
        waveRoot.transform.position += direction * 1.5f;
    }

    private void ClampWaveRootToPlayableBounds(GameObject waveRoot)
    {
        if (waveRoot == null || terrainManager == null)
            return;

        Vector2[] offsets = GetWaveEnemyRuntimeLocalOffsets(waveRoot);
        BoundsInt bounds = terrainManager.GetPlayableCellBounds(2);
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return;

        float minOffsetX = 0f;
        float maxOffsetX = 0f;
        float minOffsetY = 0f;
        float maxOffsetY = 0f;

        if (offsets.Length > 0)
        {
            minOffsetX = float.MaxValue;
            maxOffsetX = float.MinValue;
            minOffsetY = float.MaxValue;
            maxOffsetY = float.MinValue;

            for (int i = 0; i < offsets.Length; i++)
            {
                Vector2 offset = offsets[i];
                if (offset.x < minOffsetX) minOffsetX = offset.x;
                if (offset.x > maxOffsetX) maxOffsetX = offset.x;
                if (offset.y < minOffsetY) minOffsetY = offset.y;
                if (offset.y > maxOffsetY) maxOffsetY = offset.y;
            }
        }

        float minWorldX = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMin, 0)).x;
        float maxWorldX = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMax - 1, bounds.yMin, 0)).x;
        float minWorldY = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMin, 0)).y;
        float maxWorldY = terrainManager.GetCellCenterWorld(new Vector3Int(bounds.xMin, bounds.yMax - 1, 0)).y;

        Vector3 position = waveRoot.transform.position;
        position.x = ClampWithFallback(position.x, minWorldX - minOffsetX, maxWorldX - maxOffsetX, (minWorldX + maxWorldX) * 0.5f);
        position.y = ClampWithFallback(position.y, minWorldY - minOffsetY, maxWorldY - maxOffsetY, (minWorldY + maxWorldY) * 0.5f);
        position.z = 0f;
        waveRoot.transform.position = position;
    }

    private static float ClampWithFallback(float value, float min, float max, float fallback)
    {
        if (min > max)
            return fallback;

        return Mathf.Clamp(value, min, max);
    }

    private Vector2[] GetWaveEnemyRuntimeLocalOffsets(GameObject waveRoot)
    {
        if (waveRoot == null)
            return System.Array.Empty<Vector2>();

        List<Vector2> offsets = new List<Vector2>();
        var transforms = waveRoot.GetComponentsInChildren<Transform>(true);
        for (int i = 0; i < transforms.Length; i++)
        {
            Transform candidate = transforms[i];
            if (candidate == null || candidate == waveRoot.transform || !candidate.CompareTag("Enemy"))
                continue;

            offsets.Add(waveRoot.transform.InverseTransformPoint(candidate.position));
        }

        return offsets.ToArray();
    }

    private Vector2[] GetWaveEnemyLocalOffsets(GameObject wavePrefab)
    {
        // prefab offset 会被反复用于出生点评估，缓存后避免每次选点都遍历完整层级。
        if (wavePrefab == null)
            return System.Array.Empty<Vector2>();

        if (waveEnemyLocalOffsets.TryGetValue(wavePrefab, out Vector2[] cachedOffsets))
            return cachedOffsets;

        List<Vector2> offsets = new List<Vector2>();
        var transforms = wavePrefab.GetComponentsInChildren<Transform>(true);
        for (int i = 0; i < transforms.Length; i++)
        {
            Transform candidate = transforms[i];
            if (candidate == null || candidate == wavePrefab.transform || !candidate.CompareTag("Enemy"))
                continue;

            offsets.Add(candidate.localPosition);
        }

        Vector2[] result = offsets.ToArray();
        waveEnemyLocalOffsets[wavePrefab] = result;
        return result;
    }

    private bool IsPauseMenuOpen()
    {
        return PauseMenu.instance != null && PauseMenu.instance.IsPaused;
    }

    private bool EnsureTerrainManager()
    {
        // forceTerrainManager 允许本管理器在场景缺少 RoundTerrainManager 时兜底补一个，保证波次逻辑可运行。
        if (!forceTerrainManager)
            return false;

        if (terrainManager == null)
            terrainManager = FindObjectOfType<RoundTerrainManager>();

        if (terrainManager == null)
            terrainManager = gameObject.AddComponent<RoundTerrainManager>();

        return terrainManager != null;
    }
}
