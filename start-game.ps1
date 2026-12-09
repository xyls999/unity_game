$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  沉渊回响 · Echoes of the Deep" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan

if (-not (Test-Path "node_modules")) {
  Write-Host "[1/3] 首次运行，正在安装依赖……" -ForegroundColor Gray
  npm install
}

Write-Host "[2/3] 编译共享协议与权威服务端……" -ForegroundColor Gray
npm run build:server

# Clean up any leftover processes holding 2567 or 5173 from a previous session
foreach ($port in @(2567, 5173)) {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
  }
}

$lanIps = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notmatch '^127\.|^169\.254\.' } |
  Select-Object -ExpandProperty IPAddress

Write-Host "[3/3] 启动服务端 (0.0.0.0:2567) 与前端 (0.0.0.0:5173)……" -ForegroundColor Green
Write-Host "本机访问: http://localhost:5173" -ForegroundColor Yellow
foreach ($ip in $lanIps) {
  Write-Host ("局域网联机 (双人合作): http://{0}:5173" -f $ip) -ForegroundColor Cyan
}
Write-Host "按 Ctrl+C 关闭双端进程" -ForegroundColor DarkGray

$serverProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run", "start:server" -WorkingDirectory $root -NoNewWindow -PassThru
try {
  npm run dev:client
} finally {
  if ($serverProc -and -not $serverProc.HasExited) {
    cmd /c "taskkill /PID $($serverProc.Id) /T /F >nul 2>&1"
  }
}
