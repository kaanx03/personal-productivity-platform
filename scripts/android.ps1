<#
.SYNOPSIS
  Builds the Android app (an APK to install on the phone): the web app's production build,
  with the account's settings, copied into the Android project, then a signed release.

.DESCRIPTION
  The first run makes the signing key, in android-signing/ (never in git): an update to the
  app on the phone must be signed with the same key, so keep a copy of that folder. Without
  it a new key is made, and the phone asks for the old app to be removed first (nothing is
  lost: the record is the account's).

  Needs the Android SDK (Android Studio's, under %LOCALAPPDATA%\Android\Sdk, or ANDROID_HOME)
  and a JDK (JAVA_HOME). Writes android/Aura_<version>.apk.

      pnpm android
#>

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path

if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
if (-not (Test-Path $env:ANDROID_HOME)) { throw "No Android SDK at $env:ANDROID_HOME (set ANDROID_HOME)." }
if (-not $env:JAVA_HOME) {
    $java = (Get-Command java -ErrorAction SilentlyContinue).Source
    if (-not $java) { throw 'No JDK found (set JAVA_HOME).' }
    $env:JAVA_HOME = Split-Path (Split-Path $java)
}

# The signing key, made once.
$signDir = Join-Path $root 'android-signing'
$props = Join-Path $signDir 'signing.properties'
if (-not (Test-Path $props)) {
    New-Item -ItemType Directory -Force -Path $signDir | Out-Null
    $bytes = New-Object byte[] 30
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pass = [Convert]::ToBase64String($bytes) -replace '[+/=]', ''
    $store = Join-Path $signDir 'aura-release.jks'
    & (Join-Path $env:JAVA_HOME 'bin\keytool.exe') -genkeypair -keystore $store -storetype PKCS12 `
        -alias aura -keyalg RSA -keysize 3072 -validity 10000 `
        -storepass $pass -keypass $pass -dname 'CN=Aura, O=Aura' | Out-Null
    if ($LASTEXITCODE) { throw 'keytool could not make the signing key.' }
    @(
        'storeFile=aura-release.jks'
        "storePassword=$pass"
        'keyAlias=aura'
        "keyPassword=$pass"
    ) | Set-Content -Path $props -Encoding ascii
    'Made the signing key in android-signing/. Keep a copy of that folder.'
}

# The app's version, from package.json: 0.3.4 is versionCode 304.
$version = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$p = $version.Split('.') | ForEach-Object { [int]$_ }
$code = $p[0] * 10000 + $p[1] * 100 + $p[2]

pnpm build
if ($LASTEXITCODE) { throw 'The web build failed.' }
npx cap sync android
if ($LASTEXITCODE) { throw 'Copying the build into the Android project failed.' }

Push-Location (Join-Path $root 'android')
try {
    .\gradlew.bat assembleRelease "-PauraVersionName=$version" "-PauraVersionCode=$code" --no-daemon --quiet
    if ($LASTEXITCODE) { throw 'The Android build failed.' }
}
finally {
    Pop-Location
}

$apk = Join-Path $root 'android/app/build/outputs/apk/release/app-release.apk'
if (-not (Test-Path $apk)) { throw 'No signed APK came out (is android-signing/ there?).' }
$out = Join-Path $root "android/Aura_$version.apk"
Copy-Item $apk $out -Force
'{0}  {1:N1} MB' -f $out, ((Get-Item $out).Length / 1MB)
