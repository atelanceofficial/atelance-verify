import json
import re
import runpy
import unittest
from html.parser import HTMLParser
from pathlib import Path

from atelance_verify.cli import WIDTH, analyze, html_report, in_colour, report, select_changes, text_report
from atelance_verify.messages import MESSAGES
from atelance_verify.presentation import OPEN, kind_of

ROOT = Path(__file__).resolve().parent.parent


class Page(HTMLParser):
    """The tags of a report and the text a reader sees, without the style sheet."""
    def __init__(self, page):
        super().__init__()
        self.tags, self.words, self.open, self.crossed = [], [], [], []
        self.feed(page)
        self.text = " ".join(" ".join(self.words).split())
    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag not in {'meta', 'input', 'wbr'}:
            self.open.append(tag)
    def handle_endtag(self, tag):
        if self.open.pop() != tag:
            self.crossed.append(tag)
    def handle_startendtag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
    def handle_data(self, data):
        if "style" not in self.open:
            self.words.append(data)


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
        s=Page(html_report(report(self.changes,'en'))).text;self.assertLess(s.index('There is a merge conflict'),s.index('New files Git doesn’t track'))
    def test_empty(self):
        s=html_report(report([],'tr'));self.assertIn('Değişiklik bulunmadı. <em>Testler çalıştırılmadı.</em>',s);self.assertIn('Özellikle bakman gereken bir şey bulunmadı.',s);self.assertNotIn('type="checkbox"',s);self.assertNotIn('<table',s)
    def test_modes(self):
        s=Page(html_report(report(self.changes,'en','staged'))).text;self.assertIn('Staged changes',s);self.assertIn('Only staged changes and conflicts are listed.',s)

    def test_works_alone(self):
        """One file, no scripts, and not a single address to load or to open."""
        for language in MESSAGES:
            page=html_report(report(self.changes,language)); tags=Page(page).tags
            self.assertFalse([tag for tag,_ in tags if tag in {'script','img','iframe','link','object','embed','form','a','base'}])
            self.assertFalse([name for _,attrs in tags for name in attrs if name in {'src','href','srcset','action','style'} or name.startswith('on')])
            self.assertEqual({address[:23] for address in re.findall(r'url\(([^)]*)\)',page)},{'data:font/woff2;base64,'})
            self.assertNotIn('@import',page); self.assertNotIn('://',page)
            policy=next(attrs['content'] for tag,attrs in tags if attrs.get('http-equiv')=='Content-Security-Policy')
            self.assertEqual(policy,"default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'")
            self.assertEqual(next(attrs['lang'] for tag,attrs in tags if tag=='html'),language)
            self.assertNotIn('src/app.py',re.search('<title>.*</title>',page)[0])
    def test_every_tag_is_closed(self):
        page=Page(html_report(report(self.changes,'tr'),example=True)); self.assertEqual((page.open,page.crossed),([],[]))
    def test_rows_name_the_change(self):
        page=html_report(report(self.changes,'en'))
        self.assertEqual(re.findall('<tr data-kind="(.*?)">',page),['changed','removed','untracked','conflict'])
        self.assertIn('partly staged',page); self.assertIn('>·D<',page)
    def test_kinds(self):
        for status,kind in {' M':'changed','M ':'changed','T ':'changed','A ':'added','AM':'added',' D':'removed','D ':'removed','MD':'removed','AD':'removed','??':'untracked','UU':'conflict','AA':'conflict','DD':'conflict'}.items():
            self.assertEqual(kind_of(status),kind,status)
    def test_long_finding_is_folded(self):
        for n,folded in ((OPEN,False),(OPEN+1,True)):
            page=html_report(report([{'path':f'src/{i:03}.py','status':' M'} for i in range(n)],'en'))
            self.assertEqual(f'<summary>{n} files</summary>' in page,folded); self.assertEqual(page.count('<bdi>000.py</bdi>'),2)
    def test_thousands(self):
        changes=[{'path':f'{i}.md','status':'??'} for i in range(1204)]
        self.assertIn('1,204 files aren’t committed yet',html_report(report(changes,'en'))); self.assertIn('Commit edilmemiş 1.204 dosya var',text_report(report(changes,'tr')))
    def test_hidden_characters_are_spelled_out(self):
        page=html_report(report([{'path':'a\u202eb"\'.py','status':'??'}],'en')); self.assertNotIn('\u202e',page); self.assertIn('a\\u202eb&quot;&#x27;.py',page)

    def test_colours_only_add_codes(self):
        for language in MESSAGES:
            r=report(self.changes,language); coloured=text_report(r,in_colour)
            self.assertIn('\x1b[',coloured); self.assertEqual(re.sub(r'\x1b\[\d+m','',coloured),text_report(r)); self.assertNotIn('\x1b',text_report(r))
    def test_lines_fit_the_terminal(self):
        for language in MESSAGES:
            for width in (60,WIDTH):
                text=text_report(report(self.changes,language),width=width)
                # Names of files are never broken.
                self.assertLessEqual(max(len(line) for line in text.splitlines() if not re.match('  [ MADTU?]{2}  ',line)),width); self.assertIn('“git add”',text); self.assertNotIn('\xa0',text)
            # Nothing is lost by breaking the lines.
            self.assertEqual(text_report(report(self.changes,language),width=60).split(),text_report(report(self.changes,language),width=WIDTH).split())
    def test_languages_say_the_same(self):
        def shape(x): return {k:shape(v) for k,v in x.items()} if isinstance(x,dict) else len(x) if isinstance(x,tuple) else str
        self.assertEqual(shape(MESSAGES['en']),shape(MESSAGES['tr']))
    def test_same_words_as_the_site(self):
        for language,m in MESSAGES.items():
            site=json.loads((ROOT/'src'/'content'/f'{language}.json').read_text('utf-8'))['app']
            self.assertEqual({k:list(v) for k,v in m['findings'].items()},site['changes']['findings'])
            for kind,words in m['kinds'].items():
                there=site['changes']['kinds'].get(kind) or [site['versions'][part][kind] for part in ('kinds','filters')]
                self.assertEqual(list(words),there)
            self.assertEqual(list(m['staged']),site['changes']['staged'])
            self.assertEqual({'one':m['found'][0],'other':m['found'][1]},site['changes']['uncommitted'])
            for scope in ('staged','working'): self.assertEqual(m['scopes'][scope][1].strip(),site['changes']['only'][scope])
            page=json.loads((ROOT/'src'/'content'/f'{language}.json').read_text('utf-8'))['bench']['git']['codesText']
            self.assertTrue(re.sub('`(.*?)`',r'“\1”',page).startswith(m['codes_text']))
    def test_order_of_findings(self):
        """The browser tool shows findings in the order that review-engine.js lists them."""
        order=re.search(r'groups = Object\.fromEntries\("(.*?)"',(ROOT/'site'/'review-engine.js').read_text('utf-8'))[1].split()
        changes=[{'path':p,'status':s} for p,s in (('c','UU'),('test_a.py',' D'),('test_b.py',' M'),('.env',' M'),('package.json',' M'),('p','MM'),('n','??'))]
        self.assertEqual([f['id'] for f in analyze(changes)],[i for i in order if i not in {'lock_only','no_test_change'}])
        self.assertEqual(set(order),set(MESSAGES['en']['findings']))
    def test_samples_are_current(self):
        for file,page in runpy.run_path(str(ROOT/'src'/'demo.py'))['pages']():
            self.assertTrue(file.read_bytes()==page.encode('utf-8'),f'{file.name} is out of date: run python src/demo.py')
