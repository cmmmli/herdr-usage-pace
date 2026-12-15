# Herdr Usage Pace

短期の残量と週間の消費ペースを一画面で確認する、個人用 Herdr mod。

- 上段：Codex / Claude / Antigravity の短期枠。バーは**残量**。
- 下段：週間枠。バーは**使用量**。縦線は7日間の経過に合わせて進む。
- 週間枠はリセットまで24時間を切ると「あと○時間○分でリセット」を常時表示する。
- 使用量が縦線を越えた部分を黄色で表示。均等利用との比較であり、枯渇時刻の予測ではない。
- リセット時刻不明・期限切れ・10分以上古い値・取得エラーには目安線を表示しない。
- 取得できない短期枠は「未取得」。期限切れを「残り100%」とは扱わない。
- 行をクリックすると、正確な値・リセット日時・最終取得日時を表示。
- モデルごとの制限は別行。共通枠とモデル枠は合算しない。

## インストールと更新

[jmalicki/herdr-mod-ai-usage](https://github.com/jmalicki/herdr-mod-ai-usage) の fork。upstream へ PR は出さない。

```sh
git clone git@github.com:cmmmli/herdr-usage-pace.git
cd herdr-usage-pace
python3 install.py   # 更新時も git pull のあと同じコマンド
```

`install.py` は `mods/usage-pace/` を `~/.config/herdr-app/mods/usage-pace/` にコピーし、
古いファイルを消して `herdr-app check` を実行する。Herdr が生成する `gpui-kit.d.ts` と `jsconfig.json` は残す。
レイアウトには触れない。パネルは個人用レイアウト（`my-main` など）のサイドバー列に次のブロックを足して置く：

```json
{"id": "usage-pace-panel", "type": "block", "size": {"px": 560}, "min": 80, "max": 700, "content": {"mod": "usage-pace"}}
```

キャッシュは `~/.config/herdr-app/data/usage-pace/`。利用枠のみを保存し、認証情報は保存しない。
5分ごとに取得、手動更新は30秒のクールダウン。目安線・カウントダウンは1分ごとに更新。
非表示中は自動取得を休止。初版は macOS の `/usr/bin/python3` を使用する。
Antigravity は `agy usage --output-format stream-json` を優先し、CLI が未導入の場合だけ既存 App 取得処理を利用する。
CLI の認証失敗時は黙って別の取得経路に切り替えない。

## 検証

```sh
node --test tests/model.test.mjs
/usr/bin/python3 -m unittest discover -s tests -v
```


## 出典

collector.py / google_api.py / compat.py と Python テストは
[jmalicki/herdr-mod-ai-usage](https://github.com/jmalicki/herdr-mod-ai-usage)
の `fef588a83e135bb71d3538662f538961ee0bffbe` をベースに Antigravity CLI 対応を追加。
ライセンスと第三者表記は `mods/usage-pace/LICENSE` と `THIRD_PARTY_NOTICES.md` に同梱。
UI と表示ロジックは新規実装。upstream のアップデートは自動適用しない。
