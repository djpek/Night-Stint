#!/bin/bash
# Night Stint installer for Linux Mint (Cinnamon).
#   ./install.sh              theme, wallpaper, widgets and the top dock
#   ./install.sh --no-layout  theme, wallpaper and widgets only; your panels stay as they are
# Everything it changes is saved first, and ./uninstall.sh puts it back.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
LAYOUT=1; [ "$1" = "--no-layout" ] && LAYOUT=0
if ! command -v gsettings >/dev/null || ! gsettings list-schemas | grep -qx org.cinnamon; then
  echo "This needs the Cinnamon desktop (Linux Mint)."; exit 1
fi
CFG="$HOME/.config/nightstint"; mkdir -p "$CFG"
KEYS="org.cinnamon:enabled-applets org.cinnamon:enabled-desklets org.cinnamon:panels-enabled org.cinnamon:panels-height
org.cinnamon:panels-autohide org.cinnamon:panel-zone-icon-sizes org.cinnamon:panel-zone-symbolic-icon-sizes
org.cinnamon:desklet-decorations org.cinnamon.theme:name org.cinnamon.desktop.interface:gtk-theme
org.cinnamon.desktop.interface:icon-theme org.cinnamon.desktop.wm.preferences:theme
org.cinnamon.desktop.background:picture-uri org.cinnamon.desktop.background:picture-options
org.x.apps.portal:color-scheme org.gnome.desktop.interface:gtk-theme org.gnome.desktop.interface:color-scheme
org.gnome.desktop.interface:icon-theme org.gnome.Terminal.ProfilesList:default org.gnome.Terminal.ProfilesList:list
org.gnome.TextEditor:style-variant org.gnome.TextEditor:style-scheme"
if [ ! -f "$CFG/backup.txt" ]; then
  for k in $KEYS; do
    v="$(gsettings get "${k%%:*}" "${k##*:}" 2>/dev/null)" && echo "${k%%:*} ${k##*:} ${v#@as }"
  done > "$CFG/backup.txt"
  echo "Saved your current desktop settings to $CFG/backup.txt"
fi

echo "Copying the theme, wallpaper and widgets..."
mkdir -p "$HOME/.themes" "$HOME/.local/share/backgrounds" "$HOME/.local/share/cinnamon/desklets" "$HOME/.local/share/cinnamon/applets"
rm -rf "$HOME/.themes/Night-Stint"; cp -r "$HERE/Night-Stint" "$HOME/.themes/"
cp "$HERE/wallpaper/night-stint.jpg" "$HOME/.local/share/backgrounds/"
for d in "$HERE"/widgets/nightstint-*; do
  n="$(basename "$d")"; if [ -f "$d/applet.js" ]; then t=applets; else t=desklets; fi
  rm -rf "$HOME/.local/share/cinnamon/$t/$n"; cp -r "$d" "$HOME/.local/share/cinnamon/$t/$n"
done

# point the Sim Garage buttons at wherever RingLink and PitChief actually are
python3 - "$HOME" <<'PY'
import json, os, sys
home = sys.argv[1]
def find(name):
    for root, dirs, files in os.walk(home):
        depth = root[len(home):].count(os.sep)
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in ("steamapps", "node_modules", "target")] if depth < 5 else []
        if name in files:
            return os.path.join(root, name)
p = os.path.join(home, ".local/share/cinnamon/desklets/nightstint-garage@djvryt/settings-schema.json")
d = json.load(open(p))
for app, exe in (("RingLink", "ringlink5-linux"), ("PitChief", "pitchief-linux"), ("VR Garage", "vr-garage-linux")):
    path = find(exe)
    for a in d["apps"]["default"]:
        if a["name"] == app and path:
            a["cmd"] = "'%s'" % path
            print("  found %s at %s" % (app, path))
json.dump(d, open(p, "w"), indent=1)
PY

# Race mode was removed; if an older version left it switched on, put back what it changed
if [ -f "$HOME/.config/nightstint/racemode.json" ]; then
  python3 - "$HOME/.config/nightstint/racemode.json" <<'PY2'
import json, subprocess, sys
for k, v in json.load(open(sys.argv[1])).items():
    schema, key = k.split(" ", 1)
    subprocess.call(["gsettings", "set", schema, key, v])
PY2
  rm -f "$HOME/.config/nightstint/racemode.json"
  echo "Put back the settings Race mode had changed."
fi
rm -rf "$HOME/.local/share/cinnamon/applets/nightstint-racemode@djvryt"

# icons: Mint-Y's app icons with rounder corners, plus the sim apps' own
mkdir -p "$HOME/.icons"
rm -rf "$HOME/.icons/Night-Stint"; cp -r "$HERE/icons/Night-Stint" "$HOME/.icons/"
# Firefox keeps its own, current logo: point the theme at the icon Firefox ships
for s in 24 32 48 64 96 128; do
  for c in "/usr/lib/firefox/browser/chrome/icons/default/default$s.png" "/usr/share/icons/hicolor/${s}x${s}/apps/firefox.png" "/usr/lib/firefox/browser/chrome/icons/default/default128.png" "/usr/share/icons/hicolor/128x128/apps/firefox.png"; do
    if [ -f "$c" ]; then ln -sf "$c" "$HOME/.icons/Night-Stint/apps/$s/firefox.png"; break; fi
  done
done
gtk-update-icon-cache -q -f "$HOME/.icons/Night-Stint" 2>/dev/null || true

# newer GTK 4 apps (Calculator, System Monitor...) take their colours from here
mkdir -p "$HOME/.config/gtk-4.0"
if [ -f "$HOME/.config/gtk-4.0/gtk.css" ] && [ ! -f "$HOME/.config/gtk-4.0/gtk.css.before-night-stint" ] && ! grep -q "Night Stint" "$HOME/.config/gtk-4.0/gtk.css"; then
  cp "$HOME/.config/gtk-4.0/gtk.css" "$HOME/.config/gtk-4.0/gtk.css.before-night-stint"
fi
cp "$HERE/Night-Stint/libadwaita-user.css" "$HOME/.config/gtk-4.0/gtk.css"

# the terminal: a Night Stint profile, slightly see-through, made the default
if command -v dconf >/dev/null && gsettings list-schemas | grep -qx org.gnome.Terminal.ProfilesList; then
  NS=5f7a1c3e-9b2d-4e1f-8a6c-0e1ab5715717
  P="/org/gnome/terminal/legacy/profiles:/:$NS/"
  dconf write "${P}visible-name" "'Night Stint'"
  dconf write "${P}use-theme-colors" "false"
  dconf write "${P}foreground-color" "'#E6F0FF'"
  dconf write "${P}background-color" "'#0A1424'"
  dconf write "${P}bold-color-same-as-fg" "true"
  dconf write "${P}cursor-colors-set" "true"
  dconf write "${P}cursor-background-color" "'#3FD0FF'"
  dconf write "${P}cursor-foreground-color" "'#03202C'"
  dconf write "${P}highlight-colors-set" "true"
  dconf write "${P}highlight-background-color" "'#1E4A7A'"
  dconf write "${P}highlight-foreground-color" "'#E6F0FF'"
  dconf write "${P}palette" "['#16233A', '#FF7B7B', '#5EE39A', '#FFD24A', '#5AA9FF', '#C08BFF', '#3FD0FF', '#C9D6EA', '#3A4C6B', '#FF9C9C', '#86F0B6', '#FFE07A', '#86C2FF', '#D4B0FF', '#7FE3FF', '#FFFFFF']"
  dconf write "${P}use-transparent-background" "true"
  dconf write "${P}background-transparency-percent" "14"
  dconf write "${P}scrollbar-policy" "'never'"
  python3 - "$NS" <<'PY2'
import ast, subprocess, sys
ns = sys.argv[1]
try:
    cur = ast.literal_eval(subprocess.check_output(["gsettings", "get", "org.gnome.Terminal.ProfilesList", "list"], text=True).strip().replace("@as ", ""))
except Exception:
    cur = []
if ns not in cur:
    cur.append(ns)
subprocess.call(["gsettings", "set", "org.gnome.Terminal.ProfilesList", "list", str(cur)])
subprocess.call(["gsettings", "set", "org.gnome.Terminal.ProfilesList", "default", ns])
PY2
  echo "Terminal: added a Night Stint profile and made it the default (your old profiles are still there)."
fi

# Text Editor keeps its own colour scheme for the page
if gsettings list-schemas | grep -qx org.gnome.TextEditor; then
  gsettings set org.gnome.TextEditor style-variant dark 2>/dev/null || true
  for v in 4 5; do mkdir -p "$HOME/.local/share/gtksourceview-$v/styles"; cp "$HERE/Night-Stint/night-stint-editor.xml" "$HOME/.local/share/gtksourceview-$v/styles/night-stint.xml"; done
  gsettings set org.gnome.TextEditor style-scheme night-stint 2>/dev/null || true
fi

echo "Switching the theme on..."
gs() { gsettings set "$@" 2>/dev/null || true; }
ICONS=Night-Stint
gs org.cinnamon.desktop.interface gtk-theme Night-Stint
gs org.cinnamon.desktop.wm.preferences theme Night-Stint
[ -n "$ICONS" ] && gs org.cinnamon.desktop.interface icon-theme "$ICONS"
gs org.x.apps.portal color-scheme prefer-dark
gs org.gnome.desktop.interface gtk-theme Night-Stint
gs org.gnome.desktop.interface color-scheme prefer-dark
gs org.gnome.desktop.interface icon-theme "$ICONS"
gs org.cinnamon.desktop.background picture-uri "file://$HOME/.local/share/backgrounds/night-stint.jpg"
gs org.cinnamon.desktop.background picture-options zoom
gs org.cinnamon.theme name cinnamon   # forces a reload if Night Stint was already on
gs org.cinnamon.theme name Night-Stint
gs org.cinnamon desklet-decorations 0

python3 - "$LAYOUT" <<'PY'
import ast, json, subprocess, sys
layout = sys.argv[1] == "1"
def get(key):
    return ast.literal_eval(subprocess.check_output(["gsettings", "get", "org.cinnamon", key], text=True).strip().replace("@as ", ""))
def put(key, value):
    subprocess.call(["gsettings", "set", "org.cinnamon", key, value if isinstance(value, str) else str(value)])

RACE = "nightstint-racemode@djvryt"
applets = [a for a in get("enabled-applets") if RACE not in a]   # Race mode is gone; drop it if an old install added it
next_id = max([int(a.split(":")[4]) for a in applets if a.count(":") >= 4] + [0]) + 1
if layout:
    panels = get("panels-enabled")
    first = panels[0].split(":") if panels else ["1", "0", "bottom"]
    pid, monitor = first[0], first[1]
    order = {"left": 0, "center": 1, "right": 2}
    mine = [a.split(":") for a in applets if a.split(":")[0] == "panel" + pid]
    mine.sort(key=lambda a: (order.get(a[1], 3), int(a[2])))
    mine = [a for a in mine if not a[3].startswith("cornerbar@")]   # the show-desktop strip looks wrong inside a dock
    for a in mine:                       # a brand new Cinnamon hasn't numbered its applets yet
        if len(a) < 5:
            a.append(str(next_id)); next_id += 1
    out = ["panel%s:center:%d:%s:%s" % (pid, i, a[3], a[4]) for i, a in enumerate(mine)]
    put("panels-enabled", ["%s:%s:top" % (pid, monitor)])
    put("panels-height", ["%s:46" % pid])
    put("panels-autohide", ["%s:false" % pid])
    put("panel-zone-icon-sizes", json.dumps([{"panelId": int(pid), "left": 0, "center": 28, "right": 0}]))
    put("panel-zone-symbolic-icon-sizes", json.dumps([{"panelId": int(pid), "left": 18, "center": 18, "right": 18}]))
    put("enabled-applets", out)
    print("The panel is now a dock at the top of the screen.")
else:
    put("enabled-applets", applets)

# widgets down the right edge and top-left of the main screen
w, h, x0, y0 = 1920, 1080, 0, 0
try:
    import gi
    gi.require_version("Gdk", "3.0")
    from gi.repository import Gdk
    g = (Gdk.Display.get_default().get_primary_monitor() or Gdk.Display.get_default().get_monitor(0)).get_geometry()
    w, h, x0, y0 = g.width, g.height, g.x, g.y
except Exception:
    import re
    for cmd, pat in ((["xrandr", "--current"], r" connected (?:primary )?(\d+)x(\d+)\+(\d+)\+(\d+)"), (["xdpyinfo"], r"dimensions:\s+(\d+)x(\d+)()()")):
        try:
            text = subprocess.check_output(cmd, text=True, stderr=subprocess.DEVNULL)
            m = re.search(pat.replace("(?:primary )?", "primary "), text) or re.search(pat, text)
            if m:
                w, h, x0, y0 = int(m.group(1)), int(m.group(2)), int(m.group(3) or 0), int(m.group(4) or 0)
                break
        except Exception:
            pass
desklets = get("enabled-desklets")
did = max([int(d.split(":")[1]) for d in desklets if d.count(":") >= 3] + [0]) + 1
rx, lx = x0 + w - 352, x0 + 22
spots = [("nightstint-clock@djvryt", rx, 70), ("nightstint-system@djvryt", rx, 200), ("nightstint-garage@djvryt", rx, 392),
         ("nightstint-nextrace@djvryt", rx, 560), ("nightstint-nowplaying@djvryt", lx, 70), ("nightstint-vr@djvryt", lx, 170)]
for uuid, x, y in spots:
    if not any(d.startswith(uuid + ":") for d in desklets):
        desklets.append("%s:%d:%d:%d" % (uuid, did, x, y0 + y)); did += 1
put("enabled-desklets", desklets)
PY

echo
echo "Done. If anything looks half-applied, press Ctrl+Alt+Esc to restart Cinnamon."
echo "To go back to how things were: ./uninstall.sh"
