import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, theme, appHome, checking, window as appWindow, nextCommand, props,
  openOverlay, closeOverlay } from "herdr";
import { PROVIDERS, sections, detail } from "./model.js";

const MOD = "usage-pace";
function pct(n) { return `${n}%`; }
function text(value, color, size = 10) { return div().text_size(size).line_height(`${size + 4}px`).text_color(color).child(value); }

export default class UsagePace extends View {
  init(_props, cx) {
    this.data = null;
    this.busy = false;
    this.error = null;
    if (checking() || props()?.detail) return;
    this.refresh(cx);
    cx.timer.every(60000, cx => {
      // Time markers move even when the collector returns its five-minute cache.
      if (appWindow()?.visible) this.refresh(cx);
    });
    cx.spawn(async cx => {
      for (;;) {
        if (await nextCommand() === "refresh") this.refresh(cx, true);
      }
    });
  }

  refresh(cx, force = false) {
    if (this.busy || checking()) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async cx => {
      try {
        const args = [`${appHome()}/mods/${MOD}/collector.py`, "--state", `${appHome()}/data/${MOD}`,
          "--providers", ...PROVIDERS];
        if (force) args.push("--force");
        const result = await exec("/usr/bin/python3", args, { timeout: 25000 });
        if (result.code !== 0) throw new Error("利用枠を取得できませんでした");
        this.data = JSON.parse(result.stdout);
        this.error = null;
      } catch (e) {
        this.error = String(e.message || e);
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  showDetail(row) {
    openOverlay({ mod: MOD, kind: "dialog", width: 420, height: 290, props: { detail: detail(row) } });
  }

  bar(row, weekly, t) {
    const amount = weekly ? row.used : row.remaining;
    const color = row.stale ? t.dim : weekly ? t.accent : t[row.tone];
    const height = weekly ? 8 : 6;
    // Percent lengths stay aligned with the track at any sidebar width or zoom.
    return div().relative().w_full().h(height + 4).flex_shrink_0()
      .accessibility_label(detail(row))
      .child(div().absolute().left(0).top(2).w_full().h(height).rounded(3).bg(t.border))
      .when(amount !== null && amount > 0, el => el.child(
        div().absolute().left(0).top(2).w(pct(amount)).h(height).rounded(3).bg(color)))
      .when(weekly && row.over > 0, el => el.child(
        div().absolute().left(pct(row.elapsed)).top(2).w(pct(row.over)).h(height).bg(t.ansi3)))
      .when(weekly && row.elapsed !== null, el => el.child(
        div().absolute().left(pct(row.elapsed)).ml(row.elapsed > 0 ? -1 : 0).top(0).w(2).h(height + 4).bg(t.foreground)));
  }

  row(row, weekly, t, index) {
    const unavailable = row.used === null;
    const untilReset = row.reset === null ? null : row.reset - Date.now() / 1000;
    const resetSoon = weekly && untilReset > 0 && untilReset < 86400;
    const value = unavailable ? "未取得" : weekly ? `${Math.round(row.used)}%` : `残り ${Math.floor(row.remaining + 1e-9)}%`;
    const status = row.expired ? row.resetText : row.stale && !unavailable ? "更新待ち · 参考値" : !row.row ? "短期枠の情報なし" : resetSoon ? `${row.resetText}でリセット` : row.resetText;
    const statusLine = !row.expired && !row.stale && row.row && untilReset > 0
      ? h_flex().gap(2).items_center().accessibility_label(status)
        .child(text("あと", t.dim, 9))
        .child(text(row.resetText.slice(2), t.muted, 10))
        .when(resetSoon, el => el.child(text("でリセット", t.dim, 9)))
      : text(status, (row.stale && !unavailable) || row.expired ? t.ansi3 : t.dim, 9);
    const label = row.row && !weekly && row.seconds !== 18000 ? `${row.provider} · ${row.row.label}` : row.name;
    return v_flex().id(`pace-${weekly ? "week" : "short"}-${index}`).gap(2).flex_shrink_0()
      .tooltip(detail(row)).on_click(() => this.showDetail(row))
      .child(h_flex().justify_between().gap(5).items_center()
        .child(text(label, t.foreground, 10))
        .child(text(value, row.stale || unavailable ? t.dim : weekly ? (row.over > 0 ? t.ansi3 : t.accent) : t[row.tone], weekly ? 10 : 11).flex_shrink_0().font_semibold()))
      .child(this.bar(row, weekly, t))
      .when(!weekly || resetSoon || row.stale || row.expired || row.elapsed === null, el => el.child(h_flex().justify_between().gap(4)
        .child(statusLine)
        .when(weekly && row.elapsed === null && !row.stale && !unavailable, el => el.child(text("目安線なし", t.dim, 9)))));
  }

  render(cx) {
    const t = theme();
    if (props()?.detail) {
      return v_flex().size_full().p(18).gap(12).bg(t.popover)
        .child(h_flex().justify_between().items_center()
          .child(text("利用枠の詳細", t.foreground, 13).font_semibold())
          .child(div().id("pace-close").px(8).py(4).rounded(4).bg(t.raised)
            .on_click(() => closeOverlay(props().overlay)).child(text("閉じる", t.foreground, 11))))
        .child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().gap(8)
          .children(props().detail.split("\n").map(line => text(line, t.muted, 11))));
    }
    const providers = (this.data?.providers || []).map(p => this.error ? { ...p, error: this.error } : p);
    const data = sections(providers, Date.now() / 1000);
    return v_flex().id(MOD).size_full().px(12).py(10).gap(9).border_t(1).border_color(t.border).bg(t.chrome)
      .child(h_flex().justify_between().items_center().flex_shrink_0()
        .child(text("利用枠", t.foreground, 12).font_semibold())
        .child(div().id("pace-refresh").px(6).py(3).rounded(4).hover(s => s.bg(t.hover))
          .on_click((_e, cx) => this.refresh(cx, true)).child(text(this.busy ? "更新中…" : "更新", t.muted))))
      .child(v_flex().id("pace-scroll").flex_1().min_h(0).overflow_y_scrollbar()
        .child(v_flex().gap(8).w_full().flex_shrink_0()
          .when(!!this.error, el => el.child(text(this.error, t.blocked)))
          .child(h_flex().justify_between()
            .child(text("短期の残量", t.foreground, 11).font_semibold())
            .child(text("5h", t.dim)))
          .children(data.short.map((row, i) => this.row(row, false, t, i)))
          .child(h_flex().mt(5).justify_between().items_center()
            .child(text("週間のペース", t.foreground, 11).font_semibold())
            .child(text("使用量", t.dim, 9)))
          .child(h_flex().gap(5).items_center().tooltip("縦線は7日間を均等に使う場合の現在位置。将来の使用量の予測ではありません。")
            .child(div().w(2).h(10).bg(t.foreground))
            .child(text("今の目安", t.muted, 9))
            .child(div().ml(5).w(10).h(6).bg(t.ansi3))
            .child(text("目安より先", t.muted, 9)))
          .children(data.weekly.map((row, i) => this.row(row, true, t, i)))
          .when(!data.weekly.length, el => el.child(text(this.busy ? "取得中…" : "週間枠の情報なし", t.dim)))
          .when(data.other.length > 0, el => el.child(text("その他の枠", t.foreground, 11).mt(5))
            .children(data.other.map((row, i) => this.row(row, false, t, 100 + i))))))
      .child(text("5分ごとに取得 · クリックで詳細", t.dim, 9).flex_shrink_0());
  }
}
