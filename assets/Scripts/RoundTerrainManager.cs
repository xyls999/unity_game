// 代码说明：回合地形管理器：生成结构化墙体、验证连通性并提供可走性查询。
// 所在路径：Assets\Scripts\RoundTerrainManager.cs

using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Tilemaps;

/// <summary>
/// 按波次重建战斗地形的管理器。第一波可保留原始地图，后续波次可裁出竞技场、
/// 统一墙体风格、生成结构化障碍，并通过连通性检查保证玩家和敌人仍可在地图中移动。
/// </summary>
[DisallowMultipleComponent]
public class RoundTerrainManager : MonoBehaviour
{
    [Header("瓦片地图名称")]
    [SerializeField] private string groundTilemapName = "Ground";
    [SerializeField] private string wallTilemapName = "Wall";
    [SerializeField] private string obstacleTilemapName = "Obstacles";

    [Header("地形随机化")]
    [SerializeField] private bool randomizeTerrain = true;
    [SerializeField] private bool randomizeGround = true;
    [SerializeField] private bool createObstacleTilemap = true;
    [SerializeField] private int seedOffset = 2026;

    [Header("墙体风格一致性")]
    [SerializeField] private bool keepWallStyleConsistent = true;
    [SerializeField] private bool applyWallStyleToObstacles = true;
    [SerializeField] private bool syncObstacleRendererStyle = true;
    [SerializeField] private bool fillWallWithSingleTile = true;
    [SerializeField] private TileBase wallStyleSeedTile;

    [Header("障碍物设置")]
    // 障碍生成同时受数量、边界留白、出生点安全距离、形状复杂度和连通性验证控制。
    [SerializeField] private int minObstacles = 5;
    [SerializeField] private int maxObstacles = 8;
    [SerializeField] private int obstacleExtraPerWave = 1;
    [SerializeField] private int obstacleClearanceTiles = 2;
    [SerializeField] private int obstacleBorderPadding = 2;
    [SerializeField] private float spawnClearanceRadius = 1.35f;
    [SerializeField] private int spawnPointClearanceTiles = 1;
    [SerializeField] private bool useStructuredObstacleLayout = true;
    [SerializeField] private int obstacleGridStepX = 4;
    [SerializeField] private int obstacleGridStepY = 4;
    [SerializeField] private int obstacleGridJitter = 0;
    [SerializeField] private float obstacleRowSkipChance = 0.05f;
    [SerializeField] private int minWallSegmentLength = 3;
    [SerializeField] private int maxWallSegmentLength = 5;
    [SerializeField] private float verticalWallChance = 0.45f;
    [SerializeField] private int minimumWalkGapTiles = 2;
    [SerializeField] private bool enableConnectivityValidation = true;
    [SerializeField] private int maxPlacementAttempts = 120;
    [SerializeField] private float complexShapeChance = 0.75f;
    [SerializeField] private float blockShapeChance = 0.2f;
    [SerializeField] private int maxShapeWidth = 7;
    [SerializeField] private int maxShapeHeight = 7;
    [SerializeField] private int patternedLayoutMinShapes = 8;
    [SerializeField] private float patternedLayoutChance = 0.85f;
    [SerializeField] private bool mirrorPatternedLayouts = true;

    [Header("竞技场形状")]
    [SerializeField] private int squareArenaFromWave = 2;
    [SerializeField] private int squareArenaInsetTiles = 2;

    [Header("手动瓦片池")]
    [SerializeField] private List<TileBase> groundTilePool = new List<TileBase>();
    [SerializeField] private List<TileBase> wallTilePool = new List<TileBase>();
    [SerializeField] private List<TileBase> obstacleTilePool = new List<TileBase>();

    private Tilemap groundTilemap;
    private Tilemap wallTilemap;
    private Tilemap obstacleTilemap;
    private TilemapRenderer groundTilemapRenderer;
    private TilemapRenderer wallTilemapRenderer;
    private Rigidbody2D obstacleRigidbody;

    private readonly List<Vector3Int> obstacleCandidates = new List<Vector3Int>();
    // Lookup 用于高频合法性判断，避免每次检查候选格子都遍历 List。
    private readonly HashSet<Vector3Int> obstacleCandidateLookup = new HashSet<Vector3Int>();
    private readonly List<Vector3Int> obstaclePlacements = new List<Vector3Int>();
    private readonly List<Vector3> obstacleSpawnPoints = new List<Vector3>();
    private readonly Dictionary<Vector3Int, TileBase> originalGroundTiles = new Dictionary<Vector3Int, TileBase>();
    private readonly Dictionary<Vector3Int, TileBase> originalWallTiles = new Dictionary<Vector3Int, TileBase>();

    private Vector3Int obstacleBoundsMin;
    private Vector3Int obstacleBoundsMaxExclusive;
    private BoundsInt activeArenaBounds;
    private BoundsInt originalGroundBounds;
    private BoundsInt originalWallBounds;
    private int activeArenaWave = 1;

    private bool initialized;
    private bool readyForGeneration;
    private bool originalLayoutCaptured;

    private bool Initialize()
    {
        if (initialized)
            return readyForGeneration;

        // 地形管理器按需初始化，避免场景启动顺序变化时过早访问尚未加载的 Tilemap。
        // 初始化失败会清回 initialized，允许稍后在 Tilemap 就绪后再次尝试。
        initialized = true;
        readyForGeneration = false;

        Tilemap[] tilemaps = Resources.FindObjectsOfTypeAll<Tilemap>();
        foreach (var tilemap in tilemaps)
        {
            if (tilemap == null)
                continue;

            if (!tilemap.gameObject.scene.IsValid())
                continue;

            if (tilemap.name.Equals(groundTilemapName, StringComparison.OrdinalIgnoreCase))
            {
                groundTilemap = tilemap;
                groundTilemapRenderer = tilemap.GetComponent<TilemapRenderer>();
            }
            else if (tilemap.name.Equals(wallTilemapName, StringComparison.OrdinalIgnoreCase))
            {
                wallTilemap = tilemap;
                wallTilemapRenderer = tilemap.GetComponent<TilemapRenderer>();
            }
            else if (tilemap.name.Equals(obstacleTilemapName, StringComparison.OrdinalIgnoreCase))
            {
                obstacleTilemap = tilemap;
            }
        }

        if (!string.IsNullOrEmpty(obstacleTilemapName) && createObstacleTilemap && obstacleTilemap == null)
        {
            obstacleTilemap = CreateObstacleTilemap();
        }

        if (groundTilemap == null || wallTilemap == null)
        {
            Debug.LogWarning("RoundTerrainManager：未按名称找到必需的 Ground/Wall Tilemap。");
            initialized = false;
            return false;
        }

        CaptureOriginalLayout();

        if (obstacleTilemap != null)
        {
            ConfigureObstacleTilemap();
            EnsureObstacleCollider();
        }

        PrepareTilePools();
        activeArenaBounds = originalGroundBounds;
        EnsureTilemapRendererSorting();
        readyForGeneration = true;
        return true;
    }

    [ContextMenu("Change Terrain For Current Wave")]
    public void ChangeTerrainForWave()
    {
        ChangeTerrainForWave(1);
    }

    /// <summary>
    /// 根据当前波次刷新地形和障碍物。
    /// 第一波保留基础布局，后续波次会生成更结构化的墙体和可玩区域。
    /// </summary>
    /// <summary>
    /// 波次地形刷新主流程：缓存原始 Tilemap 后，按波次种子重建竞技场、
    /// 随机化地表风格、统一墙体模板，并生成经过连通性校验的障碍物。
    /// EnemyManager 会在下一波敌人生成前调用它，因此这里必须先完成所有 Tilemap/Collider 更新。
    /// </summary>
    public void ChangeTerrainForWave(int waveNum)
    {
        if (!Initialize())
            return;

        // 第一波保留原始地图；后续波次按固定种子重建，保证同一波次布局可复现。
        if (!randomizeTerrain)
            return;

        int safeWave = Mathf.Max(1, waveNum);
        activeArenaWave = safeWave;

        if (safeWave < squareArenaFromWave)
        {
            RestoreOriginalLayout();
            return;
        }

        var groundRandom = new System.Random(seedOffset + safeWave);
        var obstacleRandom = new System.Random((seedOffset * 31) + (safeWave * 1009) + 17);

        ApplyArenaLayout(safeWave, groundRandom);

        if (randomizeGround && groundTilePool.Count > 0)
        {
            RandomizeTilemap(groundTilemap, groundTilePool, groundRandom, activeArenaBounds);
        }

        if (keepWallStyleConsistent)
        {
            ApplyWallStyleTemplate();
        }
        else
        {
            RandomizeTilemap(wallTilemap, wallTilePool, groundRandom, activeArenaBounds);
        }

        RebuildObstacleCandidates();
        GenerateObstacles(obstacleRandom, safeWave);
    }

    /// <summary>
    /// 仅替换指定区域内已有格子的 TileBase，让地表/墙面视觉产生变化。
    /// 这里不决定“能不能走”，真正的可行走边界由竞技场布局和障碍 Tilemap 决定。
    /// </summary>
    private void RandomizeTilemap(Tilemap tilemap, List<TileBase> tilePool, System.Random random, BoundsInt? areaOverride = null)
    {
        if (tilemap == null || tilePool.Count == 0)
            return;

        var bounds = areaOverride ?? tilemap.cellBounds;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                var position = new Vector3Int(x, y, 0);
                if (!tilemap.HasTile(position))
                    continue;

                tilemap.SetTile(position, tilePool[random.Next(tilePool.Count)]);
            }
        }
    }

    /// <summary>
    /// 按波次生成障碍物布局，并优先使用规则化/图案化墙体。
    /// 所有候选形状都会经过边界、间距和连通性检查。
    /// </summary>
    /// <summary>
    /// 生成本波障碍：先清空旧障碍，再按波次计算目标数量，
    /// 最后不断尝试规则化形状和随机形状。每个候选形状都会经过边界、
    /// 安全区、最小通道和 Flood Fill 连通性检查，避免生成把玩家或敌人卡死的地图。
    /// </summary>
    private void GenerateObstacles(System.Random random, int waveNum)
    {
        if (obstacleTilemap == null || obstacleCandidates.Count == 0 || obstacleTilePool.Count == 0)
            return;

        // 每轮先清空旧障碍，再按波次计算目标数量，避免前一轮墙体残留影响连通性检查。
        obstacleTilemap.ClearAllTiles();
        obstaclePlacements.Clear();

        int count = Mathf.Clamp(
            minObstacles + (Mathf.Max(0, waveNum - 1) * Mathf.Max(0, obstacleExtraPerWave)),
            minObstacles,
            Mathf.Max(minObstacles, maxObstacles)
        );
        if (useStructuredObstacleLayout)
            count = Mathf.Max(count, Mathf.Max(1, patternedLayoutMinShapes));

        int placedShapes = 0;
        int attempts = 0;
        int attemptLimit = Mathf.Max(1, maxPlacementAttempts);

        if (useStructuredObstacleLayout && random.NextDouble() < Mathf.Clamp01(patternedLayoutChance))
        {
            // 先尝试主题化锚点，让地图形成可辨识的战斗节奏；失败后再退回普通结构化散布。
            List<Vector3Int> patternAnchors = BuildPatternedAnchorPool(random, waveNum);
            for (int i = 0; i < patternAnchors.Count && placedShapes < count && attempts < attemptLimit; i++)
            {
                attempts++;
                if (TryPlacePatternedObstacleShape(patternAnchors[i], random, i, waveNum))
                    placedShapes++;
            }
        }

        List<Vector3Int> anchors = useStructuredObstacleLayout
            ? BuildStructuredAnchorPool(random)
            : BuildRandomAnchorPool(random);
        if (anchors.Count == 0)
            anchors = BuildRandomAnchorPool(random);

        for (int i = 0; i < anchors.Count && placedShapes < count && attempts < attemptLimit; i++)
        {
            attempts++;
            if (TryPlaceObstacleShape(anchors[i], random, allowComplex: true))
                placedShapes++;
        }

        if (placedShapes < count)
        {
            // 兜底阶段关闭复杂形状，优先保证目标障碍数量，而不是坚持放置大形状。
            List<Vector3Int> fallbackAnchors = BuildRandomAnchorPool(random);
            for (int i = 0; i < fallbackAnchors.Count && placedShapes < count && attempts < attemptLimit; i++)
            {
                attempts++;
                if (TryPlaceObstacleShape(fallbackAnchors[i], random, allowComplex: false))
                    placedShapes++;
            }
        }

        obstacleTilemap.CompressBounds();
        obstacleTilemap.RefreshAllTiles();
    }

    /// <summary>
    /// 重建竞技场主体：从原始地面范围裁出正方形，外圈铺墙、内圈铺地面。
    /// 这个步骤会先清空旧 Tile，再重新写入整块区域，所以它是后续障碍候选、
    /// 敌人出生安全检测和相机边界的共同基础。
    /// </summary>
    private void ApplyArenaLayout(int waveNum, System.Random random)
    {
        if (groundTilemap == null || wallTilemap == null)
            return;

        // 从原始地面边界裁出正方形竞技场，边缘铺墙，内部保留可行走地面。
        BoundsInt sourceBounds = originalGroundBounds;
        activeArenaBounds = BuildSquareArenaBounds(sourceBounds);
        TileBase groundSeedTile = groundTilePool.Count > 0
            ? groundTilePool[random.Next(groundTilePool.Count)]
            : FindAnyTile(groundTilemap);
        TileBase wallSeedTile = wallStyleSeedTile != null
            ? wallStyleSeedTile
            : (wallTilePool.Count > 0 ? wallTilePool[0] : FindAnyTile(wallTilemap));

        groundTilemap.ClearAllTiles();
        wallTilemap.ClearAllTiles();

        for (int x = sourceBounds.xMin; x < sourceBounds.xMax; x++)
        {
            for (int y = sourceBounds.yMin; y < sourceBounds.yMax; y++)
            {
                Vector3Int position = new Vector3Int(x, y, 0);
                bool insideArena = position.x >= activeArenaBounds.xMin && position.x < activeArenaBounds.xMax &&
                                   position.y >= activeArenaBounds.yMin && position.y < activeArenaBounds.yMax;
                bool onArenaBorder = insideArena &&
                    (position.x == activeArenaBounds.xMin || position.x == activeArenaBounds.xMax - 1 ||
                     position.y == activeArenaBounds.yMin || position.y == activeArenaBounds.yMax - 1);

                if (insideArena)
                {
                    if (groundSeedTile != null)
                        groundTilemap.SetTile(position, groundSeedTile);

                    if (onArenaBorder)
                        wallTilemap.SetTile(position, wallSeedTile);
                    else
                        wallTilemap.SetTile(position, null);
                }
                else
                {
                    groundTilemap.SetTile(position, null);
                    wallTilemap.SetTile(position, null);
                }
            }
        }

        groundTilemap.RefreshAllTiles();
        wallTilemap.RefreshAllTiles();
        EnsureTilemapRendererSorting();
    }

    /// <summary>
    /// 在原始 Tilemap 范围内计算居中的最大正方形竞技场。
    /// 使用正方形而不是任意矩形，是为了让四向移动、Boss 传送和结构化障碍更容易保持公平。
    /// </summary>
    private BoundsInt BuildSquareArenaBounds(BoundsInt sourceBounds)
    {
        // 从原始可玩区域中取最大内接正方形，保证后续图案化障碍更容易左右/上下对称。
        int inset = Mathf.Max(0, squareArenaInsetTiles);
        int availableWidth = Mathf.Max(1, sourceBounds.size.x - (inset * 2));
        int availableHeight = Mathf.Max(1, sourceBounds.size.y - (inset * 2));
        int side = Mathf.Max(1, Mathf.Min(availableWidth, availableHeight));
        int startX = sourceBounds.xMin + inset + ((availableWidth - side) / 2);
        int startY = sourceBounds.yMin + inset + ((availableHeight - side) / 2);
        return new BoundsInt(startX, startY, 0, side, side, 1);
    }

    /// <summary>
    /// 尝试围绕锚点放置一条直线墙段。
    /// 会先尝试偏好的方向，再尝试反方向和更短长度；这样既保留设计倾向，
    /// 又能在空间不足时尽量成功放置，避免某些波次障碍数量过少。
    /// </summary>
    private bool TryPlaceWallSegment(Vector3Int anchor, System.Random random, bool preferVertical, out bool placedVertical)
    {
        placedVertical = false;
        // 先尝试偏好的方向，再尝试反向和更短长度，提高规则墙段的放置成功率。
        bool horizontalFirst = !preferVertical;
        int preferredLength = random.Next(
            Mathf.Min(minWallSegmentLength, maxWallSegmentLength),
            Mathf.Max(minWallSegmentLength, maxWallSegmentLength) + 1
        );

        if (TryPlaceWallSegment(anchor, preferredLength, horizontalFirst, random))
        {
            placedVertical = !horizontalFirst;
            return true;
        }

        if (TryPlaceWallSegment(anchor, preferredLength, !horizontalFirst, random))
        {
            placedVertical = horizontalFirst;
            return true;
        }

        for (int length = preferredLength - 1; length >= minWallSegmentLength; length--)
        {
            if (TryPlaceWallSegment(anchor, length, horizontalFirst, random))
            {
                placedVertical = !horizontalFirst;
                return true;
            }
            if (TryPlaceWallSegment(anchor, length, !horizontalFirst, random))
            {
                placedVertical = horizontalFirst;
                return true;
            }
        }

        return false;
    }

    private bool TryPlaceWallSegment(Vector3Int anchor, int length, bool horizontal, System.Random random)
    {
        if (length <= 0)
            return false;

        int width = horizontal ? length : 1;
        int height = horizontal ? 1 : length;
        int[] startOffsets = new[] { -(length / 2), 0, -(length - 1) };

        for (int i = 0; i < startOffsets.Length; i++)
        {
            Vector3Int start = anchor;
            if (horizontal)
                start.x += startOffsets[i];
            else
                start.y += startOffsets[i];

            if (!CanPlaceObstacle(start, width, height))
                continue;

            PlaceObstacle(start, width, height, random);
            return true;
        }

        return false;
    }

    /// <summary>
    /// 从多个候选形状中挑第一个合法形状落地。
    /// “合法”不只意味着没有越界，还包括不贴玩家安全区、不阻塞关键通道、
    /// 并且放置后整张可玩区域仍然保持连通。
    /// </summary>
    private bool TryPlaceObstacleShape(Vector3Int anchor, System.Random random, bool allowComplex)
    {
        List<List<Vector3Int>> candidates = BuildShapeCandidates(anchor, random, allowComplex);
        for (int i = 0; i < candidates.Count; i++)
        {
            if (!CanPlaceObstacleShape(candidates[i]))
                continue;

            PlaceObstacleShape(candidates[i], random);
            return true;
        }

        return false;
    }

    /// <summary>
    /// 尝试放置一个图案化障碍形状，用于让后期地图更有规律而不是纯随机散点。
    /// </summary>
    private bool TryPlacePatternedObstacleShape(Vector3Int anchor, System.Random random, int index, int waveNum)
    {
        List<List<Vector3Int>> candidates = BuildPatternedShapeCandidates(anchor, random, index, waveNum);
        for (int i = 0; i < candidates.Count; i++)
        {
            if (!CanPlaceObstacleShape(candidates[i]))
                continue;

            PlaceObstacleShape(candidates[i], random);
            return true;
        }

        return false;
    }

    /// <summary>
    /// 生成结构化障碍候选列表。
    /// 主题由波次和 seed 决定，同一波的障碍会更像一组有意设计的废墟/肋骨/阶梯，
    /// 而不是完全随机散点；末尾仍追加简单线段作为兜底，保证放置成功率。
    /// </summary>
    private List<List<Vector3Int>> BuildPatternedShapeCandidates(Vector3Int anchor, System.Random random, int index, int waveNum)
    {
        var result = new List<List<Vector3Int>>();
        // 波次和 seed 决定图案主题，使不同回合有变化但不会完全失控。
        int theme = Mathf.Abs(seedOffset + waveNum) % 4;
        int length = Mathf.Clamp(maxWallSegmentLength + 1, 4, Mathf.Max(4, Mathf.Max(maxShapeWidth, maxShapeHeight) + 2));
        bool vertical = index % 2 == 0;

        switch (theme)
        {
            case 0:
                result.Add(BuildRuinClusterShape(anchor, random, vertical));
                result.Add(BuildParallelRibsShape(anchor, length, vertical));
                result.Add(BuildCrossShape(anchor, Mathf.Min(2, Mathf.Max(1, length / 2))));
                result.Add(BuildTShape(anchor, random, length));
                result.Add(BuildLineShape(anchor, length + 1, vertical));
                break;
            case 1:
                result.Add(BuildRuinClusterShape(anchor, random, vertical));
                result.Add(BuildParallelRibsShape(anchor, length, !vertical));
                result.Add(BuildBrokenLineShape(anchor, random, length + 2, vertical));
                result.Add(BuildStepShape(anchor, length, vertical, index % 4 < 2));
                result.Add(BuildLineShape(anchor, length + 1, vertical));
                break;
            case 2:
                result.Add(BuildRuinClusterShape(anchor, random, vertical));
                result.Add(BuildParallelRibsShape(anchor, length, vertical));
                result.Add(BuildUShape(anchor, random, vertical));
                result.Add(BuildLShape(anchor, random, length));
                result.Add(BuildBlockShape(anchor, random));
                break;
            default:
                result.Add(BuildRuinClusterShape(anchor, random, !vertical));
                result.Add(BuildParallelRibsShape(anchor, length, vertical));
                result.Add(BuildStepShape(anchor, length, vertical, random.Next(2) == 0));
                result.Add(BuildTShape(anchor, random, length));
                result.Add(BuildBrokenLineShape(anchor, random, length + 1, !vertical));
                break;
        }

        result.Add(BuildLineShape(anchor, Mathf.Max(minWallSegmentLength, length - 1), vertical));
        result.Add(BuildLineShape(anchor, Mathf.Max(minWallSegmentLength, length - 2), !vertical));
        return result;
    }

    /// <summary>
    /// 生成普通随机障碍候选列表。
    /// 复杂形状优先提升地图变化，线段和小块作为兜底提升成功率；
    /// 调用方会按顺序验证，所以这里的候选顺序会直接影响最终地图风格。
    /// </summary>
    private List<List<Vector3Int>> BuildShapeCandidates(Vector3Int anchor, System.Random random, bool allowComplex)
    {
        var result = new List<List<Vector3Int>>();
        bool preferVertical = random.NextDouble() < Mathf.Clamp01(verticalWallChance);
        int minLength = Mathf.Max(2, Mathf.Min(minWallSegmentLength, maxWallSegmentLength));
        int maxLength = Mathf.Max(minLength, Mathf.Min(Mathf.Max(minWallSegmentLength, maxWallSegmentLength), Mathf.Max(maxShapeWidth, maxShapeHeight)));
        int length = random.Next(minLength, maxLength + 1);

        if (allowComplex && random.NextDouble() < Mathf.Clamp01(complexShapeChance))
        {
            int variant = random.Next(4);
            if (variant == 0)
                result.Add(BuildRuinClusterShape(anchor, random, preferVertical));
            else if (variant == 1)
                result.Add(BuildParallelRibsShape(anchor, length, preferVertical));
            else if (variant == 2 && random.NextDouble() < Mathf.Clamp01(blockShapeChance))
                result.Add(BuildUShape(anchor, random, preferVertical));
            else
                result.Add(BuildStepShape(anchor, length, preferVertical, random.Next(2) == 0));
        }

        result.Add(BuildBrokenLineShape(anchor, random, length + 1, preferVertical));
        result.Add(BuildBlockShape(anchor, random));
        result.Add(BuildLineShape(anchor, length, preferVertical));
        result.Add(BuildLineShape(anchor, length, !preferVertical));

        if (length > minLength)
        {
            result.Add(BuildLineShape(anchor, length - 1, preferVertical));
            result.Add(BuildLineShape(anchor, length - 1, !preferVertical));
        }

        ShuffleInPlace(random, result);
        return result;
    }

    private List<Vector3Int> BuildLineShape(Vector3Int anchor, int length, bool vertical)
    {
        var cells = new List<Vector3Int>();
        int safeLength = Mathf.Max(1, length);
        int start = -(safeLength / 2);
        for (int i = 0; i < safeLength; i++)
        {
            Vector3Int offset = vertical
                ? new Vector3Int(0, start + i, 0)
                : new Vector3Int(start + i, 0, 0);
            cells.Add(anchor + offset);
        }
        return cells;
    }

    private List<Vector3Int> BuildLShape(Vector3Int anchor, System.Random random, int length)
    {
        var cells = new List<Vector3Int>();
        int armA = Mathf.Clamp(length, 2, Mathf.Max(2, maxShapeWidth));
        int armB = Mathf.Clamp(random.Next(2, Mathf.Max(3, maxShapeHeight + 1)), 2, Mathf.Max(2, maxShapeHeight));
        int dirX = random.Next(2) == 0 ? -1 : 1;
        int dirY = random.Next(2) == 0 ? -1 : 1;

        for (int i = 0; i < armA; i++)
            cells.Add(anchor + new Vector3Int(i * dirX, 0, 0));
        for (int i = 1; i < armB; i++)
            cells.Add(anchor + new Vector3Int(0, i * dirY, 0));

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildCrossShape(Vector3Int anchor, int armLength)
    {
        var cells = new List<Vector3Int> { anchor };
        int safeArm = Mathf.Clamp(armLength, 1, 3);
        for (int i = 1; i <= safeArm; i++)
        {
            cells.Add(anchor + new Vector3Int(i, 0, 0));
            cells.Add(anchor + new Vector3Int(-i, 0, 0));
            cells.Add(anchor + new Vector3Int(0, i, 0));
            cells.Add(anchor + new Vector3Int(0, -i, 0));
        }
        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildUShape(Vector3Int anchor, System.Random random, bool vertical)
    {
        var cells = new List<Vector3Int>();
        int width = Mathf.Clamp(random.Next(4, Mathf.Max(5, maxShapeWidth + 1)), 4, Mathf.Max(4, maxShapeWidth));
        int height = Mathf.Clamp(random.Next(4, Mathf.Max(5, maxShapeHeight + 1)), 4, Mathf.Max(4, maxShapeHeight));
        int startX = -(width / 2);
        int startY = -(height / 2);
        bool openPositive = random.Next(2) == 0;

        for (int x = 0; x < width; x++)
        {
            for (int y = 0; y < height; y++)
            {
                bool sideA = x == 0;
                bool sideB = x == width - 1;
                bool baseSide = openPositive ? y == 0 : y == height - 1;
                if (sideA || sideB || baseSide)
                {
                    Vector3Int offset = new Vector3Int(startX + x, startY + y, 0);
                    cells.Add(vertical ? anchor + offset : anchor + new Vector3Int(offset.y, offset.x, 0));
                }
            }
        }

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildRuinClusterShape(Vector3Int anchor, System.Random random, bool vertical)
    {
        var cells = new List<Vector3Int>();
        int width = Mathf.Clamp(random.Next(5, Mathf.Max(6, maxShapeWidth + 1)), 5, Mathf.Max(5, maxShapeWidth));
        int height = Mathf.Clamp(random.Next(4, Mathf.Max(5, maxShapeHeight + 1)), 4, Mathf.Max(4, maxShapeHeight));
        int startX = -(width / 2);
        int startY = -(height / 2);
        int openingA = random.Next(1, Mathf.Max(2, width - 1));
        int openingB = random.Next(1, Mathf.Max(2, height - 1));

        for (int x = 0; x < width; x++)
        {
            for (int y = 0; y < height; y++)
            {
                bool border = x == 0 || x == width - 1 || y == 0 || y == height - 1;
                if (!border)
                    continue;

                bool horizontalDoor = (y == 0 || y == height - 1) && Mathf.Abs(x - openingA) <= 1;
                bool verticalDoor = (x == 0 || x == width - 1) && y == openingB;
                if (horizontalDoor || verticalDoor)
                    continue;

                Vector3Int offset = new Vector3Int(startX + x, startY + y, 0);
                cells.Add(vertical ? anchor + offset : anchor + new Vector3Int(offset.y, offset.x, 0));
            }
        }

        if (width >= 6 && height >= 5)
        {
            int pillarX = random.Next(2, width - 2);
            int pillarY = random.Next(2, height - 2);
            Vector3Int pillar = new Vector3Int(startX + pillarX, startY + pillarY, 0);
            cells.Add(vertical ? anchor + pillar : anchor + new Vector3Int(pillar.y, pillar.x, 0));
        }

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildParallelRibsShape(Vector3Int anchor, int length, bool vertical)
    {
        var cells = new List<Vector3Int>();
        int safeLength = Mathf.Clamp(length, 5, 8);
        int start = -(safeLength / 2);
        int ribGap = minimumWalkGapTiles + 1;

        for (int i = 0; i < safeLength; i++)
        {
            if (vertical)
            {
                cells.Add(anchor + new Vector3Int(0, start + i, 0));
                cells.Add(anchor + new Vector3Int(ribGap, start + i, 0));
            }
            else
            {
                cells.Add(anchor + new Vector3Int(start + i, 0, 0));
                cells.Add(anchor + new Vector3Int(start + i, ribGap, 0));
            }
        }

        Vector3Int capOffset = vertical
            ? new Vector3Int(ribGap / 2, start, 0)
            : new Vector3Int(start, ribGap / 2, 0);
        cells.Add(anchor + capOffset);

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildStepShape(Vector3Int anchor, int length, bool vertical, bool positiveStep)
    {
        var cells = new List<Vector3Int>();
        int safeLength = Mathf.Clamp(length, 4, 7);
        int start = -(safeLength / 2);
        int stepDirection = positiveStep ? 1 : -1;

        for (int i = 0; i < safeLength; i++)
        {
            int sideOffset = i < safeLength / 2 ? 0 : stepDirection;
            Vector3Int offset = vertical
                ? new Vector3Int(sideOffset, start + i, 0)
                : new Vector3Int(start + i, sideOffset, 0);
            cells.Add(anchor + offset);
        }

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildTShape(Vector3Int anchor, System.Random random, int length)
    {
        var cells = new List<Vector3Int>();
        bool verticalStem = random.NextDouble() < 0.5;
        int stem = Mathf.Clamp(length, 3, Mathf.Max(3, verticalStem ? maxShapeHeight : maxShapeWidth));
        int cap = Mathf.Clamp(random.Next(3, Mathf.Max(4, (verticalStem ? maxShapeWidth : maxShapeHeight) + 1)), 3, Mathf.Max(3, verticalStem ? maxShapeWidth : maxShapeHeight));
        int stemStart = -(stem / 2);
        int capStart = -(cap / 2);

        for (int i = 0; i < stem; i++)
        {
            Vector3Int offset = verticalStem
                ? new Vector3Int(0, stemStart + i, 0)
                : new Vector3Int(stemStart + i, 0, 0);
            cells.Add(anchor + offset);
        }

        for (int i = 0; i < cap; i++)
        {
            Vector3Int offset = verticalStem
                ? new Vector3Int(capStart + i, stemStart + stem - 1, 0)
                : new Vector3Int(stemStart + stem - 1, capStart + i, 0);
            cells.Add(anchor + offset);
        }

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildBlockShape(Vector3Int anchor, System.Random random)
    {
        int width = Mathf.Min(3, Mathf.Clamp(random.Next(2, Mathf.Max(3, maxShapeWidth + 1)), 2, Mathf.Max(2, maxShapeWidth)));
        int height = Mathf.Min(3, Mathf.Clamp(random.Next(2, Mathf.Max(3, maxShapeHeight + 1)), 2, Mathf.Max(2, maxShapeHeight)));
        var cells = new List<Vector3Int>();
        int startX = -(width / 2);
        int startY = -(height / 2);

        for (int x = 0; x < width; x++)
        {
            for (int y = 0; y < height; y++)
            {
                if (width == 3 && height == 3 && x == 1 && y == 1 && random.NextDouble() < 0.65)
                    continue;

                cells.Add(anchor + new Vector3Int(startX + x, startY + y, 0));
            }
        }

        return DeduplicateCells(cells);
    }

    private List<Vector3Int> BuildBrokenLineShape(Vector3Int anchor, System.Random random, int length, bool vertical)
    {
        var cells = BuildLineShape(anchor, Mathf.Max(4, length), vertical);
        if (cells.Count > 3)
            cells.RemoveAt(random.Next(1, cells.Count - 1));
        return cells;
    }

    private static List<Vector3Int> DeduplicateCells(List<Vector3Int> cells)
    {
        var result = new List<Vector3Int>();
        var seen = new HashSet<Vector3Int>();
        for (int i = 0; i < cells.Count; i++)
        {
            if (seen.Add(cells[i]))
                result.Add(cells[i]);
        }
        return result;
    }

    private static void ShuffleInPlace<T>(System.Random random, List<T> list)
    {
        for (int i = 0; i < list.Count; i++)
        {
            int j = random.Next(i, list.Count);
            T temp = list[i];
            list[i] = list[j];
            list[j] = temp;
        }
    }

    /// <summary>
    /// 构建随机锚点池。
    /// 障碍生成不直接遍历 Tilemap 顺序，而是先打乱候选点，避免所有障碍总是从左下角开始生成。
    /// </summary>
    private List<Vector3Int> BuildRandomAnchorPool(System.Random random)
    {
        var anchors = new List<Vector3Int>(obstacleCandidates);
        ShuffleInPlace(random, anchors);
        return anchors;
    }

    private List<Vector3Int> BuildStructuredAnchorPool(System.Random random)
    {
        var anchors = new List<Vector3Int>();

        int stepX = Mathf.Max(1, obstacleGridStepX);
        int stepY = Mathf.Max(1, obstacleGridStepY);
        int jitter = Mathf.Max(0, obstacleGridJitter);

        for (int y = obstacleBoundsMin.y; y < obstacleBoundsMaxExclusive.y; y += stepY)
        {
            if (random.NextDouble() < obstacleRowSkipChance)
                continue;

            bool staggered = ((y - obstacleBoundsMin.y) / stepY) % 2 == 1;
            int rowOffset = staggered ? stepX / 2 : 0;
            for (int x = obstacleBoundsMin.x + rowOffset; x < obstacleBoundsMaxExclusive.x; x += stepX)
            {
                int anchorX = Mathf.Clamp(x + random.Next(-jitter, jitter + 1), obstacleBoundsMin.x, obstacleBoundsMaxExclusive.x - 1);
                int anchorY = Mathf.Clamp(y + random.Next(-jitter, jitter + 1), obstacleBoundsMin.y, obstacleBoundsMaxExclusive.y - 1);
                var candidate = new Vector3Int(anchorX, anchorY, 0);
                if (!obstacleCandidateLookup.Contains(candidate))
                    continue;

                anchors.Add(candidate);
            }
        }

        ShuffleInPlace(random, anchors);
        return anchors;
    }

    private List<Vector3Int> BuildPatternedAnchorPool(System.Random random, int waveNum)
    {
        var anchors = new List<Vector3Int>();
        if (obstacleBoundsMaxExclusive.x <= obstacleBoundsMin.x || obstacleBoundsMaxExclusive.y <= obstacleBoundsMin.y)
            return anchors;

        int centerX = Mathf.FloorToInt((obstacleBoundsMin.x + obstacleBoundsMaxExclusive.x - 1) * 0.5f);
        int centerY = Mathf.FloorToInt((obstacleBoundsMin.y + obstacleBoundsMaxExclusive.y - 1) * 0.5f);
        int halfWidth = Mathf.Max(3, (obstacleBoundsMaxExclusive.x - obstacleBoundsMin.x) / 2);
        int halfHeight = Mathf.Max(3, (obstacleBoundsMaxExclusive.y - obstacleBoundsMin.y) / 2);
        int spacingX = Mathf.Max(minimumWalkGapTiles + 3, obstacleGridStepX + 1);
        int spacingY = Mathf.Max(minimumWalkGapTiles + 3, obstacleGridStepY + 1);
        int theme = Mathf.Abs(seedOffset + waveNum) % 4;

        AddPatternAnchor(anchors, centerX, centerY);

        if (theme == 0)
        {
            AddMirroredAnchorPair(anchors, centerX, centerY, spacingX, 0);
            AddMirroredAnchorPair(anchors, centerX, centerY, 0, spacingY);
            AddMirroredAnchorPair(anchors, centerX, centerY, spacingX, spacingY);
            AddMirroredAnchorPair(anchors, centerX, centerY, spacingX, -spacingY);
        }
        else if (theme == 1)
        {
            for (int row = -1; row <= 1; row++)
            {
                int y = centerY + (row * spacingY);
                AddPatternAnchor(anchors, centerX - spacingX, y);
                AddPatternAnchor(anchors, centerX + spacingX, y);
            }
            AddMirroredAnchorPair(anchors, centerX, centerY, spacingX * 2, spacingY / 2);
        }
        else if (theme == 2)
        {
            int cornerX = Mathf.Max(spacingX, halfWidth - spacingX);
            int cornerY = Mathf.Max(spacingY, halfHeight - spacingY);
            AddMirroredAnchorPair(anchors, centerX, centerY, cornerX, cornerY);
            AddMirroredAnchorPair(anchors, centerX, centerY, cornerX, -cornerY);
            AddMirroredAnchorPair(anchors, centerX, centerY, spacingX, 0);
        }
        else
        {
            for (int i = -2; i <= 2; i++)
            {
                AddPatternAnchor(anchors, centerX + (i * spacingX / 2), centerY + (i * spacingY / 2));
                AddPatternAnchor(anchors, centerX + (i * spacingX / 2), centerY - (i * spacingY / 2));
            }
        }

        int jitter = Mathf.Clamp(obstacleGridJitter, 0, 1);
        if (jitter > 0)
        {
            for (int i = 0; i < anchors.Count; i++)
            {
                Vector3Int anchor = anchors[i];
                anchor.x += random.Next(-jitter, jitter + 1);
                anchor.y += random.Next(-jitter, jitter + 1);
                anchors[i] = ClampToObstacleBounds(anchor);
            }
        }

        return FilterPatternAnchors(anchors);
    }

    private void AddMirroredAnchorPair(List<Vector3Int> anchors, int centerX, int centerY, int offsetX, int offsetY)
    {
        AddPatternAnchor(anchors, centerX + offsetX, centerY + offsetY);
        if (mirrorPatternedLayouts)
            AddPatternAnchor(anchors, centerX - offsetX, centerY - offsetY);
    }

    private void AddPatternAnchor(List<Vector3Int> anchors, int x, int y)
    {
        anchors.Add(new Vector3Int(x, y, 0));
    }

    private Vector3Int ClampToObstacleBounds(Vector3Int anchor)
    {
        anchor.x = Mathf.Clamp(anchor.x, obstacleBoundsMin.x, obstacleBoundsMaxExclusive.x - 1);
        anchor.y = Mathf.Clamp(anchor.y, obstacleBoundsMin.y, obstacleBoundsMaxExclusive.y - 1);
        anchor.z = 0;
        return anchor;
    }

    private List<Vector3Int> FilterPatternAnchors(List<Vector3Int> anchors)
    {
        var filtered = new List<Vector3Int>();
        var seen = new HashSet<Vector3Int>();
        for (int i = 0; i < anchors.Count; i++)
        {
            Vector3Int anchor = ClampToObstacleBounds(anchors[i]);
            if (!obstacleCandidateLookup.Contains(anchor))
                continue;
            if (!seen.Add(anchor))
                continue;

            filtered.Add(anchor);
        }
        return filtered;
    }

    private static void ShuffleInPlace(System.Random random, List<Vector3Int> list)
    {
        for (int i = 0; i < list.Count; i++)
        {
            int j = random.Next(i, list.Count);
            Vector3Int temp = list[i];
            list[i] = list[j];
            list[j] = temp;
        }
    }

    /// <summary>
    /// 检查矩形障碍是否能放置。
    /// 这里集中处理边界、安全区、候选格、最小间距和连通性，
    /// 调用方只需要关心“能放/不能放”，不需要重复理解地形约束。
    /// </summary>
    private bool CanPlaceObstacle(Vector3Int anchor, int width, int height)
    {
        if (width <= 0 || height <= 0)
            return false;

        if (anchor.x < obstacleBoundsMin.x || anchor.y < obstacleBoundsMin.y)
            return false;

        if (anchor.x + width > obstacleBoundsMaxExclusive.x ||
            anchor.y + height > obstacleBoundsMaxExclusive.y)
        {
            return false;
        }

        // 放置前同时检查候选范围、已有墙体/障碍、出生点距离和障碍间隔。
        float clearanceSqr = spawnClearanceRadius * spawnClearanceRadius;
        int spawnPointMinX = anchor.x - spawnPointClearanceTiles;
        int spawnPointMinY = anchor.y - spawnPointClearanceTiles;
        int spawnPointMaxX = anchor.x + width - 1 + spawnPointClearanceTiles;
        int spawnPointMaxY = anchor.y + height - 1 + spawnPointClearanceTiles;

        for (int x = anchor.x; x < anchor.x + width; x++)
        {
            for (int y = anchor.y; y < anchor.y + height; y++)
            {
                var position = new Vector3Int(x, y, 0);

                if (!obstacleCandidateLookup.Contains(position))
                    return false;
                if (obstacleTilemap.HasTile(position))
                    return false;

                foreach (var point in obstacleSpawnPoints)
                {
                    if ((obstacleTilemap.GetCellCenterWorld(position) - point).sqrMagnitude <= clearanceSqr)
                        return false;
                }
            }
        }

        if (spawnPointClearanceTiles > 0)
        {
            for (int i = 0; i < obstacleSpawnPoints.Count; i++)
            {
                Vector3Int spawnCell = obstacleTilemap.WorldToCell(obstacleSpawnPoints[i]);
                if (spawnCell.x >= spawnPointMinX && spawnCell.x <= spawnPointMaxX &&
                    spawnCell.y >= spawnPointMinY && spawnCell.y <= spawnPointMaxY)
                {
                    return false;
                }
            }
        }

        if (obstacleClearanceTiles > 0)
        {
            int minX = anchor.x - obstacleClearanceTiles;
            int minY = anchor.y - obstacleClearanceTiles;
            int maxX = anchor.x + width - 1 + obstacleClearanceTiles;
            int maxY = anchor.y + height - 1 + obstacleClearanceTiles;

            if (minX < obstacleBoundsMin.x || minY < obstacleBoundsMin.y)
                return false;
            if (maxX >= obstacleBoundsMaxExclusive.x || maxY >= obstacleBoundsMaxExclusive.y)
                return false;

            for (int x = minX; x <= maxX; x++)
            {
                for (int y = minY; y <= maxY; y++)
                {
                    Vector3Int check = new Vector3Int(x, y, 0);
                    if (wallTilemap != null && wallTilemap.HasTile(check))
                        return false;
                    if (obstacleTilemap.HasTile(check))
                        return false;
                }
            }
        }

        return true;
    }

    /// <summary>
    /// 将世界坐标转换为 Tilemap 格子并判断是否可走。
    /// 敌人寻路、Boss 传送、波次出生点修正都会依赖这个接口。
    /// </summary>
    /// <summary>
    /// 给敌人寻路、出生点修正和投射物逻辑使用的世界坐标可行走检测。
    /// clearanceTiles 用于给体型较大的单位预留半径，避免只检测中心点导致身体卡进墙里。
    /// </summary>
    public bool IsWorldPositionWalkable(Vector3 worldPosition, int clearanceTiles = 0)
    {
        if (!Initialize())
            return true;

        if (groundTilemap == null)
            return true;

        Vector3Int cell = groundTilemap.WorldToCell(worldPosition);
        int extra = Mathf.Max(0, clearanceTiles);
        BoundsInt bounds = activeArenaBounds.size.x > 0 && activeArenaWave >= squareArenaFromWave
            ? activeArenaBounds
            : originalGroundBounds;

        for (int x = cell.x - extra; x <= cell.x + extra; x++)
        {
            for (int y = cell.y - extra; y <= cell.y + extra; y++)
            {
                Vector3Int position = new Vector3Int(x, y, 0);
                if (position.x < bounds.xMin || position.x >= bounds.xMax ||
                    position.y < bounds.yMin || position.y >= bounds.yMax)
                {
                    return false;
                }
                if (!groundTilemap.HasTile(position))
                    return false;
                if (wallTilemap != null && wallTilemap.HasTile(position))
                    return false;
                if (obstacleTilemap != null && obstacleTilemap.HasTile(position))
                    return false;
            }
        }

        return true;
    }

    /// <summary>
    /// 判断一组墙体格子能否作为完整障碍物放置。
    /// 除了检查每个格子合法，还会确保不会破坏通路间隙和地图连通性。
    /// </summary>
    /// <summary>
    /// 检查任意形状障碍能否放置。
    /// 复杂形状不是矩形，所以需要逐格验证，并在临时 blocked 集合中模拟放置后的地图，
    /// 再跑连通性检查，保证形状落地后仍能绕行。
    /// </summary>
    private bool CanPlaceObstacleShape(List<Vector3Int> cells)
    {
        if (cells == null || cells.Count == 0)
            return false;

        var shape = new HashSet<Vector3Int>(cells);
        if (shape.Count == 0)
            return false;

        float clearanceSqr = spawnClearanceRadius * spawnClearanceRadius;
        foreach (var position in shape)
        {
            if (!IsObstacleCandidate(position))
                return false;
            if (obstacleTilemap.HasTile(position))
                return false;

            foreach (var point in obstacleSpawnPoints)
            {
                if ((obstacleTilemap.GetCellCenterWorld(position) - point).sqrMagnitude <= clearanceSqr)
                    return false;
            }
        }

        int gap = Mathf.Max(minimumWalkGapTiles, obstacleClearanceTiles, spawnPointClearanceTiles);
        foreach (var position in shape)
        {
            for (int x = position.x - gap; x <= position.x + gap; x++)
            {
                for (int y = position.y - gap; y <= position.y + gap; y++)
                {
                    Vector3Int check = new Vector3Int(x, y, 0);
                    if (shape.Contains(check))
                        continue;

                    if (x < obstacleBoundsMin.x || y < obstacleBoundsMin.y ||
                        x >= obstacleBoundsMaxExclusive.x || y >= obstacleBoundsMaxExclusive.y)
                    {
                        return false;
                    }

                    if (wallTilemap != null && wallTilemap.HasTile(check))
                        return false;
                    if (obstacleTilemap.HasTile(check))
                        return false;
                }
            }
        }

        return !enableConnectivityValidation || WouldKeepWalkableAreaConnected(shape);
    }

    private bool IsObstacleCandidate(Vector3Int position)
    {
        if (!obstacleCandidateLookup.Contains(position))
            return false;
        if (groundTilemap != null && !groundTilemap.HasTile(position))
            return false;
        if (wallTilemap != null && wallTilemap.HasTile(position))
            return false;
        return true;
    }

    public Vector3 GetPlayableAreaCenterWorld()
    {
        if (!Initialize() || groundTilemap == null)
            return Vector3.zero;

        BoundsInt bounds = activeArenaBounds.size.x > 0 ? activeArenaBounds : groundTilemap.cellBounds;
        if (activeArenaWave < squareArenaFromWave && originalGroundBounds.size.x > 0)
            bounds = originalGroundBounds;
        int centerX = Mathf.FloorToInt((bounds.xMin + bounds.xMax - 1) * 0.5f);
        int centerY = Mathf.FloorToInt((bounds.yMin + bounds.yMax - 1) * 0.5f);
        return groundTilemap.GetCellCenterWorld(new Vector3Int(centerX, centerY, 0));
    }

    public BoundsInt GetPlayableCellBounds(int insetTiles = 0)
    {
        if (!Initialize() || groundTilemap == null)
            return new BoundsInt();

        BoundsInt bounds = activeArenaBounds.size.x > 0 ? activeArenaBounds : groundTilemap.cellBounds;
        if (activeArenaWave < squareArenaFromWave && originalGroundBounds.size.x > 0)
            bounds = originalGroundBounds;
        int inset = Mathf.Max(0, insetTiles);
        return new BoundsInt(
            bounds.xMin + inset,
            bounds.yMin + inset,
            0,
            Mathf.Max(0, bounds.size.x - (inset * 2)),
            Mathf.Max(0, bounds.size.y - (inset * 2)),
            1
        );
    }

    public Vector3 GetCellCenterWorld(Vector3Int cell)
    {
        if (!Initialize() || groundTilemap == null)
            return Vector3.zero;

        return groundTilemap.GetCellCenterWorld(cell);
    }

    public Vector3Int WorldToPlayableCell(Vector3 worldPosition)
    {
        if (!Initialize() || groundTilemap == null)
            return Vector3Int.FloorToInt(worldPosition);

        return groundTilemap.WorldToCell(worldPosition);
    }

    /// <summary>
    /// 判断指定 Tilemap 格子在给定安全半径内是否可走。
    /// clearanceTiles 用于让大型敌人或生成点远离墙体边缘。
    /// </summary>
    /// <summary>
    /// Tile 单元级可行走检测，是寻路和出生点修正的基础接口。
    /// 它同时考虑竞技场范围、墙体 Tile、障碍 Tile 以及 clearanceTiles 扩展半径。
    /// </summary>
    public bool IsCellWalkable(Vector3Int cell, int clearanceTiles = 0)
    {
        if (!Initialize() || groundTilemap == null)
            return true;

        int extra = Mathf.Max(0, clearanceTiles);
        BoundsInt bounds = activeArenaBounds.size.x > 0 && activeArenaWave >= squareArenaFromWave
            ? activeArenaBounds
            : originalGroundBounds;

        for (int x = cell.x - extra; x <= cell.x + extra; x++)
        {
            for (int y = cell.y - extra; y <= cell.y + extra; y++)
            {
                Vector3Int position = new Vector3Int(x, y, 0);
                if (position.x < bounds.xMin || position.x >= bounds.xMax ||
                    position.y < bounds.yMin || position.y >= bounds.yMax)
                {
                    return false;
                }

                if (!groundTilemap.HasTile(position))
                    return false;
                if (wallTilemap != null && wallTilemap.HasTile(position))
                    return false;
                if (obstacleTilemap != null && obstacleTilemap.HasTile(position))
                    return false;
            }
        }

        return true;
    }

    private void PlaceObstacle(Vector3Int anchor, int width, int height, System.Random random)
    {
        for (int x = anchor.x; x < anchor.x + width; x++)
        {
            for (int y = anchor.y; y < anchor.y + height; y++)
            {
                Vector3Int pos = new Vector3Int(x, y, 0);
                obstacleTilemap.SetTile(pos, obstacleTilePool[random.Next(obstacleTilePool.Count)]);
                obstaclePlacements.Add(pos);
            }
        }
    }

    /// <summary>
    /// 根据当前竞技场边界重新收集可放置障碍的候选格。
    /// 地形每波都会重建，所以候选点不能跨波复用，否则会引用到旧边界或旧墙体。
    /// </summary>
    private void RebuildObstacleCandidates()
    {
        // 候选格子只来自当前竞技场内部的地面，并排除边缘留白，避免障碍贴墙堵死入口。
        obstacleCandidates.Clear();
        obstacleCandidateLookup.Clear();
        obstacleSpawnPoints.Clear();

        BoundsInt bounds = activeArenaBounds.size.x > 0
            ? activeArenaBounds
            : (groundTilemap != null ? groundTilemap.cellBounds : wallTilemap.cellBounds);
        int minX = bounds.xMin + obstacleBorderPadding;
        int minY = bounds.yMin + obstacleBorderPadding;
        int maxX = bounds.xMax - obstacleBorderPadding;
        int maxY = bounds.yMax - obstacleBorderPadding;

        if (maxX <= minX || maxY <= minY)
            return;

        for (int x = minX; x < maxX; x++)
        {
            for (int y = minY; y < maxY; y++)
            {
                var position = new Vector3Int(x, y, 0);

                if (groundTilemap != null && !groundTilemap.HasTile(position))
                    continue;
                if (wallTilemap != null && wallTilemap.HasTile(position))
                    continue;

                obstacleCandidates.Add(position);
                obstacleCandidateLookup.Add(position);
            }
        }

        obstacleBoundsMin = new Vector3Int(minX, minY, 0);
        obstacleBoundsMaxExclusive = new Vector3Int(maxX, maxY, 0);

        var player = GameObject.FindGameObjectWithTag("Player");
        if (player != null)
            obstacleSpawnPoints.Add(player.transform.position);

        // 敌人生成点也参与安全距离检查，防止回合刷新后敌人出生在墙里或被墙包围。
        var enemyManager = FindObjectOfType<EnemyManager>();
        if (enemyManager != null && enemyManager.randTrans != null)
        {
            for (int i = 0; i < enemyManager.randTrans.Length; i++)
            {
                if (enemyManager.randTrans[i] != null)
                    obstacleSpawnPoints.Add(enemyManager.randTrans[i].position);
            }
        }

        if (obstacleTilemap != null)
            obstacleTilemap.ClearAllTiles();
    }

    private void CaptureOriginalLayout()
    {
        // 只捕获一次原始布局，后续 RestoreOriginalLayout 用它恢复第一波地图或关闭随机地形后的状态。
        if (originalLayoutCaptured || groundTilemap == null || wallTilemap == null)
            return;

        CaptureTilemapState(groundTilemap, originalGroundTiles, out originalGroundBounds);
        CaptureTilemapState(wallTilemap, originalWallTiles, out originalWallBounds);
        originalLayoutCaptured = true;
    }

    /// <summary>
    /// 恢复导入场景时的原始 Tilemap。
    /// 第一波或关闭随机地形时会走这里，用来保证主场景初始布局不被上一轮生成结果污染。
    /// </summary>
    private void RestoreOriginalLayout()
    {
        if (!originalLayoutCaptured || groundTilemap == null || wallTilemap == null)
            return;

        RestoreTilemapState(groundTilemap, originalGroundTiles);
        RestoreTilemapState(wallTilemap, originalWallTiles);

        if (obstacleTilemap != null)
        {
            obstacleTilemap.ClearAllTiles();
            obstaclePlacements.Clear();
            obstacleTilemap.RefreshAllTiles();
        }

        activeArenaBounds = originalGroundBounds;
        activeArenaWave = 1;
        EnsureTilemapRendererSorting();
        groundTilemap.RefreshAllTiles();
        wallTilemap.RefreshAllTiles();
    }

    private static void CaptureTilemapState(Tilemap tilemap, Dictionary<Vector3Int, TileBase> target, out BoundsInt bounds)
    {
        target.Clear();
        bounds = tilemap.cellBounds;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                Vector3Int cell = new Vector3Int(x, y, 0);
                TileBase tile = tilemap.GetTile(cell);
                if (tile != null)
                    target[cell] = tile;
            }
        }
    }

    private void PlaceObstacleShape(List<Vector3Int> cells, System.Random random)
    {
        for (int i = 0; i < cells.Count; i++)
        {
            Vector3Int pos = cells[i];
            obstacleTilemap.SetTile(pos, obstacleTilePool[random.Next(obstacleTilePool.Count)]);
            obstaclePlacements.Add(pos);
        }
    }

    /// <summary>
    /// 预判新增障碍后剩余可走区域是否仍然连通。
    /// 该检查避免随机墙体把地图切成互不相通的区域。
    /// </summary>
    private bool WouldKeepWalkableAreaConnected(HashSet<Vector3Int> pendingShape)
    {
        BoundsInt bounds = GetConnectivityBounds();
        if (bounds.size.x <= 0 || bounds.size.y <= 0)
            return true;

        var blocked = new HashSet<Vector3Int>(obstaclePlacements);
        foreach (var cell in pendingShape)
            blocked.Add(cell);

        Vector3Int start = default;
        bool hasStart = false;
        int totalWalkable = 0;

        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                Vector3Int cell = new Vector3Int(x, y, 0);
                if (!IsWalkableCell(cell, blocked))
                    continue;

                totalWalkable++;
                if (!hasStart)
                {
                    start = cell;
                    hasStart = true;
                }
            }
        }

        if (!hasStart)
            return false;

        for (int i = 0; i < obstacleSpawnPoints.Count; i++)
        {
            Vector3Int spawnCell = groundTilemap.WorldToCell(obstacleSpawnPoints[i]);
            if (IsWalkableCell(spawnCell, blocked))
            {
                start = spawnCell;
                break;
            }
        }

        int visitedCount = FloodFillWalkable(start, bounds, blocked, out HashSet<Vector3Int> visited);
        if (visitedCount != totalWalkable)
            return false;

        for (int i = 0; i < obstacleSpawnPoints.Count; i++)
        {
            Vector3Int spawnCell = groundTilemap.WorldToCell(obstacleSpawnPoints[i]);
            if (IsWalkableCell(spawnCell, blocked) && !visited.Contains(spawnCell))
                return false;
        }

        return true;
    }

    private BoundsInt GetConnectivityBounds()
    {
        BoundsInt bounds = activeArenaBounds.size.x > 0 ? activeArenaBounds : originalGroundBounds;
        int inset = Mathf.Max(1, minimumWalkGapTiles);
        return new BoundsInt(
            bounds.xMin + inset,
            bounds.yMin + inset,
            0,
            Mathf.Max(0, bounds.size.x - (inset * 2)),
            Mathf.Max(0, bounds.size.y - (inset * 2)),
            1
        );
    }

    private int FloodFillWalkable(Vector3Int start, BoundsInt bounds, HashSet<Vector3Int> blocked, out HashSet<Vector3Int> visited)
    {
        // 四方向 Flood Fill 用来验证所有可走格仍处于同一个连通分量。
        visited = new HashSet<Vector3Int>();
        var queue = new Queue<Vector3Int>();
        queue.Enqueue(start);
        visited.Add(start);

        Vector3Int[] directions =
        {
            new Vector3Int(1, 0, 0),
            new Vector3Int(-1, 0, 0),
            new Vector3Int(0, 1, 0),
            new Vector3Int(0, -1, 0)
        };

        while (queue.Count > 0)
        {
            Vector3Int current = queue.Dequeue();
            for (int i = 0; i < directions.Length; i++)
            {
                Vector3Int next = current + directions[i];
                if (visited.Contains(next))
                    continue;
                if (next.x < bounds.xMin || next.x >= bounds.xMax || next.y < bounds.yMin || next.y >= bounds.yMax)
                    continue;
                if (!IsWalkableCell(next, blocked))
                    continue;

                visited.Add(next);
                queue.Enqueue(next);
            }
        }

        return visited.Count;
    }

    /// <summary>
    /// Flood Fill 使用的轻量可行走判断。
    /// blocked 代表“如果本次候选障碍真的放下去”之后新增的阻塞格，
    /// 因此它能在真正写入 Tilemap 前预判地图是否会断开。
    /// </summary>
    private bool IsWalkableCell(Vector3Int cell, HashSet<Vector3Int> blocked)
    {
        if (blocked.Contains(cell))
            return false;
        if (groundTilemap == null || !groundTilemap.HasTile(cell))
            return false;
        if (wallTilemap != null && wallTilemap.HasTile(cell))
            return false;
        if (obstacleTilemap != null && obstacleTilemap.HasTile(cell) && !blocked.Contains(cell))
            return false;
        return true;
    }

    private static void RestoreTilemapState(Tilemap tilemap, Dictionary<Vector3Int, TileBase> source)
    {
        tilemap.ClearAllTiles();
        foreach (var pair in source)
            tilemap.SetTile(pair.Key, pair.Value);
    }

    private void PrepareTilePools()
    {
        if (keepWallStyleConsistent && wallStyleSeedTile == null)
        {
            wallStyleSeedTile = FindAnyTile(wallTilemap);
        }

        if (groundTilePool.Count == 0 && groundTilemap != null)
            groundTilePool = ExtractTilesFromMap(groundTilemap);

        if (wallTilePool.Count == 0 && wallTilemap != null)
            wallTilePool = ExtractTilesFromMap(wallTilemap);

        if (obstacleTilePool.Count == 0)
        {
            if (obstacleTilemap != null)
                obstacleTilePool = ExtractTilesFromMap(obstacleTilemap);
            else if (wallTilePool.Count > 0)
                obstacleTilePool = new List<TileBase>(wallTilePool);
        }

        if (applyWallStyleToObstacles && wallStyleSeedTile != null)
        {
            if (obstacleTilePool.Count == 0 || fillWallWithSingleTile)
            {
                obstacleTilePool = new List<TileBase> { wallStyleSeedTile };
            }
            else if (wallTilePool.Count > 0)
            {
                obstacleTilePool = new List<TileBase>(wallTilePool);
            }
        }
    }

    private static List<TileBase> ExtractTilesFromMap(Tilemap tilemap)
    {
        HashSet<TileBase> result = new HashSet<TileBase>();
        var bounds = tilemap.cellBounds;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                TileBase tile = tilemap.GetTile(new Vector3Int(x, y, 0));
                if (tile != null)
                    result.Add(tile);
            }
        }
        return new List<TileBase>(result);
    }

    private static TileBase FindAnyTile(Tilemap tilemap)
    {
        if (tilemap == null)
            return null;

        var bounds = tilemap.cellBounds;
        for (int x = bounds.xMin; x < bounds.xMax; x++)
        {
            for (int y = bounds.yMin; y < bounds.yMax; y++)
            {
                TileBase tile = tilemap.GetTile(new Vector3Int(x, y, 0));
                if (tile != null)
                    return tile;
            }
        }

        return null;
    }

    private void ApplyWallStyleTemplate()
    {
        if (wallTilemap == null)
            return;

        if (fillWallWithSingleTile && wallStyleSeedTile != null)
        {
            var bounds = wallTilemap.cellBounds;
            for (int x = bounds.xMin; x < bounds.xMax; x++)
            {
                for (int y = bounds.yMin; y < bounds.yMax; y++)
                {
                    Vector3Int position = new Vector3Int(x, y, 0);
                    if (wallTilemap.HasTile(position))
                        wallTilemap.SetTile(position, wallStyleSeedTile);
                }
            }
            wallTilemap.RefreshAllTiles();
            return;
        }

        if (wallTilePool.Count == 0)
            return;

        var random = new System.Random(seedOffset);
        RandomizeTilemap(wallTilemap, wallTilePool, random);
    }

    private void ConfigureObstacleTilemap()
    {
        if (obstacleTilemap == null)
            return;

        // 障碍 Tilemap 复用 Wall 标签和墙体渲染层级，让碰撞和视觉都与固定墙一致。
        obstacleTilemap.name = obstacleTilemapName;
        obstacleTilemap.gameObject.tag = "Wall";

        var renderer = obstacleTilemap.GetComponent<TilemapRenderer>();
        if (renderer != null)
        {
            if (syncObstacleRendererStyle && wallTilemapRenderer != null)
            {
                renderer.sharedMaterial = wallTilemapRenderer.sharedMaterial;
            }
            renderer.sortingLayerID = wallTilemapRenderer != null ? wallTilemapRenderer.sortingLayerID : renderer.sortingLayerID;
            renderer.sortingOrder = (wallTilemapRenderer != null ? wallTilemapRenderer.sortingOrder : renderer.sortingOrder) + 1;
            renderer.maskInteraction = SpriteMaskInteraction.None;
            renderer.mode = wallTilemapRenderer != null ? wallTilemapRenderer.mode : renderer.mode;
        }

        if (wallTilemap != null)
            obstacleTilemap.transform.SetParent(wallTilemap.transform.parent, true);

        EnsureTilemapRendererSorting();
    }

    private void EnsureObstacleCollider()
    {
        if (obstacleTilemap == null)
            return;

        var obstacleTilemapCollider = obstacleTilemap.GetComponent<TilemapCollider2D>();
        if (obstacleTilemapCollider == null)
            obstacleTilemapCollider = obstacleTilemap.gameObject.AddComponent<TilemapCollider2D>();
        obstacleTilemapCollider.usedByComposite = true;

        var obstacleComposite = obstacleTilemap.GetComponent<CompositeCollider2D>();
        if (obstacleComposite == null)
            obstacleComposite = obstacleTilemap.gameObject.AddComponent<CompositeCollider2D>();
        obstacleComposite.geometryType = CompositeCollider2D.GeometryType.Polygons;

        obstacleRigidbody = obstacleTilemap.GetComponent<Rigidbody2D>();
        if (obstacleRigidbody == null)
            obstacleRigidbody = obstacleTilemap.gameObject.AddComponent<Rigidbody2D>();
        obstacleRigidbody.bodyType = RigidbodyType2D.Static;
        obstacleRigidbody.simulated = true;
    }

    private Tilemap CreateObstacleTilemap()
    {
        if (wallTilemap == null)
            return null;

        Transform parent = wallTilemap.transform.parent;
        var obj = new GameObject(obstacleTilemapName);
        obj.transform.SetParent(parent, false);
        obj.transform.localPosition = Vector3.zero;
        obj.transform.localRotation = Quaternion.identity;
        obj.transform.localScale = Vector3.one;
        obj.tag = "Wall";

        var tilemap = obj.AddComponent<Tilemap>();
        var renderer = obj.AddComponent<TilemapRenderer>();
        obj.AddComponent<TilemapCollider2D>();

        if (wallTilemapRenderer != null)
        {
            renderer.sharedMaterial = wallTilemapRenderer.sharedMaterial;
            renderer.sortingLayerID = wallTilemapRenderer.sortingLayerID;
            renderer.sortingOrder = wallTilemapRenderer.sortingOrder + 1;
            renderer.mode = wallTilemapRenderer.mode;
            renderer.maskInteraction = SpriteMaskInteraction.None;
        }

        return tilemap;
    }

    private void EnsureTilemapRendererSorting()
    {
        if (groundTilemapRenderer == null && groundTilemap != null)
            groundTilemapRenderer = groundTilemap.GetComponent<TilemapRenderer>();
        if (wallTilemapRenderer == null && wallTilemap != null)
            wallTilemapRenderer = wallTilemap.GetComponent<TilemapRenderer>();

        if (groundTilemapRenderer == null || wallTilemapRenderer == null)
            return;

        wallTilemapRenderer.sortingLayerID = groundTilemapRenderer.sortingLayerID;
        wallTilemapRenderer.sortingOrder = groundTilemapRenderer.sortingOrder + 1;

        if (obstacleTilemap != null)
        {
            var obstacleRenderer = obstacleTilemap.GetComponent<TilemapRenderer>();
            if (obstacleRenderer != null)
            {
                obstacleRenderer.sortingLayerID = groundTilemapRenderer.sortingLayerID;
                obstacleRenderer.sortingOrder = wallTilemapRenderer.sortingOrder + 1;
            }
        }
    }
}
