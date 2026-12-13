# Build-time steps that run before `hugo`:
#   1. compile projects/foot (footer widgets, umami client, s2t engine) into assets/js
#   2. mirror every index.md / _index.md to *.zh-SG.md so the zh-SG tree exists
#
# Both outputs are generated: assets/js is committed so plain `hugo` works, the
# zh-SG copies are gitignored and refreshed on every build.
$ErrorActionPreference = 'Stop'

if (Get-Command node -ErrorAction SilentlyContinue) {
    if (Test-Path 'projects/foot/build.mjs') {
        Push-Location 'projects/foot'
        try { node build.mjs } finally { Pop-Location }
    }
} else {
    Write-Warning 'prebuild: node not found, using committed assets/js'
}

Get-ChildItem -Recurse -Path content -Include 'index.md', '_index.md' | ForEach-Object {
    $target = $_.FullName -replace '\.md$', '.zh-SG.md'
    Copy-Item -LiteralPath $_.FullName -Destination $target -Force
}

Write-Output 'prebuild: done'
