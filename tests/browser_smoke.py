from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None)
        page=browser.new_page(viewport={'width':390,'height':844}); errors=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.goto('http://127.0.0.1:'+str(server.server_port))
        expect(page.locator('#rows li').first).to_be_visible(timeout=20000)
        page.locator('#group').select_option('44-1')
        page.locator('#facet').select_option('Private Member’s Bill')
        expect(page.locator('#cohort')).to_contain_text('12 of 224 bills received royal assent (5.4%)')
        page.locator('#query').fill('zzzz-nonexistent-example')
        page.get_by_role('button',name='Search',exact=True).click()
        expect(page.locator('#status')).to_contain_text('No matches')
        page.get_by_role('button',name='Clear',exact=True).click()
        expect(page.locator('#rows li').first).to_be_visible()
        if page.locator('#rows details').count():
            page.locator('#rows summary').first.click()
            expect(page.locator('#rows details dl').first).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        (ROOT/'browser-checks').mkdir(exist_ok=True)
        page.screenshot(path=str(ROOT/'browser-checks/mobile.png'))
        root='http://127.0.0.1:'+str(server.server_port)
        page.set_viewport_size({'width':320,'height':800})
        page.goto(root)
        page.locator('.quick-search input').fill('Bill C 5')
        page.get_by_role('button',name='Find bills').click()
        expect(page.locator('#versions')).to_be_visible()
        page.locator('#versions a').filter(has_text='45-1').first.click()
        expect(page.locator('#rows h3')).to_have_count(1)
        expect(page.locator('#versions')).to_be_hidden()
        page.goto(root)
        expect(page.locator('.bar:visible')).to_have_count(8)
        page.select_option('#chart-order','slow')
        expect(page.locator('.bar:visible')).to_have_count(8)
        page.select_option('#chart-days','over')
        counts=page.locator('.chart li:visible').evaluate_all('(els)=>els.map(e=>Number(e.dataset.days))')
        assert counts and all(n>365 for n in counts) and counts==sorted(counts,reverse=True)
        assert 'duration=over' in page.url and 'lawOrder=slow' in page.url
        page.reload()
        expect(page.locator('#chart-days')).to_have_value('over')
        expect(page.locator('#chart-order')).to_have_value('slow')
        expect(page.locator('.bar:visible').first).to_contain_text('1,291 days')
        # Search controls and chart filters can share a single saved link.
        page.select_option('#group','44-1')
        assert 'duration=over' in page.url and 'lawOrder=slow' in page.url and 'group=44-1' in page.url
        page.select_option('#chart-days','same')
        expect(page.locator('.bar:visible').first).to_contain_text('0 days')
        page.locator('#chart-all').click()
        assert 'duration=' not in page.url
        assert page.locator('.bar:visible').count()>=47
        page.select_option('#chart-topic','Health and families')
        page.fill('#chart-query','MAID')
        expect(page.locator('.bar:visible')).to_have_count(3)
        page.reload()
        expect(page.locator('.bar:visible')).to_have_count(3)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('#chart-all').click()
        page.locator('.bar').filter(has_text='One Canadian Economy').click()
        expect(page.locator('#rows h3')).to_have_count(1)
        expect(page.locator('#rows')).to_contain_text('Became law in 20 days')
        expect(page.locator('#rows a[href*="bill-c5-building"]')).to_be_visible()
        page.locator('#rows summary').click()
        expect(page.locator('#rows dl')).to_contain_text('10 days')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('#rows a').filter(has_text='across sessions').click()
        expect(page.locator('#rows h3').nth(1)).to_be_visible()
        assert not page.locator('#rows a[href*="bill-c5-building"]').count()>1
        page.goto(root)
        page.locator('.presets a').filter(has_text='Longest waits').click()
        expect(page.locator('#rows strong').first).to_contain_text('days')
        page.locator('#sort').select_option('fast')
        expect(page.locator('#rows strong').first).to_contain_text('same day')
        page.reload()
        expect(page.locator('#rows .zero').first).to_be_visible()
        page.set_viewport_size({'width':1200,'height':850})
        page.goto(root+'/?q=pharmacare')
        expect(page.locator('#rows')).to_contain_text('Became law in 224 days')
        expect(page.locator('#rows')).to_contain_text('Defeated')
        page.goto(root+'/?q=CASL#matches')
        expect(page.locator('#rows')).to_contain_text('anti-spam law')
        page.goto(root+'/results/compare-laws/?law=marriage#familiar')
        expect(page.locator('.bar:visible')).to_have_count(1)
        expect(page.locator('.bar:visible')).to_contain_text('Same-sex civil marriage')
        page.fill('#chart-query','Bill C11')
        expect(page.locator('.bar:visible')).to_have_count(2)
        page.locator('#chart-all').click()
        expect(page.locator('#other-bills')).to_contain_text('reinstated')
        no=browser.new_context(java_script_enabled=False,viewport={'width':320,'height':800}).new_page()
        no.goto(root+'/results/compare-laws/')
        assert no.locator('.bar:visible').count()>=47
        expect(no.locator('#other-bills')).to_be_visible()
        assert no.evaluate('document.documentElement.scrollWidth<=innerWidth')
        expect(page.locator('.chart')).to_contain_text('1,291 days')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        browser.close()
finally:server.shutdown()
