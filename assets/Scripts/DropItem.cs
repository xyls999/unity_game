// 代码说明：掉落物行为：控制吸附、拾取动画和回血/速度/伤害/护盾效果应用。
// 所在路径：Assets\Scripts\DropItem.cs
using System.Collections;
using UnityEngine;

/// <summary>
/// 场景掉落物的运行时行为。
/// DropItemData 只描述“是什么”和“数值是多少”，本脚本负责表现、吸附、拾取入口和把效果应用到玩家组件。
/// </summary>
public class DropItem : MonoBehaviour
{
    [Header("掉落数据")]
    // ScriptableObject 配置让同一个掉落预制体能切换成回血、加速、增伤或护盾等不同奖励。
    public DropItemData data;

    [Header("行为参数")]
    // 玩家进入吸附范围后，掉落物会向玩家移动，降低拾取时的精确走位要求。
    [SerializeField] private float magnetRange = 1.5f;
    // 上下浮动的速度和高度只影响待拾取时的视觉表现。
    [SerializeField] private float bobSpeed = 2f;
    [SerializeField] private float bobHeight = 0.2f;
    // 拾取后播放放大淡出动画的时长，结束后销毁掉落物。
    [SerializeField] private float pickupAnimDuration = 0.3f;

    // player 会懒解析：掉落物可能先于玩家生成，也可能在场景重载后需要重新查找。
    private Transform player;
    // basePosition 是上下浮动的中心点；吸附移动不会反写它，避免拾取前视觉基准漂移。
    private Vector3 basePosition;
    private SpriteRenderer spriteRenderer;
    // 拾取后立即锁住，防止触发器重复进入导致效果叠加或启动多个销毁协程。
    private bool isPickedUp;

    /// <summary>
    /// 初始化视觉和引用。图标优先取数据资产，支持少量预制体承载多种掉落外观。
    /// </summary>
    private void Start()
    {
        ResolvePlayer();
        basePosition = transform.position;
        spriteRenderer = GetComponent<SpriteRenderer>();

        // 数据资产中的图标会覆盖场景中原本的 Sprite，方便同一预制体复用为不同掉落物。
        if (spriteRenderer != null && data != null && data.icon != null)
            spriteRenderer.sprite = data.icon;

        isPickedUp = false;
    }

    /// <summary>
    /// 未拾取时执行待机漂浮和近距离吸附；拾取后由 PickupAnimation 接管表现。
    /// </summary>
    private void Update()
    {
        if (isPickedUp)
            return;

        if (player == null)
            ResolvePlayer();

        // 未拾取时持续围绕出生点做轻微上下浮动。
        transform.position = basePosition + new Vector3(0, Mathf.Sin(Time.time * bobSpeed) * bobHeight, 0);

        if (player == null)
            return;

        // 进入吸附范围后逐帧靠近玩家；这里不修改 basePosition，避免浮动中心被拖走。
        float dist = Vector2.Distance(transform.position, player.position);
        if (dist < magnetRange)
            transform.position = Vector2.MoveTowards(transform.position, player.position, 5f * Time.deltaTime);
    }

    /// <summary>
    /// 拾取判定入口。真正的效果分发放在 Pickup/ApplyEffect，便于后续扩展音效或统计。
    /// </summary>
    private void OnTriggerEnter2D(Collider2D other)
    {
        // Tag 名称必须和场景配置一致，不能翻译。
        if (!other.CompareTag("Player") || isPickedUp)
            return;

        if (player == null)
            player = other.transform;

        Pickup();
    }

    private void ResolvePlayer()
    {
        // 掉落物可能在玩家之后生成或场景切换后重建，因此允许多次解析玩家引用。
        GameObject playerObject = GameObject.FindGameObjectWithTag("Player");
        if (playerObject != null)
            player = playerObject.transform;
    }

    /// <summary>
    /// 处理掉落物拾取入口：先应用效果，再播放拾取动画并销毁对象。
    /// </summary>
    private void Pickup()
    {
        isPickedUp = true;
        ApplyEffect();
        StartCoroutine(PickupAnimation());
    }

    /// <summary>
    /// 根据 DropItemData 的类型把效果分发给玩家对应组件。
    /// 当前支持回血、速度提升、伤害/范围强化和护盾四类效果。
    /// </summary>
    private void ApplyEffect()
    {
        if (data == null || player == null)
            return;

        switch (data.dropType)
        {
            case DropType.Health:
                PlayerHealth ph = player.GetComponent<PlayerHealth>();
                if (ph != null)
                    ph.Heal((int)data.effectValue);
                break;

            case DropType.SpeedBoost:
                PlayerMovement pm = player.GetComponent<PlayerMovement>();
                if (pm != null)
                    pm.ApplySpeedBuff(data.effectValue, data.effectDuration);
                break;

            case DropType.DamageBoost:
                // 优先走 GameManager 的全局伤害加成；没有管理器时给玩家临时挂载兜底组件。
                if (GameManager.instance != null)
                {
                    GameManager.instance.ApplyDamageBoost(data.effectValue, data.effectDuration);
                }
                else
                {
                    PlayerDamageBoost boost = player.GetComponent<PlayerDamageBoost>();
                    if (boost == null)
                        boost = player.gameObject.AddComponent<PlayerDamageBoost>();
                    boost.ApplyDamageBoost(data.effectValue, data.effectDuration);
                }
                break;

            case DropType.Shield:
                // 护盾组件按需添加，保证旧场景中的 Player 也能拾取护盾掉落。
                PlayerShield shield = player.GetComponent<PlayerShield>();
                if (shield == null)
                    shield = player.gameObject.AddComponent<PlayerShield>();
                shield.ApplyShield(data.effectDuration);
                break;
        }
    }

    /// <summary>
    /// 播放掉落物被吸收时的缩放/淡出动画，让拾取反馈更明确。
    /// </summary>
    private IEnumerator PickupAnimation()
    {
        float elapsed = 0f;
        Vector3 startScale = transform.localScale;
        Vector3 endScale = startScale * 1.5f;
        float duration = Mathf.Max(0.01f, pickupAnimDuration);

        while (elapsed < duration)
        {
            elapsed += Time.deltaTime;
            float t = Mathf.Clamp01(elapsed / duration);
            transform.localScale = Vector3.Lerp(startScale, endScale, t);

            if (spriteRenderer != null)
            {
                Color c = spriteRenderer.color;
                c.a = 1f - t;
                spriteRenderer.color = c;
            }

            yield return null;
        }

        Destroy(gameObject);
    }
}
