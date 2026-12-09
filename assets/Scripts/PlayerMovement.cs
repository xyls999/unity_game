// 代码说明：玩家移动：处理方向输入、移动速度、翻滚和朝向。
// 所在路径：Assets\Scripts\PlayerMovement.cs
using UnityEngine;
using System.Collections;
using System.Collections.Generic;

[RequireComponent(typeof(Rigidbody2D))]
public class PlayerMovement : MonoBehaviour
{
    private Rigidbody2D rb;
    [HideInInspector] public float moveH, moveV;
    [SerializeField] private float moveSpeed;
    public bool IsRolling => isRolling;

    [Header("翻滚")]
    [Tooltip("翻滚速度倍率，和距离倍率共同决定实际翻滚位移。")]
    [SerializeField] private float rollSpeedMultiplier = 2.2f;
    [Tooltip("翻滚距离倍率，用于在不改变持续时间的情况下调节位移长度。")]
    [SerializeField] private float rollDistanceMultiplier = 1.5f;
    [SerializeField] private float rollDuration = 0.18f;
    [SerializeField] private float rollCooldown = 0.45f;
    [Tooltip("翻滚提供给生命系统的无敌时间。")]
    [SerializeField] private float rollInvincibleTime = 0.2f;
    [Tooltip("提前补给无敌的缓冲时间，覆盖翻滚起步帧。")]
    [SerializeField] private float rollInvincibleLeadInTime = 0.08f;
    [Tooltip("允许在连段窗口内连续翻滚的最大次数。")]
    [SerializeField] private int rollMaxChains = 2;
    [Tooltip("上一段翻滚后允许接下一段翻滚的输入窗口。")]
    [SerializeField] private float rollChainWindow = 0.22f;

    private float baseMoveSpeed;
    private float rollCooldownTimer;
    private float rollChainTimer;
    private Vector2 lastMoveDirection = Vector2.right;
    private bool isRolling;
    private Coroutine speedBuffCoroutine;
    private Coroutine rollCoroutine;
    private PlayerHealth playerHealth;
    private Collider2D[] playerColliders;
    private readonly HashSet<Collider2D> ignoredEnemyColliders = new HashSet<Collider2D>();
    private int rollChainCount = 0;

    private void Start()
    {
        rb = GetComponent<Rigidbody2D>();
        baseMoveSpeed = moveSpeed;
        playerHealth = GetComponent<PlayerHealth>();
        playerColliders = GetComponentsInChildren<Collider2D>(includeInactive: true);
    }

    private void OnDisable()
    {
        RestoreEnemyCollisionIgnore();
    }

    private void Update()
    {
        if (IsInputBlocked())
        {
            // UI、胜负结算或暂停时清零输入，FixedUpdate 不会继续沿旧方向滑动。
            moveH = 0f;
            moveV = 0f;
            return;
        }

        moveH = Input.GetAxis("Horizontal") * moveSpeed;
        moveV = Input.GetAxis("Vertical") * moveSpeed;

        if (moveH != 0f || moveV != 0f)
            // 记录最后一次有效移动方向，静止时翻滚仍能沿上次方向发起。
            lastMoveDirection = new Vector2(moveH, moveV).normalized;

        Flip();

        if (rollCooldownTimer > 0f)
            rollCooldownTimer -= Time.deltaTime;
        if (rollChainTimer > 0f)
            rollChainTimer -= Time.deltaTime;

        if (!isRolling && rollCooldownTimer <= 0f && rollChainTimer <= 0f && rollChainCount > 0)
            rollChainCount = 0;

        // 翻滚的实际许可由 CanRoll 统一处理，避免输入读取处散落冷却/连段条件。
        if (CanRoll() && Input.GetKeyDown(KeyCode.Space))
            StartRoll();
    }

    private void FixedUpdate()
    {
        if (isRolling)
        {
            // 翻滚协程直接控制刚体速度，普通移动在此期间暂停写入。
            return;
        }

        rb.velocity = new Vector2(moveH, moveV);
    }

    private void Flip()
    {
        if (Camera.main == null)
            return;

        if (transform.position.x < Camera.main.ScreenToWorldPoint(Input.mousePosition).x)
            transform.eulerAngles = new Vector3(0, 0, 0);
        if (transform.position.x > Camera.main.ScreenToWorldPoint(Input.mousePosition).x)
            transform.eulerAngles = new Vector3(0, 180, 0);
    }

    private bool IsInputBlocked()
    {
        if (Time.timeScale <= 0f)
            return true;

        if (UIManager.instance == null)
            return false;

        return UIManager.instance.isGameOver || UIManager.instance.isVictory;
    }

    private bool CanRoll()
    {
        // 连续翻滚依赖 rollChainTimer：窗口内可接下一段，超过最大段数后进入冷却。
        if (isRolling || rollCooldownTimer > 0f)
            return false;

        if (rollChainCount >= rollMaxChains)
            return false;

        return rollChainCount == 0 || rollChainTimer > 0f;
    }

    private void StartRoll()
    {
        Vector2 direction = GetFacingDirection();
        if (direction == Vector2.zero)
            return;

        // 新翻滚开始前恢复旧的碰撞忽略关系，避免中断协程后敌人碰撞长期失效。
        if (rollCoroutine != null)
            StopCoroutine(rollCoroutine);

        RestoreEnemyCollisionIgnore();
        rollCoroutine = StartCoroutine(RollCo(direction));
        rollCooldownTimer = rollCooldown;
        lastMoveDirection = direction;

        rollChainCount++;
        if (rollChainCount >= rollMaxChains)
        {
            rollChainTimer = 0f;
        }
        else
        {
            rollChainTimer = rollChainWindow;
            rollCooldownTimer = 0f;
        }

        if (playerHealth != null)
            playerHealth.SetRollInvincible(rollInvincibleTime + rollInvincibleLeadInTime);
    }

    private Vector2 GetFacingDirection()
    {
        // 优先使用当前移动输入，其次使用历史方向，最后用鼠标左右决定默认翻滚方向。
        Vector2 moveDirection = new Vector2(moveH, moveV);
        if (moveDirection != Vector2.zero)
            return moveDirection.normalized;

        if (lastMoveDirection != Vector2.zero)
            return lastMoveDirection;

        if (Camera.main == null)
            return Vector2.right;

        return Camera.main.ScreenToWorldPoint(Input.mousePosition).x >= transform.position.x ? Vector2.right : Vector2.left;
    }

    private IEnumerator RollCo(Vector2 direction)
    {
        isRolling = true;
        // 翻滚期间临时忽略敌人碰撞，位移结束后统一恢复。
        SetEnemyCollisionIgnore(true);
        float elapsed = 0f;
        float rollSpeed = moveSpeed * rollSpeedMultiplier * rollDistanceMultiplier;

        // 用协程按持续时间推进翻滚，而不是一次性位移，便于和碰撞、无敌窗口同步。
        while (elapsed < rollDuration)
        {
            rb.velocity = direction * rollSpeed;
            elapsed += Time.deltaTime;
            yield return null;
        }

        rb.velocity = Vector2.zero;
        SetEnemyCollisionIgnore(false);
        isRolling = false;
        rollCoroutine = null;
    }

    private void SetEnemyCollisionIgnore(bool ignore)
    {
        if (ignore)
        {
            ignoredEnemyColliders.Clear();

            if (playerColliders == null || playerColliders.Length == 0)
                return;

            var enemies = GameObject.FindGameObjectsWithTag("Enemy");
            foreach (var enemy in enemies)
            {
                if (enemy == null)
                    continue;

                var enemyColliders = enemy.GetComponentsInChildren<Collider2D>(includeInactive: true);
                foreach (var enemyCol in enemyColliders)
                {
                    if (enemyCol == null || !enemyCol.enabled)
                        continue;

                    ignoredEnemyColliders.Add(enemyCol);

                    // 对玩家所有有效碰撞体逐一设置忽略，兼容子物体上的受击框。
                    foreach (var playerCol in playerColliders)
                    {
                        if (playerCol != null && playerCol.enabled)
                            Physics2D.IgnoreCollision(playerCol, enemyCol, true);
                    }
                }
            }
            return;
        }

        RestoreEnemyCollisionIgnore();
    }

    private void RestoreEnemyCollisionIgnore()
    {
        if (playerColliders == null || playerColliders.Length == 0 || ignoredEnemyColliders.Count == 0)
            return;

        foreach (var enemyCol in ignoredEnemyColliders)
        {
            if (enemyCol == null || !enemyCol.enabled)
                continue;

            foreach (var playerCol in playerColliders)
            {
                if (playerCol != null && playerCol.enabled)
                    Physics2D.IgnoreCollision(playerCol, enemyCol, false);
            }
        }

        ignoredEnemyColliders.Clear();
    }

    public void ApplySpeedBuff(float multiplier, float duration)
    {
        // 速度增益只保留最新一次，新的增益会覆盖旧协程的恢复时机。
        if (speedBuffCoroutine != null)
            StopCoroutine(speedBuffCoroutine);
        speedBuffCoroutine = StartCoroutine(SpeedBuffCo(multiplier, duration));
    }

    private IEnumerator SpeedBuffCo(float multiplier, float duration)
    {
        // 速度增益基于初始速度计算，避免多次叠加导致永久偏离基础移动速度。
        moveSpeed = baseMoveSpeed * multiplier;
        yield return new WaitForSeconds(duration);
        moveSpeed = baseMoveSpeed;
        speedBuffCoroutine = null;
    }
}
