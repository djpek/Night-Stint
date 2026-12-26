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

const MPRIS = "org.mpris.MediaPlayer2";
function call(name, path, iface, method, params, cb) {
    Gio.DBus.session.call(name, path, iface, method, params, null, Gio.DBusCallFlags.NONE, 1500, null, (c, res) => {
        try { cb(c.call_finish(res)); } catch (e) { cb(null); }
    });
}
function NowPlayingDesklet(metadata, id) { this._init(metadata, id); }
NowPlayingDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        let inner = new St.BoxLayout({ vertical: false, style: "spacing: 12px;" });
        this.art = new St.Bin({ style_class: "ns-art", width: 54, height: 54 });
        let text = new St.BoxLayout({ vertical: true, width: 180 });
        this.head = label("NOW PLAYING", "ns-title");
        this.title = label("Nothing playing", "ns-strong");
        this.artist = label("", "ns-small");
        this.bar = new Bar(180);
        text.add(this.head); text.add(this.title); text.add(this.artist);
        let pad = new St.Bin({ style: "padding-top: 6px;", child: this.bar.actor });
        text.add(pad);
        inner.add(this.art, { y_fill: false, y_align: St.Align.MIDDLE }); inner.add(text);
        this.button = new St.Button({ style_class: "ns-card", child: inner, reactive: true });
        this.button.connect("clicked", () => { if (this.player) call(this.player, "/org/mpris/MediaPlayer2", MPRIS + ".Player", "PlayPause", null, () => this._poll()); });
        this.setContent(this.button);
        this._poll();
        this.timer = Mainloop.timeout_add_seconds(2, () => { this._poll(); return true; });
    },
    _poll: function() {
        call("org.freedesktop.DBus", "/org/freedesktop/DBus", "org.freedesktop.DBus", "ListNames", null, (r) => {
            let names = r ? r.deep_unpack()[0].filter(n => n.indexOf(MPRIS + ".") == 0) : [];
            if (!names.length) return this._show(null);
            let found = [], left = names.length;
            names.forEach(n => call(n, "/org/mpris/MediaPlayer2", "org.freedesktop.DBus.Properties", "GetAll", new GLib.Variant("(s)", [MPRIS + ".Player"]), (p) => {
                if (p) { let d = p.deep_unpack()[0]; d.__name = n; found.push(d); }
                if (--left == 0) {
                    let st = (d) => d.PlaybackStatus ? d.PlaybackStatus.deep_unpack() : "";
                    this._show(found.filter(d => st(d) == "Playing")[0] || found.filter(d => st(d) == "Paused")[0] || null);
                }
            }));
        });
    },
    _show: function(d) {
        if (!d) {
            this.player = null;
            this.head.set_text("NOW PLAYING"); this.title.set_text("Nothing playing"); this.artist.set_text(""); this.bar.set(0);
            this.art.style = ""; this.artUrl = null; return;
        }
        this.player = d.__name;
        let md = d.Metadata ? d.Metadata.deep_unpack() : {};
        let get = (k) => md[k] ? md[k].deep_unpack() : null;
        let artist = get("xesam:artist");
        this.head.set_text(d.PlaybackStatus.deep_unpack() == "Playing" ? "NOW PLAYING" : "PAUSED");
        this.title.set_text(String(get("xesam:title") || "Unknown"));
        this.artist.set_text(Array.isArray(artist) ? artist.join(", ") : String(artist || ""));
        let len = Number(get("mpris:length") || 0), pos = d.Position ? Number(d.Position.deep_unpack()) : 0;
        this.bar.set(len > 0 ? pos / len : 0);
        this._setArt(String(get("mpris:artUrl") || ""));
    },
    // Album cover: local files are used as they are; web covers (Spotify gives an https link) are
    // downloaded once in the background into ~/.cache/nightstint-art, so the desktop never waits on it.
    _setArt: function(url) {
        if (url == this.artUrl) return;
        this.artUrl = url;
        let show = (path) => { if (this.artUrl == url) this.art.style = "background-image: url(\"" + path.replace(/"/g, "") + "\"); background-size: 54px 54px; background-gradient-direction: none; background-color: transparent; border-radius: 12px;"; };
        if (!url) { this.art.style = ""; return; }
        if (url.indexOf("file://") == 0) { show(decodeURIComponent(url.substring(7))); return; }
        if (!/^https?:\/\//.test(url)) { this.art.style = ""; return; }
        let dir = GLib.get_user_cache_dir() + "/nightstint-art";
        let path = dir + "/" + GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, url, -1) + ".img";
        if (GLib.file_test(path, GLib.FileTest.EXISTS)) { show(path); return; }
        this.art.style = "";
        GLib.mkdir_with_parents(dir, 0o755);
        let tmp = path + ".part";
        Gio.File.new_for_uri(url).copy_async(Gio.File.new_for_path(tmp), Gio.FileCopyFlags.OVERWRITE, GLib.PRIORITY_LOW, null, null, (src, res) => {
            try {
                src.copy_finish(res);
                Gio.File.new_for_path(tmp).move(Gio.File.new_for_path(path), Gio.FileCopyFlags.OVERWRITE, null, null);
                show(path);
            } catch (e) { global.logError("nightstint-nowplaying: album cover download failed: " + e); }
        });
    },
    on_desklet_removed: function() { if (this.timer) Mainloop.source_remove(this.timer); }
};
function main(metadata, id) { return new NowPlayingDesklet(metadata, id); }
