const Desklet = imports.ui.desklet;
const St = imports.gi.St;
const GLib = imports.gi.GLib;
const Gio = imports.gi.Gio;
const Mainloop = imports.mainloop;
const Settings = imports.ui.settings;
const Util = imports.misc.util;

function label(text, cls) { return new St.Label({ text: text, style_class: cls }); }
function row(left, right) {
    let b = new St.BoxLayout({ vertical: false });
    b.add(left, { expand: true, x_fill: true, x_align: St.Align.START });
    if (right) b.add(right, { x_fill: false, x_align: St.Align.END });
    return b;
}
function Bar(width) { this._init(width); }
Bar.prototype = {
    _init: function(width) {
        this.width = width;
        this.actor = new St.BoxLayout({ style_class: "ns-bar", width: width });
        this.fill = new St.Bin({ style_class: "ns-fill", width: 0 });
        this.actor.add(this.fill, { x_fill: false, x_align: St.Align.START });
    },
    set: function(frac, cls) {
        frac = Math.max(0, Math.min(1, frac || 0));
        this.fill.style_class = cls || "ns-fill";
        this.fill.set_width(Math.round(this.width * frac));
    }
};
function readFile(path) {
    try {
        let [ok, data] = GLib.file_get_contents(path);
        if (!ok) return null;
        return (data instanceof Uint8Array ? imports.byteArray.toString(data) : String(data)).trim();
    } catch (e) { return null; }
}

function VrDesklet(metadata, id) { this._init(metadata, id); }
VrDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        this.script = metadata.path + "/status.sh";
        let box = new St.BoxLayout({ vertical: true, style_class: "ns-card", width: 256 });
        this.state = label("", "ns-off");
        box.add(row(label("VR HEADSET", "ns-title"), this.state));
        this.stream = label("-", "ns-strong");
        let r1 = row(label("Streaming", "ns-muted"), this.stream); r1.style = "padding-top: 7px;";
        this.batt = label("-", "ns-strong");
        this.battRow = row(label("Battery", "ns-muted"), this.batt); this.battRow.style = "padding-top: 5px; padding-bottom: 4px;";
        this.bar = new Bar(224);
        box.add(r1); box.add(this.battRow); box.add(this.bar.actor);
        this.setContent(box);
        this._poll();
        this.timer = Mainloop.timeout_add_seconds(5, () => { this._poll(); return true; });
    },
    _poll: function() {
        Util.spawnCommandLineAsyncIO("sh \"" + this.script + "\"", (out) => {
            let v = {};
            String(out).split("\n").forEach(l => { let i = l.indexOf("="); if (i > 0) v[l.substring(0, i)] = l.substring(i + 1).trim(); });
            let usb = v.usb == "1";
            this.state.set_text(usb ? "PLUGGED IN" : v.stream ? "STREAMER ON" : "NOT CONNECTED");
            this.state.style_class = usb || v.stream ? "ns-live" : "ns-off";
            this.stream.set_text(v.stream ? v.stream + (v.steamvr == "1" ? " + SteamVR" : "") : v.steamvr == "1" ? "SteamVR" : "Off");
            let b = parseInt(v.battery);
            if (isNaN(b)) { this.batt.set_text(usb ? "adb needed" : "-"); this.bar.set(0); }
            else { this.batt.set_text(b + "%"); this.bar.set(b / 100, b < 20 ? "ns-fill-bad" : b < 40 ? "ns-fill-warn" : "ns-fill-good"); }
        });
    },
    on_desklet_removed: function() { if (this.timer) Mainloop.source_remove(this.timer); }
};
function main(metadata, id) { return new VrDesklet(metadata, id); }
