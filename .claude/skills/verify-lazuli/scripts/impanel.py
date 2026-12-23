#!/usr/bin/env python3
"""Stand-in for Plasma's Input Method Panel (kimpanel) on this session's private bus.

fcitx5 hands the candidate list and the caret position to whoever owns org.kde.impanel. Plasma's panel
normally owns it. This process owns it instead and logs every message as JSON lines, so the candidate popup
rows can be checked without plasmashell. usage: impanel.py <log-file>   (runs until killed by its starter)
"""
import json, sys, time
import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib

log = open(sys.argv[1], "a", buffering=1)


def on_signal(conn, sender, path, iface, member, params, _):
    log.write(json.dumps({"t": time.time(), "iface": iface, "member": member, "args": params.unpack()}) + "\n")


def on_bus(conn, name):
    conn.signal_subscribe(None, "org.kde.kimpanel.inputmethod", None, None, None, Gio.DBusSignalFlags.NONE, on_signal, None)
    conn.signal_subscribe(None, "org.kde.impanel", None, None, None, Gio.DBusSignalFlags.NONE, on_signal, None)


Gio.bus_own_name(Gio.BusType.SESSION, "org.kde.impanel", Gio.BusNameOwnerFlags.NONE, on_bus, None, None)
GLib.MainLoop().run()
