param (
    [Parameter(Mandatory=$true)]
    [ValidateSet("start", "status", "stop", "restart")]
    [string]$Action
)

$services = @(
    @{ Name = "identity-service"; Port = 8081 },
    @{ Name = "listing-service"; Port = 8082 },
    @{ Name = "interaction-service"; Port = 8083 },
    @{ Name = "transaction-service"; Port = 8084 },
    @{ Name = "moderation-service"; Port = 8085 },
    @{ Name = "billing-service"; Port = 8086 },
    @{ Name = "api-gateway"; Port = 8080 }
)

$logsDir = Join-Path $PSScriptRoot "..\logs"
if (-not (Test-Path $logsDir)) {
    New-Item -ItemType Directory -Path $logsDir -Force | Out-Null
}
$pidsFile = Join-Path $logsDir "pids.json"

function Stop-AllServices {
    Write-Host "Stopping all services..."
    if (Test-Path $pidsFile) {
        $savedPids = Get-Content $pidsFile | ConvertFrom-Json
        foreach ($item in $savedPids) {
            try {
                Stop-Process -Id $item.CmdPid -Force -ErrorAction SilentlyContinue
                Write-Host "Killed CMD process for $($item.Service) (PID: $($item.CmdPid))"
            } catch {}
        }
        Remove-Item $pidsFile -Force -ErrorAction SilentlyContinue
    }

    # Clean up by listening ports 8080-8086
    foreach ($svc in $services) {
        $port = $svc.Port
        $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        foreach ($conn in $conns) {
            try {
                Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
                Write-Host "Cleaned up port $port (PID: $($conn.OwningProcess))"
            } catch {}
        }
    }
}

function Start-AllServices {
    Stop-AllServices
    Start-Sleep -Seconds 2

    $envPath = Join-Path $PSScriptRoot "..\.env"
    if (Test-Path -LiteralPath $envPath) {
        Get-Content -LiteralPath $envPath | ForEach-Object {
            if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
                $key = $Matches[1]
                $value = $Matches[2].Trim()
                if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
                    $value = $value.Substring(1, $value.Length - 2)
                }
                [Environment]::SetEnvironmentVariable($key, $value, 'Process')
            }
        }
    }

    $pidList = @()

    foreach ($svc in $services) {
        $name = $svc.Name
        $port = $svc.Port
        $execJarRel = Join-Path $PSScriptRoot "..\$name\target\$name-1.0.0-SNAPSHOT-exec.jar"
        $jarRel = Join-Path $PSScriptRoot "..\$name\target\$name-1.0.0-SNAPSHOT.jar"
        $resolvedJar = if (Test-Path ([System.IO.Path]::GetFullPath($execJarRel))) {
            [System.IO.Path]::GetFullPath($execJarRel)
        } else {
            [System.IO.Path]::GetFullPath($jarRel)
        }
        $logFile = Join-Path $logsDir "$name.log"
        $resolvedLog = [System.IO.Path]::GetFullPath($logFile)

        if (-not (Test-Path $resolvedJar)) {
            Write-Host "JAR not found: $resolvedJar. Compiling and packaging service with Maven..."
            $moduleDir = Join-Path $PSScriptRoot "..\"
            & mvn package -pl $name -DskipTests
            if (-not (Test-Path $resolvedJar)) {
                Write-Warning "Failed to build $name. Skipping..."
                continue
            }
        }

        # Khoi dong an toan bang Start-Process (hoat dong 100% tren moi he dieu hanh Windows, khong bi chan WMI)
        try {
            $argList = @(
                "/c",
                "java",
                "-Xms128m",
                "-Xmx256m",
                "-jar",
                "`"$resolvedJar`"",
                ">",
                "`"$resolvedLog`"",
                "2>&1"
            )
            $p = Start-Process -FilePath "cmd.exe" -ArgumentList $argList -WindowStyle Hidden -PassThru
            Write-Host "Started $name on port $port (PID: $($p.Id))"
            $pidList += [PSCustomObject]@{ Service = $name; Port = $port; CmdPid = $p.Id }
        } catch {
            Write-Error "Failed to launch $($name): $($_.Exception.Message)"
        }
    }

    $pidList | ConvertTo-Json | Set-Content $pidsFile
}

function Check-Status {
    Write-Host "`nActuator Health Status Summary:"
    Write-Host "================================"
    $allUp = $true
    $report = @()
    foreach ($svc in $services) {
        $name = $svc.Name
        $port = $svc.Port
        $url = "http://localhost:$port/actuator/health"
        $statusStr = "DOWN"
        try {
            $resp = Invoke-RestMethod -Uri $url -TimeoutSec 3 -ErrorAction Stop
            $statusStr = $resp.status
            if ($statusStr -ne "UP") {
                $allUp = $false
            }
        } catch {
            $statusStr = "NOT_REACHABLE"
            $allUp = $false
        }
        $report += [PSCustomObject]@{
            Service = $name
            Port = $port
            Status = $statusStr
        }
    }
    $report | Format-Table -AutoSize
    return $allUp
}

switch ($Action) {
    "start" {
        Start-AllServices
    }
    "stop" {
        Stop-AllServices
    }
    "status" {
        Check-Status
    }
    "restart" {
        Start-AllServices
    }
}
