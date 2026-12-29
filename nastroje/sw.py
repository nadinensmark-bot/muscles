"""Doplní do sw.js seznam souborů a novou verzi. Pustit po každé změně: python3 nastroje/sw.py"""
import hashlib, pathlib, re
K = pathlib.Path(__file__).resolve().parent.parent
MIMO = {'sw.js', 'README.md', 'LICENCE-cizi.txt', '_headers', '.nojekyll', '.gitignore', 'podminky.html', 'podminky.css', 'podminky.js'}
F = sorted(p.relative_to(K).as_posix() for p in K.rglob('*') if p.is_file() and p.relative_to(K).parts[0] not in ('.git', 'supabase', 'nastroje') and p.relative_to(K).as_posix() not in MIMO)
if 'obsah.js' in F: raise SystemExit('obsah.js jsou placené lekce, do veřejného repozitáře nepatří')
h = hashlib.sha256(b''.join(f.encode() + (K / f).read_bytes() for f in F)).hexdigest()[:10]
s = (K / 'sw.js').read_text(); s = re.sub(r"const VERZE = '[^']*'", f"const VERZE = 'face-joga-{h}'", s); s = re.sub(r'const SOUBORY = \[[^\]]*\]', 'const SOUBORY = [' + ', '.join(f"'{f}'" for f in F) + ']', s)
(K / 'sw.js').write_text(s); print(h, len(F))
