// 代码说明：子弹选择按钮：连接 UI 按钮与当前武器/子弹配置。
// 所在路径：Assets\Scripts\BulletButton.cs
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;

/// <summary>
/// 旧版子弹/武器 UI 按钮。
/// 与 BulletData 直接绑定：按钮显示 bulletNum，武器切换系统读取同一份数据来决定当前弹药和图标。
/// </summary>
public class BulletButton : MonoBehaviour
{
    // 当前按钮绑定的子弹配置，由 GameManager/武器系统读取并刷新数量。
    public BulletData bulletData;
    // 是否是当前选中的子弹类型，影响图标亮暗显示。
    public bool isSelected;

    // 旧 UI 使用 UnityEngine.UI.Image/Text；字段名已被场景引用，不能随意替换为 TMP 或改名。
    public Image bulletImage;
    public Text bulletNumText;

    /// <summary>
    /// 启动时根据是否选中设置初始亮度，并同步一次弹药数字。
    /// </summary>
    private void Start()
    {
        if(!isSelected)
        {
            bulletImage.GetComponent<Image>().color = new Color(0.35f, 0.35f, 0.35f, 1f);
        }
        else
        {
            bulletImage.GetComponent<Image>().color = new Color(1f, 1f, 1f, 1f);
        }

        UpdateBulletNum();
    }

    // 该函数会被 GameManager 的 UpdateSelectedFrame 调用，用于同步当前弹药数量和选中状态显示。
    public void UpdateBulletNum()
    {
        bulletNumText.text = bulletData.bulletNum.ToString();

        if(isSelected)
        {
            if(bulletData.bulletNum != 0)
            {
                bulletImage.GetComponent<Image>().color = new Color(1f, 1f, 1f, 1f);
            }
            else
            {
                bulletImage.GetComponent<Image>().color = new Color(0.35f, 0.35f, 0.35f, 1f); // 弹药耗尽时即使被选中也显示为灰色。
            }
        }
        else
        {
            bulletImage.GetComponent<Image>().color = new Color(0.35f, 0.35f, 0.35f, 1f);
        }
    }
}
