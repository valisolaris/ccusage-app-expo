# 外出先アクセス(Tailscale)

自宅の WiFi 圏外(モバイル回線・職場・カフェ等)からでも、PC の中継サーバに **安全に**つないで
使用量を見るための手順。背景・設計は [../PROJECT_PLAN.md](../PROJECT_PLAN.md)、
通常の開発フローは [DEVELOPMENT.md](DEVELOPMENT.md) を参照。

## これは何か(クラウド保管ではない)

[Tailscale](https://tailscale.com/) は WireGuard ベースの **メッシュ VPN**。
あなたのデバイス(PC・スマホ)を **同じ Tailnet** に入れると、互いに `100.x.x.x` の
プライベートアドレスで到達できるようになる(可能なら端末間で直接 P2P、無理なら
Tailscale の暗号化リレー経由)。**通信は常に WireGuard で end-to-end 暗号化**され、
使用量データを**クラウドに保管するわけではない**(本プロジェクトの「クラウド非使用」方針と矛盾しない)。

```
[外出先のスマホ] ──暗号化トンネル(WireGuard)──▶ [自宅PCの中継サーバ :4000] ──▶ ccusage
       app/ ビューア            Tailscale (100.x.x.x)              server/        ローカル JSONL
```

- インターネットにポートを開けるわけではない(**ルータのポート開放は不要**)。
- Tailscale 越しに到達できるのは **Tailnet 内の許可された端末**に限られる。ただし中継サーバ自体は
  `0.0.0.0` 待受なので **同一 LAN からも到達し得る** ——最終的な保護は **Bearer トークン**(多層防御)。

## 前提

- 中継サーバが **`API_TOKEN` 設定済み**で起動していること(=`0.0.0.0:4000` で待受。Tailscale の
  仮想 NIC でもそのまま受けられる)。設定方法は [DEVELOPMENT.md](DEVELOPMENT.md#1-初回セットアップ)。
- **PC は起動し中継が動いている間だけ**閲覧できる(クラウド非使用の前提は外出先でも同じ)。

## 手順

### 1. PC 側に Tailscale を入れる

1. <https://tailscale.com/download> から Windows 版をインストールし、アカウントでログイン。
2. 接続後、PC の Tailscale アドレスを確認:

   ```powershell
   tailscale ip -4
   #   例: 100.101.102.103
   ```

   または中継サーバを起動すると、ログに **`Tailscale :` 行**が出る(`API_TOKEN` 設定時):

   ```
   ccusage-relay listening on http://0.0.0.0:4000
     LAN       : http://192.168.3.12:4000  ← 同一WiFiのスマホから
     Tailscale : http://100.101.102.103:4000  ← 外出先(別ネットワーク)から
   ```

### 2. スマホ側に Tailscale を入れる

1. App Store / Google Play から **Tailscale** アプリを入れる。
2. **PC と同じアカウント**でログイン(=同じ Tailnet に参加)。
3. アプリ内のトグルを ON にして接続(VPN 構成の許可を求められたら許可)。

### 3. ビューアの接続先を Tailscale アドレスにする

ビューア(Expo Go / ブラウザ)の **設定画面**で:

- **SERVER URL** = `http://<PCのTailscale IP>:4000`(例 `http://100.101.102.103:4000`)
  - MagicDNS を有効にしていれば短いホスト名 `http://<PCのホスト名>:4000`、または完全修飾の
    `http://<PCのホスト名>.<tailnet DNS 名>.ts.net:4000` でも可。
- **API TOKEN** = `server/.env` の `API_TOKEN` と同じ値。

> 自宅では LAN IP(`192.168.x.x`)、外では Tailscale IP(`100.x.x.x`)と **URL を切り替える**。
> どちらも同じトークンで動く。

## Windows ファイアウォール

LAN と同様、**ポート 4000 の受信許可**が要る。Tailscale の仮想 NIC 経由のトラフィックも
ファイアウォールのプロファイル(プライベート/パブリック)判定の対象になるため、
許可規則のプロファイルと一致していないと弾かれることがある。`-Profile Any` で許可しておくと確実:

```powershell
New-NetFirewallRule -DisplayName "ccusage-relay 4000" -Direction Inbound `
  -Action Allow -Protocol TCP -LocalPort 4000 -Profile Any
```

> `-Profile Any` は全プロファイルに許可を出す(Tailscale 専用の制限ではない)。Tailscale 越しだけに
> 絞りたいなら、受信規則のリモートアドレスを `100.64.0.0/10` に限定する(下の「セキュリティ」参照)。

## セキュリティ

- **WireGuard による end-to-end 暗号化**(直通でもリレー経由でも、内容は中継点から見えない)
  + **Tailnet 認証 / ACL**(Tailscale 越しの到達は許可端末に限る)+ **Bearer トークン** の多層防御。
  中継はインターネットのグローバル IP には出ない(ルータのポート開放なし)。
- ただしサーバは `0.0.0.0` 待受のため **同一 LAN からも到達し得る**点に注意(Bearer が最終防衛線)。
  より厳密にするなら Windows FW の受信許可をリモートアドレス `100.64.0.0/10`(Tailscale)に絞る。
- **Tailscale Funnel(インターネット公開 URL)は使わない**。これは Tailnet 外の不特定多数へ
  公開する機能で、本プロジェクトの方針(クラウド非公開・自宅 LAN への通り道に限定)に反する。
- トークン管理は通常どおり: `.env` は git 管理外、アプリ側はセキュアストレージ保存。

## 検証(導入後)

1. PC で中継を起動(`API_TOKEN` 設定済み)。起動ログに `Tailscale :` 行が出ることを確認。
2. スマホを **WiFi から切断**(モバイル回線にする)。Tailscale アプリは ON のまま。
3. ビューアの SERVER URL を Tailscale アドレスにして保存 → 使用量が表示されれば成功。
4. 死活確認だけなら、スマホのブラウザで `http://<PCのTailscale IP>:4000/health` を開く(`{"ok":true,...}`)。

## つながらないとき

- PC・スマホ両方の Tailscale が **ON で同じ Tailnet** か(管理コンソール <https://login.tailscale.com/admin/machines> で両機が見えるか)。
- 中継が **`0.0.0.0` で待受**しているか(`API_TOKEN` 未設定だと `127.0.0.1` のみ=外から不可)。起動ログで確認。
- Windows ファイアウォールでポート 4000 が許可されているか(上記)。
- URL のスキーム/ポート(`http://` と `:4000`)とトークンが正しいか。
