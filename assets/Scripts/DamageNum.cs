// 代码说明：伤害数字：显示并回收敌人或玩家受到伤害时的浮动数字。
// 所在路径：Assets\Scripts\DamageNum.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// 伤害数字实例的展示控制器。
/// 生命周期由 Init 重置，Update 负责上浮和超时回收，因此同一个对象可被对象池反复复用。
/// </summary>
public class DamageNum : MonoBehaviour
{
    // 伤害数字使用 UI Text 显示，通常由对象池生成在受击位置附近。
    public Text damageText;
    // 数字可见时长，达到后会回收到对象池或直接销毁。
    public float lifeTime;
    // 每秒向上漂浮的速度，用于增强受击反馈。
    public float floatSpeed;

    // pool 为空时说明该数字不是由对象池创建，生命周期结束后走 Destroy 兜底。
    private ObjectPool pool;
    // 每次 Init 都会清零，避免池化复用时沿用上一次显示剩余的计时。
    private float elapsedTime;

    /// <summary>
    /// 初始化伤害数字的归属对象池，并重置本次显示的生命周期计时。
    /// </summary>
    public void Init(ObjectPool pool)
    {
        this.pool = pool;
        elapsedTime = 0f;
    }

    /// <summary>
    /// 每帧处理飘字位移和生命计时；达到 lifeTime 后统一收尾。
    /// </summary>
    private void Update()
    {
        transform.position += new Vector3(0, floatSpeed * Time.deltaTime, 0);
        elapsedTime += Time.deltaTime;
        if (elapsedTime >= lifeTime)
        {
            // 池化对象必须 Return，不能 Destroy；未绑定对象池时才走销毁兜底。
            if (pool != null)
            {
                pool.Return(gameObject);
            }
            else
            {
                Destroy(gameObject);
            }
        }
    }

    /// <summary>
    /// 写入本次显示的数值。该脚本不判断暴击、护盾或减免，只反映调用方传入的最终结果。
    /// </summary>
    public void ShowDamage(int _amount)
    {
        // 只负责展示传入数值，伤害计算由调用方完成。
        damageText.text = _amount.ToString();
    }
}
