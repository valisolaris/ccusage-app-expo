# ccusage-app-expo — プロジェクト指示

詳細な計画/現況は `PROJECT_PLAN.md` / `docs/STATUS.md` を参照。
ここには「破ると詰む」制約だけを置く。

## Expo SDK は 54 に固定(最重要)
- 実機ビューアは **Expo Go(ストア最新版)で動かす**前提。Expo Go は最新の安定 SDK しか対応しない。
- 2026-06-21 時点でストア Expo Go = **SDK 54**。アプリも **SDK 54** に揃えている
  (`expo ~54` / `react-native 0.81.5` / `react 19.1.0` / `react-native-svg 15.12.1`
  / `expo-linear-gradient ~15.0.8` / `expo-secure-store ~15.0.8` / `typescript ~5.9`)。
- **SDK を上げない**。雛形生成や `expo install` で 55/56 等の先行版に上がると、実機 Expo Go が
  「Project is incompatible with this version of Expo Go」で拒否し、実機で見られなくなる。
  (経緯: Phase 1 で雛形が先行版 SDK56 を引き、実機不可 → 54 へ戻した)
- どうしても上げるなら、ストアの Expo Go が対応するまで待つか、dev build(`expo-dev-client`)を用意する。
- バージョンを動かしたら必ず `npx expo install --fix` で整合を取り直し、`tsc --noEmit` で確認する。

## アーキテクチャ(B案・確定)
- **中継サーバ `server/`(:4000)** + **Expo ビューア `app/`**。クラウド無し・PC起動前提・同一WiFi内。
- 中継は `ccusage <source> <period> --json` を実行して返すだけ(集計は ccusage に丸投げ)。
- 秘密ガード: `.env` / `local/` / `samples/` は触らない・コミットしない。**AI は `.env` を読まない/書かない**。

## 起動・実機接続(Windows)
- Web 目視: 中継を `ENABLE_CORS=true` で起動 → `npx expo start --web` → ブラウザで `http://localhost:4000`。
- 実機目視: 中継は `.env` に `API_TOKEN` があれば `0.0.0.0:4000`(LAN= `http://192.168.3.12:4000`・IPは環境で変動、起動ログ参照)。
  `npx expo start --lan` → Android は Expo Go に `exp://<IP>:8081` 手入力 / iOS は QR をカメラで読む。
- 同一WiFi のネットワークプロファイルと、ファイアウォールの Node 受信許可のプロファイルを一致させる。
