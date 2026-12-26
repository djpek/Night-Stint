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

function parseWhen(s) {
    let m = String(s || "").trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/);
    if (!m) return null;
    return GLib.DateTime.new_local(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), 0);
}
function NextRaceDesklet(metadata, id) { this._init(metadata, id); }
NextRaceDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        this.settings = new Settings.DeskletSettings(this, metadata.uuid, id);
        this.settings.bind("events", "events", this._tick);
        this.settings.bind("simgrid", "simgrid", () => this._fetchSimGrid());
        this.sgEvents = this._loadCache();
        let box = new St.BoxLayout({ vertical: true, style_class: "ns-card", width: 330 });
        this.state = label("", "ns-live");
        box.add(row(label("NEXT RACE", "ns-title"), this.state));
        this.count = label("", "ns-mid");
        this.count.style = "padding-top: 4px;";
        this.what = label("", "ns-muted");
        this.after = label("", "ns-small");
        box.add(this.count); box.add(this.what); box.add(this.after);
        this.setContent(box);
        this._tick();
        this.timer = Mainloop.timeout_add_seconds(20, () => { this._tick(); return true; });
        this._fetchSimGrid();
        this.sgTimer = Mainloop.timeout_add_seconds(1800, () => { this._fetchSimGrid(); return true; });
    },
    // SimGrid: each championship page lists its next races with the start in UTC and the session
    // lengths. Pages are downloaded in the background (the desktop never waits on them); the race
    // start is the event start plus the practice and qualifying sessions before the race.
    _cachePath: function() { return GLib.get_user_cache_dir() + "/nightstint-simgrid.json"; },
    _loadCache: function() {
        try { return JSON.parse(readFile(this._cachePath()) || "[]").map(e => ({ name: e.name, at: GLib.DateTime.new_from_unix_local(e.t), raw: "", sg: true })); }
        catch (e) { return []; }
    },
    _fetchSimGrid: function() {
        let list = (this.simgrid || []).map(c => ({ url: String(c.url || "").trim(), name: String(c.name || "").trim() })).filter(c => /thesimgrid\.com\/championships\/\d+/.test(c.url));
        if (!list.length) { this.sgEvents = []; this._tick(); return; }
        let got = [], left = list.length;
        list.forEach(c => {
            let url = "https://www.thesimgrid.com/championships/" + c.url.match(/championships\/(\d+)/)[1];
            Gio.File.new_for_uri(url).load_contents_async(null, (f, res) => {
                try {
                    let [ok, data] = f.load_contents_finish(res);
                    let html = data instanceof Uint8Array ? imports.byteArray.toString(data) : String(data);
                    got = got.concat(this._parseSimGrid(html, c.name));
                } catch (e) { global.logError("nightstint-nextrace: SimGrid " + url + ": " + e); }
                if (--left == 0) {
                    if (got.length) {
                        this.sgEvents = got;
                        try { GLib.file_set_contents(this._cachePath(), JSON.stringify(got.map(e => ({ name: e.name, t: e.at.to_unix() })))); } catch (e) {}
                    }
                    this._tick();
                }
            });
        });
    },
    _parseSimGrid: function(html, short) {
        let title = (html.match(/<title>([^<|]*)/) || [, "SimGrid"])[1].replace(/&amp;/g, "&").trim();
        let champ = short || title.split(/ PRESENTED BY | presented by | - /)[0].trim();
        let out = [];
        let cards = html.split('class="schedule-card').slice(1);
        cards.forEach(card => {
            let t = card.match(/<time datetime="(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)Z"/);
            if (!t) return;
            let track = (card.match(/schedule-track">([^<]*)/) || [, ""])[1].replace(/&amp;/g, "&").replace(/ \(WEC\)$/, "").trim();
            // minutes of each session before the race (P, Q, ...); "1h 15m" style
            let before = 0, re = /<strong[^>]*>\s*([^<]*?)\s*<\/strong>\s*<span[^>]*>\s*([A-Z]+)\s*</g, m;
            while ((m = re.exec(card))) {
                if (m[2] == "R") break;
                let h = (m[1].match(/(\d+)h/) || [, 0])[1], mi = (m[1].match(/(\d+)m/) || [, 0])[1];
                before += (+h) * 60 + (+mi);
            }
            let at = GLib.DateTime.new_utc(+t[1], +t[2], +t[3], +t[4], +t[5], +t[6]).add_minutes(before).to_local();
            out.push({ name: champ + " · " + track, at: at, raw: "", sg: true });
        });
        return out;
    },
    _tick: function() {
        let now = GLib.DateTime.new_now_local();
        let list = (this.events || []).map(e => ({ name: e.name || "Race", at: parseWhen(e.when), raw: e.when })).concat(this.sgEvents || []);
        let bad = list.filter(e => !e.at && e.raw);
        // a race stays up as "on now" for three hours after it starts
        let up = list.filter(e => e.at && e.at.difference(now) > -3 * 3600 * 1e6).sort((a, b) => a.at.compare(b.at));
        this.after.set_text(""); this.state.set_text("");
        if (!up.length) {
            this.count.set_text(bad.length ? "Check the date" : "Nothing planned");
            this.what.set_text(bad.length ? "\"" + bad[0].raw + "\" should look like 2026-11-15 12:00" : "Right-click, Configure, and add a race.");
            return;
        }
        let e = up[0], secs = Math.floor(e.at.difference(now) / 1e6);
        if (secs <= 0) {
            this.count.set_text("Race time");
            this.state.set_text("ON NOW");
        } else {
            let d = Math.floor(secs / 86400), h = Math.floor(secs % 86400 / 3600), m = Math.ceil(secs % 3600 / 60);
            if (m == 60) { m = 0; h += 1; }
            this.count.set_text((d ? d + " d  " : "") + (d || h ? h + " h  " : "") + m + " m");
            if (secs < 3600) this.state.set_text("SOON");
        }
        this.what.set_text(e.name + " · " + e.at.format("%A %-e %b, %H:%M"));
        if (up.length > 1) this.after.set_text("Then: " + up[1].name + ", " + up[1].at.format("%-e %b %H:%M"));
    },
    on_desklet_removed: function() { if (this.timer) Mainloop.source_remove(this.timer); if (this.sgTimer) Mainloop.source_remove(this.sgTimer); }
};
function main(metadata, id) { return new NextRaceDesklet(metadata, id); }
