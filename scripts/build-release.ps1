# Builds one standalone, test-signed release APK for every configured Android architecture; never installs it.
[CmdletBinding()]
param([switch]$SkipPrebuild, [switch]$CompressNativeLibraries)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$previousNodeEnv = $env:NODE_ENV
Push-Location -LiteralPath $projectRoot
try {
    & node ./scripts/patch-app-updates.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Updater compatibility patch failed.' }

    if (-not $SkipPrebuild) {
        & npx.cmd expo prebuild --platform android --no-install
        if ($LASTEXITCODE -ne 0) { throw 'Android prebuild failed.' }
    }

    # Restrict these optimizations to this release invocation, leaving development builds unchanged.
    $env:NODE_ENV = 'production'
    # Useful for transferring a universal test APK; Android extracts compressed .so files during install.
    # Keep this explicit: APK bytes and installed footprint are different, and Hermes stays memory-mappable.
    $packagingArguments = @()
    if ($CompressNativeLibraries) { $packagingArguments += '-Pexpo.useLegacyPackaging=true' }
    Push-Location -LiteralPath (Join-Path $projectRoot 'android')
    try {
        & ./gradlew.bat :app:assembleRelease `
            '-Pandroid.enableMinifyInReleaseBuilds=true' `
            '-Pandroid.enableShrinkResourcesInReleaseBuilds=true' `
            '-PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64' `
            @packagingArguments `
            --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Universal release build failed. See the Gradle error above.' }
    } finally {
        Pop-Location
    }

    $apk = Join-Path $projectRoot 'android/app/build/outputs/apk/release/app-release.apk'
    if (-not (Test-Path -LiteralPath $apk)) { throw 'Build finished without the expected release APK.' }
    $artifact = Get-Item -LiteralPath $apk
    Write-Output "Universal release TEST APK: $apk"
    Write-Output ('Size: {0} bytes ({1:N2} MiB)' -f $artifact.Length, ($artifact.Length / 1MB))
    Get-FileHash -LiteralPath $apk -Algorithm SHA256 | Select-Object Algorithm, Hash
} finally {
    $env:NODE_ENV = $previousNodeEnv
    Pop-Location
}
