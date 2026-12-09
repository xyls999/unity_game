// 代码说明：摄像机控制器：负责镜头跟随、震动和战斗反馈。
// 所在路径：Assets\Scripts\CameraController.cs

using System;
using System.Collections;
using UnityEngine;
using UnityEngine.Tilemaps;

/// <summary>
/// 正交相机控制器。核心职责是跟随 Player、根据 Tilemap 自动计算边界和镜头尺寸，
/// 并叠加命中/爆炸等事件触发的震屏偏移。
/// </summary>
public class CameraController : MonoBehaviour
{
    private const int DefaultScreenWidth = 1920;
    private const int DefaultScreenHeight = 1080;

    private Transform target;
    private Camera targetCamera;
    private Bounds autoMapBounds;
    private int screenWidth;
    private int screenHeight;
    private bool hasAutoBounds;

    [Header("平滑速度与边界限制")]
    // min/max 字段既支持手动配置，也会在自动边界模式下由 CameraClamp 动态覆盖。
    [SerializeField] private float smoothSpeed;
    [SerializeField] private float minX, minY, maxX, maxY;

    [Header("自动适配")]
    // 自动适配依赖 Ground/Wall Tilemap 的渲染边界；如果关卡换图，只要名称不变即可继续工作。
    [SerializeField] private bool useAutoFit = true;
    [SerializeField] private bool lockToMapBounds = true;
    [SerializeField] private string groundTilemapName = "Ground";
    [SerializeField] private string wallTilemapName = "Wall";
    [SerializeField] private float mapPadding = 0.6f;
    [SerializeField] private float fitSmoothSpeed = 6f;
    [SerializeField] private float minAutoOrthoSize = 4f;
    [SerializeField] private float maxAutoOrthoSize = 8f;
    [SerializeField] private float followPanMargin = 0f;

    [Header("相机震动")]
    // shakeActive 是本帧实际偏移，shakeAmplify 是还未衰减完的震动强度。
    private Vector3 shakeActive;
    private float shakeAmplify;

    private void Start()
    {
        target = GameObject.FindGameObjectWithTag("Player")?.GetComponent<Transform>();
        targetCamera = GetComponent<Camera>();
        if (targetCamera == null || !targetCamera.orthographic)
        {
            Debug.LogWarning("CameraController：需要在正交相机组件上使用该脚本。");
        }

        screenWidth = DefaultScreenWidth;
        screenHeight = DefaultScreenHeight;
        if (Screen.width > 0 && Screen.height > 0)
        {
            screenWidth = Screen.width;
            screenHeight = Screen.height;
        }

        if (useAutoFit)
        {
            // 开局读取 Ground/Wall 的 TilemapRenderer 边界，用于自动确定相机可移动范围和正交尺寸。
            UpdateAutoBounds();
        }
    }

    private void Update()
    {
        if (shakeAmplify > 0)
        {
            // 简单震屏：每帧生成随机偏移并逐步衰减，LateUpdate 中再叠加到跟随位置。
            shakeActive = new Vector3(
                UnityEngine.Random.Range(-shakeAmplify, shakeAmplify),
                UnityEngine.Random.Range(-shakeAmplify, shakeAmplify),
                0f
            );
            shakeAmplify -= Time.deltaTime;
        }
        else
        {
            shakeActive = Vector3.zero;
        }
    }

    private void LateUpdate()
    {
        if (target == null)
            return;

        // LateUpdate 在玩家移动后执行，减少镜头追随时的抖动；震屏偏移最后叠加，不参与边界计算。
        if (useAutoFit)
        {
            EnsureAutoBounds();
            ApplyAutoFit();
        }

        var nextPos = new Vector3(target.position.x, target.position.y, -10f);
        var clamped = CameraClamp(nextPos);
        var desired = clamped + shakeActive;
        transform.position = Vector3.Lerp(transform.position, desired, smoothSpeed * Time.deltaTime);
    }

    private void EnsureAutoBounds()
    {
        if (!useAutoFit || !lockToMapBounds || targetCamera == null)
            return;

        if (!hasAutoBounds || screenWidth != Screen.width || screenHeight != Screen.height)
        {
            // 分辨率变化会改变正交相机横向可视范围，需要重新计算可夹取边界。
            screenWidth = Screen.width;
            screenHeight = Screen.height;
            UpdateAutoBounds();
        }
    }

    private void ApplyAutoFit()
    {
        if (targetCamera == null || !hasAutoBounds)
            return;

        // 同时按地图宽高计算所需正交尺寸，取较大值保证完整可玩区域不会被裁掉。
        float aspect = GetAspectSafe();
        float requiredByHeight = autoMapBounds.extents.y + mapPadding;
        float requiredByWidth = (autoMapBounds.extents.x + mapPadding) / aspect;
        float targetOrtho = Mathf.Clamp(Mathf.Max(requiredByHeight, requiredByWidth), minAutoOrthoSize, maxAutoOrthoSize);

        if (lockToMapBounds && followPanMargin > 0f)
        {
            float widthLimitedOrtho = (autoMapBounds.extents.x - followPanMargin) / aspect;
            float heightLimitedOrtho = autoMapBounds.extents.y - followPanMargin;
            float followLimitedOrtho = Mathf.Min(widthLimitedOrtho, heightLimitedOrtho);

            if (followLimitedOrtho > minAutoOrthoSize)
                targetOrtho = Mathf.Min(targetOrtho, followLimitedOrtho);
        }

        targetCamera.orthographicSize = Mathf.Lerp(targetCamera.orthographicSize, targetOrtho, fitSmoothSpeed * Time.deltaTime);
    }

    private Vector3 CameraClamp(Vector3 desired)
    {
        if (!lockToMapBounds || targetCamera == null || !hasAutoBounds)
        {
            return new Vector3(
                Mathf.Clamp(desired.x, minX, maxX),
                Mathf.Clamp(desired.y, minY, maxY),
                -10f
            );
        }

        // 根据当前正交尺寸动态收缩可移动范围，防止镜头边缘越过地图外侧；
        // 当地图比镜头视野更窄/更矮时，把对应轴锁定在地图中心，避免 Clamp 区间反转。
        float halfHeight = targetCamera.orthographicSize;
        float halfWidth = halfHeight * GetAspectSafe();

        if (autoMapBounds.extents.x > halfWidth)
        {
            minX = autoMapBounds.min.x + halfWidth;
            maxX = autoMapBounds.max.x - halfWidth;
        }
        else
        {
            minX = maxX = autoMapBounds.center.x;
        }

        if (autoMapBounds.extents.y > halfHeight)
        {
            minY = autoMapBounds.min.y + halfHeight;
            maxY = autoMapBounds.max.y - halfHeight;
        }
        else
        {
            minY = maxY = autoMapBounds.center.y;
        }

        return new Vector3(
            Mathf.Clamp(desired.x, minX, maxX),
            Mathf.Clamp(desired.y, minY, maxY),
            -10f
        );
    }

    private void UpdateAutoBounds()
    {
        if (!useAutoFit || !lockToMapBounds)
            return;

        // 只使用当前有效场景中的 Ground/Wall Tilemap，避免把项目资源、Prefab 预览或其他场景对象算进边界。
        bool foundBounds = false;
        Bounds result = default;

        var tilemaps = Resources.FindObjectsOfTypeAll<Tilemap>();
        foreach (var tilemap in tilemaps)
        {
            if (tilemap == null || tilemap.gameObject == null || tilemap.gameObject.scene == null || !tilemap.gameObject.scene.IsValid())
                continue;

            string name = tilemap.name;
            if (!name.Equals(groundTilemapName, StringComparison.OrdinalIgnoreCase) &&
                !name.Equals(wallTilemapName, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var rend = tilemap.GetComponent<TilemapRenderer>();
            if (rend == null)
                continue;

            Bounds b = rend.bounds;
            if (foundBounds)
                result.Encapsulate(b);
            else
                result = b;
            foundBounds = true;
        }

        if (!foundBounds)
            return;

        autoMapBounds = result;
        hasAutoBounds = true;
        if (targetCamera != null)
        {
            ApplyAutoFit();
        }
    }

    private float GetAspectSafe()
    {
        if (screenHeight <= 0)
            return 16f / 9f;
        return Mathf.Max(0.1f, screenWidth / (float)screenHeight);
    }

    // 外部系统可直接设置一次震动强度，适合命中、爆炸等瞬时反馈。
    public void CameraShake(float _amount)
    {
        shakeAmplify = _amount;
    }

    // 协程版震屏保留给需要固定时长震动的旧调用路径。
    public IEnumerator CameraShakeCo(float _maxTime, float _amount)
    {
        Vector3 originalPos = transform.localPosition;
        float shakeTime = 0.0f;

        while (shakeTime < _maxTime)
        {
            float x = UnityEngine.Random.Range(-1f, 1f) * _amount;
            float y = UnityEngine.Random.Range(-1f, 1f) * _amount;

            transform.localPosition = new Vector3(x, y, originalPos.z);
            shakeTime += Time.deltaTime;

            yield return new WaitForSeconds(0f);
        }
    }
}
