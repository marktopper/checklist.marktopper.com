# Only for a disposable GitHub-hosted Windows x64 VM.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:POCKET_RUNNER -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows' -or $env:RUNNER_ARCH -ne 'X64') {
    throw 'Use an isolated Windows x64 runner.'
}
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'

function Install-Pocket([string]$version, [string]$mode) {
    & $csc /nologo /target:exe /platform:x64 /define:$mode /out:Pocket.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll "$PSScriptRoot\Pocket.cs" | Out-Host
    if ($LASTEXITCODE) { throw 'C# compile failed' }
    & $iscc /Qp "/DSampleId=$id" "/DBuild=$version" Pocket.iss | Out-Host
    if ($LASTEXITCODE) { throw 'Installer compile failed' }
    $process = Start-Process ".\setup-$version.exe" -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -Wait -PassThru
    if ($process.ExitCode -ne 0 -or !(Test-Path $exe)) { throw 'Install failed' }
}

function Read-Pocket([string]$action) {
    $result = & $exe $action
    if ($LASTEXITCODE -or !$result) { throw 'Pocket launch failed' }
    $screen, $theme, $version, $arch = $result.Split('|')
    return @{ screen=$screen; theme=$theme; version=$version; arch=$arch }
}

function Test-Pocket([string]$mode, [bool]$upgrade) {
    $id = 'Pocket-' + [guid]::NewGuid().ToString('N')
    $work = Join-Path $env:RUNNER_TEMP $id
    $install = Join-Path $env:LOCALAPPDATA $id
    $exe = Join-Path $install 'Pocket.exe'
    $env:POCKET_TEST_HOME = Join-Path $work 'user'
    $clean = !(Test-Path $install) -and !(Test-Path $work)
    if (!$clean) { throw 'Expected a clean sample profile' }
    New-Item -ItemType Directory -Path $work | Out-Null
    Copy-Item "$PSScriptRoot\Pocket.iss" $work
    Push-Location $work
    try {
        if ($upgrade) {
            Install-Pocket '1.0' 'BASELINE'
            $saved = Read-Pocket 'save'
            $previous = Read-Pocket 'load'
            if ($saved.theme -ne 'blue' -or $previous.theme -ne 'blue') { throw 'Preference missing before upgrade' }
        }
        Install-Pocket '1.1' $mode
        $candidate = Read-Pocket 'load'
        $bytes = [IO.File]::ReadAllBytes($exe)
        $machine = [BitConverter]::ToUInt16($bytes, [BitConverter]::ToInt32($bytes,60) + 4)
        if ($machine -ne 0x8664) { throw 'Unexpected PE architecture' }
        $installed = Test-Path $exe
        if (!$upgrade) {
            $saved = Read-Pocket 'save'
            if ($saved.theme -ne 'blue') { throw 'Preference change failed' }
        }
        $process = Start-Process "$install\unins000.exe" -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait -PassThru
        if ($process.ExitCode -ne 0) { throw 'Uninstall failed' }
        $files = @(Get-ChildItem $env:POCKET_TEST_HOME -Force -Recurse -File -Name)
        if ((Get-Content "$env:POCKET_TEST_HOME\theme.txt" -Raw) -ne 'blue') { throw 'Lost user data on removal' }
        if (Test-Path $install) { throw 'Installer left application files' }
        if ($upgrade) {
            return @{previousBuild=$previous.version; upgraded=($candidate.version -ne $previous.version);
                preferences=@($candidate.theme); installedBuild=$candidate.version}
        }
        return @{
            c207=@{installedArchitectures=@('x64'); launchedArchitectures=@($candidate.arch)}
            c208=@{cleanMachine=$clean; installed=$installed; firstScreen=$candidate.screen; installedBuild=$candidate.version}
            c212=@{removedApplication=!(Test-Path $install); retentionChoice='keep'; retainedFiles=$files}
        }
    } finally { Pop-Location }
}

$runs = foreach ($variant in 'broken','repaired') {
    $observed = Test-Pocket $variant.ToUpperInvariant() $false
    $observed.c209 = Test-Pocket $variant.ToUpperInvariant() $true
    @{variant=$variant; time=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); observed=$observed}
}
$file = Join-Path $env:RUNNER_TEMP 'pocket-windows.json'
ConvertTo-Json -InputObject $runs -Depth 6 | Set-Content $file -Encoding utf8NoBOM
node "$PSScriptRoot\check.cjs" $file
if ($LASTEXITCODE) { throw 'Unexpected Windows report' }
