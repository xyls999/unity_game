// 代码说明：分数管理器：统计分数、连击和击杀奖励。
// 所在路径：Assets\Scripts\ScoreManager.cs

using UnityEngine;

/// <summary>
/// 分数与连击的唯一结算点。敌人死亡时调用 RegisterKill，
/// 本类负责维护连击窗口、倍率计算，并通知 UIManager 更新显示。
/// </summary>
public class ScoreManager : MonoBehaviour
{
    public static ScoreManager instance;

    // currentScore 是已经结算的总分；comboCount 只影响后续击杀的倍率，不回溯旧分数。
    private int currentScore;
    private int comboCount;
    private float comboTimer;
    [SerializeField] private float comboResetTime = 2.0f;

    private void Awake()
    {
        if (instance == null)
        {
            instance = this;
        }
        else
        {
            if (instance != this)
                Destroy(gameObject);
                return;
        }
    }

    private void OnDestroy()
    {
        if (instance == this)
            instance = null;
    }

    private void Update()
    {
        if (comboCount > 0)
        {
            // 连击窗口随时间衰减；超时后只清空连击，不回退已经结算的分数。
            comboTimer -= Time.deltaTime;
            if (comboTimer <= 0f)
            {
                // 连击断开只重置 comboCount，UI 提示由 UIManager 的显示时长自行隐藏。
                comboCount = 0;
            }
        }
    }

    /// <summary>
    /// 敌人死亡时统一注册分数，并按照当前连击倍率结算奖励。
    /// </summary>
    /// <param name="basePoints">敌人自身提供的基础分数。</param>
    public void RegisterKill(int basePoints)
    {
        // 击杀是唯一的计分入口，先刷新连击，再按当前倍率结算本次得分。
        comboCount++;
        comboTimer = comboResetTime;

        int multiplier = GetComboMultiplier();
        int points = basePoints * multiplier;
        currentScore += points;

        if (UIManager.instance != null)
        {
            UIManager.instance.UpdateScoreDisplay(currentScore);
            if (comboCount >= 2)
                UIManager.instance.ShowCombo(comboCount);
        }
    }

    /// <summary>
    /// 根据当前连击数计算分数倍率，连击越高奖励越高。
    /// </summary>
    public int GetComboMultiplier()
    {
        // 每 3 次连击提升 1 档倍率：1-2 次为 x1，3-5 次为 x2，以此类推。
        return 1 + (comboCount / 3);
    }

    public int GetScore() => currentScore;
    public int GetCombo() => comboCount;

    /// <summary>
    /// 重置分数和连击状态，通常在重新开始游戏或切换场景时调用。
    /// </summary>
    public void Reset()
    {
        currentScore = 0;
        comboCount = 0;
        comboTimer = 0f;
    }
}
