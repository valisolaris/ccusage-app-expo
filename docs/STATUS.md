# プロジェクト現況(STATUS)

最終更新: 2026-06-21(**Phase 1 完了**)

> 詳細・計画は [../PROJECT_PLAN.md](../PROJECT_PLAN.md) を参照。
> 履歴メモ: かつての「MVP完成」記述はツール出力破損による誤報告だった。以後は各ステップを現物確認してから記録している。

## いまの本当の状態:**Phase 1 完了 / 次は Phase 2(表示の作り込み + グラフ)**

### 実在するもの(ディスク確認済み)
- `server/` … 中継サーバ。`npm install` 済み・信頼性版 `index.js`(Bearer + timingSafeEqual / フェイルセーフ bind / 入力検証 / エラー HTTP 分離 / 60秒キャッシュ+上限+掃除 / in-flight 合流 / logger / LAN URL 表示 / CORS オプトイン)。Codex 第三者レビュー反映済み。**全検証 PASS**。
- `app/` … **Expo(SDK56 / RN0.85 / React19)ビューア一式**。`types/theme/format/storage/api` + `screens/SettingsScreen` + `screens/UsageScreen` + `App.tsx`。設定画面(URL+トークン)→ `/api/usage` を react-query で取得し、合計+日次を表示。トークンは SecureStore(Web は AsyncStorage フォールバック)、pull-to-refresh・401/タイムアウト等のエラー表示つき。UI は「消費メーター/計器盤」(mono 数値・コスト相対バー・アンバー/シアン2軸)。`src/components/UsageChart.tsx` は Phase 2 用に tsconfig で除外中。
- 秘密ガード … `.gitignore`(検証副産物 `.playwright-mcp/`・手元スクショの除外も追加)/ `.env.example` / `local/` / `samples/`。`server/.env` はユーザー作成済み(AIは読まない/触らない)。
- ドキュメント … `PROJECT_PLAN.md`(Phase 1 完了反映)/ 本 `STATUS.md`。

### まだ無いもの
- 月次タブ / source 切替(claude⇔codex) / グラフ(UsageChart 統合) ← Phase 2
- `docs/DEVELOPMENT.md` / ルート `README.md` ← Phase 3

## Phase 1 検証結果(2026-06-21)
- `npx tsc --noEmit` エラー0(レビュー指摘の修正後も0)
- `npx expo export --platform web` バンドル成功(約290 modules / ~537KB)
- **実データ表示を確認**: テスト用トークンで中継サーバを一時起動(`.env` 不使用・`ENABLE_CORS=true`)し、`dist/` を静的サーブ → ブラウザで設定入力 → 合計 **$876.96 / 931.86M tokens・23日** と日次一覧を表示(`/health` 200 / 未トークン 401 / 正トークン 実データ)。
- コードレビュー実施: 重大バグ0、軽微3件(api.ts の abort 後始末 / app/.gitignore の `.env` / queryKey の token)。2件修正・1件は理由を添えて据え置き。

## 確定したアーキテクチャ
**B案: 中継サーバ + Expoビューア(クラウド無し・PC起動前提・まず自宅WiFi内)。**
```
[PC] ccusage → server(:4000) ──同一WiFi──> [スマホ/Web] Expoビューア
```

## 次にやること
`PROJECT_PLAN.md` の **Phase 2(月次 / source 切替 / グラフ統合)** から着手。各ステップ後に `ls`/`git status`/`grep` で現物確認(偽完了の再発防止)。

## 環境メモ
Windows 11 / Node v24.15.0 / npm 11.12.1。PCの LAN IP は **`192.168.3.12`**(起動時ログの LAN URL を使う)。git は master のみ・remote 無し(thinking-dashboard も親リポが直接追跡=ネスト git 無し)。
