"""Read Git status; do not run tests or infer test success. Use trusted repositories."""
import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
from . import __version__
from .presentation import render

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

def git_program(repo):
    """Git from PATH as an absolute path, never a file named git in the folder under review."""
    # Windows looks in the current folder before PATH unless this is set.
    os.environ.setdefault('NoDefaultCurrentDirectoryInExePath', '1')
    found = shutil.which('git')
    if not found or not os.path.isabs(found):
        raise ReviewError('Git is unavailable or the review timed out.')
    folder = Path(found).resolve().parent
    if folder in (Path.cwd().resolve(), Path(repo).resolve()):
        raise ReviewError('Git was found inside the folder under review and was not started.')
    return found

def without_filters(git, repo, env):
    """Options that switch off every content filter the repository defines: each is a program."""
    listed = subprocess.run([git,'-C',str(repo),'config','--includes','--null','--name-only','--get-regexp',r'^filter\.'], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30, check=False)
    names = {os.fsdecode(key)[len('filter.'):].rpartition('.')[0] for key in listed.stdout.split(b'\0') if key}
    options = []
    for name in sorted(names):
        # Git reads an option's name up to the first "=": such a filter can't be switched off.
        if '=' in name:
            raise ReviewError('This repository defines a filter that cannot be switched off. It was not read.')
        for setting in ('clean=', 'smudge=', 'process=', 'required=false'):
            options += ['-c', f'filter.{name}.{setting}']
    return options

def git_status(repo):
    env = dict(os.environ)
    # Do not inherit repository redirects or injected Git configuration.
    for key in list(env):
        if key.startswith('GIT_'):
            env.pop(key)
    # Reading a status never needs the network: no missing object is fetched, by any protocol.
    env.update(GIT_OPTIONAL_LOCKS='0', GIT_TERMINAL_PROMPT='0', GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull, GIT_NO_LAZY_FETCH='1', GIT_ALLOW_PROTOCOL='none', LC_ALL='C')
    git = git_program(repo)
    try:
        result = subprocess.run([git,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath='+os.devnull,*without_filters(git, repo, env),'-C',str(repo),'status','--porcelain=v1','-z','--untracked-files=all','--no-renames','--ignore-submodules=dirty'], env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30, check=False)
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

# Characters without a shape of their own that Unicode doesn't class as controls: fillers, blank
# letters, variation selectors and tags. Text can be hidden in runs of them.
BLANK = re.compile('[\u034f\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2800\u3164\ufe00-\ufe0f\uffa0\U000e0000-\U000e0fff]')

def visible_path(s):
    # Escape terminal control characters, bidi formatting, invalid UTF-8 surrogates and blanks.
    import unicodedata
    shown = []
    for i, c in enumerate(s):
        # The mark that makes a symbol an emoji is left alone, once, where it belongs.
        emoji = c in '\ufe0e\ufe0f' and i > 0 and (unicodedata.category(s[i-1]) == 'So' or s[i+1:i+2] == '\u20e3' and s[i-1] in '0123456789#*')
        hidden = unicodedata.category(c) in {'Cc','Cf','Cs','Co','Zl','Zp'} or BLANK.match(c)
        shown.append(c if emoji or not hidden else ('\\u%04x' if ord(c) < 0x10000 else '\\U%08x') % ord(c))
    return ''.join(shown)

def select_changes(changes, mode):
    if mode == 'all':
        return changes
    selected = []
    for c in changes:
        status = c['status']
        if status in CONFLICTS:
            selected.append(c)
        elif mode == 'staged' and status != '??' and status[0] != ' ':
            selected.append(dict(c, status=status[0]+' '))
        elif mode == 'working' and (status == '??' or status[1] != ' '):
            selected.append(c if status == '??' else dict(c, status=' '+status[1]))
    return selected


def report(changes, lang, mode='all'):
    m=MESSAGES[lang]
    changes=select_changes(changes, mode)
    suffix = {'en': {'all':' All changes.', 'staged':' Staged changes only; conflicts also included.', 'working':' Working-copy changes and untracked paths only; conflicts also included.'}, 'tr': {'all':' Tüm değişiklikler.', 'staged':' Yalnız hazırlanan değişiklikler; çakışmalar da dahil.', 'working':' Yalnız çalışma alanı ve yeni yollar; çakışmalar da dahil.'}}[lang][mode]
    return {'schema_version':1,'version':__version__,'language':lang,'review_mode':mode,'scope':m['scope']+suffix,'test_status':'not_run','test_notice':m['tests'],'changes':changes,'findings':[dict(f,title=m[f['id']][0],next_step=m[f['id']][1]) for f in analyze(changes)]}

def text_report(r):
    m=MESSAGES[r['language']]; lines=[m['title'],f"{m['count']}: {len(r['changes'])} | {m['findings']}: {len(r['findings'])}",r['test_notice'],r['scope'],'']
    for f in r['findings']:
        lines += [f"[{f['id']}] {f['title']}",*(f"  - {visible_path(p)}" for p in f['paths']),f"  {f['next_step']}",'']
    if not r['findings']: lines.append(m['none'])
    lines += ['',m['changes'],m['legend'],*(f"  {c['status']}  {visible_path(c['path'])}" for c in r['changes'])]
    return '\n'.join(lines)+'\n'

def html_report(r):
    return render(r, MESSAGES[r['language']], visible_path, __version__)

def main(argv=None):
    p=argparse.ArgumentParser(description='Inspect uncommitted Git paths and explain review priorities. Does not run tests.')
    p.add_argument('--repo',type=Path,default=Path.cwd(),help='Git working tree path')
    p.add_argument('--scope',choices=['all','staged','working'],default='all',help='Choose which uncommitted changes to review')
    p.add_argument('--output',type=Path,help='Save report to a new file (never overwrite)')
    p.add_argument('--lang',choices=MESSAGES,default='en')
    p.add_argument('--format',choices=['text','json','html'],default='text')
    p.add_argument('--fail-on-findings',action='store_true',help='Exit 1 if any review finding exists')
    p.add_argument('--version',action='version',version=__version__)
    args=p.parse_args(argv)
    try:
        r=report(git_status(args.repo),args.lang,args.scope)
    except ReviewError as exc:
        print(f'Atelance Verify: {exc}',file=sys.stderr);return 2
    out={'text':text_report,'json':lambda r:json.dumps(r,ensure_ascii=True,indent=2)+'\n','html':html_report}[args.format](r)
    try:
        # Explicit UTF-8 also works when stdout is redirected on Windows.
        if args.output is not None:
            with args.output.open('x',encoding='utf-8',newline='') as dest: dest.write(out)
        elif hasattr(sys.stdout,'buffer'): sys.stdout.buffer.write(out.encode('utf-8'))
        else: sys.stdout.write(out)
    except OSError:
        print('Atelance Verify: Could not write output (the file may already exist).',file=sys.stderr)
        return 2
    return int(args.fail_on_findings and bool(r['findings']))
