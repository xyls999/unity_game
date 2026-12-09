// 代码说明：玩家强化视觉：显示伤害强化期间的环形光效。
// 所在路径：Assets\Scripts\PlayerBoostVisual.cs
using System.Collections;
using UnityEngine;

public class PlayerBoostVisual : MonoBehaviour
{
    [Header("强化视觉")]
    [SerializeField] private Color boostColor = new Color(1f, 0.35f, 0.08f, 0.45f);
    [SerializeField] private float visualScale = 1.45f;
    [SerializeField] private float pulseAmount = 0.12f;
    [SerializeField] private float pulseSpeed = 7f;

    private GameObject boostVisual;
    private SpriteRenderer boostRenderer;
    private Sprite boostSprite;
    private Coroutine pulseRoutine;

    public void SetBoostActive(bool active)
    {
        EnsureBoostVisual();

        if (active)
        {
            // 伤害强化期间持续播放旋转脉冲，重复开启时重置协程。
            boostVisual.SetActive(true);
            if (pulseRoutine != null)
                StopCoroutine(pulseRoutine);
            pulseRoutine = StartCoroutine(PulseRoutine());
            return;
        }

        if (pulseRoutine != null)
        {
            StopCoroutine(pulseRoutine);
            pulseRoutine = null;
        }

        if (boostVisual != null)
            boostVisual.SetActive(false);
    }

    private IEnumerator PulseRoutine()
    {
        // 视觉协程只负责表现，不参与伤害倍率计算；倍率由 PlayerDamageBoost/GameManager 提供。
        while (true)
        {
            float pulse = 1f + Mathf.Sin(Time.time * pulseSpeed) * pulseAmount;
            boostVisual.transform.localScale = Vector3.one * visualScale * pulse;
            boostVisual.transform.Rotate(Vector3.forward, -120f * Time.deltaTime);
            yield return null;
        }
    }

    private void EnsureBoostVisual()
    {
        if (boostVisual != null)
            return;

        // 强化光环同样在运行时生成，避免为简单提示额外维护贴图资源。
        boostVisual = new GameObject("Damage Boost Visual");
        boostVisual.transform.SetParent(transform, false);
        boostVisual.transform.localPosition = Vector3.zero;

        boostRenderer = boostVisual.AddComponent<SpriteRenderer>();
        boostRenderer.sprite = GetBoostSprite();
        boostRenderer.color = boostColor;
        boostRenderer.sortingOrder = 58;
        boostVisual.SetActive(false);
    }

    private Sprite GetBoostSprite()
    {
        if (boostSprite != null)
            return boostSprite;

        // 只绘制外圈透明度，中心保持透明，让玩家本体不被遮挡。
        Texture2D texture = new Texture2D(48, 48, TextureFormat.RGBA32, false);
        texture.name = "RuntimeDamageBoostRing";
        Vector2 center = new Vector2(23.5f, 23.5f);
        for (int y = 0; y < texture.height; y++)
        {
            for (int x = 0; x < texture.width; x++)
            {
                float distance = Vector2.Distance(new Vector2(x, y), center);
                float alpha = distance > 17f && distance < 22f ? 0.7f : 0f;
                texture.SetPixel(x, y, new Color(1f, 1f, 1f, alpha));
            }
        }

        texture.Apply();
        boostSprite = Sprite.Create(texture, new Rect(0f, 0f, 48f, 48f), new Vector2(0.5f, 0.5f), 48f);
        return boostSprite;
    }
}
