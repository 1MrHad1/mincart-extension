/**
 * Every style the panel uses, scoped inside a shadow root.
 *
 * A panel injected into someone else's page is in a fight with their CSS
 * unless it is in a shadow root: their `* { box-sizing }`, their `div { }`
 * resets and their z-index stack all reach ordinary injected markup. Inside a
 * shadow root none of it does, and nothing here leaks back out onto the store.
 */
export const PANEL_CSS = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; padding: 0; }

.panel {
  position: fixed;
  top: 16px;
  right: 16px;
  width: 384px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  display: flex;
  flex-direction: column;
  background: #fff;
  color: #18181b;
  border: 1px solid #e4e4e7;
  border-radius: 16px;
  box-shadow: 0 12px 40px rgba(0,0,0,.16);
  font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  z-index: 2147483647;
  overflow: hidden;
}

@media (prefers-color-scheme: dark) {
  .panel { background: #141417; color: #fafafa; border-color: #2a2a30; }
  .sub, .muted { color: #a6a6b0 !important; }
  .card, .field input, .field select { background: #1c1c21 !important; border-color: #2a2a30 !important; color: #fafafa !important; }
  .chip { background: #1c1c21 !important; border-color: #2a2a30 !important; color: #a6a6b0 !important; }
  .rule { background: #2a2a30 !important; }
  .ghost { color: #a6a6b0 !important; }
}

.head { display: flex; align-items: center; gap: 8px; padding: 14px 14px 10px 16px; }
.brand { font-weight: 650; letter-spacing: -.2px; font-size: 15px; }
.spacer { flex: 1; }
.icon-btn {
  width: 32px; height: 32px; border: 0; border-radius: 8px;
  background: transparent; color: inherit; cursor: pointer;
  font-size: 17px; line-height: 1; opacity: .55;
}
.icon-btn:hover { opacity: 1; background: rgba(127,127,127,.12); }

.body { overflow-y: auto; padding: 0 16px 16px; }

.label { font-size: 10.5px; font-weight: 650; letter-spacing: .85px; text-transform: uppercase; color: #52525b; margin: 18px 0 8px; }
.sub { color: #52525b; font-size: 13px; }
.muted { color: #52525b; }
.money { font-variant-numeric: tabular-nums; font-weight: 560; }
.big { font-size: 27px; font-weight: 650; letter-spacing: -.7px; font-variant-numeric: tabular-nums; }
.good { color: #166534; }
.bad { color: #b91c1c; }
.rule { height: 1px; background: #e4e4e7; margin: 14px 0; border: 0; }

.card { border: 1px solid #e4e4e7; border-radius: 12px; padding: 12px; background: #fff; }
.card + .card { margin-top: 10px; }
.card.picked { border-color: #1d4ed8; box-shadow: 0 0 0 1px #1d4ed8; }
.card.tappable { cursor: pointer; }

.row { display: flex; align-items: center; gap: 10px; }
.row.between { justify-content: space-between; }
.col { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.wrap { display: flex; flex-wrap: wrap; gap: 6px; }
.grow { flex: 1; min-width: 0; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.chip {
  border: 1px solid #e4e4e7; background: #f7f7f8; color: #52525b;
  border-radius: 999px; padding: 5px 10px; font-size: 12px; cursor: pointer;
  font-family: inherit; text-align: left;
}
.chip:hover { border-color: #1d4ed8; color: #1d4ed8; }

.field { display: flex; flex-direction: column; gap: 5px; }
.field > span { font-size: 12px; font-weight: 550; }
.field input, .field select {
  font: inherit; font-size: 13.5px; color: inherit;
  padding: 8px 10px; border: 1px solid #e4e4e7; border-radius: 9px;
  background: #fff; width: 100%; font-family: inherit;
}
.field input:focus, .field select:focus { outline: 2px solid #1d4ed8; outline-offset: -1px; border-color: #1d4ed8; }

.btn {
  font: inherit; font-size: 14px; font-weight: 600; font-family: inherit;
  border: 0; border-radius: 10px; padding: 0 16px; min-height: 44px;
  background: #1d4ed8; color: #fff; cursor: pointer; width: 100%;
}
.btn:hover { background: #1a43bd; }
.btn[disabled] { opacity: .45; cursor: default; }
.btn.quiet { background: transparent; color: #1d4ed8; min-height: 36px; font-size: 13px; }
.btn.quiet:hover { background: rgba(29,78,216,.08); }

.ghost { font-size: 12.5px; color: #52525b; }
.thumb { width: 38px; height: 46px; border-radius: 6px; object-fit: cover; background: #f1f1f3; flex: none; }
.pick { display: flex; align-items: center; gap: 9px; padding: 7px 0; }
.pick select { font-size: 13px; padding: 6px 8px; }

.banner { border-radius: 10px; padding: 10px 12px; font-size: 13px; }
.banner.ok { background: rgba(22,101,52,.09); border-left: 3px solid #166534; }
.banner.warn { background: rgba(133,77,14,.09); border-left: 3px solid #854d0e; }
.banner.err { background: rgba(185,28,28,.09); border-left: 3px solid #b91c1c; }

.spin { display: inline-block; width: 13px; height: 13px; border: 2px solid rgba(127,127,127,.3); border-top-color: #1d4ed8; border-radius: 50%; animation: spin .7s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2s; } }
`;
