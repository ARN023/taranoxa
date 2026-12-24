param([ValidateSet('novel','director','art','construction')][string]$Suite='novel')
# Run from the standalone or studio package root. Only aggregate descendant
# working sets and private committed bytes are written. No process arguments.
$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
if (!(Test-Path -LiteralPath (Join-Path $root 'tests/novel.mjs'))) { throw 'Run in the package root' }
$logs = Join-Path $root ('output/profile-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $logs | Out-Null
$stdout = Join-Path $logs 'progress.txt'
$stderr = Join-Path $logs 'diagnostics.txt'
$total = [long](Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory
$app = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList "tests/$Suite.mjs" -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
Write-Output $logs
$samples = [System.Collections.Generic.List[object]]::new()
while (!$app.HasExited) {
    $rows = Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,WorkingSetSize,PrivatePageCount
    $family = [System.Collections.Generic.HashSet[long]]::new()
    [void]$family.Add($app.Id)
    do {
        $changed = $false
        foreach ($row in $rows) {
            if ($family.Contains($row.ParentProcessId) -and $family.Add($row.ProcessId)) { $changed = $true }
        }
    } while ($changed)
    $privateBytes = [long]0
    $resident = [long]0
    foreach ($row in $rows) {
        if ($family.Contains($row.ProcessId)) {
            $resident += [long]$row.WorkingSetSize
            $privateBytes += [long]$row.PrivatePageCount
        }
    }
    $samples.Add([pscustomobject]@{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds();processes=$family.Count;workingSet=$resident;privateCommit=$privateBytes})
    Start-Sleep -Milliseconds 350
    $app.Refresh()
}
$app.WaitForExit()
Get-Content -LiteralPath $stdout
if ($app.ExitCode -ne 0) { Get-Content -LiteralPath $stderr; throw 'Benchmark failed' }
$directory = Get-Content -LiteralPath $stdout -First 1
if ($directory -notmatch '^output/(novel|director|art|construction)-[a-zA-Z0-9_-]+$') { throw 'Unexpected output path' }
$target = Join-Path $root $directory
$report = Get-Content -Raw -LiteralPath (Join-Path $target 'benchmark.json') | ConvertFrom-Json
function Measure-RenderSamples($points) {
    return [ordered]@{samples=$points.Count;peakWorkingSet=($points | Measure-Object workingSet -Maximum).Maximum;peakPrivateCommit=($points | Measure-Object privateCommit -Maximum).Maximum}
}
$summary = [ordered]@{physicalRAM=$total;total=(Measure-RenderSamples $samples)}
foreach ($movie in $report.movies) {
    $summary[$movie.name] = Measure-RenderSamples @($samples | Where-Object {$_.at -ge $movie.start -and $_.at -le $movie.end})
}
$samples | Export-Csv -LiteralPath (Join-Path $target 'memory.csv')
$summary | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $target 'memory.json')
$summary | ConvertTo-Json
