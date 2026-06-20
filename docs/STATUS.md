# プロジェクト現況(STATUS)

最終更新: 2026-06-20

次の作業に入る前の「現在地」スナップショット。詳細は [PROJECT_PLAN.md](../PROJECT_PLAN.md) / [README.md](../README.md) / [DEVELOPMENT.md](./DEVELOPMENT.md) を参照。

## これは何
ryoppippi/ccusage のスマホアプリ版。ccusage は「PCのホームの JSONL ログを読む CLI」なのでスマホ単体では成立しない。
→ **ログと集計は自宅PCに置いたまま、スマホは見に行くビューアに徹する**セルフホスト構成。
最終ゴール: 同一LAN、いずれ Tailscale 経由で、どこからでもスマホで自宅PCの Claude/Codex 使用量を見る。

## アーキテクチャ
```
[自宅PC] Claude/Codex → ~/.claude/projects/*.jsonl
          server/(Node+Hono) → ccusage --json を子プロセス実行 → HTTP :4000
                    │ 同一LAN(192.168.0.x)/ 将来 Tailscale
          [スマホ] app/(Expo) → fetch → 日次/月次 + 棒グラフ
```

## 技術スタック
- **server/**: Node(ESM) + Hono + execa + ccusage。Bearer認証 / 60秒キャッシュ / エラーのステータス分離 / CORSオプトイン
- **app/**: Expo SDK54・React19・RN0.81・TS / @tanstack/react-query / AsyncStorage+SecureStore / react-native-gifted-charts

## 完成しているもの ✅
- MVP: 設定 / 日次 / 月次、claude⇔codex 切替、pull-to-refresh、**実機で動作確認済み**
- 日次/月次コストの棒グラフ(タップでツールチップ)
- 信頼性パッチ(Codex + Gemini の独立レビュー反映)
- web 開発フロー(`ENABLE_CORS=true` + ブラウザ、QR不要)
- ドキュメント一式(PROJECT_PLAN / README / DEVELOPMENT / reviews / 本STATUS)

## 次フェーズ候補
1. 累積コストの折れ線(グラフ第2弾)
2. session / blocks タブ(5時間ブロック)
3. Tailscale で外出先アクセス
4. 複数PC集約

## 既知のハマりどころ(詳細は DEVELOPMENT.md)
- パッケージ追加後は `expo start -c`(Metroキャッシュ)
- スマホから繋がらない → Windows FW でポート4000の受信Allow(`-Profile Any`)
- `API_TOKEN` 未設定だと localhost のみbind(LAN非公開)
- baseUrl: web=`localhost:4000` / 実機=`<LAN IP>:4000`

## 環境メモ
Windows 11 / Node 22 / PC有線 `192.168.0.7`(Wi-Fiは未接続)。git は master のみ・remote 無し。
