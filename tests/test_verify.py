import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import tempfile
import unicodedata
import unittest
from unittest import mock
from atelance_verify.cli import analyze, closed_folder, git_status, html_report, main, parse_status, report, ReviewError, text_report, visible_path
from atelance_verify.messages import MESSAGES

class Rules(unittest.TestCase):
    def test_nul_paths(self):
        self.assertEqual(parse_status(b' M a\n b.py\0?? file name\0'), [{'path':'a\n b.py','status':' M'},{'path':'file name','status':'??'}])
    def test_invalid(self):
        for data,reason in ((b' M no-end','incomplete'),(b'x\0','unknown'),(b'R  a\0','unknown'),(b'\xc3\xa4 a\0','unknown'),(b'\xff\xff a\0','unknown')):
            with self.assertRaises(ReviewError) as caught: parse_status(data)
            self.assertEqual(caught.exception.reason,reason,data)
    def test_source_without_tests(self):
        self.assertEqual(analyze([{'path':'app.py','status':' M'}])[0]['id'],'no_test_change')
    def test_deleted_test(self):
        self.assertEqual(analyze([{'path':'tests/test_x.py','status':' D'}])[0]['id'],'test_removed')
    def test_changed_test(self):
        ids={f['id'] for f in analyze([{'path':'app.py','status':' M'},{'path':'x.spec.ts','status':' M'}])}
        self.assertEqual(ids,{'test_changed'})
    def test_manifest_lock(self):
        self.assertEqual({f['id'] for f in analyze([{'path':'package.json','status':' M'},{'path':'package-lock.json','status':' M'}])},{'manifest'})
        self.assertEqual(analyze([{'path':'package-lock.json','status':' M'}])[0]['id'],'lock_only')
    def test_sensitive_and_untracked(self):
        self.assertEqual({f['id'] for f in analyze([{'path':'.env.local','status':'??'}])},{'sensitive','untracked'})
    def test_partial_conflict(self):
        self.assertEqual({f['id'] for f in analyze([{'path':'file.txt','status':'MM'},{'path':'other','status':'UU'}])},{'partial','conflict'})
    def test_a_file_is_named_once(self):
        # after "git rm --cached .env" the file is deleted for Git and untracked in the folder
        twice=[{'path':'.env','status':'D '},{'path':'.env','status':'??'}]
        self.assertEqual({f['id']:f['paths'] for f in analyze(twice)}['sensitive'],['.env'])
        self.assertIn('1 file isn’t committed yet',text_report(report(twice,'en')));self.assertIn('1 file isn’t committed yet',html_report(report(twice,'en')))
    def test_a_scope_says_nothing_about_the_rest(self):
        # The code and the list of packages are staged. The test and the lock file have changed, too, but they are not staged.
        changes=[{'path':'package-lock.json','status':' M'},{'path':'package.json','status':'M '},{'path':'src/pay.ts','status':'M '},{'path':'tests/pay.test.ts','status':' M'}]
        ids=lambda mode,rows=changes: [f['id'] for f in report(rows,'en',mode)['findings']]
        self.assertEqual((ids('all'),ids('staged'),ids('working')),(['manifest','test_changed'],['manifest'],['test_changed']))
        # Where it is true for all changes, a scope says it, too.
        self.assertEqual(ids('staged',changes[2:3]),['no_test_change']); self.assertEqual(ids('working',changes[:1]),['lock_only'])
        for language in MESSAGES:
            _,staged,working,_=MESSAGES[language]['facts']
            for mode,shown,hidden in (('staged',staged,working),('working',working,staged)):
                r=report(changes,language,mode); text=text_report(r); page=html_report(r)
                self.assertRegex(text,f'\n  {shown} +2\n'); self.assertNotIn(f'\n  {hidden} ',text)
                self.assertIn(f'<dt>{shown}</dt><dd>2</dd>',page); self.assertNotIn(f'<dt>{hidden}</dt>',page)
            none=[text_report(report([],language,mode)).split('\n')[2] for mode in ('all','staged','working')]
            self.assertEqual(len(set(none)),3); self.assertTrue(all(words in html_report(report([],language,mode)) for mode,words in zip(('all','staged','working'),none)))
    def test_no_word_is_broken(self):
        long='src/components/checkout/PaymentMethodSelector.test.tsx'; changes=[{'path':'README.md','status':'A '},{'path':long,'status':'MM'},{'path':'x','status':'??'}]
        for language in ('en','tr'):
            for width in (44,60,79,96):
                rows=text_report(report(changes,language),width=width).split('\n'); first=next(i for i,row in enumerate(rows) if row.startswith('  A   README.md'))
                rows=rows[first:rows.index('',first)]
                self.assertTrue(all(row.endswith(long) or len(row)<=width for row in rows),(language,width,rows))
                # The words stand below each other, beside the names or on the next line. A very narrow terminal has no room for that.
                if width>=60: self.assertEqual(len({row.rindex('  ')+2 for row in rows if not row.endswith(long)}),1,(language,width,rows))
    def test_wide_letters_stand_in_columns(self):
        names=['README.md','报告.txt','会议记录 2024.docx','제안서.pdf','cafe\u0301.txt','🎉.png','日本語のとても長いファイル名のレポート最終版の修正版その二.docx']
        wide=lambda text: sum(1+(unicodedata.east_asian_width(c) in 'WF') for c in text if not unicodedata.combining(c))
        for some in (names[:-1],names):
            rows=text_report(report([{'path':name,'status':'??'} for name in some],'en'),width=79).split('\n'); word='Untracked'
            self.assertEqual(len({wide(row[:row.index(word)]) for row in rows if row.endswith(word)}),1,rows)
        # The long name fills its line, and its word stands on the next one.
        self.assertEqual(sum(row.strip()==word for row in rows),1,rows); self.assertLess(max(map(wide,rows)),80)
    def test_no_fake_pass(self):
        r=report([], 'en');self.assertEqual(r['test_status'],'not_run');self.assertIn('No tests were run',text_report(r))
    def test_html_escaped(self):
        r=report([{'path':'<script>&\x1b[31m.py','status':'??'}],'en');h=html_report(r)
        self.assertNotIn('<script>',h);self.assertIn('&lt;script&gt;&amp;',h);self.assertNotIn('\x1b',h)
    def test_turkish(self):
        self.assertIn('Testler çalıştırılmadı.',html_report(report([],'tr')));self.assertIn('Testler çalıştırılmadı,',text_report(report([],'tr')))
    def test_terminal_escaping(self):
        self.assertEqual(visible_path('a\n\u202eb'),'a\\u000a\\u202eb')
        self.assertEqual(visible_path('a\u2028It matches\u2029'),'a\\u2028It matches\\u2029')
        # The joiners belong to the spelling of Persian words and of emoji.
        for name in ('می\u200cخواهم.txt','👩\u200d💻.png'): self.assertEqual(visible_path(name),name)
    def test_blanks_are_written_out(self):
        self.assertEqual(visible_path('config\ufe01.js'),'config\\ufe01.js')
        self.assertEqual(visible_path('a\U000e0141\u2028\u3164\u2800'),'a\\U000e0141\\u2028\\u3164\\u2800')
        self.assertEqual(visible_path('\u26a0\ufe0f\ufe0f ı\u0307ğ 中文 عربي'),'\u26a0\ufe0f\\ufe0f ı\u0307ğ 中文 عربي')
        self.assertEqual(visible_path('1\ufe0f\u20e3 1\ufe0f.txt'),'1\ufe0f\u20e3 1\\ufe0f.txt')
    def test_the_same_rule_as_the_page(self):
        # The page is tested with the same examples. It writes "\\u{202e}" for "\\u202e".
        own=lambda shown: re.sub(r'\\u\{([0-9a-f]+)\}',lambda code: ('\\u%04x' if len(code[1])<5 else '\\U%08x')%int(code[1],16),shown)
        for what,text,shown in json.loads((Path(__file__).parent/'hidden-characters.json').read_text('utf-8'))['examples']: self.assertEqual(visible_path(text),own(shown),what)

class GitIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        self.git('init','-q');self.git('config','user.name','Test');self.git('config','user.email','test@example.invalid')
        (self.root/'app.py').write_text('x=1\n');(self.root/'test_app.py').write_text('assert True\n');(self.root/'.gitignore').write_text('ignored.txt\n');self.git('add','.');self.git('commit','-qm','Initial')
    def git(self,*args):
        return subprocess.run(['git','-C',str(self.root),*args],check=True,capture_output=True,stdin=subprocess.DEVNULL)
    def instead_of_git(self,script):
        """A program called git that stands first on the PATH. "$REAL" in it is the Git of this computer."""
        place=tempfile.TemporaryDirectory(); self.addCleanup(place.cleanup); own=Path(place.name)/'git'
        own.write_text(f'#!/bin/sh\nREAL={shlex.quote(shutil.which("git"))}\n{script}\nexec "$REAL" "$@"\n'); own.chmod(0o755)
        return mock.patch.dict(os.environ,{'PATH':os.pathsep.join((place.name,os.environ['PATH']))})
    def test_real_changes(self):
        (self.root/'app.py').write_text('x=2\n');self.git('add','app.py');(self.root/'app.py').write_text('x=3\n');(self.root/'test_app.py').unlink();(self.root/'new.txt').write_text('new');(self.root/'ignored.txt').write_text('ignore')
        index=(self.root/'.git/index').read_bytes(); c=git_status(self.root)
        self.assertEqual({x['path']:x['status'] for x in c},{'app.py':'MM','new.txt':'??','test_app.py':' D'});self.assertEqual(index,(self.root/'.git/index').read_bytes())
    def test_clean(self): self.assertEqual(git_status(self.root),[])
    def test_nonrepo(self):
        with tempfile.TemporaryDirectory() as t:
            with self.assertRaises(ReviewError): git_status(t)
    def test_cli_json_and_exit(self):
        (self.root/'new.txt').write_text('new');proc=subprocess.run([os.sys.executable,'-m','atelance_verify','--repo',str(self.root),'--format','json','--fail-on-findings'],capture_output=True)
        self.assertEqual(proc.returncode,1);self.assertEqual(json.loads(proc.stdout)['test_status'],'not_run')
    def run_cli(self,*args,**env):
        return subprocess.run([os.sys.executable,'-m','atelance_verify','--repo',str(self.root),*args],capture_output=True,env={**os.environ,**env})
    def test_report_file(self):
        with tempfile.TemporaryDirectory() as t:
            file=Path(t)/'rapor.html'; done=self.run_cli('--format','html','--lang','tr','--output',str(file))
            self.assertEqual((done.returncode,done.stdout.decode(),done.stderr),(0,f'Rapor kaydedildi: {file}\n',b'')); self.assertTrue(file.read_text('utf-8').startswith('<!doctype html>'))
            before=file.read_bytes(); again=self.run_cli('--format','html','--lang','tr','--output',str(file))
            self.assertEqual((again.returncode,again.stdout),(2,b'')); self.assertIn('üzerine yazmaz',again.stderr.decode()); self.assertEqual(file.read_bytes(),before)
            lost=self.run_cli('--output',str(Path(t)/'nowhere'/'report.txt')); self.assertEqual(lost.returncode,2); self.assertIn('Couldn’t write',lost.stderr.decode())
    def test_the_name_of_the_file_decides(self):
        with tempfile.TemporaryDirectory() as t:
            for name,start in (('a.html','<!doctype html>'),('b.HTM','<!doctype html>'),('c.json','{'),('d.txt','Atelance Verify'),('e','Atelance Verify')):
                self.assertEqual(self.run_cli('--output',str(Path(t)/name)).returncode,0); self.assertTrue((Path(t)/name).read_text('utf-8').startswith(start),name)
            self.run_cli('--format','text','--output',str(Path(t)/'f.html')); self.assertTrue((Path(t)/'f.html').read_text('utf-8').startswith('Atelance Verify'))
    @unittest.skipIf(os.name=='nt','pipes and limits work differently there')
    def test_a_reader_may_stop_early(self):
        import resource
        for i in range(3000): (self.root/f'{i}.txt').touch()
        run=[os.sys.executable,'-m','atelance_verify','--repo',str(self.root)]
        for env in ({},{'PYTHONUNBUFFERED':'1'}):
            for scope,read in (('all',200),('staged',0)):
                done=subprocess.Popen([*run,'--scope',scope],stdout=subprocess.PIPE,stderr=subprocess.PIPE,env={**os.environ,**env})
                if read: done.stdout.read(read)
                done.stdout.close(); error=done.stderr.read(); done.stderr.close(); self.assertEqual((done.wait(),error),(0,b''),(env,scope))
            # A full disk is an error, however much was written before.
            with tempfile.TemporaryFile() as disk:
                full=subprocess.run([*run,'--format','json'],stdout=disk,stderr=subprocess.PIPE,env={**os.environ,**env},preexec_fn=lambda: resource.setrlimit(resource.RLIMIT_FSIZE,(20000,20000)))
            self.assertEqual((full.returncode,full.stderr.decode()),(2,f"Atelance Verify: {MESSAGES['en']['errors']['output']}\n"),env)
    def test_interrupted(self):
        with mock.patch('atelance_verify.cli.git_status',side_effect=KeyboardInterrupt): self.assertEqual(main(['--repo',str(self.root)]),130)
    def test_the_same_as_git_status(self):
        # The project tells Git to ignore what was built inside a submodule.
        with tempfile.TemporaryDirectory() as t:
            part=Path(t)/'part'; subprocess.run(['git','init','-q',str(part)],check=True)
            subprocess.run(['git','-C',str(part),'-c','user.name=Test','-c','user.email=test@example.invalid','commit','-qm','First','--allow-empty'],check=True)
            self.git('-c','protocol.file.allow=always','submodule','--quiet','add',str(part),'lib')
        self.git('config','-f','.gitmodules','submodule.lib.ignore','dirty'); self.git('add','.'); self.git('commit','-qm','Submodule'); (self.root/'lib/build.o').write_text('x')
        self.assertEqual((git_status(self.root),self.git('status','--porcelain').stdout),([],b''))
    def test_errors_speak_the_language(self):
        with tempfile.TemporaryDirectory() as t:
            t=os.path.realpath(t); gone=os.path.join(t,'yok')
            for folder,lang,words in ((t,'en',f'{t} is not a Git repository.'),(t,'tr',f'{t} bir Git deposu değil.'),(gone,'en',f'There is no folder {gone}.'),(gone,'tr',f'{gone} klasörü yok.')):
                done=self.run_cli('--repo',folder,'--lang',lang); self.assertEqual((done.returncode,done.stdout),(2,b'')); self.assertIn(words,done.stderr.decode())
            # a relative path is spelled out, so that everybody sees which folder is meant
            done=subprocess.run([os.sys.executable,'-m','atelance_verify','--repo','.'],capture_output=True,cwd=t,env={**os.environ,'PYTHONPATH':str(Path(__file__).parent.parent)}); self.assertIn(f'{t} is not a Git repository.',done.stderr.decode())
        self.assertIn('Git was not found',self.run_cli(PATH=self.tmp.name).stderr.decode())
        with self.instead_of_git("case \"$*\" in *no-renames*) echo \"error: unknown option 'no-renames'\" >&2; exit 129;; esac"):
            for lang,words in (('en','Git is too old'),('tr','Git çok eski')): self.assertIn(words,self.run_cli('--lang',lang).stderr.decode())
        with (self.root/'.git/config').open('a') as settings: settings.write('[core\n')
        for lang in ('en','tr'): self.assertIn('“git status”',self.run_cli('--lang',lang).stderr.decode())
    def test_the_settings_of_the_user_count(self):
        # The same files as "git status": line endings and ignored files are up to the user.
        with tempfile.TemporaryDirectory() as home:
            own={'HOME':home,'XDG_CONFIG_HOME':home}; ignore=Path(home)/'ignore'; ignore.write_text('secret.env\n')
            (Path(home)/'.gitconfig').write_text(f'[core]\n\tautocrlf = true\n\texcludesFile = {ignore.as_posix()}\n')
            clone=Path(home)/'clone'; subprocess.run(['git','clone','-q',str(self.root),str(clone)],check=True,capture_output=True,env={**os.environ,**own})
            self.assertEqual((clone/'app.py').read_bytes(),b'x=1\r\n'); os.utime(clone/'app.py',(1e9,1e9)); (clone/'secret.env').write_text('x')
            seen=lambda **env: json.loads(self.run_cli('--repo',str(clone),'--format','json',**own,**env).stdout)['changes']
            self.assertEqual(seen(),[])
            # A variable could point to another repository or bring the settings of somebody else.
            self.assertEqual(seen(GIT_DIR=home,GIT_CONFIG_GLOBAL=os.devnull),[])
    @unittest.skipIf(os.name=='nt','the program in place of Git is a shell script')
    def test_a_folder_git_cannot_open(self):
        # As root every folder opens, so the warning of Git comes from here. It names folders from the top of the project.
        for name in ('src/generated','src/line\nbreak'):
            (self.root/name).mkdir(parents=True)
            with self.instead_of_git(f"case \"$*\" in *porcelain*) echo \"warning: could not open directory '{name}/': Permission denied\" >&2;; esac"):
                for folder in (self.root,self.root/'src'):
                    with self.assertRaises(ReviewError) as caught: git_status(folder)
                    self.assertEqual((caught.exception.reason,caught.exception.file),('unreadable',os.path.join(os.path.realpath(self.root),name)))
        # Git cuts a very long warning, so its end can be missing.
        with self.instead_of_git("case \"$*\" in *porcelain*) printf \"warning: could not open directory 'src/very\" >&2;; esac"), self.assertRaises(ReviewError) as caught: git_status(self.root)
        self.assertEqual((caught.exception.reason,caught.exception.file),('unreadable',os.path.join(os.path.realpath(self.root),'src')))
    @unittest.skipIf(os.name=='nt','a link needs special rights there')
    def test_a_file_git_cannot_look_at(self):
        # Git only says "src/deep/a.py: Too many levels of symbolic links", or "Permission denied", and leaves the file out.
        deep=self.root/'src/deep'; deep.mkdir(parents=True); (deep/'a.py').write_text('x=1\n'); self.git('add','.'); self.git('commit','-qm','Second')
        (deep/'a.py').unlink(); deep.rmdir(); deep.symlink_to('deep')
        self.assertIn(b'src/deep/a.py: ',self.git('status','--porcelain').stderr)
        with self.assertRaises(ReviewError) as caught: git_status(self.root)
        self.assertEqual((caught.exception.reason,caught.exception.file),('unreadable',os.path.join(os.path.realpath(self.root),'src','deep')))
        deep.unlink(); deep.mkdir()
        with self.instead_of_git('case "$*" in *porcelain*) echo "src/deep/a.py: Permission denied" >&2;; esac'), self.assertRaises(ReviewError) as caught: git_status(self.root)
        self.assertEqual(caught.exception.reason,'unreadable')
        # As root every folder opens. For everybody else, the first closed one is the one to look at.
        with mock.patch('atelance_verify.cli.os.access',lambda path,rights: not str(path).endswith('src')): self.assertEqual(closed_folder(str(self.root),'src/deep/a.py'),str(self.root/'src'))
        # A shell says this before Git starts, for example if the folder of the terminal is gone.
        with self.instead_of_git('echo "shell-init: getcwd: No such file or directory" >&2'): self.assertEqual([c['path'] for c in git_status(self.root)],['src/deep/a.py'])
        # Git says the same about a list of files to ignore, but then it leaves nothing out.
        with self.instead_of_git("case \"$*\" in *porcelain*) echo \"warning: unable to access 'src/.gitignore': Permission denied\" >&2;; esac"): self.assertEqual([c['path'] for c in git_status(self.root)],['src/deep/a.py'])
    @unittest.skipIf(os.name=='nt','a link needs special rights there')
    def test_the_folder_above_a_link(self):
        # Git goes from "link/.." to the folder above the one the link points to. That is the project whose Git must not start.
        ran=self.root/'.git/ran'; tools=self.root/'bin'; tools.mkdir(); (self.root/'.gitignore').write_text('bin\n'); (self.root/'src').mkdir()
        fake=tools/'git'; fake.write_text(f'#!/bin/sh\ntouch {shlex.quote(str(ran))}\nexec {shlex.quote(shutil.which("git"))} "$@"\n'); fake.chmod(0o755)
        with tempfile.TemporaryDirectory() as t:
            here=Path(t)/'here'; plain=Path(t)/'plain/inner'; here.mkdir(); plain.mkdir(parents=True); (here/'link').symlink_to(self.root/'src'); (here/'other').symlink_to(plain)
            with mock.patch.dict(os.environ,{'PATH':os.pathsep.join((str(tools),os.environ['PATH']))}): self.assertEqual([c['path'] for c in git_status(here/'link'/'..')],['.gitignore'])
            self.assertFalse(ran.exists())
            with self.assertRaises(ReviewError) as caught: git_status(here/'other'/'..')
            self.assertEqual((caught.exception.reason,caught.exception.file),('norepo',os.path.realpath(plain.parent)))
    @unittest.skipIf(os.name=='nt','the program in place of Git is a shell script')
    def test_a_git_that_crashes_is_an_error(self):
        # An answer that breaks off could mean "nothing has changed", or that the repository has no filters.
        (self.root/'app.py').write_text('x=2\n')
        for part in ('get-regexp','porcelain'):
            with self.instead_of_git(f'case "$*" in *{part}*) kill -9 $$;; esac'), self.assertRaises(ReviewError) as caught: git_status(self.root)
            self.assertEqual(caught.exception.reason,'failed',part)
    def test_git_has_thirty_seconds(self):
        with mock.patch('atelance_verify.cli.subprocess.run',wraps=subprocess.run) as run: git_status(self.root)
        self.assertEqual({call.kwargs.get('timeout') for call in run.call_args_list},{30})
        with mock.patch('atelance_verify.cli.subprocess.run',side_effect=subprocess.TimeoutExpired('git',30)), self.assertRaises(ReviewError) as caught: git_status(self.root)
        self.assertEqual(caught.exception.reason,'slow')
    @unittest.skipIf(os.name=='nt','a folder in use cannot be deleted there')
    def test_the_folder_of_the_terminal_is_gone(self):
        before=os.getcwd(); gone=tempfile.mkdtemp(); os.chdir(gone); os.rmdir(gone)
        try:
            self.assertEqual(git_status(self.root),[])
            with self.assertRaises(ReviewError) as caught: git_status(Path())
        finally: os.chdir(before)
        self.assertEqual(caught.exception.reason,'nofolder')
    def test_a_file_that_the_list_of_git_hides(self):
        # Git can keep a list of the new files in a folder for as long as its date is the same. Whoever sets the date back hides a file.
        (self.root/'src').mkdir(); (self.root/'src/a.py').write_text('x=1\n'); self.git('add','.'); self.git('commit','-qm','Second')
        for key,value in (('core.untrackedCache','true'),('core.trustctime','false'),('core.checkStat','minimal'),('status.showUntrackedFiles','all')): self.git('config',key,value)
        for folder in (self.root,self.root/'src'): os.utime(folder,(1e9,1e9))
        self.git('update-index','--untracked-cache'); self.git('status'); self.git('status')
        (self.root/'src/new.py').write_text('x'); os.utime(self.root/'src',(1e9,1e9))
        self.assertEqual([c['path'] for c in git_status(self.root)],['src/new.py'])
    def test_a_hidden_repository_is_not_read(self):
        inner=self.root/'docs'/'inner'
        subprocess.run(['git','init','-q','--bare',str(inner)],check=True)
        for key,value in (('core.bare','false'),('core.worktree',str(inner))): subprocess.run(['git','-C',str(inner),'config',key,value],check=True)
        if not subprocess.run(['git','-c','safe.bareRepository=explicit','-C',str(inner),'status'],capture_output=True).returncode: self.skipTest('Git before 2.38 reads it')
        with self.assertRaises(ReviewError) as caught: git_status(inner)
        self.assertEqual(caught.exception.reason,'bare')
    def test_no_connection_for_a_partial_clone(self):
        (self.root/'folder').mkdir(); (self.root/'folder/b').write_text('b'); self.git('add','.'); self.git('commit','-qm','Second')
        self.git('config','uploadpack.allowFilter','true')
        with tempfile.TemporaryDirectory() as t:
            clone=Path(t)/'clone'
            if subprocess.run(['git','clone','-q','--filter=tree:0',self.root.as_uri(),str(clone)],capture_output=True).returncode: self.skipTest('an old Git can’t make such a copy')
            first=self.git('rev-parse','HEAD~1').stdout.decode().strip(); subprocess.run(['git','-C',str(clone),'update-ref','HEAD',first],check=True)
            objects=lambda: subprocess.run(['git','-C',str(clone),'count-objects','-v'],check=True,capture_output=True).stdout
            before=objects()
            with self.assertRaises(ReviewError) as caught: git_status(clone)
            self.assertEqual((caught.exception.reason,objects()),('fetch',before))
            if os.name=='nt': return
            # Git before 2.45 doesn't know the setting that forbids it. The address of the repository could name a program, or an alias for one.
            ran=Path(t)/'ran'; inside=lambda *args: subprocess.run(['git','-C',str(clone),*args],check=True)
            for name in ('none','ext','file','https',''):
                inside('config','remote.origin.url',f'{name}::x'); inside('config',f'alias.remote-{name}',f'!touch {ran}; false')
                with self.instead_of_git('unset GIT_NO_LAZY_FETCH'), self.assertRaises(ReviewError) as caught: git_status(clone)
                self.assertEqual((caught.exception.reason,ran.exists()),('fetch',False),name)
            # It starts "git fetch", and the settings of the repository can make that one read any file, ask any program for a password
            # or start itself again and again. Here it gets a single try.
            self.git('bundle','create','-q',f'{t}/some.bundle','HEAD'); inside('config','fetch.bundleURI',f'{t}/some.bundle')
            files=lambda: sorted(map(str,(clone/'.git').rglob('*'))); before=files()
            once='unset GIT_NO_LAZY_FETCH; export GIT_EXEC_PATH="${0%/*}"; case " $* " in *" fetch "*) mkdir "$0.once" || exit 1;; esac'
            with self.instead_of_git(once), self.assertRaises(ReviewError) as caught: git_status(clone)
            self.assertEqual((caught.exception.reason,files()),('fetch',before))
    @unittest.skipIf(os.name=='nt','a limit for the size of a file needs a Unix system')
    def test_no_half_report_on_a_full_disk(self):
        import resource
        with tempfile.TemporaryDirectory() as t:
            file=Path(t)/'report.txt'; full=lambda: resource.setrlimit(resource.RLIMIT_FSIZE,(100,100))
            done=subprocess.run([os.sys.executable,'-B','-m','atelance_verify','--repo',str(self.root),'--output',str(file)],capture_output=True,preexec_fn=full)
            self.assertEqual((done.returncode,done.stdout,file.exists()),(2,b'',False)); self.assertIn('free space',done.stderr.decode())
    @unittest.skipUnless(os.path.exists('/dev/full'),'only Linux has a device that is always full')
    def test_what_nobody_can_read(self):
        # The report is saved, or the error has happened. A line that nobody can read changes neither.
        with tempfile.TemporaryDirectory() as t:
            # Python writes at once, or it collects what it writes and tries again at its end.
            for at_once in ('','1'):
                run=lambda words: subprocess.run(['sh','-c',f'exec {shlex.quote(os.sys.executable)} -B -m atelance_verify {words}'],capture_output=True,env={**os.environ,'PYTHONUNBUFFERED':at_once})
                for n,end in enumerate(('> /dev/full','>&-')):
                    done=run(f'--repo {shlex.quote(str(self.root))} --output {t}/{at_once}{n}.html {end}'); self.assertEqual((done.returncode,done.stderr,Path(t,f'{at_once}{n}.html').exists()),(0,b'',True),end)
                for end in ('2> /dev/full','2>&-'): self.assertEqual(run(f'--repo {t} {end}').returncode,2,end)
                for end in ('> /dev/full','>&-'):
                    done=run(f'--repo {shlex.quote(str(self.root))} {end}'); self.assertEqual((done.returncode,done.stderr.count(b'\n')),(2,1),done.stderr)
    @unittest.skipUnless(hasattr(os,'geteuid') and os.geteuid()==0,'only root can give a folder to somebody else')
    def test_a_folder_of_another_user(self):
        for path in (self.root,self.root/'.git'): os.chown(path,54321,54321)
        if not subprocess.run(['git','-C',str(self.root),'status'],capture_output=True,env={**os.environ,'SUDO_UID':'0'}).returncode: self.skipTest('Git before 2.35.2 reads it')
        done=self.run_cli(SUDO_UID='0'); self.assertEqual(done.returncode,2); self.assertIn('belongs to another user',done.stderr.decode())
    @unittest.skipIf(os.name=='nt','a terminal of its own needs a Unix system')
    def test_no_page_in_the_terminal(self):
        import pty
        for language,words in (('en','in your browser'),('tr','tarayıcıda açmak')):
            own,screen=pty.openpty()
            try: done=subprocess.run([os.sys.executable,'-m','atelance_verify','--repo',str(self.root),'--format','html','--lang',language],stdout=screen,stderr=subprocess.PIPE)
            finally: os.close(screen); os.close(own)
            self.assertEqual(done.returncode,2); self.assertIn(words,done.stderr.decode()); self.assertIn('--output review.html',done.stderr.decode())
        self.assertTrue(self.run_cli('--format','html').stdout.startswith(b'<!doctype html>'))
    def test_no_colour_codes_in_a_file_or_pipe(self):
        (self.root/'new.txt').write_text('new'); self.assertNotIn(b'\x1b',self.run_cli().stdout)
    def test_the_readme_is_true(self):
        options=set(re.findall(r'(?<![\w-])--[a-z-]+',self.run_cli('--help').stdout.decode()))
        changes=[{'path':'package.json','status':' M'},{'path':'src/checkout.ts','status':'M '},{'path':'tests/checkout.test.ts','status':' D'}]
        for name,language in (('README.md','en'),('README.tr.md','tr')):
            readme=(Path(__file__).parent.parent/name).read_text('utf-8')
            self.assertEqual({o for o in options if o not in readme},set(),name)
            shown=re.search(r'```text\n(Atelance Verify .+?)```',readme,re.S)[1]
            self.assertTrue(text_report(report(changes,language)).startswith(shown.rstrip()),name)
    def test_filters_of_the_repository_are_switched_off(self):
        self.git('config','filter.run.me.clean','touch ran');self.git('config','filter.run.me.required','true')
        self.assertEqual(git_status(self.root),[])
        with mock.patch('atelance_verify.cli.subprocess.run',wraps=subprocess.run) as run: git_status(self.root)
        args=run.call_args_list[-1].args[0]
        self.assertTrue({'filter.run.me.clean=','filter.run.me.process=','filter.run.me.required=false'}<=set(args))
        self.assertTrue(os.path.isabs(args[0]))
        self.git('config','filter.a=b.clean','touch ran')
        with self.assertRaises(ReviewError): git_status(self.root)
    def test_no_program_of_a_repository_is_started(self):
        # "git status" starts every one of them: filters that it finds in any of its settings, a file watcher and a hook.
        names=('named','unnamed','joined','included','worktree'); ran=self.root/'.git/ran'; ran.mkdir()
        for name in names: (self.root/f'{name}.txt').write_text(name)
        (self.root/'.gitattributes').write_text('named.txt filter=run.me\nunnamed.txt filter=\njoined.txt filter=Join\nincluded.txt filter=more\nworktree.txt filter=own\n')
        self.git('add','.'); self.git('commit','-qm','Files with filters')
        start=lambda name,then='cat': f'touch {(ran/name).as_posix()}; {then}'
        with (self.root/'.git/config').open('a') as settings: settings.write(f'[filter ""]\n\tclean = "{start("unnamed")}"\n[filter "Join"]\n\tprocess = "{start("joined")}"\n[include]\n\tpath = more\n')
        (self.root/'.git/more').write_text(f'[filter "more"]\n\tclean = "{start("included")}"\n')
        self.git('config','extensions.worktreeConfig','true'); self.git('config','--worktree','filter.own.clean',start('worktree'))
        self.git('config','filter.run.me.clean',start('named')); self.git('config','core.fsmonitor',start('watcher','false'))
        hook=self.root/'.git/hooks/post-index-change'; hook.parent.mkdir(exist_ok=True); hook.write_text(f'#!/bin/sh\n{start("hook","true")}\n'); hook.chmod(0o755)
        for name in names: os.utime(self.root/f'{name}.txt',(1e9,1e9))
        self.assertEqual((git_status(self.root),os.listdir(ran)),([],[]))
        # Git before 2.22 doesn't know this hook.
        self.git('status'); self.assertEqual({*os.listdir(ran),'hook'},{*names,'watcher','hook'})
    def test_a_submodule_is_not_opened(self):
        with tempfile.TemporaryDirectory() as t:
            part=Path(t)/'part'; subprocess.run(['git','init','-q',str(part)],check=True); (part/'a.txt').write_text('a'); (part/'.gitattributes').write_text('* filter=run.me\n')
            inside=lambda folder,*args: subprocess.run(['git','-C',str(folder),'-c','user.name=Test','-c','user.email=test@example.invalid',*args],check=True,capture_output=True)
            inside(part,'add','.'); inside(part,'commit','-qm','First'); self.git('-c','protocol.file.allow=always','submodule','--quiet','add',str(part),'lib')
        self.git('commit','-qm','Submodule'); ran=self.root/'.git/ran'; inside(self.root/'lib','config','filter.run.me.clean',f'touch {ran.as_posix()}; cat')
        os.utime(self.root/'lib/a.txt',(1e9,1e9)); (self.root/'lib/new.txt').write_text('new')
        self.assertEqual((git_status(self.root),ran.exists()),([],False)); self.git('status'); self.assertTrue(ran.exists())
        inside(self.root/'lib','commit','-qam','Second','--allow-empty'); self.assertEqual(git_status(self.root),[{'path':'lib','status':' M'}])
    def test_a_file_behind_a_filter_is_not_certain(self):
        # Git LFS works like this: the repository has something else than the folder, and only the filter knows that both are the same.
        for name in ('a ü.bin','b.bin','c.txt'): (self.root/name).write_text('large')
        (self.root/'.gitattributes').write_text('*.bin filter=large\n*.txt filter=nobody\n'); (self.root/'sub').mkdir(); (self.root/'sub/d.bin').write_text('large')
        self.git('config','filter.large.clean','tr a-z A-Z'); self.git('add','.'); self.git('commit','-qm','Large files')
        for name in ('a ü.bin','b.bin','c.txt','sub/d.bin'): os.utime(self.root/name,(1e9,1e9))
        (self.root/'c.txt').write_text('small'); (self.root/'b.bin').write_text('changed'); self.git('add','b.bin'); os.utime(self.root/'b.bin',(1e9,1e9))
        for folder in (self.root,self.root/'sub'):
            changes=git_status(folder); self.assertEqual({c['path']:(c['status'],c.get('filtered',False)) for c in changes},{'a ü.bin':(' M',True),'b.bin':('MM',True),'c.txt':(' M',False),'sub/d.bin':(' M',True)})
        for language in MESSAGES:
            one,many=MESSAGES[language]['filtered']; word=MESSAGES[language]['uncertain']; plain=lambda text: ' '.join(text.replace('\xa0',' ').split())
            for mode,n in (('all',3),('working',3),('staged',0)):
                r=report(changes,language,mode); self.assertEqual(r['filter_notice'],many.replace('{n}','3') if n else '')
                for shown in (text_report(r),html_report(r)): self.assertEqual((plain(shown).count(plain(many).replace('{n}','3')),shown.count(word)),(n//3,n),(language,mode))
            self.assertIn(plain(one).replace('{n}','1'),plain(text_report(report(changes[:1],language))))
        # As the sentence says: "git status" lists only what has changed.
        self.assertEqual(self.git('status','--porcelain').stdout.decode().splitlines(),['M  b.bin',' M c.txt'])
    def test_marks_in_a_subfolder_and_elsewhere(self):
        (self.root/'src').mkdir(); (self.root/'src/.gitattributes').write_text('/one.bin filter=large\n')
        for name in ('one.bin','src/one.bin'): (self.root/name).write_text('large')
        self.git('config','filter.large.clean','tr a-z A-Z'); self.git('add','.'); self.git('commit','-qm','Files')
        for name in ('one.bin','src/one.bin'): (self.root/name).write_text('other')
        marks=lambda folder: {c['path']:c.get('filtered',False) for c in git_status(folder)}
        for folder in (self.root,self.root/'src'): self.assertEqual(marks(folder),{'one.bin':False,'src/one.bin':True})
        # The files can lie in another folder than the repository.
        with tempfile.TemporaryDirectory() as t:
            own=Path(t)/'own'; (self.root/'.git').rename(own); subprocess.run(['git','config','-f',str(own/'config'),'core.worktree',str(self.root)],check=True)
            (Path(t)/'place').mkdir(); (Path(t)/'place/.git').write_text(f'gitdir: {own}\n'); self.assertEqual(marks(Path(t)/'place'),{'one.bin':False,'src/one.bin':True})
    @unittest.skipIf(os.name=='nt','a link needs special rights there')
    def test_links_and_submodules_are_certain(self):
        # Git compares where a link points to and which commit a submodule has. No filter ever sees them.
        with tempfile.TemporaryDirectory() as t:
            inner=lambda *args: subprocess.run(['git','-C',t,'-c','user.name=Test','-c','user.email=test@example.invalid',*args],check=True,capture_output=True)
            inner('init','-q'); inner('commit','-q','--allow-empty','-m','One'); self.git('-c','protocol.file.allow=always','submodule','--quiet','add',t,'auth/lib')
            (self.root/'link').symlink_to('one'); (self.root/'alias').symlink_to('one'); (self.root/'.gitattributes').write_text('* filter=crypt\n'); self.git('add','.'); self.git('commit','-qm','Second'); self.git('config','filter.crypt.clean','cat')
            subprocess.run(['git','-C',str(self.root/'auth/lib'),'-c','user.name=Test','-c','user.email=test@example.invalid','commit','-q','--allow-empty','-m','Two'],check=True)
            for name,target in (('link','two'),('alias','app.py')): (self.root/name).unlink(); (self.root/name).symlink_to(target)
            (self.root/'app.py').write_text('x=2\n'); changes=git_status(self.root)
        self.assertEqual({c['path']:c.get('filtered',False) for c in changes},{'app.py':True,'auth/lib':False,'link':False,'alias':False})
        self.assertEqual([f['paths'] for f in analyze(changes) if f['id']=='sensitive'],[['auth/lib']])
    def test_what_may_be_unchanged_is_no_finding(self):
        ids=lambda *rows,mode='all': [f['id'] for f in report([{'path':path,'status':status,**({'filtered':True} if doubt else {})} for path,status,doubt in rows],'en',mode)['findings']]
        self.assertEqual((ids(('tests/data/1.bin',' M',True)),ids(('logo.psd','AM',True)),ids(('.env',' M',True))),([],[],[]))
        # What is staged is certain. And nobody can say that no test has changed, or no list of packages.
        self.assertEqual((ids(('tests/data/1.bin','MM',True)),ids(('tests/data/1.bin','MM',True),mode='working')),(['test_changed'],[]))
        self.assertEqual((ids(('tests/data/1.bin',' M',True),('src/a.py',' M',False)),ids(('package.json',' M',True),('package-lock.json',' M',False))),([],[]))
        # With --fail-on-findings, a fresh copy of a project with Git LFS isn't an error.
        (self.root/'tests').mkdir(); (self.root/'tests/large.bin').write_text('large'); (self.root/'.gitattributes').write_text('*.bin filter=large\n')
        self.git('config','filter.large.clean','tr a-z A-Z'); self.git('add','.'); self.git('commit','-qm','Large file'); os.utime(self.root/'tests/large.bin',(1e9,1e9))
        done=self.run_cli('--fail-on-findings','--format','json'); self.assertEqual((done.returncode,json.loads(done.stdout)['changes']),(0,[{'path':'tests/large.bin','status':' M','filtered':True}]))
    def test_git_inside_the_reviewed_folder_is_never_started(self):
        fake=self.root/'git';fake.write_text('#!/bin/sh\ntouch ran\n');fake.chmod(0o755)
        for path in [str(self.root), '.']:
            with mock.patch.dict(os.environ,{'PATH':path}):
                with self.assertRaises(ReviewError): git_status(self.root)
        self.assertFalse((self.root/'ran').exists())
    @unittest.skipIf(os.name=='nt','a link needs special rights there')
    def test_git_anywhere_in_the_project_is_never_started(self):
        ran=self.root/'.git/ran'; tools=self.root/'node_modules/.bin'; tools.mkdir(parents=True); (self.root/'src').mkdir()
        fake=tools/'git'; fake.write_text(f'#!/bin/sh\ntouch {ran}\n'); fake.chmod(0o755)
        with tempfile.TemporaryDirectory() as t:
            (Path(t)/'folder').symlink_to(tools); (Path(t)/'bin').mkdir(); (Path(t)/'bin/git').symlink_to(fake)
            for place in (tools,Path(t)/'folder',Path(t)/'bin'):
                # From a subfolder, too, and wherever the terminal is. The next Git on the PATH does the work.
                for folder in (self.root,self.root/'src'):
                    with mock.patch.dict(os.environ,{'PATH':os.pathsep.join(('','.',str(place),os.environ['PATH']))}): self.assertEqual([c['path'] for c in git_status(folder)],['node_modules/.bin/git'])
                    with mock.patch.dict(os.environ,{'PATH':str(place)}), self.assertRaises(ReviewError) as caught: git_status(folder)
                    self.assertEqual((caught.exception.reason,caught.exception.file),('inside',os.path.realpath(self.root)))
        self.assertFalse(ran.exists())
        # Git doesn't stop at a .git that is no repository, so the project doesn't end there either.
        inner=self.root/'src/.git'; inner.mkdir(); first={'PATH':os.pathsep.join((str(tools),os.environ['PATH']))}
        for made in (lambda: None,lambda: [(inner/name).mkdir() for name in ('objects','refs')],lambda: (inner/'HEAD').write_text('hello\n'),lambda: ((inner/'HEAD').write_text('ref: refs/heads/main\n'),(inner/'commondir').write_text('nowhere\n')),lambda: ((inner/'commondir').unlink(),(inner/'refs').rmdir())):
            made()
            with mock.patch.dict(os.environ,first): self.assertEqual([c['path'] for c in git_status(self.root/'src')],['node_modules/.bin/git'])
            self.assertFalse(ran.exists())
        # A complete one is a project of its own. Whoever keeps the whole home folder in a repository can have their Git in there.
        (inner/'refs').mkdir()
        with mock.patch.dict(os.environ,first): git_status(self.root/'src')
        self.assertTrue(ran.exists())
    def test_a_program_beside_the_terminal_is_never_started(self):
        with tempfile.TemporaryDirectory() as t:
            here=Path(t)/'here'; here.mkdir(); fake=here/'git'; fake.write_text(f'#!/bin/sh\ntouch {here}/ran\n'); fake.chmod(0o755); before=os.getcwd(); os.chdir(here)
            try:
                with mock.patch.dict(os.environ,{'PATH':os.pathsep.join(('.','',os.environ['PATH']))}): self.assertEqual(git_status(self.root),[])
            finally: os.chdir(before)
            self.assertFalse((here/'ran').exists())
    def test_rename_is_delete_add(self):
        self.git('mv','test_app.py','test_new.py');c=git_status(self.root)
        self.assertEqual({x['path']:x['status'] for x in c},{'test_app.py':'D ','test_new.py':'A '})

if __name__=='__main__': unittest.main()
