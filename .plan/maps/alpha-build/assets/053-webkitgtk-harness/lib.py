gi.require_version('Gdk','3.0')
from gi.repository import Gdk
T=Gdk.EventType; px=[400,400]; held=[0]
def send(typ,**kw):
    d=threading.Event()
    def go():
        try:
            e=Gdk.Event.new(typ); e.window=wv.get_window(); e.send_event=0
            e.time=int(time.monotonic()*1000)&0xffffffff
            e.x=float(px[0]); e.y=float(px[1]); ox=wv.get_window().get_origin(); e.x_root=px[0]+float(ox[1]); e.y_root=px[1]+float(ox[2])
            e.state=Gdk.ModifierType(held[0])
            for k,v in kw.items(): setattr(e,k,v)
            e.set_device(Gdk.Display.get_default().get_default_seat().get_pointer())
            wv.event(e)
        except Exception as x: print('send',x,flush=True)
        d.set()
    GLib.idle_add(go); d.wait(10)
def mv(x,y): px[:]=[x,y]; send(T.MOTION_NOTIFY)
def down(): send(T.BUTTON_PRESS,button=1); held[0]=int(Gdk.ModifierType.BUTTON1_MASK)
def up(): send(T.BUTTON_RELEASE,button=1); held[0]=0
def click(hold=.06): down(); time.sleep(hold); up()
def wheel(n,d=1,delay=.015):
    for _ in range(abs(n)): send(T.SCROLL,direction=Gdk.ScrollDirection.SMOOTH,delta_x=0.0,delta_y=float(d)); time.sleep(delay)
def state(): return json.loads(ev('JSON.stringify(__st())') or 'null')
def getrows():
    global rows
    rows=json.loads(ev('''JSON.stringify(Object.fromEntries([["ch","Chapter 10k"],["a","Scene A"]].map(([k,t])=>{const e=[...document.querySelectorAll('[role=treeitem]')].find(e=>e.textContent.includes(t)); const r=e.getBoundingClientRect(); return [k,r.top+12]})))'''))
def doc(n): mv(100,rows[n]); click(); time.sleep(.8)
def reload(): GLib.idle_add(wv.reload); time.sleep(2.5); getrows()
bad=0
def check(name,before,tol=300,wait=.35):
    global bad
    time.sleep(wait); s=state(); ok = s['a']==s['h'] and abs(s['top']-before['top'])<tol
    print(('ok  ' if ok else 'BAD ')+name, before, s, flush=True); bad+=not ok
    return ok
time.sleep(4); getrows(); print('rows',rows,type(wv.get_window()))
