#!/bin/sh
# Prints the VR state as key=value lines for the desklet.
usb=0
grep -qsi 2833 /sys/bus/usb/devices/*/idVendor && usb=1
stream=
pgrep -x wivrn-server >/dev/null 2>&1 && stream=WiVRn
[ -z "$stream" ] && pgrep -f 'alvr_dashboard|alvr_streamer|vrmonitor.*alvr' >/dev/null 2>&1 && stream=ALVR
steamvr=0
pgrep -x vrserver >/dev/null 2>&1 && steamvr=1
battery=
if [ "$usb" = 1 ] && command -v adb >/dev/null 2>&1; then
  battery=$(timeout 2 adb shell dumpsys battery 2>/dev/null | awk '/^ *level:/{print $2; exit}')
fi
echo "usb=$usb"; echo "stream=$stream"; echo "steamvr=$steamvr"; echo "battery=$battery"
