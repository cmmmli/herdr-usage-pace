export const PROVIDERS = ["Codex", "Claude", "Antigravity"];
export const WEEK = 7 * 24 * 60 * 60;

export function duration(label) {
  const match = String(label || "").match(/(?:^| · )(\d+)([dhm])$/);
  return match ? Number(match[1]) * ({ d: 86400, h: 3600, m: 60 }[match[2]]) : null;
}

export function countdown(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 60) return `${minutes}分`;
  const hours = Math.floor(minutes / 60);
  if (seconds < 86400) return `${hours}時間${minutes % 60 ? `${minutes % 60}分` : ""}`;
  return `${Math.floor(hours / 24)}日${hours % 24 ? `${hours % 24}時間` : ""}`;
}

export function exactTime(seconds) {
  if (!Number.isFinite(seconds)) return "不明";
  const d = new Date(seconds * 1000);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function reading(provider, row, now) {
  const seconds = duration(row?.label);
  const reset = Number.isFinite(row?.resets_at) ? row.resets_at : null;
  const expired = reset !== null && reset <= now;
  const stale = !!provider.error || !Number.isFinite(provider.observed_at) || now - provider.observed_at > 600;
  const rawUsed = row?.used;
  const valid = typeof rawUsed === "number" && Number.isFinite(rawUsed) && rawUsed >= 0 && rawUsed <= 100;
  const used = valid && !expired ? rawUsed : null;
  // A marker is meaningful only for a fresh fixed window with a plausible reset.
  const elapsed = used !== null && !stale && seconds === WEEK && reset !== null && reset - now <= WEEK
    ? Math.max(0, Math.min(100, (1 - (reset - now) / WEEK) * 100)) : null;
  const suffix = String(row?.label || "").replace(/(?:^| · )\d+[dhm]$/, "");
  const name = suffix ? `${provider.name} · ${suffix}` : provider.name;
  const warning = used !== null && !stale && used >= 80;
  return { name, provider: provider.name, row, seconds, reset, used, expired, stale, elapsed,
    remaining: used === null ? null : 100 - used,
    over: elapsed === null ? 0 : Math.max(0, used - elapsed),
    tone: stale || used === null ? "dim" : used >= 95 ? "blocked" : warning ? "ansi3" : "accent",
    resetText: expired ? "リセット後の更新待ち" : reset === null ? "リセット時刻不明" : `あと${countdown(reset - now)}`,
    error: provider.error || null,
    observedAt: provider.observed_at,
  };
}

export function sections(providers, now) {
  const short = [], weekly = [], other = [];
  for (const name of PROVIDERS) {
    const provider = providers.find(p => p.name === name) || { name, windows: [] };
    const rows = (provider.windows || []).map(row => reading(provider, row, now));
    const shortRows = rows.filter(r => r.seconds !== null && r.seconds <= 86400);
    short.push(...(shortRows.length ? shortRows : [reading(provider, null, now)]));
    weekly.push(...rows.filter(r => r.seconds === WEEK));
    other.push(...rows.filter(r => r.seconds !== WEEK && !(r.seconds !== null && r.seconds <= 86400)));
  }
  return { short, weekly, other };
}

export function detail(row) {
  return [row.name, row.row?.label || "短期枠の情報なし",
    row.used === null ? "使用量未取得" : `使用 ${row.used.toFixed(1)}% / 残り ${row.remaining.toFixed(1)}%`,
    `リセット ${exactTime(row.reset)}`,
    row.elapsed === null ? "時間の目安線なし" : `期間の経過 ${row.elapsed.toFixed(1)}%（均等利用の目安）`,
    `最終取得 ${exactTime(row.observedAt)}`,
    row.stale && row.used !== null ? "更新できていないため参考値" : "",
    row.error || ""].filter(Boolean).join("\n");
}
