// 代码说明：受伤接口：统一敌人、Boss、召唤物等可受伤对象的伤害入口。
// 所在路径：Assets\Scripts\ITakenDamage.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 可受伤对象的最小契约。
/// 攻击脚本只依赖该接口，不需要知道目标是玩家、普通敌人、Boss 还是临时召唤物。
/// </summary>
public interface ITakenDamage 
{
    /// <summary>
    /// 受击锁或攻击状态标记。调用方通常用它避免同一帧/同一段攻击重复结算伤害。
    /// </summary>
    bool isAttack { get; set; }

    /// <summary>
    /// 统一伤害入口。实现类负责扣血、受击动画、死亡判定和受击后的无敌/锁定状态。
    /// </summary>
    /// <param name="_amount">本次要结算的伤害值。</param>
    void TakenDamage(int _amount);
}
