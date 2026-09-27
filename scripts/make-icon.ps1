<#
.SYNOPSIS
  Draws the Aura app mark as a 1024px PNG for `pnpm tauri icon` to expand.

.DESCRIPTION
  The mark is the same dot the header uses. On its own a black dot would vanish against a
  dark Windows taskbar and a white one against a light theme, so the icon is the dot
  inside a solid near-black rounded square: high contrast either way, and it still reads
  as the same mark that sits next to "Aura" in the app.

  `pnpm icon` runs this and then expands it into src-tauri/icons. Tauri also emits
  Android and iOS sets; those are deleted afterwards since this ships to desktop only.
#>

[CmdletBinding()]
param([string]$Out = (Join-Path $PSScriptRoot 'icon-source.png'))

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
try {
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.Clear([System.Drawing.Color]::Transparent)

    # Rounded square, matching the app's `rounded-xl` proportions at this scale.
    $radius = [int]($size * 0.22)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $radius * 2
    $path.AddArc(0, 0, $d, $d, 180, 90)
    $path.AddArc($size - $d, 0, $d, $d, 270, 90)
    $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
    $path.AddArc(0, $size - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    # #18181b — the app's `action` ink.
    $ink = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 24, 24, 27))
    $g.FillPath($ink, $path)
    $ink.Dispose()
    $path.Dispose()

    # The dot, centred, at the same optical weight as the one in the header.
    $dot = [int]($size * 0.30)
    $offset = [int](($size - $dot) / 2)
    $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
    $g.FillEllipse($white, $offset, $offset, $dot, $dot)
    $white.Dispose()

    $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
}
finally {
    $g.Dispose()
    $bmp.Dispose()
}

"{0} ({1:N0} KB)" -f (Resolve-Path $Out).Path, ((Get-Item $Out).Length / 1KB)
