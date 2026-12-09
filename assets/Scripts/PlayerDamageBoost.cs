// 代码说明：玩家伤害强化：控制强化持续时间、伤害倍率、近战范围和远程三连发联动。
// 所在路径：Assets\Scripts\PlayerDamageBoost.cs
using System.Collections;
using UnityEngine;

public class PlayerDamageBoost : MonoBehaviour
{
    // IsActive 供其他系统判断强化是否开启；DamageMultiplier 供伤害结算读取实际倍率。
    public bool IsActive { get; private set; }
    public float DamageMultiplier { get; private set; } = 1f;

    private Coroutine boostCoroutine;

    /// <summary>
    /// 开启玩家伤害强化，并重置已有强化计时。
    /// 强化不仅提升伤害，还会联动近战范围和远程三连发。
    /// </summary>
    public void ApplyDamageBoost(float multiplier, float duration)
    {
        if (boostCoroutine != null)
            StopCoroutine(boostCoroutine);

        // 非法配置会回退到默认倍率和默认持续时间，保证道具拾取后一定有可见效果。
        boostCoroutine = StartCoroutine(DamageBoostRoutine(multiplier > 0f ? multiplier : 2f, duration > 0f ? duration : 10f));
    }

    /// <summary>
    /// 在限定持续时间内维持强化状态，结束后恢复默认伤害倍率和武器表现。
    /// </summary>
    private IEnumerator DamageBoostRoutine(float multiplier, float duration)
    {
        // 先写倍率再通知武器，保证同一帧内立即发射/命中时能读到强化后的伤害。
        DamageMultiplier = multiplier;
        IsActive = true;
        ApplyWeaponBoost(true);

        yield return new WaitForSeconds(duration);

        ApplyWeaponBoost(false);
        DamageMultiplier = 1f;
        IsActive = false;
        boostCoroutine = null;
    }

    /// <summary>
    /// 将强化开关同步给远程武器、近战斩击和玩家强化视觉。
    /// </summary>
    private void ApplyWeaponBoost(bool active)
    {
        PlayerRangedWeapon rangedWeapon = GetComponentInChildren<PlayerRangedWeapon>(true);
        if (rangedWeapon != null)
            rangedWeapon.SetDamageBoostActive(active);

        Slash slash = GetComponentInChildren<Slash>(true);
        if (slash != null)
            slash.SetDamageBoostActive(active);

        PlayerBoostVisual boostVisual = GetComponent<PlayerBoostVisual>();
        if (boostVisual == null)
            boostVisual = gameObject.AddComponent<PlayerBoostVisual>();
        boostVisual.SetBoostActive(active);
    }
}
