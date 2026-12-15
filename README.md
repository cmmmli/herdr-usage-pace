# Herdr Usage Pace

[jmalicki/herdr-mod-ai-usage](https://github.com/jmalicki/herdr-mod-ai-usage) をベースに、短期の残量と週間の消費ペースを一画面で確認できるよう調整した個人用 Herdr mod。

- 上段：Codex / Claude / Antigravity の短期枠（バーは**残量**）
- 下段：週間枠（バーは**使用量**、縦線は7日間の経過目安）

## 前提

- macOS。実行時に `/usr/bin/python3`（Python 3.9）を使うため、Python コードは 3.9 互換を保つ
- Herdr app（既定は `~/.config/herdr-app`。別の場所なら `HERDR_APP_HOME` か `--app-home`）
- ログイン済みの `codex` / `claude` CLI と `agy` CLI（`agy` が無いときは Antigravity.app の認証を使う）

## インストールと更新

```sh
git clone git@github.com:cmmmli/herdr-usage-pace.git
cd herdr-usage-pace
python3 install.py   # 更新やコード変更のあとも同じコマンド
```

`install.py` は `mods/usage-pace/` を `~/.config/herdr-app/mods/usage-pace/` にコピーする（Herdr のホットリロードは symlink を追わない）。`herdr-app` が PATH にあれば `herdr-app check` も実行する。

レイアウトは変更しないので、使うレイアウトのサイドバー列に次のブロックを足す：

```json
{"id": "usage-pace-panel", "type": "block", "size": {"px": 560}, "min": 80, "max": 700, "content": {"mod": "usage-pace"}}
```

## 検証

```sh
node --test tests/model.test.mjs
/usr/bin/python3 -m unittest discover -s tests -v
```

## ライセンス・クレジット

MIT License（[LICENSE](LICENSE)）。

- **[jmalicki/herdr-mod-ai-usage](https://github.com/jmalicki/herdr-mod-ai-usage)**（MIT, Joseph Malicki）：この mod のベースになったリポジトリです。データ収集と Herdr 連携の土台を作ってくださったことに感謝します。
- **[steipete/CodexBar](https://github.com/steipete/CodexBar)**（MIT, Peter Steinberger）：`google_api.py` の Antigravity OAuth クライアント解決と Google の利用枠 API 連携は、同プロジェクトの実装と知見をもとにしています。

ライセンス全文とその他の第三者表記は [LICENSE](LICENSE) と [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)（`mods/usage-pace/` にも同梱）を参照してください。
