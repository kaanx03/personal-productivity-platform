<#
.SYNOPSIS
  Draws the Android app's launcher icons and launch screens into android/app/src/main/res:
  the same mark as `pnpm icon` and `pnpm pwa-icons` (a white dot on the `action` ink).

.DESCRIPTION
  mipmap-*/ic_launcher.png             the rounded square, for launchers before Android 8
  mipmap-*/ic_launcher_round.png       the same as a circle
  mipmap-*/ic_launcher_foreground.png  the dot alone, on nothing: Android 8 and later lay it
                                       over the ink (ic_launcher_background) and cut their own
                                       shape, showing at least the middle two thirds
  drawable*/splash.png                 the paper with the mark small in the middle, at each
                                       size the template ships

      pnpm android-icons
#>

[CmdletBinding()]
param([string]$Res = (Join-Path (Get-Location) 'android/app/src/main/res'))

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# #18181b, the app's `action` ink; #fbfaf7, its `canvas` paper.
$InkColor = [System.Drawing.Color]::FromArgb(255, 24, 24, 27)
$PaperColor = [System.Drawing.Color]::FromArgb(255, 251, 250, 247)

function New-Canvas([int]$W, [int]$H) {
    $bmp = New-Object System.Drawing.Bitmap($W, $H)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.Clear([System.Drawing.Color]::Transparent)
    return @($bmp, $g)
}

function Fill-RoundSquare($g, [int]$X, [int]$Y, [int]$Size, $Color) {
    $radius = [int]($Size * 0.22)
    $d = $radius * 2
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $path.AddArc($X, $Y, $d, $d, 180, 90)
    $path.AddArc($X + $Size - $d, $Y, $d, $d, 270, 90)
    $path.AddArc($X + $Size - $d, $Y + $Size - $d, $d, $d, 0, 90)
    $path.AddArc($X, $Y + $Size - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $brush = New-Object System.Drawing.SolidBrush $Color
    $g.FillPath($brush, $path)
    $brush.Dispose()
    $path.Dispose()
}

function Fill-Dot($g, [double]$Cx, [double]$Cy, [double]$D) {
    $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
    $g.FillEllipse($white, [float]($Cx - $D / 2), [float]($Cy - $D / 2), [float]$D, [float]$D)
    $white.Dispose()
}

function Save([System.Drawing.Bitmap]$Bmp, $G, [string]$Out) {
    $G.Dispose()
    $Bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    $Bmp.Dispose()
}

# Launcher icons: 48dp at each density, and the adaptive foreground at 108dp.
$densities = @{ 'mdpi' = 1.0; 'hdpi' = 1.5; 'xhdpi' = 2.0; 'xxhdpi' = 3.0; 'xxxhdpi' = 4.0 }
foreach ($name in $densities.Keys) {
    $dir = Join-Path $Res "mipmap-$name"
    $s = [int](48 * $densities[$name])

    $c = New-Canvas $s $s
    Fill-RoundSquare $c[1] 0 0 $s $InkColor
    Fill-Dot $c[1] ($s / 2) ($s / 2) ($s * 0.30)
    Save $c[0] $c[1] (Join-Path $dir 'ic_launcher.png')

    $c = New-Canvas $s $s
    $ink = New-Object System.Drawing.SolidBrush $InkColor
    $c[1].FillEllipse($ink, 0, 0, $s, $s)
    $ink.Dispose()
    Fill-Dot $c[1] ($s / 2) ($s / 2) ($s * 0.30)
    Save $c[0] $c[1] (Join-Path $dir 'ic_launcher_round.png')

    # The visible part of an adaptive icon is at least its middle 72dp of 108: the dot is
    # sized against that, so it reads as large as on the rounded square.
    $f = [int](108 * $densities[$name])
    $c = New-Canvas $f $f
    Fill-Dot $c[1] ($f / 2) ($f / 2) ($f * 72 / 108 * 0.30)
    Save $c[0] $c[1] (Join-Path $dir 'ic_launcher_foreground.png')
    "{0,-10} {1,4}px  foreground {2,4}px" -f $name, $s, $f
}

# The adaptive icon's background: the ink.
$bg = Join-Path $Res 'values/ic_launcher_background.xml'
@'
<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#18181B</color>
</resources>
'@ | Set-Content -Path $bg -Encoding ascii

# Launch screens: the paper, with the mark small in the middle, at each size there is.
Get-ChildItem $Res -Recurse -Filter 'splash.png' | ForEach-Object {
    $img = [System.Drawing.Image]::FromFile($_.FullName)
    $w = $img.Width; $h = $img.Height
    $img.Dispose()
    $c = New-Canvas $w $h
    $c[1].Clear($PaperColor)
    $m = [int]([Math]::Min($w, $h) * 0.16)
    Fill-RoundSquare $c[1] ([int](($w - $m) / 2)) ([int](($h - $m) / 2)) $m $InkColor
    Fill-Dot $c[1] ($w / 2) ($h / 2) ($m * 0.30)
    Save $c[0] $c[1] $_.FullName
    "{0,-22} {1}x{2}" -f $_.Directory.Name, $w, $h
}
