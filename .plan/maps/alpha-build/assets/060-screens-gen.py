import re,base64
t=open('design-system/tokens.css').read()
base=re.search(r':root \{(.*?)\n\}',t,re.S).group(1)
light=re.search(r':root\[data-theme="light"\] \{(.*?)\n\}',t,re.S).group(1)
dark=re.search(r'\n:root\[data-theme="dark"\] \{(.*?)\n\}',t,re.S).group(1)
app=open('apps/desktop/src/styles.css').read()
app=app[app.index('.btn {'):]
logo='data:image/svg+xml;base64,'+base64.b64encode(open('design-system/logo/lazuli-logo.svg','rb').read()).decode()
def ic(p,s=14,w=1.5): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{p}"/></svg>'
X=ic("M6 6l12 12M18 6L6 18",16); MN=ic("M6 12h12",16); MX=ic("M6.5 6.5h11v11h-11z",16); BR=ic("M4 7h16M4 12h16M4 17h16",16); CH=ic("M9 6l6 6-6 6",12); CK=ic("M5 12l5 5 9-10",12)
BOOK=ic("M4 19V5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM6 21h13"); FO=ic("M3 18V6a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v2M3 18l2.5-8H22l-2.5 8a2 2 0 0 1-2 1.5H5a2 2 0 0 1-2-1.5"); DOC=ic("M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6"); TR=ic("M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3")
M=["File","Edit","View","Help"]
def ctl(full=True,hot=False):
    return '<span class="ctl">'+(f'<i>{MN}</i><i>{MX}</i>' if full else '')+f'<i class="x{" hot" if hot else ""}">{X}</i></span>'
def mb(op=None,mn=False): return '<span class="mb">'+''.join(f'<b class="{"on" if m==op else ""}">{"<u>"+m[0]+"</u>"+m[1:] if mn else m}</b>' for m in M)+'</span>'
def item(l,k='',d=False,h=False,sub=False,chk=None):
    c=('<span class="ck">'+(CK if chk else '')+'</span>') if chk is not None else ''
    return f'<div class="mi{" dis" if d else ""}{" h" if h else ""}"><span>{c}{l}</span><kbd>{CH if sub else k}</kbd></div>'
S='<hr>'
def fm(d=False,sub=False): return item('New Project…','Ctrl+Alt+N')+item('Open Project…','Ctrl+O')+item('Open Recent',sub=True,h=sub)+S+item('New Document','Ctrl+N',d)+item('New Folder','Ctrl+Shift+N',d)+item('Save','Ctrl+S',d)+S+item('Close Window','Ctrl+W')+item('Quit','Ctrl+Q')
vm=item('Focus mode','F11')+item('Hide Binder','Ctrl+\\')+S+item('Theme',sub=True,h=True)+S+item('Zoom in','Ctrl+=')+item('Zoom out','Ctrl+-')+item('Actual size','Ctrl+0')
rec=item('Moonlit Harbour')+item('The Salt Road')+item('Field Notes 2026')
th=item('System',chk=True)+item('Light',chk=False)+item('Dark',chk=False)
def pop(h,x,y,w=232): return f'<div class="pm" style="left:{x}px;top:{y}px;width:{w}px">{h}</div>'
def bar(o,name,op=None,mn=False,hot=False):
    if o=='A': return f'<div class="tb">{mb(op,mn)}<span class="nm">{name}</span>{ctl(hot=hot)}</div>'
    if o=='B': return f'<div class="tb"><span></span><span class="nm">{name}</span>{ctl(hot=hot)}</div><div class="mr">{mb(op,mn)}</div>'
    return f'<div class="tb c"><span class="lead"><i class="{"on" if op else ""}">{BR}</i><span class="nm">{name}</span></span><span></span>{ctl(hot=hot)}</div>'
def row(i,l,cls='',pad=8): return f'<div class="brow {cls}" style="padding-left:{pad}px"><span class="ic">{i}</span><span class="bt">{l}</span></div>'
bodyp=f'''<div class="shell"><aside class="binder">{row(BOOK,"Manuscript","sec")}{row(FO,"Part one")}{row(DOC,"The harbour at night","sel",26)}{row(DOC,"Letters from Ines","",26)}{row(DOC,"Low tide","",26)}{row(TR,"Trash","sec")}</aside><main class="editor"><nav class="crumb"><span class="crumb-part">Part one</span><span class="crumb-part">The harbour at night</span></nav><div class="pane"><article><h4>The harbour at night</h4><p>The boats came in after dark, one lamp each, and nobody on the wall spoke until the last rope was tied.</p><p>Ines counted them twice. Nine had gone out. She could see eight lamps, and a gap in the water where the ninth should have been.</p></article></div></main></div><footer class="status"><span>46 words</span><span>Saved</span></footer>'''
bodys=f'''<div class="start"><section class="s-left"><img class="logo" src="{logo}" alt=""><h1>Lazuli</h1><p class="tag">Long-form writing in plain Markdown files.</p><div class="s-actions"><button class="btn primary lg">New project…</button><button class="btn secondary lg">Open project…</button></div></section><section class="s-right"><h2>Recent projects</h2><ul class="rlist">'''+''.join(f'<li><div class="rrow"><span class="rname">{a}</span><span class="rpath">{b}</span></div></li>' for a,b in [("Moonlit Harbour","~/Documents/Writing"),("The Salt Road","~/Documents/Writing"),("Field Notes 2026","~/Notes")])+'</ul></section></div>'
bodya=f'<main class="about"><img class="logo" src="{logo}" alt=""><h1>Lazuli</h1><p class="ver">Version 0.1.0</p><p class="desc">A writing app for long manuscripts, built on plain Markdown files.</p><p class="lic">Released under the MIT licence.</p></main>'
def ks(l,k): return f'<li><span>{l}</span><span class="keys">'+''.join(f'<kbd>{x}</kbd>' for x in k.split())+'</span></li>'
bodyk='<main class="shortcuts"><h1>Formatting</h1><p class="note">Select text first. Press a key again to take the mark off. Every command is one step of Undo.</p><h2>Inline</h2><ul>'+ks('Bold','Ctrl B')+ks('Italic','Ctrl I')+ks('Bold italic','Ctrl Alt B')+ks('Strikethrough','Ctrl Shift X')+ks('Underline','Ctrl U')+ks('Inline code','Ctrl E')+ks('Highlight','Ctrl Shift H')+ks('Link','Ctrl Alt K')+'</ul><h2>Blocks</h2><ul>'+ks('Paragraph','Ctrl Alt 0')+ks('Block quote','Ctrl Alt Q')+'</ul></main>'
def small(title): return f'<div class="tb s"><span></span><span class="nm">{title}</span>{ctl(False)}</div>'
def win(w,h,inner,cls=''): return f'<div class="window w {cls}" style="width:{w}px;height:{h}px">{inner}</div>'
def fig(cap,h): return f'<figure><figcaption>{cap}</figcaption><div class="desk">{h}</div></figure>'
H="Moonlit Harbour"
W=lambda *a,**k: win(820,480,*a,**k)
def proj(o,op=None,ov='',**k): return W(bar(o,H,op,**k)+bodyp+ov)
cm=item('File',sub=True)+item('Edit',sub=True)+item('View',sub=True,h=True)+item('Help',sub=True)
sets=[
("Option A: one row (picked)","Menus on the left, the Project name centred, window controls on the right. One 38px bar replaces two OS bars, and every menu stays one click away.",
 [fig("Menu closed",proj('A')),fig("File open, with Open Recent",proj('A','File',pop(fm(sub=True),7,37)+pop(rec,238,93,170))),fig("Start window",win(760,440,bar('A','Lazuli')+bodys))]),
("Option B: two rows","The name and window controls get their own row, with the menus below. It is the closest to today's window and costs 30px more height.",
 [fig("Menu closed",proj('B')),fig("File open, with Open Recent",proj('B','File',pop(fm(sub=True),7,67)+pop(rec,238,123,170))),fig("Start window",win(760,440,bar('B','Lazuli')+bodys))]),
("Option C: one menu button","One button opens all four menus. It is the quietest bar, and every menu is one click deeper.",
 [fig("Menu closed",proj('C')),fig("View open, with Theme",proj('C','View',pop(cm,7,37,150)+pop(vm,156,93)+pop(th,387,158,130))),fig("Start window",win(760,440,bar('C','Lazuli')+bodys))]),
("The same in every option","About and Keyboard Shortcuts have a title and a close button, and no menus. The other boards show states of the bar, drawn with option A.",
 [fig("About",win(360,368,small('About Lazuli')+bodya)),fig("Keyboard Shortcuts",win(420,540,small('Keyboard Shortcuts')+bodyk)),fig("After pressing Alt: letters underlined",win(560,300,bar('A',H,'File',mn=True)+bodyp)),fig("Window not focused",win(560,300,bar('A',H)+bodyp,'blur')),fig("Empty Trash",win(560,300,bar('A',H)+bodyp+'<div class="scrim"><div class="dialog narrow"><h3>Empty the Trash?</h3><p class="body">The 4 items in the Trash of Moonlit Harbour move to your system trash, so you can still restore them there. Lazuli can\'t undo this.</p><div class="btns"><button class="btn secondary foc">Cancel</button><button class="btn danger">Empty Trash</button></div></div></div>','modal')),fig("Pointer over Close",win(560,300,bar('A',H,hot=True)+bodyp)),fig("Start window, File open: no Project, so three items are grey",win(560,330,bar('A','Lazuli','File')+bodys+pop(fm(d=True),7,37)))]),
]
secs=''.join(f'<section><h2 class="sh">{a}</h2><p class="sp">{b}</p><h3 class="rh">Light</h3><div class="scroll t-light">{"".join(c)}</div><h3 class="rh">Dark</h3><div class="scroll t-dark">{"".join(c)}</div></section>' for a,b,c in sets)
out=f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lazuli window chrome</title>
<meta name="claude:search" content="Design boards for the Lazuli writing app's own title bar, menus and window controls. Compares three layouts, A, B and C, each in a light row and a dark row, with the Project, start, About and Keyboard Shortcuts windows.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Literata:wght@400;600&display=swap">
<style>
:root{{color-scheme:light dark;--pg:light-dark(#fff,#0e1013);--ink:light-dark(#1b1d22,#e6e8ec);--mut:light-dark(#585e69,#a3a9b4);{base}}}
:root[data-theme=light]{{color-scheme:light}}:root[data-theme=dark]{{color-scheme:dark}}
.t-light{{{light}}}
.t-dark{{{dark}}}
*{{box-sizing:border-box}}body{{margin:0;padding:32px 24px 64px;background:var(--pg);color:var(--ink);font:400 16px/1.5 var(--lz-font-ui)}}
h1,h2,h3,h4,p{{margin:0}}button{{font:inherit;background:none}}
header{{max-width:70ch}}header h1{{font:600 32px/1.1 var(--lz-font-ui);margin-bottom:12px}}header p+p{{margin-top:8px}}
.sh{{font:600 22px/1.2 var(--lz-font-ui);margin-top:48px}}.sp{{max-width:70ch;color:var(--mut);margin-top:6px}}.rh{{font:600 14px var(--lz-font-ui);margin:20px 0 8px}}
.scroll{{display:flex;align-items:flex-start;gap:24px;overflow-x:auto;padding:20px;border-radius:10px}}
.scroll.t-light{{background:#d9dee8}}.scroll.t-dark{{background:#05070a}}
figure{{margin:0;flex:none}}figcaption{{font:500 13px var(--lz-font-ui);color:var(--lz-text-secondary);margin-bottom:8px}}
{app}
.w{{position:relative;font:400 13px/1.4 var(--lz-font-ui);border:1px solid var(--lz-border-strong);overflow:hidden}}
.w .start,.w .about,.w .shortcuts{{height:auto;flex:1;min-height:0}}.w .shortcuts{{overflow:hidden}}
.tb{{height:38px;flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;background:var(--lz-bg-canvas);border-bottom:1px solid var(--lz-border-subtle);color:var(--lz-text-secondary)}}
.tb.c{{grid-template-columns:auto 1fr auto}}.tb.s{{background:var(--lz-bg-raised)}}
.nm{{font-weight:500;color:var(--lz-text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
.mb{{display:flex;padding-left:6px}}.mb b{{font-weight:400;height:26px;display:flex;align-items:center;padding:0 9px;border-radius:4px;white-space:pre}}.mb b:hover,.lead i:hover,.ctl i:hover{{background:var(--lz-bg-hover)}}.mb b.on,.lead i.on{{background:var(--lz-bg-active);color:var(--lz-text-primary)}}
.mr{{height:30px;flex:none;display:flex;align-items:center;background:var(--lz-bg-canvas);border-bottom:1px solid var(--lz-border-subtle);color:var(--lz-text-secondary)}}.tb:has(+.mr){{border-bottom:0}}
.lead{{display:flex;align-items:center;gap:8px;padding-left:6px}}.lead i{{display:flex;width:30px;height:26px;align-items:center;justify-content:center;border-radius:4px}}
.ctl{{display:flex;justify-self:end;height:37px}}.ctl i{{width:42px;display:flex;align-items:center;justify-content:center}}.ctl i.x:hover,.ctl i.hot{{background:var(--lz-danger);color:var(--lz-text-on-danger)}}
.pm{{position:absolute;z-index:9;background:var(--lz-bg-raised);border:1px solid var(--lz-border-default);border-radius:10px;box-shadow:var(--lz-shadow-md);padding:4px;color:var(--lz-text-primary)}}
.pm hr{{border:0;border-top:1px solid var(--lz-border-subtle);margin:4px 0}}.mi{{height:26px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 8px;border-radius:4px;white-space:nowrap}}.mi.h,.mi:hover{{background:var(--lz-bg-hover)}}.mi.dis{{opacity:.45}}
.mi kbd{{font:400 11px var(--lz-font-ui);color:var(--lz-text-tertiary);display:flex}}.ck{{display:inline-block;width:18px}}
.w .scrim{{position:absolute;inset:38px 0 0}}.w.modal .mb{{opacity:.45}}.foc{{outline:2px solid var(--lz-accent);outline-offset:2px}}
.w.blur .tb,.w.blur .nm{{color:var(--lz-text-tertiary)}}
article{{padding:28px 32px;font:400 17px/1.65 var(--lz-font-manuscript)}}article h4{{font:600 24px/1.3 var(--lz-font-manuscript);margin-bottom:14px}}article p+p{{margin-top:.9em}}
</style></head><body>
<header><h1>Lazuli window chrome</h1><p>Option A was picked on 2026-12-13. B and C stay here for the record. Scroll each row sideways to see the menus and the start window.</p><p>Every option has square corners and a thin border. A test window without the OS title bar had no shadow and no rounded corners on KDE, and its edge vanished over another light window.</p><p>File and folder pickers stay native. Focus mode hides the whole bar. The Project and its text are sample content.</p></header>
{secs}</body></html>'''
open('.plan/maps/alpha-build/assets/060-screens-mock.html','w').write(out)
