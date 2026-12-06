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
        page.goto(root+'/results/compare-laws/')
        expect(page.locator('.chart')).to_contain_text('1,291 days')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        browser.close()
finally:server.shutdown()
