# usage: bash status.sh "working on" "next" ["notes"]
python3 - "$@" <<'PY'
import sys, re, datetime
a = sys.argv[1:] + ['', '', '']
blk = "<!-- STATUS:START -->\nUpdated: %s\nWorking on: %s\nNext: %s\n" % (datetime.date.today(), a[0], a[1])
if a[2]: blk += "Notes: %s\n" % a[2]
blk += "<!-- STATUS:END -->"
p = 'AI-INSTRUCTIONS.md'
s = open(p).read()
open(p, 'w').write(re.sub(r"<!-- STATUS:START -->.*?<!-- STATUS:END -->", lambda m: blk, s, flags=re.S))
print(blk)
PY
