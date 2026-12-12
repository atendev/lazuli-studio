import gi,sys,json,threading,subprocess,time,os,random,http.server,functools
gi.require_version('Gtk','3.0'); gi.require_version('WebKit2','4.1')
from gi.repository import Gtk,WebKit2,GLib
S=os.environ['S']; DIST=os.environ['DIST']; CH=open(os.environ['CHAP']).read()
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=DIST))
threading.Thread(target=srv.serve_forever,daemon=True).start()
m=WebKit2.UserContentManager(); m.register_script_message_handler('log')
def onlog(_,r): print(r.get_js_value().to_string(),flush=True)
m.connect('script-message-received::log',onlog)
js="window.__CH="+json.dumps(CH)+";"+open(os.environ['MOCK']).read()+open(S+'/inject.js').read()
m.add_script(WebKit2.UserScript(js,WebKit2.UserContentInjectedFrames.ALL_FRAMES,WebKit2.UserScriptInjectionTime.START,None,None))
wv=WebKit2.WebView.new_with_user_content_manager(m)
wv.get_settings().set_enable_write_console_messages_to_stdout(True)
w=Gtk.Window(title='harness'); w.set_default_size(int(os.environ.get('W','815')),int(os.environ.get('HH','947'))); w.add(wv); w.show_all()
wv.load_uri(f'http://127.0.0.1:{srv.server_port}/index.html')
def ev(src):
    out={}; done=threading.Event()
    def go():
        def cb(o,res):
            try: out['v']=o.evaluate_javascript_finish(res).to_string()
            except Exception as e: out['v']='ERR '+str(e)
            done.set()
        wv.evaluate_javascript(src,-1,None,None,None,cb)
    GLib.idle_add(go); done.wait(20); return out.get('v')
def xd(*a): subprocess.run(['xdotool',*map(str,a)],check=True)
def shot(n): subprocess.run(['spectacle','-b','-n','-f','-o',f'{os.environ["OUT"]}/{n}.png'],stderr=subprocess.DEVNULL)
def org():
    out=subprocess.run(['xdotool','search','--name','^harness$'],capture_output=True,text=True).stdout.split()
    return out[-1]
def run():
    try: exec(compile(open(sys.argv[1]).read(),sys.argv[1],'exec'),globals())
    except Exception:
        import traceback; traceback.print_exc()
    finally: sys.stdout.flush(); GLib.idle_add(Gtk.main_quit)
threading.Thread(target=run,daemon=True).start(); Gtk.main()
