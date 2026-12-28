<#
.SYNOPSIS
  Downscales and re-encodes everything in images/ into src/assets/backgrounds/.

.DESCRIPTION
  The originals in images/ are 1-5 MB each and must never reach the bundle. This script
  produces the sized, compressed JPEGs the app actually imports. Re-run it whenever you
  add or replace a source image:

      pnpm images

  Source files may be .jpg, .jpeg, .png or .webp, and may use any of the aliases listed
  in $Categories below, so you do not have to rename what you downloaded.

  Windows only: System.Drawing.Common has no codecs on macOS or Linux. If the project
  ever needs to build there, swap this for `sharp`.
#>

[CmdletBinding()]
param(
    [string]$SourceDir = (Join-Path $PSScriptRoot '..\images'),
    [string]$OutDir = (Join-Path $PSScriptRoot '..\src\assets\backgrounds')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

# Hero photos sit behind the full Today panel; category photos sit behind a card roughly
# a third of the window wide. Both are generous enough for a 2x display.
$HeroWidth = 1920
$HeroQuality = 76
$CardWidth = 1000
$CardQuality = 72

# The picture picker in the habit sheet shows every category at once, about 40px each.
# At card size that is fourteen 1000px photos decoded on one frame — roughly 33 MB of
# bitmap, which is what made the sheet stutter on open. These are the same photos at the
# size they are actually drawn.
$ThumbWidth = 128
$ThumbQuality = 70

# The meditation strip on Today is a wide band. The full 3:2 hero frame would
# decode several times the pixels it draws, but crop it too hard and the subject gets
# pushed off the edge once `object-cover` trims the sides again — 5:1 keeps enough frame
# either side of centre for that second crop to have something to take.
$StripWidth = 1600
$StripQuality = 74
$StripAspect = 5.0

# Where the subject sits vertically in each hero, as a fraction of its height. Only the
# night frame needs moving: its peaks are in the lower third, so a centre crop put them
# on the bottom edge of the strip.
$StripFocus = @{ morning = 0.50; daytime = 0.46; afternoon = 0.50; night = 0.62 }

# canonical key -> accepted source base names (first match wins)
$Heroes = [ordered]@{
    morning   = @('morning', 'dawn', 'sunrise')
    daytime   = @('daytime', 'day', 'noon')
    afternoon = @('afternoon', 'golden', 'evening')
    night     = @('night', 'nocturne')
}

# The first-run welcome: one photograph beside the words, half the window, full height.
# Optional; without it the welcome borrows the daytime hero.
$Welcome = [ordered]@{
    welcome = @('welcome', 'intro', 'cover')
}

# The Calories page's own hero, apart from the habits' nutrition photo (which a food habit's
# card keeps). The hero is a wide band, so it is cut to 2.4:1 around the table, a little
# below the middle where the food is. Optional; without it the hero borrows nutrition.
$CaloriesHero = [ordered]@{
    calories = @('calories')
}
$CaloriesAspect = 2.4
$CaloriesFocus = @{ calories = 0.56 }

# The Meditation page's hero, from the same picture as the meditation habit's card but large
# enough for the page: cut to the same band, around the one sitting in the middle of it.
$MeditationHero = [ordered]@{
    meditation = @('meditation', 'meditate')
}
$MeditationAspect = 2.4
$MeditationFocus = @{ meditation = 0.56 }

# A photograph per thing given up, for the tiles on the Quit sheet: about 125px wide and
# 4:3, so 320px covers a 2x screen. Named quit-<kind> so none can be taken for a habit's.
$QuitWidth = 320
$QuitQuality = 74
$QuitAspect = 4.0 / 3.0
$Quits = [ordered]@{
    smoking      = @('quit-smoking')
    vaping       = @('quit-vaping')
    alcohol      = @('quit-alcohol')
    porn         = @('quit-porn')
    masturbation = @('quit-masturbation')
    socialMedia  = @('quit-social-media', 'quit-socialmedia')
    gambling     = @('quit-gambling')
    sugar        = @('quit-sugar')
    caffeine     = @('quit-caffeine')
    cannabis     = @('quit-cannabis')
    gaming       = @('quit-gaming')
}
# Where the subject sits in the tall ones, so the 4:3 cut keeps it: the glass under the
# pour, the cup under the spout, the screen above the desk.
$QuitFocus = @{ alcohol = 0.52; caffeine = 0.56; gaming = 0.34 }
# The same photos behind a whole card on the Quit page: about 480px wide on the widest
# window, so 960 covers a 2x screen, cut to the card's 4:3.
$QuitCardWidth = 960
$QuitCardQuality = 78

# Backgrounds for the Study page, `study-<n>` in images/ — any number of them, each found by
# name, so dropping in another and re-running is enough. The page is always wider than it
# is tall, so a portrait source would be cut to a square (`$StudyFocus` says where its
# subject is): the rest would never be drawn. A wide one is kept whole, at up to the hero
# width; nothing is upscaled, and the quality is kept high, since a flat cartoon shows JPEG
# blocks sooner than a photograph does.
$StudyWidth = 1920
$StudyQuality = 86
# The picker shows them two to a row, about 180px wide.
$StudyThumbWidth = 360
$StudyThumbAspect = 4.0 / 3.0
$StudyFocus = @{}

$Categories = [ordered]@{
    run       = @('run', 'running')
    steps     = @('steps', 'step', 'walk', 'walking')
    strength  = @('strength', 'weights', 'gym', 'lifting')
    studying  = @('studying', 'study')
    reading   = @('reading', 'read', 'book')
    focus     = @('focus', 'deepwork', 'deep-work')
    water     = @('water', 'hydration')
    sleep     = @('sleep', 'sleeping', 'bed')
    meditate  = @('meditate', 'meditation')
    nutrition = @('nutrition', 'nutritient', 'nutrient', 'food', 'diet')
    stretch   = @('stretch', 'stretching', 'yoga', 'mobility')
    journal   = @('journal', 'journaling', 'writing')
    cycle     = @('cycle', 'cycling', 'bike')
    swim      = @('swim', 'swimming')
    music     = @('music', 'instrument')
    code      = @('code', 'coding', 'programming')
    language  = @('language', 'languages')
    outdoors  = @('outdoors', 'outdoor', 'nature')
    cold      = @('cold', 'coldshower', 'cold-shower')
    social    = @('social', 'friends')
    default   = @('default', 'fallback', 'abstract')
}

$Extensions = @('.jpg', '.jpeg', '.png', '.webp')

function Find-Source {
    param([string[]]$Aliases)
    foreach ($alias in $Aliases) {
        foreach ($ext in $Extensions) {
            $path = Join-Path $SourceDir "$alias$ext"
            if (Test-Path $path) { return $path }
        }
    }
    return $null
}

function Convert-Image {
    param([string]$From, [string]$To, [int]$MaxWidth, [int]$Quality, [double]$Aspect = 0,
        [double]$FocusY = 0.5, [switch]$TallOnly)

    $source = [System.Drawing.Image]::FromFile($From)
    try {
        # A phone stores a picture as it was shot and says in EXIF which way is up; a
        # browser turns it, System.Drawing does not. Four of the timer's backgrounds were
        # landscape frames stored on their side, and came out cut and sideways.
        $turned = $false
        if ($source.PropertyIdList -contains 0x0112) {
            $turn = switch ([BitConverter]::ToUInt16($source.GetPropertyItem(0x0112).Value, 0)) {
                2 { 'RotateNoneFlipX' } 3 { 'Rotate180FlipNone' } 4 { 'Rotate180FlipX' }
                5 { 'Rotate90FlipX' } 6 { 'Rotate90FlipNone' } 7 { 'Rotate270FlipX' }
                8 { 'Rotate270FlipNone' } default { $null }
            }
            if ($turn) {
                $source.RotateFlip([System.Drawing.RotateFlipType]$turn)
                $source.RemovePropertyItem(0x0112)
                $turned = $true
            }
        }
        # Never upscale: a small source stays at its own size.
        $scale = [Math]::Min(1.0, $MaxWidth / $source.Width)
        $w = [int][Math]::Round($source.Width * $scale)
        $h = [int][Math]::Round($source.Height * $scale)

        # `Aspect` (width / height) crops a band out of the middle instead of squashing.
        # The strip on Today is a long letterbox; shipping the full 3:2 frame for it would
        # decode four times the pixels it ever draws.
        $srcX = 0; $srcY = 0
        $srcW = $source.Width; $srcH = $source.Height
        # `TallOnly` cuts a frame only when it is taller than `Aspect`; a wider one is kept.
        if ($TallOnly -and $source.Width / $source.Height -ge $Aspect) { $Aspect = 0 }
        if ($Aspect -gt 0) {
            $wanted = [int][Math]::Round($source.Width / $Aspect)
            if ($wanted -lt $source.Height) {
                # Centre the band on the subject, not on the middle of the frame. A
                # mountain sitting in the lower third ends up hard against the bottom edge
                # otherwise, which is what it looked like.
                $srcH = $wanted
                $srcY = [int][Math]::Round($source.Height * $FocusY - $wanted / 2)
                $srcY = [Math]::Max(0, [Math]::Min($source.Height - $wanted, $srcY))
            }
            else {
                $srcW = [int][Math]::Round($source.Height * $Aspect)
                $srcX = [int][Math]::Round(($source.Width - $srcW) / 2)
            }
            $h = [int][Math]::Round($w / $Aspect)
        }

        $bitmap = New-Object System.Drawing.Bitmap($w, $h)
        try {
            $g = [System.Drawing.Graphics]::FromImage($bitmap)
            try {
                $g.CompositingQuality = 'HighQuality'
                $g.InterpolationMode = 'HighQualityBicubic'
                $g.SmoothingMode = 'HighQuality'
                $g.PixelOffsetMode = 'HighQuality'
                $dest = New-Object System.Drawing.Rectangle 0, 0, $w, $h
                $g.DrawImage($source, $dest, $srcX, $srcY, $srcW, $srcH,
                    [System.Drawing.GraphicsUnit]::Pixel)
            }
            finally { $g.Dispose() }

            $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
                Where-Object { $_.MimeType -eq 'image/jpeg' }
            $params = New-Object System.Drawing.Imaging.EncoderParameters(1)
            $params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter(
                [System.Drawing.Imaging.Encoder]::Quality, [int]$Quality)
            try { $bitmap.Save($To, $codec, $params) } finally { $params.Dispose() }

            # A JPEG kept at its own size and frame is better left as it was: encoding it
            # again only loses a little more of it, and here it came out larger as well.
            $untouched = -not $turned -and $w -eq $source.Width -and $h -eq $source.Height -and
                $srcW -eq $source.Width -and $srcH -eq $source.Height
            if ($untouched -and $From -match '\.jpe?g$' -and
                (Get-Item $From).Length -le (Get-Item $To).Length) {
                Copy-Item $From $To -Force
            }

            return [pscustomobject]@{
                Width  = $w
                Height = $h
                Source = $source.Width
                Bytes  = (Get-Item $To).Length
            }
        }
        finally { $bitmap.Dispose() }
    }
    finally { $source.Dispose() }
}

function Build-Set {
    param([string]$Label, $Map, [string]$Target, [int]$MaxWidth, [int]$Quality, [double]$Aspect = 0,
        $Focus = $null, [switch]$TallOnly)

    New-Item -ItemType Directory -Force -Path $Target | Out-Null
    $missing = @()

    Write-Host ""
    Write-Host "$Label" -ForegroundColor Cyan

    foreach ($key in $Map.Keys) {
        $src = Find-Source -Aliases $Map[$key]
        if (-not $src) { $missing += $key; continue }

        $out = Join-Path $Target "$key.jpg"
        $f = if ($Focus -and $Focus.Contains($key)) { [double]$Focus[$key] } else { 0.5 }
        $r = Convert-Image -From $src -To $out -MaxWidth $MaxWidth -Quality $Quality -Aspect $Aspect -FocusY $f -TallOnly:$TallOnly
        $name = Split-Path $src -Leaf
        Write-Host ("  {0,-10} <- {1,-18} {2,5}x{3,-5} {4,6:N0} KB" -f `
                $key, $name, $r.Width, $r.Height, ($r.Bytes / 1KB))
    }

    if ($missing.Count) {
        Write-Host ("  missing: " + ($missing -join ', ')) -ForegroundColor DarkYellow
    }
    return $missing
}

if (-not (Test-Path $SourceDir)) { throw "No source directory at $SourceDir" }

$heroMissing = Build-Set 'heroes' $Heroes (Join-Path $OutDir 'heroes') $HeroWidth $HeroQuality
$catMissing = Build-Set 'categories' $Categories (Join-Path $OutDir 'categories') $CardWidth $CardQuality
$null = Build-Set 'thumbs' $Categories (Join-Path $OutDir 'thumbs') $ThumbWidth $ThumbQuality
$null = Build-Set 'strips' $Heroes (Join-Path $OutDir 'strips') $StripWidth $StripQuality $StripAspect $StripFocus
$null = Build-Set 'welcome' $Welcome (Join-Path $OutDir 'welcome') $HeroWidth $HeroQuality
$null = Build-Set 'calories' $CaloriesHero (Join-Path $OutDir 'calories') $HeroWidth $HeroQuality $CaloriesAspect $CaloriesFocus
$null = Build-Set 'meditation' $MeditationHero (Join-Path $OutDir 'meditation') $HeroWidth $HeroQuality $MeditationAspect $MeditationFocus
$null = Build-Set 'quits' $Quits (Join-Path $OutDir 'quits') $QuitWidth $QuitQuality $QuitAspect $QuitFocus
$null = Build-Set 'quit-cards' $Quits (Join-Path $OutDir 'quit-cards') $QuitCardWidth $QuitCardQuality $QuitAspect $QuitFocus

# The Study page's backgrounds, whatever `study-<n>` files there are. A removed source takes
# its output with it, so the picker never offers a picture that is gone.
$Studies = [ordered]@{}
Get-ChildItem $SourceDir -File | Where-Object { $_.BaseName -match '^study-(\w+)$' -and $Extensions -contains $_.Extension.ToLower() } |
    Sort-Object { [int]($_.BaseName -replace '\D', '0') } | ForEach-Object { $Studies[$_.BaseName -replace '^study-', ''] = @($_.BaseName) }
foreach ($dir in 'study', 'study-thumbs') {
    Get-ChildItem (Join-Path $OutDir $dir) -File -ErrorAction SilentlyContinue |
        Where-Object { -not $Studies.Contains($_.BaseName) } | Remove-Item
}
$null = Build-Set 'study' $Studies (Join-Path $OutDir 'study') $StudyWidth $StudyQuality 1.0 $StudyFocus -TallOnly
$null = Build-Set 'study-thumbs' $Studies (Join-Path $OutDir 'study-thumbs') $StudyThumbWidth $StudyQuality $StudyThumbAspect $StudyFocus

$total = (Get-ChildItem $OutDir -Recurse -File | Measure-Object -Property Length -Sum).Sum
Write-Host ""
Write-Host ("total {0:N1} MB in {1}" -f ($total / 1MB), (Resolve-Path $OutDir).Path) -ForegroundColor Green

if ($catMissing -contains 'default') {
    Write-Host "default.jpg is required as the fallback for uncategorized habits." -ForegroundColor Red
    exit 1
}
if ($heroMissing.Count) {
    Write-Host "Every hero slot is required; the Today panel has no other background." -ForegroundColor Red
    exit 1
}
