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

const W = 298;
function SystemDesklet(metadata, id) { this._init(metadata, id); }
SystemDesklet.prototype = {
    __proto__: Desklet.Desklet.prototype,
    _init: function(metadata, id) {
        Desklet.Desklet.prototype._init.call(this, metadata, id);
        this.settings = new Settings.DeskletSettings(this, metadata.uuid, id);
        this.settings.bind("interval", "interval", this._restart);
        let box = new St.BoxLayout({ vertical: true, style_class: "ns-card", width: 330 });
        box.add(row(label("SYSTEM", "ns-title"), label("LIVE", "ns-live")));
        this.rows = {};
        for (let name of ["CPU", "GPU", "VRAM", "RAM"]) {
            let value = label("-", "ns-strong");
            let bar = new Bar(W);
            let r = row(label(name, "ns-muted"), value);
            r.style = "padding-top: 7px; padding-bottom: 4px;";
            box.add(r); box.add(bar.actor);
            this.rows[name] = { value: value, bar: bar, line: r };
        }
        this.setContent(box);
        this.prevCpu = null;
        this._findSensors();
        this._restart();
    },
    _findSensors: function() {
        this.cpuTemp = null; this.gpuTemp = null; this.gpuDir = null;
        for (let i = 0; i < 16; i++) {
            let d = "/sys/class/hwmon/hwmon" + i;
            let n = readFile(d + "/name");
            if (!n) continue;
            if (!this.cpuTemp && ["k10temp", "coretemp", "zenpower"].indexOf(n) >= 0) this.cpuTemp = d + "/temp1_input";
            if (!this.gpuTemp && ["amdgpu", "radeon", "nouveau"].indexOf(n) >= 0) this.gpuTemp = d + "/temp1_input";
        }
        for (let i = 0; i < 4; i++) {
            let d = "/sys/class/drm/card" + i + "/device";
            if (readFile(d + "/gpu_busy_percent") !== null) { this.gpuDir = d; break; }
        }
        this.nvidia = !this.gpuDir && GLib.find_program_in_path("nvidia-smi") !== null;
    },
    _restart: function() {
        if (this.timer) Mainloop.source_remove(this.timer);
        this._update();
        this.timer = Mainloop.timeout_add_seconds(Math.max(1, this.interval || 2), () => { this._update(); return true; });
    },
    _set: function(name, text, frac) {
        let r = this.rows[name];
        r.value.set_text(text);
        r.bar.set(frac, frac > 0.92 ? "ns-fill-bad" : frac > 0.78 ? "ns-fill-warn" : "ns-fill");
    },
    _temp: function(path) {
        let t = path ? parseInt(readFile(path)) : NaN;
        return isNaN(t) ? "" : " · " + Math.round(t / 1000) + "°";
    },
    _update: function() {
        // CPU: share of time not idle since the last look
        let stat = readFile("/proc/stat");
        if (stat) {
            let p = stat.split("\n")[0].trim().split(/\s+/).slice(1).map(Number);
            let idle = p[3] + (p[4] || 0), total = p.reduce((a, b) => a + b, 0);
            if (this.prevCpu) {
                let dt = total - this.prevCpu[1], di = idle - this.prevCpu[0];
                let use = dt > 0 ? 1 - di / dt : 0;
                this._set("CPU", Math.round(use * 100) + "%" + this._temp(this.cpuTemp), use);
            }
            this.prevCpu = [idle, total];
        }
        let mem = readFile("/proc/meminfo");
        if (mem) {
            let get = (k) => { let m = mem.match(new RegExp(k + ":\\s+(\\d+)")); return m ? parseInt(m[1]) : 0; };
            let total = get("MemTotal"), used = total - get("MemAvailable");
            if (total > 0) this._set("RAM", (used / 1048576).toFixed(1) + " / " + Math.round(total / 1048576) + " GB", used / total);
        }
        if (this.gpuDir) {
            let busy = parseInt(readFile(this.gpuDir + "/gpu_busy_percent"));
            if (!isNaN(busy)) this._set("GPU", busy + "%" + this._temp(this.gpuTemp), busy / 100);
            let used = parseInt(readFile(this.gpuDir + "/mem_info_vram_used")), total = parseInt(readFile(this.gpuDir + "/mem_info_vram_total"));
            if (total > 0) this._set("VRAM", (used / 1073741824).toFixed(1) + " / " + Math.round(total / 1073741824) + " GB", used / total);
        } else if (this.nvidia) {
            Util.spawnCommandLineAsyncIO("nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits", (out) => {
                let v = String(out).trim().split("\n")[0].split(",").map(s => parseFloat(s));
                if (v.length < 4 || isNaN(v[0])) return;
                this._set("GPU", v[0] + "% · " + v[1] + "°", v[0] / 100);
                this._set("VRAM", (v[2] / 1024).toFixed(1) + " / " + Math.round(v[3] / 1024) + " GB", v[2] / v[3]);
            });
        } else {
            this.rows.GPU.value.set_text("not found");
            this.rows.VRAM.value.set_text("-");
        }
    },
    on_desklet_removed: function() { if (this.timer) Mainloop.source_remove(this.timer); }
};
function main(metadata, id) { return new SystemDesklet(metadata, id); }
