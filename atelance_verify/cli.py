"""Read Git status; do not run tests or infer test success. No program that a repository brings is started."""
import argparse
import errno
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import textwrap
import unicodedata
from . import __version__
from .messages import MESSAGES, count
from .presentation import CONFLICTS, facts_of, files_in, kind_of, note_of, order_of, render, whole

# site/review-engine.js knows the same names.
MANIFESTS = {'package.json','deno.json','deno.jsonc','pyproject.toml','requirements.txt','pipfile','setup.py','setup.cfg','go.mod','cargo.toml','gemfile','composer.json','pom.xml','build.gradle','build.gradle.kts','pubspec.yaml','podfile','mix.exs'}
LOCKS = {'package-lock.json','npm-shrinkwrap.json','pnpm-lock.yaml','yarn.lock','bun.lock','bun.lockb','deno.lock','poetry.lock','uv.lock','pdm.lock','pipfile.lock','go.sum','cargo.lock','gemfile.lock','composer.lock','gradle.lockfile','pubspec.lock','podfile.lock','mix.lock'}
SOURCE_EXTS = {'.py','.js','.mjs','.cjs','.jsx','.ts','.mts','.cts','.tsx','.vue','.svelte','.astro','.go','.rs','.java','.kt','.scala','.cs','.c','.cc','.cpp','.cxx','.h','.hpp','.m','.mm','.swift','.dart','.rb','.php','.ex','.exs','.sh'}

class ReviewError(Exception):
    """The reason is a key of 'errors' in messages.py, so that every language can say it in its own words."""
    def __init__(self, reason, file=''):
        super().__init__(reason)
        self.reason, self.file = reason, file
    def say(self, lang):
        return MESSAGES[lang]['errors'][self.reason].replace('{file}', visible_path(self.file))

# Git runs with LC_ALL=C, so its own words are always these.
REFUSALS = ((b'not a git repository','norepo'),(b'must be run in a work tree','bare'),(b'cannot use bare repository','bare'),(b'cannot change to','unreadable'),(b'dubious ownership','owner'),(b'lazy fetching disabled','fetch'),(b'fetch.parallel','fetch'),(b"' not allowed",'fetch'),(b'unknown option','old'))
# What Verify itself never does: start a file watcher, write to the index, run hooks, or read a repository that
# somebody hid inside the files of another one. Git up to 2.35.1 would take "false" for the name of a file watcher.
# Nothing is fetched either, not even what a partial clone lacks: "git fetch" refuses this number as soon as it starts.
OPTIONS = [part for option in ('core.fsmonitor=','core.untrackedCache=false','core.hooksPath='+os.devnull,'safe.bareRepository=explicit','fetch.parallel=-1') for part in ('-c',option)]

# Git leaves out a file it can't look at and only says so, for example "src/a.py: Permission denied". One that is gone is on its list.
LEFT_OUT = re.compile(rb'(?m)^(?!warning: |error: )(.+): (?:'+b'|'.join(re.escape(os.strerror(code).encode()) for code in errno.errorcode if code not in (errno.ENOENT,errno.ENOTDIR))+rb')\r?$')

def closed_folder(top, name):
    """The folder that keeps Git from this file: the first one on the way that can't be opened, or the last one."""
    place=top
    for part in name.split('/'):
        inner=os.path.join(place,part)
        if not os.path.lexists(inner) or os.path.isfile(inner): break
        place=inner
        if not os.access(place,os.R_OK|os.X_OK): break
    return os.path.normpath(place)

def is_repository(git):
    """Whether Git ends its search at this .git folder. If something is missing in it, Git goes on to the folder above."""
    head=git/'HEAD'
    try:
        if head.is_symlink() or not head.is_file() or os.path.lexists(git/'commondir') or not all(os.access(git/part,os.X_OK) for part in ('objects','refs')): return False
        with head.open('rb') as file: return bool(re.match(rb'ref: refs/|[0-9a-f]{40}',file.read(64)))
    except OSError: return False

def git_program(folder):
    """The Git on the PATH, as a full path. One inside the project could be any program, so it is never started."""
    own=Path(os.path.realpath(folder)); refused=False
    # An empty .git in a subfolder doesn't end the project.
    for place in (own,*own.parents):
        if os.path.lexists(place/'.git'): own=place
        if is_repository(place/'.git'): break
    for place in filter(os.path.isabs,os.environ.get('PATH',os.defpath).split(os.pathsep)):
        git=os.path.join(place,'git.exe' if os.name=='nt' else 'git')
        if not os.path.isfile(git) or not os.access(git,os.X_OK): continue
        if not any(Path(os.path.realpath(path)).is_relative_to(own) for path in (place,git)): return git
        refused=True
    raise ReviewError('inside' if refused else 'missing',str(own))

def filters_of(ask, folder):
    """The names of all filters. Git would start each of them as a program, and a repository can define its own."""
    listed=os.fsdecode(ask('config','--includes','--null','--name-only','--get-regexp',r'^filter\.').stdout)
    names=sorted({key[len('filter.'):].rpartition('.')[0] for key in listed.split('\0') if key})
    # Git reads the name of a setting up to the first "=", so it would switch off something else.
    if any('=' in name for name in names): raise ReviewError('filter',folder)
    return names

def git_status(repo):
    # "." says little in an error, so the errors name the whole path
    try: folder=os.path.abspath(repo)
    # The folder of the terminal itself has been deleted.
    except FileNotFoundError as exc: raise ReviewError('nofolder',os.environ.get('PWD','.')) from exc
    # For Git, "link/.." is the folder above the one the link points to. For Python it is the folder the link lies in.
    if os.path.realpath(folder)!=os.path.realpath(repo): folder=os.path.realpath(repo)
    if not os.path.isdir(folder):
        raise ReviewError('nofolder',folder)
    # Variables could point Git to another repository. The settings of the user stay: they decide which files Git
    # ignores and how it treats line endings, and the report has to name the same files as "git status".
    env = {key:value for key,value in os.environ.items() if not key.startswith('GIT_')}
    # Git before 2.45 doesn't know the setting that forbids it to fetch, and Git before 2.29 fetches without starting "git fetch".
    # So only one protocol is allowed, and nobody can guess its name: a repository could bring a program for any name it knows.
    # Windows would look for programs in the current folder first.
    env.update(GIT_OPTIONAL_LOCKS='0', GIT_TERMINAL_PROMPT='0', GIT_NO_LAZY_FETCH='1', GIT_ALLOW_PROTOCOL=os.urandom(16).hex(), LC_ALL='C', NoDefaultCurrentDirectoryInExePath='1')
    git = git_program(folder)
    def ask(*command, options=(), files=b''):
        try:
            result = subprocess.run([git,*OPTIONS,*options,'-C',folder,*command], env=env, input=files, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=30, check=False)
        except subprocess.TimeoutExpired as exc:
            raise ReviewError('slow') from exc
        except OSError as exc:
            raise ReviewError('failed',folder) from exc
        # "git config" ends with 1 if there is no such setting. If Git has crashed or was stopped, the number is negative,
        # and its answer is not complete.
        if not 0 <= result.returncode <= (command[0]=='config'):
            raise ReviewError(next((reason for words,reason in REFUSALS if words in result.stderr),'failed'),folder)
        return result
    names = filters_of(ask,folder)
    off = [part for name in names for setting in ('clean=','smudge=','process=','required=false') for part in ('-c',f'filter.{name}.{setting}')]
    # Git names every file from the top of the project, wherever the folder is in it.
    def top(): return os.fsdecode(ask('rev-parse','--show-toplevel').stdout.removesuffix(b'\n'))
    # Submodules have settings of their own. Git only compares their commits and doesn't look inside.
    result = ask('status','--porcelain=v1','-z','--untracked-files=all','--no-renames','--ignore-submodules=dirty',options=off)
    # "Nothing has changed" would be a guess if Git couldn't look everywhere. It cuts a warning after 4096 characters.
    lost = re.search(rb"(?s)could not open directory '(.*?)(?:/?': |\Z)",result.stderr) or LEFT_OUT.search(result.stderr)
    if lost: raise ReviewError('unreadable',closed_folder(top(),os.fsdecode(lost[1])))
    changes = parse_status(result.stdout)
    # Without its filter, a file can look changed although it isn't. The report has to say so.
    doubtful = [c for c in changes if names and c['status'][1]=='M']
    if doubtful:
        start = top()+'/'
        told = os.fsdecode(ask('check-attr','-z','--stdin','filter',files=b''.join(os.fsencode(start+c['path'])+b'\0' for c in doubtful)).stdout).split('\0')
        for c,name in zip(doubtful,told[2::3]):
            # Links and submodules never go through a filter.
            file = start+c['path']
            if name in names and os.path.isfile(file) and not os.path.islink(file): c['filtered'] = True
    return changes

def parse_status(raw):
    if raw and not raw.endswith(b'\0'):
        raise ReviewError('incomplete')
    changes = []
    for entry in raw.split(b'\0'):
        if not entry:
            continue
        if len(entry)<4 or entry[2:3]!=b' ':
            raise ReviewError('unknown')
        status=entry[:2].decode('latin-1')
        if any(c not in ' MADRCUT?!' for c in status) or 'R' in status or 'C' in status:
            raise ReviewError('unknown')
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
    # What needs a look first comes first. The browser tool uses the same order.
    groups={k:[] for k in ('conflict','test_removed','sensitive','manifest','lock_only','no_test_change','partial','test_changed','untracked')}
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
    # A file that is deleted for Git but still in the folder has two rows. It is named once.
    return [{'id':k,'paths':list(dict.fromkeys(v))} for k,v in groups.items() if v]

# Characters without a shape of their own are spelled out: a name could hide another one in them, or change what a terminal
# shows. They stay where writing needs them, and never two in a row: in an emoji, and after a letter of a script that joins or
# parts its letters with them. site/review-engine.js has the same rule. tests/hidden-characters.json holds examples for both.
EMOJI = '[\xa9\xae\u203c\u2049\u2122\u2139\u2194-\u2199\u21a9\u21aa\u2300-\u23ff\u24c2\u25aa\u25ab\u25b6\u25c0\u25fb-\u25fe\u2600-\u27bf\u2934\u2935\u2b00-\u2bff\u3030\u303d\u3297\u3299\U0001f000-\U0001f1e5\U0001f200-\U0001f3fa\U0001f400-\U0001faff][\ufe0e\ufe0f]?[\U0001f3fb-\U0001f3ff]?'
WRITING = '|'.join((
    # the flags of England, Scotland and Wales, any other emoji, and a digit on a key
    '\U0001f3f4\U000e0067\U000e0062(?:\U000e0065\U000e006e\U000e0067|\U000e0073\U000e0063\U000e0074|\U000e0077\U000e006c\U000e0073)\U000e007f',
    f'{EMOJI}(?:\u200d{EMOJI})*', '[0-9#*]\ufe0f\u20e3',
    # Arabic to Sinhala, a Persian ending behind Latin letters or a bracket, Thai to Khmer
    '[\u0620-\u0dff][\u200c\u200d]', '[0-9A-Za-z)\\]»”]\u200c[\u0620-\u06ff]', '[\u0e01-\u0eff\u1000-\u109f\u1780-\u17b3\u17b6-\u17ff][\u200b-\u200d]',
    # A blank as thin as a hair beside a dash or a quotation mark is good typography. Anywhere else nobody can see it.
    '\u200a?[\u2012-\u2015\u2018-\u201d]\u200a?'))
UNSEEN = re.compile(f'({WRITING})|[\0-\x1f\x7f-\x9f\xad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200a-\u200f\u2028-\u202e\u2060-\u206f\u2800\u3164\ud800-\uf8ff\ufdd0-\ufdef\ufe00-\ufe0f\ufeff\uffa0\ufff0-\ufffc\ufffe\uffff\U00013430-\U00013442\U00016fe4\U0001bca0-\U0001bca3\U0001d159\U0001d173-\U0001d17a\U000e0000-\U000e0fff\U000f0000-\U0010ffff]')

def visible_path(s):
    return UNSEEN.sub(lambda found: found[1] or ('\\u%04x' if found[0]<'\U00010000' else '\\U%08x')%ord(found[0]),s)

def select_changes(changes, mode):
    if mode == 'all':
        return changes
    selected = []
    for c in changes:
        status = c['status']
        if status in CONFLICTS:
            selected.append(c)
        elif mode == 'staged' and status != '??' and status[0] != ' ':
            selected.append({'path':c['path'], 'status':status[0]+' '})
        elif mode == 'working' and (status == '??' or status[1] != ' '):
            selected.append(c if status == '??' else dict(c, status=' '+status[1]))
    return selected


def certain(changes):
    """The changes nobody has to doubt. A file behind a filter may be the same as before, except for what is staged."""
    rows=[dict(c,status=c['status'][0]+' ') if c.get('filtered') else c for c in changes]
    return [c for c in rows if c['status']!='  ']

def report(changes, lang, mode='all'):
    m=MESSAGES[lang]
    # What a finding says about files that did not change has to be true for the changes outside the scope, too.
    whole={f['id'] for f in analyze(changes)}
    changes=select_changes(changes, mode)
    filtered=files_in([c for c in changes if c.get('filtered')])
    return {'schema_version':1,'version':__version__,'language':lang,'review_mode':mode,'scope':m['scope']+m['scopes'][mode][1],'test_status':'not_run','test_notice':m['tests'],'filter_notice':count(m['filtered'],filtered,lang) if filtered else '','changes':changes,'findings':[dict(f,title=m['findings'][f['id']][0],next_step=m['findings'][f['id']][1]) for f in analyze(certain(changes)) if f['id'] in whole or f['id'] not in ('lock_only','no_test_change')]}

def plain(text, look=''):
    return text

def in_colour(text, look=''):
    """The colours of the terminal itself, so the report stays readable on a light and on a dark ground."""
    codes={'strong':'1','quiet':'2','added':'32','removed':'31','conflict':'31','first':'31','next':'33'}
    return f'\x1b[{codes[look]}m{text}\x1b[0m' if look in codes and text else text

WIDTH = 96  # longer lines are hard to read, even where there is room for them

def cells(text):
    """The columns a text takes in a terminal: two for Chinese, Japanese and Korean letters and for most emoji."""
    if text.isascii(): return len(text)
    return sum(1+(unicodedata.east_asian_width(c) in 'WF') for c in text if unicodedata.category(c) not in ('Mn','Me','Cf'))

def text_report(r, ink=plain, width=WIDTH):
    lang=r['language']; m=MESSAGES[lang]; changes=r['changes']
    # Names and addresses stay in one piece.
    def prose(text, indent=''):
        lines=textwrap.wrap(whole(text),max(width,40),initial_indent=indent,subsequent_indent=indent,break_long_words=False,break_on_hyphens=False)
        return '\n'.join(lines).replace('\xa0',' ')
    facts=facts_of(r); wide=max(len(label) for label,_ in facts)
    lines=[ink(f"Atelance Verify {__version__}, {m['title']}",'quiet'),'',ink(count(m['found'],files_in(changes),lang) if changes else m['none_found'][r['review_mode']],'strong'),*map(prose,filter(None,(r['test_notice'],r['filter_notice']))),'',*(f"  {ink(f'{label:<{wide}}','quiet')}  {value}" for label,value in facts),'']
    if r['findings']:
        lines += [ink(m['review'],'strong'),'']
        for i,f in enumerate(r['findings'],1):
            order=order_of(f['id'])
            lines += [f"{i:>2}. {ink(f['title'],('first','next','')[order])}",prose(f['next_step'],'    '),*(ink(f"      {visible_path(p)}",'quiet') for p in f['paths']),'']
    else: lines += [m['nothing'],'']
    if changes:
        # Long names push the words after them to the next line instead of being cut.
        words=[(m['kinds'][kind_of(c['status'])][0],note_of(c,m)) for c in changes]
        names=[visible_path(c['path']) for c in changes]; column=max(0,min(56,max(map(cells,names)),width-10-max(len(kind+note) for kind,note in words)))
        lines += [ink(m['files'],'strong'),'']
        for c,name,(kind,note) in zip(changes,names,words):
            wide=cells(name); gap='  ' if wide+len(kind+note)+10<=width or wide<=column else '\n'+' '*(column+8)
            lines.append(f"  {c['status']}  {name}{' '*(column-wide)}{gap}{ink(kind,kind_of(c['status']))}{ink(', '+note,'quiet') if note else ''}")
        lines += ['',ink(prose(m['codes_text']),'quiet'),'']
    lines.append(ink(prose(r['scope']),'quiet'))
    return '\n'.join(lines)+'\n'

def is_terminal(stream):
    return getattr(stream,'isatty',lambda:False)()

def takes_colour(stream):
    """Only a real terminal gets colours, and NO_COLOR (no-color.org) switches them off."""
    if os.environ.get('NO_COLOR') or os.environ.get('TERM')=='dumb' or not is_terminal(stream):
        return False
    # The old Windows console prints the codes instead of using them.
    return os.name!='nt' or any(os.environ.get(name) for name in ('WT_SESSION','ANSICON','ConEmuANSI','TERM_PROGRAM'))

def html_report(r, example=False):
    return render(r, visible_path, __version__, example)

def main(argv=None):
    # The help shows the command that was typed: "python -m atelance_verify" in the unpacked folder, "atelance-verify" once it is installed.
    p=argparse.ArgumentParser(prog='python -m atelance_verify' if Path(sys.argv[0]).name=='__main__.py' else 'atelance-verify',description='Shows what has changed in a Git repository and where to look before you commit. It runs no tests and changes nothing.')
    p.add_argument('--repo',type=Path,default=Path(),metavar='FOLDER',help='the folder of your project (default: the current folder)')
    p.add_argument('--scope',choices=['all','staged','working'],default='all',help='which changes to look at (default: all)')
    p.add_argument('--format',choices=['text','json','html'],help='the kind of report (default: text, or html or json if the file name after --output ends that way)')
    p.add_argument('--output',type=Path,metavar='FILE',help='write the report to a new file; an existing one is never overwritten')
    p.add_argument('--lang',choices=MESSAGES,default='en',help='the language of the report (default: en)')
    p.add_argument('--fail-on-findings',action='store_true',help='exit with 1 if something is worth a look')
    p.add_argument('--version',action='version',version=__version__)
    args=p.parse_args(argv)
    # Text under the name of a page would be one long paragraph in the browser, and names of files would be read as HTML.
    if args.format is None: args.format={'.html':'html','.htm':'html','.json':'json'}.get(args.output.suffix.lower() if args.output else '','text')
    try:
        # Nobody wants to read the source of a page in a terminal. A pipe still gets it.
        if args.format=='html' and args.output is None and is_terminal(sys.stdout): raise ReviewError('screen')
        r=report(git_status(args.repo),args.lang,args.scope)
        if args.format=='json': out=json.dumps(r,ensure_ascii=True,indent=2)+'\n'
        elif args.format=='html': out=html_report(r)
        elif args.output is not None or not is_terminal(sys.stdout): out=text_report(r)
        else: out=text_report(r,in_colour if takes_colour(sys.stdout) else plain,min(WIDTH,shutil.get_terminal_size().columns-1))
        write(out,args.output)
    except KeyboardInterrupt:
        return 130
    except ReviewError as exc:
        notice(f'Atelance Verify: {exc.say(args.lang)}',sys.stderr)
        return 2
    if args.output is not None:
        notice(MESSAGES[args.lang]['saved'].replace('{file}',visible_path(str(args.output))),sys.stdout)
    return int(args.fail_on_findings and bool(r['findings']))

def write(out, file=None):
    # Explicit UTF-8 also works when stdout is redirected on Windows.
    made=False
    # There is no standard output if it was closed with ">&-", for example.
    if file is None and sys.stdout is None: raise ReviewError('output')
    try:
        if file is None: tell(out,sys.stdout,end='')
        else:
            with file.open('x',encoding='utf-8',newline='') as dest:
                made=True
                dest.write(out)
    except FileExistsError as exc: raise ReviewError('exists',str(file)) from exc
    except OSError as exc:
        # Half a report, on a full disk for example, would only be in the way of the next attempt.
        if made: file.unlink(missing_ok=True)
        if file is None:
            silence(sys.stdout)
            # "head" and "less" stop reading once they have seen enough. That is no error.
            if isinstance(exc,BrokenPipeError): return
        raise ReviewError('output' if file is None else 'unwritable',str(file)) from exc

def notice(text, stream):
    """A line beside the report. The report and the exit code are right even if nobody can read this line."""
    try:
        if stream is not None: tell(text,stream)
    except OSError: silence(stream)

def silence(stream):
    """Python would try to write the rest once more when it ends, and complain again."""
    os.dup2(os.open(os.devnull,os.O_WRONLY),stream.fileno())

def tell(text, stream, end='\n'):
    if hasattr(stream,'buffer'):
        # With "python -u" a write can stop in the middle without an error, on a full disk for example. The next one tells.
        rest=memoryview((text+end).encode('utf-8'))
        while rest: rest=rest[stream.buffer.write(rest):]
        stream.flush()
    else: stream.write(text+end)
