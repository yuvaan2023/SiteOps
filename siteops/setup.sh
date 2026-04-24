#!/bin/bash
# ═══════════════════════════════════════════════════════════════
# SiteOps — One-Click Setup Script
# Run this AFTER you have your keys from the 4 services
# Usage: bash setup.sh
# ═══════════════════════════════════════════════════════════════

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║           SiteOps — Automated Setup                 ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════╝${NC}"
echo ""

# ── Check prerequisites ────────────────────────────────────────
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v node &> /dev/null; then
  echo -e "${RED}❌ Node.js not installed. Go to nodejs.org and install LTS version first.${NC}"
  exit 1
fi

if ! command -v git &> /dev/null; then
  echo -e "${RED}❌ Git not installed. Go to git-scm.com/downloads and install first.${NC}"
  exit 1
fi

echo -e "${GREEN}✅ Node.js $(node --version) found${NC}"
echo -e "${GREEN}✅ Git $(git --version | cut -d' ' -f3) found${NC}"

# ── Install Vercel CLI ─────────────────────────────────────────
echo ""
echo -e "${YELLOW}Installing Vercel CLI...${NC}"
npm install -g vercel 2>/dev/null
echo -e "${GREEN}✅ Vercel CLI installed${NC}"

# ── Collect keys ──────────────────────────────────────────────
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo -e "${BLUE}  I need your API keys. Open each service listed below,${NC}"
echo -e "${BLUE}  copy your keys, and paste them when prompted.${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════${NC}"
echo ""
echo "  1. supabase.com     → Settings → API"
echo "  2. resend.com       → API Keys"
echo "  3. console.anthropic.com → API Keys"
echo "  4. lemonsqueezy.com → Settings → API"
echo ""
read -p "Press Enter when you have all keys ready..."

echo ""
echo -e "${YELLOW}── SUPABASE ──────────────────────────────────────────${NC}"
read -p "  Supabase Project URL (https://xxx.supabase.co): " SUPABASE_URL
read -p "  Supabase anon public key (eyJ...): " SUPABASE_ANON_KEY
read -sp "  Supabase service_role key (eyJ...): " SUPABASE_SERVICE_KEY
echo ""

echo ""
echo -e "${YELLOW}── ANTHROPIC ─────────────────────────────────────────${NC}"
read -sp "  Anthropic API key (sk-ant-...): " ANTHROPIC_KEY
echo ""

echo ""
echo -e "${YELLOW}── RESEND ────────────────────────────────────────────${NC}"
read -sp "  Resend API key (re_...): " RESEND_KEY
echo ""
read -p "  Your from email (press Enter to use onboarding@resend.dev): " RESEND_FROM
RESEND_FROM=${RESEND_FROM:-"onboarding@resend.dev"}

echo ""
echo -e "${YELLOW}── LEMON SQUEEZY ─────────────────────────────────────${NC}"
read -sp "  Lemon Squeezy API key: " LS_KEY
echo ""
read -p "  Store ID (number): " LS_STORE
read -p "  Starter plan Variant ID (number): " LS_STARTER_ID
read -p "  Pro plan Variant ID (number): " LS_PRO_ID
read -sp "  Webhook signing secret: " LS_WEBHOOK_SECRET
echo ""

echo ""
echo -e "${YELLOW}── GITHUB ────────────────────────────────────────────${NC}"
read -p "  Your GitHub username: " GITHUB_USERNAME
read -sp "  GitHub Personal Access Token: " GITHUB_TOKEN
echo ""

# ── Write .env.local ──────────────────────────────────────────
echo ""
echo -e "${YELLOW}Writing .env.local...${NC}"

cat > .env.local << EOF
NEXT_PUBLIC_SUPABASE_URL=${SUPABASE_URL}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${SUPABASE_ANON_KEY}
SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_KEY}

ANTHROPIC_API_KEY=${ANTHROPIC_KEY}

RESEND_API_KEY=${RESEND_KEY}
RESEND_FROM_EMAIL=${RESEND_FROM}

LEMONSQUEEZY_API_KEY=${LS_KEY}
LEMONSQUEEZY_STORE_ID=${LS_STORE}
LEMONSQUEEZY_WEBHOOK_SECRET=${LS_WEBHOOK_SECRET}
NEXT_PUBLIC_LEMONSQUEEZY_STARTER_VARIANT_ID=${LS_STARTER_ID}
NEXT_PUBLIC_LEMONSQUEEZY_PRO_VARIANT_ID=${LS_PRO_ID}

NEXT_PUBLIC_APP_URL=http://localhost:3000
EOF

echo -e "${GREEN}✅ .env.local created${NC}"

# ── Install npm packages ───────────────────────────────────────
echo ""
echo -e "${YELLOW}Installing packages (this takes ~1 minute)...${NC}"
npm install
echo -e "${GREEN}✅ Packages installed${NC}"

# ── Push to GitHub ─────────────────────────────────────────────
echo ""
echo -e "${YELLOW}Pushing to GitHub...${NC}"

# Configure git credentials
git config --global credential.helper store
echo "https://${GITHUB_USERNAME}:${GITHUB_TOKEN}@github.com" > ~/.git-credentials

# Create repo via GitHub API
echo -e "${YELLOW}Creating GitHub repository...${NC}"
HTTP_STATUS=$(curl -s -o /tmp/gh_response.json -w "%{http_code}" \
  -X POST \
  -H "Authorization: token ${GITHUB_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"siteops\",\"private\":true,\"description\":\"SiteOps — Trade Contractor Business System\"}" \
  "https://api.github.com/user/repos")

if [ "$HTTP_STATUS" = "201" ]; then
  echo -e "${GREEN}✅ GitHub repository created: github.com/${GITHUB_USERNAME}/siteops${NC}"
elif [ "$HTTP_STATUS" = "422" ]; then
  echo -e "${YELLOW}ℹ️  Repository already exists — using existing repo${NC}"
else
  echo -e "${RED}⚠️  GitHub API returned $HTTP_STATUS — check your token has 'repo' permission${NC}"
fi

# Init and push
if [ ! -d ".git" ]; then
  git init
  git add .
  git commit -m "SiteOps v1 — initial build"
  git branch -M main
  git remote add origin "https://${GITHUB_USERNAME}:${GITHUB_TOKEN}@github.com/${GITHUB_USERNAME}/siteops.git"
else
  git add .
  git commit -m "SiteOps v1 — initial build" 2>/dev/null || echo "Nothing new to commit"
  git remote set-url origin "https://${GITHUB_USERNAME}:${GITHUB_TOKEN}@github.com/${GITHUB_USERNAME}/siteops.git" 2>/dev/null || \
  git remote add origin "https://${GITHUB_USERNAME}:${GITHUB_TOKEN}@github.com/${GITHUB_USERNAME}/siteops.git"
fi

git push -u origin main
echo -e "${GREEN}✅ Code pushed to GitHub${NC}"

# ── Deploy to Vercel ───────────────────────────────────────────
echo ""
echo -e "${YELLOW}Deploying to Vercel...${NC}"
echo -e "${YELLOW}A browser window will open — log in with GitHub when prompted.${NC}"
echo ""
read -p "Press Enter to start Vercel login..."

# Login to Vercel
vercel login

# Deploy with all env vars
echo ""
echo -e "${YELLOW}Deploying (this takes 2-3 minutes)...${NC}"

VERCEL_OUTPUT=$(vercel --yes \
  -e NEXT_PUBLIC_SUPABASE_URL="${SUPABASE_URL}" \
  -e NEXT_PUBLIC_SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY}" \
  -e SUPABASE_SERVICE_ROLE_KEY="${SUPABASE_SERVICE_KEY}" \
  -e ANTHROPIC_API_KEY="${ANTHROPIC_KEY}" \
  -e RESEND_API_KEY="${RESEND_KEY}" \
  -e RESEND_FROM_EMAIL="${RESEND_FROM}" \
  -e LEMONSQUEEZY_API_KEY="${LS_KEY}" \
  -e LEMONSQUEEZY_STORE_ID="${LS_STORE}" \
  -e LEMONSQUEEZY_WEBHOOK_SECRET="${LS_WEBHOOK_SECRET}" \
  -e NEXT_PUBLIC_LEMONSQUEEZY_STARTER_VARIANT_ID="${LS_STARTER_ID}" \
  -e NEXT_PUBLIC_LEMONSQUEEZY_PRO_VARIANT_ID="${LS_PRO_ID}" \
  -e NEXT_PUBLIC_APP_URL="https://siteops.vercel.app" \
  2>&1)

DEPLOY_URL=$(echo "$VERCEL_OUTPUT" | grep -o 'https://[^ ]*\.vercel\.app' | tail -1)

if [ -n "$DEPLOY_URL" ]; then
  echo -e "${GREEN}✅ Deployed successfully!${NC}"
  echo ""

  # Update NEXT_PUBLIC_APP_URL to real URL
  vercel env add NEXT_PUBLIC_APP_URL production <<< "$DEPLOY_URL" 2>/dev/null || true

  # Promote to production
  vercel --prod --yes 2>&1 | tail -3

else
  echo -e "${YELLOW}⚠️  Could not auto-detect URL. Check vercel.com for your deployment.${NC}"
fi

# ── Print summary ──────────────────────────────────────────────
echo ""
echo -e "${BLUE}╔══════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                  🎉 SETUP COMPLETE                  ║${NC}"
echo -e "${BLUE}╚══════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${GREEN}Your app is live at:${NC}"
if [ -n "$DEPLOY_URL" ]; then
  echo -e "${GREEN}  $DEPLOY_URL${NC}"
else
  echo -e "${YELLOW}  Check vercel.com → your dashboard for the URL${NC}"
fi
echo ""
echo -e "${YELLOW}Still to do manually (5 minutes):${NC}"
echo ""
echo "  1. SUPABASE DATABASE SETUP:"
echo "     → Go to ${SUPABASE_URL%/}/project/default/sql/new"
echo "     → Open supabase/migrations/001_initial_schema.sql"
echo "     → Paste it in → click Run"
echo ""
echo "  2. LEMON SQUEEZY WEBHOOK:"
if [ -n "$DEPLOY_URL" ]; then
  echo "     → Go to lemonsqueezy.com → Settings → Webhooks"
  echo "     → Set URL to: ${DEPLOY_URL}/api/webhooks/lemonsqueezy"
fi
echo ""
echo "  3. TEST IT:"
if [ -n "$DEPLOY_URL" ]; then
  echo "     → Open $DEPLOY_URL"
fi
echo "     → Click 'Start free trial' → sign up → you're live"
echo ""
echo -e "${BLUE}Good luck, Roshan. You've built something real.${NC}"
echo ""
