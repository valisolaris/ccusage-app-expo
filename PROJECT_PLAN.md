# ccusage-app-expo — プロジェクト計画 / 進行管理

> 生きたドキュメント。セッションをまたぐ進行管理に使う。状況が変わったら更新すること。
> 最終更新: 2026-06-27(**+ CODEX タブ本対応=中継 ccusage を 15→20 に上げ codex を本実装(真因=codex は別パッケージでなく ccusage@20 本体統合。常に `[source,period]` 実行で claude デグレ回避＋codex は daily/monthly/session・単色正規化＋period 3択フォールバック)。三者レビュー High0・`tsc` 0・Web/実機目視OK(実機=ユーザー2026-06-27)=完了**)。残る将来オプション=複数PC集約のみ)

## 0. 重要な前提(必ず最初に読む)
- **実装はまだほぼ未着手**。現存する実体は「`server/` 基本版4ファイル(未 install)」「孤立した `app/src/components/UsageChart.tsx`」「秘密ガード(`.gitignore`/`.env.example`/`local/`/`samples/`)」だけ。
- 過去セッションでツール出力が壊れ、**実際には作られていない成果を“完成”と誤報告した経緯がある**。本計画では各ステップ後に `ls`/`git status`/`grep` で**現物確認してから次へ進む**ことを必須とする。

## 1. コンセプト
LLM(Claude Code / Codex 等)のトークン使用量・コストを**スマホから見る**ビューア。
ccusage は「PCのホームの JSONL ログを読む CLI」なのでスマホ単体では成立しない。
→ **ログと集計は PC に置いたまま、スマホはそれを“見に行く”ビューアに徹する**(セルフホスト)。

## 2. 確定仕様(アーキテクチャ = B案)

| 項目 | 決定内容 |
|---|---|
| 構成 | **B案: 中継サーバ + Expoビューア**。クラウドは使わない |
| 中継サーバ | PC(Windows 11 / Node 22)で常駐。`ccusage <source> <period> --json` を実行し HTTP で JSON を返す“受付係”。集計は ccusage に丸投げ(再実装しない) |
| ビューア | Expo(React Native + TS)。同一WiFi内で PC の `IP:4000` を叩いて表示。iOS/Android/Web |
| 閲覧の前提 | **PC が起動し中継サーバが動いている間だけ閲覧可**(クラウド非使用の代償。納得済み) |
| 範囲 | まず**自宅WiFi内**。外出先は将来 Tailscale(VPN)で(クラウド保管ではない) |
| データソース | ローカル JSONL(`~/.claude/projects/**/*.jsonl` ほか)。定額(Max/Pro)の Claude Code 使用量は公式APIで取れず、これが唯一の手段 |
| 認証 | Bearer トークン。`API_TOKEN` 未設定なら localhost のみ bind(無認証でLAN公開する事故を防ぐ) |
| 保存(アプリ側) | URL=AsyncStorage / トークン=SecureStore。クラウドなし |
| 出るデータ | **使用量の集計値のみ**(日付/トークン/コスト/モデル名)。**会話本文は出さない** |

### アーキテクチャ図
```
[PC (Windows 11) ※起動中]
  Claude Code / Codex → ~/.claude/projects/**/*.jsonl
  中継サーバ server/ (Node + Hono)
     └ ccusage <source> <period> --json を実行 → GET /api/usage で JSON 返却
       Bearer 認証 / 0.0.0.0:4000
            │  同一WiFi(例 192.168.0.x)
            │  ※将来: Tailscale で外出先から
  [スマホ / Web] app/ (Expo)
     └ fetch で中継サーバを叩く → 日次/月次 + 棒グラフ
```

## 3. 実装フェーズ(検証ステップ内蔵)

各フェーズの完了条件(✓)を満たし、現物を確認してから次へ。

### Phase 0: 中継サーバを完成・検証 ✅ 完了(2026-06-20 検証済み)
- [x] `server/` で `npm install` → **`node_modules` 実在確認**(26 dirs / `node_modules/.bin/ccusage{,.cmd,.ps1}` 在)
- [x] `server/src/index.js` を完成版に:Bearer 認証 / `crypto.timingSafeEqual`(長さ差ダミー比較つき)/ `API_TOKEN` 未設定なら **127.0.0.1 のみ** bind・設定で **0.0.0.0** / `since`・`until` を `^\d{8}$` 検証 / エラーの HTTP ステータス分離(execa ENOENT→503, timeout→504 / JSON parse→502)/ 60秒キャッシュ / `hono/logger` + 起動時 LAN URL 表示 / `ENABLE_CORS` オプトイン
- [x] `.env.example`・`README.md` をフェイルセーフ挙動に合わせて更新(ユーザー実施・未コミット)
- [ ] ユーザーが `server/.env` に**本物の `API_TOKEN`**(長いランダム文字列)を設定(※AIは `.env` を読まない/触らない。`.env` 実体は作成済み)
- ✓ 検証結果(テスト用トークンで一時起動・`.env` 不使用):`/health`→200 / 未トークン→401 / 誤トークン→401 / 正トークン→**実データ JSON(daily 23日分)** / `period=hourly`→400 / `since=2026-06-01`→400。キャッシュ実証(初回7s→2回目1ms)。未設定起動は **127.0.0.1 のみ待受でLANから接続拒否**を確認。

### Phase 1: Expo 雛形 + 最小表示(MVP)✅ 完了(2026-06-21)
- [x] 雛形生成(`create-expo-app` を一時 `_expo_seed` に `--no-install` → `app/` へマージし `UsageChart.tsx` 温存)。生成物に `.git` は付かず(埋め込みリポ回避)。`name` を `ccusage-app` に。
- [x] 依存追加: `@tanstack/react-query` / `@react-native-async-storage/async-storage` / `expo-secure-store`(+ Web 用 `react-dom`/`react-native-web`)
- [x] 実装: `types.ts` `theme.ts` `format.ts` `storage.ts`(Web は SecureStore→AsyncStorage フォールバック)`api.ts`(AbortController タイムアウト/中断区別)/ `SettingsScreen`(URL+トークン)/ `UsageScreen`(合計+日次・コスト相対バー)/ `App.tsx`(自前タブ)。UI は frontend-design で計器盤化。
- ✓ 検証(2026-06-21): `tsc --noEmit` 0 / `expo export --platform web` 成功 / テスト用トークンで中継サーバ一時起動+静的サーブ → ブラウザで実データ日次表示($876.96 / 23日)を確認。コードレビュー済(重大0/軽微3→2修正)。

### Phase 2: 表示の作り込み + グラフ ✅ 実装・目視検証 完了(2026-06-21)
- [x] 期間切替 daily⇔monthly / source 切替(claude⇔codex)。`source`/`period` を `UsageScreen` 内 state にし `queryKey:['usage',baseUrl,token,source,period]` に織り込み(切替=自動再取得・軸ごとにキャッシュ)。ローディング/エラー中もセレクタ常時表示。pull-to-refresh は Phase 1 で実装済み。source は **claude/codex の2つ**に確定(opencode は未使用のため除外)
- [x] **既存 `UsageChart.tsx` を流用**して棒グラフ統合(`react-native-gifted-charts` + `react-native-svg`)。`theme.ts` の後方互換キーを本キー(amber/cyan/line)へ一本化。`UsageChart` は `React.memo` 化(vercel観点)
- [x] **グラフ依存の罠**: gifted-charts は**読込時に無条件でグラデーション系を probe** = `expo-linear-gradient` が**必須ピア**(無いと描画前にツリーが落ちて真っ白)。さらにネイティブの解決失敗を防ぐため `app/metro.config.js` で `react-native-linear-gradient`→`expo-linear-gradient` をエイリアス(Codex High 指摘の根本解決)
- [x] **デザイン**(`frontend-design`): コンソール風セグメント(mono大文字＋アンバー下線=下部タブと同意匠)＋計器ゲージ風グラフ(アンバー単色棒/破線グリッド/コンパクト軸 `$1.0k`)。空状態(`● NO DATA`)/ codex 失敗時のエラー状態も整備
- ✓ 検証(2026-06-21): `tsc --noEmit` 0 / `expo export --platform web --clear` 成功 / テストトークンで中継一時起動(PORT4090)し **実データで daily(23日 $899)・monthly(2ヶ月 `$1.0k`軸)・グラフ・source/period 切替・cached 復帰を目視、コンソールエラー0**(screenshots/phase2-08/09)。codex は `ccusage codex` が 500=ログ未保有でエラー状態(切替で復帰可)
- ✓ レビュー: **三者実施済**。`vercel-react-best-practices`→`UsageChart` memo化。Codex(read-only)→High(gradient/Metroエイリアス)・Med(FlatList `key` で切替時スクロール是正)・Low(`baseUrl` 正規化で queryKey cache 分裂解消)を反映、`fmtCostCompact` の符号は非負ドメインのため見送り
- ✓ 追検証(2026-06-21・実機): グラフのグラデーション廃止(単色化)後、**Web / Android(Expo Go・URL手入力)/ iOS(Expo Go・QR)の3経路で目視 OK**。実機対応のため **Expo SDK 56→54 ダウングレード**(`npx expo install --fix` で整合・`tsc` 0・Android ネイティブバンドル HTTP200 でコンパイル確認)。詳細は §8 ログ / ルート `CLAUDE.md`

### Phase 2.5: 画面修正(デザイン改善=モデル別可視化)✅ 実装・Web目視・三者レビュー 完了(2026-06-23)/ 実機目視は残
2026-06-21 にユーザがタスク2として出した「デザイン改善4点」を実装(Run 13-14)。
- [x] **① モデル別の色分け(積み上げ棒・A案)**: `UsageChart` を `stackData` 化しモデル別コストで積み上げ＋凡例。色は `theme.buildModelColorMap` が **`modelName` で決定的に割当**(順位変動で色がブレない)。同一ファミリ複数版(`opus-4-7`/`opus-4-8` 併存)はファミリ内最大版アンカーで固定色(opus-4-8 が常に amber)、2つ目以降はフォールバックパレットで別色。未帰属コスト(Σ内訳<totalCost)は中立色で補填。
- [x] **② モデル別トークン(行内)**: `UsageScreen` 各行に `modelBreakdowns[]` をコスト降順で「色ドット＋shortModel＋トークン(in+out+cache合算)」展開。欠損時は `modelsUsed` 名へフォールバック。
- [x] **③ Daily 日付ラベル重なり解消**: `rotateLabel`(daily のみ)＋ `barWidth/spacing` 拡張で60°斜め＋横スクロール。gifted-charts 仕様で **60°固定**(厳密縦化は任意の追加課題)。
- [x] **④ Cost 算出元への回答**: 中継は `ccusage --json` をそのまま返すだけ。コストは **ccusage 側**がモデル別トークン×単価で算出(server/app は再計算しない)。
- ✓ 三者レビュー(Codex gpt-5.5 read-only ＋ vercel-react-best-practices ＋ Claude): High0/Med2/Low3。反映=[Med]色を `modelName` 決定的に・[Med]未帰属コスト中立補填・[Low]パレット5→8色・[Low]`modelBreakdowns` 欠損時 `modelsUsed` フォールバック。見送り=[Low]renderItem 内 sort(N≤5で軽微/`toSorted` の Hermes 非対応リスク)。
- ✓ 検証(2026-06-23): `tsc --noEmit` 0 / `expo export --platform web` 成功 / 中継一時起動(PORT4090・`.env`不使用)＋静的サーブ → Playwright で daily/monthly 目視(積み上げ色分け・凡例・モデル別トークン・回転ラベル/コンソールエラー0、`screenshots/screen-fix-*.png`)。
- [x] **横バー(行内コスト相対バー)もモデル別色分け**(2026-06-24): 単色→`modelColorMap` セグメント積み上げ。縦棒・凡例・行内ドットと一致。Σ内訳<totalCost は中立色補填、内訳ゼロ行は単色アンバー。
- [x] **ヘッダ小見出し整理**(2026-06-24): `Segmented` の `caption` 任意化で `SRC` 削除(CLAUDE/CODEX 左詰め)。**PER は将来メニュー追加時の並びを揃えるため温存**(ユーザー判断)。
- [x] **実機目視 OK**(2026-06-24): **Web / iPhone(Expo Go・LAN `http://192.168.3.12:4000`)** で全切替・色分けを確認。`tsc` 0 / 任意の日付ラベル完全縦化のみ残

### Phase 3: Web 開発フロー + ドキュメント ✅ 完了(2026-06-27)
- [x] `ENABLE_CORS=true` での Web 確認手順を整備(QR不要の開発)。`docs/DEVELOPMENT.md` §2-A に集約
- [x] `docs/DEVELOPMENT.md`(開発フロー2経路・コマンド・ハマりどころ・検証作法・秘密ガード)新規 / ルート `README.md`(概要・アーキ図・クイックスタート・秘密ガード)新規
- ✓ 検証(2026-06-27・実起動・テストトークン/`.env`不使用): 中継を `ENABLE_CORS=true` で起動し curl で **`/health`→200・プリフライト OPTIONS→204(`allow-origin:*`/`allow-headers:authorization`)・別オリジン(`Origin: :8081`)+Bearer の GET→200(実データ10,487B)**。`npx expo start --web` で **Web Bundled 437 modules・dev server `:8081`→HTTP200**。後片付けでポート4000/8081停止・トークン残さず。

### 将来(オプション)
- 複数PC集約(**weekly / session / blocks タブ・累積コスト折れ線・Tailscale 外出先アクセスは 2026-06-27 に実装済み**)
- (済)Tailscale 外出先アクセス: コード(起動ログの LAN/Tailscale 分類・表示専用)+ 手順 `docs/REMOTE-ACCESS.md` を整備。クラウド保管ではなく自宅LANへの安全な通り道。**実地の外出先接続検証も成功(ユーザー実機・2026-06-27)=完了**

## 4. 実装オーケストレーション方針
- 並列可能なタスクはエージェントで**並列実行**。
- モデル適材適所:`haiku`=軽い調査/`sonnet`=標準実装/`opus`=設計・難所。
- **デザイン**:UI を新規作成・刷新するときは `frontend-design` スキルを用いて意匠を決める(テンプレ然としない計器盤UIの一貫性を保つ)。Phase 1 で導入した「消費メーター/計器盤」(mono 数値・アンバー/シアン2軸)を基準に拡張する。
- **二段(三者)レビュー**:Claude のレビュー + **Codex 第三者レビュー**(`codex exec --sandbox read-only`、stdin は `< /dev/null`) + **`vercel-react-best-practices` スキル**で React/RN の性能・実装観点(不要な再レンダ/メモ化/`keyExtractor`/状態リフトの妥当性/データ取得パターン)を点検する。`/code-review` 実行時はこの3観点を回す。
- **各ステップ後に現物確認**(`ls`/`git status`/`grep`)。**コミットは `git log` で実在確認してから報告**(偽完了の再発防止)。

## 5. Windows 環境のハマりどころ
- スマホから繋がらない → **ファイアウォールでポート4000の受信 Allow**(`New-NetFirewallRule ... -Profile Any`)。ブロック削除だけでは不可。
- `baseUrl` の使い分け:**web=`http://localhost:4000` / 実機=`http://<PCのIP>:4000`**(2026-06-20 時点で `192.168.3.12`。サーバ起動時ログに LAN URL を表示するのでそれを使う。IPは環境で変わる)。
- パッケージ追加後は `expo start -c`(Metro キャッシュ)。
- **Expo SDK は 54 固定**: 実機は Expo Go(ストア最新=SDK54)で動かす。雛形生成や `expo install` で 55/56 等の先行版に上がると Expo Go が「Project is incompatible」で**実機不可**(過去に SDK56 を引いて 54 へ戻した)。上げるなら dev build か Expo Go 更新待ち。版を動かしたら必ず `npx expo install --fix`。詳細はルート `CLAUDE.md`。
- Bash でのコミットは here-string を使わない(`git commit -m "..."` か `-F <file>`)。

## 6. 公開リポジトリの取り扱い(GitHub public 予定)
秘密が最初から漏れない構成は整備済み(再利用する):
- `local/` … 機密(APIキー・本物の JSONL・走り書き)。フォルダごと管理外、README だけ追跡。
- `.env` … 追跡しない。`.env.example` のみ公開。AIは `.env` を読まない/触らない。
- `samples/` … サニタイズ済みサンプルのみ。本物は置かない。
- `.gitignore` … `**/*.jsonl`(samples除く)・`*.key`・`*.pem`・`secrets/`・`credentials*.json` を多重防御。
- API キー類はアプリ内入力 → セキュアストレージ。`EXPO_PUBLIC_` 接頭辞はバンドル露出するためシークレットに使わない。

**push 前チェックリスト:**
- [ ] `git status` で `.env` / `local/` 配下 / 本物 `.jsonl` が含まれていないか
- [ ] `create-expo-app` 生成の `.gitignore` と本ファイルの秘密ルールをマージ済みか
- [ ] コミット履歴に秘密が混入していないか

## 7. 次セッションの開始手順(再開メモ)
1. この `PROJECT_PLAN.md` と `docs/STATUS.md` を読む。
2. **まず現物確認**(`git ls-files` / `ls server app docs`)— 計画と実態がズレていないか。
3. Phase 0 の未完了チェックボックスから再開。
4. 可能ならユーザーから実データ JSONL を1〜2行もらってパーサ/表示を実形式に合わせる(無くても ccusage の `--json` 形式で進行可)。

## 8. 進行ログ
- 2026-06-18: 仕様の初版(当初はA案=Web直読み)。
- 2026-06-20: ツール出力破損により「完成」と誤報告した経緯を発見・是正。実態は実装着手前と確認。
- 2026-06-20: 「PCオフでもスマホで見たい」要件を検討 → クラウド必須と判明したが、ユーザーは**クラウド不使用・PC起動前提**を選択。**アーキテクチャを B案(中継サーバ + Expoビューア)に確定**。本計画書を B版へ全面改訂。
- 2026-06-20: **Phase 0 完了**。`server/` を `npm install`、`index.js` を信頼性版(timingSafeEqual / フェイルセーフ bind / 入力検証 / エラー分離 / 60秒キャッシュ / logger / LAN URL 表示 / CORSオプトイン)に書き換え、テスト用トークンで全検証を PASS(実データ daily 23日分取得・キャッシュ実証・フェイルセーフ127.0.0.1のLAN拒否確認)。次は Phase 1(Expo 雛形)。
- 2026-06-21: **Phase 1 完了**。`app/` に Expo(SDK56)ビューアを実装(設定 → `/api/usage` → 合計+日次)。`tsc` 0 / web バンドル成功 / 実データ表示を確認。コードレビュー(重大0/軽微3→2件修正)。UI は frontend-design で「消費メーター/計器盤」に刷新(mono 数値・コスト相対バー・アンバー/シアン2軸)。次は Phase 2(月次 / source 切替 / グラフ統合)。
- 2026-06-21: **Phase 2 完了**(source/period 切替＋棒グラフ統合。三者レビュー反映済)。
- 2026-06-21: 目視フィードバック反映 — 棒グラフの**グラデーション廃止 → 単色アンバー**(commit c021dba)。計画書の表記も是正(cc377fd)。
- 2026-06-21: **実機対応で Expo SDK 56→54 へダウングレード**。Phase 1 の雛形が先行版 SDK56 を引き、ストア Expo Go(SDK54)が「Project is incompatible」で実機拒否したため。`expo ~54 / RN0.81.5 / React19.1.0`(`npx expo install --fix` で整合)・`tsc` 0・Android バンドル HTTP200。**Web / Android / iOS の3経路で実機目視 OK**。再発防止にルート `CLAUDE.md` を新設(SDK54固定を明記)。次は Phase 3。
- 2026-06-23: **Phase 2.5 画面修正(デザイン改善4点)完了**(Run 13-14)。モデル別積み上げ棒＋凡例(`buildModelColorMap` で `modelName` 決定的割当・opus-4-8 が常に amber・未帰属コスト中立補填)/ 行内モデル別トークン / Daily 日付60°回転ラベル / Cost 算出は ccusage 側(中継無加工)を回答。三者レビュー(High0/Med2/Low3)反映。`tsc` 0・Web目視(Playwright)エラー0。コミット `e856d77`(feat)/ `3ef1c0f`(docs)。**残=画面修正の実機(Android/iOS)目視**。
- 2026-06-24: **横バーもモデル別色分け**(`UsageScreen` の行内コスト相対バーを `modelColorMap` セグメント積み上げに)＋**ヘッダ `SRC` 削除**(`Segmented` の caption 任意化・`PER` は将来拡張のため温存)。**Web / iPhone 実機目視 OK**(LAN `192.168.3.12:4000`)。`tsc` 0。次は Phase 3。
- 2026-06-27: **Phase 3 完了**。Web 開発フロー(`ENABLE_CORS=true` + `expo start --web`、QR不要)を**実起動で再現確認**(中継 CORS: プリフライト204 / 別オリジン GET 200、Expo dev server bundle 437 modules / HTTP200・テストトークンで `.env` 不使用)。`docs/DEVELOPMENT.md`(全体像・起動2経路・コマンド表・ハマりどころ・検証作法・秘密ガード)とルート `README.md`(概要・アーキ図・できること・クイックスタート・セキュリティ)を新規作成。**MVP(Phase 0-3)一通り完了**。残は将来オプション(Tailscale 外出先 / weekly・session・blocks タブ / 累積コスト折れ線 / 複数PC集約)。
- 2026-06-27: **weekly(週次)期間タブ追加**(将来オプションから前倒し実装)。期間スイッチを DAILY/WEEKLY/MONTHLY の3択に。app 4ファイル(`types.ts` の `UsageRow.week` / `format.ts` の `fmtPeriodLabel` 週対応 / `UsageScreen.tsx` の `PeriodSel`・`PERIODS`・unit・列見出し・`keyExtractor` / `UsageChart.tsx` の period prop・`shortLabel`)。中継 `VALID_PERIODS` は既に対応済みで変更不要。**三者レビュー**(Codex read-only＋`vercel-react-best-practices`＋Claude)重大0、反映=[Med]`UsageChart` の `dense` とスクロール可否を分離し weekly もスクロール可(長期履歴での見切れ防止)・[Low]stale コメント。**Web/iPhone 実機目視 OK**(週次バー6週・`6 weeks`・WEEK列・週ラベル `6/7`・積み上げ色一致・デグレ無し)。`tsc` 0。
- 2026-06-27: **累積コスト折れ線(グラフ第2弾)追加**。グラフ上部に **`BARS ⇄ CUMUL` トグル**(意匠は `Segmented` に統一)を新設し、1グラフ領域で「期間別の積み上げ棒」⇄「累積コスト折れ線(`totalCost` を時系列昇順で足し上げた単調増加の単一線・終点=合計)」を切替。見せ方は**トグル/上下並べ/2軸重ねの3案からトグルを採用**(1グラフ1軸でスケール衝突回避・実機可読・軽量)。実装は **`app/src/components/UsageChart.tsx` 単独**(画面/型/中継サーバは不変)。`LineChart` のラベル距離は `xAxisLabelsVerticalShift`(`BarChart` と prop 名違い)。**三者レビュー**(Codex `gpt-5.5` read-only＋`vercel-react-best-practices`＋Claude)重大0、反映=[Med]累積和に `Number.isFinite` ガード(NaN/Infinity で全崩れ防止)・[Low]最大値を走査中の最大に＋累積を単一 memo に集約。見送り=[Low]`['bars','cumul']` 毎レンダ生成(N=2)。`tsc` 0 / web 423 modules / Playwright で**5タブとも BARS⇄CUMUL を目視**(エラー0・デグレ無し・`screenshots/cumul-*.png`)・**反映後も再目視グリーン**。**Web/iPhone 実機目視 OK**。残る将来オプション=Tailscale 外出先・複数PC集約。
- 2026-06-27: **session / blocks 期間タブ追加**。期間スイッチを DAILY/WEEKLY/MONTHLY/SESSION/BLOCKS の5択に(`Segmented` に `spread` prop=均等割付を追加し段を分けて実機幅対応)。実データ調査が起点: **session** は `UsageRow` とほぼ同形(`sessionId`/`lastActivity` 追加)、**blocks** は別構造(`costUSD`/`tokenCounts`/`models`/`modelBreakdowns`無し/`totals`無し/`isGap`/`isActive`+active のみ `burnRate`/`projection`)。**正規化レイヤ `app/src/usage.ts`(新規)** で `selectSeries`(blocks を gap 除外＋`UsageRow` 化)/ `selectTotals`(blocks のみ自前集計・正規化済み series 再利用)。blocks は2段ラベル＋単色＋**active 枠に `● LIVE`＋着地予測/残り/燃焼レート**、session は**識別ヒント**(`format.sessionHint`)。中継 `VALID_PERIODS` 既対応で変更不要。**三者レビュー**(Codex read-only＋`vercel-react-best-practices`＋Claude)重大0、反映=[Med]session の日付解析を `parseInt` 堅牢化(`6/NaN` 防止)＋識別ヒント・[Low]`totals` メモ化＋二重正規化回避。見送り=[Low]`renderItem`/`ListHeaderComponent` 参照不安定(既存パターン)。**実機(dev)で発覚したバグ**=同一 `sessionId:"subagents"` 複数返り(OMC subagent)で FlatList key 重複 React 警告 → keyExtractor/行内 map を位置 index で一意化、dev Web＋再現スタブで消滅確認(production export では再現せず実機のみ)。**Web/iPhone 実機目視 OK**(5タブ・session 17件＋ヒント・blocks 45枠＋LIVE・デグレ無し)。`tsc` 0 / web 431 modules。
- 2026-06-27: **Tailscale 外出先アクセス対応**(将来オプション)。クラウド保管ではなく自宅LANの中継へ外から入る暗号化トンネル(WireGuard メッシュVPN)。調査で「中継は `API_TOKEN` 設定時すでに `0.0.0.0:4000` bind=Tailscale 仮想NIC(`100.x`)でも通る・`baseUrl` は自由入力で MagicDNS 名も入る・実機は CORS 不要」と判明=**動作に必須のコード変更なし**。コードは**起動ログの LAN/Tailscale 分類**(`server/src/index.js` に `isTailscaleIPv4`=`100.64.0.0/10` 追加・**表示専用で bind 不変**)＋`SettingsScreen` hint 1行＋`.env.example` コメント。主作業は **`docs/REMOTE-ACCESS.md` 新規**＋`DEVELOPMENT.md`/`README.md`/`.env.example` 追記。**二者レビュー**(Codex `gpt-5.5` read-only xhigh＋Claude。RN は hint コピー変更のみで `vercel-react-best-practices` 対象外)重大0、反映=[Med]「直接つながる/クラウドに預けない」過大→P2P 不可時は暗号化リレー(DERP)経由・「使用量データをクラウド保管しない」に正確化・[Med]「Tailnet だけ到達」言い切り→`0.0.0.0` 待受で LAN からも到達し得る/Bearer が最終防衛線＋FW を `100.64.0.0/10` に絞る別案・[Low]CGNAT 帯は Tailscale 専用でない旨コメント弱め・[Low]MagicDNS 例明確化。**検証**: テストトークンで中継一時起動→起動ログは LAN 行のみ(Tailscale 未導入=デグレ無し)・`/health` 200・`tsc` 0。**実地の外出先接続検証(モバイル回線)も成功(ユーザー実機・2026-06-27)=Tailscale 完了**。残る将来オプション=複数PC集約のみ。
- 2026-06-27: **CODEX タブ本対応(ccusage@20 移行)**。ユーザー指摘「CODEX がエラーのまま」を究明=真因は中継 ccusage(15.10)本体に codex サブコマンド無し(`@ccusage/codex` は deprecated→**ccusage@20 本体統合**)。中継を **20.0.14** に上げ `runUsage` を常に `[source,period]`(`ccusage claude/codex <period>`)に統一(20.x の無印 daily が全CLI横断になるデグレ回避)＋codex は daily/monthly/session のみで weekly/blocks を **400 ガード**。app は `usage.ts` に `codexToRow`(`costUSD→totalCost`・`models→modelsUsed`・**modelBreakdowns 空=単色**)＋`selectSeries/selectTotals` に source 引数、`UsageScreen` で codex 時 period 3択＋非対応 period を daily フォールバック(effect でなくイベント処理)。`types.ts` に `RawCodexRow`。**三者レビュー**(Codex gpt-5.5 read-only xhigh＋`vercel-react-best-practices`＋Claude)**High0**、反映=[Med]`server/README` に codex の period 制約・[Low]`UsageData` 型注記、見送り=[Low]`since` は **20.x も YYYYMMDD**(中継正しい=Codex の推測外れ)・[Low]型キャストは `usage.ts` 隔離済・[Low]毎レンダ生成は `Segmented` 非memo で安定化無意味。**検証**=`tsc` 0 / web 431 modules / 中継で claude daily/blocks=200・codex daily/monthly/session=200・codex weekly/blocks=400 / Playwright で claude 5タブ(モデル色分け=デグレ無)・codex 3タブ(単色 $207.94/21日)・codex session 107件(sessionHint・key重複警告無し)・コンソールエラー0。**実機目視OK(ユーザー・2026-06-27)=CODEX 本対応 完了**。残る将来オプション=複数PC集約のみ。
