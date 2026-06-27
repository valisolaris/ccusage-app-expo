# 開発ガイド(DEVELOPMENT)

開発の起動手順・コマンド・ハマりどころを集約。プロジェクトの背景や設計判断は
[../PROJECT_PLAN.md](../PROJECT_PLAN.md) / [STATUS.md](STATUS.md) を参照。

## 全体像

```
[PC (Windows 11) ※起動中]
  ccusage(ローカル JSONL を集計) ── 子プロセス実行 ──┐
  server/  中継サーバ (Node + Hono, :4000)          │
     └ GET /api/usage で ccusage の JSON をそのまま返す(Bearer 認証)
            │  同一WiFi(例 192.168.3.12)
  [スマホ / ブラウザ] app/  Expo ビューア (React Native + TS)
     └ fetch で中継を叩く → 合計 / 日次・週次・月次 + モデル別積み上げ棒
```

- **クラウドは使わない**。PC が起動し中継サーバが動いている間だけ閲覧できる(納得済みの前提)。
- 集計・コスト計算は **ccusage に丸投げ**。中継も app も再計算しない。

## ディレクトリ構成

| パス | 役割 |
|---|---|
| `server/` | 中継サーバ(Node 22+ / Hono)。`ccusage <source> <period> --json` を実行して返す |
| `app/` | Expo ビューア(SDK 54 / RN 0.81 / React 19.1)。iOS / Android / Web |
| `docs/` | 本ガイド・`STATUS.md` |
| `local/` `samples/` `.env` | **秘密ガード**(git 管理外 / AI も触らない)。詳細は下記 |

## 0. 前提ツール

- **Node.js 22 以上**(確認: `node -v`)
- **Expo は SDK 54 に固定**。実機ビューアはストア版 Expo Go(= 最新安定 SDK)で動かす前提。
  SDK を上げると Expo Go が「Project is incompatible」で実機拒否する。詳細は
  [SDK 54 固定](#sdk-54-固定最重要) と ルート `CLAUDE.md`。

## 1. 初回セットアップ

```powershell
# 中継サーバ
cd server
npm install
Copy-Item .env.example .env     # .env を開いて API_TOKEN を長いランダム文字列に
cd ..

# Expo ビューア
cd app
npm install
cd ..
```

`.env` の `API_TOKEN` と、アプリ設定画面に入れるトークンは **同じ値**にする。

## 2. 起動

### 2-A. Web 開発フロー(QR 不要・PC だけで完結)

ブラウザ(`localhost:8081`)から中継(`localhost:4000`)を叩くと **別オリジン**になるため、
中継側で **CORS を許可**する必要がある(`ENABLE_CORS=true`)。

```powershell
# ターミナル1: 中継サーバ(CORS 有効で起動)
cd server
$env:ENABLE_CORS="true"; npm start
#   ↑ .env に ENABLE_CORS=true を書いておけば毎回付けなくてよい

# ターミナル2: Expo Web 開発サーバ
cd app
npx expo start --web
```

1. ブラウザで `http://localhost:8081` を開く(自動で開かなければ手動で)。
2. 設定画面で **URL = `http://localhost:4000`**、**Token = `.env` の `API_TOKEN`** を入力して保存。
3. 使用量タブで合計・日次/週次/月次・モデル別積み上げ棒が表示される。

> CORS が効いているかは中継だけでも確認できる:
> `curl.exe -s -D - -o NUL -H "Origin: http://localhost:8081" -H "Authorization: Bearer <TOKEN>" "http://localhost:4000/api/usage?source=claude&period=daily"`
> → `access-control-allow-origin: *` が返れば OK。

### 2-B. 実機フロー(Expo Go・同一 WiFi)

```powershell
# ターミナル1: 中継サーバ(.env に API_TOKEN があれば 0.0.0.0 で待受=LAN 公開)
cd server
npm start
#   起動ログの「LAN : http://192.168.x.x:4000 ← スマホからはこのURL」を控える(IP は環境で変動)

# ターミナル2: Expo 開発サーバ(LAN モード)
cd app
npx expo start --lan
```

1. **ファイアウォールで Node の受信を許可**(ポート 4000)。初回ダイアログが出たら「許可」。
   同一 WiFi のネットワークプロファイルと、許可した受信規則のプロファイルを一致させる。
2. スマホを PC と**同じ WiFi**に繋ぐ。
3. **iOS**: 表示された QR をカメラで読む。
   **Android**: Expo Go アプリに `exp://<PCのIP>:8081` を手入力。
4. アプリ設定画面で **URL = `http://<PCのIP>:4000`**(起動ログの LAN URL)、**Token = `API_TOKEN`** を入力。

## 3. よく使うコマンド

| 目的 | コマンド(作業ディレクトリ) |
|---|---|
| 中継サーバ起動 | `npm start`(`server/`) |
| 中継サーバ(自動再起動) | `npm run dev`(`server/`) |
| 中継の死活確認 | `curl.exe http://localhost:4000/health` |
| Expo Web | `npx expo start --web`(`app/`) |
| Expo 実機(LAN) | `npx expo start --lan`(`app/`) |
| Metro キャッシュクリア再起動 | `npx expo start -c`(`app/`) |
| 型チェック | `npx tsc --noEmit`(`app/`) |
| Web 本番ビルド | `npx expo export --platform web`(`app/`) |

## 4. ハマりどころ

### SDK 54 固定(最重要)

- 実機は **ストア版 Expo Go(= 最新安定 SDK)**で動かす。アプリも **SDK 54** に揃えている
  (`expo ~54` / `react-native 0.81.5` / `react 19.1.0` / `react-native-svg 15.12.1`
  / `expo-linear-gradient ~15.0.8` / `expo-secure-store ~15.0.8` / `typescript ~5.9`)。
- **SDK を上げない**。雛形生成や `expo install` で先行版(55/56 等)に上がると、実機 Expo Go が
  「Project is incompatible with this version of Expo Go」で拒否し、実機で見られなくなる。
- どうしても上げるなら、ストアの Expo Go が対応するまで待つか、dev build(`expo-dev-client`)を用意する。
- バージョンを動かしたら必ず `npx expo install --fix` で整合を取り、`npx tsc --noEmit` で確認する。

### スマホから繋がらない

- **ファイアウォールでポート 4000 の受信を Allow**(`New-NetFirewallRule ... -Profile Any`)。
  ブロック規則を消すだけでは不十分なことがある。
- WiFi のネットワークプロファイル(プライベート/パブリック)と、受信規則のプロファイルを一致させる。
- 中継が `127.0.0.1` で待受していないか起動ログを確認(`API_TOKEN` 未設定だと同一 PC のみ)。

### `baseUrl` の使い分け

- **Web(同一 PC)** = `http://localhost:4000`
- **実機(同一 WiFi)** = `http://<PCのIP>:4000`(起動ログの LAN URL。IP は環境で変動)
- **外出先(別ネットワーク)** = `http://<PCのTailscale IP>:4000`(`100.x.x.x`。詳細は [REMOTE-ACCESS.md](REMOTE-ACCESS.md))

### グラフ依存(`react-native-gifted-charts`)

- gifted-charts は読込時に無条件でグラデーション系を probe するため **`expo-linear-gradient` が必須ピア**
  (無いと描画前にツリーが落ちて画面が真っ白)。
- ネイティブ解決失敗を防ぐため `app/metro.config.js` で
  `react-native-linear-gradient` → `expo-linear-gradient` をエイリアスしている。

### その他

- パッケージ追加後に表示が崩れたら **`npx expo start -c`**(Metro キャッシュクリア)。
- Web で取得できない → 中継を **`ENABLE_CORS=true`** で起動しているか(2-A 参照)。
- 外出先から見たい → **Tailscale** で自宅 LAN へつなぐ([REMOTE-ACCESS.md](REMOTE-ACCESS.md))。
  起動ログの `Tailscale :` 行の URL をアプリに入れる。FW はポート 4000 を `-Profile Any` で許可、
  MagicDNS 名でも IP(`100.x.x.x`)でも可。

## 5. 検証の作法(偽完了の防止)

- 各ステップ後に `git status` / `ls` / `grep` で**現物確認**してから報告する。
  過去にツール出力破損で「完成」と誤報告した経緯があるため。
- 中継の検証は **テストトークンを環境変数で渡して一時起動**し、`.env` は使わない:
  ```powershell
  # .env を読まずに(npm start ではなく直接)起動。SERVER_ROOT は自前解決なので cwd 非依存。
  $env:API_TOKEN="<テスト用の長い文字列>"; $env:ENABLE_CORS="true"; node server/src/index.js
  ```
- 型は `npx tsc --noEmit`、Web は `npx expo export --platform web` が通ることを確認。
- コードレビューは **Codex(read-only)＋ vercel-react-best-practices ＋ Claude** の三者
  (`PROJECT_PLAN.md` §4)。

## 6. 秘密ガード(公開リポ前提)

- `.env` … 追跡しない。`server/.env.example` のみ公開。**AI は `.env` を読まない/書かない**。
- `local/` … 機密(APIキー・本物の JSONL・走り書き)。フォルダごと管理外。
- `samples/` … サニタイズ済みサンプルのみ。本物は置かない。
- `.gitignore` … `**/*.jsonl`(samples 除く)・`*.key`・`*.pem`・`secrets/`・`credentials*.json` を多重防御。
- API キーはアプリ内入力 → セキュアストレージ(SecureStore / Web は AsyncStorage)。
  `EXPO_PUBLIC_` 接頭辞はバンドルへ露出するためシークレットに使わない。

**push 前チェック**: `git status` で `.env` / `local/` 配下 / 本物の `.jsonl` が含まれていないか必ず確認。
