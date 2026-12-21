// 広告の設定。公開前に AdMob で作った本番の広告ユニットIDに差し替え、adTesting を false にする
window.APP_CONFIG = {
  version: "0.2.0", // 更新したら数字を上げる（画面の一番下に表示され、更新されたか確認できる）
  admobBannerId: "ca-app-pub-3940256099942544/6300978111", // Google公式のテスト用バナーID
  adTesting: true
};
