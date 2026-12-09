// 代码说明：Dark Fairy 法术：按动画帧触发落点伤害，并检查墙体阻挡。
// 所在路径：Assets\Scripts\DarkFairySpell.cs

using System;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

[RequireComponent(typeof(SpriteRenderer))]
/// <summary>
/// Dark Fairy 的落点法术对象。
/// Boss 只负责在玩家上方生成它；本脚本负责播放法术帧、在指定动画进度结算一次范围伤害，并在动画结束后销毁。
/// </summary>
public class DarkFairySpell : MonoBehaviour
{
    [SerializeField] private float animationFps = 12f;
    [SerializeField] private float impactNormalizedTime = 0.45f;

    private SpriteRenderer spriteRenderer;
    private Sprite[] frames;
    private float frameTimer;
    private int frameIndex;
    private float elapsedTime;
    private float totalDuration;
    private int damage;
    private float hitRadius;
    private GameObject hitEffect;
    private bool impactTriggered;

    private void Awake()
    {
        spriteRenderer = GetComponent<SpriteRenderer>();
    }

    public void Initialize(string resourcesPath, int damageAmount, float radius, GameObject hitEffectPrefab, SpriteRenderer configuredRenderer = null)
    {
        // Initialize 由 Boss 在运行时调用，因此所有伤害数值、半径、特效和渲染层级都从 Boss 传入。
        if (configuredRenderer != null)
        {
            spriteRenderer = configuredRenderer;
        }
        else if (spriteRenderer == null)
        {
            spriteRenderer = GetComponent<SpriteRenderer>();
        }

        damage = damageAmount;
        hitRadius = radius;
        hitEffect = hitEffectPrefab;
        frames = LoadSortedSprites(resourcesPath);
        frameTimer = 0f;
        frameIndex = 0;
        elapsedTime = 0f;
        impactTriggered = false;
        totalDuration = frames.Length > 0 ? frames.Length / Mathf.Max(animationFps, 1f) : 0.2f;

        if (frames.Length > 0 && spriteRenderer != null)
        {
            spriteRenderer.sprite = frames[0];
        }
        else
        {
            Destroy(gameObject, 0.05f);
        }
    }

    private void Update()
    {
        // 先推进总时间，再按 impactNormalizedTime 判断是否结算伤害；伤害只会触发一次。
        if (frames == null || frames.Length == 0)
            return;

        elapsedTime += Time.deltaTime;
        frameTimer += Time.deltaTime;

        if (!impactTriggered && elapsedTime >= totalDuration * impactNormalizedTime)
        {
            // 伤害点跟随动画进度触发，避免法术刚生成时立刻命中玩家。
            ApplyImpact();
            impactTriggered = true;
        }

        float frameDuration = 1f / Mathf.Max(animationFps, 1f);
        if (frameTimer >= frameDuration)
        {
            frameTimer -= frameDuration;
            frameIndex++;

            if (frameIndex >= frames.Length)
            {
                Destroy(gameObject);
                return;
            }

            if (spriteRenderer != null)
            {
                spriteRenderer.sprite = frames[frameIndex];
            }
        }
    }

    private void ApplyImpact()
    {
        // 只对落点半径内、且未被墙体隔开的玩家造成一次伤害。
        Collider2D[] hits = Physics2D.OverlapCircleAll(transform.position, hitRadius);
        for (int i = 0; i < hits.Length; i++)
        {
            Collider2D hit = hits[i];
            if (!hit.CompareTag("Player"))
                continue;

            ITakenDamage damageable = hit.GetComponent<ITakenDamage>();
            if (damageable == null || damageable.isAttack)
                continue;

            if (IsBlockedByWall(hit.transform.position))
                continue;

            damageable.TakenDamage(damage);
            if (hitEffect != null)
            {
                Instantiate(hitEffect, transform.position, Quaternion.identity);
            }

            FindObjectOfType<CameraController>()?.CameraShake(0.35f);
            break;
        }
    }

    private bool IsBlockedByWall(Vector3 targetPosition)
    {
        // 从落点到目标做短射线检测，墙或障碍物在中间时本次法术不穿透。
        Vector2 origin = transform.position;
        Vector2 destination = targetPosition;
        Vector2 delta = destination - origin;
        float distance = delta.magnitude;
        if (distance <= 0.0001f)
            return false;

        RaycastHit2D[] hits = Physics2D.RaycastAll(origin, delta / distance, distance);
        for (int i = 0; i < hits.Length; i++)
        {
            Collider2D hitCollider = hits[i].collider;
            if (hitCollider == null || hitCollider.CompareTag("Player"))
                continue;

            if (ProjectileCollisionUtility.IsWallOrObstacle(hitCollider))
                return true;
        }

        return false;
    }

    private Sprite[] LoadSortedSprites(string resourcesPath)
    {
        // 与 Boss 帧加载保持同一排序规则，确保 Resources 中按数字命名的帧顺序稳定。
        return Resources.LoadAll<Sprite>(resourcesPath)
            .Where(sprite => sprite != null)
            .OrderBy(sprite => GetNamePrefix(sprite.name), StringComparer.OrdinalIgnoreCase)
            .ThenBy(sprite => GetTrailingNumber(sprite.name))
            .ThenBy(sprite => sprite.name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    private string GetNamePrefix(string spriteName)
    {
        if (string.IsNullOrEmpty(spriteName))
            return string.Empty;

        int index = spriteName.Length - 1;
        while (index >= 0 && char.IsDigit(spriteName[index]))
        {
            index--;
        }

        return spriteName.Substring(0, index + 1);
    }

    private int GetTrailingNumber(string spriteName)
    {
        if (string.IsNullOrEmpty(spriteName))
            return int.MaxValue;

        Match match = Regex.Match(spriteName, @"(\d+)$");
        if (!match.Success)
            return int.MaxValue;

        return int.TryParse(match.Groups[1].Value, out int value) ? value : int.MaxValue;
    }
}
