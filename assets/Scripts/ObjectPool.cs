// 代码说明：对象池：复用子弹、特效和伤害数字，减少运行时 Instantiate/Destroy。
// 所在路径：Assets\Scripts\ObjectPool.cs
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 简单队列式对象池。
/// 对外只暴露 Get/Return：Get 负责激活和重置基础物理状态，Return 负责关闭并重新挂回池节点。
/// </summary>
public class ObjectPool : MonoBehaviour
{
    // 需要复用的预制体。对象池会把实例作为自身子物体统一管理。
    [SerializeField] private GameObject prefab;
    // 初始化时预热的实例数量；不足时 Get 会按需扩容。
    [SerializeField] private int initialSize = 10;

    // 队列里只存放当前未借出的 inactive 对象；已激活对象不在队列中，避免重复取出。
    private Queue<GameObject> pool = new Queue<GameObject>();

    /// <summary>
    /// 为指定 prefab 创建对象池，并预生成一定数量的对象。
    /// </summary>
    public static ObjectPool CreatePool(GameObject prefab, int initialSize, Transform parent = null)
    {
        // 每种 prefab 独立创建一个池节点，便于层级视图中排查是哪类对象在扩容。
        GameObject poolGo = new GameObject($"Pool_{prefab.name}");
        if (parent != null)
            poolGo.transform.SetParent(parent);

        ObjectPool poolComponent = poolGo.AddComponent<ObjectPool>();
        poolComponent.prefab = prefab;
        poolComponent.initialSize = initialSize;
        poolComponent.Initialize();

        return poolComponent;
    }

    private void Initialize()
    {
        // 预生成对象并保持 inactive，后续取用时只需激活即可。
        for (int i = 0; i < initialSize; i++)
        {
            GameObject go = Instantiate(prefab, transform);
            go.SetActive(false);
            pool.Enqueue(go);
        }
    }

    /// <summary>
    /// 从池中取出对象并设置位置和旋转；池为空时动态补充一个新对象。
    /// </summary>
    public GameObject Get(Vector3 position, Quaternion rotation)
    {
        GameObject go;

        if (pool.Count > 0)
        {
            go = pool.Dequeue();
        }
        else
        {
            // 池耗尽时按需扩容一个新实例，保证玩法不会因为预热数量不足而中断。
            go = Instantiate(prefab, transform);
        }

        go.transform.SetParent(transform, false);
        go.transform.position = position;
        go.transform.rotation = rotation;

        // 重置物理状态，防止速度累积和穿透
        Rigidbody2D rb = go.GetComponent<Rigidbody2D>();
        if (rb != null)
        {
            rb.velocity = Vector2.zero;
            rb.angularVelocity = 0f;
        }

        go.SetActive(true);
        return go;
    }

    /// <summary>
    /// 将对象关闭并放回池中等待下次复用。
    /// </summary>
    public void Return(GameObject go)
    {
        // 回收时关闭对象并重新挂回池节点，避免留在场景层级的旧父物体下。
        // 调用方应只归还从本池借出的对象；这里不做昂贵校验，保持对象池足够轻量。
        go.SetActive(false);
        go.transform.SetParent(transform, false);
        pool.Enqueue(go);
    }

    /// <summary>
    /// 清空当前未被取出的对象。已经借出的对象不会出现在队列里，因此不会被这里销毁。
    /// </summary>
    public void Clear()
    {
        while (pool.Count > 0)
        {
            GameObject go = pool.Dequeue();
            if (go != null) Destroy(go);
        }
    }
}
