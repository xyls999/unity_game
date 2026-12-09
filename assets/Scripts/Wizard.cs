// 代码说明：法师敌人：远程施法、保持距离、发射弹幕和受伤死亡。
// 所在路径：Assets\Scripts\Wizard.cs

using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 法师敌人。
/// 这是未继承 StatefulEnemy 的旧式远程敌人：协程控制施法节奏，Move 控制站位，Attack 由动画事件在施法关键帧调用。
/// </summary>
[RequireComponent(typeof(Animator))]
public class Wizard : MonoBehaviour, ITakenDamage
{
    public GameObject bulletPrefab;
    private Animator anim;
    private Transform target;

    private bool canMove;
    private EnemyPathAgent pathAgent;

    // TODO：该脚本与 Enemy 有较多重复，后续可抽到共同基类或接口中。

    [SerializeField] private float moveSpeed = 1.0f;
    [SerializeField] private float minCastDistance = 4.5f;
    [SerializeField] private float idealCastDistance = 6f;
    [SerializeField] private float maxCastDistance = 7.5f;
    [SerializeField] private float repositionInterval = 1.4f;
    [SerializeField] private int maxHp;
    public int hp;
    private float repositionTimer;

    [Header("受击反馈")]
    private SpriteRenderer sp;
    public float hurtLength;//MARKER 受击材质效果持续时间
    private float timeBtwHurt;//MARKER 受击效果计时器

    [HideInInspector] public bool isAttacked;
    [SerializeField] private GameObject explosionEffect;

    public bool isAttack { get { return isAttacked; } set { isAttacked = value; } }

    public GameObject bulletEffect;

    private void Start()
    {
        // 出生后立即启动施法循环；协程会先等待，再锁住移动并触发 Animator 的 Attack。
        anim = GetComponent<Animator>();
        pathAgent = GetComponent<EnemyPathAgent>();
        if (pathAgent == null)
            pathAgent = gameObject.AddComponent<EnemyPathAgent>();
        GameObject player = GameObject.FindGameObjectWithTag("Player");
        if (player != null)
            target = player.transform;
        StartCoroutine(StartAttackCo());

        hp = maxHp;
        sp = GetComponent<SpriteRenderer>();
    }

    private void Update()
    {
        // 法师的生命周期由 canMove 分成两段：移动找站位，或等待施法动画事件发弹。
        if (target == null)
        {
            GameObject player = GameObject.FindGameObjectWithTag("Player");
            if (player != null)
                target = player.transform;
        }

        repositionTimer -= Time.deltaTime;

        if(canMove && target != null)
            Move();

        if (target != null)
            Flip();

        timeBtwHurt -= Time.deltaTime;
        if (timeBtwHurt <= 0 && sp != null)
            sp.material.SetFloat("_FlashAmount", 0);
    }

    //MARKER 由施法动画的指定帧事件调用。
    /// <summary>
    /// 法师动画事件调用的施法入口。
    /// 如果和玩家之间有墙体遮挡，则取消本次发弹并重新进入移动/等待流程。
    /// </summary>
    public void Attack()
    {
        if (bulletPrefab == null)
            return;

        if (target != null && !EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
        {
            canMove = true;
            StartCoroutine(StartAttackCo());
            return;
        }

        GameObject bullet_0 = Instantiate(bulletPrefab, transform.position, Quaternion.identity);
        WizardBullet wizardBullet0 = bullet_0.GetComponent<WizardBullet>();
        if (wizardBullet0 != null)
            wizardBullet0.id = 0;

        GameObject bullet_1 = Instantiate(bulletPrefab, transform.position, Quaternion.identity);
        WizardBullet wizardBullet1 = bullet_1.GetComponent<WizardBullet>();
        if (wizardBullet1 != null)
            wizardBullet1.id = 1;

        //GameObject bullet_2 = Instantiate(bulletPrefab, transform.position, Quaternion.identity);
        //bullet_2.GetComponent<WizardBullet>().id = 2;

        GameObject bullet_3 = Instantiate(bulletPrefab, transform.position, Quaternion.identity);
        WizardBullet wizardBullet3 = bullet_3.GetComponent<WizardBullet>();
        if (wizardBullet3 != null)
            wizardBullet3.id = 3;

        GameObject bullet_4 = Instantiate(bulletPrefab, transform.position, Quaternion.identity);
        WizardBullet wizardBullet4 = bullet_4.GetComponent<WizardBullet>();
        if (wizardBullet4 != null)
            wizardBullet4.id = 4;

        canMove = true;

        StartCoroutine(StartAttackCo());
    }

    IEnumerator StartAttackCo()
    {
        // 施法节奏由固定等待时间控制；触发 Attack 后，真正发弹发生在动画事件 Attack()。
        yield return new WaitForSeconds(2f);
        canMove = false;
        if (anim != null)
            anim.SetTrigger("Attack");
        Debug.Log("开始攻击");
    }

    /// <summary>
    /// 法师移动逻辑：保持施法距离，必要时后撤或寻找新的远程站位。
    /// </summary>
    private void Move()
    {
        if (target == null)
            return;

        float distance = Vector2.Distance(transform.position, target.position);
        if (distance < minCastDistance && pathAgent != null)
        {
            pathAgent.MoveAwayFrom(target.position, idealCastDistance, moveSpeed);
            return;
        }

        if (ShouldReposition() &&
            EnemyTacticalPositioning.TryFindBestRangedPosition(
                transform.position,
                target.position,
                minCastDistance,
                idealCastDistance,
                maxCastDistance,
                out Vector3 castPoint,
                out _) &&
            pathAgent != null)
        {
            pathAgent.MoveToTacticalPoint(castPoint, moveSpeed);
            return;
        }

        if (distance <= maxCastDistance && EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
        {
            if (pathAgent != null)
                pathAgent.ClearPath();
            return;
        }

        bool moved = pathAgent != null && pathAgent.MoveTo(target.position, moveSpeed);
        if (!moved)
            transform.position = Vector2.MoveTowards(transform.position, target.position, moveSpeed * Time.deltaTime);
    }

    /// <summary>
    /// 根据视线、站位评分和冷却时间决定是否重新选择施法位置。
    /// </summary>
    private bool ShouldReposition()
    {
        if (target == null)
            return false;

        if (!EnemyTacticalPositioning.HasLineOfSight(transform.position, target.position))
            return true;

        if (repositionTimer > 0f)
            return false;

        repositionTimer = repositionInterval;
        float currentScore = EnemyTacticalPositioning.ScoreRangedPosition(
            transform.position,
            target.position,
            transform.position,
            minCastDistance,
            idealCastDistance,
            maxCastDistance);
        return currentScore < 6f;
    }

    private void Flip()
    {
        // 法师使用整体 Y 轴旋转朝向玩家，保持旧 Animator/美术资源的左右朝向习惯。
        if (target == null)
            return;

        if (transform.position.x < target.position.x)
            transform.eulerAngles = new Vector3(0, 0, 0);
        if (transform.position.x > target.position.x)
            transform.eulerAngles = new Vector3(0, 180, 0);
    }

    public void TakenDamage(int _amount)
    {
        // 旧式法师和 Enemy 一样没有死亡状态机，血量归零后直接播放爆炸并销毁。
        isAttack = true;
        StartCoroutine(isAttackCo());
        hp -= _amount;
        HurtEffect();

        if (hp <= 0)
        {
            Instantiate(explosionEffect, transform.position, Quaternion.identity);
            Destroy(gameObject);
        }
    }

    private void HurtEffect()
    {
        if (sp != null)
            sp.material.SetFloat("_FlashAmount", 1);
        timeBtwHurt = hurtLength;
    }

    IEnumerator isAttackCo()
    {
        yield return new WaitForSeconds(0.2f);
        isAttack = false;
    }

    private void OnTriggerEnter2D(Collider2D other)
    {
        // 法师本体接触玩家时也会造成伤害；这不是弹幕命中，主要防止玩家无成本贴身。
        if (other.CompareTag("Player"))
        {
            if (bulletEffect != null)
                Instantiate(bulletEffect, transform.position, Quaternion.identity);

            CameraController cameraController = FindObjectOfType<CameraController>();
            if (cameraController != null)
                cameraController.CameraShake(0.5f);

            ITakenDamage damageable = other.GetComponent<ITakenDamage>();
            if (damageable != null && !damageable.isAttack)
                damageable.TakenDamage(1);
        }
    }
}
