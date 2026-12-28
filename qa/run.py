# python qa/run.py qa/SCRIPT.py ARGS... -> runs a qa script unchanged, but in the installed Google Chrome with the real graphics card (for computers without Playwright's own chromium)
import sys, os, runpy
from playwright.sync_api import BrowserType
_l = BrowserType.launch
def launch(self, **k):
    k['channel'] = 'chrome'
    k['args'] = [a for a in k.get('args', []) if 'gl=' not in a and 'angle=' not in a and 'swiftshader' not in a] + ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio']
    return _l(self, **k)
BrowserType.launch = launch
sys.stdout.reconfigure(line_buffering=True)
sys.argv = sys.argv[1:]; sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[0])))
runpy.run_path(sys.argv[0], run_name='__main__')
