<#
.SYNOPSIS
  Draws the web app's home-screen icons into public/: the same mark as `pnpm icon` (a white
  dot on the `action` ink), at the sizes a phone asks for.

.DESCRIPTION
  icon-192.png, icon-512.png   the rounded square, for browsers and Android's launcher
  icon-maskable-512.png        the ink to every edge, the dot well inside the safe circle,
                               for launchers that cut their own shape
  apple-touch-icon.png (180)   the ink to every edge: iOS rounds the corners itself

      pnpm pwa-icons
#>

[CmdletBinding()]
param([string]$OutDir = (Join-Path (Get-Location) 'public'))

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

function Draw-Mark {
    param([int]$Size, [string]$Out, [switch]$FullBleed)
    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
        $g.SmoothingMode = 'AntiAlias'
        $g.Clear([System.Drawing.Color]::Transparent)
        # #18181b, the app's `action` ink.
        $ink = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 24, 24, 27))
        if ($FullBleed) {
            $g.FillRectangle($ink, 0, 0, $Size, $Size)
        }
        else {
            $radius = [int]($Size * 0.22)
            $d = $radius * 2
            $path = New-Object System.Drawing.Drawing2D.GraphicsPath
            $path.AddArc(0, 0, $d, $d, 180, 90)
            $path.AddArc($Size - $d, 0, $d, $d, 270, 90)
            $path.AddArc($Size - $d, $Size - $d, $d, $d, 0, 90)
            $path.AddArc(0, $Size - $d, $d, $d, 90, 90)
            $path.CloseFigure()
            $g.FillPath($ink, $path)
            $path.Dispose()
        }
        $ink.Dispose()
        $dot = [int]($Size * 0.30)
        $offset = [int](($Size - $dot) / 2)
        $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
        $g.FillEllipse($white, $offset, $offset, $dot, $dot)
        $white.Dispose()
        $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
        $g.Dispose()
        $bmp.Dispose()
    }
    "{0,-28} {1,4}px {2,6:N1} KB" -f (Split-Path $Out -Leaf), $Size, ((Get-Item $Out).Length / 1KB)
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Draw-Mark -Size 192 -Out (Join-Path $OutDir 'icon-192.png')
Draw-Mark -Size 512 -Out (Join-Path $OutDir 'icon-512.png')
Draw-Mark -Size 512 -Out (Join-Path $OutDir 'icon-maskable-512.png') -FullBleed
Draw-Mark -Size 180 -Out (Join-Path $OutDir 'apple-touch-icon.png') -FullBleed
