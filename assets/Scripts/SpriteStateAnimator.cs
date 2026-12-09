// 代码说明：精灵状态动画器：用帧序列驱动 Idle/Walk/Attack/Hurt/Die 等动画状态。
// 所在路径：Assets\Scripts\SpriteStateAnimator.cs
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using UnityEngine;

public enum AnimationState
{
    // 状态名被代码引用，不能本地化；这里只说明每个状态对应的帧组。
    Idle,
    Walk,
    Attack,
    Hurt,
    Die,
    Block,
    Blocked
}

[RequireComponent(typeof(SpriteRenderer))]
/// <summary>
/// 基于 Sprite 序列的轻量状态动画器。
/// 适用于没有 Animator Controller 的敌人或特效，通过代码切换状态并按帧率推进 SpriteRenderer.sprite。
/// </summary>
public class SpriteStateAnimator : MonoBehaviour
{
    // Resources.LoadAll 的结果按路径和状态缓存，避免多个同类角色重复加载同一批帧。
    private static readonly Dictionary<string, Sprite[]> ResourceStateCache = new Dictionary<string, Sprite[]>();

    [Header("精灵帧")]
    // 手动拖入的帧数组会和 Resources 自动加载走同一套清理/排序逻辑，确保播放顺序稳定。
    public Sprite[] idleSprites;
    public Sprite[] walkSprites;
    public Sprite[] attackSprites;
    public Sprite[] hurtSprites;
    public Sprite[] dieSprites;
    public Sprite[] blockSprites;
    public Sprite[] blockedSprites;

    [Header("自动加载")]
    // 开启后会从 Resources 路径下按状态文件夹加载帧；文件夹名仍需保持 Idle/Walk 等原始名称。
    public bool loadSpritesFromResources = false;
    // Resources 下的基础路径，不包含具体状态文件夹名。
    public string resourcesPath;

    [Header("播放设置")]
    public float framesPerSecond = 12f;
    // 循环开关按状态分别控制，攻击/受伤/死亡一般是一次性动画。
    public bool loopIdle = true;
    public bool loopWalk = true;
    public bool loopAttack = false;
    public bool loopHurt = false;
    public bool loopDie = false;
    public bool loopBlock = true;
    public bool loopBlocked = true;

    private SpriteRenderer spriteRenderer;
    // currentState/currentFrames/currentFrameIndex 共同描述“当前正在播放哪组帧以及播放到哪里”。
    private AnimationState currentState;
    private Sprite[] currentFrames;
    // frameTimer 用累计时间驱动帧切换，避免依赖 FixedUpdate 或 Animator。
    private float frameTimer;
    private int currentFrameIndex;
    // 非循环动画完成后置 true，外部可用 IsAnimationComplete 或事件衔接状态机。
    private bool animationCompleted;

    public AnimationState CurrentState => currentState;
    public int CurrentFrameIndex => currentFrameIndex;
    // 非循环动画完成后视为不再播放；循环动画只要有帧就一直处于播放中。
    public bool IsPlaying => currentFrames != null && currentFrames.Length > 0 && (!animationCompleted || ShouldLoop(currentState));

    /// <summary>
    /// 非循环动画播放到最后一帧时触发，用于外部衔接状态切换或销毁逻辑。
    /// </summary>
    public event Action<AnimationState> OnAnimationComplete;

    /// <summary>
    /// 初始化 SpriteRenderer、清理帧数组，并在需要时预加载 Idle 状态，保证对象出现时有可显示的首帧。
    /// </summary>
    private void Awake()
    {
        spriteRenderer = GetComponent<SpriteRenderer>();
        if (loadSpritesFromResources && !string.IsNullOrWhiteSpace(resourcesPath))
        {
            SanitizeAllStateFrames();
            EnsureStateFramesLoaded(AnimationState.Idle);
        }
        else
        {
            SanitizeAllStateFrames();
        }
        SetState(AnimationState.Idle, true);
    }

    private void SanitizeAllStateFrames()
    {
        // 清理所有状态帧，过滤整张图集 Sprite，并按名称前缀和尾号稳定排序。
        idleSprites = SanitizeSprites(idleSprites);
        walkSprites = SanitizeSprites(walkSprites);
        attackSprites = SanitizeSprites(attackSprites);
        hurtSprites = SanitizeSprites(hurtSprites);
        dieSprites = SanitizeSprites(dieSprites);
        blockSprites = SanitizeSprites(blockSprites);
        blockedSprites = SanitizeSprites(blockedSprites);
    }

    private bool NeedsAutoLoad(Sprite[] sprites)
    {
        // 数组为空或只有空引用时，才尝试从 Resources 自动加载。
        if (sprites == null || sprites.Length == 0)
            return true;

        for (int i = 0; i < sprites.Length; i++)
        {
            if (sprites[i] != null)
                return false;
        }

        return true;
    }

    /// <summary>
    /// 过滤无效帧并稳定排序。
    /// 排序规则先按非数字前缀，再按末尾数字，最后按完整名称，解决 Resources.LoadAll 顺序不固定的问题。
    /// </summary>
    private Sprite[] SanitizeSprites(Sprite[] sprites)
    {
        if (sprites == null || sprites.Length == 0)
            return Array.Empty<Sprite>();

        // Unity 切图后可能同时返回整张 Sheet 和切出的子 Sprite，这里只保留可播放的子帧。
        return sprites
            .Where(s => s != null && !s.name.Contains("Sheet", StringComparison.OrdinalIgnoreCase))
            .OrderBy(s => GetNamePrefix(s.name), StringComparer.OrdinalIgnoreCase)
            .ThenBy(s => GetTrailingNumber(s.name))
            .ThenBy(s => s.name, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }

    /// <summary>
    /// 从 Resources/basePath/stateFolder 读取某个状态的帧，并写入静态缓存供同类对象复用。
    /// </summary>
    private Sprite[] LoadSpritesForState(string basePath, string stateFolder)
    {
        string cacheKey = $"{basePath}/{stateFolder}";
        if (ResourceStateCache.TryGetValue(cacheKey, out Sprite[] cachedSprites))
            return cachedSprites;

        // 状态文件夹名也是 Resources 路径的一部分，不能翻译或随意改名。
        var sprites = Resources.LoadAll<Sprite>(cacheKey);
        Sprite[] sanitizedSprites = SanitizeSprites(sprites);
        ResourceStateCache[cacheKey] = sanitizedSprites;
        return sanitizedSprites;
    }

    private string GetNamePrefix(string spriteName)
    {
        // 取掉末尾数字后用于分组排序，例如 Walk01、Walk02 会按 Walk 前缀归到一起。
        if (string.IsNullOrEmpty(spriteName))
            return string.Empty;

        int index = spriteName.Length - 1;
        while (index >= 0 && char.IsDigit(spriteName[index]))
            index--;

        return spriteName.Substring(0, index + 1);
    }

    private int GetTrailingNumber(string spriteName)
    {
        // 没有尾号的帧排到最后，避免与编号帧交错。
        if (string.IsNullOrEmpty(spriteName))
            return int.MaxValue;

        Match match = Regex.Match(spriteName, @"(\d+)$");
        if (!match.Success)
            return int.MaxValue;

        return int.TryParse(match.Groups[1].Value, out int value) ? value : int.MaxValue;
    }

    /// <summary>
    /// 按 framesPerSecond 推进当前状态帧。没有帧时直接跳过，允许某些状态暂时未配置资源。
    /// </summary>
    private void Update()
    {
        if (currentFrames == null || currentFrames.Length == 0)
            return;

        frameTimer += Time.deltaTime;
        float frameDuration = 1f / Mathf.Max(framesPerSecond, 1f);

        if (frameTimer >= frameDuration)
        {
            frameTimer -= frameDuration;
            AdvanceFrame();
        }
    }

    /// <summary>
    /// 前进一帧；循环状态回到第一帧，非循环状态停在末帧并广播完成事件。
    /// </summary>
    private void AdvanceFrame()
    {
        if (currentFrames == null || currentFrames.Length == 0 || animationCompleted)
            return;

        currentFrameIndex++;

        if (currentFrameIndex >= currentFrames.Length)
        {
            if (ShouldLoop(currentState))
            {
                // 循环状态回到第一帧继续播放。
                currentFrameIndex = 0;
            }
            else
            {
                // 非循环状态停在最后一帧，交给外部通过事件决定下一步。
                currentFrameIndex = currentFrames.Length - 1;
                animationCompleted = true;
                OnAnimationComplete?.Invoke(currentState);
                return;
            }
        }

        spriteRenderer.sprite = currentFrames[currentFrameIndex];
    }

    /// <summary>
    /// 查询某个状态是否循环播放。每个布尔字段保留独立开关，方便在 Inspector 中按敌人调表现。
    /// </summary>
    private bool ShouldLoop(AnimationState state)
    {
        return state == AnimationState.Idle ? loopIdle :
               state == AnimationState.Walk ? loopWalk :
               state == AnimationState.Attack ? loopAttack :
               state == AnimationState.Hurt ? loopHurt :
               state == AnimationState.Die ? loopDie :
               state == AnimationState.Block ? loopBlock :
               state == AnimationState.Blocked ? loopBlocked :
               false;
    }

    /// <summary>
    /// 切换到指定动画状态。
    /// forceRestart 用于在同一状态内重新从第一帧播放，例如连续攻击或重复受击反馈。
    /// </summary>
    public void SetState(AnimationState newState, bool forceRestart = false)
    {
        if (newState == currentState && !forceRestart)
            return;

        // 切换状态前先确保目标状态的帧已经加载。
        EnsureStateFramesLoaded(newState);
        currentState = newState;
        currentFrames = GetFramesForState(newState);
        currentFrameIndex = 0;
        frameTimer = 0f;
        animationCompleted = false;

        if (currentFrames != null && currentFrames.Length > 0)
            spriteRenderer.sprite = currentFrames[0];
        else
            spriteRenderer.sprite = null;
    }

    public void SetStateAtFrame(AnimationState newState, int startFrameIndex, bool forceRestart = false)
    {
        SetState(newState, forceRestart);

        if (currentFrames == null || currentFrames.Length == 0)
            return;

        // 从指定帧开始播放，常用于同步受击、格挡等需要接续到某一帧的表现。
        currentFrameIndex = Mathf.Clamp(startFrameIndex, 0, currentFrames.Length - 1);
        frameTimer = 0f;
        animationCompleted = false;
        spriteRenderer.sprite = currentFrames[currentFrameIndex];
    }

    /// <summary>
    /// 将状态枚举映射到对应帧数组；状态名必须与字段和资源文件夹约定保持一致。
    /// </summary>
    private Sprite[] GetFramesForState(AnimationState state)
    {
        return state switch
        {
            AnimationState.Idle => idleSprites,
            AnimationState.Walk => walkSprites,
            AnimationState.Attack => attackSprites,
            AnimationState.Hurt => hurtSprites,
            AnimationState.Die => dieSprites,
            AnimationState.Block => blockSprites,
            AnimationState.Blocked => blockedSprites,
            _ => idleSprites,
        };
    }

    /// <summary>
    /// 惰性加载指定状态的 Resources 帧。
    /// 只在状态真正被请求时加载，减少对象 Awake 阶段一次性加载全部动作的开销。
    /// </summary>
    private void EnsureStateFramesLoaded(AnimationState state)
    {
        if (!loadSpritesFromResources || string.IsNullOrWhiteSpace(resourcesPath))
            return;

        // 只加载当前需要的状态帧，避免一次性加载所有状态造成启动开销。
        switch (state)
        {
            case AnimationState.Idle:
                if (NeedsAutoLoad(idleSprites))
                    idleSprites = LoadSpritesForState(resourcesPath, "Idle");
                break;
            case AnimationState.Walk:
                if (NeedsAutoLoad(walkSprites))
                    walkSprites = LoadSpritesForState(resourcesPath, "Walk");
                break;
            case AnimationState.Attack:
                if (NeedsAutoLoad(attackSprites))
                    attackSprites = LoadSpritesForState(resourcesPath, "Attack");
                break;
            case AnimationState.Hurt:
                if (NeedsAutoLoad(hurtSprites))
                    hurtSprites = LoadSpritesForState(resourcesPath, "Hurt");
                break;
            case AnimationState.Die:
                if (NeedsAutoLoad(dieSprites))
                    dieSprites = LoadSpritesForState(resourcesPath, "Die");
                break;
            case AnimationState.Block:
                if (NeedsAutoLoad(blockSprites))
                    blockSprites = LoadSpritesForState(resourcesPath, "Block");
                break;
            case AnimationState.Blocked:
                if (NeedsAutoLoad(blockedSprites))
                    blockedSprites = LoadSpritesForState(resourcesPath, "Blocked");
                break;
        }
    }

    /// <summary>
    /// 给外部 AI/敌人状态机判断当前动画状态，避免外部直接读取和比较内部字段。
    /// </summary>
    public bool IsCurrentState(AnimationState queryState)
    {
        return currentState == queryState;
    }

    /// <summary>
    /// 判断当前非循环动画是否已到末帧；循环动画通常不会被视为完成。
    /// </summary>
    public bool IsAnimationComplete()
    {
        return animationCompleted ||
               (currentFrames != null && currentFrames.Length > 0 && currentFrameIndex == currentFrames.Length - 1 && !ShouldLoop(currentState));
    }
}
