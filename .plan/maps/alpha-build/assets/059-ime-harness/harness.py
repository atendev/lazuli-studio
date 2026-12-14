import sys, gi
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, WebKit2, GLib
HTML = """<meta charset=utf-8><style>body{margin:0}#t{display:block;width:600px;height:200px;font-size:24px;border:1px solid #000}</style>
<p>before text in the page</p>KIND
<script>
const t = document.getElementById('t');
const val = () => t.value ?? t.textContent;
for (const n of ['keydown','keyup','compositionstart','compositionupdate','compositionend','beforeinput','input'])
  t.addEventListener(n, e => window.webkit.messageHandlers.log.postMessage([n, e.key ?? '', e.inputType ?? '', JSON.stringify(e.data ?? null), e.isComposing ?? '', JSON.stringify(val())].join(' ')));
t.focus();
</script>"""
kind = {"ce": '<div id=t contenteditable=true></div>', "ta": '<textarea id=t></textarea>'}[sys.argv[1]]
w = Gtk.Window(); w.set_default_size(800, 500)
m = WebKit2.UserContentManager(); m.register_script_message_handler("log")
m.connect("script-message-received::log", lambda _m, r: print(r.get_js_value().to_string(), flush=True))
v = WebKit2.WebView.new_with_user_content_manager(m)
v.get_settings().set_enable_write_console_messages_to_stdout(True)
v.load_html(HTML.replace("KIND", kind), "file:///")
w.add(v); w.show_all(); v.grab_focus()
GLib.timeout_add_seconds(20, Gtk.main_quit)
Gtk.main()
