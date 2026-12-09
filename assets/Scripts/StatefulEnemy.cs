// 代码说明：状态机敌人基础设施：包含 A* 寻路、战术站位、路径代理和通用敌人状态机。
// 所在路径：Assets\Scripts\StatefulEnemy.cs

using System.Collections;
using UnityEngine;
using System.Collections.Generic;

/// <summary>
/// Tilemap 上的轻量 A* 寻路工具。
/// 只走四方向格子，并通过 RoundTerrainManager 判断可行走区域，服务于敌人绕墙追击和出生点修正。
/// </summary>
public static class TileAStarPathfinder
{
    private const int StraightCost = 10;
    private static readonly Vector3Int[] Directions =
    {
        new Vector3Int(1, 0, 0),
        new Vector3Int(-1, 0, 0),
        new Vector3Int(0, 1, 0),
        new Vector3Int(0, -1, 0)
    };

    private sealed class Node
    {
        // G 是起点成本，H 是曼哈顿启发式成本，Parent 用于成功后回溯路径。
        public Vector3Int Cell;
        public int G;
        public int H;
        public int F => G + H;
        public Node Parent;
    }

    /// <summary>
    /// 在当前 Tilemap 可行走区域内寻找从敌人到目标的路径。
    /// 这是敌人绕墙移动的核心入口，失败时会返回离目标最近的可达路径片段。
    /// </summary>
    /// <summary>
    /// 基于 Tile 的 A* 寻路。
    /// 输入和输出都使用世界坐标，内部转换成 RoundTerrainManager 的可玩格；
    /// clearanceTiles 用来给较大体型预留空间，maxVisitedNodes 防止复杂地图下搜索过久拖慢帧率。
    /// </summary>
    public static bool TryFindPath(RoundTerrainManager terrain, Vector2 startWorld, Vector2 goalWorld, int clearanceTiles, int maxVisitedNodes, List<Vector3> result)
    {
        result.Clear();
        if (terrain == null)
            return false;

        Vector3Int start = terrain.WorldToPlayableCell(startWorld);
        Vector3Int goal = terrain.WorldToPlayableCell(goalWorld);
        BoundsInt bounds = terrain.GetPlayableCellBounds(Mathf.Max(0, clearanceTiles));
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return false;

        if (!terrain.IsCellWalkable(start, clearanceTiles) && !TryFindNearestWalkableCell(terrain, start, bounds, clearanceTiles, 8, out start))
            return false;

        if (!terrain.IsCellWalkable(goal, clearanceTiles) && !TryFindNearestWalkableCell(terrain, goal, bounds, clearanceTiles, 12, out goal))
            return false;

        if (start == goal)
        {
            result.Add(terrain.GetCellCenterWorld(goal));
            return true;
        }

        var open = new List<Node>();
        var nodes = new Dictionary<Vector3Int, Node>();
        var closed = new HashSet<Vector3Int>();
        Node best = CreateNode(start, 0, Heuristic(start, goal), null);
        open.Add(best);
        nodes[start] = best;

        int visited = 0;
        int nodeLimit = Mathf.Max(64, maxVisitedNodes);
        while (open.Count > 0 && visited < nodeLimit)
        {
            Node current = PopBest(open);
            visited++;

            if (current.H < best.H)
                best = current;

            if (current.Cell == goal)
            {
                BuildResult(terrain, current, result);
                return result.Count > 0;
            }

            closed.Add(current.Cell);
            for (int i = 0; i < Directions.Length; i++)
            {
                Vector3Int nextCell = current.Cell + Directions[i];
                if (closed.Contains(nextCell) || !bounds.Contains(nextCell) || !terrain.IsCellWalkable(nextCell, clearanceTiles))
                    continue;

                int g = current.G + StraightCost;
                if (nodes.TryGetValue(nextCell, out Node existing))
                {
                    if (g >= existing.G)
                        continue;

                    existing.G = g;
                    existing.Parent = current;
                }
                else
                {
                    Node next = CreateNode(nextCell, g, Heuristic(nextCell, goal), current);
                    nodes[nextCell] = next;
                    open.Add(next);
                }
            }
        }

        if (best != null && best.Cell != start)
        {
            BuildResult(terrain, best, result);
            return result.Count > 0;
        }

        return false;
    }

    public static bool TryFindNearestWalkableWorld(RoundTerrainManager terrain, Vector2 preferredWorld, int clearanceTiles, int searchRadius, out Vector3 worldPosition)
    {
        worldPosition = preferredWorld;
        if (terrain == null)
            return false;

        BoundsInt bounds = terrain.GetPlayableCellBounds(Mathf.Max(0, clearanceTiles));
        Vector3Int preferredCell = terrain.WorldToPlayableCell(preferredWorld);
        if (!TryFindNearestWalkableCell(terrain, preferredCell, bounds, clearanceTiles, searchRadius, out Vector3Int cell))
            return false;

        worldPosition = terrain.GetCellCenterWorld(cell);
        return true;
    }

    private static Node CreateNode(Vector3Int cell, int g, int h, Node parent)
    {
        return new Node { Cell = cell, G = g, H = h, Parent = parent };
    }

    private static Node PopBest(List<Node> open)
    {
        int bestIndex = 0;
        Node best = open[0];
        for (int i = 1; i < open.Count; i++)
        {
            Node candidate = open[i];
            if (candidate.F < best.F || (candidate.F == best.F && candidate.H < best.H))
            {
                best = candidate;
                bestIndex = i;
            }
        }

        open.RemoveAt(bestIndex);
        return best;
    }

    private static int Heuristic(Vector3Int a, Vector3Int b)
    {
        return (Mathf.Abs(a.x - b.x) + Mathf.Abs(a.y - b.y)) * StraightCost;
    }

    private static void BuildResult(RoundTerrainManager terrain, Node end, List<Vector3> result)
    {
        var reversed = new List<Vector3>();
        for (Node current = end; current != null; current = current.Parent)
            reversed.Add(terrain.GetCellCenterWorld(current.Cell));

        for (int i = reversed.Count - 1; i >= 0; i--)
            result.Add(reversed[i]);
    }

    private static bool TryFindNearestWalkableCell(RoundTerrainManager terrain, Vector3Int center, BoundsInt bounds, int clearanceTiles, int searchRadius, out Vector3Int result)
    {
        // 从中心格向外按环扫描，优先选离目标最近的可行走格，避免目标在墙内时整条路径失败。
        result = center;
        int radiusLimit = Mathf.Max(0, searchRadius);
        for (int radius = 0; radius <= radiusLimit; radius++)
        {
            for (int x = center.x - radius; x <= center.x + radius; x++)
            {
                for (int y = center.y - radius; y <= center.y + radius; y++)
                {
                    if (Mathf.Abs(x - center.x) != radius && Mathf.Abs(y - center.y) != radius)
                        continue;

                    Vector3Int cell = new Vector3Int(x, y, 0);
                    if (!bounds.Contains(cell) || !terrain.IsCellWalkable(cell, clearanceTiles))
                        continue;

                    result = cell;
                    return true;
                }
            }
        }

        return false;
    }
}

/// <summary>
/// 敌人战术站位工具集。
/// 负责“能否看见玩家”“远程单位站在哪里更合理”“近战单位围玩家哪个槽位”等共享决策。
/// </summary>
public static class EnemyTacticalPositioning
{
    private const int TacticalSamples = 16;

    public static bool HasLineOfSight(Vector2 from, Vector2 to)
    {
        // 只把墙体/障碍物视为视线阻挡；玩家、敌人和投射物不会阻断敌人的攻击判断。
        Vector2 delta = to - from;
        float distance = delta.magnitude;
        if (distance <= 0.01f)
            return true;

        RaycastHit2D[] hits = Physics2D.RaycastAll(from, delta.normalized, distance);
        for (int i = 0; i < hits.Length; i++)
        {
            Collider2D hitCollider = hits[i].collider;
            if (hitCollider != null && ProjectileCollisionUtility.IsWallOrObstacle(hitCollider))
                return false;
        }

        return true;
    }

    public static bool TryFindRetreatPoint(Vector2 origin, Vector2 threat, float distance, out Vector3 point)
    {
        // 远程敌人被贴脸时使用：以自身为中心采样，偏好远离威胁且可行走的位置。
        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        point = origin;
        if (terrain == null)
            return false;

        Vector2 away = origin - threat;
        if (away.sqrMagnitude < 0.001f)
            away = Vector2.right;

        return TryFindBestSample(terrain, origin, threat, distance, away.normalized, true, true, out point);
    }

    public static bool TryFindRangedAttackPoint(Vector2 origin, Vector2 target, float preferredDistance, out Vector3 point)
    {
        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        point = origin;
        if (terrain == null)
            return false;

        Vector2 away = origin - target;
        if (away.sqrMagnitude < 0.001f)
            away = Vector2.right;

        return TryFindBestSample(terrain, target, target, preferredDistance, away.normalized, true, false, out point);
    }

    /// <summary>
    /// 给近战敌人分配玩家周围的站位槽。
    /// 使用实例 ID 决定起始槽位，能让多个敌人自然分散，
    /// 避免所有敌人都挤在玩家正下方导致攻击判定和寻路互相干扰。
    /// </summary>
    public static bool TryFindMeleeSlot(Transform enemy, Transform target, float radius, int slotCount, int clearanceTiles, out Vector3 slotPosition)
    {
        // 通过 InstanceID 给每个近战敌人分配基础槽位，再左右扩散查找可用点，降低围攻时的重叠。
        slotPosition = target != null ? target.position : Vector3.zero;
        if (enemy == null || target == null)
            return false;

        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        if (terrain == null)
            return false;

        int safeSlotCount = Mathf.Max(1, slotCount);
        int baseSlot = Mathf.Abs(enemy.GetInstanceID()) % safeSlotCount;
        float safeRadius = Mathf.Max(0.5f, radius);
        for (int i = 0; i < safeSlotCount; i++)
        {
            int offset = (i + 1) / 2;
            int sign = i % 2 == 0 ? 1 : -1;
            int slot = ((baseSlot + (offset * sign)) % safeSlotCount + safeSlotCount) % safeSlotCount;
            float angle = Mathf.PI * 2f * slot / safeSlotCount;
            Vector3 candidate = target.position + new Vector3(Mathf.Cos(angle), Mathf.Sin(angle), 0f) * safeRadius;
            if (!terrain.IsWorldPositionWalkable(candidate, clearanceTiles))
                continue;

            slotPosition = candidate;
            return true;
        }

        return TileAStarPathfinder.TryFindNearestWalkableWorld(terrain, target.position, clearanceTiles, 4, out slotPosition);
    }

    /// <summary>
    /// 为弓箭手、法师等远程敌人寻找最合适的施法/射击位置。
    /// 评分会综合距离、视线、附近拥挤程度和移动成本，避免远程敌人贴脸或隔墙攻击。
    /// </summary>
    /// <summary>
    /// 给远程敌人寻找攻击站位。
    /// 评分会综合距离、视线、可行走性和是否拥挤，让弓箭手/法师尽量站在能射击但不贴脸的位置。
    /// </summary>
    public static bool TryFindBestRangedPosition(Vector2 enemyPosition, Vector2 targetPosition, float minDistance, float idealDistance, float maxDistance, out Vector3 bestPosition, out float bestScore)
    {
        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        bestPosition = enemyPosition;
        bestScore = float.MinValue;
        if (terrain == null)
            return false;

        float safeMin = Mathf.Max(0.5f, minDistance);
        float safeIdeal = Mathf.Max(safeMin, idealDistance);
        float safeMax = Mathf.Max(safeIdeal, maxDistance);
        float[] rings = { safeIdeal, safeMax };

        for (int ring = 0; ring < rings.Length; ring++)
        {
            float radius = rings[ring];
            for (int i = 0; i < TacticalSamples; i++)
            {
                float angle = Mathf.PI * 2f * i / TacticalSamples;
                Vector2 candidate = targetPosition + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * radius;
                float score = ScoreRangedPosition(terrain, enemyPosition, targetPosition, candidate, safeMin, safeIdeal, safeMax);
                if (score <= bestScore)
                    continue;

                bestScore = score;
                bestPosition = candidate;
            }
        }

        return bestScore > float.MinValue * 0.5f;
    }

    public static float ScoreRangedPosition(Vector2 enemyPosition, Vector2 targetPosition, Vector2 candidate, float minDistance, float idealDistance, float maxDistance)
    {
        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        if (terrain == null)
            return float.MinValue;

        return ScoreRangedPosition(terrain, enemyPosition, targetPosition, candidate, minDistance, idealDistance, maxDistance);
    }

    public static bool TryFindBossTeleportPoint(Vector2 target, float radius, out Vector3 point)
    {
        RoundTerrainManager terrain = Object.FindObjectOfType<RoundTerrainManager>();
        point = target;
        if (terrain == null)
            return false;

        float safeRadius = Mathf.Max(1f, radius);
        for (int i = 0; i < TacticalSamples; i++)
        {
            float angle = (Mathf.PI * 2f * i / TacticalSamples) + Random.Range(-0.25f, 0.25f);
            Vector2 candidate = target + new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * safeRadius;
            if (!terrain.IsWorldPositionWalkable(candidate, 1))
                continue;

            point = candidate;
            return true;
        }

        return TileAStarPathfinder.TryFindNearestWalkableWorld(terrain, target + Vector2.right * safeRadius, 1, 10, out point);
    }

    private static bool TryFindBestSample(RoundTerrainManager terrain, Vector2 sampleCenter, Vector2 threat, float distance, Vector2 preferredDirection, bool preferLineOfSight, bool preferFartherFromThreat, out Vector3 point)
    {
        // 通用环形采样评分：距离、方向偏好、视线都会影响结果，用于后撤和远程站位。
        point = sampleCenter;
        float bestScore = float.MinValue;
        bool found = false;

        for (int i = 0; i < TacticalSamples; i++)
        {
            float angle = Mathf.PI * 2f * i / TacticalSamples;
            Vector2 direction = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle));
            Vector2 candidate = sampleCenter + direction * distance;
            if (!terrain.IsWorldPositionWalkable(candidate, 1))
                continue;

            float score = Vector2.Dot(direction, preferredDirection) * 2f;
            if (preferFartherFromThreat)
                score += Vector2.Distance(candidate, threat);
            else
                score -= Mathf.Abs(Vector2.Distance(candidate, threat) - distance);

            if (preferLineOfSight && HasLineOfSight(candidate, threat))
                score += 4f;

            if (score <= bestScore)
                continue;

            bestScore = score;
            point = candidate;
            found = true;
        }

        return found;
    }

    private static float ScoreRangedPosition(RoundTerrainManager terrain, Vector2 enemyPosition, Vector2 targetPosition, Vector2 candidate, float minDistance, float idealDistance, float maxDistance)
    {
        if (!terrain.IsWorldPositionWalkable(candidate, 0))
            return float.MinValue;

        float distanceToTarget = Vector2.Distance(candidate, targetPosition);
        if (distanceToTarget < minDistance || distanceToTarget > maxDistance + 0.5f)
            return float.MinValue;
        if (!HasLineOfSight(candidate, targetPosition))
            return float.MinValue;

        float score = 5f;
        score += Mathf.Clamp(3f - Mathf.Abs(distanceToTarget - idealDistance), 0f, 3f);
        score += terrain.IsWorldPositionWalkable(candidate, 1) ? 1f : 0f;

        Collider2D[] hits = Physics2D.OverlapCircleAll(candidate, 1.5f);
        bool crowded = false;
        for (int i = 0; i < hits.Length; i++)
        {
            if (hits[i] != null && hits[i].CompareTag("Enemy") && Vector2.Distance(candidate, hits[i].transform.position) < 1.2f)
            {
                crowded = true;
                break;
            }
        }

        score += crowded ? -2f : 2f;
        score -= Vector2.Distance(enemyPosition, candidate) * 0.15f;
        return score;
    }
}

/// <summary>
/// 挂在敌人身上的寻路代理。
/// 上层敌人只需要给目标点和速度，代理负责定期重算路径、跳过已到达路点、处理卡住重寻路和敌群分离。
/// </summary>
public class EnemyPathAgent : MonoBehaviour
{
    [SerializeField] private int clearanceTiles;
    [SerializeField] private float repathInterval = 0.25f;
    [SerializeField] private float waypointReachDistance = 0.12f;
    [SerializeField] private float stuckCheckInterval = 0.6f;
    [SerializeField] private float stuckMinDistance = 0.08f;
    [SerializeField] private int maxVisitedNodes = 600;
    [SerializeField] private bool drawDebugPath;
    [Header("敌群避让")]
    [SerializeField] private bool useSeparation = true;
    [SerializeField] private float separationRadius = 1.2f;
    [SerializeField] private float desiredSeparation = 0.75f;
    [SerializeField] private float separationWeight = 0.25f;
    [SerializeField] private int separationMaxHits = 12;

    private readonly List<Vector3> path = new List<Vector3>();
    private RoundTerrainManager terrain;
    private Rigidbody2D rb;
    private SpriteRenderer spriteRenderer;
    private Vector2 currentTarget;
    private int pathIndex;
    private float repathTimer;
    private float stuckTimer;
    private Vector2 lastStuckCheckPosition;
    private bool hasPath;

    private void Awake()
    {
        rb = GetComponent<Rigidbody2D>();
        spriteRenderer = GetComponent<SpriteRenderer>();
        terrain = FindObjectOfType<RoundTerrainManager>();
        lastStuckCheckPosition = transform.position;
    }

    /// <summary>
    /// 沿 A* 路径推动敌人移动，并叠加敌群分离向量。
    /// 如果路径失效或下一步不可走，会清除路径并让上层逻辑走 fallback。
    /// </summary>
    /// <summary>
    /// 沿寻路路径移动到目标点。
    /// 路径会按 repathInterval 定期重建，并在检测到卡住时提前刷新；
    /// 移动方向还会叠加轻微分离力，减少敌人群体重叠。
    /// </summary>
    public bool MoveTo(Vector2 worldTarget, float speed)
    {
        if (terrain == null)
            terrain = FindObjectOfType<RoundTerrainManager>();

        currentTarget = worldTarget;
        repathTimer -= Time.deltaTime;
        stuckTimer += Time.deltaTime;

        if (!hasPath || repathTimer <= 0f || IsStuck())
            RebuildPath();

        if (!hasPath || path.Count == 0)
            return false;

        SkipCurrentCellWaypoint();
        AdvanceReachedWaypoints();
        if (pathIndex >= path.Count)
            return false;

        Vector2 currentPosition = rb != null ? rb.position : (Vector2)transform.position;
        Vector2 next = path[pathIndex];
        Vector2 direction = next - currentPosition;
        if (direction.sqrMagnitude <= 0.0001f)
            return false;

        Vector2 pathDirection = direction.normalized;
        Vector2 separation = GetSeparationDirection();
        Vector2 finalDirection = separation.sqrMagnitude > 0.001f
            ? (pathDirection + separation * separationWeight).normalized
            : pathDirection;
        Vector2 nextPosition = currentPosition + finalDirection * speed * Time.deltaTime;
        if (!CanStepTo(nextPosition))
        {
            nextPosition = currentPosition + pathDirection * speed * Time.deltaTime;
            if (!CanStepTo(nextPosition))
            {
                hasPath = false;
                return false;
            }
        }

        transform.position = nextPosition;
        if (rb != null && rb.simulated)
            rb.position = nextPosition;

        if (Vector2.Distance(currentPosition, nextPosition) <= 0.0001f)
            return false;

        if (spriteRenderer != null)
            spriteRenderer.flipX = direction.x < 0f;

        return true;
    }

    public bool MoveAwayFrom(Vector2 threat, float desiredDistance, float speed)
    {
        Vector2 origin = rb != null ? rb.position : (Vector2)transform.position;
        Vector2 away = origin - threat;
        if (away.sqrMagnitude < 0.001f)
            away = Random.insideUnitCircle.normalized;

        Vector2 preferred = origin + away.normalized * Mathf.Max(1f, desiredDistance);
        if (EnemyTacticalPositioning.TryFindRetreatPoint(origin, threat, Mathf.Max(2f, desiredDistance), out Vector3 retreat))
            preferred = retreat;

        return MoveTo(preferred, speed);
    }

    public bool MoveToTacticalPoint(Vector2 worldPoint, float speed)
    {
        return MoveTo(worldPoint, speed);
    }

    public void ClearPath()
    {
        path.Clear();
        pathIndex = 0;
        hasPath = false;
    }

    private void RebuildPath()
    {
        // 重建路径时重置路点索引；如果找不到完整路径，A* 会尝试返回离目标最近的可达片段。
        repathTimer = Mathf.Max(0.05f, repathInterval);
        pathIndex = 0;
        hasPath = TileAStarPathfinder.TryFindPath(terrain, transform.position, currentTarget, clearanceTiles, maxVisitedNodes, path);
        if (hasPath)
            SkipCurrentCellWaypoint();
    }

    private void AdvanceReachedWaypoints()
    {
        Vector2 currentPosition = rb != null ? rb.position : (Vector2)transform.position;
        while (pathIndex < path.Count && Vector2.Distance(currentPosition, path[pathIndex]) <= waypointReachDistance)
            pathIndex++;
    }

    private void SkipCurrentCellWaypoint()
    {
        if (terrain == null || pathIndex >= path.Count)
            return;

        Vector3Int currentCell = terrain.WorldToPlayableCell(transform.position);
        while (pathIndex < path.Count && terrain.WorldToPlayableCell(path[pathIndex]) == currentCell)
            pathIndex++;
    }

    private bool CanStepTo(Vector2 position)
    {
        return terrain == null || terrain.IsWorldPositionWalkable(position, clearanceTiles);
    }

    /// <summary>
    /// 计算敌人与附近敌人的分离方向，减少多个敌人挤在同一格或互相顶住。
    /// </summary>
    private Vector2 GetSeparationDirection()
    {
        if (!useSeparation || separationRadius <= 0f || desiredSeparation <= 0f)
            return Vector2.zero;

        Collider2D[] hits = Physics2D.OverlapCircleAll(transform.position, separationRadius);
        Vector2 separation = Vector2.zero;
        int count = 0;

        for (int i = 0; i < hits.Length && count < separationMaxHits; i++)
        {
            Collider2D hit = hits[i];
            if (hit == null || hit.transform == transform || !hit.CompareTag("Enemy"))
                continue;

            Vector2 away = (Vector2)transform.position - (Vector2)hit.transform.position;
            float distance = away.magnitude;
            if (distance <= 0.001f || distance > desiredSeparation)
                continue;

            float strength = 1f - (distance / desiredSeparation);
            separation += away.normalized * strength;
            count++;
        }

        return count > 0 ? separation.normalized : Vector2.zero;
    }

    /// <summary>
    /// 检测寻路代理是否卡住。
    /// 如果一段时间内移动距离低于阈值，就认为当前路径不可用，
    /// 下次 MoveTo 会重建路径，避免敌人在障碍边缘持续顶墙。
    /// </summary>
    private bool IsStuck()
    {
        // 每隔一段时间比较位移，几乎没动就认为被地形或敌群卡住，促使下一帧重算路径。
        if (stuckTimer < stuckCheckInterval)
            return false;

        Vector2 currentPosition = rb != null ? rb.position : (Vector2)transform.position;
        bool stuck = Vector2.Distance(currentPosition, lastStuckCheckPosition) < stuckMinDistance;
        stuckTimer = 0f;
        lastStuckCheckPosition = currentPosition;
        return stuck;
    }

    private void OnDrawGizmosSelected()
    {
        if (!drawDebugPath || path == null || path.Count < 2)
            return;

        Gizmos.color = Color.yellow;
        for (int i = 1; i < path.Count; i++)
            Gizmos.DrawLine(path[i - 1], path[i]);
    }
}

/// <summary>
/// 现代敌人的共享基类。
/// 提供 Idle/Move/Attack/Hurt/Die 状态机、生命值、掉落、计分、受伤锁和死亡协程，子类只覆盖差异化移动或攻击节奏。
/// </summary>
[RequireComponent(typeof(SpriteStateAnimator))]
public abstract class StatefulEnemy : MonoBehaviour, ITakenDamage
{
    [Header("基础数值")]
    public int maxHp = 5;
    public float moveSpeed = 1.5f;
    public int attackDamage = 1;
    public float attackRange = 1.2f;
    public float attackDelay = 0.4f;
    public float attackCooldown = 1.5f;
    public float hurtDuration = 0.4f;
    public float dieDuration = 0.6f;
    public GameObject explosionEffect;

    [Header("掉落")]
    [SerializeField] private float dropChance = 0.5f;
    [SerializeField] private GameObject[] dropPrefabs;

    [Header("分数")]
    [SerializeField] private int pointValue = 100;

    [Header("状态")]
    [SerializeField] private bool isAttackValue;
    public bool isAttack { get { return isAttackValue; } set { isAttackValue = value; } }

    protected enum EnemyState { Idle, Move, Attack, Hurt, Die }
    // currentState 表示 AI 决策状态，isAttack 表示受击/攻击锁；二者分开是为了让外部伤害判定能复用 isAttack。
    protected EnemyState currentState;
    protected Transform target;
    protected int hp;
    protected SpriteStateAnimator animator;
    protected SpriteRenderer spriteRenderer;
    protected EnemyPathAgent pathAgent;
    protected float stateTimer;
    protected float attackTimer;
    protected bool attackHitTriggered;
    protected bool isDead;
    private bool hasDroppedLoot;
    private bool hasRegisteredScore;

    protected virtual void Awake()
    {
        animator = GetComponent<SpriteStateAnimator>();
        spriteRenderer = GetComponent<SpriteRenderer>();
        pathAgent = GetComponent<EnemyPathAgent>();
        if (pathAgent == null)
            pathAgent = gameObject.AddComponent<EnemyPathAgent>();
    }

    protected virtual void Start()
    {
        target = GameObject.FindGameObjectWithTag("Player")?.transform;
        hp = maxHp;
        ChangeState(EnemyState.Idle);
    }

    protected virtual void Update()
    {
        if (isDead)
            return;

        UpdateHurtTimer();
        StateUpdate();
    }

    protected virtual void UpdateHurtTimer()
    {
        if (isAttack)
        {
            stateTimer += Time.deltaTime;
            if (stateTimer >= hurtDuration)
            {
                isAttack = false;
                stateTimer = 0f;
            }
        }
    }

    /// <summary>
    /// 默认敌人状态机：在 Idle、Move、Attack、Hurt、Die 之间切换。
    /// 子类可以重写该方法实现弓箭手、盾兵等差异化行为。
    /// </summary>
    /// <summary>
    /// 默认敌人状态机。
    /// 子类可以覆盖它实现弓箭手、盾兵、法师等特殊行为；
    /// 未覆盖时会执行最基础的“待机 -> 追击 -> 攻击 -> 受伤/死亡”流程。
    /// </summary>
    protected virtual void StateUpdate()
    {
        if (target == null)
            return;

        float distance = Vector2.Distance(transform.position, target.position);

        switch (currentState)
        {
            case EnemyState.Idle:
                if (distance <= attackRange)
                {
                    ChangeState(EnemyState.Attack);
                }
                else
                {
                    ChangeState(EnemyState.Move);
                }
                break;
            case EnemyState.Move:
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
                    ChangeState(EnemyState.Idle);
                }
                break;
            case EnemyState.Die:
                break;
        }
    }

    protected virtual void MoveToTarget()
    {
        if (target == null)
            return;

        Vector2 direction = (target.position - transform.position).normalized;
        bool moved = pathAgent != null && pathAgent.MoveTo(target.position, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, target.position, moveSpeed * Time.deltaTime);
        if (spriteRenderer != null)
            spriteRenderer.flipX = direction.x < 0;
    }

    /// <summary>
    /// 让近战敌人移动到玩家周围的分位点，而不是全部挤向玩家中心。
    /// 这能降低敌人互相卡住，也让围攻表现更自然。
    /// </summary>
    /// <summary>
    /// 移动到玩家周围的近战槽位。
    /// 这比直接追玩家中心更稳定，能减少多个近战敌人挤成一团，
    /// 同时让玩家可以通过走位从敌人包围圈里找到缺口。
    /// </summary>
    protected bool MoveToMeleeSlot(float slotRadius = 1.35f, int slotCount = 8)
    {
        if (target == null)
            return false;

        if (!EnemyTacticalPositioning.TryFindMeleeSlot(transform, target, slotRadius, slotCount, 0, out Vector3 slot))
            return false;

        Vector2 direction = slot - transform.position;
        bool moved = pathAgent != null && pathAgent.MoveTo(slot, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, slot, moveSpeed * Time.deltaTime);
        if (spriteRenderer != null && direction.sqrMagnitude > 0.001f)
            spriteRenderer.flipX = direction.x < 0;
        return true;
    }

    protected virtual void PerformAttack()
    {
        if (target == null)
            return;

        float distance = Vector2.Distance(transform.position, target.position);
        if (distance <= attackRange + 0.3f)
        {
            var damageable = target.GetComponent<ITakenDamage>();
            if (damageable != null && !damageable.isAttack)
            {
                damageable.TakenDamage(attackDamage);
            }
        }
    }

    /// <summary>
    /// 敌人状态切换统一入口。
    /// 这里会重置状态计时、攻击命中标记并播放对应动画；
    /// 所有子类都应通过它切状态，避免动画和逻辑状态不同步。
    /// </summary>
    protected virtual void ChangeState(EnemyState newState)
    {
        // 所有状态切换统一清理攻击计时和命中标记，避免上一轮攻击的释放点影响下一轮动画。
        if (currentState == newState)
            return;
        if (isDead && newState != EnemyState.Die)
            return;

        currentState = newState;
        attackTimer = 0f;
        attackHitTriggered = false;
        stateTimer = 0f;

        switch (newState)
        {
            case EnemyState.Idle:
                animator.SetState(AnimationState.Idle);
                break;
            case EnemyState.Move:
                animator.SetState(AnimationState.Walk);
                break;
            case EnemyState.Attack:
                animator.SetState(AnimationState.Attack, true);
                break;
            case EnemyState.Hurt:
                animator.SetState(AnimationState.Hurt, true);
                break;
            case EnemyState.Die:
                animator.SetState(AnimationState.Die, true);
                StartCoroutine(DieRoutine());
                break;
        }
    }

    public virtual void TakenDamage(int _amount)
    {
        TakenDamage(_amount, false);
    }

    /// <summary>
    /// 统一处理敌人扣血、受伤硬直和死亡入口。
    /// bypassHurtLock 用于特殊伤害，避免短时间受伤锁阻止必要伤害结算。
    /// </summary>
    /// <summary>
    /// 受伤逻辑核心实现。
    /// bypassHurtLock 用于特殊伤害绕过硬直锁，例如某些连续命中或 Boss/盾牌规则；
    /// 普通伤害则会遵守受伤状态，避免同一段攻击在极短时间内重复结算。
    /// </summary>
    public virtual void TakenDamage(int _amount, bool bypassHurtLock)
    {
        if (isDead || (isAttack && !bypassHurtLock))
            return;

        isAttack = true;
        hp -= _amount;
        animator.SetState(AnimationState.Hurt, true);
        OnTakenDamageEffect();

        if (hp <= 0)
        {
            Die();
        }
        else
        {
            ChangeState(EnemyState.Hurt);
        }
    }

    protected virtual void OnTakenDamageEffect()
    {
        // 子类可在这里补充受击表现，例如闪白、屏幕震动或音效。
    }

    protected virtual void Die()
    {
        // 死亡入口只执行一次：先结算分数和掉落，再播放特效/死亡动画，最后由 DieRoutine 销毁对象。
        isDead = true;
        isAttack = true;
        RegisterScore();
        TrySpawnDrop();
        if (explosionEffect != null)
        {
            Instantiate(explosionEffect, transform.position, Quaternion.identity);
        }
        ChangeState(EnemyState.Die);
    }

    private void RegisterScore()
    {
        if (hasRegisteredScore)
            return;

        hasRegisteredScore = true;

        if (pointValue <= 0 || ScoreManager.instance == null)
            return;

        ScoreManager.instance.RegisterKill(pointValue);
    }

    /// <summary>
    /// 敌人死亡时按概率生成掉落物。
    /// 使用 hasDroppedLoot 防止死亡动画或重复销毁流程导致掉落物重复生成。
    /// </summary>
    private void TrySpawnDrop()
    {
        if (hasDroppedLoot)
            return;

        hasDroppedLoot = true;

        if (dropPrefabs == null || dropPrefabs.Length == 0 || Random.value > dropChance)
            return;

        int index = Random.Range(0, dropPrefabs.Length);
        GameObject dropPrefab = dropPrefabs[index];
        if (dropPrefab != null)
            Instantiate(dropPrefab, transform.position, Quaternion.identity);
    }

    protected virtual IEnumerator DieRoutine()
    {
        // 给死亡动画和特效留出展示时间，避免血量归零后立刻从画面消失。
        yield return new WaitForSeconds(dieDuration);
        Destroy(gameObject);
    }
}
