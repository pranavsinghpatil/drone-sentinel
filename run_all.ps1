# AEGIS // Unified Platform Launch Script (Windows)

Write-Host "🚀 Launching AEGIS Drone Security AI..." -ForegroundColor Cyan

# 1. Kill any existing instances
Write-Host "• Clearing existing processes..." -ForegroundColor Gray
try { Stop-Process -Name "uvicorn" -ErrorAction SilentlyContinue } catch {}
try { Stop-Process -Name "node" -ErrorAction SilentlyContinue } catch {}

# 2. Check for .env
if (-not (Test-Path ".env")) {
    Write-Host "⚠ .env not found. Copying .env.example..." -ForegroundColor Yellow
    Copy-Item ".env.example" ".env"
}

# 3. Start Backend in a background process
Write-Host "• Initializing Backend Services (Uvicorn)..." -ForegroundColor Green
Start-Process uvicorn -ArgumentList "src.api:app --reload --port 8000" -WindowStyle Minimized

# 4. Start Frontend
Write-Host "• Deploying Tactical Frontend (Vite)..." -ForegroundColor Green
Set-Location frontend
Start-Process npm -ArgumentList "run dev" -WindowStyle Minimized

Write-Host "──────────────────────────────────────────" -ForegroundColor White
Write-Host "✅ PLATFORM DEPLOYED SUCCESSFULLY" -ForegroundColor Green
Write-Host "• Backend: http://localhost:8000" -ForegroundColor Gray
Write-Host "• Dashboard: http://localhost:5173" -ForegroundColor Cyan
Write-Host "──────────────────────────────────────────" -ForegroundColor White
Write-Host "Press any key to terminate all services..." -ForegroundColor White

$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

Write-Host "🛑 Shutting down system..." -ForegroundColor Red
Stop-Process -Name "uvicorn" -ErrorAction SilentlyContinue
Stop-Process -Name "node" -ErrorAction SilentlyContinue
Write-Host "Done." -ForegroundColor Gray
