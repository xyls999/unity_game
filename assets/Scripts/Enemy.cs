// 代码说明：早期通用敌人：处理基础追踪、攻击、受伤、死亡和计分。
// 所在路径：Assets\Scripts\Enemy.cs

using System.Collections;
using UnityEngine;

/// <summary>
/// 早期通用敌人实现，保留给旧预制体使用。
/// 职责集中在基础生命周期：出生时绑定玩家与寻路代理，Update 中持续追击，受伤时闪白并在血量归零后直接销毁。
/// 新敌人优先使用 StatefulEnemy；本类不引入状态机，便于兼容历史场景和 prefab。
/// </summary>
public class Enemy : MonoBehaviour, ITakenDamage
{
    [Header("基础追击")]
    [SerializeField] private float moveSpeed;
    private Transform target;
    private EnemyPathAgent pathAgent;

    [Header("生命值")]
    [SerializeField] private int maxHp;
    public int hp;

    [Header("受击反馈")]
    private SpriteRenderer sp;
    public float hurtLength;//MARKER 效果持续多久
    private float timeBtwHurt;//MARKER 相当于计数器

    [HideInInspector] public bool isAttacked;
    [SerializeField] private GameObject explosionEffect;

    public bool isAttack { get { return isAttacked; }  set { isAttacked = value; } }

    public GameObject bulletEffect;

    private void Start() 
    {
        // 旧敌人出生即进入“追玩家”生命周期：初始化血量、查找玩家、补齐寻路代理和受击材质引用。
        hp = maxHp;
        target = GameObject.FindGameObjectWithTag("Player").GetComponent<Transform>();
        pathAgent = GetComponent<EnemyPathAgent>();
        if (pathAgent == null)
            pathAgent = gameObject.AddComponent<EnemyPathAgent>();
        sp = GetComponent<SpriteRenderer>();
    }

    private void Update()
    {
        // 旧版敌人没有 Idle/Attack 状态拆分，每帧都尝试追击玩家，同时维护受击闪白的恢复计时。
        FollowPlayer();

        timeBtwHurt -= Time.deltaTime;
        if (timeBtwHurt <= 0)
            sp.material.SetFloat("_FlashAmount", 0);
    }

    private void FollowPlayer()
    {
        if (target == null)
            return;

        // 优先使用格子寻路绕开障碍；没有路径代理或寻路失败时退回直线追踪，兼容早期敌人预制体。
        bool moved = pathAgent != null && pathAgent.MoveTo(target.position, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, target.position, moveSpeed * Time.deltaTime);
    }

    public void TakenDamage(int _amount)
    {
        // isAttack 在这里主要作为短暂无敌/受击锁标记，供玩家攻击判定避免同一段攻击重复结算。
        isAttack = true;
        StartCoroutine(isAttackCo());
        hp -= _amount;
        HurtEffect();

        // 旧版敌人没有完整死亡状态机，生命值归零时直接播放爆炸并销毁。
        if (hp <= 0)
        {
            Instantiate(explosionEffect, transform.position, Quaternion.identity);
            Destroy(gameObject);
        }
    }

    private void HurtEffect() 
    {
        // 使用材质上的 _FlashAmount 做受击闪白，计时结束后在 Update 中归零。
        sp.material.SetFloat("_FlashAmount", 1);
        timeBtwHurt = hurtLength;
    }

    IEnumerator isAttackCo()
    {
        // 旧敌人的硬直窗口固定为 0.2 秒，不绑定动画完成事件。
        yield return new WaitForSeconds(0.2f);
        isAttack = false;
    }

}
