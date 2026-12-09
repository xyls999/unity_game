// 代码说明：屏幕特效：控制受击、强化或攻击时的屏幕反馈。
// 所在路径：Assets\Scripts\ScreenFX.cs

using System.Collections;
using UnityEngine;

/// <summary>
/// 屏幕覆盖层特效入口。通过修改覆盖 SpriteRenderer 的运行时材质 Tint，
/// 实现受击闪色、波次白闪和自动淡出，而不影响项目中的共享材质资源。
/// </summary>
public class ScreenFX : MonoBehaviour
{
    public static ScreenFX instance;

    [Header("屏幕覆盖层")]
    // overlayRenderer 通常是一张覆盖镜头的 Sprite；材质需要包含 _Tint 属性。
    [SerializeField] private SpriteRenderer overlayRenderer;
    [SerializeField] private Material tintMaterial;

    [Header("默认设置")]
    [SerializeField] private float defaultFadeSpeed = 2f;

    private Coroutine flashCoroutine;
    private Material runtimeMaterial;

    private void Awake()
    {
        // ScreenFX 作为全局视觉反馈入口，重复实例会让多张覆盖层竞争颜色。
        if (instance == null)
        {
            instance = this;
        }
        else
        {
            if (instance != this)
            {
                Destroy(gameObject);
                return;
            }
        }

        EnsureOverlayMaterial();
        ResetOverlayTint();
    }

    private void OnEnable()
    {
        EnsureOverlayMaterial();
        ResetOverlayTint();
    }

    private void OnDestroy()
    {
        if (instance == this)
            instance = null;

        if (runtimeMaterial != null)
            Destroy(runtimeMaterial);
    }

    private void Update()
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            return;

        // 没有新的闪屏请求时持续淡出 Tint，避免受击色块残留在屏幕上。
        Color currentColor = overlayMaterial.GetColor("_Tint");
        if (currentColor.a > 0f)
        {
            currentColor.a = Mathf.Max(0f, currentColor.a - defaultFadeSpeed * Time.deltaTime);
            overlayMaterial.SetColor("_Tint", currentColor);
        }
    }

    public void DamageFlash(Color color, float intensity, float duration)
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            return;

        // 新的受击/强化反馈会打断旧闪屏，确保当前事件颜色优先显示；
        // 例如连续受伤时，最新一次伤害的颜色和强度不会被上一次淡出覆盖。
        if (flashCoroutine != null)
            StopCoroutine(flashCoroutine);

        flashCoroutine = StartCoroutine(FlashCo(color, intensity, duration));
    }

    private IEnumerator FlashCo(Color color, float intensity, float duration)
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            yield break;

        // 先瞬间写入峰值透明度，再停留 duration，之后以固定淡出时长归零。
        Color flashColor = new Color(color.r, color.g, color.b, intensity);
        overlayMaterial.SetColor("_Tint", flashColor);

        yield return new WaitForSeconds(duration);

        Color fadeColor = flashColor;
        float elapsed = 0f;
        const float fadeDuration = 0.3f;

        while (elapsed < fadeDuration)
        {
            elapsed += Time.deltaTime;
            float t = elapsed / fadeDuration;
            fadeColor.a = intensity * (1f - t);
            overlayMaterial.SetColor("_Tint", fadeColor);
            yield return null;
        }

        fadeColor.a = 0f;
        overlayMaterial.SetColor("_Tint", fadeColor);
    }

    public void WaveTransition(float duration)
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            return;

        // 波次切换使用白色闪屏，给玩家一个清晰的场景节奏提示。
        StartCoroutine(WaveTransitionCo(duration));
    }

    private IEnumerator WaveTransitionCo(float duration)
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            yield break;

        // 白闪用于波次切换，和 DamageFlash 走不同协程，便于保留波次节奏提示。
        Color whiteFlash = new Color(1f, 1f, 1f, 0.6f);
        overlayMaterial.SetColor("_Tint", whiteFlash);

        yield return new WaitForSeconds(0.15f);

        float elapsed = 0f;
        while (elapsed < duration)
        {
            elapsed += Time.deltaTime;
            float t = elapsed / duration;
            whiteFlash.a = 0.6f * (1f - t);
            overlayMaterial.SetColor("_Tint", whiteFlash);
            yield return null;
        }

        whiteFlash.a = 0f;
        overlayMaterial.SetColor("_Tint", whiteFlash);
    }

    private Material EnsureOverlayMaterial()
    {
        if (overlayRenderer == null)
            return null;

        // 为运行时单独实例化材质，避免修改共享材质影响其他场景或资源文件。
        if (runtimeMaterial != null)
            return runtimeMaterial;

        Material sourceMaterial = tintMaterial != null ? tintMaterial : overlayRenderer.sharedMaterial;
        if (sourceMaterial == null)
            return null;

        runtimeMaterial = new Material(sourceMaterial);
        overlayRenderer.material = runtimeMaterial;
        return runtimeMaterial;
    }

    private void ResetOverlayTint()
    {
        Material overlayMaterial = EnsureOverlayMaterial();
        if (overlayMaterial == null)
            return;

        if (overlayMaterial.HasProperty("_Tint"))
            overlayMaterial.SetColor("_Tint", new Color(1f, 1f, 1f, 0f));
    }
}
