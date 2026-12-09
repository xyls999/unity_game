// 代码说明：子弹配置数据：保存武器/子弹的图标、预制体和基础参数。
// 所在路径：Assets\Scripts\Data\BulletData.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

[CreateAssetMenu(menuName = "NEW Bullet", fileName = "Bullet")]
/// <summary>
/// 旧武器系统使用的子弹配置资产。
/// 同一份 BulletData 同时服务于发射逻辑和 BulletButton UI，因此 bulletNum 是运行中会被读写的弹药状态。
/// </summary>
public class BulletData : ScriptableObject
{
    // 显示或调试用名称，不参与预制体查找。
    public string bulletName;

    // 实际发射时实例化的子弹预制体。
    public GameObject bulletPrefab;

    // UI 中显示的子弹图标和对应武器图标。字段名已被资产引用，不能修正拼写。
    public Sprite bulltSprite;
    public Sprite weaponSprite;

    // 当前弹药数量和射击参数，由武器/按钮 UI 共同读取。
    // bulletNum 是旧武器数据和按钮显示共享的状态值，不只是静态配置。
    public int bulletNum;
    // fireRate/bulletSpeed 由发射脚本解释，按钮只负责显示数量和选择状态。
    public float fireRate;
    public float bulletSpeed;
}
