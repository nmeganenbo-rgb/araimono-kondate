# 洗い物が少ない献立（Android アプリ）

冷蔵庫の食材を選ぶと、フライパン1つで作れるレシピを「今すぐ作れる／代わりの食材でOK／あと1品で作れる」の3段階で提案するアプリです。

## フォルダの中身

| 場所 | 中身 |
| --- | --- |
| `www/index.html` | アプリの画面の土台 |
| `www/js/data.js` | 食材の一覧・30品のレシピ・代替表・切り方の言葉 |
| `www/js/app.js` | 画面の動きと「作れるかどうか」の判定 |
| `www/js/config.js` | 広告の設定（いまはテスト用ID） |
| `www/css/style.css` | 見た目 |
| `www/img/` | 手順イラスト（96枚） |
| `android/` | Android アプリとしての設定一式 |
| `.github/workflows/android.yml` | GitHub のクラウドでアプリをビルドする設定 |

## レシピを直したいとき

`www/js/data.js` の該当レシピを書き換えるだけで反映されます。

## ビルドのしかた（スマホだけで可能）

1. GitHub にこのフォルダの中身を入れたリポジトリを作る
2. GitHub の「Actions」タブで「Android ビルド」が自動で動く
3. 終わったら、実行結果のページから `test-apk` をダウンロードし、スマホに入れて試す

## Google Play に出す前にやること

1. **署名鍵を作り、GitHub の Secrets に登録する**
   `ANDROID_KEYSTORE_BASE64`（鍵ファイルを base64 にしたもの）、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD` の4つ。登録すると、提出用の `release-aab` も作られる。鍵とパスワードはなくすと二度と更新できないので、安全な場所に保管する。
2. **広告IDを本番用に差し替える**
   - `android/app/src/main/res/values/strings.xml` の `admob_app_id`（AdMob の「アプリID」）
   - `www/js/config.js` の `admobBannerId`（AdMob の「広告ユニットID」）と `adTesting: false`
3. **バージョン番号を上げる**（更新のたび）
   `android/app/build.gradle` の `versionCode` を1つ増やし、`versionName` も変える。
4. **プライバシーポリシーを用意する**（広告を出すアプリは Google Play で必要）

## 音声入力について

食材選択画面のマイクボタンで、話した言葉から食材を選べます（Android アプリでのみ動作。ブラウザの試作版では使えません）。言い方の違いは `www/js/data.js` の `SYNONYMS` で吸収しています。聞き取れない言い方があれば、ここに追加してください。

## これから足す予定の機能

- 「このレシピを報告する」ボタン（公開後）
