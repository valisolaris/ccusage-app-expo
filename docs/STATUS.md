# プロジェクト現況(STATUS)

最終更新: 2026-06-20(**Phase 0 完了**)

> 詳細・計画は [../PROJECT_PLAN.md](../PROJECT_PLAN.md) を参照。
> 履歴メモ: かつての「MVP完成」記述はツール出力破損による誤報告だった。以後は各ステップを現物確認してから記録している。

## いまの本当の状態:**Phase 0 完了 / 次は Phase 1(Expo 雛形)**

### 実在するもの(ディスク確認済み)
- `server/` … 中継サーバ。**`npm install` 済み**(`node_modules` 26 dirs / `.bin/ccusage` 在)。`src/index.js` は**信頼性版**(Bearer + `timingSafeEqual` / `API_TOKEN` 未設定→127.0.0.1のみ・設定→0.0.0.0 のフェイルセーフ bind / `since`・`until` 8桁検証 / エラー HTTP 分離 503/504/502 / 60秒キャッシュ / `hono/logger` + 起動時 LAN URL 表示 / `ENABLE_CORS` オプトイン)。**全検証 PASS 済み**。
- `app/` … **`src/components/UsageChart.tsx` 1ファイルのみ**(依存する `../format` `../theme` `../types` 等は未作成=Phase 2 で流用予定の断片)。Expoプロジェクトの実体(App.tsx・package.json・node_modules)はまだ無い。
- 秘密ガード … `.gitignore` / `.env.example` / `local/` / `samples/` は整備済み。`server/.env` はユーザー作成済み(AIは読まない/触らない)。
- ドキュメント … `PROJECT_PLAN.md`(B版・Phase 0 完了反映)/ 本 `STATUS.md`。

### まだ無いもの
- Expoアプリ一式(App.tsx・各画面・node_modules) ← Phase 1 で作る
- `docs/DEVELOPMENT.md` / ルート `README.md` ← Phase 3

## Phase 0 検証結果(2026-06-20)
テスト用トークンで一時起動(`.env` 不使用・ポート4099/4098):
- `/health`→200 / 未トークン→401 / 誤トークン→401 / 正トークン→**実データ JSON(claude daily 23日分)**
- `period=hourly`→400 / `since=2026-06-01`→400(入力検証)
- 60秒キャッシュ実証(初回 7s → 2回目 1ms)
- `API_TOKEN` 未設定起動 → **127.0.0.1 のみ待受、LAN(192.168.3.12)からは接続拒否**(無認証でLANに漏れない)

## 確定したアーキテクチャ
**B案: 中継サーバ + Expoビューア(クラウド無し・PC起動前提・まず自宅WiFi内)。**
```
[PC] ccusage → server(:4000) ──同一WiFi──> [スマホ/Web] Expoビューア
```

## 次にやること
`PROJECT_PLAN.md` の **Phase 1(Expo 雛形 + 設定画面 + 日次表示 MVP)** から着手。
各ステップ後に `ls`/`git status`/`grep` で現物確認してから次へ進む(偽完了の再発防止)。

## 環境メモ
Windows 11 / Node v24.15.0 / npm 11.12.1。PCの LAN IP は **`192.168.3.12`**(2026-06-20 時点。起動時ログの LAN URL を使う)。git は master のみ・remote 無し。
