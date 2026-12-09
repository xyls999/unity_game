// 代码说明：玩家投射物阻挡接口：让盾兵等对象声明可阻挡玩家子弹。
// 所在路径：Assets\Scripts\IPlayerProjectileBlocker.cs
using UnityEngine;

/// <summary>
/// 玩家投射物的阻挡契约。
/// 实现方负责判断命中部位、朝向、护盾状态等条件；调用方根据返回值决定是否终止普通命中流程。
/// </summary>
public interface IPlayerProjectileBlocker
{
    /// <summary>
    /// 尝试阻挡玩家投射物。
    /// 返回 true 表示投射物已被本对象处理，调用方不应继续造成普通命中伤害。
    /// </summary>
    /// <param name="projectile">命中的玩家投射物实例。</param>
    /// <param name="hitCollider">实际发生碰撞的 Collider，用于区分盾牌、身体等子碰撞体。</param>
    /// <param name="projectileDirection">投射物飞行方向，阻挡逻辑可用它判断正面/背面命中。</param>
    bool TryBlockPlayerProjectile(PlayerProjectile projectile, Collider2D hitCollider, Vector2 projectileDirection);
}
