param(
    [switch]$OpenBrowser,
    [int]$Port = 8765
)

$ErrorActionPreference = "Stop"

$Prefix = "http://localhost:$Port/"
$RootDir = $PSScriptRoot
# The game tools expect the game and Godot in folders next to this one.
# To use other locations, set CLANKER_GAME_DIR and CLANKER_GODOT_EXE.
$GymDir = Split-Path $RootDir -Parent
$GameDir = if ($env:CLANKER_GAME_DIR) { $env:CLANKER_GAME_DIR } else { Join-Path $GymDir "Citizens_Arena_2.5D\Citizens Arena 2.5D" }
$GodotExe = if ($env:CLANKER_GODOT_EXE) { $env:CLANKER_GODOT_EXE } else { Join-Path $GymDir "tools\Godot_v4.7.2\Godot_v4.7.2-stable_win64_console.exe" }
$LmsExe = Join-Path $env:USERPROFILE ".lmstudio\bin\lms.exe"
if (-not (Test-Path $LmsExe)) {
    $cmdLms = Get-Command lms -ErrorAction SilentlyContinue
    if ($cmdLms) { $LmsExe = $cmdLms.Source }
}
$SavesDir = Join-Path $RootDir "saves"
if (-not (Test-Path $SavesDir)) {
    New-Item -ItemType Directory -Path $SavesDir -Force | Out-Null
}

function Get-ValidatedSaveSlot {
    param([string]$RawSlot)
    if (-not [string]::IsNullOrWhiteSpace($RawSlot) -and $RawSlot -match '^[a-zA-Z0-9_-]+$') {
        return $RawSlot.ToLowerInvariant()
    }
    return "work"
}

function Invoke-GodotCapture {
    param(
        [string[]]$ArgList,
        [int]$TimeoutMs = 120000
    )
    if (-not (Test-Path $GodotExe)) {
        return @{ ok = $false; exitCode = -1; errorCount = 1; outputTail = "Godot executable not found at $GodotExe" }
    }
    $outFile = [System.IO.Path]::GetTempFileName()
    $errFile = [System.IO.Path]::GetTempFileName()
    try {
        $quotedArgs = ($ArgList | ForEach-Object {
            if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
        }) -join ' '
        $p = Start-Process -FilePath $GodotExe -ArgumentList $quotedArgs -NoNewWindow -PassThru -RedirectStandardOutput $outFile -RedirectStandardError $errFile
        $finished = $p.WaitForExit($TimeoutMs)
        if (-not $finished) {
            try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch { }
            return @{ ok = $false; exitCode = -1; errorCount = 1; outputTail = "Timed out after $($TimeoutMs / 1000)s." }
        }
        $p.WaitForExit()
        $exitCode = if ($null -ne $p.ExitCode) { [int]$p.ExitCode } else { 0 }
        $stdout = if (Test-Path $outFile) { [System.IO.File]::ReadAllText($outFile, [System.Text.Encoding]::UTF8) } else { "" }
        $stderr = if (Test-Path $errFile) { [System.IO.File]::ReadAllText($errFile, [System.Text.Encoding]::UTF8) } else { "" }
        $combined = ($stdout + "`n" + $stderr).Trim()
        $lines = @($combined -split "`r?`n")
        $errLines = @($lines | Where-Object { $_ -match 'SCRIPT ERROR|ERROR:|Parse Error|Invalid project path|aborting\.' })
        $tailCount = [Math]::Min($lines.Count, 45)
        $tail = if ($tailCount -gt 0) { ($lines[($lines.Count - $tailCount)..($lines.Count - 1)] -join "`n") } else { "(no output)" }
        return @{
            ok         = ($exitCode -eq 0 -and $errLines.Count -eq 0)
            exitCode   = $exitCode
            errorCount = $errLines.Count
            outputTail = $tail
        }
    }
    finally {
        Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-LmsCapture {
    param(
        [string[]]$ArgList,
        [int]$TimeoutMs = 90000
    )
    if ([string]::IsNullOrWhiteSpace($LmsExe) -or -not (Test-Path $LmsExe)) {
        return @{ ok = $false; exitCode = -1; output = "LM Studio CLI (lms.exe) not found." }
    }
    $outFile = [System.IO.Path]::GetTempFileName()
    $errFile = [System.IO.Path]::GetTempFileName()
    try {
        $quotedArgs = ($ArgList | ForEach-Object {
            if ($_ -match '\s') { '"' + $_ + '"' } else { $_ }
        }) -join ' '
        $p = Start-Process -FilePath $LmsExe -ArgumentList $quotedArgs -NoNewWindow -PassThru -RedirectStandardOutput $outFile -RedirectStandardError $errFile
        $finished = $p.WaitForExit($TimeoutMs)
        if (-not $finished) {
            try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch { }
            return @{ ok = $false; exitCode = -1; output = "Timed out after $($TimeoutMs / 1000)s." }
        }
        $p.WaitForExit()
        $exitCode = if ($null -ne $p.ExitCode) { [int]$p.ExitCode } else { 0 }
        $stdout = if (Test-Path $outFile) { [System.IO.File]::ReadAllText($outFile, [System.Text.Encoding]::UTF8) } else { "" }
        $stderr = if (Test-Path $errFile) { [System.IO.File]::ReadAllText($errFile, [System.Text.Encoding]::UTF8) } else { "" }
        $combined = ($stdout + "`n" + $stderr).Trim()
        return @{
            ok       = ($exitCode -eq 0)
            exitCode = $exitCode
            output   = $combined
        }
    }
    finally {
        Remove-Item $outFile, $errFile -Force -ErrorAction SilentlyContinue
    }
}

function Get-ValidatedLmPort {
    param([string]$RawPort)
    $parsed = 0
    if ([int]::TryParse($RawPort, [ref]$parsed) -and $parsed -ge 1 -and $parsed -le 65535) {
        return $parsed
    }
    return 1234
}

function Send-BytesResponse {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [string]$ContentType,
        [byte[]]$Bytes
    )
    $Response.StatusCode = $StatusCode
    $Response.ContentType = $ContentType
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Response.OutputStream.Close()
}

function Send-TextResponse {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [string]$ContentType,
        [string]$Text
    )
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
    Send-BytesResponse -Response $Response -StatusCode $StatusCode -ContentType $ContentType -Bytes $bytes
}

function Send-JsonObject {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [object]$Data
    )
    $json = $Data | ConvertTo-Json -Depth 6 -Compress
    Send-TextResponse -Response $Response -StatusCode $StatusCode -ContentType "application/json; charset=utf-8" -Text $json
}

function Invoke-LmRequest {
    param(
        [string]$Url,
        [string]$Method = "GET",
        [string]$Body = $null,
        [int]$TimeoutMs = 2500
    )
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = $Method
    $req.Timeout = $TimeoutMs
    $req.ReadWriteTimeout = $TimeoutMs
    $req.Accept = "application/json"

    if ($Method -eq "POST" -and $null -ne $Body) {
        $req.ContentType = "application/json; charset=utf-8"
        $bodyBytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
        $req.ContentLength = $bodyBytes.Length
        $reqStream = $req.GetRequestStream()
        $reqStream.Write($bodyBytes, 0, $bodyBytes.Length)
        $reqStream.Close()
    }

    try {
        $resp = [System.Net.HttpWebResponse]$req.GetResponse()
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $respText = $reader.ReadToEnd()
        $reader.Close()
        $status = [int]$resp.StatusCode
        $resp.Close()
        return @{
            Ok     = $true
            Status = $status
            Body   = $respText
            Error  = ""
        }
    }
    catch [System.Net.WebException] {
        $ex = $_.Exception
        if ($null -ne $ex.Response) {
            $errResp = [System.Net.HttpWebResponse]$ex.Response
            $reader = New-Object System.IO.StreamReader($errResp.GetResponseStream(), [System.Text.Encoding]::UTF8)
            $errText = $reader.ReadToEnd()
            $reader.Close()
            $status = [int]$errResp.StatusCode
            $errResp.Close()
            return @{
                Ok     = $false
                Status = $status
                Body   = $errText
                Error  = $ex.Message
            }
        }
        return @{
            Ok     = $false
            Status = 503
            Body   = ""
            Error  = $ex.Message
        }
    }
}

# Clean up any previous Clanker Control Room server instance holding port 8765
$selfProc = Get-CimInstance Win32_Process -Filter "ProcessId=$PID" -ErrorAction SilentlyContinue
$parentPid = if ($selfProc) { $selfProc.ParentProcessId } else { 0 }
$oldProcs = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
        $_.ProcessId -ne $PID -and
        $_.ProcessId -ne $parentPid -and
        $_.CommandLine -like '*-File*Clanker_Control_Room*server.ps1*'
    }
if ($oldProcs) {
    foreach ($p in $oldProcs) {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 400
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($Prefix)

try {
    $listener.Start()
}
catch {
    Write-Host "ERROR: Could not start local server on $Prefix" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   CLANKER CONTROL ROOM // LOCAL SERVER ONLINE" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   UI Address : $Prefix" -ForegroundColor Green
Write-Host "   LM Proxy   : http://localhost:1234 (configurable in UI)" -ForegroundColor Yellow
Write-Host "   Press Ctrl+C or close this window to shut down." -ForegroundColor Gray
Write-Host "=====================================================" -ForegroundColor Cyan

if ($OpenBrowser) {
    Start-Process $Prefix
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        $path = $request.Url.AbsolutePath
        $method = $request.HttpMethod
        $lmPort = Get-ValidatedLmPort -RawPort $request.QueryString["lmPort"]
        $lmBase = "http://localhost:$lmPort"
        $statusCode = 200

        try {
            if ($method -eq "GET" -and ($path -eq "/" -or $path -eq "/index.html")) {
                $filePath = Join-Path $RootDir "index.html"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "text/html; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/style.css") {
                $filePath = Join-Path $RootDir "style.css"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "text/css; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/app.js") {
                $filePath = Join-Path $RootDir "app.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/jeopardy.js") {
                $filePath = Join-Path $RootDir "jeopardy.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/swarm.js") {
                $filePath = Join-Path $RootDir "swarm.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/qalab.js") {
                $filePath = Join-Path $RootDir "qalab.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/mafia.js") {
                $filePath = Join-Path $RootDir "mafia.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/court.js") {
                $filePath = Join-Path $RootDir "court.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/writers.js") {
                $filePath = Join-Path $RootDir "writers.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/balance.js") {
                $filePath = Join-Path $RootDir "balance.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/pong.js") {
                $filePath = Join-Path $RootDir "pong.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/studio.js") {
                $filePath = Join-Path $RootDir "studio.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/novelty.js") {
                $filePath = Join-Path $RootDir "novelty.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/hype.js") {
                $filePath = Join-Path $RootDir "hype.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/shrink.js") {
                $filePath = Join-Path $RootDir "shrink.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/story.js") {
                $filePath = Join-Path $RootDir "story.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "GET" -and $path -eq "/thinktank.js") {
                $filePath = Join-Path $RootDir "thinktank.js"
                $bytes = [System.IO.File]::ReadAllBytes($filePath)
                Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/javascript; charset=utf-8" -Bytes $bytes
            }
            elseif ($method -eq "POST" -and $path -eq "/api/tool") {
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $reqBody = $reader.ReadToEnd()
                $reader.Close()
                $reqObj = $reqBody | ConvertFrom-Json
                $toolName = [string]$reqObj.tool
                $toolArgs = $reqObj.args

                if ($toolName -eq "list_game_data") {
                    $dataDir = Join-Path $GameDir "data"
                    if (-not (Test-Path $dataDir)) {
                        $statusCode = 404
                        Send-JsonObject -Response $response -StatusCode 404 -Data @{ ok = $false; error = "Game data folder not found" }
                    }
                    else {
                        $files = @(Get-ChildItem -Path $dataDir -Filter "*.json" -File | Sort-Object Name | ForEach-Object { $_.Name })
                        Send-JsonObject -Response $response -StatusCode 200 -Data @{ ok = $true; files = $files }
                    }
                }
                elseif ($toolName -eq "read_game_data") {
                    $fileName = if ($toolArgs -and $toolArgs.file) { [string]$toolArgs.file } else { "" }
                    if ($fileName -notmatch '^[a-zA-Z0-9_-]+\.json$') {
                        $statusCode = 400
                        Send-JsonObject -Response $response -StatusCode 400 -Data @{ ok = $false; error = "Invalid file name. Must be a plain .json filename inside data/." }
                    }
                    else {
                        $targetPath = Join-Path (Join-Path $GameDir "data") $fileName
                        if (-not (Test-Path $targetPath)) {
                            $statusCode = 404
                            Send-JsonObject -Response $response -StatusCode 404 -Data @{ ok = $false; error = "File not found: $fileName" }
                        }
                        else {
                            $raw = [System.IO.File]::ReadAllText($targetPath, [System.Text.Encoding]::UTF8)
                            $truncated = $false
                            if ($raw.Length -gt 26000) {
                                $raw = $raw.Substring(0, 26000)
                                $truncated = $true
                            }
                            Send-JsonObject -Response $response -StatusCode 200 -Data @{ ok = $true; file = $fileName; content = $raw; truncated = $truncated }
                        }
                    }
                }
                elseif ($toolName -eq "run_godot_tests") {
                    $res = Invoke-GodotCapture -ArgList @("--headless", "--path", $GameDir, "--script", "res://tests/run_tests.gd") -TimeoutMs 300000
                    Send-JsonObject -Response $response -StatusCode 200 -Data $res
                }
                elseif ($toolName -eq "run_smoke_test") {
                    $sec = 10
                    if ($toolArgs -and $null -ne $toolArgs.seconds) {
                        $parsedSec = 10
                        if ([int]::TryParse([string]$toolArgs.seconds, [ref]$parsedSec)) {
                            $sec = [Math]::Max(5, [Math]::Min(30, $parsedSec))
                        }
                    }
                    $frames = $sec * 60
                    $res = Invoke-GodotCapture -ArgList @("--headless", "--path", $GameDir, "--fixed-fps", "60", "--quit-after", "$frames") -TimeoutMs 120000
                    $res["seconds"] = $sec
                    Send-JsonObject -Response $response -StatusCode 200 -Data $res
                }
                elseif ($toolName -eq "launch_game_window") {
                    if (-not (Test-Path $GodotExe)) {
                        $statusCode = 404
                        Send-JsonObject -Response $response -StatusCode 404 -Data @{ ok = $false; error = "Godot executable not found" }
                    }
                    else {
                        Start-Process -FilePath $GodotExe -ArgumentList "--path `"$GameDir`"" | Out-Null
                        Send-JsonObject -Response $response -StatusCode 200 -Data @{ ok = $true; message = "Launched Citizens Arena 2.5D window!" }
                    }
                }
                else {
                    $statusCode = 400
                    Send-JsonObject -Response $response -StatusCode 400 -Data @{ ok = $false; error = "Unknown tool: $toolName" }
                }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/preload") {
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $reqBody = $reader.ReadToEnd()
                $reader.Close()
                $reqObj = $reqBody | ConvertFrom-Json

                $rawModels = @()
                if ($null -ne $reqObj.models) {
                    $rawModels = @($reqObj.models | ForEach-Object { [string]$_ } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -Unique)
                }

                foreach ($m in $rawModels) {
                    if ($m -notmatch '^[a-zA-Z0-9._:/-]+$') {
                        $statusCode = 400
                        Send-JsonObject -Response $response -StatusCode 400 -Data @{ ok = $false; error = "Invalid model id: $m" }
                        $rawModels = $null
                        break
                    }
                }

                if ($null -ne $rawModels) {
                    if ($rawModels.Count -eq 0) {
                        Send-JsonObject -Response $response -StatusCode 200 -Data @{ ok = $true; loaded = @(); alreadyLoaded = @(); error = "" }
                    }
                    else {
                        $ctxLen = 8192
                        if ($null -ne $reqObj.contextLength) {
                            $pCtx = 8192
                            if ([int]::TryParse([string]$reqObj.contextLength, [ref]$pCtx) -and $pCtx -ge 512 -and $pCtx -le 131072) {
                                $ctxLen = $pCtx
                            }
                        }
                        $par = 4
                        if ($null -ne $reqObj.parallel) {
                            $pPar = 4
                            if ([int]::TryParse([string]$reqObj.parallel, [ref]$pPar) -and $pPar -ge 1 -and $pPar -le 16) {
                                $par = $pPar
                            }
                        }

                        if ($reqObj.unloadOthers -eq $true) {
                            [void](Invoke-LmsCapture -ArgList @("unload", "--all") -TimeoutMs 20000)
                        }

                        $loadedSet = @()
                        $psRes = Invoke-LmsCapture -ArgList @("ps", "--json") -TimeoutMs 15000
                        if ($psRes.Ok -and -not [string]::IsNullOrWhiteSpace($psRes.output)) {
                            try {
                                $psItems = $psRes.output | ConvertFrom-Json
                                foreach ($item in @($psItems)) {
                                    if ($item.identifier) { $loadedSet += [string]$item.identifier }
                                    if ($item.modelKey) { $loadedSet += [string]$item.modelKey }
                                    if ($item.id) { $loadedSet += [string]$item.id }
                                }
                            }
                            catch { }
                        }

                        $already = @()
                        $newlyLoaded = @()
                        $failedModel = ""
                        $errMsg = ""
                        $isOom = $false

                        foreach ($m in $rawModels) {
                            if ($loadedSet -contains $m) {
                                $already += $m
                                continue
                            }
                            $loadRes = Invoke-LmsCapture -ArgList @("load", $m, "-y", "-c", "$ctxLen", "--parallel", "$par") -TimeoutMs 90000
                            $oomHit = ($loadRes.output -match 'out of memory|insufficient|VRAM|CUDA|not enough|failed to load|memory')
                            if (-not $loadRes.Ok -or $oomHit) {
                                $failedModel = $m
                                $isOom = $oomHit
                                $errMsg = if (-not [string]::IsNullOrWhiteSpace($loadRes.output)) {
                                    $lines = @($loadRes.output -split "`r?`n" | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
                                    $take = [Math]::Min($lines.Count, 4)
                                    ($lines[($lines.Count - $take)..($lines.Count - 1)] -join " | ")
                                } else {
                                    "lms load exited with code $($loadRes.exitCode)"
                                }
                                break
                            }
                            $newlyLoaded += $m
                        }

                        Send-JsonObject -Response $response -StatusCode 200 -Data @{
                            ok            = ([string]::IsNullOrEmpty($failedModel))
                            oom           = $isOom
                            failedModel   = $failedModel
                            loaded        = @($newlyLoaded)
                            alreadyLoaded = @($already)
                            error         = $errMsg
                        }
                    }
                }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/unload") {
                $uRes = Invoke-LmsCapture -ArgList @("unload", "--all") -TimeoutMs 25000
                Send-JsonObject -Response $response -StatusCode 200 -Data @{
                    ok      = $uRes.Ok
                    message = if ($uRes.Ok) { "Unloaded all models from VRAM." } else { $uRes.output }
                }
            }
            elseif ($method -eq "GET" -and $path -eq "/api/autosave") {
                $slot = Get-ValidatedSaveSlot -RawSlot $request.QueryString["slot"]
                $savePath = Join-Path $SavesDir "autosave_$slot.json"
                if (Test-Path $savePath) {
                    $bytes = [System.IO.File]::ReadAllBytes($savePath)
                    Send-BytesResponse -Response $response -StatusCode 200 -ContentType "application/json; charset=utf-8" -Bytes $bytes
                }
                else {
                    Send-JsonObject -Response $response -StatusCode 200 -Data @{ exists = $false; slot = $slot }
                }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/autosave") {
                $slot = Get-ValidatedSaveSlot -RawSlot $request.QueryString["slot"]
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $body = $reader.ReadToEnd()
                $reader.Close()
                $tmpPath = Join-Path $SavesDir "autosave_$slot.tmp"
                $savePath = Join-Path $SavesDir "autosave_$slot.json"
                [System.IO.File]::WriteAllText($tmpPath, $body, [System.Text.Encoding]::UTF8)
                Move-Item -Path $tmpPath -Destination $savePath -Force
                Send-JsonObject -Response $response -StatusCode 200 -Data @{ saved = $true; slot = $slot }
            }
            elseif ($method -eq "GET" -and $path -eq "/api/ping") {
                $lmRes = Invoke-LmRequest -Url "$lmBase/v1/models" -Method "GET" -TimeoutMs 2500
                $modelIds = @()
                $loadedIds = @()
                $lmOnline = $false
                $errMsg = ""

                if ($lmRes.Ok -and -not [string]::IsNullOrWhiteSpace($lmRes.Body)) {
                    $lmOnline = $true
                    try {
                        $parsed = $lmRes.Body | ConvertFrom-Json
                        if ($null -ne $parsed.data) {
                            $modelIds = @($parsed.data | ForEach-Object { [string]$_.id } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
                        }
                    }
                    catch {
                        $errMsg = "Connected to LM Studio, but failed to parse /v1/models JSON."
                    }

                    # Also check /api/v0/models to detect which models are currently loaded in VRAM
                    $v0Res = Invoke-LmRequest -Url "$lmBase/api/v0/models" -Method "GET" -TimeoutMs 2000
                    if ($v0Res.Ok -and -not [string]::IsNullOrWhiteSpace($v0Res.Body)) {
                        try {
                            $v0Parsed = $v0Res.Body | ConvertFrom-Json
                            if ($null -ne $v0Parsed.data) {
                                $loadedIds = @($v0Parsed.data | Where-Object { $_.state -eq "loaded" } | ForEach-Object { [string]$_.id } | Where-Object { -not [string]::IsNullOrWhiteSpace($_) })
                            }
                        }
                        catch { }
                    }
                    if ($loadedIds.Count -gt 0) {
                        $notLoaded = @($modelIds | Where-Object { $loadedIds -notcontains $_ })
                        $modelIds = @($loadedIds + $notLoaded)
                    }
                }
                else {
                    $errMsg = if (-not [string]::IsNullOrWhiteSpace($lmRes.Error)) { $lmRes.Error } else { "LM Studio returned status $($lmRes.Status)" }
                }

                # Build JSON manually for arrays so PowerShell 5.1 never unwraps 0- or 1-item arrays
                $escapedModels = @($modelIds | ForEach-Object { '"' + ($_ -replace '\\', '\\' -replace '"', '\"') + '"' })
                $modelsJson = "[" + ($escapedModels -join ",") + "]"
                $escapedLoaded = @($loadedIds | ForEach-Object { '"' + ($_ -replace '\\', '\\' -replace '"', '\"') + '"' })
                $loadedJson = "[" + ($escapedLoaded -join ",") + "]"
                $lmOnlineJson = if ($lmOnline) { "true" } else { "false" }
                $escapedUrl = $lmBase -replace '\\', '\\' -replace '"', '\"'
                $escapedErr = $errMsg -replace '\\', '\\' -replace '"', '\"' -replace "`r", "" -replace "`n", " "
                $payload = "{`"server`":true,`"lmStudio`":$lmOnlineJson,`"lmUrl`":`"$escapedUrl`",`"models`":$modelsJson,`"loadedModels`":$loadedJson,`"error`":`"$escapedErr`"}"
                Send-TextResponse -Response $response -StatusCode 200 -ContentType "application/json; charset=utf-8" -Text $payload
            }
            elseif ($method -eq "GET" -and $path -eq "/api/models") {
                $lmRes = Invoke-LmRequest -Url "$lmBase/v1/models" -Method "GET" -TimeoutMs 2500
                if ($lmRes.Ok) {
                    Send-TextResponse -Response $response -StatusCode $lmRes.Status -ContentType "application/json; charset=utf-8" -Text $lmRes.Body
                }
                else {
                    $statusCode = if ($lmRes.Status -ge 400) { $lmRes.Status } else { 503 }
                    if (-not [string]::IsNullOrWhiteSpace($lmRes.Body)) {
                        Send-TextResponse -Response $response -StatusCode $statusCode -ContentType "application/json; charset=utf-8" -Text $lmRes.Body
                    }
                    else {
                        Send-JsonObject -Response $response -StatusCode $statusCode -Data @{
                            error = "Cannot reach LM Studio at $lmBase. Make sure Local Server is started."
                        }
                    }
                }
            }
            elseif ($method -eq "POST" -and $path -eq "/api/chat") {
                $reader = New-Object System.IO.StreamReader($request.InputStream, [System.Text.Encoding]::UTF8)
                $reqBody = $reader.ReadToEnd()
                $reader.Close()

                $lmRes = Invoke-LmRequest -Url "$lmBase/v1/chat/completions" -Method "POST" -Body $reqBody -TimeoutMs 600000
                if ($lmRes.Ok) {
                    $statusCode = $lmRes.Status
                    Send-TextResponse -Response $response -StatusCode $statusCode -ContentType "application/json; charset=utf-8" -Text $lmRes.Body
                }
                else {
                    $statusCode = if ($lmRes.Status -ge 400) { $lmRes.Status } else { 503 }
                    if (-not [string]::IsNullOrWhiteSpace($lmRes.Body)) {
                        Send-TextResponse -Response $response -StatusCode $statusCode -ContentType "application/json; charset=utf-8" -Text $lmRes.Body
                    }
                    else {
                        Send-JsonObject -Response $response -StatusCode $statusCode -Data @{
                            error = "Cannot reach LM Studio at $lmBase. Make sure Local Server is started."
                        }
                    }
                }
            }
            else {
                $statusCode = 404
                Send-JsonObject -Response $response -StatusCode 404 -Data @{ error = "Not Found: $path" }
            }
        }
        catch {
            $statusCode = 500
            try {
                Send-JsonObject -Response $response -StatusCode 500 -Data @{ error = $_.Exception.Message }
            }
            catch { }
        }

        $ts = Get-Date -Format "HH:mm:ss"
        Write-Host "[$ts] $method $path -> $statusCode" -ForegroundColor DarkGray
    }
}
finally {
    if ($listener.IsListening) {
        $listener.Stop()
    }
    $listener.Close()
}
