cd /home/linux_admin/projects/payback/frontend/src
cat routes/business-check-redirect.tsx
grep -rn "useBusinessCheck\|business-check\|businessCheck" --include=*.ts --include=*.tsx . | head -8 | cut -c1-200
