import json
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build import ROOT,build,match

class PublicationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):build()

    def test_real_examples_are_canonical_and_linked(self):
        cfg=json.loads((ROOT/'web/config.json').read_text())
        urls=[n.text for n in ET.parse(ROOT/'dist/sitemap.xml').findall('./{*}url/{*}loc')]
        base='https://coolcode.ca/'+cfg['id']+'/'
        for page in cfg['pages']:
            path='results/'+page['slug']+'/'
            self.assertIn(base+path,urls)
            html=(ROOT/'dist'/path/'index.html').read_text()
            self.assertIn('rel="canonical" href="'+base+path+'"',html)
            self.assertIn('<tbody><tr>',html)
            self.assertIn(base+path,(ROOT/'dist/index.html').read_text())
        self.assertFalse('{{' in (ROOT/'dist/index.html').read_text())

    def test_shards_cover_the_capture_and_are_nonempty(self):
        data=ROOT/'web/data'; index=json.loads((data/'index.json').read_text())
        self.assertEqual(index['count'],sum(g['count'] for g in index['groups']))
        for group in index['groups']:
            rows=json.loads((data/group['file']).read_text())
            self.assertTrue(rows)
            self.assertTrue(all(row[1]==group['label'] for row in rows))

    def test_private_members_result_counts_the_complete_session(self):
        page = ROOT / 'dist/results/private-members-bills-44th-parliament/index.html'
        self.assertIn('12 of 224 bills received royal assent (5.4%)', page.read_text())
        current = ROOT / 'dist/results/45th-parliament-bill-stages/index.html'
        self.assertNotIn('bills received royal assent (', current.read_text())

    def test_chart_is_indexed_and_contains_provenance_without_script(self):
        route='results/compare-laws/'
        html=(ROOT/'dist'/route/'index.html').read_text()
        self.assertIn('billclock/'+route,(ROOT/'dist/sitemap.xml').read_text())
        self.assertIn('1,291 days',html)
        self.assertIn('0 days',html)
        self.assertIn('2020-04-11',html)
        self.assertIn('https://www.parl.ca/legisinfo/en/bill/45-1/c-5',html)
        self.assertEqual(html.count('bill-c5-building-canada-act-votes/'),1)
        self.assertIn('?group=42-1&amp;q=S-203#matches',html)
