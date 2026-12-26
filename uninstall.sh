#!/bin/bash
# Puts the desktop back the way it was before Night Stint and removes its files.
CFG="$HOME/.config/nightstint"
if [ -f "$CFG/backup.txt" ]; then
  while read -r schema key value; do
    gsettings set "$schema" "$key" "$value" 2>/dev/null
  done < "$CFG/backup.txt"
  mv "$CFG/backup.txt" "$CFG/backup-used.txt"
  echo "Restored your earlier desktop settings."
else
  gsettings reset org.cinnamon.theme name
  gsettings reset org.cinnamon.desktop.interface gtk-theme
  gsettings reset org.cinnamon.desktop.wm.preferences theme
  echo "No saved settings found; reset the themes to Mint's defaults."
fi
rm -f "$HOME/.local/share/gtksourceview-4/styles/night-stint.xml" "$HOME/.local/share/gtksourceview-5/styles/night-stint.xml"
rm -rf "$HOME/.themes/Night-Stint" "$HOME/.icons/Night-Stint" "$HOME/.local/share/backgrounds/night-stint.jpg"
if [ -f "$HOME/.config/gtk-4.0/gtk.css.before-night-stint" ]; then mv "$HOME/.config/gtk-4.0/gtk.css.before-night-stint" "$HOME/.config/gtk-4.0/gtk.css"
elif grep -qs "Night Stint" "$HOME/.config/gtk-4.0/gtk.css"; then rm -f "$HOME/.config/gtk-4.0/gtk.css"; fi
rm -rf "$HOME"/.local/share/cinnamon/desklets/nightstint-*@djvryt "$HOME"/.local/share/cinnamon/applets/nightstint-*@djvryt
echo "Night Stint removed. Press Ctrl+Alt+Esc to restart Cinnamon if anything lingers."
