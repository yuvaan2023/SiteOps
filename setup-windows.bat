@echo off
:: ═══════════════════════════════════════════════════════════════
:: SiteOps — Windows Setup Script
:: Run this AFTER you have your keys from the 4 services
:: Double-click this file to run it
:: ═══════════════════════════════════════════════════════════════

title SiteOps Setup

echo.
echo  ╔══════════════════════════════════════════════════════╗
echo  ║           SiteOps — Windows Setup                   ║
echo  ╚══════════════════════════════════════════════════════╝
echo.

:: Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Node.js not installed.
  echo  Go to nodejs.org and install the LTS version first.
  echo  Then run this script again.
  pause
  exit /b 1
)
echo [OK] Node.js found

:: Check Git
git --version >nul 2>&1
if %errorlevel% neq 0 (
  echo [ERROR] Git not installed.
  echo  Go to git-scm.com/downloads and install first.
  echo  Then run this script again.
  pause
  exit /b 1
)
echo [OK] Git found

:: Install Vercel CLI
echo.
echo Installing Vercel CLI...
npm install -g vercel
echo [OK] Vercel CLI installed

echo.
echo ═══════════════════════════════════════════════════════
echo  Open each service below, get your keys, then come back
echo  and paste them in when prompted.
echo.
echo   1. supabase.com     → Settings → API
echo   2. resend.com       → API Keys
echo   3. console.anthropic.com → API Keys
echo   4. lemonsqueezy.com → Settings → API
echo ═══════════════════════════════════════════════════════
echo.
pause

echo.
echo ── SUPABASE ──────────────────────────────────────────
set /p SUPABASE_URL=  Supabase Project URL (https://xxx.supabase.co): 
set /p SUPABASE_ANON=  Supabase anon public key (eyJ...): 
set /p SUPABASE_SERVICE=  Supabase service_role key (eyJ...): 

echo.
echo ── ANTHROPIC ─────────────────────────────────────────
set /p ANTHROPIC_KEY=  Anthropic API key (sk-ant-...): 

echo.
echo ── RESEND ────────────────────────────────────────────
set /p RESEND_KEY=  Resend API key (re_...): 
set /p RESEND_FROM=  From email (press Enter for onboarding@resend.dev): 
if "%RESEND_FROM%"=="" set RESEND_FROM=onboarding@resend.dev

echo.
echo ── LEMON SQUEEZY ─────────────────────────────────────
set /p LS_KEY=  Lemon Squeezy API key: 
set /p LS_STORE=  Store ID (number): 
set /p LS_STARTER=  Starter Variant ID: 
set /p LS_PRO=  Pro Variant ID: 
set /p LS_WEBHOOK=  Webhook signing secret: 

echo.
echo ── GITHUB ────────────────────────────────────────────
set /p GH_USER=  Your GitHub username: 
set /p GH_TOKEN=  GitHub Personal Access Token: 

:: Write .env.local
echo.
echo Writing .env.local...
(
  echo NEXT_PUBLIC_SUPABASE_URL=%SUPABASE_URL%
  echo NEXT_PUBLIC_SUPABASE_ANON_KEY=%SUPABASE_ANON%
  echo SUPABASE_SERVICE_ROLE_KEY=%SUPABASE_SERVICE%
  echo.
  echo ANTHROPIC_API_KEY=%ANTHROPIC_KEY%
  echo.
  echo RESEND_API_KEY=%RESEND_KEY%
  echo RESEND_FROM_EMAIL=%RESEND_FROM%
  echo.
  echo LEMONSQUEEZY_API_KEY=%LS_KEY%
  echo LEMONSQUEEZY_STORE_ID=%LS_STORE%
  echo LEMONSQUEEZY_WEBHOOK_SECRET=%LS_WEBHOOK%
  echo NEXT_PUBLIC_LEMONSQUEEZY_STARTER_VARIANT_ID=%LS_STARTER%
  echo NEXT_PUBLIC_LEMONSQUEEZY_PRO_VARIANT_ID=%LS_PRO%
  echo.
  echo NEXT_PUBLIC_APP_URL=http://localhost:3000
) > .env.local
echo [OK] .env.local created

:: Install packages
echo.
echo Installing npm packages (takes about 1 minute)...
npm install
echo [OK] Packages installed

:: Push to GitHub
echo.
echo Pushing to GitHub...
git init
git add .
git commit -m "SiteOps v1 — initial build"
git branch -M main
git remote add origin https://%GH_USER%:%GH_TOKEN%@github.com/%GH_USER%/siteops.git
git push -u origin main
echo [OK] Pushed to GitHub — check github.com/%GH_USER%/siteops

:: Vercel deploy
echo.
echo ═══════════════════════════════════════════════════════
echo  Now deploying to Vercel.
echo  A browser window will open — log in with GitHub.
echo ═══════════════════════════════════════════════════════
echo.
pause

vercel login
vercel --yes ^
  --env NEXT_PUBLIC_SUPABASE_URL="%SUPABASE_URL%" ^
  --env NEXT_PUBLIC_SUPABASE_ANON_KEY="%SUPABASE_ANON%" ^
  --env SUPABASE_SERVICE_ROLE_KEY="%SUPABASE_SERVICE%" ^
  --env ANTHROPIC_API_KEY="%ANTHROPIC_KEY%" ^
  --env RESEND_API_KEY="%RESEND_KEY%" ^
  --env RESEND_FROM_EMAIL="%RESEND_FROM%" ^
  --env LEMONSQUEEZY_API_KEY="%LS_KEY%" ^
  --env LEMONSQUEEZY_STORE_ID="%LS_STORE%" ^
  --env LEMONSQUEEZY_WEBHOOK_SECRET="%LS_WEBHOOK%" ^
  --env NEXT_PUBLIC_LEMONSQUEEZY_STARTER_VARIANT_ID="%LS_STARTER%" ^
  --env NEXT_PUBLIC_LEMONSQUEEZY_PRO_VARIANT_ID="%LS_PRO%" ^
  --env NEXT_PUBLIC_APP_URL="https://siteops.vercel.app"

vercel --prod --yes

echo.
echo ╔══════════════════════════════════════════════════════╗
echo ║               SETUP COMPLETE                        ║
echo ╚══════════════════════════════════════════════════════╝
echo.
echo  Still to do (5 minutes):
echo.
echo  1. SUPABASE DATABASE:
echo     Go to your Supabase project SQL Editor
echo     Paste contents of supabase\migrations\001_initial_schema.sql
echo     Click Run
echo.
echo  2. LEMON SQUEEZY WEBHOOK:
echo     Go to lemonsqueezy.com - Settings - Webhooks
echo     Set URL to: https://YOUR-VERCEL-URL/api/webhooks/lemonsqueezy
echo.
echo  3. TEST: Open your Vercel URL - click Start free trial
echo.
pause
