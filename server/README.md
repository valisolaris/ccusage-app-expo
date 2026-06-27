# ccusage-relay-server

自宅PC(Windows 11 / Node 22+)で動かす中継サーバー。
ローカルの `ccusage` を実行し、その使用量 JSON を HTTP で返すだけのシンプルなサーバー。
スマホアプリ(`../app`)はこのサーバーを叩いて使用量を表示する。

## セットアップ

```sh
cd server
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# .env を開いて API_TOKEN を長いランダム文字列に変更
npm start
```

`API_TOKEN` を設定すると `http://0.0.0.0:4000` で待ち受ける(LAN 内の他端末から見える)。
`API_TOKEN` 未設定のときは事故防止のため `http://127.0.0.1:4000`(同一PCのみ)で待ち受ける。

## エンドポイント

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/health` | 死活確認(認証不要)。`{ ok: true }` |
| GET | `/api/usage?source=claude&period=daily` | 使用量 JSON。認証必須 |

- `source`: `claude` / `codex` / `opencode`
- `period`: `daily` / `weekly` / `monthly` / `session` / `blocks`
  - ※ `codex` は `daily` / `monthly` / `session` のみ対応(`weekly` / `blocks` は ccusage 側が非対応のため中継が 400 を返す)
- 任意: `since` / `until`(`YYYYMMDD`)
- 認証: ヘッダ `Authorization: Bearer <API_TOKEN>`

### 動作確認(同一PC)

```sh
curl http://localhost:4000/health
curl "http://localhost:4000/api/usage?source=claude&period=daily" -H "Authorization: Bearer <API_TOKEN>"
```

### スマホから繋ぐ

1. PC の LAN IP を調べる(PowerShell: `ipconfig` の IPv4 アドレス、例 `192.168.1.20`)
2. アプリの設定画面に `http://192.168.1.20:4000` と `API_TOKEN` を入力
3. PC と同じ Wi-Fi にスマホを繋ぐ
4. Windows Defender ファイアウォールで Node の受信を許可(初回起動時にダイアログが出たら「許可」)

外出先からアクセスしたい場合は Tailscale を入れ、アプリの URL を Tailscale アドレス(`100.x.x.x`)にするだけ(次フェーズ)。

## 仕組み

`ccusage` を `execa` で子プロセス実行し、`--json` 出力を取り出して返すだけ。
集計・コスト計算は ccusage に任せているので、このサーバーにロジックは無い。
