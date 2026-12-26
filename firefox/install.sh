#!/bin/bash
# Night Stint for Firefox. Finds your default Firefox profile, backs up any
# existing chrome/ folder, copies the theme in and turns userChrome on.
#   ./install.sh            install
#   ./install.sh remove     put things back
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
find_profile() {
  for ini in "$HOME/.mozilla/firefox/profiles.ini" "$HOME/.config/mozilla/firefox/profiles.ini" "$HOME/snap/firefox/common/.mozilla/firefox/profiles.ini" "$HOME/.var/app/org.mozilla.firefox/.mozilla/firefox/profiles.ini"; do
    [ -f "$ini" ] || continue
    local base; base="$(dirname "$ini")"
    # the profile the installs section points at, else the one marked Default=1
    local p; p="$(awk -F= '/^\[Install/{f=1} f&&/^Default=/{print $2; exit}' "$ini")"
    [ -z "$p" ] && p="$(awk -F= '/^\[Profile/{f=1;d=0;path=""} f&&/^Path=/{path=$2} f&&/^Default=1/{print path; exit}' "$ini")"
    [ -n "$p" ] && { case "$p" in /*) echo "$p";; *) echo "$base/$p";; esac; return; }
  done
}
PROFILE="$(find_profile)"
[ -n "$PROFILE" ] && [ -d "$PROFILE" ] || { echo "Couldn't find your Firefox profile. Open about:profiles in Firefox and tell me the root directory."; exit 1; }
pgrep -x firefox >/dev/null && echo "Firefox is open; it'll pick the theme up after a restart."
if [ "$1" = remove ]; then
  if [ -d "$PROFILE/chrome.before-night-stint" ]; then rm -rf "$PROFILE/chrome"; mv "$PROFILE/chrome.before-night-stint" "$PROFILE/chrome"; else rm -rf "$PROFILE/chrome"; fi
  rm -f "$PROFILE/user.js"
  echo "Removed. Restart Firefox."; exit 0
fi
if [ -d "$PROFILE/chrome" ] && [ ! -d "$PROFILE/chrome.before-night-stint" ]; then mv "$PROFILE/chrome" "$PROFILE/chrome.before-night-stint"; echo "Your old chrome/ is kept as chrome.before-night-stint"; fi
mkdir -p "$PROFILE/chrome"
cp "$HERE/chrome/userChrome.css" "$HERE/chrome/userContent.css" "$PROFILE/chrome/"
if [ -f "$PROFILE/user.js" ]; then cp "$PROFILE/user.js" "$PROFILE/user.js.before-night-stint"; cat "$HERE/user.js" >> "$PROFILE/user.js"; else cp "$HERE/user.js" "$PROFILE/user.js"; fi
echo "Installed into $PROFILE. Restart Firefox."
echo "Tip: in Firefox, Add-ons > Themes, pick the plain Dark theme so the colours don't fight."
