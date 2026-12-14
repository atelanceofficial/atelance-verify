"""Read Git status; do not run tests or infer test success. Use trusted repositories."""
import argparse
import html
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
from . import __version__

MESSAGES = {
    'en': {
        'title': 'Atelance Verify — Change review', 'count': 'Changed paths', 'findings': 'Review findings',
        'changes': 'Changes (index / working tree)', 'legend': 'Status: M modified · A added · D deleted · T type changed · U conflict · ?? untracked. First character = staged, second = unstaged.', 'none': 'No findings from these limited checks.',
        'tests': 'Tests were not run. Correctness, security and test success remain unverified.',
        'scope': 'Uncommitted tracked and non-ignored untracked paths only. Committed changes, ignored files, nested submodule contents and file contents are not reviewed. Renames appear as deletion/addition.',
        'test_removed': ('A test path was deleted', 'Check whether coverage was intentionally removed or moved.'),
        'test_changed': ('Test files changed', 'Review the test changes and run the tests independently.'),
        'no_test_change': ('Source files changed without a detected test-file change', 'Existing tests may suffice; check coverage and run appropriate tests.'),
        'manifest': ('Dependency manifest changed', 'Review dependency changes, licenses and lockfiles where applicable.'),
        'lock_only': ('Lockfile changed without a detected manifest change', 'Check whether transitive dependency changes are expected.'),
        'sensitive': ('Configuration or sensitive-looking path changed', 'Inspect locally for unintended permissions, deployment changes or secrets. No secret contents were scanned.'),
        'conflict': ('Unresolved Git conflict', 'Resolve the conflict and review again.'),
        'untracked': ('Untracked paths exist', 'Review whether these files should be included or ignored.'),
        'partial': ('Staged and unstaged changes coexist in a path', 'Review both versions; the staged version may differ from the working copy.'),
    },
    'tr': {
        'title': 'Atelance Verify — Değişiklik incelemesi', 'count': 'Değişen yollar', 'findings': 'İnceleme bulguları',
        'changes': 'Değişiklikler (hazırlanan / çalışma alanı)', 'legend': 'Durum: M değişti · A eklendi · D silindi · T tür değişti · U çakışma · ?? izlenmiyor. İlk karakter = commit için hazırlanan, ikinci = çalışma alanı.', 'none': 'Bu sınırlı kontrollerde bulgu yok.',
        'tests': 'Testler çalıştırılmadı. Kodun doğruluğu, güvenliği ve test başarısı doğrulanmadı.',
        'scope': 'Yalnızca henüz commit edilmemiş izlenen ve yok sayılmayan yeni yollar. Commit edilmiş değişiklikler, yok sayılan dosyalar, alt modül içerikleri ve dosya içerikleri incelenmez. Yeniden adlandırmalar silme/ekleme olarak görünür.',
        'test_removed': ('Bir test yolu silindi', 'Test kapsamının bilerek kaldırıldığını veya taşındığını kontrol edin.'),
        'test_changed': ('Test dosyaları değişti', 'Test değişikliklerini inceleyin ve testleri bağımsız çalıştırın.'),
        'no_test_change': ('Kaynak kod değişti, test dosyası değişikliği saptanmadı', 'Mevcut testler yeterli olabilir; kapsamı kontrol edip uygun testleri çalıştırın.'),
        'manifest': ('Bağımlılık bildirimi değişti', 'Bağımlılıkları, lisansları ve varsa kilit dosyalarını inceleyin.'),
        'lock_only': ('Bağımlılık kilit dosyası değişti, bildirim değişikliği saptanmadı', 'Dolaylı bağımlılık değişikliklerinin beklenen değişiklikler olduğunu kontrol edin.'),
        'sensitive': ('Yapılandırma veya hassas görünen bir yol değişti', 'İzinleri, dağıtım ayarlarını ve sırları yerelde inceleyin. Dosya içerikleri taranmadı.'),
        'conflict': ('Çözülmemiş Git çakışması', 'Çakışmayı çözün ve yeniden inceleyin.'),
        'untracked': ('Git tarafından izlenmeyen yollar var', 'Bu dosyaların eklenmesi mi yok sayılması mı gerektiğini kontrol edin.'),
        'partial': ('Bir yolda hem hazırlanan hem hazırlanmayan değişiklik var', 'Her iki sürümü inceleyin; commit edilecek içerik çalışma kopyasından farklı olabilir.'),
    },
}
MANIFESTS = {'package.json','pyproject.toml','requirements.txt','go.mod','cargo.toml','gemfile','composer.json','pom.xml','build.gradle','build.gradle.kts','setup.py','setup.cfg'}
LOCKS = {'package-lock.json','npm-shrinkwrap.json','pnpm-lock.yaml','yarn.lock','bun.lock','bun.lockb','poetry.lock','uv.lock','pipfile.lock','go.sum','cargo.lock','gemfile.lock','composer.lock','gradle.lockfile'}
SOURCE_EXTS = {'.py','.js','.jsx','.ts','.tsx','.go','.rs','.java','.kt','.cs','.c','.cpp','.h','.rb','.php','.swift','.vue','.svelte','.sh'}
CONFLICTS = {'DD','AU','UD','UA','DU','AA','UU'}

class ReviewError(Exception):
    pass

def git_status(repo):
    env = dict(os.environ)
    # Do not inherit repository redirects or injected Git configuration.
    for key in list(env):
        if key.startswith('GIT_'):
            env.pop(key)
    env.update(GIT_OPTIONAL_LOCKS='0', GIT_TERMINAL_PROMPT='0', GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull, LC_ALL='C')
    try:
        result = subprocess.run(['git','-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath='+os.devnull,'-C',str(repo),'status','--porcelain=v1','-z','--untracked-files=all','--no-renames','--ignore-submodules=none'], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ReviewError('Git is unavailable or the review timed out.') from exc
    if result.returncode:
        raise ReviewError('Git could not read this working tree. Check the path and repository permissions.')
    return parse_status(result.stdout)

def parse_status(raw):
    if raw and not raw.endswith(b'\0'):
        raise ReviewError('Incomplete Git status output.')
    changes = []
    for entry in raw.split(b'\0'):
        if not entry:
            continue
        if len(entry)<4 or entry[2:3]!=b' ':
            raise ReviewError('Unexpected Git status record.')
        status=entry[:2].decode('ascii')
        if any(c not in ' MADRCUT?!' for c in status) or 'R' in status or 'C' in status:
            raise ReviewError('Unsupported Git status record.')
        path=os.fsdecode(entry[3:])
        changes.append({'path':path, 'status':status})
    return sorted(changes,key=lambda c:c['path'])

def classify(path):
    p=PurePosixPath(path.lower()); n=p.name
    test=bool(set(p.parts[:-1]) & {'test','tests','__tests__','spec','specs'}) or bool(re.search(r'(^test_|_test\.|^test\.|\.test\.|\.spec\.)',n)) or bool(re.search(r'(^Test[A-Z]|Test\.java$|Tests\.cs$)',PurePosixPath(path).name))
    manifest=n in MANIFESTS or (n.startswith('requirements') and n.endswith('.txt'))
    lock=n in LOCKS
    sensitive=(n.startswith('.env') or n in {'dockerfile','compose.yaml','compose.yml','docker-compose.yml','docker-compose.yaml','permissions.json','vercel.json','firebase.json','nginx.conf'} or n.endswith(('.pem','.key','.p12','.pfx')) or '.github/workflows/' in path.lower() or any(part in {'auth','security','migrations'} for part in p.parts[:-1]))
    return test,manifest,lock,sensitive,p.suffix in SOURCE_EXTS and not test and not manifest

def analyze(changes):
    groups={k:[] for k in ('test_removed','test_changed','no_test_change','manifest','lock_only','sensitive','conflict','untracked','partial')}
    sources=[]; locks=[]; tests=[]
    for c in changes:
        path,status=c['path'],c['status']; test,manifest,lock,sensitive,source=classify(path)
        if test:
            tests.append(path); groups['test_removed' if 'D' in status else 'test_changed'].append(path)
        if source: sources.append(path)
        if manifest: groups['manifest'].append(path)
        if lock: locks.append(path)
        if sensitive: groups['sensitive'].append(path)
        if status in CONFLICTS: groups['conflict'].append(path)
        if status=='??': groups['untracked'].append(path)
        elif status not in CONFLICTS and all(ch!=' ' for ch in status): groups['partial'].append(path)
    if sources and not tests: groups['no_test_change']=sources
    if locks and not groups['manifest']: groups['lock_only']=locks
    return [{'id':k,'paths':v} for k,v in groups.items() if v]

def visible_path(s):
    # Escape terminal control characters, bidi formatting and invalid UTF-8 surrogates.
    import unicodedata
    return ''.join(c if unicodedata.category(c) not in {'Cc','Cf','Cs'} else ('\\u%04x'%ord(c)) for c in s)

def report(changes, lang):
    m=MESSAGES[lang]
    return {'schema_version':1,'version':__version__,'language':lang,'scope':m['scope'],'test_status':'not_run','test_notice':m['tests'],'changes':changes,'findings':[dict(f,title=m[f['id']][0],next_step=m[f['id']][1]) for f in analyze(changes)]}

def text_report(r):
    m=MESSAGES[r['language']]; lines=[m['title'],f"{m['count']}: {len(r['changes'])} | {m['findings']}: {len(r['findings'])}",r['test_notice'],r['scope'],'']
    for f in r['findings']:
        lines += [f"[{f['id']}] {f['title']}",*(f"  - {visible_path(p)}" for p in f['paths']),f"  {f['next_step']}",'']
    if not r['findings']: lines.append(m['none'])
    lines += ['',m['changes'],m['legend'],*(f"  {c['status']}  {visible_path(c['path'])}" for c in r['changes'])]
    return '\n'.join(lines)+'\n'

def html_report(r):
    m=MESSAGES[r['language']]; e=html.escape
    cards=''.join('<section><h2>'+e(f['title'])+'</h2><ul>'+''.join('<li><code>'+e(visible_path(p))+'</code></li>' for p in f['paths'])+'</ul><p>'+e(f['next_step'])+'</p></section>' for f in r['findings']) or '<p>'+e(m['none'])+'</p>'
    rows=''.join('<tr><td><code>'+e(c['status'])+'</code></td><td><code>'+e(visible_path(c['path']))+'</code></td></tr>' for c in r['changes'])
    return f'''<!doctype html><html lang="{r['language']}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>{e(m['title'])}</title><style>body{{font:16px/1.6 system-ui,sans-serif;color:#202124;background:#f6f5f2;margin:0}}main{{max-width:850px;margin:0 auto;padding:32px 20px}}header{{border-bottom:1px solid #bbb;margin-bottom:24px}}h1{{font-size:clamp(26px,5vw,42px);letter-spacing:-1px;line-height:1.1}}h2{{font-size:19px}}section{{background:white;border:1px solid #d5d3cd;border-radius:10px;padding:12px 20px;margin:12px 0}}code{{overflow-wrap:anywhere;white-space:pre-wrap}}table{{width:100%;border-collapse:collapse;background:white}}td,th{{padding:10px;text-align:left;border-bottom:1px solid #ddd}}small{{color:#444}}.notice{{border-left:4px solid #80631d;padding:10px 14px;background:#fff8e6}}.brand{{font-weight:700;letter-spacing:.14em;text-transform:uppercase}}</style></head><body><main><header><p class="brand">Atelance / Verify</p><h1>{e(m['title'])}</h1><p>{e(m['count'])}: <strong>{len(r['changes'])}</strong> · {e(m['findings'])}: <strong>{len(r['findings'])}</strong></p></header><p class="notice">{e(r['test_notice'])}</p><p><small>{e(r['scope'])}</small></p>{cards}<h2>{e(m['changes'])}</h2><p><small>{e(m['legend'])}</small></p><table><tbody>{rows}</tbody></table><p><small>Atelance Verify v{__version__} · Apache-2.0</small></p></main></body></html>\n'''

def main(argv=None):
    p=argparse.ArgumentParser(description='Inspect uncommitted Git paths and explain review priorities. Does not run tests.')
    p.add_argument('--repo',type=Path,default=Path.cwd(),help='Git working tree path')
    p.add_argument('--lang',choices=MESSAGES,default='en')
    p.add_argument('--format',choices=['text','json','html'],default='text')
    p.add_argument('--fail-on-findings',action='store_true',help='Exit 1 if any review finding exists')
    p.add_argument('--version',action='version',version=__version__)
    args=p.parse_args(argv)
    try:
        r=report(git_status(args.repo),args.lang)
    except ReviewError as exc:
        print(f'Atelance Verify: {exc}',file=sys.stderr);return 2
    out={'text':text_report,'json':lambda r:json.dumps(r,ensure_ascii=True,indent=2)+'\n','html':html_report}[args.format](r)
    try:
        # Explicit UTF-8 also works when stdout is redirected on Windows.
        if hasattr(sys.stdout,'buffer'): sys.stdout.buffer.write(out.encode('utf-8'))
        else: sys.stdout.write(out)
    except BrokenPipeError:
        return 2
    return int(args.fail_on_findings and bool(r['findings']))
