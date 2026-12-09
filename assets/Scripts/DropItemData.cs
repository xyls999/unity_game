// 代码说明：掉落物数据：定义掉落类型、数值、持续时间和显示配置。
// 所在路径：Assets\Scripts\DropItemData.cs
using UnityEngine;

/// <summary>
/// 掉落物效果类型。数值已进入资源序列化体系，新增类型时应追加而不是重排旧值。
/// </summary>
public enum DropType
{
    // 枚举数值可能已被 ScriptableObject 资产序列化，不能随意改动。
    Health = 0,
    SpeedBoost = 2,
    DamageBoost = 3,
    Shield = 4
}

[CreateAssetMenu(menuName = "NEW DropItem", fileName = "DropItem")]
/// <summary>
/// 掉落物的配置资产。
/// 运行期由 DropItem 读取：icon 决定外观，dropType 决定分发到哪个玩家组件，effectValue/effectDuration 决定效果强度。
/// </summary>
public class DropItemData : ScriptableObject
{
    [Header("基础信息")]
    // itemName 主要用于编辑器识别和后续 UI 展示，不参与拾取逻辑判断。
    public string itemName;
    // icon 会在 DropItem.Start 中覆盖 SpriteRenderer，保证数据和场景外观一致。
    public Sprite icon;
    public DropType dropType;

    [Header("效果参数")]
    // 对不同类型含义不同：回血量、速度倍率、伤害倍率等，由 DropItem.ApplyEffect 分发解释。
    public float effectValue = 1f;
    // 持续型效果的存在时间；瞬时回血类效果通常不依赖该值。
    public float effectDuration = 5f;

    [Header("视觉表现")]
    // 预留给拾取瞬间特效或发光表现；当前运行逻辑主要使用 icon 和 DropItem 自身淡出动画。
    public GameObject pickupEffectPrefab;
    public Color glowColor = Color.white;
}
