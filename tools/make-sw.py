"""www/ の中身を変えたら実行して、オフライン用の sw.js を作り直す。 python3 tools/make-sw.py"""
import glob, os, hashlib
os.chdir(os.path.join(os.path.dirname(__file__), "..", "www"))
files = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css', 'js/config.js', 'js/data.js', 'js/app.js',
         'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'] + sorted(glob.glob('img/*.svg'))
h = hashlib.sha1(b''.join(open(f, 'rb').read() for f in files if f != './')).hexdigest()[:8]
lst = ',\n  '.join('"%s"' % f for f in files)
open('sw.js', 'w').write(f'''// オフラインでも開けるようにするための仕組み（ホーム画面アプリ版用）
// 中身を更新したら tools/make-sw.py を実行して作り直す（版番号が変わり、iPhone側も更新される）
const VERSION = "kondate-{h}";
const FILES = [
  {lst}
];
self.addEventListener("install", (e) => {{
  // cache: "reload" で、ブラウザに残っている古いファイルではなく必ず最新を取りにいく
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, {{ cache: "reload" }})))).then(() => self.skipWaiting()));
}});
self.addEventListener("activate", (e) => {{
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
}});
self.addEventListener("fetch", (e) => {{
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((hit) => hit || fetch(e.request)));
}});
''')
print("sw.js:", h, len(files), "files")
