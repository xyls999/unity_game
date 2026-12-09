// 代码说明：残影/回声效果：用于移动或攻击后的视觉反馈。
// 所在路径：Assets\Scripts\Echo.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 玩家移动残影生成器。
/// 通过对象池和 PooledEffect 管理短生命周期残影，避免高速移动时大量创建和销毁对象。
/// </summary>
public class Echo : MonoBehaviour
{
    private PlayerMovement playerMovement;
    // 残影预制体会放入对象池反复复用，避免移动时频繁 Instantiate/Destroy。
    public GameObject echo;
    // 两个脚底位置分别生成残影，让移动反馈更贴近角色接地点。
    public Transform footTrans_0;
    public Transform footTrans_1;

    private float timeBtSpawn;
    // 两次残影生成之间的间隔。
    [SerializeField] private float spawnRate;

    private ObjectPool echoPool;
    private const float echoLifetime = 0.3f;

    private void Start()
    {
        playerMovement = GetComponent<PlayerMovement>();
        // 残影生命周期很短，提前创建对象池能减少高速移动时的 GC 和卡顿。
        echoPool = ObjectPool.CreatePool(echo, 20, transform.parent);
    }

    /// <summary>
    /// 仅在玩家有速度时按间隔生成脚底残影；静止时不累积新的残影实例。
    /// </summary>
    private void Update()
    {
        if (playerMovement.GetComponent<Rigidbody2D>().velocity.x != 0 ||
            playerMovement.GetComponent<Rigidbody2D>().velocity.y != 0)
        {
            if (timeBtSpawn >= spawnRate)
            {
                // 每个残影都挂 PooledEffect，时间结束后自动归还到 echoPool。
                GameObject instance_0 = echoPool.Get(footTrans_0.position, Quaternion.identity);
                PooledEffect pe0 = instance_0.GetComponent<PooledEffect>();
                if (pe0 == null) pe0 = instance_0.AddComponent<PooledEffect>();
                pe0.Init(echoPool, echoLifetime);

                GameObject instance_1 = echoPool.Get(footTrans_1.position, Quaternion.identity);
                PooledEffect pe1 = instance_1.GetComponent<PooledEffect>();
                if (pe1 == null) pe1 = instance_1.AddComponent<PooledEffect>();
                pe1.Init(echoPool, echoLifetime);

                timeBtSpawn = 0;
            }
            else
            {
                timeBtSpawn += Time.deltaTime;
            }
        }
    }
}
