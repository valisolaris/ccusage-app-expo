# プロジェクト現況(STATUS)

最終更新: 2026-06-20

> ⚠️ 以前の STATUS.md は「MVP完成・実機動作」と書いていたが、それは**ツール出力破損による誤報告**だった。
> 実態を以下に是正する。詳細・計画は [../PROJECT_PLAN.md](../PROJECT_PLAN.md) を参照。

## いまの本当の状態:**実装着手前**

### 実在するもの(ディスク確認済み)
- `server/` … 中継サーバの**基本版4ファイル**(`package.json` / `src/index.js` / `.env.example` / `README.md`)。**未 `npm install`・未起動**。信頼性要素(timingSafeEqual・キャッシュ・エラー分離・フェイルセーフ・CORSオプトイン)は**まだ入っていない**。
- `app/` … **`src/components/UsageChart.tsx` 1ファイルのみ**(他に依存する `../format` `../theme` `../types` 等は未作成=現状は動かない断片)。Expoプロジェクトの実体(App.tsx・package.json・node_modules)は無い。
- 秘密ガード … `.gitignore` / `.env.example` / `local/` / `samples/` は整備済み。
- ドキュメント … `PROJECT_PLAN.md`(B版に改訂済み)/ 本 `STATUS.md`。

### 存在しないもの(以前“ある”と誤報告していた)
- Expoアプリ一式(App.tsx・各画面・node_modules)
- 信頼性パッチ適用済みの server
- `docs/DEVELOPMENT.md` / `docs/reviews/` / ルート `README.md`
- server の `node_modules` / `.env`

## 確定したアーキテクチャ
**B案: 中継サーバ + Expoビューア(クラウド無し・PC起動前提・まず自宅WiFi内)。**
```
[PC] ccusage → server(:4000) ──同一WiFi──> [スマホ/Web] Expoビューア
```

## 次にやること
`PROJECT_PLAN.md` の **Phase 0(中継サーバを完成・install・検証)** から着手。
各ステップ後に `ls`/`git status`/`grep` で現物確認してから次へ進む(偽完了の再発防止)。

## 環境メモ
Windows 11 / Node 22 / PC有線 `192.168.0.7`(Wi-Fiは未接続)。git は master のみ・remote 無し。
