# プロジェクト現況(STATUS)

最終更新: 2026-06-21(**Phase 2 実装・目視検証 完了**)

> 詳細・計画は [../PROJECT_PLAN.md](../PROJECT_PLAN.md) を参照。
> 履歴メモ: かつての「MVP完成」記述はツール出力破損による誤報告だった。以後は各ステップを現物確認してから記録している。

## いまの本当の状態:**Phase 2 実装・目視検証 完了 / 次は Phase 3(Web開発フロー + ドキュメント)**

### Phase 2 でやったこと(2026-06-21・現物確認済み)
- **source(claude/codex)・period(daily/monthly)切替**を `UsageScreen` の state にし、`queryKey` に織り込み(切替=自動再取得・軸ごとキャッシュ)。ローディング/エラー中もコンソール行は常時表示。source は claude/codex の2つに確定(opencode 除外)。
- **グラフ統合**: 孤立していた `UsageChart.tsx` を本線へ。`react-native-svg` / `react-native-gifted-charts` / `expo-linear-gradient` を追加。**gifted-charts は読込時に無条件でグラデーション系を probe = `expo-linear-gradient` は必須ピア**(無いと描画前にツリーが落ちて真っ白)。ネイティブ解決失敗を防ぐため `app/metro.config.js` で `react-native-linear-gradient`→`expo-linear-gradient` をエイリアス。`React.memo` 化。
- **デザイン(frontend-design)**: コンソール風セグメント(mono大文字＋アンバー下線)＋計器ゲージ風の棒グラフ(破線グリッド/コンパクト軸 `$1.2k`)。`theme.ts` の後方互換キーを本キーへ一本化。空状態(`● NO DATA`)・codex 失敗時のエラー状態も整備。
- **目視検証**: テストトークンで中継を一時起動(PORT4090・`.env` 不使用)、`dist/` を静的サーブしブラウザで daily/monthly/source 切替・グラフ・cached 復帰を確認(`screenshots/phase2-*.png`)。`tsc` 0 / web バンドル成功(427 modules)。
- **レビュー(三者・反映済)**: `vercel-react-best-practices`→`UsageChart` memo化。Codex(read-only)→ High(gradient/Metroエイリアス)・Med(`FlatList` の `key` で切替時スクロール是正)・Low(`baseUrl` 正規化で queryKey の cache 分裂解消)を反映、`fmtCostCompact` の符号は非負ドメインのため見送り。今後の `code-review` 標準は `PROJECT_PLAN.md` §4 に明記。

### 実在するもの(ディスク確認済み)
- `server/` … 中継サーバ。`npm install` 済み・信頼性版 `index.js`(Bearer + timingSafeEqual / フェイルセーフ bind / 入力検証 / エラー HTTP 分離 / 60秒キャッシュ+上限+掃除 / in-flight 合流 / logger / LAN URL 表示 / CORS オプトイン)。Codex 第三者レビュー反映済み。**全検証 PASS**。
- `app/` … **Expo(SDK56 / RN0.85 / React19)ビューア一式**。`types/theme/format/storage/api` + `screens/SettingsScreen` + `screens/UsageScreen` + `App.tsx`。設定画面(URL+トークン)→ `/api/usage` を react-query で取得し、合計+日次を表示。トークンは SecureStore(Web は AsyncStorage フォールバック)、pull-to-refresh・401/タイムアウト等のエラー表示つき。UI は「消費メーター/計器盤」(mono 数値・コスト相対バー・アンバー/シアン2軸)。`src/components/UsageChart.tsx` は Phase 2 用に tsconfig で除外中。
- 秘密ガード … `.gitignore`(検証副産物 `.playwright-mcp/`・手元スクショの除外も追加)/ `.env.example` / `local/` / `samples/`。`server/.env` はユーザー作成済み(AIは読まない/触らない)。
- ドキュメント … `PROJECT_PLAN.md`(Phase 1 完了反映)/ 本 `STATUS.md`。

### まだ無いもの
- `docs/DEVELOPMENT.md` / ルート `README.md` ← Phase 3
- (将来オプション)weekly/session/blocks タブ・累積コストの折れ線・Tailscale 外出先アクセス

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
`PROJECT_PLAN.md` の **Phase 3(Web開発フロー整備 + `docs/DEVELOPMENT.md`/ルート `README.md`)**。各ステップ後に `ls`/`git status`/`grep` で現物確認(偽完了の再発防止)。コードレビューは Codex＋`vercel-react-best-practices`＋Claude の三者(§4 標準)。

## 環境メモ
Windows 11 / Node v24.15.0 / npm 11.12.1。PCの LAN IP は **`192.168.3.12`**(起動時ログの LAN URL を使う)。git は master のみ・remote 無し(thinking-dashboard も親リポが直接追跡=ネスト git 無し)。
