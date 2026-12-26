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

function GarageDesklet(metadata, id) { this._init(metadata, id); }
GarageDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        this.settings = new Settings.DeskletSettings(this, metadata.uuid, id);
        this.settings.bind("apps", "apps", this._build);
        this.settings.bind("button", "button", this._build);
        this.settings.bind("delay", "delay");
        this.box = new St.BoxLayout({ vertical: true, style_class: "ns-card", width: 330 });
        this.setContent(this.box);
        this.pending = [];
        this._build();
    },
    _icon: function(name) {
        if (name && name.indexOf("/") >= 0)
            return new St.Icon({ gicon: new Gio.FileIcon({ file: Gio.File.new_for_path(name) }), icon_size: 30 });
        return new St.Icon({ icon_name: name || "application-x-executable", icon_size: 30, icon_type: St.IconType.FULLCOLOR });
    },
    _run: function(cmd) {
        try { Util.spawnCommandLine(cmd); } catch (e) { global.logError("Sim Garage: " + e); }
    },
    _build: function() {
        this.box.destroy_all_children();
        this.status = label("", "ns-live");
        this.box.add(row(label("SIM GARAGE", "ns-title"), this.status));
        let apps = (this.apps || []).filter(a => a && a.name && a.cmd).slice(0, 8);
        let line = null;
        apps.forEach((a, i) => {
            if (i % 4 == 0) {
                line = new St.BoxLayout({ vertical: false, style: "padding-top: 8px; spacing: 8px;" });
                this.box.add(line);
            }
            let inner = new St.BoxLayout({ vertical: true, style: "spacing: 4px;" });
            inner.add(this._icon(a.icon), { x_fill: false, x_align: St.Align.MIDDLE });
            inner.add(label(a.name, null), { x_fill: false, x_align: St.Align.MIDDLE });
            let b = new St.Button({ style_class: "ns-tile", child: inner, width: 68, reactive: true });
            b.connect("clicked", () => this._run(a.cmd));
            line.add(b);
        });
        let night = apps.filter(a => a.night);
        if (night.length) {
            let go = new St.Button({ style_class: "ns-go", label: this.button || "Start race night", reactive: true, x_fill: false, x_align: St.Align.MIDDLE });
            go.connect("clicked", () => this._startAll(night));
            let pad = new St.Bin({ style: "padding-top: 10px;", child: go, x_fill: true });
            this.box.add(pad, { x_fill: true });
        }
        if (!apps.length) this.box.add(label("Right-click, Configure, and add your apps.", "ns-muted"));
    },
    _startAll: function(list) {
        if (this.pending.length) return;
        this.pending = list.slice();
        let step = () => {
            let a = this.pending.shift();
            if (!a) { this.status.set_text(""); this.stepTimer = 0; return false; }
            this.status.set_text("STARTING " + a.name.toUpperCase());
            this._run(a.cmd);
            this.stepTimer = Mainloop.timeout_add_seconds(Math.max(1, this.delay || 1), step);
            return false;
        };
        step();
    },
    on_desklet_removed: function() { if (this.stepTimer) Mainloop.source_remove(this.stepTimer); }
};
function main(metadata, id) { return new GarageDesklet(metadata, id); }
