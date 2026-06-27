<div align="center">

# 📊 ccusage-app

**🌐 言語 / Language:** **日本語** ・ [English](README.en.md)

LLM(Claude Code / Codex 等)のトークン使用量・コストを **📱 スマホやブラウザから見る** ビューア。✨

</div>

[ccusage](https://github.com/ryoppippi/ccusage) は「PC のホームにある JSONL ログを読む CLI」なので
スマホ単体では成立しない。そこで **ログと集計は PC に置いたまま、スマホはそれを"見に行く"** 構成にした(セルフホスト)。

- ☁️ **クラウドを使わない**。PC が起動し中継サーバが動いている間だけ閲覧できる。
- 🧮 集計・コスト計算は **ccusage に丸投げ**(再実装しない)。中継は JSON をそのまま返すだけ。
- 🔐 出るのは **使用量の集計値のみ**(日付 / トークン / コスト / モデル名)。**会話本文は出さない**。

## 📸 スクリーンショット

<table>
  <tr>
    <td align="center"><img src="docs/images/daily.png" width="240" alt="DAILY タブ"><br><sub>📅 <b>DAILY</b> · モデル別積み上げ＋凡例</sub></td>
    <td align="center"><img src="docs/images/cumulative.png" width="240" alt="CUMUL 累積折れ線"><br><sub>📈 <b>CUMUL</b> · 累積コスト折れ線</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/images/blocks-live.png" width="240" alt="BLOCKS LIVE"><br><sub>🔴 <b>BLOCKS</b> · LIVE 着地予測・燃焼レート</sub></td>
    <td align="center"><img src="docs/images/session.png" width="240" alt="SESSION タブ"><br><sub>🧵 <b>SESSION</b> · セッション別</sub></td>
  </tr>
</table>

## 🏗️ 構成

```
[PC (Windows 11) ※起動中]
  ccusage(~/.claude/projects/**/*.jsonl を集計)
  server/  中継サーバ (Node + Hono, :4000)
     └ GET /api/usage で ccusage の JSON を返す(Bearer 認証)
            │  同一WiFi(例 192.168.3.12)
            │  外出先からは Tailscale(VPN)で自宅LANへ → docs/REMOTE-ACCESS.md
  [スマホ / ブラウザ] app/  Expo ビューア (React Native + TS)
     └ fetch で中継を叩く → 合計 / 日次・週次・月次 + モデル別積み上げ棒
```

| | 技術 |
|---|---|
| 🖥️ 中継サーバ `server/` | Node 22+ / Hono。Bearer 認証・入力検証・60 秒キャッシュ |
| 📱 ビューア `app/` | Expo **SDK 54** / React Native 0.81 / React 19.1 / TypeScript。iOS / Android / Web |

## ✨ できること

- 🔀 **source 切替**: claude / codex
- 📆 **period 切替**: daily / weekly / monthly / session / blocks
- 💰 合計コスト・トークンと、各期間の一覧(session=セッション別 / blocks=5時間枠別)
- 📊 **モデル別の積み上げ棒グラフ + 凡例**(色は modelName で決定的に割当=順位が動いても色がブレない)。blocks はモデル別内訳を持たないため単色
- 📈 **グラフのモード切替 `BARS ⇄ CUMUL`**: 期間別の積み上げ棒に加え、コストを時系列で足し上げた**累積折れ線**(右肩上がり・終点=合計)に切替可能
- 🎨 行内のモデル別トークン・コスト相対バー(モデル色で色分け)。session は同日複数を判別する識別ヒント付き
- 🔴 **blocks の進行中(active)枠**は `● LIVE` バッジ＋着地コスト予測・残り時間・燃焼レートを表示
- 🔄 pull-to-refresh / 401・タイムアウト等のエラー表示

## 🚀 クイックスタート

### 1. 🖥️ 中継サーバ

```powershell
cd server
npm install
Copy-Item .env.example .env     # .env を開いて API_TOKEN を長いランダム文字列に
npm start
```

### 2. 📱 ビューア(Expo)

```powershell
cd app
npm install
```

**🌐 ブラウザで見る(QR 不要)**

```powershell
# 中継は CORS を有効にして起動(別ターミナル)
cd server; $env:ENABLE_CORS="true"; npm start
# Expo Web
cd app;    npx expo start --web
```

ブラウザで `http://localhost:8081` を開き、設定画面に URL `http://localhost:4000` と
`API_TOKEN`(.env と同じ値)を入力。

**📲 スマホ実機で見る(Expo Go・同一 WiFi)**

```powershell
cd app; npx expo start --lan
```

- ファイアウォールで Node の受信(ポート 4000)を許可。
- iOS は QR をカメラで、Android は Expo Go に `exp://<PCのIP>:8081` を手入力。
- アプリ設定で URL `http://<PCのIP>:4000`(中継の起動ログに LAN URL が出る)と `API_TOKEN` を入力。

> ⚠️ **Expo は SDK 54 に固定**。実機は最新の Expo Go で動かすため、SDK を上げると
> 「Project is incompatible」で実機拒否される。詳細は [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

**🌍 外出先(別ネットワーク)から見る**

[Tailscale](https://tailscale.com/)(WireGuard ベースの VPN)で自宅 LAN へ安全につなぐ。
PC・スマホを同じ Tailnet に入れ、アプリの URL を PC の Tailscale アドレス(`http://100.x.x.x:4000`)に
するだけ。クラウド保管ではなく、ルータのポート開放も不要。手順は
**[docs/REMOTE-ACCESS.md](docs/REMOTE-ACCESS.md)**。

詳しい手順・ハマりどころは **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)** を参照。

## 🔒 セキュリティ / 秘密の扱い

- 🚫 `.env` は追跡しない(`server/.env.example` のみ公開)。API キー類はリポジトリに入れない。
- 🗂️ 本物の JSONL ログ・機密は `local/` に置きフォルダごと管理外。`samples/` はサニタイズ済みのみ。
- 🔑 API トークンはアプリ内入力 → セキュアストレージ(SecureStore / Web は AsyncStorage)。
- 🛡️ 認証は Bearer トークン。`API_TOKEN` 未設定なら `127.0.0.1` のみで待受(無認証のまま LAN へ公開しない)。

## 📚 ドキュメント

- 🛠️ [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — 開発フロー・コマンド・ハマりどころ
- 🌍 [docs/REMOTE-ACCESS.md](docs/REMOTE-ACCESS.md) — 外出先アクセス(Tailscale)の手順・セキュリティ
- 🗺️ [PROJECT_PLAN.md](PROJECT_PLAN.md) — 仕様・アーキテクチャ・フェーズ計画
- 📍 [docs/STATUS.md](docs/STATUS.md) — 現況

## 📄 ライセンス

[MIT](LICENSE) © valisolaris
