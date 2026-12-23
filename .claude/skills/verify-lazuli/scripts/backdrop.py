#!/usr/bin/env python3
"""A plain mid-grey window behind the app, so rounded corners and shadows show against a known colour. usage: backdrop.py"""
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, Gdk, GLib

win = Gtk.Window(title="verify-backdrop")
win.set_decorated(False)
css = Gtk.CssProvider()
css.load_from_data(b"window { background: #808080; }")
Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
win.maximize()
win.show_all()
GLib.timeout_add_seconds(300, Gtk.main_quit)
Gtk.main()
