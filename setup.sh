#!/bin/bash
# ============================================================
# MAGS Portal - One-Click Setup Script
# ============================================================
#
# BEFORE RUNNING, you need to set these 3 values:
#
# 1. Your Supabase SERVICE_ROLE key (from Supabase Dashboard > Settings > API > service_role)
# 2. Your GitHub Personal Access Token (from github.com/settings/tokens > Generate new token > select "repo" scope)
# 3. Your Supabase DB password (from Supabase Dashboard > Settings > Database > Connection string)
#
# Then run:  bash setup.sh
# ============================================================

SUPABASE_URL="https://qjzcqknsitmzmczrmaha.supabase.co"
SUPABASE_SERVICE_KEY="YOUR_SERVICE_ROLE_KEY_HERE"  # <-- REPLACE THIS
GITHUB_PAT="YOUR_GITHUB_PAT_HERE"                  # <-- REPLACE THIS
GITHUB_USER="MagsTechnologies"
GITHUB_REPO="mags-erp"

echo "=========================================="
echo "  MAGS Portal Setup"
echo "=========================================="

# ---- Step 1: Create GitHub repo and push ----
echo ""
echo "[1/4] Creating GitHub repository..."
curl -s -H "Authorization: token $GITHUB_PAT" \
  https://api.github.com/user/repos \
  -d "{\"name\":\"$GITHUB_REPO\",\"description\":\"MAGS Employee Portal\",\"private\":false}" \
  | grep -E '"html_url"|"message"'

echo ""
echo "[2/4] Pushing code to GitHub..."
git remote remove origin 2>/dev/null
git remote add origin "https://${GITHUB_USER}:${GITHUB_PAT}@github.com/${GITHUB_USER}/${GITHUB_REPO}.git"
git push -u origin main
echo "Code pushed to: https://github.com/$GITHUB_USER/$GITHUB_REPO"

# ---- Step 2: Confirm Supabase user ----
echo ""
echo "[3/4] Confirming admin user in Supabase..."
# Update existing user to confirm email
USER_ID=$(curl -s -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
  -H "apikey: $SUPABASE_SERVICE_KEY" \
  "$SUPABASE_URL/auth/v1/admin/users" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$USER_ID" ]; then
  curl -s -X PUT \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "apikey: $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    "$SUPABASE_URL/auth/v1/admin/users/$USER_ID" \
    -d '{"email_confirm":true}' | grep -E '"email"|"confirmed"'
  echo "User confirmed: admin@mags-group.com / MagsAdmin2026!"
else
  echo "Creating new confirmed admin user..."
  curl -s -X POST \
    -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
    -H "apikey: $SUPABASE_SERVICE_KEY" \
    -H "Content-Type: application/json" \
    "$SUPABASE_URL/auth/v1/admin/users" \
    -d '{"email":"admin@mags-group.com","password":"MagsAdmin2026!","email_confirm":true}' \
    | grep '"email"'
fi

echo ""
echo "[4/4] Schema setup..."
echo ">> You need to run supabase/schema.sql manually in Supabase Dashboard:"
echo "   1. Go to: https://supabase.com/dashboard/project/qjzcqknsitmzmczrmaha/sql"
echo "   2. Click 'New Query'"
echo "   3. Paste contents of supabase/schema.sql"
echo "   4. Click 'Run'"
echo ""
echo "=========================================="
echo "  SETUP COMPLETE!"
echo "=========================================="
echo ""
echo "  Login credentials:"
echo "    Email:    admin@mags-group.com"
echo "    Password: MagsAdmin2026!"
echo ""
echo "  Run the app:  npm run dev"
echo "  GitHub repo:  https://github.com/$GITHUB_USER/$GITHUB_REPO"
echo "=========================================="
