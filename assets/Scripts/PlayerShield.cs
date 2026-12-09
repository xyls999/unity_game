// 代码说明：玩家护盾：控制护盾持续时间、吸收伤害和护盾视觉。
// 所在路径：Assets\Scripts\PlayerShield.cs
using System.Collections;
using UnityEngine;

public class PlayerShield : MonoBehaviour
{
    [Header("护盾视觉")]
    [SerializeField] private Color shieldColor = new Color(0.35f, 0.75f, 1f, 0.45f);
    [SerializeField] private float shieldScale = 1.8f;
    [SerializeField] private float pulseAmount = 0.18f;
    [SerializeField] private float pulseSpeed = 5f;

    private Coroutine shieldCoroutine;
    private GameObject shieldVisual;
    private SpriteRenderer shieldRenderer;
    private Sprite shieldSprite;

    public bool IsShieldActive { get; private set; }

    public void ApplyShield(float duration)
    {
        // 外部传入非法时长时使用默认护盾时间，避免道具配置为空导致无效果。
        if (duration <= 0f)
            duration = 10f;

        // 重新获得护盾时刷新持续时间，而不是叠加多个协程互相关闭视觉。
        if (shieldCoroutine != null)
            StopCoroutine(shieldCoroutine);

        EnsureShieldVisual();
        shieldCoroutine = StartCoroutine(ShieldRoutine(duration));
    }

    private IEnumerator ShieldRoutine(float duration)
    {
        // PlayerHealth 通过 IsShieldActive 判断是否吸收伤害，本脚本只负责开关状态和表现。
        IsShieldActive = true;
        if (shieldVisual != null)
            shieldVisual.SetActive(true);

        // 持续期间每帧更新缩放和旋转，形成护盾脉冲反馈。
        float elapsed = 0f;
        while (elapsed < duration)
        {
            elapsed += Time.deltaTime;
            UpdateShieldVisual();
            yield return null;
        }

        IsShieldActive = false;
        if (shieldVisual != null)
            shieldVisual.SetActive(false);

        shieldCoroutine = null;
    }

    private void EnsureShieldVisual()
    {
        if (shieldVisual != null)
            return;

        // 护盾贴图运行时生成，不依赖额外资源，便于在不同场景复用。
        shieldVisual = new GameObject("Shield Visual");
        shieldVisual.transform.SetParent(transform, false);
        shieldVisual.transform.localPosition = Vector3.zero;

        shieldRenderer = shieldVisual.AddComponent<SpriteRenderer>();
        shieldRenderer.sprite = GetShieldSprite();
        shieldRenderer.color = shieldColor;
        shieldRenderer.sortingOrder = 60;
        shieldVisual.SetActive(false);
    }

    private void UpdateShieldVisual()
    {
        if (shieldVisual == null)
            return;

        float pulse = 1f + Mathf.Sin(Time.time * pulseSpeed) * pulseAmount;
        shieldVisual.transform.localScale = Vector3.one * shieldScale * pulse;
        shieldVisual.transform.Rotate(Vector3.forward, 90f * Time.deltaTime);
    }

    private Sprite GetShieldSprite()
    {
        if (shieldSprite != null)
            return shieldSprite;

        // 生成一个中心半透明、外圈更明显的圆形护盾精灵。
        Texture2D texture = new Texture2D(64, 64, TextureFormat.RGBA32, false);
        texture.name = "RuntimeShieldRing";
        Vector2 center = new Vector2(31.5f, 31.5f);
        for (int y = 0; y < texture.height; y++)
        {
            for (int x = 0; x < texture.width; x++)
            {
                float distance = Vector2.Distance(new Vector2(x, y), center);
                float alpha = distance > 24f && distance < 30f ? 0.65f : 0f;
                if (distance <= 24f)
                    alpha = 0.12f;

                texture.SetPixel(x, y, new Color(1f, 1f, 1f, alpha));
            }
        }

        texture.Apply();
        shieldSprite = Sprite.Create(texture, new Rect(0f, 0f, 64f, 64f), new Vector2(0.5f, 0.5f), 64f);
        return shieldSprite;
    }
}
