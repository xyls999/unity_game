Add-Type -AssemblyName System.Drawing

$root = "E:\game\echoes-of-the-deep"
$framesDir = Join-Path $root "assets\sprites\0x72_dungeontileset-ii\frames"
$vfxSrcDir = Join-Path $root "assets\vfx\ragnapixel_particle_fx\spritesheets"
$iconsOut = Join-Path $root "assets\art\icons"
$vfxOut = Join-Path $root "assets\art\vfx"
$enemiesArt = Join-Path $root "assets\art\enemies"
$enemiesRuntime = Join-Path $root "assets\art\runtime\enemies"

New-Item -ItemType Directory -Force -Path $iconsOut, $vfxOut, $enemiesArt, $enemiesRuntime | Out-Null

function Make-FramedSprite {
  param(
    [string]$SrcPath,
    [string]$OutPath,
    [int]$CanvasSize,
    [int]$SpriteDrawSize,
    [string]$GlowHex,
    [string]$BorderHex = "#3C4A56",
    [double]$TintR = 1.0,
    [double]$TintG = 1.0,
    [double]$TintB = 1.0
  )
  $bmp = New-Object System.Drawing.Bitmap($CanvasSize, $CanvasSize)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half

  $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#12161D"))
  $g.FillRectangle($bgBrush, 0, 0, $CanvasSize, $CanvasSize)
  $bgBrush.Dispose()

  # Subtle ambient glow behind the sprite matching the art-bible token.
  $glowCol = [System.Drawing.ColorTranslator]::FromHtml($GlowHex)
  $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pad = [int]($CanvasSize * 0.08)
  $glowPath.AddEllipse($pad, $pad, $CanvasSize - $pad * 2, $CanvasSize - $pad * 2)
  $pgb = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
  $pgb.CenterColor = [System.Drawing.Color]::FromArgb(115, $glowCol.R, $glowCol.G, $glowCol.B)
  $pgb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, $glowCol.R, $glowCol.G, $glowCol.B))
  $g.FillPath($pgb, $glowPath)
  $pgb.Dispose()
  $glowPath.Dispose()

  if (Test-Path $SrcPath) {
    $srcImg = [System.Drawing.Bitmap]::FromFile($SrcPath)
    $tinted = New-Object System.Drawing.Bitmap($srcImg.Width, $srcImg.Height)
    for ($y = 0; $y -lt $srcImg.Height; $y++) {
      for ($x = 0; $x -lt $srcImg.Width; $x++) {
        $px = $srcImg.GetPixel($x, $y)
        if ($px.A -gt 0) {
          $r = [Math]::Min(255, [Math]::Max(0, [int]($px.R * $TintR)))
          $gr = [Math]::Min(255, [Math]::Max(0, [int]($px.G * $TintG)))
          $b = [Math]::Min(255, [Math]::Max(0, [int]($px.B * $TintB)))
          $tinted.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($px.A, $r, $gr, $b))
        } else {
          $tinted.SetPixel($x, $y, $px)
        }
      }
    }
    $ratio = [Math]::Min($SpriteDrawSize / $srcImg.Width, $SpriteDrawSize / $srcImg.Height)
    $dw = [int]([Math]::Round($srcImg.Width * $ratio))
    $dh = [int]([Math]::Round($srcImg.Height * $ratio))
    $dx = [int](($CanvasSize - $dw) / 2)
    $dy = [int](($CanvasSize - $dh) / 2)
    $g.DrawImage($tinted, $dx, $dy, $dw, $dh)
    $tinted.Dispose()
    $srcImg.Dispose()
  }

  $pen = New-Object System.Drawing.Pen([System.Drawing.ColorTranslator]::FromHtml($BorderHex), [Math]::Max(1, [int]($CanvasSize / 32)))
  $g.DrawRectangle($pen, 1, 1, $CanvasSize - 2, $CanvasSize - 2)
  $pen.Dispose()

  $g.Dispose()
  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$icons = @(
  @{ name="icon_gold.png"; src="coin_anim_f0.png"; glow="#F6B356"; tr=1.05; tg=0.98; tb=0.82 },
  @{ name="icon_ember.png"; src="flask_big_yellow.png"; glow="#E8833A"; tr=1.12; tg=0.78; tb=0.48 },
  @{ name="icon_hp.png"; src="flask_big_red.png"; glow="#8A4636"; tr=1.0; tg=0.92; tb=0.92 },
  @{ name="icon_exp.png"; src="flask_big_blue.png"; glow="#7FB6BF"; tr=0.9; tg=1.05; tb=1.08 },
  @{ name="icon_atk.png"; src="weapon_knight_sword.png"; glow="#C9B89A"; tr=1.0; tg=1.0; tb=1.0 },
  @{ name="icon_speed.png"; src="weapon_bow_2.png"; glow="#7E9A6E"; tr=1.0; tg=1.05; tb=0.95 },
  @{ name="icon_magic.png"; src="weapon_green_magic_staff.png"; glow="#7FB6BF"; tr=0.85; tg=1.05; tb=1.1 },
  @{ name="icon_shield.png"; src="crate.png"; glow="#68798A"; tr=0.88; tg=0.95; tb=1.08 },
  @{ name="icon_heal.png"; src="flask_green.png"; glow="#56704E"; tr=0.95; tg=1.05; tb=0.95 },
  @{ name="icon_bomb.png"; src="bomb_f0.png"; glow="#E8833A"; tr=1.0; tg=0.95; tb=0.9 },
  @{ name="icon_boomerang.png"; src="weapon_throwing_axe.png"; glow="#C9B89A"; tr=1.0; tg=1.0; tb=1.0 },
  @{ name="icon_crit.png"; src="weapon_katana.png"; glow="#F6B356"; tr=1.08; tg=1.0; tb=0.88 },
  @{ name="icon_bounce.png"; src="weapon_spear.png"; glow="#7FB6BF"; tr=1.0; tg=1.02; tb=1.05 },
  @{ name="icon_lifesteal.png"; src="weapon_red_gem_sword.png"; glow="#8A4636"; tr=1.05; tg=0.9; tb=0.9 },
  @{ name="icon_thorns.png"; src="weapon_baton_with_spikes.png"; glow="#56704E"; tr=0.95; tg=1.02; tb=0.9 },
  @{ name="icon_smithy.png"; src="weapon_hammer.png"; glow="#E8833A"; tr=1.02; tg=0.98; tb=0.92 },
  @{ name="icon_oathstone.png"; src="column.png"; glow="#C9B89A"; tr=1.0; tg=0.98; tb=0.94 },
  @{ name="icon_campfire.png"; src="bomb_f1.png"; glow="#E8833A"; tr=1.15; tg=0.82; tb=0.52 },
  @{ name="icon_crossbow.png"; src="weapon_bow.png"; glow="#E8833A"; tr=1.1; tg=0.95; tb=0.82 },
  @{ name="icon_thunder.png"; src="weapon_red_magic_staff.png"; glow="#7FB6BF"; tr=0.75; tg=1.05; tb=1.25 },
  @{ name="icon_frost.png"; src="flask_blue.png"; glow="#7FB6BF"; tr=0.85; tg=1.1; tb=1.2 },
  @{ name="icon_fire.png"; src="flask_red.png"; glow="#E8833A"; tr=1.15; tg=0.85; tb=0.65 },
  @{ name="icon_turret.png"; src="weapon_big_hammer.png"; glow="#F6B356"; tr=0.92; tg=1.0; tb=1.08 },
  @{ name="icon_meteor.png"; src="bomb_f2.png"; glow="#E8833A"; tr=1.15; tg=0.72; tb=0.55 },
  @{ name="icon_potion.png"; src="flask_big_green.png"; glow="#7E9A6E"; tr=0.95; tg=1.1; tb=0.95 },
  @{ name="icon_cloak.png"; src="weapon_knife.png"; glow="#5B4B6B"; tr=0.88; tg=0.82; tb=1.15 },
  @{ name="icon_multishot.png"; src="weapon_arrow.png"; glow="#7FB6BF"; tr=1.05; tg=1.05; tb=0.9 },
  @{ name="icon_pierce.png"; src="weapon_duel_sword.png"; glow="#F6B356"; tr=1.05; tg=1.0; tb=0.92 },
  @{ name="icon_haste.png"; src="weapon_machete.png"; glow="#E8833A"; tr=1.1; tg=0.95; tb=0.82 },
  @{ name="icon_cdr.png"; src="flask_yellow.png"; glow="#7FB6BF"; tr=0.92; tg=1.05; tb=1.15 },
  @{ name="icon_explode.png"; src="weapon_waraxe.png"; glow="#E8833A"; tr=1.12; tg=0.85; tb=0.72 },
  @{ name="icon_execute.png"; src="weapon_cleaver.png"; glow="#8A4636"; tr=1.12; tg=0.82; tb=0.82 }
)

foreach ($ic in $icons) {
  Make-FramedSprite -SrcPath (Join-Path $framesDir $ic.src) -OutPath (Join-Path $iconsOut $ic.name) -CanvasSize 64 -SpriteDrawSize 44 -GlowHex $ic.glow -TintR $ic.tr -TintG $ic.tg -TintB $ic.tb
}

# Fallback portrait cards for the 7 remaining normal enemies (composited cleanly from CC0 0x72 sprites).
$enemies = @(
  @{ id="enemy_summon_weaver"; src="necromancer_anim_f0.png"; glow="#5B4B6B"; tr=0.95; tg=0.95; tb=1.1 },
  @{ id="enemy_sniping_wraith"; src="angel_idle_anim_f0.png"; glow="#7FB6BF"; tr=0.82; tg=1.05; tb=1.12 },
  @{ id="enemy_berserk_wolf"; src="wogol_idle_anim_f0.png"; glow="#8A4636"; tr=1.1; tg=0.85; tb=0.82 },
  @{ id="enemy_molten_forgeling"; src="masked_orc_idle_anim_f0.png"; glow="#E8833A"; tr=1.12; tg=0.88; tb=0.74 },
  @{ id="enemy_sting_jelly"; src="swampy_anim_f0.png"; glow="#7FB6BF"; tr=0.85; tg=1.02; tb=1.12 },
  @{ id="enemy_briar_maiden"; src="elf_f_idle_anim_f0.png"; glow="#56704E"; tr=0.9; tg=1.05; tb=0.88 },
  @{ id="enemy_shadow_lurker"; src="imp_idle_anim_f0.png"; glow="#5B4B6B"; tr=0.82; tg=0.82; tb=1.08 }
)

foreach ($en in $enemies) {
  $pArt = Join-Path $enemiesArt "$($en.id).png"
  $pRun = Join-Path $enemiesRuntime "$($en.id).png"
  Make-FramedSprite -SrcPath (Join-Path $framesDir $en.src) -OutPath $pArt -CanvasSize 512 -SpriteDrawSize 320 -GlowHex $en.glow -BorderHex "#3C4A56" -TintR $en.tr -TintG $en.tg -TintB $en.tb
  Copy-Item $pArt $pRun -Force
}

# Copy & tint RagnaPixel Boss/Hit VFX spritesheets into assets/art/vfx
Copy-Item (Join-Path $vfxSrcDir "Fire+Sparks-Sheet.png") (Join-Path $vfxOut "vfx_boss_ember.png") -Force
Copy-Item (Join-Path $vfxSrcDir "Water Vortex Splash-Sheet.png") (Join-Path $vfxOut "vfx_boss_echo.png") -Force
Copy-Item (Join-Path $vfxSrcDir "Poison Cloud-Sheet.png") (Join-Path $vfxOut "vfx_boss_corruption.png") -Force
Copy-Item (Join-Path $vfxSrcDir "Spark1-Sheet.png") (Join-Path $vfxOut "vfx_hit_spark.png") -Force

Write-Host "Icons generated:" (Get-ChildItem $iconsOut).Count
Write-Host "Enemy portraits total:" (Get-ChildItem $enemiesRuntime).Count
Write-Host "VFX sheets total:" (Get-ChildItem $vfxOut).Count
