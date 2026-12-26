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

function ClockDesklet(metadata, id) { this._init(metadata, id); }
ClockDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        this.settings = new Settings.DeskletSettings(this, metadata.uuid, id);
        this.settings.bind("use24", "use24", this._tick);
        this.settings.bind("seconds", "seconds", this._tick);
        let box = new St.BoxLayout({ vertical: true, style_class: "ns-card", width: 330 });
        this.time = label("", "ns-big");
        this.date = label("", "ns-muted");
        box.add(this.time); box.add(this.date);
        this.setContent(box);
        this._tick();
        this.timer = Mainloop.timeout_add_seconds(1, () => { this._tick(); return true; });
    },
    _tick: function() {
        let now = GLib.DateTime.new_now_local();
        let f = (this.use24 ? "%H:%M" : "%-I:%M") + (this.seconds ? ":%S" : "");
        this.time.set_text(now.format(f));
        this.date.set_text(now.format("%A %-e %B"));
    },
    on_desklet_removed: function() { if (this.timer) Mainloop.source_remove(this.timer); }
};
function main(metadata, id) { return new ClockDesklet(metadata, id); }
