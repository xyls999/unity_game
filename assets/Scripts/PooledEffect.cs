// 代码说明：池化特效：控制特效播放结束后的自动回收。
// 所在路径：Assets\Scripts\PooledEffect.cs
using System.Collections;
using UnityEngine;

/// <summary>
/// 池化临时特效的自动回收组件。
/// 适合残影、命中特效等只需要存活固定时间的对象；非池化对象会在计时结束后 Destroy。
/// </summary>
public class PooledEffect : MonoBehaviour
{
    // 特效激活后的存活时间，到点后归还对象池或销毁。
    [SerializeField] private float lifetime = 1f;
    private ObjectPool pool;

    /// <summary>
    /// 绑定对象池和本次播放时长。对象再次从池中取出时应重新调用，避免沿用旧时长。
    /// </summary>
    public void Init(ObjectPool pool, float lifetime)
    {
        this.pool = pool;
        this.lifetime = lifetime;
    }

    /// <summary>
    /// 对象每次被池重新激活都会进入这里，因此回收计时天然随每次播放重启。
    /// </summary>
    void OnEnable()
    {
        // 池化对象每次重新激活都启动一次回收计时。
        StartCoroutine(AutoReturn());
    }

    /// <summary>
    /// 等待 lifetime 后归还对象池。activeSelf 检查用于避免已被外部提前关闭时重复回收。
    /// </summary>
    IEnumerator AutoReturn()
    {
        yield return new WaitForSeconds(lifetime);
        // 仍处于激活状态才回收，避免重复 Return 已经被其他逻辑关闭的对象。
        if (pool != null && gameObject.activeSelf)
        {
            pool.Return(gameObject);
        }
        else if (gameObject.activeSelf)
        {
            Destroy(gameObject);
        }
    }
}
