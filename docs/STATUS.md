# プロジェクト現況(STATUS)

最終更新: 2026-06-27(**CODEX タブ本対応=ユーザー指摘「CODEX がエラーのまま」を究明。真因は中継 ccusage(15.10)本体に codex サブコマンド無し(`@ccusage/codex` は deprecated→**ccusage@20 本体統合**)。中継を 20.0.14 に上げ `runUsage` を常に `[source,period]` 化(20.x 無印 daily 横断デグレ回避)＋codex は daily/monthly/session のみ 400 ガード、app は codex 正規化(costUSD→totalCost・単色)＋period 3択フォールバック。三者レビュー High0・`tsc` 0・Web/実機目視OK(実機=ユーザー2026-06-27)=CODEX 本対応 完了。残る将来オプション=複数PC集約のみ**)

> 詳細・計画は [../PROJECT_PLAN.md](../PROJECT_PLAN.md) を参照。
> 履歴メモ: かつての「MVP完成」記述はツール出力破損による誤報告だった。以後は各ステップを現物確認してから記録している。

## いまの本当の状態:**Phase 3 完了(Web開発フロー整備 + `docs/DEVELOPMENT.md`/ルート`README.md`)・実起動検証済 / MVP(Phase 0-3)一通り完了。残は将来オプション**

### Phase 2 でやったこと(2026-06-21・現物確認済み)
- **source(claude/codex)・period(daily/monthly)切替**を `UsageScreen` の state にし、`queryKey` に織り込み(切替=自動再取得・軸ごとキャッシュ)。ローディング/エラー中もコンソール行は常時表示。source は claude/codex の2つに確定(opencode 除外)。
- **グラフ統合**: 孤立していた `UsageChart.tsx` を本線へ。`react-native-svg` / `react-native-gifted-charts` / `expo-linear-gradient` を追加。**gifted-charts は読込時に無条件でグラデーション系を probe = `expo-linear-gradient` は必須ピア**(無いと描画前にツリーが落ちて真っ白)。ネイティブ解決失敗を防ぐため `app/metro.config.js` で `react-native-linear-gradient`→`expo-linear-gradient` をエイリアス。`React.memo` 化。
- **デザイン(frontend-design)**: コンソール風セグメント(mono大文字＋アンバー下線)＋計器ゲージ風の棒グラフ(破線グリッド/コンパクト軸 `$1.2k`)。`theme.ts` の後方互換キーを本キーへ一本化。空状態(`● NO DATA`)・codex 失敗時のエラー状態も整備。
- **目視検証**: テストトークンで中継を一時起動(PORT4090・`.env` 不使用)、`dist/` を静的サーブしブラウザで daily/monthly/source 切替・グラフ・cached 復帰を確認(`screenshots/phase2-*.png`)。`tsc` 0 / web バンドル成功(427 modules)。
- **レビュー(三者・反映済)**: `vercel-react-best-practices`→`UsageChart` memo化。Codex(read-only)→ High(gradient/Metroエイリアス)・Med(`FlatList` の `key` で切替時スクロール是正)・Low(`baseUrl` 正規化で queryKey の cache 分裂解消)を反映、`fmtCostCompact` の符号は非負ドメインのため見送り。今後の `code-review` 標準は `PROJECT_PLAN.md` §4 に明記。

### 2026-06-21 追記(目視フィードバック反映 + 実機対応)
- **棒グラフのグラデーション廃止 → 単色アンバー**(daily/monthly 両方)。`UsageChart.tsx` の `showGradient`/`gradientColor` 削除(commit c021dba)。
- **Expo SDK 56 → 54 へダウングレード**: 実機 Expo Go(ストア最新=**SDK54**)が SDK56 を「Project is incompatible」で拒否したため。`expo ~54 / RN 0.81.5 / React 19.1.0 / react-native-svg 15.12.1 / expo-linear-gradient ~15.0.8 / expo-secure-store ~15.0.8 / TS 5.9`(`npx expo install --fix` で整合)。`tsc` 0 / Android ネイティブバンドル HTTP200(約6.4MB)でコンパイル成功。
- **実機目視 完了**: **Web(localhost)・Android(Expo Go・`exp://<IP>:8081` 手入力)・iOS(Expo Go・QR)** の3経路で起動・表示を確認(ユーザー目視 OK)。
- **再発防止**: ルート `CLAUDE.md` を新設し「**Expo SDK は 54 固定**(上げると実機 Expo Go で動かない)」を明記。

### 2026-06-23 追記(画面修正=モデル別可視化 + 三者レビュー反映)
2026-06-21 にユーザがタスク2として出した「デザイン改善4点」を実装し、Web目視・三者レビュー・コミットまで完了(Run 13-14)。
- **① モデル別の色分け(積み上げ棒・A案)**: `UsageChart` を `stackData` 化し、モデル別コストで積み上げ＋凡例。色は `theme.buildModelColorMap` が **`modelName` で決定的に割当**(コスト順位が動いても色がブレない)。同一ファミリ複数版(`opus-4-7` と `opus-4-8` が実データに併存)はファミリ内最大版をアンカーにファミリ固定色(opus-4-8 が常に amber)、2つ目以降はフォールバックパレットで必ず別色。**未帰属コスト**(Σ内訳<totalCost)は中立色セグメントで補填。
- **② モデル別トークン(行内)**: `UsageScreen` 各行に `modelBreakdowns[]` をコスト降順で「色ドット＋shortModel＋トークン数(in+out+cache合算)」展開(daily/monthly 共通)。欠損時は `modelsUsed` 名へフォールバック。
- **③ Daily 日付ラベルの重なり解消**: `UsageChart` に `rotateLabel`(daily のみ)＋ `barWidth/spacing` 拡張で60°斜め表示＋横スクロール。**注**: gifted-charts の `rotateLabel` は仕様で **60°固定**(厳密な縦化は任意の追加課題)。
- **④ Cost 算出元への回答**: `server/src/index.js` は `ccusage <source> <period> --json` を子プロセス実行し **JSON をそのまま中継するだけ**。コストは **ccusage 側**がモデル別トークン×単価で算出。server も app も再計算しない。
- **三者レビュー(Codex gpt-5.5 read-only ＋ vercel-react-best-practices ＋ Claude)**: High0 / Med2 / Low3。反映=[Med]色を `modelName` で決定的に・[Med]未帰属コスト中立補填・[Low]フォールバックパレット5→8色・[Low]`modelBreakdowns` 欠損時 `modelsUsed` フォールバック。見送り=[Low]renderItem 内 sort(N≤5で軽微/`toSorted` は Hermes 非対応リスク)。
- **検証**: `tsc --noEmit` 0 / `expo export --platform web` 成功 / テストトークンで中継一時起動(PORT4090・`.env`不使用)＋`dist/` 静的サーブ → Playwright で daily/monthly 目視(積み上げ色分け・凡例・モデル別トークン・回転ラベル/コンソールエラー0、`screenshots/screen-fix-*.png`)。レビュー反映後も再目視で色安定・エラー0。
- **変更ファイル**: `app/src/theme.ts`(色パレット＋`buildModelColorMap`)・`app/src/components/UsageChart.tsx`(積み上げ＋回転ラベル＋凡例)・`app/src/screens/UsageScreen.tsx`(色マップ生成→Chart へ渡す＋行内モデル別トークン)。
- **コミット**: `e856d77` feat(app) 画面修正＋レビュー反映 / `3ef1c0f` docs(thinking) Run13-14。
- **実機目視 OK(2026-06-24)**: Web/iPhone で確認(下記 2026-06-24 追記)。任意で日付ラベルの完全縦化のみ残。

### 2026-06-24 追記(横バー色分け・ヘッダ整理 + Web/iPhone 実機目視OK)
- **行内の横バー(コスト相対バー)もモデル別色分け**: 単色アンバーをやめ、`modelBreakdowns` をコスト降順で `modelColorMap` のセグメント積み上げに(縦棒・凡例・行内ドットと完全一致)。Σ内訳<totalCost の不足分は中立色 `theme.inkFaint` で補填、内訳ゼロ行は単色アンバーにフォールバック。`UsageChart`(縦棒)と同一の色ロジック。
- **ヘッダの小見出し整理**: `Segmented` の `caption` を任意化し、source 切替の `SRC` を削除(CLAUDE/CODEX が左詰め)。**PER は将来メニュー追加時の並びを揃えるため温存**(ユーザー判断)。
- **実機目視 OK(2026-06-24)**: **Web(localhost)・iPhone(Expo Go・LAN `http://192.168.3.12:4000`)** で、横バーのモデル別色分け/縦棒/日付60°回転/DAILY⇔MONTHLY/CLAUDE⇔CODEX を確認。`tsc --noEmit` 0。
- 変更ファイル: `app/src/screens/UsageScreen.tsx`(横バー積み上げ)・`app/src/components/Segmented.tsx`(caption 任意化)。

### 2026-06-27 追記(Phase 3 = Web開発フロー整備 + ドキュメント)
PLAN §3 の Phase 3(コード変更ほぼ無しのドキュメント整備)を完了。
- **Web 開発フロー(QR 不要)を確定・実起動検証**: `ENABLE_CORS=true` で中継を起動 → `npx expo start --web` でブラウザ確認、という PC だけで完結する開発ループ。ブラウザ(`:8081`)→中継(`:4000`)は別オリジンのため CORS が要る点を `DEVELOPMENT.md` §2-A に明記。
- **`docs/DEVELOPMENT.md` 新規**: 全体像 / ディレクトリ構成 / 初回セットアップ / 起動2経路(Web・実機)/ コマンド表 / ハマりどころ(SDK54固定・FW ポート4000・baseUrl 使い分け・gifted-charts の linear-gradient 必須ピア・Metro キャッシュ・CORS)/ 検証作法 / 秘密ガード。散在していた知見(PLAN §5・ルート CLAUDE.md・server README)を開発者向けに集約。
- **ルート `README.md` 新規**(日本語ベース): 概要 / 構成図 / できること / クイックスタート(Web・実機)/ セキュリティ / ドキュメント索引。GitHub public 向け。
- **検証(2026-06-27・実起動・`.env`不使用)**: テストトークンを env で渡し `node server/src/index.js` 直起動(`--env-file` 無し=`.env` を読まない・`SERVER_ROOT` 自前解決で cwd 非依存)。curl で `/health`→200・プリフライト OPTIONS→204(`allow-origin:*`/`allow-headers:authorization`)・別オリジン(`Origin: :8081`)+Bearer の GET→200(実データ10,487B)。`npx expo start --web`→**Web Bundled 437 modules**・dev server `http://localhost:8081/`→**HTTP200**。後片付けでポート4000/8081 停止・両 closed・トークン残さず。
- 変更ファイル: `docs/DEVELOPMENT.md`(新規)・`README.md`(新規)・`PROJECT_PLAN.md`/`docs/STATUS.md`(進捗反映)。**コードは不変**。

### 2026-06-27 追記(weekly 期間タブ追加 + 三者レビュー + Web/iPhone 実機目視OK)
将来オプションだった **weekly(週次)** を本実装。期間スイッチが **DAILY / WEEKLY / MONTHLY の3択**に。
- **実装(app 4ファイル)**: `types.ts`(`UsageRow.week` 追加)/ `format.ts`(`fmtPeriodLabel` を週開始日 `"YYYY-MM-DD"`→`"M/D"` 対応)/ `UsageScreen.tsx`(`PeriodSel`・`PERIODS` に weekly / unit `weeks` / 列見出し `WEEK` / `keyExtractor` に `week`)/ `UsageChart.tsx`(period prop に weekly / `shortLabel` の週対応)。中継 `server` の `VALID_PERIODS` は既に weekly 対応済み(**変更不要**)。
- **ccusage `weekly --json`**: 各行は `week`(週開始日 `"YYYY-MM-DD"`)+ daily/monthly と同形のフィールド(`totalCost`/`totalTokens`/`modelBreakdowns` 等)。活動の無い週は省かれる。
- **三者レビュー(Codex gpt-5.5 read-only ＋ `vercel-react-best-practices` ＋ Claude)**: 重大0。反映=[Med]`UsageChart` の `dense=period==='daily'` にスクロール可否が連動し weekly が長期履歴(52週等)で最新バー見切れ → `scrollable=period!=='monthly'` を分離し **weekly もスクロール可**(`scrollToEnd` で最新側表示)/ [Low]`UsageScreen` の stale コメント修正。見送り=[Low]`shortLabel`/`fmtPeriodLabel` の日付整形重複(既存パターン・今回悪化なし)。Claude+vercel は perf 中立を確認。
- **実機目視 OK(2026-06-27)**: **Web(`localhost:8081`)・iPhone(Expo Go・LAN `http://192.168.3.12:4000`)** で DAILY/WEEKLY/MONTHLY・週次バー(実データ6週)・`6 weeks` unit・`WEEK` 列・週ラベル `6/7` 等・モデル別積み上げ(縦棒/横バー/凡例の色一致)・**DAILY/MONTHLY デグレ無し**・3択でも実機幅でレイアウト崩れ無しを確認。`tsc --noEmit` 0。
- 変更ファイル: `app/src/types.ts`・`app/src/format.ts`・`app/src/screens/UsageScreen.tsx`・`app/src/components/UsageChart.tsx`。

### 2026-06-27 追記(session / blocks 期間タブ追加 + 三者レビュー + Web/iPhone 実機目視OK)
将来オプションだった **session(セッション別)** と **blocks(5時間枠別)** を本実装。期間スイッチが **DAILY / WEEKLY / MONTHLY / SESSION / BLOCKS の5択**に(ソースと段を分け、期間は横幅均等割付=`Segmented` に `spread` prop 追加で実機幅でも収まる)。
- **実データ調査が起点**: `ccusage session/blocks --json` の形を先に確認。**session** は `UsageRow` とほぼ同形(`totalCost`/トークン/`modelsUsed`/`modelBreakdowns` あり)で `sessionId`/`lastActivity` を持つ(`projectPath` は `"Unknown Project"` で当てにならない)。**blocks** は構造が大きく違う: `costUSD`(≠`totalCost`)/ `tokenCounts`(キー名違い)/ `models`(≠`modelsUsed`)/ **`modelBreakdowns` 無し** / **`totals` 無し** / `isGap`(空白枠)/ `isActive`(進行中のみ `burnRate`/`projection` 非null)。
- **正規化レイヤ新設 `app/src/usage.ts`**: `selectSeries(data, period)` が blocks を gap 除外しつつ `UsageRow` 形へ正規化(costUSD→totalCost・tokenCounts のキー変換・models→modelsUsed・modelBreakdowns は空=単色フォールバック)。`selectTotals(data, period[, rows])` は blocks のみ非gap枠から自前集計(正規化済み series を渡して二重計算回避)。画面/グラフは期間非依存に保つ。
- **blocks UI**: 「日付 / 時刻」2段ラベル＋単色アンバーバー。**進行中(active)枠に `● LIVE` バッジ＋着地コスト予測＋残り時間＋燃焼レート**(例 `proj $75.63 · 4h 14m left · $15.15/h`、インライン Text で狭幅でも自然折返し)。
- **session UI**: モデル別積み上げ(縦棒/横バー/凡例)はそのまま活用。**同日複数を判別できる識別ヒント**を行に追加(`format.sessionHint`=projectPath 有効ならフォルダ名、無効なら `sessionId` 末尾分節)。
- **三者レビュー(Codex gpt-5.5 read-only ＋ `vercel-react-best-practices` ＋ Claude)**: 重大0。反映=[Med]session が `M/D` だけで判別不可＋`lastActivity` が ISO 日時だと `6/NaN` 化 → `parseInt` で堅牢化＋識別ヒント追加 / [Low]blocks totals 二重計算 → `totals` メモ化＋正規化済み series 再利用。見送り=[Low]`renderItem`/`ListHeaderComponent` の参照不安定(既存パターン・リスト小規模)。
- **実データで発覚→修正したバグ**: 実機(Expo Go=dev ビルド)で **同一 `sessionId: "subagents"` を複数返すデータ**(OMC サブエージェント由来)があり、FlatList の key 重複で React dev 警告(`two children with the same key`)。Web エクスポートは production React のため再現せず実機のみで表面化。**keyExtractor と行内 map に位置 index を付けて一意化**して解消。**dev Web ビルド＋再現スタブ(重複 sessionId)で警告消滅を確認**(残る warning は gifted-charts/RN 由来の `pointerEvents` 非推奨のみ)。
- **検証**: `tsc --noEmit` 0 / `expo export --platform web` 成功(431 modules)/ テストトークンで中継一時起動(PORT4090・`.env`不使用)＋`dist/` 静的サーブ → Playwright で5タブ(daily/weekly/monthly のデグレ無し・session 17件＋ヒント・blocks 45枠＋LIVE 予測)を目視、コンソールエラー0(`screenshots/sb-*.png`)。**iPhone 実機目視 OK**(ユーザー確認・LIVE/ヒント/5タブ)。
- 変更ファイル: `app/src/types.ts`・`app/src/usage.ts`(新規)・`app/src/format.ts`・`app/src/screens/UsageScreen.tsx`・`app/src/components/UsageChart.tsx`・`app/src/components/Segmented.tsx`。中継 `server` は `VALID_PERIODS` 既対応で**変更不要**。

### 2026-06-27 追記(累積コスト折れ線 = グラフ第2弾 + 三者レビュー + Web/iPhone 実機目視OK)
将来オプションだった **累積コスト折れ線(グラフ第2弾)** を本実装。グラフ上部に **`BARS ⇄ CUMUL` トグル**を新設し、1つのグラフ領域で「期間別の積み上げ棒」と「累積コスト折れ線」を切替可能に。
- **見せ方の確定(ユーザー選択)**: トグル / 上下に並べる / 2軸重ね の3案から **トグルを採用**。1グラフ1軸なので**累積線(終点=合計)と個別棒のスケール衝突を回避**でき、狭い実機でも読める・実装が軽い。
- **実装は `app/src/components/UsageChart.tsx` 単独**(画面/型/サーバは不変)。ローカル state `mode`(既定 `bars`)＋ `react-native-gifted-charts` の `LineChart`(`expo-linear-gradient` は導入済=新規依存なし)。累積は `totalCost` を時系列昇順で足し上げた**単調増加の単一線**(過去のグラデ廃止に合わせ**面塗りなしのプレーン線**)。トグル意匠は既存 `Segmented`(アンバー下線)に統一。期間/source 切替時は `FlatList` リマウントで自然と `bars` に戻る。凡例(モデル別色)は積み上げ棒のときだけ表示(累積は単一線のため非表示)。
- **罠**: `LineChart` のラベル距離 prop は `BarChart` と異なり `labelsDistanceFromXaxis` ではなく **`xAxisLabelsVerticalShift`**(`tsc` が検出)。本数が多い期間(daily/session/blocks)はデータ点を非表示にして線だけ、少ない期間(weekly/monthly)は小ドット表示。
- **三者レビュー(Codex gpt-5.5 read-only ＋ `vercel-react-best-practices` ＋ Claude)**: 重大0。反映=[Med]累積和が `?? 0` のみで **NaN/Infinity を素通し→以降の点が全崩れの恐れ** → `Number.isFinite` ガードに堅牢化 / [Low]最大値を「最後の累積値」(非負前提)でなく**走査中の最大**に＋累積データと最大値を**単一 memo に集約**(有限数化と重複削減を同時に)。見送り=[Low]`['bars','cumul']` の毎レンダ生成(N=2 で実害なし・既存の `SOURCES/PERIODS` も同様)。`LineChart` props 誤用なし・空配列ガード(`rows.length===0`)・5タブ state リセット(`FlatList key`)も意図通りと Codex 確認。
- **検証**: `tsc --noEmit` 0 / `expo export --platform web` 成功(423 modules)/ テストトークンで中継一時起動(PORT4090・`.env`不使用)＋`dist/` 静的サーブ → Playwright で **5タブとも `BARS ⇄ CUMUL` を目視**(daily=単調線・終点=合計・Y軸 `$0→$1.1k`・凡例消 / weekly=6点ドット / monthly=2点 / session=17件 / blocks=45枠で **LIVE 温存**)、**コンソールエラー0**・既存デグレ無し(`screenshots/cumul-*.png`)。**レビュー反映後も再目視グリーン**。**iPhone 実機目視 OK**(ユーザー確認・`CUMUL`/`BARS` 切替)。
- 変更ファイル: `app/src/components/UsageChart.tsx`(のみ)。**画面/型/中継サーバは不変**。

### 2026-06-27 追記(Tailscale 外出先アクセス対応 + 二者レビュー)
将来オプションの **Tailscale 外出先アクセス** に着手。クラウド保管ではなく、自宅LANの中継サーバへ外出先から入る暗号化トンネル(WireGuard ベースのメッシュVPN)。
- **調査が起点**: 中継は `API_TOKEN` 設定時すでに **`0.0.0.0:4000` bind**(`index.js:25`)なので Tailscale 仮想NIC(`100.x.x.x`)でもそのまま待ち受ける=**動作に必須のコード変更は無い**。`SettingsScreen` の `baseUrl` は自由入力で Tailscale IP / MagicDNS 名もそのまま入る。実機 Expo Go は同一オリジンで **CORS も不要**。
- **コード(表示専用の小改修)**: `server/src/index.js` に `isTailscaleIPv4`(`100.64.0.0/10`)を追加し、起動ログを **LAN / Tailscale に分類表示**(外出先用URLが一目で分かる)。**bind は `0.0.0.0` のまま=挙動/認証は不変**。`SettingsScreen.tsx` の hint を1行(外出先=Tailscale)、`.env.example` にコメント1行。
- **docs(主作業)**: `docs/REMOTE-ACCESS.md`(新規=Tailscale とは/PC・スマホ導入/baseUrl 設定/Windows FW/セキュリティ/検証/トラブル)＋ `DEVELOPMENT.md`(baseUrl 節+ハマりどころ)・`README.md`(図の「将来」を実機能化+索引)・`.env.example` 追記。
- **二者レビュー**(Codex `gpt-5.5` read-only xhigh ＋ Claude。RN は hint コピー変更のみで `vercel-react-best-practices` は対象外): **High0**。反映=[Med]「直接つながる/クラウドに預けない」が過大 → P2P 不可時は**暗号化リレー(DERP)経由**・「**使用量データをクラウド保管しない**」に正確化、[Med]「Tailnet のデバイスだけ到達」は言い切れない → `0.0.0.0` 待受で **LAN からも到達し得る・Bearer が最終防衛線**と明記＋FW を `100.64.0.0/10` に絞る別案、[Low]`isTailscaleIPv4` は判定正しいが **CGNAT 帯は Tailscale 専用でない**旨コメント弱め、[Low]MagicDNS 例を短縮/完全修飾で明確化。`isTailscaleIPv4` の正しさ・bind 不変は Codex も確認。
- **検証**: テストトークンで中継一時起動(PORT4090・`.env`不使用)→ 起動ログは **LAN 行のみ・`Tailscale :` 行なし**(Tailscale 未導入=従来どおり=**デグレ無し**)・`/health` 200。`tsc --noEmit` 0。**実地の外出先接続検証(モバイル回線でアプリ→中継)も成功**(ユーザー実機・2026-06-27)。
- 変更ファイル: `server/src/index.js`・`app/src/screens/SettingsScreen.tsx`・`server/.env.example`・`docs/REMOTE-ACCESS.md`(新規)・`docs/DEVELOPMENT.md`・`README.md`。

### 2026-06-27 追記(CODEX タブ本対応 = ccusage@20 へ移行)
ユーザー指摘「CODEX タブがエラーのまま」を究明・解消。**真因は『ログ未保有』ではなく、中継の ccusage(15.10.0)本体に codex サブコマンドが無かったこと**(過去ログの「`ccusage codex` が 500=ログ未保有」は誤判断と是正)。codex 集計は別パッケージ `@ccusage/codex` にあったが **deprecated → ccusage@20 本体へ統合**済みと判明。
- **中継 `server`**: ccusage を **15.10.0 → 20.0.14** にアップグレード。`runUsage` を**常に `[source, period, '--json']`**(= `ccusage claude/codex <period>`)に統一。⚠️ 20.x は**無印 `ccusage daily` が全CLI横断集計**に変わったため、claude も明示サブコマンド化しないと codex 等が混入してデグレする。codex は **daily/monthly/session のみ**対応(weekly/blocks は ccusage 非対応)なので `CODEX_PERIODS` で **400 ガード**を追加。
- **app**: `usage.ts` に `codexToRow`(codex の `costUSD→totalCost`・`models`オブジェクト→`modelsUsed`・**`modelBreakdowns` 空=単色フォールバック**)を新設し、`selectSeries`/`selectTotals` に `source` 引数。`UsageScreen` は **codex 選択時に period を daily/monthly/session に絞り**、source 切替で非対応 period を daily にフォールバック(effect でなくイベント処理)。codex は per-model コストを持たないため**色分けはせず単色**(再計算しない方針)。`types.ts` に `RawCodexRow` 追加。
- **三者レビュー**(Codex gpt-5.5 read-only xhigh ＋ `vercel-react-best-practices` ＋ Claude): **High0**。反映=[Med]`server/README.md` に codex の period 制約明記・[Low]`UsageData` に「codex 時は `RawCodexRow` が入る/`usage.ts` 経由で読む」注記。見送り=[Low]`since/until` は **20.x も `YYYYMMDD`**(中継は正しい=Codex の推測外れ)・[Low]型キャストは `usage.ts` に隔離済・[Low]`periodOptions`/`changeSource` の毎レンダ生成は `Segmented` 非 memo で安定化しても無意味。
- **検証**: `tsc --noEmit` 0 / `expo export --platform web` 成功(431 modules)/ テストトークンで中継一時起動(PORT4090・`.env`不使用)→ curl で **claude daily/blocks=200・codex daily/monthly/session=200・codex weekly/blocks=400** を確認 → Playwright で **claude 5タブ(モデル色分け維持=デグレ無)・codex 3タブ(単色・$207.94/21日)・codex session 107件(識別ヒント・key重複警告無し)・コンソールエラー0**。**実機目視OK(ユーザー・2026-06-27)=CODEX 本対応 完了**。
- 変更ファイル: `server/package.json`(ccusage 20)・`server/src/index.js`・`server/README.md`・`app/src/types.ts`・`app/src/usage.ts`・`app/src/screens/UsageScreen.tsx`。

### 実在するもの(ディスク確認済み)
- `server/` … 中継サーバ。`npm install` 済み・信頼性版 `index.js`(Bearer + timingSafeEqual / フェイルセーフ bind / 入力検証 / エラー HTTP 分離 / 60秒キャッシュ+上限+掃除 / in-flight 合流 / logger / LAN URL 表示 / CORS オプトイン)。Codex 第三者レビュー反映済み。**全検証 PASS**。
- `app/` … **Expo(SDK54 / RN0.81 / React19.1)ビューア一式**。`types/theme/format/storage/api` + `screens/SettingsScreen` + `screens/UsageScreen` + `App.tsx`。設定画面(URL+トークン)→ `/api/usage` を react-query で取得し、合計+日次を表示。トークンは SecureStore(Web は AsyncStorage フォールバック)、pull-to-refresh・401/タイムアウト等のエラー表示つき。UI は「消費メーター/計器盤」(mono 数値・コスト相対バー・アンバー/シアン2軸)。`src/components/UsageChart.tsx` は Phase 2 用に tsconfig で除外中。
- 秘密ガード … `.gitignore`(検証副産物 `.playwright-mcp/`・手元スクショの除外も追加)/ `.env.example` / `local/` / `samples/`。`server/.env` はユーザー作成済み(AIは読まない/触らない)。
- ドキュメント … ルート `README.md`(概要・クイックスタート)/ `docs/DEVELOPMENT.md`(開発フロー・コマンド・ハマりどころ)/ `PROJECT_PLAN.md`(計画)/ 本 `STATUS.md`(現況)。

### まだ無いもの(=将来オプションのみ)
- 複数PC集約(**weekly / session / blocks タブ・累積コスト折れ線・Tailscale 外出先アクセスは 2026-06-27 に実装済み**)
- (済)Tailscale の **実地の外出先接続検証**(モバイル回線でアプリ→中継)も **成功**(ユーザー実機・2026-06-27)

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
MVP(Phase 0-3)は一通り完了(+ weekly / session / blocks タブ・累積コスト折れ線・Tailscale 外出先アクセスを追加実装済み)。残る **将来オプション**は **複数PC集約** のみ(`PROJECT_PLAN.md`「将来(オプション)」)。Tailscale は実地の外出先接続検証も成功し **完了**。さらに 2026-06-27、ユーザー指摘の **CODEX タブのエラーを本対応(ccusage@20 移行)で解消**(実機目視OK・2026-06-27=完了)。

各ステップ後に `ls`/`git status`/`grep` で現物確認(偽完了の再発防止)。コードレビューは Codex＋`vercel-react-best-practices`＋Claude の三者(§4 標準)。

## 環境メモ
Windows 11 / Node v24.15.0 / npm 11.12.1。PCの LAN IP は **`192.168.3.12`**(起動時ログの LAN URL を使う)。git の既定ブランチは **main**、remote=**origin**(GitHub public 公開済み: https://github.com/valisolaris/ccusage-app-expo )。`thinking-dashboard/` はローカル作業ログのため**公開準備時に追跡解除**(`.gitignore` 記載・ローカルには残る)。
