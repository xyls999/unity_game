$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = 'E:\game\echoes-of-the-deep'
$pairs = @(
  @('assets\art\heroes\advanced\adv_paladin.png', 'assets\art\runtime\heroes\advanced\adv_paladin.png'),
  @('assets\art\heroes\advanced\adv_berserker.png', 'assets\art\runtime\heroes\advanced\adv_berserker.png'),
  @('assets\art\heroes\advanced\adv_windwalker.png', 'assets\art\runtime\heroes\advanced\adv_windwalker.png'),
  @('assets\art\heroes\advanced\adv_starfall.png', 'assets\art\runtime\heroes\advanced\adv_starfall.png'),
  @('assets\art\heroes\advanced\adv_lunar_priest.png', 'assets\art\runtime\heroes\advanced\adv_lunar_priest.png'),
  @('assets\art\heroes\advanced\adv_abyssal_warlock.png', 'assets\art\runtime\heroes\advanced\adv_abyssal_warlock.png'),
  @('assets\art\enemies\enemy_skeleton_swordsman.png', 'assets\art\runtime\enemies\enemy_skeleton_swordsman.png'),
  @('assets\art\enemies\enemy_putrid_archer.png', 'assets\art\runtime\enemies\enemy_putrid_archer.png'),
  @('assets\art\enemies\enemy_bone_shieldguard.png', 'assets\art\runtime\enemies\enemy_bone_shieldguard.png'),
  @('assets\art\enemies\enemy_charger_brute.png', 'assets\art\runtime\enemies\enemy_charger_brute.png'),
  @('assets\art\enemies\enemy_burst_spore_bug.png', 'assets\art\runtime\enemies\enemy_burst_spore_bug.png'),
  @('assets\art\enemies\enemy_proliferate_slime.png', 'assets\art\runtime\enemies\enemy_proliferate_slime.png'),
  @('assets\art\enemies\enemy_priest_healer.png', 'assets\art\runtime\enemies\enemy_priest_healer.png')
)

foreach ($p in $pairs) {
  $src = Join-Path $root $p[0]
  $dst = Join-Path $root $p[1]
  $dir = Split-Path -Parent $dst
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }

  $srcImg = [System.Drawing.Image]::FromFile($src)
  $bmp = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.DrawImage($srcImg, 0, 0, 512, 512)
  $bmp.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  $srcImg.Dispose()
  Write-Output "Resized 512x512: $dst"
}
