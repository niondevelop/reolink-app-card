/* CSS der Karte */

/* ======================================================================= */
export const RAC_CSS = `
:host { --ra: var(--reolink-accent, #1e8bff); --rb: var(--ha-card-background, var(--card-background-color)); }
/* Farben des Bedienpanels (Option controls_style): dunkel (Standard), wie das Design oder eigene Farben.
   --reolink-controls-background / --reolink-controls-icon lassen sich auch in einem Design (Theme) setzen */
ha-card { --rc-bg: var(--reolink-controls-background, #1f1f21); --rc-fg: var(--reolink-controls-icon, #f2f2f2);
  --rc-bg2: color-mix(in srgb, var(--rc-fg) 7%, var(--rc-bg)); --rc-line: color-mix(in srgb, var(--rc-fg) 9%, transparent); --rc-line2: color-mix(in srgb, var(--rc-fg) 13%, transparent); }
ha-card.cs-theme { --rc-bg: var(--secondary-background-color, #f0f0f0); --rc-fg: var(--primary-text-color, #212121); --rc-bg2: var(--card-background-color, #fff); --rc-line: var(--divider-color, rgba(0,0,0,.12)); --rc-line2: var(--divider-color, rgba(0,0,0,.12)); }
ha-card.cs-custom { --rc-bg: var(--rc-c, #1f1f21); --rc-fg: var(--rc-i, #f2f2f2); }
ha-card { overflow: hidden; padding-bottom: 8px; position: relative; }
.dlg { position: absolute; inset: 0; z-index: 10; display: none; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.55); backdrop-filter: blur(2px); }
.dlg.show { display: flex; }
.dbox { width: 100%; max-width: 320px; padding: 18px 16px 14px; border-radius: 18px; background: #2c2c2e; color: #f2f2f2; box-shadow: 0 12px 32px rgba(0,0,0,.5); }
.dtext { font-size: 15px; line-height: 1.4; text-align: center; margin-bottom: 16px; }
.dtext.info { text-align: left; font-size: 14px; }
.dtext .chk { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.dtext .chk li { display: flex; gap: 8px; align-items: flex-start; }
.dtext .chk ha-icon { flex: none; --mdc-icon-size: 18px; margin-top: 1px; }
.dtext .chk .ok ha-icon { color: #30d158; }
.dtext .chk .bad ha-icon { color: #ff453a; }
.dtext .chk .meh ha-icon { color: #98989d; }
.dbtns button[hidden] { display: none; }
.dbtns:has(button[hidden]) { grid-template-columns: 1fr; }
.chkgrp { flex: none; border-radius: 12px; background: var(--secondary-background-color); }
.chkgrp .row { border-top: 0; }
.dbtns { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.dbtns button { padding: 11px; border-radius: 12px; font-size: 15px; font-weight: 600; background: #3a3a3c; color: #f2f2f2; }
.dbtns button.danger { background: #ff3b30; color: #fff; }
.dbtns button:not(.danger)#dyes { background: var(--ra); color: #fff; }
button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.testbar { display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box; padding: 7px 12px; border: 0; cursor: pointer; font: inherit; font-size: 13px; font-weight: 500; text-align: left; color: #fff; background: #8e44ad; }
.testbar.missing { background: #c0392b; }
.testbar ha-icon { --mdc-icon-size: 18px; flex: none; }
.top { display: flex; align-items: center; gap: 6px; padding: 10px 10px 8px; }
button:focus-visible, .stage:focus-visible { outline: 2px solid var(--ra); outline-offset: 2px; }
.stage:focus { outline: none; }
.tabs { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; flex: 1; }
.tab { display: flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 18px; background: var(--secondary-background-color); white-space: nowrap; font-size: 14px; }
.tab.sel { background: var(--ra); color: #fff; }
.tab .tb { opacity: .75; font-size: 12px; }
.gridbtn { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--secondary-background-color); flex: none; }
.gridbtn.sel { background: var(--ra); color: #fff; }
.gridbtn ha-icon { --mdc-icon-size: 20px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #3ccf8e; flex: none; display: inline-block; }
.dot.sleep { background: #9aa4b2; } .dot.off { background: #555; } .dot.alert { background: #ff5b5b; animation: pulse 1s infinite; }
.hub { display: flex; align-items: center; gap: 8px; padding: 0 10px 8px; flex-wrap: wrap; }
.scene { display: flex; gap: 2px; padding: 3px; border-radius: 12px; background: var(--secondary-background-color); flex: 1; min-width: 230px; }
.scene button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 5px; padding: 6px 4px; border-radius: 9px; font-size: 13px; opacity: .75; }
.scene button ha-icon { --mdc-icon-size: 17px; }
.scene button.sel { background: var(--rb); color: var(--ra); opacity: 1; font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,.2); }
.hub.wrap .scene { flex-basis: 100%; }
.scene button span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.scene.compact button:not(.sel) span { display: none; }
.scene.compact button.sel { flex: 2.4; }
.sd { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; }
.sd ha-icon { --mdc-icon-size: 16px; }
.warns:empty { display: none; }
.warns { display: flex; flex-direction: column; gap: 4px; padding: 0 10px 8px; }
.warn { display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 10px; font-size: 13px; color: #ff9f43; background: color-mix(in srgb, #ff9f43 14%, transparent); }
.warn ha-icon { --mdc-icon-size: 18px; }
.stage { position: relative; background: #000; aspect-ratio: var(--ar, 16/9); overflow: hidden; border-radius: 0; touch-action: pan-y; user-select: none; -webkit-user-select: none;
  /* Eckige Kamerabild-Fläche: Variablen wirken bis in die eingebettete Bildkarte (Shadow DOM) */
  --ha-card-border-radius: 0px; --ha-card-border-width: 0px; --ha-card-box-shadow: none; }
.stage.zoomed { touch-action: none; cursor: grab; }
/* Sehr breite Bilder (z. B. 32:9 der Duo): Mindesthöhe, damit Anzeigen und Bedienleiste im Bild Platz haben;
   beim Klingeln so hoch, dass Anrufbildschirm und Knöpfe ganz zu sehen sind (das Bild bekommt dann Ränder) */
.stage { min-height: 160px; }
.stage.ringing { min-height: 250px; }
.stage:fullscreen { aspect-ratio: auto; }
.stage.pseudofs { position: fixed; inset: 0; z-index: 9999; aspect-ratio: auto; width: 100vw; max-width: none; height: 100vh; height: 100dvh; max-height: none; margin: 0; border: 0; background: #000; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); box-sizing: border-box; }
.stage.gridmode { aspect-ratio: auto; min-height: 120px; }
.media { position: absolute; inset: 0; transform-origin: 0 0; will-change: transform; }
.stage.gridmode .media { display: none; }
.prev { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; opacity: 0; transition: opacity .3s; pointer-events: none; -webkit-user-drag: none; }
.prev.ok { opacity: 1; }
.stage.live .media > .prev { opacity: 0; }
.pic, .pic > * { position: absolute; inset: 0; }
.mjpeg { width: 100%; height: 100%; object-fit: contain; background: #000; }
/* Klingeln mit doorbell_fit: cover – Bild füllt die Fläche */
.stage.fitcover .prev, .stage.fitcover .mjpeg { object-fit: cover; }
.pic ha-camera-stream { display: block; width: 100%; height: 100%; background: transparent; }
.pic ha-card, .pic hui-picture-entity-card { height: 100%; border-radius: 0; border: 0; box-shadow: none; background: transparent; }
video { position: absolute; inset: 0; width: 100%; height: 100%; background: #000; display: none; border-radius: 0; }
ha-hls-player.hls { position: absolute; inset: 0; width: 100%; height: 100%; background: #000; display: none; }
.stage.playing ha-hls-player.hls { display: block; } .stage.hls.playing video#video { display: none; }
.stage.playing video { display: block; } .stage.playing .pic, .stage.playing .media > .prev { display: none; }
/* Fischauge: entzerrtes Bild über dem Original; bei Aufnahmen bleibt unten Platz für die Bedienleiste des Videos */
.fe { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.stage.playing .fe { height: calc(100% - 56px); z-index: 1; } /* über dem HLS-Player, der erst danach eingefügt wird */
.grid { display: none; }
.stage.gridmode .grid { display: grid; grid-template-columns: repeat(var(--cols, 2), 1fr); gap: 2px; }
.cell { position: relative; aspect-ratio: 16/9; background: #111; overflow: hidden; cursor: pointer; }
.cell::after { content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 2; transition: box-shadow .2s; }
.grid.focus .cell.sel { grid-column: 1 / -1; order: -1; aspect-ratio: var(--ar, 16/9); }
.stage.gridmode .grid.focus.side { grid-template-columns: var(--gtc); }
.grid.focus.side .cell.sel { grid-column: var(--selc); grid-row: 1 / span var(--rows); aspect-ratio: auto; }
.cell.sel::after { box-shadow: inset 0 0 0 3px var(--primary-color, #1e8bff); }
.cell.alert::after { box-shadow: inset 0 0 0 3px #ff5b5b; }
.cell.sel.alert::after { box-shadow: inset 0 0 0 3px #ff5b5b, inset 0 0 0 6px var(--primary-color, #1e8bff); }
.cell .cl { z-index: 3; }
.cell .cl { position: absolute; left: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 10px; background: rgba(0,0,0,.55); color: #fff; font-size: 11px; font-weight: 600; }
.ov { position: absolute; left: 8px; right: 8px; display: flex; gap: 6px; align-items: center; pointer-events: none; }
.ov > *, .ov .pillrow > * { pointer-events: auto; }
.ov.top { top: 8px; padding: 0; justify-content: space-between; align-items: flex-start; }
.ov.det { top: 40px; flex-wrap: wrap; }
.pill.btn.bat { border: 0; cursor: pointer; font: inherit; font-size: 12px; font-weight: 600; }
.ov.bottom { bottom: 8px; align-items: flex-end; }
.stage.gridmode .ov.top, .stage.gridmode .ov.det, .stage.gridmode #fs { display: none; }
.stage.gridmode .ov.bottom { top: 8px; bottom: auto; align-items: flex-start; }
.spacer { flex: 1; }
.pillrow { display: flex; gap: 6px; }
.pill { display: inline-flex; align-items: center; gap: 4px; padding: 3px 9px; border-radius: 12px; background: rgba(0,0,0,.55); color: #fff; font-size: 12px; font-weight: 600; backdrop-filter: blur(4px); }
.pill:empty { display: none; }
.pill ha-icon { --mdc-icon-size: 16px; }
.pill.low { color: #ff8a80; }
.pill.btn.icon { padding: 5px; } .pill.btn.icon ha-icon { --mdc-icon-size: 20px; }
.pill.btn, .ov .pill { min-height: 26px; box-sizing: border-box; }
.pill.det { background: var(--c); }
.stage.playing .ov.bottom { bottom: 56px; }
.toast { position: absolute; left: 50%; top: 12px; transform: translate(-50%, -150%); display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 18px; background: var(--c, #ff5b5b); color: #fff; font-size: 13px; font-weight: 600; box-shadow: 0 4px 14px rgba(0,0,0,.35); transition: transform .3s, opacity .3s, visibility .3s; z-index: 4; white-space: nowrap; pointer-events: none; opacity: 0; visibility: hidden; }
.toast.show { transform: translate(-50%, 0); opacity: 1; visibility: visible; }
.toast.wrap { white-space: normal; width: max-content; max-width: calc(100% - 32px); text-align: left; line-height: 1.3; }
.toast ha-icon { --mdc-icon-size: 18px; }
#badge.act, .cell .cst.act { cursor: pointer; background: rgba(255,149,0,.85); }
.cell .cst { margin-left: 2px; display: inline-flex; align-items: center; gap: 3px; font-weight: 500; opacity: .9; }
.cell .cst.act { margin-left: 4px; padding: 0 6px; border-radius: 8px; opacity: 1; }
.cell .cst[hidden] { display: none; }
.cell .cst ha-icon { --mdc-icon-size: 12px; }
.rec { width: 8px; height: 8px; border-radius: 50%; background: #ff3b30; animation: pulse 1.2s infinite; }
@keyframes pulse { 50% { opacity: .3; } }
.preload { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 18px; border-radius: 14px; background: rgba(0,0,0,.55); color: #fff; font-size: 13px; font-weight: 600; backdrop-filter: blur(4px); z-index: 3; pointer-events: none; }
.preload[hidden] { display: none; }
.preload i { display: block; width: 140px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.25); overflow: hidden; }
.preload b { display: block; height: 100%; width: 0; background: #fff; transition: width .2s; }
/* Wiedergabe: 5 s zurück / vor, rechts im Bild mittig über der Bedienleiste des Videos */
.skip { position: absolute; right: 8px; top: calc((100% - 56px) / 2); transform: translateY(-50%); display: flex; flex-direction: column; gap: 8px; z-index: 2; }
.skip .pill.btn.icon { border: 0; border-radius: 50%; width: 38px; height: 38px; padding: 0; justify-content: center; cursor: pointer; }
.skip .pill.btn.icon ha-icon { --mdc-icon-size: 22px; }
.bigplay { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); width: 64px; height: 64px; border-radius: 50%; background: rgba(0,0,0,.5); color: #fff; display: grid; place-items: center; backdrop-filter: blur(4px); }
.bigplay ha-icon { --mdc-icon-size: 38px; }
/* Privatsphäre-Modus: Hinweis im Bild bzw. in der Rasterkachel */
.privov { position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 18px; border-radius: 14px; background: rgba(0,0,0,.6); color: #fff; text-align: center; font-size: 14px; font-weight: 600; backdrop-filter: blur(4px); z-index: 4; max-width: 80%; }
.privov ha-icon { --mdc-icon-size: 34px; }
.privov button { border: 0; border-radius: 18px; padding: 7px 16px; background: var(--primary-color, #1e8bff); color: #fff; font: inherit; font-size: 13px; cursor: pointer; }
.stage.privmode .prev { filter: blur(14px) brightness(.5); }
.cell .cpriv { display: none; position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); z-index: 3; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 12px; background: rgba(0,0,0,.6); color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; }
.cell .cpriv ha-icon { --mdc-icon-size: 16px; }
.cell.priv .cpriv { display: inline-flex; }
.cell.priv .prev { filter: blur(10px) brightness(.5); }
.seg { display: flex; margin: 10px 10px 4px; padding: 3px; border-radius: 10px; background: var(--secondary-background-color); }
.seg button { flex: 1; padding: 7px; border-radius: 8px; font-weight: 600; font-size: 14px; opacity: .7; }
.seg button.sel { background: var(--rb); opacity: 1; color: var(--ra); box-shadow: 0 1px 3px rgba(0,0,0,.2); }
.barwrap { position: relative; padding: 10px 10px 4px; }
.bar { display: flex; justify-content: space-around; align-items: center; gap: 2px; padding: 8px 10px; border-radius: 30px; background: var(--rc-bg); border: 1px solid var(--rc-line); }
.bar.split { display: grid; grid-template-columns: 1fr auto 1fr; gap: 6px; }
.bar .side { display: flex; justify-content: space-around; align-items: center; gap: 2px; min-width: 0; }
.tbn.big { width: 58px; height: 58px; margin: -8px 0; border-radius: 50%; background: var(--rc-bg2); border: 1px solid var(--rc-line2); box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: background .2s, box-shadow .08s, transform .15s; }
.tbn.big ha-icon { --mdc-icon-size: 28px; }
.tbn.big:active { transform: scale(.94); }
.tbn.big.warn { border-color: transparent; box-shadow: 0 0 0 calc(var(--lvl, 0) * 12px) rgba(255,59,48,.3), 0 2px 8px rgba(0,0,0,.35); }
.tbn { width: 44px; height: 44px; border-radius: 14px; display: grid; place-items: center; color: var(--rc-fg); transition: background .2s, color .2s; }
.tbn ha-icon { --mdc-icon-size: 24px; }
.tbn.on { background: var(--ra); color: #fff; }
.tbn.warn { background: #ff3b30; color: #fff; }
.tbn.dis { opacity: .35; }
.pill.btn.on { background: color-mix(in srgb, var(--ra) 85%, transparent); }
.tbn.ring { animation: ring 1.2s ease-in-out infinite; }
/* Gegensprechen verbindet: Hörer pulsiert rot, bis die Verbindung steht */
.tbn.big.connecting { color: #fff; border-color: transparent; animation: talkpulse 1.1s ease-in-out infinite; }
@keyframes talkpulse { 0%, 100% { background: rgba(255,59,48,.35); box-shadow: 0 0 0 0 rgba(255,59,48,.45), 0 2px 8px rgba(0,0,0,.35); } 50% { background: #ff3b30; box-shadow: 0 0 0 9px rgba(255,59,48,0), 0 2px 8px rgba(0,0,0,.35); } }
@keyframes ring { 50% { box-shadow: 0 0 0 7px rgba(255,59,48,.25); } }
.talk { position: absolute; inset: 0; display: none; pointer-events: none; z-index: 3; }
.ring { position: absolute; inset: 0; z-index: 6; display: none; flex-direction: column; justify-content: space-between; align-items: center; padding: 18px 12px 16px; color: #fff;
  background: linear-gradient(rgba(0,0,0,.72), rgba(0,0,0,.15) 45%, rgba(0,0,0,.72)); }
.stage.ringing .ring { display: flex; }
.stage.ringing .bigplay, .stage.ringing .ov, .stage.ringing .talk { display: none !important; }
.rhead { display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
.rhead b { font-size: 18px; } .rhead span:last-child { font-size: 14px; opacity: .85; }
.rbell { width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,.16); animation: ring 1.2s ease-in-out infinite; }
.rbell ha-icon { --mdc-icon-size: 26px; }
.rbtns { display: flex; gap: 64px; }
.rb { display: flex; flex-direction: column; align-items: center; gap: 6px; color: #fff; font-size: 13px; font-weight: 600; }
.rb > span { width: 62px; height: 62px; border-radius: 50%; display: grid; place-items: center; box-shadow: 0 4px 14px rgba(0,0,0,.4); transition: transform .15s; }
.rb:active > span { transform: scale(.93); }
.rb ha-icon { --mdc-icon-size: 30px; }
.rb.no > span { background: #ff3b30; }
.rb.yes > span { background: #34c759; animation: answer 1.4s ease-in-out infinite; }
@keyframes answer { 50% { box-shadow: 0 0 0 10px rgba(52,199,89,.25), 0 4px 14px rgba(0,0,0,.4); } }
.ptz { display: none; padding: 4px 10px 6px; }
.ptz.open { display: block; }
.pwrap { display: flex; align-items: center; justify-content: center; gap: 28px; }
.pad { display: grid; grid-template-columns: repeat(3, 48px); grid-template-rows: repeat(3, 48px); gap: 4px; padding: 6px; border-radius: 50%; background: var(--rc-bg); border: 1px solid var(--rc-line); }
.pd, .pz { display: grid; place-items: center; color: var(--rc-fg); border-radius: 50%; touch-action: none; user-select: none; -webkit-user-select: none; }
.pd:active, .pz:active { background: var(--ra); color: #fff; }
.pd ha-icon { --mdc-icon-size: 30px; }
.pd.u { grid-area: 1 / 2; } .pd.l { grid-area: 2 / 1; } .pd.c { grid-area: 2 / 2; background: var(--rc-bg2); } .pd.r { grid-area: 2 / 3; } .pd.d { grid-area: 3 / 2; }
.pd.c ha-icon { --mdc-icon-size: 20px; }
.pzoom { display: flex; flex-direction: column; gap: 10px; }
.zv { text-align: center; font-size: 12px; opacity: .75; min-height: 14px; }
.pz { width: 48px; height: 48px; background: var(--rc-bg); border: 1px solid var(--rc-line); }
.pre { margin-top: 10px; } .pre small { display: block; margin: 0 2px 6px; opacity: .7; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { padding: 6px 12px; border-radius: 16px; background: var(--rc-bg2); color: var(--rc-fg); font-size: 13px; }
.chip.sel { background: var(--ra); color: #fff; }
.stage.talking .talk { display: block; }
.stage.talking .bigplay { display: none !important; }
/* Sprechanzeige klein oben in der Mitte, damit sie das Bild nicht verdeckt */
.tpill { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 12px; background: rgba(255,59,48,.85); color: #fff; font-size: 12px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; box-shadow: 0 1px 6px rgba(0,0,0,.3); max-width: calc(100% - 140px); overflow: hidden; }
.talk.conn .tpill { background: color-mix(in srgb, var(--ra) 92%, transparent); }
.tw { display: inline-flex; align-items: center; gap: 2px; height: 16px; }
.tw i { width: 3px; height: 5px; border-radius: 2px; background: #fff; }
.talk:not(.lvl) .tw i { animation: tw 1s ease-in-out infinite; }
.talk:not(.lvl) .tw i:nth-child(2) { animation-delay: .15s; } .talk:not(.lvl) .tw i:nth-child(3) { animation-delay: .3s; } .talk:not(.lvl) .tw i:nth-child(4) { animation-delay: .45s; }
.talk.lvl .tw i { transition: height .08s; height: calc(4px + var(--lvl, 0) * 8px); }
.talk.lvl .tw i:nth-child(2), .talk.lvl .tw i:nth-child(3) { height: calc(4px + var(--lvl, 0) * 12px); }
@keyframes tw { 50% { height: 14px; } }
/* Push-to-Talk: im Gespräch ist der Hörer der blaue Sprechknopf (gedrückt halten), daneben rot auflegen */
.tbn.big.ptt { background: var(--ra); color: #fff; border-color: transparent; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.tbn.big.ptt.speaking { transform: scale(1.08); box-shadow: 0 0 0 calc(4px + var(--lvl, 0) * 12px) color-mix(in srgb, var(--ra) 35%, transparent), 0 2px 8px rgba(0,0,0,.35); }
.talk.pttmode:not(.speaking) .tpill { background: rgba(0,0,0,.6); }
.qmenu { position: absolute; right: 14px; bottom: calc(100% - 4px); min-width: 190px; padding: 6px; border-radius: 14px; background: var(--rc-bg); color: var(--rc-fg); box-shadow: 0 8px 24px rgba(0,0,0,.4); z-index: 5; display: none; }
.qmenu.open { display: block; }
/* Schnellantworten in der Anrufansicht: Liste über den Knöpfen, drei Knöpfe enger */
.ring .rlist { background: #1f1f21; color: #f2f2f2; position: static; flex: 1 1 auto; min-height: 0; overflow-y: auto; margin: 0 0 10px; width: min(92%, 360px); min-width: 0; box-sizing: border-box; }
.ring.replying .rhead { display: none; }
.ring .rlist .qopt { padding: 8px 10px; }
.ring.three .rbtns { gap: 32px; }
.rb.rep > span { background: rgba(255,255,255,.22); }
.rb.rep.sel > span { background: #fff; color: #1f1f21; }
.stage.ringing .toast { z-index: 7; }
.qopt { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px; border-radius: 10px; font-size: 14px; text-align: left; }
.qopt ha-icon { --mdc-icon-size: 20px; }
.qopt.sel { color: var(--ra); }
.qopt .chk { margin-left: auto; }
.qopt[aria-disabled] { opacity: .45; }
.qopt small { margin-left: auto; font-size: 11px; }
.more { display: flex; align-items: center; gap: 8px; width: calc(100% - 20px); margin: 6px 10px 0; padding: 8px 4px; border-top: 1px solid var(--divider-color); font-size: 14px; }
.more span { flex: 1; text-align: left; }
.more ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
.settings { padding: 0 10px; display: flex; flex-direction: column; gap: 6px; }
.grp { flex: none; border-radius: 12px; background: var(--secondary-background-color); overflow: hidden; }
.gh { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; font-size: 14px; font-weight: 600; text-align: left; }
.gh span { flex: 1; }
.gh ha-icon { --mdc-icon-size: 20px; }
.gc { color: var(--secondary-text-color); }
.gb { padding: 0 8px 6px; }
.row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px; padding: 8px 4px; border-top: 1px solid var(--divider-color); }
.row.na { opacity: .5; }
.row ha-icon { color: var(--secondary-text-color); --mdc-icon-size: 20px; }
.rl { flex: 1; font-size: 14px; }
.nv { font-size: 13px; color: var(--secondary-text-color); min-width: 36px; text-align: right; }
.rng { width: 100%; margin: 2px 0 0 32px; accent-color: var(--ra); flex-basis: calc(100% - 32px); }
.row select { background: var(--rb); color: inherit; border: 0; border-radius: 8px; padding: 6px 8px; font: inherit; font-size: 13px; max-width: 50%; }
.rowbtn { padding: 6px 12px; border-radius: 8px; background: var(--rb); font-size: 13px; }
.days, .filters { display: flex; gap: 6px; overflow-x: auto; padding: 8px 10px 2px; scrollbar-width: none; }
.days::-webkit-scrollbar, .filters::-webkit-scrollbar, .tabs::-webkit-scrollbar { display: none; }
.more-r { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); }
.more-l { -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to left, #000 calc(100% - 28px), transparent); }
.more-l.more-r { -webkit-mask-image: linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to right, transparent, #000 28px, #000 calc(100% - 28px), transparent); }
.dragging { cursor: grabbing; user-select: none; } .dragging * { pointer-events: none; }
.day { display: flex; flex-direction: column; align-items: center; min-width: 56px; padding: 6px 8px; border-radius: 10px; background: var(--secondary-background-color); }
.day small { font-size: 11px; opacity: .7; } .day b { font-size: 13px; }
.day.sel { background: var(--ra); color: #fff; }
.chip { display: inline-flex; align-items: center; gap: 4px; padding: 5px 11px; border-radius: 15px; border: 1px solid var(--divider-color); font-size: 13px; white-space: nowrap; }
.chip ha-icon { --mdc-icon-size: 16px; }
.chip.sel { background: var(--ra); border-color: var(--ra); color: #fff; }
.pqrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px 0; font-size: 13px; }
.pqrow > span { opacity: .7; }
.pq { display: flex; padding: 2px; border-radius: 9px; background: var(--secondary-background-color); }
.pq button { padding: 4px 12px; border-radius: 7px; font-size: 13px; font-weight: 600; opacity: .7; }
.pq button.sel { background: var(--rb); color: var(--ra); opacity: 1; box-shadow: 0 1px 3px rgba(0,0,0,.2); }
.tl { padding: 12px 12px 2px; }
.tlbar { position: relative; height: 22px; border-radius: 6px; background: var(--secondary-background-color); overflow: hidden; }
.tlbar { cursor: pointer; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.tlbar.zoomed { cursor: grab; }
.tl { position: relative; }
.tlreset { position: absolute; right: 12px; bottom: 0; width: 30px; height: 18px; display: grid; place-items: center; border-radius: 6px; background: var(--secondary-background-color); color: var(--primary-text-color); }
.tlreset[hidden] { display: none; }
.tlreset ha-icon { --mdc-icon-size: 14px; }
.tlbar i { position: absolute; top: 3px; bottom: 3px; min-width: 3px; border-radius: 2px; cursor: pointer; }
.tlbar i.cont { top: 8px; bottom: 8px; background: var(--secondary-text-color); opacity: .35; }
.tlbar i.cur { top: 0; bottom: 0; box-shadow: 0 0 0 2px var(--primary-text-color); }
.tlbar .ph { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--primary-text-color); pointer-events: none; }
.tlh { position: relative; height: 14px; margin-top: 2px; font-size: 10px; color: var(--secondary-text-color); }
.tl.zoomed .tlh { height: 18px; margin-top: 3px; margin-right: 38px; line-height: 18px; }
.tlh span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; font-variant-numeric: tabular-nums; }
.tlh span.first { transform: none; } .tlh span.last { transform: translateX(-100%); }
.list { padding: 4px 6px 0; max-height: 420px; overflow-y: auto; }
.item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 6px; border-radius: 10px; text-align: left; }
.item.sel { background: var(--secondary-background-color); }
.ei { width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--c); flex: none; }
.ei { position: relative; }
.ei img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; opacity: 0; }
.ei img.loaded { opacity: 1; }
/* Mit Vorschaubild: Ereignissymbol als kleines farbiges Abzeichen unten rechts */
.ei.thumb ha-icon { position: absolute; right: -3px; bottom: -3px; z-index: 1; --mdc-icon-size: 12px; width: 18px; height: 18px; display: grid; place-items: center; border-radius: 50%; background: var(--c); color: #fff; box-shadow: 0 0 0 2px var(--card-background-color, #1c1c1e); }
.et { flex: 1; display: flex; flex-direction: column; } .et small { color: var(--secondary-text-color); font-size: 12px; }
.ed { font-size: 12px; color: var(--secondary-text-color); }
.ep { color: var(--ra); }
.msg { display: flex; gap: 8px; align-items: center; justify-content: center; padding: 18px; color: var(--secondary-text-color); font-size: 14px; }

/* ---------- Querformat (breite Karte) ---------- */
/* Option order: Bereiche untereinander in eigener Reihenfolge (Einstellungen und Aufnahmen bleiben unten) */
ha-card.ordered { display: flex; flex-direction: column; }
ha-card.ordered > .testbar { order: 0; }
ha-card.ordered > .phead, ha-card.ordered .more, ha-card.ordered .settings, ha-card.ordered > #pane-play { order: 100; }
ha-card.lay-side, ha-card.lay-bottom { --bar-max: 560px; }
ha-card.lay-side .barwrap, ha-card.lay-bottom .barwrap { box-sizing: border-box; max-width: var(--bar-max); width: 100%; margin-left: auto; margin-right: auto; }
ha-card.lay-side { display: grid; align-items: start; grid-template-columns: minmax(0, 1.75fr) minmax(320px, 1fr); }
ha-card.lay-left { grid-template-columns: minmax(320px, 1fr) minmax(0, 1.75fr); }
ha-card.lay-side > .testbar, ha-card.lay-side > .top, ha-card.lay-side > #hub, ha-card.lay-side > #warns, ha-card.lay-side > #stage,
ha-card.lay-side .barwrap, ha-card.lay-side .ptz { grid-column: 1; }
ha-card.lay-left > .testbar, ha-card.lay-left > .top, ha-card.lay-left > #hub, ha-card.lay-left > #warns, ha-card.lay-left > #stage,
ha-card.lay-left .barwrap, ha-card.lay-left .ptz { grid-column: 2; }
ha-card.lay-side > .testbar { grid-row: 1; }
ha-card.lay-side > .top { grid-row: 2; } ha-card.lay-side > #hub { grid-row: 3; } ha-card.lay-side > #warns { grid-row: 4; }
ha-card.lay-side > #stage { grid-row: 5; } ha-card.lay-side .barwrap { grid-row: 6; } ha-card.lay-side .ptz { grid-row: 7; }
ha-card.lay-side > .seg, ha-card.lay-side > .phead, ha-card.lay-side .more, ha-card.lay-side .settings, ha-card.lay-side > #pane-play { grid-column: 2; }
ha-card.lay-left > .seg, ha-card.lay-left > .phead, ha-card.lay-left .more, ha-card.lay-left .settings, ha-card.lay-left > #pane-play { grid-column: 1; }
ha-card.lay-side > .seg, ha-card.lay-side > .phead { grid-row: 1 / span 2; align-self: start; margin: 10px 12px 4px; }
ha-card.lay-side .more { display: none; }
ha-card.lay-side .settings { grid-row: 3 / span 5; align-self: stretch; contain: size; overflow-y: auto; }
ha-card.lay-side > #pane-play { grid-row: 3 / span 5; align-self: stretch; contain: size; overflow-y: auto; }
ha-card.lay-right > .seg, ha-card.lay-right > .phead, ha-card.lay-right .settings, ha-card.lay-right > #pane-play { border-left: 1px solid var(--divider-color, rgba(255,255,255,.08)); }
ha-card.lay-left > .seg, ha-card.lay-left > .phead, ha-card.lay-left .settings, ha-card.lay-left > #pane-play { border-right: 1px solid var(--divider-color, rgba(255,255,255,.08)); }
ha-card.lay-side > .dlg { grid-column: 1 / -1; }
/* Seitenleiste als Slide-Panel: Ereignisse oder Einstellungen, zuklappbar */
.phead { display: none; align-items: center; gap: 8px; }
.ptabs { flex: 1; display: flex; padding: 3px; border-radius: 10px; background: var(--secondary-background-color); min-width: 0; }
.ptabs button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 7px 6px; border-radius: 8px; font-weight: 600; font-size: 14px; opacity: .7; min-width: 0; white-space: nowrap; }
.ptabs button span { overflow: hidden; text-overflow: ellipsis; }
.ptabs button ha-icon { --mdc-icon-size: 18px; flex: none; }
.ptabs button.sel { background: var(--rb); opacity: 1; color: var(--ra); box-shadow: 0 1px 3px rgba(0,0,0,.2); }
.pclose { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--secondary-background-color); flex: none; }
.pclose ha-icon { --mdc-icon-size: 22px; }
ha-card.lay-side > .phead { display: flex; }
ha-card.lay-side > .phead, ha-card.lay-side .settings, ha-card.lay-side > #pane-play { animation: rac-slide .22s ease-out; }
ha-card.lay-left > .phead, ha-card.lay-left .settings, ha-card.lay-left > #pane-play { animation-name: rac-slide-l; }
@keyframes rac-slide { from { opacity: 0; transform: translateX(24px); } }
@keyframes rac-slide-l { from { opacity: 0; transform: translateX(-24px); } }
/* Zugeklappt: die Spalte des Panels bleibt mit Breite 0 stehen, damit die Zuordnung der Spalten (rechts/links) gleich bleibt */
ha-card.lay-side.pan-none { grid-template-columns: minmax(0, 1fr) 0; }
ha-card.lay-left.pan-none { grid-template-columns: 0 minmax(0, 1fr); }
ha-card.lay-side.playing .barwrap, ha-card.lay-side.playing .ptz { display: none; }
/* Bedienpanel ausgeblendet (Option show_controls: false) */
ha-card.no-controls .barwrap, ha-card.no-controls .ptz { display: none !important; }
.backlive { display: none; align-items: center; gap: 8px; padding: 10px 20px; margin: 12px auto; border-radius: 24px; background: var(--ra); color: #fff; font-weight: 600; font-size: 15px; }
.backlive ha-icon { --mdc-icon-size: 20px; }
ha-card.lay-side.playing .backlive { display: flex; grid-row: 6; grid-column: 1; justify-self: center; }
ha-card.lay-left.playing .backlive { grid-column: 2; }
.top .pedge { display: none; }
/* Seitenleiste links: Einblende-Knopf an den Anfang der Kopfzeile */
.top .pedge.left { order: -1; }
ha-card.lay-bottom > #stage { max-height: 62vh; width: min(100%, calc(62vh * 16 / 9)); margin: 0 auto; }
ha-card.lay-bottom > .seg { max-width: var(--bar-max); margin-left: auto; margin-right: auto; }
ha-card.lay-bottom .days, ha-card.lay-bottom .filters { justify-content: center; flex-wrap: wrap; }
ha-card.lay-bottom .list { display: grid; grid-template-columns: 1fr 1fr; column-gap: 8px; }
`;
