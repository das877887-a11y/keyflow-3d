echo "===== AI-INSTRUCTIONS.md ====="; cat AI-INSTRUCTIONS.md
echo; echo "===== GIT ====="; git log -5 --oneline 2>/dev/null; git status -s 2>/dev/null | head -20
echo; echo "===== RECENTLY CHANGED ====="; ls -t js/*.js css/*.css index.html | head -5
