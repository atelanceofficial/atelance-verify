import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from atelance_verify.cli import analyze, git_status, html_report, parse_status, report, ReviewError, text_report, visible_path

class Rules(unittest.TestCase):
    def test_nul_paths(self):
        self.assertEqual(parse_status(b' M a\n b.py\0?? file name\0'), [{'path':'a\n b.py','status':' M'},{'path':'file name','status':'??'}])
    def test_invalid(self):
        for data in [b' M no-end', b'x\0', b'R  a\0']:
            with self.assertRaises(ReviewError): parse_status(data)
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
    def test_no_fake_pass(self):
        r=report([], 'en');self.assertEqual(r['test_status'],'not_run');self.assertIn('not run',text_report(r))
    def test_html_escaped(self):
        r=report([{'path':'<script>&\x1b[31m.py','status':'??'}],'en');h=html_report(r)
        self.assertNotIn('<script>',h);self.assertIn('&lt;script&gt;&amp;',h);self.assertNotIn('\x1b',h)
    def test_turkish(self):
        self.assertIn('Testler çalıştırılmadı',html_report(report([],'tr')))
    def test_terminal_escaping(self):
        self.assertEqual(visible_path('a\n\u202eb'),'a\\u000a\\u202eb')

class GitIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.root=Path(self.tmp.name)
        self.git('init','-q');self.git('config','user.name','Test');self.git('config','user.email','test@example.invalid')
        (self.root/'app.py').write_text('x=1\n');(self.root/'test_app.py').write_text('assert True\n');(self.root/'.gitignore').write_text('ignored.txt\n');self.git('add','.');self.git('commit','-qm','Initial')
    def git(self,*args):
        return subprocess.run(['git','-C',str(self.root),*args],check=True,capture_output=True)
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
    def test_rename_is_delete_add(self):
        self.git('mv','test_app.py','test_new.py');c=git_status(self.root)
        self.assertEqual({x['path']:x['status'] for x in c},{'test_app.py':'D ','test_new.py':'A '})

if __name__=='__main__': unittest.main()
