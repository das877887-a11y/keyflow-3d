import re, glob, sys
apply = len(sys.argv) > 1 and sys.argv[1] == 'apply'
files = sorted(glob.glob('js/*.js'))
src = {f: open(f).read() for f in files}
allsrc = '\n'.join(src.values())
defined = set(re.findall(r'function\s+(\w+)\s*\(', allsrc))
defined |= set(re.findall(r'(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?(?:function|\()', allsrc))
defined |= set(re.findall(r'window\.(\w+)\s*=\s*(?:async\s*)?(?:function|\()', allsrc))
Q = r"""['"]function['"]"""
total = 0
for f in files:
    out = []
    n = 0
    for line in src[f].split('\n'):
        o = line
        if ' else' not in line and 'else ' not in line:
            m = re.search(r'if \(typeof (\w+) === ' + Q + r'\) (\1\()', line)
            if m and m.group(1) in defined:
                line = line[:m.start()] + m.group(2) + line[m.end():]
        def cond(m):
            return '' if m.group(1) in defined else m.group(0)
        line = re.sub(r'typeof (\w+) === ' + Q + r' && ', cond, line)
        if line != o:
            n += 1
        out.append(line)
    if n:
        print(f, n)
        total += n
        if apply:
            open(f, 'w').write('\n'.join(out))
print('lines changed:', total)
rest = set(re.findall(r'typeof (\w+) [!=]==? ' + Q, allsrc))
print('kept (not defined in js/):', sorted(r for r in rest if r not in defined))
