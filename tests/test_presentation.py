import unittest
from atelance_verify.cli import report, html_report, select_changes

class Presentation(unittest.TestCase):
    def setUp(self):
        self.changes = [{'path':'src/app.py','status':'MM'}, {'path':'tests/test_app.py','status':' D'}, {'path':'new.txt','status':'??'}, {'path':'conflict','status':'UU'}]
    def test_staged_scope(self):
        self.assertEqual(select_changes(self.changes,'staged'), [{'path':'src/app.py','status':'M '},{'path':'conflict','status':'UU'}])
    def test_working_scope(self):
        self.assertEqual(select_changes(self.changes,'working'), [{'path':'src/app.py','status':' M'},*self.changes[1:]])
    def test_no_mutation(self):
        select_changes(self.changes,'staged'); self.assertEqual(self.changes[0]['status'],'MM')
    def test_stage_findings(self):
        r=report(self.changes,'en','staged'); self.assertEqual(r['review_mode'],'staged'); self.assertNotIn('test_removed',[x['id'] for x in r['findings']])
    def test_accessible_checklist(self):
        s=html_report(report(self.changes,'en'));self.assertIn('type="checkbox"',s);self.assertIn('for="review-0"',s);self.assertIn('scope="col"',s);self.assertNotIn('<script',s)
    def test_conflict_priority(self):
        s=html_report(report(self.changes,'en'));self.assertLess(s.index('Unresolved Git conflict'),s.index('Untracked paths exist'))
    def test_empty(self):
        s=html_report(report([],'tr'));self.assertIn('Bu kapsamda gösterilecek değişiklik yok.',s);self.assertNotIn('type="checkbox"',s)
    def test_modes(self):
        s=html_report(report(self.changes,'en','staged'));self.assertIn('Staged only',s)
