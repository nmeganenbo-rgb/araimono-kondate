(function () {
  "use strict";
  var cap = window.Capacitor;
  var plugins = (cap && cap.Plugins) || {};
  var isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  var STORE_KEY = "kondate.selected";
  var view = document.getElementById("view");
  var title = document.getElementById("title");
  var backBtn = document.getElementById("back");
  var bar = document.getElementById("bar");

  var selected = loadSelected();

  // ---- 効果音（音声ファイルを使わず、その場で音を作る） ----
  var SOUND_KEY = "kondate.sound";
  var Sound = {
    ctx: null,
    on: (function () { try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch (e) { return true; } })(),
    tone: function (freq, start, dur, vol, type, endFreq) {
      var c = this.ctx, t = c.currentTime + start;
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t);
      if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    play: function (kind) {
      if (!this.on) return;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) this.ctx = new AC();
        if (this.ctx.state === "suspended") this.ctx.resume();
        if (kind === "check") { this.tone(620, 0, 0.09, 0.18, "sine", 940); }
        else if (kind === "uncheck") { this.tone(560, 0, 0.09, 0.14, "sine", 360); }
        else if (kind === "tap") { this.tone(880, 0, 0.05, 0.10, "triangle"); }
        else if (kind === "search") { this.tone(700, 0, 0.07, 0.12, "sine"); this.tone(1050, 0.06, 0.09, 0.12, "sine"); }
        else if (kind === "success") { this.tone(660, 0, 0.10, 0.14, "sine"); this.tone(880, 0.08, 0.10, 0.14, "sine"); this.tone(1320, 0.16, 0.16, 0.12, "sine"); }
        else if (kind === "error") { this.tone(330, 0, 0.12, 0.12, "triangle"); this.tone(262, 0.1, 0.16, 0.12, "triangle"); }
      } catch (e) { /* 音が出せない環境では何もしない */ }
    },
    toggle: function () {
      this.on = !this.on;
      try { localStorage.setItem(SOUND_KEY, this.on ? "on" : "off"); } catch (e) { /* 保存できなくても切り替える */ }
      renderSoundBtn();
      if (this.on) this.play("check");
    }
  };
  function renderSoundBtn() {
    var b = document.getElementById("sound");
    if (!b) return;
    b.innerHTML = Sound.on
      ? '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    b.setAttribute("aria-label", Sound.on ? "効果音をオフにする" : "効果音をオンにする");
    b.classList.toggle("off", !Sound.on);
  }

  function loadSelected() {
    try { return new Set(JSON.parse(localStorage.getItem(STORE_KEY) || "[]")); } catch (e) { return new Set(); }
  }
  function saveSelected() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(selected))); } catch (e) { /* 保存できない環境では無視 */ }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function img(id, step) { return (window.IMG_SRC ? window.IMG_SRC(id, step) : "img/recipe" + String(id).padStart(2, "0") + "_step" + step + ".svg"); }

  // ---- 判定ロジック ----
  function judge(recipe) {
    var subs = [], missing = [];
    recipe.ing.forEach(function (it) {
      if (selected.has(it.n)) return;
      var alt = (it.alt || []).find(function (a) { return selected.has(a); });
      if (alt) subs.push({ from: it.n, to: alt });
      else missing.push(it.n);
    });
    var level = missing.length === 0 ? (subs.length === 0 ? "ok" : "sub") : (missing.length === 1 ? "need" : "none");
    var used = recipe.ing.length - missing.length;
    return { level: level, subs: subs, missing: missing, used: used };
  }

  // ---- 画面：食材を選ぶ ----
  function renderSelect() {
    title.textContent = "洗い物が少ない献立";
    backBtn.hidden = true;
    var html = '<p class="lead">冷蔵庫にある食材をタップするか、マイクで話してください。調味料は家にある前提です。</p>' +
      '<div class="search-row"><input class="search" id="q" type="search" placeholder="食材をさがす（例：豚肉、たまご）" autocomplete="off">' +
      '<button class="mic" id="mic" aria-label="声で食材を選ぶ"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z" fill="currentColor"/><path d="M18 11a6 6 0 0 1-12 0M12 17v4M8 21h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>' +
      '<div class="voice-msg" id="voiceMsg" hidden></div>';
    window.INGREDIENTS.forEach(function (g) {
      html += '<div class="cat" data-cat>' + esc(g.cat) + '</div><div class="chips">';
      g.items.forEach(function (n) {
        html += '<button class="chip' + (selected.has(n) ? " on" : "") + '" data-ing="' + esc(n) + '">' + esc(n) + "</button>";
      });
      html += "</div>";
    });
    html += '<p class="ver">バージョン ' + esc(window.APP_CONFIG.version) + "</p>";
    html += '<div class="empty" id="noHit" hidden>その食材は一覧にありません。別の言い方で探すか、似た食材を選んでください。</div>';
    view.innerHTML = html;
    view.querySelectorAll(".chip").forEach(function (b) {
      b.addEventListener("click", function () {
        var n = b.getAttribute("data-ing");
        if (selected.has(n)) { selected.delete(n); Sound.play("uncheck"); } else { selected.add(n); Sound.play("check"); }
        b.classList.toggle("on");
        saveSelected(); renderBar();
      });
    });
    document.getElementById("mic").addEventListener("click", startVoice);
    if (listening) setMicState(true);
    var q = document.getElementById("q");
    var searchTimer = null;
    q.addEventListener("keydown", function (e) {
      if (e.key !== "Enter") return;
      clearTimeout(searchTimer);
      // 「豚肉」のように1語で複数の食材に当てはまるときは、追加せずに候補を表示したままにする
      var single = !/[と、,\s]/.test(q.value.trim());
      var cand = searchIngredients(q.value);
      if (single && cand && Object.keys(cand).length > 1) { e.preventDefault(); Sound.play("search"); q.blur(); return; }
      var found = findIngredients(q.value);
      if (!found.length) { Sound.play("search"); return; }
      e.preventDefault();
      addFound(found);
    });
    q.addEventListener("input", function () {
      clearTimeout(searchTimer);
      if (q.value.trim()) searchTimer = setTimeout(function () { Sound.play("search"); }, 350);
      applySearch(q.value);
    });
    renderBar();
  }

  // ---- 食材の検索 ----
  // カタカナをひらがなにそろえ、空白を取り除く
  function norm(t) {
    return String(t || "").trim().toLowerCase().replace(/\s+/g, "")
      .replace(/[\u30a1-\u30f6]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  // 検索語に合う食材の一覧を返す（名前・読みがな・まとめ語・分類名・言い換えのどれかに合えば表示）
  function searchIngredients(query) {
    var v = norm(query);
    if (!v) return null;
    var hits = {};
    var groups = window.SEARCH_GROUPS || {};
    Object.keys(groups).forEach(function (k) {
      if (norm(k) === v) groups[k].forEach(function (n) { hits[n] = true; });
    });
    window.INGREDIENTS.forEach(function (g) {
      var catHit = norm(g.cat) === v;
      g.items.forEach(function (n) {
        var reading = (window.READINGS && window.READINGS[n]) || "";
        if (catHit || norm(n).indexOf(v) >= 0 || reading.split(" ").some(function (r) { return r.indexOf(v) >= 0; })) hits[n] = true;
      });
    });
    var syn = window.SYNONYMS[query.trim()];
    if (syn && !Object.keys(hits).length) hits[syn] = true;
    return hits;
  }
  function applySearch(query) {
    var hits = searchIngredients(query);
    var any = false;
    view.querySelectorAll(".cat").forEach(function (cat) {
      var chips = cat.nextElementSibling, shown = 0;
      chips.querySelectorAll(".chip").forEach(function (b) {
        var ok = !hits || hits[b.getAttribute("data-ing")];
        b.hidden = !ok;
        if (ok) shown++;
      });
      cat.hidden = chips.hidden = shown === 0;
      if (shown) any = true;
    });
    var none = document.getElementById("noHit");
    if (none) none.hidden = any;
  }
  window.searchIngredients = searchIngredients;

  function renderBar() {
    if (location.hash && location.hash !== "#" && location.hash !== "#home") { bar.hidden = true; document.body.classList.remove("has-bar"); return; }
    bar.hidden = false;
    document.body.classList.add("has-bar");
    bar.innerHTML = '<div class="inner"><button class="btn ghost" id="clear">クリア</button>' +
      '<button class="btn primary" id="go"' + (selected.size ? "" : " disabled") + ">レシピを見る（" + selected.size + "品選択中）</button></div>";
    document.getElementById("go").onclick = function () { Sound.play("success"); location.hash = "#list"; };
    document.getElementById("clear").onclick = function () { Sound.play(selected.size ? "uncheck" : "tap"); selected.clear(); saveSelected(); renderSelect(); };
  }

  // ---- 音声入力（Android アプリでのみ動作） ----
  // 話した文から食材名を探す。長い言葉から順に照合し、照合済みの部分は消して二重に拾わない
  function findIngredients(text) {
    var names = {};
    window.INGREDIENTS.forEach(function (g) { g.items.forEach(function (n) { names[n] = n; }); });
    Object.keys(window.SYNONYMS).forEach(function (k) { if (!names[k]) names[k] = window.SYNONYMS[k]; });
    var keys = Object.keys(names).sort(function (a, b) { return b.length - a.length; });
    var rest = text, found = [];
    keys.forEach(function (k) {
      var i = rest.indexOf(k);
      while (i >= 0) {
        if (found.indexOf(names[k]) < 0) found.push(names[k]);
        rest = rest.slice(0, i) + " ".repeat(k.length) + rest.slice(i + k.length);
        i = rest.indexOf(k);
      }
    });
    return found;
  }
  window.findIngredients = findIngredients;

  function showVoiceMsg(text) {
    var el = document.getElementById("voiceMsg");
    if (!el) return;
    el.textContent = text; el.hidden = false;
  }

  function addFound(found) {
    found.forEach(function (n) { selected.add(n); });
    saveSelected();
    renderSelect();
    Sound.play("success");
    showVoiceMsg("追加しました：" + found.join("、"));
  }

  function handleHeard(heard) {
    var found = [];
    heard.some(function (h) { found = findIngredients(h); return found.length > 0; });
    if (!found.length) {
      Sound.play("error");
      showVoiceMsg(heard.length ? "「" + heard[0] + "」から食材が見つかりませんでした。もう一度話すか、タップで選んでください。" : "聞き取れませんでした。もう一度お試しください。");
      return;
    }
    addFound(found);
  }

  // 聞き取り中の状態（キャンセル用）
  var listening = null; // { cancel: function } 聞き取り中のときだけ入る
  function setMicState(on) {
    var m = document.getElementById("mic");
    if (!m) return;
    m.classList.toggle("listening", on);
    m.setAttribute("aria-label", on ? "音声入力をやめる" : "声で食材を選ぶ");
    m.innerHTML = on
      ? '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z" fill="currentColor"/><path d="M18 11a6 6 0 0 1-12 0M12 17v4M8 21h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function finishListening() { listening = null; setMicState(false); }
  function cancelListening(silent) {
    if (!listening) return;
    var l = listening;
    finishListening();
    l.cancelled = true;
    try { l.cancel(); } catch (e) { /* すでに止まっていれば何もしない */ }
    if (!silent) { Sound.play("uncheck"); showVoiceMsg("音声入力をキャンセルしました。"); }
  }

  // ブラウザ版（iPhone のホーム画面アプリなど）の音声認識
  function startWebVoice() {
    var W = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!W) {
      showVoiceMsg("この画面では音声認識が使えません。検索欄でキーボードのマイクを使い「豚こまと玉ねぎ」のように話して、改行キーを押しても追加できます。");
      return;
    }
    var rec;
    try { rec = new W(); } catch (e) { showVoiceMsg("音声認識を開始できませんでした。"); return; }
    rec.lang = "ja-JP"; rec.interimResults = false; rec.maxAlternatives = 3;
    var state = { cancelled: false, got: false, cancel: function () { rec.abort(); } };
    listening = state;
    setMicState(true);
    // 話し始めないまま待ち続けないよう、10秒で自動的に止める
    var timer = setTimeout(function () { if (listening === state) { try { rec.stop(); } catch (e) { /* 何もしない */ } } }, 10000);
    showVoiceMsg("聞き取っています…冷蔵庫にある食材を話してください。やめるときは × を押します。");
    rec.onresult = function (ev) {
      if (state.cancelled) return;
      state.got = true;
      var alts = ev.results[0] ? Array.prototype.map.call(ev.results[0], function (a) { return a.transcript; }) : [];
      finishListening();
      handleHeard(alts);
    };
    rec.onerror = function (ev) {
      if (state.cancelled || ev.error === "aborted") return;
      state.got = true;
      finishListening();
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") showVoiceMsg("マイクの使用が許可されていません。設定アプリからSafariのマイクを許可すると使えます。検索欄でキーボードのマイクを使う方法もあります。");
      else if (ev.error === "no-speech") showVoiceMsg("声が聞こえませんでした。もう一度マイクを押して話してください。");
      else showVoiceMsg("聞き取れませんでした。もう一度お試しください。");
    };
    rec.onend = function () {
      clearTimeout(timer);
      if (listening === state) finishListening();
      if (!state.got && !state.cancelled) showVoiceMsg("声が聞こえませんでした。もう一度マイクを押して話してください。");
    };
    try { rec.start(); } catch (e) { finishListening(); showVoiceMsg("音声認識を開始できませんでした。"); }
  }

  function startVoice() {
    // 聞き取り中にもう一度押したらキャンセル
    if (listening) { cancelListening(false); return; }
    Sound.play("tap");
    var SR = plugins.SpeechRecognition;
    if (!isNative || !SR) { startWebVoice(); return; }
    var state = { cancelled: false, cancel: function () { SR.stop(); } };
    listening = state;
    setMicState(true);
    SR.available().then(function (r) {
      if (!r.available) throw new Error("unavailable");
      return SR.checkPermissions();
    }).then(function (p) {
      return p.speechRecognition === "granted" ? p : SR.requestPermissions();
    }).then(function (p) {
      if (p.speechRecognition !== "granted") throw new Error("denied");
      if (state.cancelled) throw new Error("cancelled");
      return SR.start({ language: "ja-JP", maxResults: 3, prompt: "冷蔵庫にある食材を話してください", popup: true, partialResults: false });
    }).then(function (res) {
      if (state.cancelled) return;
      finishListening();
      handleHeard((res && res.matches) || []);
    }).catch(function (e) {
      if (state.cancelled) return;
      finishListening();
      var m = String(e && e.message || "");
      if (m === "denied") showVoiceMsg("マイクの使用が許可されていません。端末の設定から許可すると使えます。");
      else if (m === "unavailable") showVoiceMsg("この端末では音声入力が使えません。タップで選んでください。");
      // 音声入力の画面を閉じた（キャンセルした）場合も、話さずに終わった場合もここに来るので、責める言い方にしない
      else showVoiceMsg("音声入力を終了しました。使うときはもう一度マイクを押してください。");
    });
  }

  // ---- 画面：レシピ一覧 ----
  function renderList() {
    title.textContent = "作れるレシピ";
    backBtn.hidden = false;
    var groups = { ok: [], sub: [], need: [] };
    window.RECIPES.forEach(function (r) {
      var j = judge(r);
      if (groups[j.level]) groups[j.level].push({ r: r, j: j });
    });
    Object.keys(groups).forEach(function (k) { groups[k].sort(function (a, b) { return b.j.used - a.j.used; }); });
    var html = "";
    html += section("ok", "今すぐ作れる", groups.ok, function (x) { return "食材はそろっています"; });
    html += section("sub", "代わりの食材でOK", groups.sub, function (x) {
      return x.j.subs.map(function (s) { return esc(s.from) + "の代わりに<b>" + esc(s.to) + "</b>"; }).join("、");
    });
    html += section("need", "あと1品で作れる", groups.need, function (x) {
      return '買い足す：<span class="need-item">' + esc(x.j.missing[0]) + "</span>";
    });
    if (!groups.ok.length && !groups.sub.length && !groups.need.length) {
      html = '<div class="empty">選んだ食材で作れるレシピが見つかりませんでした。食材を増やしてみてください。</div>';
    }
    view.innerHTML = html;
    view.querySelectorAll(".card").forEach(function (c) {
      c.addEventListener("click", function () { Sound.play("tap"); location.hash = "#recipe-" + c.getAttribute("data-id"); });
    });
  }
  function section(level, label, items, noteFn) {
    if (!items.length) return "";
    var s = '<div class="section-title"><span class="badge ' + level + '">' + label + '</span><span class="count">' + items.length + "品</span></div>";
    items.forEach(function (x) {
      s += '<button class="card" data-id="' + x.r.id + '"><img src="' + img(x.r.id, x.r.steps.length) + '" alt="">' +
        '<div><div class="name">' + esc(x.r.name) + '</div><div class="note">' + noteFn(x) + "</div></div></button>";
    });
    return s;
  }

  // ---- 画面：作り方 ----
  function linkCuts(text) {
    var used = {};
    var re = new RegExp(window.CUT_TERMS.map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|"), "g");
    var out = "", last = 0, m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(last, m.index));
      if (used[m[0]]) out += esc(m[0]);
      else { out += '<a class="cut" href="' + searchUrl(m[0] + " 切り方") + '" target="_blank" rel="noopener">' + esc(m[0]) + "</a>"; used[m[0]] = true; }
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  function renderRecipe(id) {
    var r = window.RECIPES.find(function (x) { return x.id === id; });
    if (!r) { location.hash = ""; renderSelect(); return; }
    title.textContent = r.name;
    backBtn.hidden = false;
    var j = judge(r);
    var html = '<span class="tools">' + esc(r.tools) + "</span>";
    if (j.subs.length) {
      html += '<div class="callout">' + j.subs.map(function (s) { return esc(s.from) + "の代わりに<b>" + esc(s.to) + "</b>を使えます"; }).join("<br>") + "</div>";
    }
    if (j.missing.length) {
      html += '<div class="callout need">足りない食材：' + j.missing.map(esc).join("、") + "</div>";
    }
    html += '<div class="box"><h3>材料（2人分）</h3><div class="mat">' + esc(r.mat) + "</div></div>";
    r.steps.forEach(function (st, i) {
      html += '<div class="step"><img src="' + img(r.id, i + 1) + '" alt="手順' + (i + 1) + 'のイラスト"><div class="txt"><span class="num">' + (i + 1) + "</span>" + linkCuts(st) + "</div></div>";
    });
    html += '<div class="box"><h3>調味料がないときは</h3><table class="subs">' +
      window.SEASONING_SUBS.map(function (p) { return "<tr><td>" + esc(p[0]) + "</td><td>→ " + esc(p[1]) + "</td></tr>"; }).join("") + "</table></div>";
    html += '<p class="disclaimer">分量や加熱時間は目安です。肉や魚は中まで火が通ったことを確認してください。下線のある切り方はタップすると検索できます。</p>';
    view.innerHTML = html;
    view.querySelectorAll(".cut").forEach(function (c) {
      c.addEventListener("click", function (e) {
        Sound.play("search");
        if (isNative && plugins.Browser) { e.preventDefault(); plugins.Browser.open({ url: c.href }); }
      });
    });
    window.scrollTo(0, 0);
  }

  // ---- 切り方の検索（アプリではカスタムタブ、ブラウザでは新しいタブ） ----
  function searchUrl(q) { return "https://www.google.com/search?q=" + encodeURIComponent(q); }

  // ---- 画面の切り替え ----
  function route() {
    cancelListening(true);
    var h = location.hash || "";
    var m = h.match(/^#recipe-(\d+)$/);
    if (m) renderRecipe(Number(m[1]));
    else if (h === "#list") renderList();
    else renderSelect();
    renderBar();
    window.scrollTo(0, 0);
  }
  backBtn.addEventListener("click", function () { Sound.play("tap"); history.back(); });
  document.getElementById("sound").addEventListener("click", function () { Sound.toggle(); });
  renderSoundBtn();
  window.addEventListener("hashchange", route);

  // Android の戻るボタン
  if (isNative && plugins.App) {
    plugins.App.addListener("backButton", function () {
      if (location.hash && location.hash !== "#" && location.hash !== "#home") history.back(); else plugins.App.exitApp();
    });
  }

  // ---- 広告（AdMob）。いまはGoogle公式のテスト用IDを使用 ----
  var ad = document.getElementById("ad");
  if (isNative && plugins.AdMob) {
    ad.textContent = ""; ad.classList.add("native");
    plugins.AdMob.initialize({}).then(function () {
      return plugins.AdMob.showBanner({
        adId: window.APP_CONFIG.admobBannerId,
        adSize: "ADAPTIVE_BANNER", position: "BOTTOM_CENTER", margin: 0, isTesting: window.APP_CONFIG.adTesting
      });
    }).catch(function () { /* 広告が出なくてもアプリは使えるようにする */ });
  }

  // ---- 初回の使い方ガイド ----
  var TUTORIAL_KEY = "kondate.tutorialDone";
  var TUTORIAL = [
    { img: "img/recipe01_step1.svg", title: "冷蔵庫の食材を選ぶ",
      text: "家にある食材をタップして選びます。マイクボタンを押して「豚こまと玉ねぎと卵」のように話しても選べます。調味料は選ばなくて大丈夫です。" },
    { mock: true, title: "作れるレシピが3段階で出る",
      text: "そろっている食材で作れるもの、代わりの食材で作れるもの、あと1品買えば作れるものに分けて表示します。" },
    { img: "img/recipe18_step3.svg", title: "フライパン1つで作れる",
      text: "どのレシピも洗い物が少なくなるように作っています。手順ごとのイラストつきで、下線のある切り方はタップすると調べられます。" }
  ];
  function tutorialDone() { try { return localStorage.getItem(TUTORIAL_KEY) === "1"; } catch (e) { return false; } }
  function showTutorial() {
    var old = document.getElementById("tutorial");
    if (old) old.remove();
    var el = document.createElement("div");
    el.id = "tutorial"; el.className = "tutorial"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "使い方");
    var slides = TUTORIAL.map(function (t, i) {
      var pic = t.mock
        ? '<div class="tut-mock"><span class="badge ok">今すぐ作れる</span><span class="badge sub">代わりの食材でOK</span><span class="badge need">あと1品で作れる</span></div>'
        : '<img src="' + (window.IMG_PATH ? window.IMG_PATH(t.img) : t.img) + '" alt="">';
      return '<section class="tut-slide"><div class="tut-pic">' + pic + '</div><div class="tut-step">' + (i + 1) + " / " + TUTORIAL.length +
        '</div><h2>' + esc(t.title) + "</h2><p>" + esc(t.text) + "</p></section>";
    }).join("");
    var dots = TUTORIAL.map(function (_, i) { return '<span class="dot' + (i === 0 ? " on" : "") + '"></span>'; }).join("");
    el.innerHTML = '<div class="tut-card"><button class="tut-skip" id="tutSkip">スキップ</button><div class="tut-track" id="tutTrack">' + slides +
      '</div><div class="tut-dots">' + dots + '</div><button class="btn primary tut-next" id="tutNext">次へ</button></div>';
    document.body.appendChild(el);
    var track = document.getElementById("tutTrack"), next = document.getElementById("tutNext");
    var idx = 0;
    function update() {
      idx = Math.round(track.scrollLeft / track.clientWidth);
      el.querySelectorAll(".dot").forEach(function (d, i) { d.classList.toggle("on", i === idx); });
      next.textContent = idx >= TUTORIAL.length - 1 ? "はじめる" : "次へ";
    }
    function close() {
      try { localStorage.setItem(TUTORIAL_KEY, "1"); } catch (e) { /* 保存できなくても閉じる */ }
      el.remove();
    }
    track.addEventListener("scroll", function () { window.requestAnimationFrame(update); });
    next.addEventListener("click", function () {
      if (idx >= TUTORIAL.length - 1) { Sound.play("success"); close(); return; }
      Sound.play("tap");
      track.scrollTo({ left: (idx + 1) * track.clientWidth, behavior: "smooth" });
    });
    document.getElementById("tutSkip").addEventListener("click", function () { Sound.play("tap"); close(); });
  }
  document.getElementById("help").addEventListener("click", function () { Sound.play("tap"); showTutorial(); });

  if (!isNative && "serviceWorker" in navigator && location.protocol === "https:") {
    try {
      // 新しい版が入ったら、その場で1回だけ読み込み直して最新にする
      var hadController = !!navigator.serviceWorker.controller, reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!hadController || reloaded) return;
        reloaded = true;
        location.reload();
      });
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (reg) {
        // アプリに戻ってきたときにも新しい版がないか確認する
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") reg.update().catch(function () {}); });
      }).catch(function () {});
    } catch (e) { /* 使えない環境では何もしない */ }
  }

  route();
  if (!tutorialDone()) showTutorial();
})();
