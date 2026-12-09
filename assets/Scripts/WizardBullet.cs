// 代码说明：法师子弹：控制法师弹幕的移动、命中和生命周期。
// 所在路径：Assets\Scripts\WizardBullet.cs

using System.Collections;
using System.Collections.Generic;
using UnityEngine;

/// <summary>
/// 法师弹幕子弹。
/// 通过 id 选择固定斜向弹道，命中玩家或墙体后生成特效并销毁，同时用射线补偿高速移动时的穿墙漏检。
/// </summary>
public class WizardBullet : MonoBehaviour
{
    [HideInInspector] public int id;
    [SerializeField] private float bulletSpeed = 3;

    public GameObject BulletEffect;

    private Collider2D bulletCollider;
    private Vector3 previousPosition;

    private void Awake()
    {
        // 缓存自身 Collider，后续射线补偿时需要排除自己。
        bulletCollider = GetComponent<Collider2D>();
    }

    private void OnEnable()
    {
        previousPosition = transform.position;
    }

    public void Update()
    {
        // previousPosition 必须在移动前记录，StopIfWallWasCrossed 才能检测本帧经过的路径。
        previousPosition = transform.position;
        Vector3 movement = Vector3.zero;

        // id 由 Wizard.Attack 设置，用四个方向组成交叉弹幕；中间向上的弹道目前保留为注释。
        if (id == 0)
            movement = new Vector3(-bulletSpeed * Time.deltaTime, bulletSpeed * Time.deltaTime, 0);
        if (id == 1)
            movement = new Vector3(bulletSpeed * Time.deltaTime, bulletSpeed * Time.deltaTime, 0);
        //if (id == 2)
            //movement = new Vector3(0, bulletSpeed * Time.deltaTime, 0);
        if (id == 3)
            movement = new Vector3(-bulletSpeed * Time.deltaTime, -bulletSpeed * Time.deltaTime, 0);
        if (id == 4)
            movement = new Vector3(bulletSpeed * Time.deltaTime, -bulletSpeed * Time.deltaTime, 0);

        transform.Translate(movement, Space.Self);
        StopIfWallWasCrossed();
    }

    private void OnTriggerEnter2D(Collider2D other)
    {
        // 命中墙体或障碍物时立即播放命中特效并销毁，避免子弹停留在地图边界。
        if(ProjectileCollisionUtility.IsWallOrObstacle(other))
        {
            if (BulletEffect != null)
                Instantiate(BulletEffect, transform.position, Quaternion.identity);
            Destroy(gameObject);
            return;
        }

        // CompareTag 的标签字符串不能本地化；这里只处理玩家受击、震屏和销毁。
        if(other.CompareTag("Player"))
        {
            if (BulletEffect != null)
                Instantiate(BulletEffect, transform.position, Quaternion.identity);
            Destroy(gameObject);

            CameraController cameraController = FindObjectOfType<CameraController>();
            if (cameraController != null)
                cameraController.CameraShake(0.5f);

            ITakenDamage damageable = other.GetComponent<ITakenDamage>();
            if (damageable != null && !damageable.isAttack)
                damageable.TakenDamage(1);
        }
    }

    private void StopIfWallWasCrossed()
    {
        // 用上一帧到当前帧的射线补偿触发器漏检，防止低帧率下穿墙。
        if (ProjectileCollisionUtility.TryHitWallBetween(previousPosition, transform.position, bulletCollider, out RaycastHit2D hit))
        {
            if (BulletEffect != null)
                Instantiate(BulletEffect, hit.point, Quaternion.identity);

            Destroy(gameObject);
        }
    }
}
