// Night Stint for Firefox: lets userChrome.css load, and a dark system look
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
user_pref("browser.theme.content-theme", 0);
user_pref("browser.theme.toolbar-theme", 0);
user_pref("layout.css.prefers-color-scheme.content-override", 0);
user_pref("svg.context-properties.content.enabled", true);
// a see-through window on Linux (X11 with a compositor, which Cinnamon has)
user_pref("mozilla.widget.use-argb-visuals", true);
user_pref("widget.transparent-windows", true);
user_pref("browser.tabs.allow_transparent_browser", true);
user_pref("gfx.webrender.all", true);
