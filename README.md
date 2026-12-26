# Night Stint

A Linux Mint (Cinnamon) theme in deep navy and cyan, with a floating dock at the
top of the screen and a set of sim racing desktop widgets.

<p align="center"><img src="docs/desktop.png" width="820" alt="The Night Stint desktop: dock at the top, widgets down the sides, themed file manager"></p>

## Install

```sh
git clone https://github.com/djpek/Night-Stint
cd Night-Stint
./install.sh
```

That installs the theme, wallpaper and widgets, and turns your panel into a dock
at the top. Your existing panel items (menu, pinned apps, tray, clock) all move
into the dock. To keep your panels exactly as they are and only get the theme
and widgets:

    ./install.sh --no-layout

If something looks half-applied afterwards, press Ctrl+Alt+Esc to restart
Cinnamon.

## Going back

    ./uninstall.sh

The installer saves your panel layout, themes and wallpaper before changing
anything (`~/.config/nightstint/backup.txt`), and the uninstaller puts them back
and removes Night Stint's files.

## What's in it

- **Theme**: Cinnamon (dock, menu, popups), GTK 2/3/4 apps, newer libadwaita
  apps on Mint, and window borders. Pick it by hand under System Settings >
  Themes as "Night-Stint".
- **Wallpaper**: `~/.local/share/backgrounds/night-stint.jpg`
- **Widgets** (right-click the desktop > Add Desklets to add or remove them;
  drag to move; right-click a widget > Configure for its options):
  - **Clock**: time and date.
  - **System**: CPU, GPU, VRAM and RAM. Reads AMD cards directly; uses
    `nvidia-smi` on NVIDIA.
  - **Sim Garage**: launch buttons, plus "Start race night" which opens every
    app you ticked. Edit the apps, icons and commands in Configure.
  - **Next Race**: add races as a name and a start time written like
    `2026-11-15 20:00`, or paste a SimGrid championship link and its races are
    added by themselves. It counts down to the nearest one and shows the one
    after.
  - **Now Playing**: the current song, with its album cover, from any music app or
    browser tab. Click to play or pause.
  - **VR Headset**: whether a Quest is plugged in over USB, and whether WiVRn,
    ALVR or SteamVR is running. Battery shows only if `adb` is installed and the
    headset has allowed USB debugging.

## Firefox

`firefox/install.sh` gives Firefox the same look: a see-through window with the
tab row, address bar and bookmarks bar as separate rounded glass pills, and the
buttons right of the address bar (downloads, extensions, menu) in one outlined
group. It finds your profile, keeps any `chrome/` folder you already had as
`chrome.before-night-stint`, and turns on `userChrome.css` loading. Restart
Firefox after. In Firefox's own Add-ons > Themes pick the plain Dark theme so
nothing fights it. `firefox/install.sh remove` puts it back.

## Icons

Icons are Mint-Y (cyan) as they are, plus icons for the sim racing apps drawn
in the same style. Firefox shows its own current logo.

## Mint's own apps

Windows, buttons, menus and popups are all rounder than stock Mint. GTK 3 apps
(Files, Settings, Software Manager) use the theme directly. Newer GTK 4 apps (Calculator, System Monitor, Text Editor)
get the same colours through `~/.config/gtk-4.0/gtk.css`; any file you had
there is kept as `gtk.css.before-night-stint`. The terminal gets a "Night
Stint" profile, slightly see-through, set as the default; your other
profiles stay in its preferences.

## Things to know

- Cinnamon can't blur what's behind a panel or menu, so the "glass" is
  see-through without the frosted blur.
- App windows are solid, apart from Firefox and the terminal.
- Maximised windows sit below the dock, with a strip of wallpaper showing
  either side of it.
- Folder icons use Mint-Y-Cyan (or Mint-Y-Aqua on older Mint).

## Credits and license

The theme is built from Linux Mint's Mint-Y theme
(https://github.com/linuxmint/mint-themes), recoloured and restyled, and is
under the GPL-3 like the original. See [LICENSE](LICENSE). The widgets, wallpaper and
sim racing app icons are by Dj vrYT.

To change the theme, edit the CSS in `Night-Stint/` and run `./install.sh` again.
