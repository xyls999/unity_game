// 代码说明：传统子弹逻辑：处理基础子弹飞行、命中和生命周期。
// 所在路径：Assets\Scripts\Bullet.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

// 子弹物体必须带 Collider2D，碰撞回调依赖该组件触发。
public class Bullet : MonoBehaviour
{
    [Header("旧版命中特效")]
    public GameObject BoomEffect;

    private ObjectPool bulletPool;
    private ObjectPool boomPool;

    public void Init(ObjectPool bulletPool, ObjectPool boomPool)
    {
        // 旧版子弹仍走对象池；没有传入爆炸池时会在启用时按特效预制体创建。
        this.bulletPool = bulletPool;
        if (boomPool != null)
            this.boomPool = boomPool;
    }

    private void OnEnable()
    {
        if (boomPool == null)
        {
            boomPool = ObjectPool.CreatePool(BoomEffect, 10, transform.parent);
        }

        // 确保使用连续碰撞检测，防止高速穿透
        Rigidbody2D rb = GetComponent<Rigidbody2D>();
        if (rb != null && rb.collisionDetectionMode != CollisionDetectionMode2D.Continuous)
        {
            rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
        }
    }

    private void OnCollisionEnter2D(Collision2D other)
    {
        // 旧版 Bullet 使用碰撞回调，当前远程武器会禁用它并改用 PlayerProjectile 的触发器流程。
        if(other.gameObject.tag == "Block")
        {
            Debug.Log("命中墙体");
            if (boomPool != null)
            {
                GameObject boom = boomPool.Get(transform.position, Quaternion.identity);
                PooledEffect pe = boom.GetComponent<PooledEffect>();
                if (pe == null) pe = boom.AddComponent<PooledEffect>();
                pe.Init(boomPool, 0.5f);
            }
            ReturnToPool();
        }

        if(other.gameObject.CompareTag("Enemy"))
        {
            // 输出命中的敌人对象名，便于排查旧子弹碰撞目标。
            Debug.Log(other.collider.gameObject.name);

            if (boomPool != null)
            {
                GameObject boom = boomPool.Get(transform.position, Quaternion.identity);
                PooledEffect pe = boom.GetComponent<PooledEffect>();
                if (pe == null) pe = boom.AddComponent<PooledEffect>();
                pe.Init(boomPool, 0.5f);
            }

            ITakenDamage damable = other.gameObject.GetComponent<ITakenDamage>();
            if (damable != null)
            {
                // 保留旧子弹固定基础伤害，再叠加 GameManager 的全局伤害倍率。
                int damage = (int)(10 * GameManager.instance.damageMultiplier);
                damable.TakenDamage(damage);
            }

            ReturnToPool();
        }
    }

    private void ReturnToPool()
    {
        // 有对象池则回收，没有对象池时销毁，兼容直接实例化的旧用法。
        if (bulletPool != null)
        {
            bulletPool.Return(gameObject);
        }
        else
        {
            Destroy(gameObject);
        }
    }
}
