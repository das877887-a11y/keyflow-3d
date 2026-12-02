#!/bin/bash
# usage: bash bug.sh open "description"
#        bash bug.sh fix "words from the open bug" "what fixed it + file"
python3 - "$1" "$2" "$3" <<'PYEOF'
import sys, datetime
mode, text, how = sys.argv[1], sys.argv[2], sys.argv[3]
p = 'AI-INSTRUCTIONS.md'
L = open(p).read().split('\n')
d = datetime.date.today().isoformat()
def ins(marker, line):
    L.insert(L.index(marker) + 1, line)
if mode == 'open':
    ins('<!-- OPEN -->', '- [ ] ' + text)
elif mode == 'fix':
    desc = text
    for i, l in enumerate(L):
        if l.startswith('- [ ] ') and text.lower() in l.lower():
            desc = l[6:]; L.pop(i); break
    ins('<!-- FIXED -->', '- [x] ' + d + ': ' + desc + (' -> ' + how if how else ''))
else:
    sys.exit('mode must be open or fix')
open(p, 'w').write('\n'.join(L))
print('ok')
PYEOF
