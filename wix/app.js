/* Player Lab Community — Wix HTML埋め込みの中で動く画面
 *
 * この画面はデータを持たない。必要なものは全部、外側のWixページのコード
 * (velo/pages/community.js)に postMessage で頼み、ページのコードが
 * バックエンド(velo/backend)を呼んで結果を返す。
 * ログイン中の人の判定や権限のチェックは、すべてバックエンドが行う。
 */
(function () {
  'use strict';

  var PARTS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo', 'Sax'];
  var CORE_PARTS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo'];
  var INSTRUMENTS = ['ドラム', 'ベース', 'ギター', 'キーボード', 'ボーカル', 'サックス', 'その他'];
  var LEVELS = ['はじめて', '1年未満', '1〜3年', '3年以上', '講師'];
  var GENRES = ['ロック', 'ジャズ', 'ファンク', 'フュージョン', 'メタル', 'J-POP', 'R&B・ソウル', 'ラテン', 'パンク', 'その他'];
  var REASONS = ['荒らし・迷惑行為', '規約違反', 'なりすまし', '本人の希望', 'その他'];
  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  var TARGET = window.PLC_ORIGIN || '*';

  /* ---------- ページのコードとのやり取り ---------- */
  var waiting = {}, seq = 0;
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      waiting[id] = { resolve: resolve, reject: reject };
      window.parent.postMessage({ plc: 1, id: id, fn: fn, args: args }, TARGET);
      setTimeout(function () {
        if (waiting[id]) { delete waiting[id]; reject(new Error('サイトから応答がありません。ページを開き直してください')); }
      }, fn === 'login' ? 600000 : 30000);
    });
  }
  window.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || m.plc !== 1 || !waiting[m.id]) return;
    var w = waiting[m.id]; delete waiting[m.id];
    if (m.ok) w.resolve(m.data); else w.reject(new Error(m.error || 'エラーが起きました'));
  });

  /* ---------- 小さな道具 ---------- */
  var S = { env: null, me: null, presets: null, skipQuery: false };
  var app = document.getElementById('plc-app');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, root) { return (root || app).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || app).querySelectorAll(sel)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) {
    if (!d) return '';
    d = new Date(d);
    return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WEEK[d.getDay()] + ') ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function initial(name) { return esc((name || '?').trim().charAt(0) || '?'); }
  function avatar(p, cls) {
    return '<span class="avatar ' + (cls || '') + '">' + (p && p.photo ? '<img alt="" src="' + esc(p.photo) + '">' : initial(p && p.nickname)) + '</span>';
  }
  function toast(text) {
    $$('.toast', document.body).forEach(function (x) { x.remove(); });
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = text;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }
  function errMsg(e) { return (e && e.message) || String(e); }
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  function link(path) { return S.env.baseUrl + path; }

  // 2回押すと実行するボタン
  function twoTap(btn, label, run) {
    var armed = false, timer;
    btn.addEventListener('click', function () {
      if (!armed) {
        armed = true; btn.classList.add('armed'); btn.dataset.label = btn.textContent; btn.textContent = label || 'もう一度押すと実行';
        timer = setTimeout(function () { armed = false; btn.classList.remove('armed'); btn.textContent = btn.dataset.label; }, 4000);
        return;
      }
      clearTimeout(timer); btn.disabled = true; run();
    });
  }

  // value に日時を渡すと、その日時が入った状態で出す(編集用)
  function whenFields(prefix, value) {
    var d = value ? new Date(value) : null;
    var selH = d ? d.getHours() : 19, selM = d ? pad(d.getMinutes()) : '00';
    var hours = '', mins = '', minList = ['00', '15', '30', '45'];
    for (var h = (d && d.getHours() < 6 ? 0 : 6); h <= 23; h++) hours += '<option' + (h === selH ? ' selected' : '') + '>' + pad(h) + '</option>';
    if (minList.indexOf(selM) < 0) minList.push(selM);
    minList.sort().forEach(function (m) { mins += '<option' + (m === selM ? ' selected' : '') + '>' + m + '</option>'; });
    var dateVal = d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : '';
    return '<div class="when when-dt">' +
      '<label class="field"><span>日付</span><input type="date" id="' + prefix + 'Date" value="' + dateVal + '"></label>' +
      '<label class="field"><span>時</span><select id="' + prefix + 'Hour">' + hours + '</select></label>' +
      '<label class="field"><span>分</span><select id="' + prefix + 'Min">' + mins + '</select></label></div>';
  }
  function readWhen(prefix) {
    var d = $('#' + prefix + 'Date').value;
    if (!d) return null;
    return new Date(d + 'T' + $('#' + prefix + 'Hour').value + ':' + $('#' + prefix + 'Min').value + ':00').toISOString();
  }

  /* ---------- 枠(ヘッダー・中身・ナビ) ---------- */
  var ICONS = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'
  };
  function icon(name) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>'; }

  function frame(body, active) {
    var me = S.me, withNav = me && me.status === 'active' && me.profileDone;
    var nav = '';
    if (withNav) {
      var items = [['#/home', 'home', 'ホーム'], ['#/new', 'plus', '立ち上げる'], ['#/profile', 'user', 'プロフィール']];
      if (me.role === 'admin') items.push(['#/admin', 'shield', '管理']);
      nav = '<nav class="nav" aria-label="メニュー"><div class="nav-in">' + items.map(function (it) {
        return '<a href="' + it[0] + '"' + (active === it[1] ? ' class="on" aria-current="page"' : '') + '>' + icon(it[1]) + it[2] + '</a>';
      }).join('') + '</div></nav>';
    }
    app.innerHTML = '<div class="shell">' +
      '<header class="top"><div class="top-in"><div class="brand"><span class="brand-dot"></span>Player Lab Community</div>' +
      (me && me.nickname ? '<div class="who">' + avatar(me) + esc(me.nickname) + '</div>' : '') + '</div></header>' +
      '<main class="main"><div class="page">' + body + '</div></main>' + nav + '</div>';
    $('.main').scrollTop = 0;
  }
  function loading(text) { frame('<div class="loading">' + esc(text || '読み込み中…') + '</div>'); }
  function fail(e) {
    frame('<div class="card"><h2>うまく読み込めませんでした</h2><p class="small muted">' + esc(errMsg(e)) + '</p><button class="btn" id="retry">もう一度読み込む</button></div>');
    $('#retry').onclick = boot;
  }

  /* ---------- 起動と画面の振り分け ---------- */
  function boot() {
    loading();
    call('init').then(function (env) {
      S.env = env; S.env.query = env.query || {};
      if (!env.loggedIn) { S.me = null; return route(); }
      return call('getMyCommunityStatus').then(function (me) { S.me = me; route(); });
    }).catch(fail);
  }

  function route() {
    stopPolling();
    // 2回目以降の画面切り替えでは、Wixのページを埋め込みの上端までスクロールする
    // (スマホでは下のナビを押したあと、画面の途中から始まってしまうため)
    if (S.routed) call('scrollToApp').catch(function () {});
    S.routed = true;
    var q = S.skipQuery ? {} : S.env.query;
    if (!S.env.loggedIn) return q.join ? viewInvite(q.join) : viewWelcome(!!q.apply);
    var me = S.me;
    if (q.join) return viewInvite(q.join);
    if (me.status === 'removed') return frame('<div class="card"><h2>このアカウントは参加できません</h2><p class="small muted">心当たりがない場合は、スクールまでお問い合わせください。</p></div>');
    if (me.status === 'pending') return viewPending();
    if (me.status === 'none') return viewApply();
    if (!me.profileDone) return viewProfile(true);
    // メールのリンクなどから ?event=〇〇 / ?room=〇〇 で開いたときは、その画面へ
    if (!S.skipQuery && (q.event || q.room)) {
      S.skipQuery = true;
      location.hash = q.event ? '#/event/' + q.event : '#/room/' + q.room;
      return;
    }

    var h = (location.hash || '#/home').slice(2).split('/');
    if (h[0] === 'new') return viewNew();
    if (h[0] === 'room' && h[1]) return viewRoom(h[1]);
    if (h[0] === 'member' && h[1]) return viewMember(h[1]);
    if (h[0] === 'event' && h[1]) return viewEvent(h[1]);
    if (h[0] === 'editevent' && h[1]) return viewEditEvent(h[1]);
    if (h[0] === 'add' && h[1]) return viewAddEvent(h[1]);
    if (h[0] === 'profile') return viewProfile(false);
    if (h[0] === 'admin' && me.role === 'admin') return viewAdmin(h[1] || 'pending');
    return viewHome();
  }
  window.addEventListener('hashchange', function () { if (S.env) route(); });

  function doLogin(mode) {
    call('login', mode).then(boot).catch(function () { /* 閉じた場合は何もしない */ });
  }

  /* ---------- ログイン前 ---------- */
  function viewWelcome(fromVenue) {
    frame('<section class="hero"><h1>Player Lab Community</h1>' +
      '<p>地元のプレイヤーが集まって、セッション・バンド・ライブを一緒に企画するコミュニティです。Drum Lab. のアカウントでそのまま使えます。</p></section>' +
      (fromVenue ? '<div class="card"><h2>会場のQRから来た方へ</h2><p class="small">アカウントを作ったあと、参加を申し込めます。管理者が確認したら使えるようになります。</p></div>' : '') +
      '<div class="stack"><button class="btn btn-accent btn-block" id="signup">アカウントを作る</button>' +
      '<button class="btn btn-block" id="login">ログイン</button></div>');
    $('#signup').onclick = function () { doLogin('signup'); };
    $('#login').onclick = function () { doLogin('login'); };
  }

  /* ---------- 招待リンク ---------- */
  function viewInvite(code) {
    loading();
    call('getInvite', code).then(function (inv) {
      if (!inv.valid) {
        frame('<div class="card"><h2>この招待リンクは使えません</h2><p class="small muted">期限(7日)が切れているか、ルームが削除されています。誘ってくれた人に、新しいリンクを頼んでください。</p><button class="btn" id="next">コミュニティを開く</button></div>');
        $('#next').onclick = function () { S.skipQuery = true; route(); };
        return;
      }
      var loggedIn = S.env.loggedIn;
      frame('<section class="hero"><p>招待されています</p><h1>' + esc(inv.roomName) + '</h1>' +
        '<p>参加すると、このプロジェクトのチャットと出欠に入れます。Player Lab Community にもそのまま参加できます。</p></section>' +
        (loggedIn
          ? '<button class="btn btn-accent btn-block" id="join">参加する</button><p class="msg" id="msg"></p>'
          : '<div class="stack"><button class="btn btn-accent btn-block" id="signup">アカウントを作って参加</button><button class="btn btn-block" id="login">ログインして参加</button></div>'));
      if (!loggedIn) {
        $('#signup').onclick = function () { doLogin('signup'); };
        $('#login').onclick = function () { doLogin('login'); };
        return;
      }
      $('#join').onclick = function () {
        this.disabled = true;
        call('joinWithInvite', code).then(function (r) {
          if (!r.ok) { $('#msg').textContent = r.reason; $('#join').disabled = false; return; }
          S.skipQuery = true;
          return call('getMyCommunityStatus').then(function (me) {
            S.me = me; toast('参加しました');
            if (!me.profileDone) { S.afterSetupRoom = r.roomId; return viewProfile(true); }
            go('#/room/' + r.roomId);
          });
        }).catch(function (e) { $('#msg').textContent = errMsg(e); $('#join').disabled = false; });
      };
    }).catch(fail);
  }

  /* ---------- 申し込み(会場QRなど) ---------- */
  function viewApply() {
    frame('<section class="hero"><h1>コミュニティに参加する</h1><p>申し込むと、管理者が確認してから使えるようになります。メンバーから招待リンクをもらった場合は、そのリンクから入ると確認なしで参加できます。</p></section>' +
      '<div class="card stack">' +
      '<label class="field"><span>メインの楽器</span><select id="inst">' + INSTRUMENTS.map(function (i) { return '<option>' + i + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>ひとこと(任意)</span><textarea id="note" placeholder="例:12月のセッション会で知りました"></textarea></label>' +
      '<button class="btn btn-accent" id="apply">申し込む</button><p class="msg" id="msg"></p></div>');
    $('#apply').onclick = function () {
      this.disabled = true;
      call('applyToCommunity', $('#inst').value, $('#note').value).then(function (r) {
        if (!r.ok) { $('#msg').textContent = r.reason; $('#apply').disabled = false; return; }
        S.me.status = r.status; route();
      }).catch(function (e) { $('#msg').textContent = errMsg(e); $('#apply').disabled = false; });
    };
  }
  function viewPending() {
    frame('<div class="card"><span class="tag tag-warn">承認待ち</span><h2>申し込みを受け付けました</h2><p class="small">管理者が確認したら使えるようになります。しばらくしてから、もう一度開いてください。</p><button class="btn" id="reload">状態を確認する</button></div>');
    $('#reload').onclick = boot;
  }

  /* ---------- ホーム ---------- */
  function viewHome() {
    loading();
    call('listMyRooms').then(function (r) {
      var me = S.me;
      frame('<div class="row" style="justify-content:space-between"><h1>こんにちは、' + esc(me.nickname || '') + 'さん</h1>' +
        '<a class="btn btn-accent" href="#/new">＋ 新しく立ち上げる</a></div>' +
        (r.invites && r.invites.length ? '<div class="sec-head"><h2>届いている招待</h2><span class="small muted">' + r.invites.length + '件</span></div>' +
          r.invites.map(function (v) {
            return '<article class="card invite-card"><div class="row"><span class="tag">招待</span><span class="tag tag-gray">' + esc(v.presetName) + '</span><span class="xsmall muted">' + v.memberCount + '人</span></div>' +
              '<h3>' + esc(v.name) + '</h3>' +
              '<p class="small">' + (v.invitedBy ? esc(v.invitedBy) + 'さんから誘われています。' : '誘われています。') + '参加しますか?</p>' +
              (v.nextStart ? '<p class="small muted">次の予定:' + esc(fmt(v.nextStart)) + (v.nextPlace ? ' ・ ' + esc(v.nextPlace) : '') + '</p>' : '') +
              '<div class="actions"><button class="btn btn-sm btn-accent" data-accept="' + esc(v._id) + '">参加する</button><button class="btn btn-sm" data-decline="' + esc(v._id) + '">今回は見送る</button></div></article>';
          }).join('') : '') +
        (r.main ? '<div class="sec-head"><h2>全体ルーム</h2><span class="small muted">コミュニティの全員が入っています</span></div>' + card(r.main) : '') +
        '<div class="sec-head"><h2>自分が立ち上げたプロジェクト</h2><span class="small muted">' + r.owned.length + '件</span></div>' +
        (r.owned.length ? r.owned.map(card).join('') : '<div class="empty">まだありません。「＋ 新しく立ち上げる」から始められます。</div>') +
        '<div class="sec-head"><h2>進行中のプロジェクト</h2><span class="small muted">' + r.joined.length + '件</span></div>' +
        (r.joined.length ? r.joined.map(card).join('') : '<div class="empty">仲間に誘われると、ここに並びます。</div>') +
        (r.open && r.open.length ? '<div class="sec-head"><h2>参加できるプロジェクト</h2><span class="small muted">コミュニティ全員に公開中</span></div><div class="card">' +
          r.open.map(function (o) {
            return '<div class="list-row"><div class="grow"><b>' + esc(o.name) + '</b> <span class="tag tag-gray">' + esc(o.presetName) + '</span> <span class="xsmall muted">' + o.memberCount + '人</span></div>' +
              '<button class="btn btn-sm btn-accent" data-join="' + esc(o._id) + '">参加する</button></div>';
          }).join('') + '</div>' : ''), 'home');
      $$('[data-accept]').forEach(function (b) {
        b.onclick = function () { b.disabled = true; call('respondToInvite', b.dataset.accept, true).then(function (x) { if (!x.ok) { toast(x.reason); return viewHome(); } toast('参加しました'); go('#/room/' + x.roomId); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; }); };
      });
      $$('[data-decline]').forEach(function (b) {
        twoTap(b, 'もう一度押すと見送り', function () { call('respondToInvite', b.dataset.decline, false).then(function () { toast('見送りました'); viewHome(); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; }); });
      });
      $$('[data-join]').forEach(function (b) {
        b.onclick = function () { b.disabled = true; call('joinPublicRoom', b.dataset.join).then(function (x) { toast('参加しました'); go('#/room/' + x.roomId); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; }); };
      });
      bindCards(r.owned.concat(r.joined, r.main ? [r.main] : []));
    }).catch(fail);
  }
  function card(c) {
    var status = '';
    if (c.nextEventId) {
      status = c.myRsvp ? '<span class="tag tag-good">あなた:' + esc(c.myRsvp) + '</span>' : '<span class="tag tag-warn">出欠 未回答</span>';
      if (c.waiting) status += ' <span class="small muted">未回答 ' + c.waiting + '人</span>';
    }
    var canAdd = !c.isMain || c.owned || S.me.role === 'admin';
    return '<article class="card pcard' + (c.isMain ? ' main-room' : '') + '" data-id="' + esc(c._id) + '">' +
      '<div class="row">' + (c.isMain ? '<span class="tag">全体ルーム</span>' : '') + '<span class="tag tag-gray">' + esc(c.presetName) + '</span><span class="xsmall muted">' + c.memberCount + '人</span></div>' +
      '<h3>' + esc(c.name) + '</h3>' +
      '<p class="next">' + (c.nextEventId ? '次の予定:' + esc(fmt(c.nextStart)) + (c.nextPlace ? ' ・ ' + esc(c.nextPlace) : '') : '<span class="muted">予定はまだありません</span>') + '</p>' +
      (status ? '<div class="row">' + status + '</div>' : '') +
      (c.missing && c.missing.length ? '<p class="missing">' + c.missing.map(esc).join('・') + ' 募集中</p>' : '') +
      (c.lastMessage ? '<p class="small muted last-msg">' + esc(c.lastMessage.name) + ':' + esc(c.lastMessage.text) + '</p>' : '') +
      '<div class="actions">' +
      '<button class="btn btn-sm btn-dark" data-act="chat">チャット' + (c.unread ? '<span class="badge">' + (c.unread > 99 ? '99+' : c.unread) + '</span>' : '') + '</button>' +
      (c.nextEventId ? '<a class="btn btn-sm" href="#/event/' + esc(c.nextEventId) + '">出欠</a>' : '') +
      (canAdd ? '<a class="btn btn-sm" href="#/add/' + esc(c._id) + '">＋ 予定</a>' : '') +
      '<button class="btn btn-sm" data-act="invite">仲間に誘う</button>' +
      (c.owned ? '<button class="btn btn-sm btn-danger" data-act="delete">削除</button>' : '') +
      '</div></article>';
  }
  function bindCards(cards) {
    var byId = {}; cards.forEach(function (c) { byId[c._id] = c; });
    $$('.pcard').forEach(function (el) {
      var c = byId[el.dataset.id];
      $$('[data-act]', el).forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.act === 'chat') go('#/room/' + c._id);
          if (b.dataset.act === 'invite') inviteModal(c);
          if (b.dataset.act === 'delete') deleteRoomModal(c);
        };
      });
    });
  }

  function modal(html) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg);
    var close = bg.querySelector('[data-close]'); if (close) close.onclick = function () { bg.remove(); };
    // 小窓は埋め込みの上端に出すので、Wixのページもそこまでスクロールする
    call('scrollToApp').catch(function () {});
    return bg;
  }
  function inviteModal(c) {
    var m = modal('<h2>仲間に誘う</h2><p class="small muted">「' + esc(c.name) + '」</p>' +
      (c.isMain ? '' : '<section class="stack"><h3>コミュニティのメンバーから</h3><p class="small muted">選んだ人のホームに招待が届きます。本人が「参加する」を押すと、このルームに入ります。</p>' +
        '<div id="picker"></div><button class="btn btn-accent" id="addPicked">選んだ人に招待を送る</button></section><hr>') +
      '<section class="stack"><h3>' + (c.isMain ? '招待リンク' : 'コミュニティの外の人を招待') + '</h3>' +
      '<p class="small">招待リンクを LINE などで送ってください。リンクから入った人は、確認なしで参加できます(7日間有効)。</p>' +
      '<div class="loading">リンクを作っています…</div></section><button class="btn" data-close>閉じる</button>');
    if (!c.isMain) {
      call('listRoomMembers', c._id).then(function (list) {
        var picked = memberPicker(m.querySelector('#picker'), list.map(function (p) { return p.memberId; }));
        m.querySelector('#addPicked').onclick = function () {
          var ids = picked(), btn = this;
          if (!ids.length) { toast('誘う人を選んでください'); return; }
          btn.disabled = true;
          call('inviteMembersToRoom', c._id, ids).then(function (r) {
            toast(r.invited + '人に招待を送りました'); m.remove(); route();
          }).catch(function (e) { toast(errMsg(e)); btn.disabled = false; });
        };
      }).catch(function (e) { m.querySelector('#picker').textContent = errMsg(e); });
    }
    call('createInviteLink', c._id).then(function (r) {
      var url = link('/community?join=' + r.code);
      m.querySelector('.loading').outerHTML =
        '<button class="btn btn-accent" id="copyLink">招待文をコピー</button>' +
        '<p class="small muted">コピーしたら、LINE などに貼り付けて送るだけです。コピーされる内容:</p>' +
        '<p class="invite-text" id="inviteText" data-url="' + esc(url) + '">' + esc(inviteMessage(c.name, url)) + '</p>' +
        (window.qrSvg ? '<p class="small muted">目の前にいる人には、このQRコードを読み取ってもらってもOKです。</p><div class="qr">' + window.qrSvg(url, '招待リンクのQRコード') + '</div>' : '');
      m.querySelector('#copyLink').onclick = function () {
        var btn = this;
        copyText(inviteMessage(c.name, url)).then(function () {
          btn.textContent = 'コピーしました'; toast('招待文をコピーしました');
          setTimeout(function () { btn.textContent = '招待文をコピー'; }, 2500);
        });
      };
    }).catch(function (e) { m.querySelector('.loading').textContent = errMsg(e); });
  }
  function inviteMessage(name, url) {
    return '「' + name + '」に招待します。下のリンクから参加してください(7日間有効)。\n' + url;
  }
  // 文字をクリップボードにコピーする。埋め込みの中ではブラウザごとに使える方法が違うので、順に試す
  function copyText(text) {
    // 1. 押した瞬間にその場でコピー(埋め込みの中でもいちばん確実)
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy'); ta.remove();
      if (ok) return Promise.resolve(true);
    } catch (e) { /* 次の方法へ */ }
    // 2. ブラウザのクリップボード機能
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return call('copy', text); });
    }
    // 3. Wix のページ側でコピー
    return call('copy', text);
  }

  function deleteRoomModal(c) {
    var m = modal('<h2>ルームを削除</h2><p class="small">チャット・予定・出欠もすべて消え、元に戻せません。消す場合は、ルーム名「<b>' + esc(c.name) + '</b>」を入力してください。</p>' +
      '<input type="text" id="confirmName" aria-label="ルーム名"><button class="btn btn-danger armed" id="doDelete" disabled>削除する</button><p class="msg" id="dmsg"></p><button class="btn" data-close>やめる</button>');
    var input = m.querySelector('#confirmName'), btn = m.querySelector('#doDelete');
    input.oninput = function () { btn.disabled = input.value.trim() !== c.name; };
    btn.onclick = function () {
      btn.disabled = true;
      call('deleteRoom', c._id, '').then(function () { m.remove(); toast('削除しました'); viewHome(); })
        .catch(function (e) { m.querySelector('#dmsg').textContent = errMsg(e); });
    };
  }

  /* ---------- プロジェクトを始める ---------- */
  function viewNew() {
    var start = function (presets) {
      S.presets = presets;
      frame('<h1>プロジェクトを始める</h1>' +
        '<div class="card stack">' +
        '<fieldset class="field"><legend>何をやる?</legend><div class="chips" id="presets">' + presets.map(function (p, i) {
          return '<button type="button" class="chip' + (i === 0 ? ' on' : '') + '" data-v="' + esc(p.value) + '">' + esc(p.label) + '</button>';
        }).join('') + '</div><small>出欠の選択肢やメモのひな形が、選んだものに合わせて入ります。</small></fieldset>' +
        '<label class="field"><span>ルームの名前</span><input type="text" id="name" placeholder="例:1月のジャムセッション"><small>空のままなら、上で選んだ名前になります。</small></label>' +
        '<fieldset class="field"><legend>だれが見られる?</legend><div class="chips" id="vis">' +
        '<button type="button" class="chip on" data-v="PRIVATE">招待した人だけ</button><button type="button" class="chip" data-v="PUBLIC">コミュニティ全員</button></div></fieldset>' +
        '</div><div class="card stack"><h2>最初の予定(あとからでもOK)</h2>' + whenFields('n') +
        '<label class="field"><span>場所</span><input type="text" id="place" placeholder="例:Drum Lab. スタジオA"></label>' +
        '<small class="muted xsmall">出欠の締切は、予定の3日前に自動で設定されます。</small></div>' +
        '<div class="card stack"><h2>誘う仲間(あとからでもOK)</h2><p class="small muted">選んだ人のホームに招待が届き、本人が「参加する」を押すとルームに入ります。コミュニティの外の人は、作ったあとに招待リンクで誘えます。</p><div id="picker"></div></div>' +
        '<button class="btn btn-accent btn-block" id="create">ルームを作る</button><p class="msg" id="msg"></p>', 'plus');
      var picked = memberPicker($('#picker'), []);
      ['#presets', '#vis'].forEach(function (sel) {
        $$(sel + ' .chip').forEach(function (b) { b.onclick = function () { $$(sel + ' .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; });
      });
      $('#create').onclick = function () {
        var btn = this; btn.disabled = true; $('#msg').className = 'msg ok'; $('#msg').textContent = '作成しています…';
        call('createRoomFromPreset', $('#presets .on').dataset.v, $('#name').value.trim(), $('#vis .on').dataset.v, readWhen('n'), $('#place').value.trim(), picked())
          .then(function (r) {
            frame('<div class="card"><span class="tag tag-good">作成しました</span><h2>ルームができました</h2><p class="small">' + (r.invited ? r.invited + '人に招待を送りました。参加してくれると、ルームに入ります。' : '') + 'コミュニティの外の人は、ルームの「仲間に誘う」から招待リンクで誘えます。</p>' +
              '<div class="row"><button class="btn btn-dark" id="chat">チャットを開く</button><a class="btn" href="#/home">ホームへ</a></div></div>', 'plus');
            $('#chat').onclick = function () { go('#/room/' + r.roomId); };
          })
          .catch(function (e) { $('#msg').className = 'msg'; $('#msg').textContent = errMsg(e); btn.disabled = false; });
      };
    };
    if (S.presets) return start(S.presets);
    loading(); call('listPresets').then(start).catch(fail);
  }

  /* ---------- 予定を足す ---------- */
  function viewAddEvent(roomId) {
    frame('<h1>予定を足す</h1><div class="card stack">' +
      '<label class="field"><span>タイトル</span><input type="text" id="title" placeholder="空のままならルーム名"></label>' + whenFields('a') +
      '<label class="field"><span>場所</span><input type="text" id="place"></label>' +
      '<fieldset class="field"><legend>出欠の締切</legend><div class="chips" id="dl">' +
      '<button type="button" class="chip" data-v="1">前日</button><button type="button" class="chip on" data-v="3">3日前</button><button type="button" class="chip" data-v="7">1週間前</button></div></fieldset>' +
      '<button class="btn btn-accent" id="add">予定を追加</button><p class="msg" id="msg"></p></div><a class="btn" href="#/home">戻る</a>', 'home');
    $$('#dl .chip').forEach(function (b) { b.onclick = function () { $$('#dl .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; });
    $('#add').onclick = function () {
      var start = readWhen('a');
      if (!start) { $('#msg').textContent = '日付を選んでください'; return; }
      var btn = this; btn.disabled = true;
      call('addRoomEvent', roomId, $('#title').value.trim(), start, $('#place').value.trim(), Number($('#dl .on').dataset.v))
        .then(function (ev) { toast('予定を追加しました'); go('#/event/' + ev._id); })
        .catch(function (e) { $('#msg').textContent = errMsg(e); btn.disabled = false; });
    };
  }

  /* ---------- 予定を編集 ---------- */
  function viewEditEvent(id) {
    loading();
    call('getEventDetail', id).then(function (ev) {
      if (!ev || !ev.canDelete) return frame('<div class="card"><h2>この予定は編集できません</h2><p class="small muted">編集できるのは、作った人・ルームを立ち上げた人・管理者だけです。</p><a class="btn" href="#/home">ホームへ</a></div>', 'home');
      var days = Math.max(1, Math.round((new Date(ev.start) - new Date(ev.deadline)) / 864e5));
      var chips = [[1, '前日'], [3, '3日前'], [7, '1週間前']];
      if ([1, 3, 7].indexOf(days) < 0) chips.push([days, days + '日前']);
      frame('<h1>予定を編集</h1><p class="small muted">' + esc(ev.roomName) + '</p><div class="card stack">' +
        '<label class="field"><span>タイトル</span><input type="text" id="title" maxlength="80" value="' + esc(ev.title) + '"></label>' + whenFields('e', ev.start) +
        '<label class="field"><span>場所</span><input type="text" id="place" value="' + esc(ev.place || '') + '"></label>' +
        '<fieldset class="field"><legend>出欠の締切</legend><div class="chips" id="dl">' + chips.map(function (c) {
          return '<button type="button" class="chip' + (c[0] === days ? ' on' : '') + '" data-v="' + c[0] + '">' + c[1] + '</button>';
        }).join('') + '</div></fieldset>' +
        '<p class="small muted">これまでの出欠の回答は、そのまま残ります。日時や場所を大きく変えたときは、チャットでも一言伝えましょう。</p>' +
        '<button class="btn btn-accent" id="save">変更を保存</button><p class="msg" id="msg"></p></div>' +
        '<a class="btn" href="#/event/' + esc(id) + '">やめる</a>', 'home');
      $$('#dl .chip').forEach(function (b) { b.onclick = function () { $$('#dl .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; });
      $('#save').onclick = function () {
        var start = readWhen('e');
        if (!start) { $('#msg').textContent = '日付を選んでください'; return; }
        var btn = this; btn.disabled = true;
        call('updateRoomEvent', id, $('#title').value.trim(), start, $('#place').value.trim(), Number($('#dl .on').dataset.v))
          .then(function () { toast('予定を変更しました'); go('#/event/' + id); })
          .catch(function (e) { $('#msg').textContent = errMsg(e); btn.disabled = false; });
      };
    }).catch(fail);
  }

  /* ---------- イベントと出欠 ---------- */
  function viewEvent(id) {
    loading();
    call('getEventDetail', id).then(function (ev) {
      if (!ev) return frame('<div class="card"><h2>このイベントは見られません</h2><p class="small muted">削除されたか、参加していないルームのイベントです。</p><a class="btn" href="#/home">ホームへ</a></div>', 'home');
      var answer = ev.myAnswer;
      var parts = ev.usesParts ? '<div class="parts">' + PARTS.map(function (p) {
        var n = ev.counts[p] || 0;
        return '<div class="part' + (n || CORE_PARTS.indexOf(p) < 0 ? '' : ' zero') + '"><span class="xsmall">' + p + '</span><b>' + n + '</b></div>';
      }).join('') + '</div>' + (ev.missing.length ? '<p class="missing">' + ev.missing.join('・') + ' 募集中</p>' : '') : '';
      frame('<div class="card"><span class="xsmall muted">' + esc(ev.roomName) + '</span><h1>' + esc(ev.title) + '</h1>' +
        '<p>' + esc(fmt(ev.start)) + (ev.place ? ' ・ ' + esc(ev.place) : '') + '</p>' +
        '<p class="small muted">出欠の締切:' + esc(fmt(ev.deadline)) + ' ・ 回答 ' + ev.answeredCount + '人</p>' + parts +
        '<div class="row"><button class="btn btn-sm btn-dark" id="chat">ルームのチャットへ</button></div></div>' +
        (ev.isMember ? '<div class="card stack"><h2>出欠を答える</h2><div class="chips" id="ans">' + ev.options.map(function (o, i) {
          return '<button type="button" class="chip' + (answer === i ? ' on' : '') + '" data-v="' + i + '">' + esc(o) + '</button>';
        }).join('') + '</div>' +
        (ev.usesParts ? '<label class="field"><span>パート</span><select id="part"><option value="">選ぶ</option>' + PARTS.map(function (p) { return '<option' + (ev.myPart === p ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="field"><span>コメント(任意)</span><input type="text" id="comment" placeholder="例:30分遅れます"></label>' +
        '<button class="btn btn-accent" id="send">' + (answer == null ? '回答する' : '回答を変える') + '</button><p class="msg" id="msg"></p></div>'
          : '<div class="empty">このルームのメンバーになると、出欠を答えられます。</div>') +
        (S.me.role === 'admin' ? '<button class="btn" id="notify">このイベントをメールで知らせる</button>' : '') +
        (ev.canDelete ? '<a class="btn" href="#/editevent/' + esc(ev._id) + '">予定を編集</a>' : '') +
        (ev.canDelete ? '<button class="btn btn-danger" id="del">このイベントを削除</button>' : '') +
        '<a class="btn" href="#/home">ホームへ</a>', 'home');
      $('#chat').onclick = function () { go('#/room/' + ev.roomId); };
      if (ev.isMember) {
        $$('#ans .chip').forEach(function (b) { b.onclick = function () { $$('#ans .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; });
        $('#send').onclick = function () {
          var on = $('#ans .on');
          if (!on) { $('#msg').textContent = 'どれかを選んでください'; return; }
          var part = $('#part') ? $('#part').value : '';
          if (ev.usesParts && on.dataset.v === '0' && !part) { $('#msg').textContent = 'パートを選んでください'; return; }
          var btn = this; btn.disabled = true;
          call('answerRsvp', id, Number(on.dataset.v), part, $('#comment').value.trim())
            .then(function () { toast('回答しました'); viewEvent(id); })
            .catch(function (e) { $('#msg').textContent = errMsg(e); btn.disabled = false; });
        };
      }
      if ($('#notify')) $('#notify').onclick = function () {
        S.noticeDraft = {
          roomId: ev.roomId,
          subject: '【お知らせ】' + ev.title + '(' + fmt(ev.start).split(' ')[0] + ')',
          body: ev.title + 'のお知らせです。\n\n日時:' + fmt(ev.start) + (ev.place ? '\n場所:' + ev.place : '') +
            '\n出欠の締切:' + fmt(ev.deadline) + '\n\n下のリンクから出欠を答えてください。',
          link: link('/community?event=' + ev._id)
        };
        go('#/admin/notice');
      };
      if (ev.canDelete) twoTap($('#del'), 'もう一度押すと削除', function () {
        call('deleteRoomEvent', id, '').then(function () { toast('削除しました'); go('#/home'); }).catch(function (e) { toast(errMsg(e)); });
      });
    }).catch(fail);
  }

  /* ---------- メンバー:選ぶ・一覧・プロフィール ---------- */
  function getMembers() {
    if (S.members && Date.now() - S.members.at < 300000) return Promise.resolve(S.members.list);
    return call('listCommunityMembers').then(function (list) { S.members = { at: Date.now(), list: list }; return list; });
  }
  function partLine(p) { return [p.main, p.sub].filter(Boolean).join('・') + (p.level ? ' ・ ' + p.level : ''); }

  // コミュニティのメンバーから選ぶ部品。exclude の人は出さない。選んだ memberId の配列を返す関数を返す
  function memberPicker(el, exclude) {
    var chosen = {};
    el.innerHTML = '<input type="text" class="pick-search" placeholder="名前やパートで探す" aria-label="メンバーを探す"><div class="pick-list"><div class="small muted">読み込み中…</div></div><p class="small muted pick-count"></p>';
    var list = [];
    function draw() {
      var q = el.querySelector('.pick-search').value.trim().toLowerCase();
      var shown = list.filter(function (p) { return !q || (p.nickname + ' ' + p.main + ' ' + p.sub).toLowerCase().indexOf(q) >= 0; });
      el.querySelector('.pick-list').innerHTML = shown.length ? shown.slice(0, 60).map(function (p) {
        return '<label class="pick-row"><input type="checkbox" value="' + esc(p.memberId) + '"' + (chosen[p.memberId] ? ' checked' : '') + '>' +
          avatar(p) + '<span class="grow"><b>' + esc(p.nickname) + '</b><span class="xsmall muted"> ' + esc(partLine(p)) + '</span></span>' +
          (p.role === 'drumlab' ? '<span class="tag tag-gray">Drum Lab.生</span>' : '') + '</label>';
      }).join('') : '<div class="small muted">' + (list.length ? '見つかりません' : '誘えるメンバーがまだいません') + '</div>';
      $$('input[type=checkbox]', el).forEach(function (c) { c.onchange = function () { if (c.checked) chosen[c.value] = 1; else delete chosen[c.value]; count(); }; });
    }
    function count() { var n = Object.keys(chosen).length; el.querySelector('.pick-count').textContent = n ? n + '人を選択中' : ''; }
    el.querySelector('.pick-search').oninput = draw;
    getMembers().then(function (all) { list = all.filter(function (p) { return (exclude || []).indexOf(p.memberId) < 0; }); draw(); })
      .catch(function (e) { el.querySelector('.pick-list').innerHTML = '<div class="msg">' + esc(errMsg(e)) + '</div>'; });
    return function () { return Object.keys(chosen); };
  }

  function membersModal(roomId) {
    var m = modal('<h2>参加者</h2><div class="loading">読み込み中…</div><button class="btn" data-close>閉じる</button>');
    call('listRoomMembers', roomId).then(function (list) {
      m.querySelector('.loading').outerHTML = '<div>' + list.map(function (p) {
        return '<button class="person-row" data-member="' + esc(p.memberId) + '">' + avatar(p) +
          '<span class="grow"><b>' + esc(p.nickname) + '</b>' + (p.owner ? ' <span class="tag">立ち上げた人</span>' : '') + (p.invited ? ' <span class="tag tag-warn">招待中</span>' : '') +
          '<span class="xsmall muted"> ' + esc(partLine(p)) + '</span></span><span class="muted">›</span></button>';
      }).join('') + '</div>';
      $$('[data-member]', m).forEach(function (b) { b.onclick = function () { m.remove(); go('#/member/' + b.dataset.member); }; });
    }).catch(function (e) { m.querySelector('.loading').textContent = errMsg(e); });
  }

  function viewMember(memberId) {
    loading();
    call('getMemberProfile', memberId).then(function (p) {
      if (!p) {
        frame('<div class="card"><h2>このプロフィールは見られません</h2><p class="small muted">退会したか、まだ参加していない人です。</p><button class="btn" id="back">戻る</button></div>', 'home');
        $('#back').onclick = function () { history.back(); };
        return;
      }
      var roles = { admin: '管理者', drumlab: 'Drum Lab.生' };
      frame('<button class="btn btn-sm" id="back" style="align-self:flex-start">← 戻る</button>' +
        '<div class="card"><div class="row">' + avatar(p, 'avatar-lg') + '<div><h1>' + esc(p.nickname) + '</h1>' +
        '<div class="small muted">' + esc(partLine(p)) + '</div>' + (roles[p.role] ? '<span class="tag">' + roles[p.role] + '</span>' : '') + '</div></div>' +
        (p.bio ? '<p style="white-space:pre-wrap">' + esc(p.bio) + '</p>' : '') + '</div>' +
        '<div class="card"><table class="ptable">' +
        '<tr><th>メインパート</th><td>' + esc(p.main || '—') + '</td></tr>' +
        '<tr><th>サブパート</th><td>' + esc(p.sub || '—') + '</td></tr>' +
        '<tr><th>経験</th><td>' + esc(p.level || '—') + '</td></tr>' +
        '<tr><th>好きなジャンル</th><td>' + (p.genres && p.genres.length ? '<div class="chips">' + p.genres.map(function (g) { return '<span class="tag tag-gray">' + esc(g) + '</span>'; }).join('') + '</div>' : '—') + '</td></tr>' +
        '<tr><th>好きなアーティスト</th><td>' + esc(p.artists || '—') + '</td></tr>' +
        '<tr><th>やってみたい曲</th><td>' + esc(p.wantSongs || '—') + '</td></tr></table></div>', 'home');
      $('#back').onclick = function () { history.back(); };
    }).catch(fail);
  }

  function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
  function fileToBase64(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).split(',')[1] || ''); };
      r.onerror = reject; r.readAsDataURL(file);
    });
  }

  /* ---------- ルームのチャット ---------- */
  function stopPolling() { if (S.poll) { clearInterval(S.poll); S.poll = null; } }
  function msgTime(d) {
    d = new Date(d); var now = new Date();
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    return d.toDateString() === now.toDateString() ? hm : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function textHtml(t) {
    return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
  }

  function viewRoom(roomId) {
    loading();
    Promise.all([call('getRoom', roomId), call('listMessages', roomId, null)]).then(function (res) {
      var room = res[0], data = res[1];
      if (!room) return frame('<div class="card"><h2>このルームは見られません</h2><p class="small muted">削除されたか、メンバーではないルームです。</p><a class="btn" href="#/home">ホームへ</a></div>', 'home');
      var C = { people: data.people, me: data.me, admin: data.isAdmin, ids: {}, last: null, pending: '' };

      frame('<div class="card room-head">' +
        '<div class="row"><a class="btn btn-sm" href="#/home">← ホーム</a>' + (room.isMain ? '<span class="tag">全体ルーム</span>' : '') +
        '<span class="tag tag-gray">' + esc(room.presetName) + '</span><button class="btn btn-sm" id="members">参加者 ' + room.memberCount + '人</button></div>' +
        '<div class="row room-title"><h1 id="roomName">' + esc(room.name) + '</h1>' +
        (room.owned || room.isAdmin ? '<button class="link-btn" id="rename">名前を変える</button>' : '') + '</div>' +
        (room.nextEventId ? '<p class="small">次の予定:' + esc(fmt(room.nextStart)) + (room.nextPlace ? ' ・ ' + esc(room.nextPlace) : '') + '</p>' : '') +
        '<div class="actions">' +
        (room.nextEventId ? '<a class="btn btn-sm" href="#/event/' + esc(room.nextEventId) + '">出欠</a>' : '') +
        (room.canAddEvent ? '<a class="btn btn-sm" href="#/add/' + esc(room._id) + '">＋ 予定</a>' : '') +
        (room.isMember ? '<button class="btn btn-sm" id="invite">仲間に誘う</button>' : '') +
        '<button class="btn btn-sm" id="memo">メモ' + (room.memo ? '' : '(なし)') + '</button>' +
        '</div></div>' +
        '<div class="msgs" id="msgs" aria-live="polite"></div>' +
        (room.isMember
          ? '<div class="composer"><div id="preview" class="preview" hidden></div><div class="composer-row">' +
            '<label class="btn btn-sm" title="画像かPDFを送る">添付<input type="file" id="pic" accept="image/*,application/pdf,.pdf" hidden></label>' +
            '<textarea id="text" rows="1" placeholder="メッセージ" aria-label="メッセージ"></textarea>' +
            '<button class="btn btn-accent" id="send">送信</button></div></div>'
          : '<div class="empty">管理者として見ています(メンバーではないので送信はできません)</div>'), 'home');

      if ($('#invite')) $('#invite').onclick = function () { inviteModal({ _id: room._id, name: room.name, isMain: room.isMain }); };
      $('#members').onclick = function () { membersModal(room._id); };
      if ($('#rename')) $('#rename').onclick = function () {
        var m = modal('<h2>ルームの名前を変える</h2>' +
          '<label class="field"><span>新しい名前</span><input type="text" id="newName" maxlength="60" value="' + esc(room.name) + '"></label>' +
          '<button class="btn btn-accent" id="saveName">変更する</button><p class="msg" id="nameMsg"></p><button class="btn" data-close>やめる</button>');
        var input = m.querySelector('#newName'); input.focus(); input.select();
        m.querySelector('#saveName').onclick = function () {
          var btn = this, v = input.value.trim();
          if (!v) { m.querySelector('#nameMsg').textContent = '名前を入れてください'; return; }
          btn.disabled = true;
          call('renameRoom', room._id, v).then(function (r) {
            room.name = r.name; $('#roomName').textContent = r.name;
            m.remove(); toast('名前を変えました');
          }).catch(function (e) { m.querySelector('#nameMsg').textContent = errMsg(e); btn.disabled = false; });
        };
      };
      $('#memo').onclick = function () {
        if (!room.isMember) {
          modal('<h2>メモ</h2><p class="small" style="white-space:pre-wrap">' + (esc(room.memo) || 'まだありません') + '</p><button class="btn" data-close>閉じる</button>');
          return;
        }
        var m = modal('<h2>メモ</h2><p class="small muted">曲リスト・持ち物・集合時間など。ルームのメンバーなら誰でも書き換えられます。</p>' +
          '<textarea id="memoText" rows="10" aria-label="メモ">' + esc(room.memo) + '</textarea>' +
          '<button class="btn btn-accent" id="memoSave">保存する</button><p class="msg" id="memoMsg"></p><button class="btn" data-close>閉じる</button>');
        m.querySelector('#memoSave').onclick = function () {
          var btn = this, text = m.querySelector('#memoText').value;
          btn.disabled = true;
          call('updateRoomMemo', room._id, text).then(function (r) {
            room.memo = r.memo; $('#memo').textContent = 'メモ' + (room.memo ? '' : '(なし)');
            m.remove(); toast('メモを保存しました');
          }).catch(function (e) { m.querySelector('#memoMsg').textContent = errMsg(e); btn.disabled = false; });
        };
      };

      var box = $('#msgs'), main = $('.main');
      function nearBottom() { return main.scrollHeight - main.scrollTop - main.clientHeight < 160; }
      function toBottom() { main.scrollTop = main.scrollHeight; }
      function msgHtml(m) {
        var mine = m.memberId === C.me, p = C.people[m.memberId] || {};
        var body;
        if (m.deleted) body = '<span class="muted small">(このメッセージは削除されました)</span>';
        else if (m.hidden && !C.admin) body = '<span class="muted small">(管理者が非表示にしました)</span>';
        else body = (m.text ? '<div>' + textHtml(m.text) + '</div>' : '') +
          (m.image ? '<button class="msg-img" data-src="' + esc(m.image) + '"><img alt="送られた画像" src="' + esc(m.image) + '" loading="lazy"></button>' : '') +
          (m.file ? '<a class="file-card" href="' + esc(m.file) + '" target="_blank" rel="noopener"><span class="file-ico">PDF</span><span><b>' + esc(m.fileName || 'ファイル.pdf') + '</b><span class="xsmall muted"> ' + fmtSize(m.fileSize || 0) + ' ・ 開く</span></span></a>' : '');
        var tools = '';
        if (!m.deleted && (mine || C.admin)) tools += ' <button class="link-btn" data-del="' + esc(m._id) + '">削除</button>';
        if (!m.deleted && C.admin) tools += ' <button class="link-btn" data-hide="' + esc(m._id) + '" data-on="' + (m.hidden ? '0' : '1') + '">' + (m.hidden ? '表示に戻す' : '非表示') + '</button>';
        return '<div class="cmsg' + (mine ? ' mine' : '') + '" data-id="' + esc(m._id) + '">' + (mine ? '' : '<button class="av-btn" data-member="' + esc(m.memberId) + '" aria-label="' + esc(p.nickname || '') + 'のプロフィール">' + avatar(p) + '</button>') +
          '<div class="msg-col">' + (mine ? '' : '<div class="xsmall muted">' + esc(p.nickname || '') + '</div>') +
          '<div class="bubble' + (m.hidden || m.deleted ? ' is-hidden' : '') + '">' + (m.hidden && C.admin && !m.deleted ? '<span class="tag tag-warn">非表示中</span> ' : '') + body + '</div>' +
          '<div class="xsmall muted">' + esc(msgTime(m.date)) + tools + '</div></div></div>';
      }
      function add(list, people) {
        Object.assign(C.people, people || {});
        var stick = nearBottom(), html = '', mineAdded = false, changed = false;
        list.forEach(function (m) {
          var stamp = m.updated || m.date;
          if (!C.last || new Date(stamp) > new Date(C.last)) C.last = stamp;
          if (C.ids[m._id]) {
            // すでに出ているメッセージが削除・非表示などで変わったときは、その場で入れ替える
            var old = box.querySelector('[data-id="' + m._id + '"]');
            if (old) { old.outerHTML = msgHtml(m); changed = true; }
            return;
          }
          C.ids[m._id] = 1; html += msgHtml(m);
          if (m.memberId === C.me) mineAdded = true;
        });
        if (changed) bindMsgs();
        if (!html) return;
        var empty = $('.msgs-empty', box); if (empty) empty.remove();
        box.insertAdjacentHTML('beforeend', html);
        bindMsgs();
        if (stick || mineAdded) toBottom();
      }
      function bindMsgs() {
        $$('.msg-img', box).forEach(function (b) {
          b.onclick = function () { modal('<img class="full-img" alt="送られた画像" src="' + esc(b.dataset.src) + '"><button class="btn" data-close>閉じる</button>'); };
        });
        $$('[data-member]', box).forEach(function (b) { b.onclick = function () { go('#/member/' + b.dataset.member); }; });
        $$('[data-del]', box).forEach(function (b) {
          if (b.dataset.bound) return; b.dataset.bound = 1;
          twoTap(b, 'もう一度で削除', function () {
            call('deleteMessage', b.dataset.del).then(function () { toast('削除しました'); return poll(); }).catch(function (e) { toast(errMsg(e)); });
          });
        });
        $$('[data-hide]', box).forEach(function (b) {
          if (b.dataset.bound) return; b.dataset.bound = 1;
          twoTap(b, b.dataset.on === '1' ? 'もう一度で非表示' : 'もう一度で戻す', function () {
            call('hideMessage', b.dataset.hide, b.dataset.on === '1', '').then(function () { return poll(); }).catch(function (e) { toast(errMsg(e)); });
          });
        });
      }
      function reload() {
        call('listMessages', roomId, null).then(function (d) { C.ids = {}; box.innerHTML = ''; add(d.messages, d.people); });
      }
      if (!data.messages.length) box.innerHTML = '<div class="empty msgs-empty">まだメッセージはありません。最初のひとことをどうぞ。</div>';
      add(data.messages, data.people);
      toBottom();

      function poll() {
        if (document.hidden) return Promise.resolve();
        return call('listMessages', roomId, C.last || new Date(0).toISOString()).then(function (d) { add(d.messages, d.people); }).catch(function () {});
      }
      S.poll = setInterval(poll, 5000);

      if (!room.isMember) return;
      var ta = $('#text'), sendBtn = $('#send');
      ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; });
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
      function clearAttach() { C.pending = ''; C.pdf = null; var pv = $('#preview'); pv.hidden = true; pv.innerHTML = ''; }
      function showAttach(html) {
        var pv = $('#preview'); pv.hidden = false;
        pv.innerHTML = html + '<button class="link-btn" id="unpic">取り消す</button>';
        $('#unpic').onclick = clearAttach;
      }
      $('#pic').onchange = function () {
        var f = this.files[0]; this.value = ''; if (!f) return;
        if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
          if (f.size > 8 * 1048576) { toast('PDFは8MBまでです'); return; }
          clearAttach(); C.pdf = f;
          showAttach('<span class="file-card"><span class="file-ico">PDF</span><span><b>' + esc(f.name) + '</b><span class="xsmall muted"> ' + fmtSize(f.size) + '</span></span></span>');
          return;
        }
        shrinkForChat(f).then(function (url) {
          clearAttach(); C.pending = url;
          showAttach('<img alt="送る画像" src="' + url + '">');
        }).catch(function () { toast('この画像は読み込めませんでした'); });
      };
      sendBtn.onclick = send;
      function uploadPdf(file) {
        return fileToBase64(file).then(function (b64) {
          var CH = 260000, n = Math.ceil(b64.length / CH), id = 'u' + Date.now() + Math.random().toString(36).slice(2, 8), i = 0;
          function next() {
            if (i >= n) return { uploadId: id, count: n, name: file.name };
            sendBtn.textContent = '送信中 ' + Math.round(i / n * 100) + '%';
            return call('uploadChunk', id, i, b64.slice(i * CH, (i + 1) * CH)).then(function () { i++; return next(); });
          }
          return next();
        });
      }
      function send() {
        var text = ta.value.trim();
        if (!text && !C.pending && !C.pdf) return;
        sendBtn.disabled = true;
        (C.pdf ? uploadPdf(C.pdf) : Promise.resolve(null)).then(function (file) {
          sendBtn.textContent = '送信中…';
          return call('sendMessage', roomId, text, C.pending || '', file);
        }).then(function () {
          ta.value = ''; ta.style.height = 'auto'; clearAttach();
          return poll();
        }).catch(function (e) { toast(errMsg(e)); }).then(function () { sendBtn.disabled = false; sendBtn.textContent = '送信'; ta.focus(); });
      }
    }).catch(fail);
  }
  // チャットに送る画像:長い辺 1280px まで縮小(大きすぎるときはさらに小さく)
  function shrinkForChat(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var tries = [[1280, 0.8], [1024, 0.7], [800, 0.6]];
        for (var i = 0; i < tries.length; i++) {
          var k = Math.min(1, tries[i][0] / Math.max(img.width, img.height));
          var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/jpeg', tries[i][1]);
          if (out.length < 580000 || i === tries.length - 1) return resolve(out);
        }
      };
      img.onerror = reject; img.src = url;
    });
  }

  /* ---------- プロフィール(初回設定と編集) ---------- */
  function viewProfile(first) {
    loading();
    call('getMyProfile').then(function (p) {
      var genres = p.genres || [];
      var photo = p.photo || '';
      var opts = function (list, val, blank) { return (blank ? '<option value="">' + blank + '</option>' : '') + list.map(function (x) { return '<option' + (val === x ? ' selected' : '') + '>' + x + '</option>'; }).join(''); };
      frame((first ? '<section class="hero"><h1>ようこそ!</h1><p>最初にプロフィールを作りましょう。あとからいつでも変えられます。</p></section>' : '<h1>プロフィール</h1>') +
        '<div class="card stack">' +
        '<div class="row"><span id="ph">' + avatar({ photo: photo, nickname: p.nickname }, 'avatar-lg') + '</span>' +
        '<label class="btn btn-sm">写真を選ぶ<input type="file" id="photo" accept="image/*" hidden></label>' +
        '<button class="btn btn-sm" id="rmPhoto"' + (photo ? '' : ' hidden') + '>写真を外す</button></div>' +
        '<label class="field"><span>呼び名</span><input type="text" id="nickname" value="' + esc(p.nickname) + '" maxlength="20"></label>' +
        '<div class="when" style="grid-template-columns:1fr 1fr">' +
        '<label class="field"><span>メインパート</span><select id="main">' + opts(INSTRUMENTS, p.main, '選ぶ') + '</select></label>' +
        '<label class="field"><span>サブパート(任意)</span><select id="sub">' + opts(INSTRUMENTS, p.sub, 'なし') + '</select></label></div>' +
        '<fieldset class="field"><legend>経験</legend><div class="chips" id="level">' + LEVELS.map(function (l) { return '<button type="button" class="chip' + (p.level === l ? ' on' : '') + '" data-v="' + l + '">' + l + '</button>'; }).join('') + '</div></fieldset>' +
        '<fieldset class="field"><legend>好きなジャンル(いくつでも)</legend><div class="chips">' + GENRES.map(function (g) {
          return '<label class="check"><input type="checkbox" name="genres" value="' + esc(g) + '"' + (genres.indexOf(g) >= 0 ? ' checked' : '') + '> ' + esc(g) + '</label>';
        }).join('') + '</div></fieldset>' +
        '<label class="field"><span>好きなアーティスト</span><input type="text" id="artists" value="' + esc(p.artists) + '" placeholder="カンマ区切りで"></label>' +
        '<label class="field"><span>やってみたい曲</span><input type="text" id="songs" value="' + esc(p.wantSongs) + '"></label>' +
        '<label class="field"><span>ひとこと</span><textarea id="bio">' + esc(p.bio) + '</textarea></label>' +
        '<label class="row small"><input type="checkbox" id="digest"' + (p.digestOff === true ? '' : ' checked') + '> 新しい投稿や招待があった日は、夜にまとめてメールで知らせてもらう(1日1回まで)</label>' +
        '<button class="btn btn-accent" id="save">' + (first ? 'はじめる' : '保存する') + '</button><p class="msg" id="msg"></p></div>', first ? '' : 'user');

      $$('#level .chip').forEach(function (b) { b.onclick = function () { $$('#level .chip').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); }; });
      function showPhoto() { $('#ph').innerHTML = avatar({ photo: photo, nickname: $('#nickname').value }, 'avatar-lg'); $('#rmPhoto').hidden = !photo; }
      $('#photo').onchange = function () {
        var f = this.files[0]; if (!f) return;
        resizeImage(f, 240).then(function (url) { photo = url; showPhoto(); }).catch(function () { toast('この画像は読み込めませんでした'); });
      };
      $('#rmPhoto').onclick = function () { photo = ''; showPhoto(); };
      $('#save').onclick = function () {
        var nick = $('#nickname').value.trim();
        if (!nick) { $('#msg').textContent = '呼び名を入れてください'; return; }
        if (!$('#main').value) { $('#msg').textContent = 'メインパートを選んでください'; return; }
        var lv = $('#level .on');
        var data = {
          nickname: nick, main: $('#main').value, sub: $('#sub').value, level: lv ? lv.dataset.v : '',
          genres: $$('input[name=genres]:checked').map(function (x) { return x.value; }),
          artists: $('#artists').value.trim(), wantSongs: $('#songs').value.trim(), bio: $('#bio').value.trim(), photo: photo,
          digestOff: !$('#digest').checked
        };
        var btn = this; btn.disabled = true;
        call('saveMyProfile', data).then(function () {
          S.me.nickname = nick; S.me.photo = photo; S.me.profileDone = true;
          if (first && S.afterSetupRoom) { var rid = S.afterSetupRoom; S.afterSetupRoom = null; return go('#/room/' + rid); }
          toast('保存しました'); go('#/home');
        }).catch(function (e) { $('#msg').textContent = errMsg(e); btn.disabled = false; });
      };
    }).catch(fail);
  }
  function resizeImage(file, size) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(img.width, img.height), c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject; img.src = url;
    });
  }

  /* ---------- 管理:お知らせメール ---------- */
  function noticeTab(show) {
    return call('listAllRooms').then(function (rooms) {
      var d = S.noticeDraft || {}; S.noticeDraft = null;
      show('<div class="card stack"><h2>大事なお知らせをメールで送る</h2>' +
        '<p class="small muted">参加者の登録メールアドレスに届きます。毎回送ると読まれなくなるので、イベントの立ち上げなど、見逃してほしくないときだけ使ってください。</p>' +
        '<label class="field"><span>送る相手</span><select id="nTarget"><option value="all">コミュニティの参加者全員</option>' +
        rooms.map(function (r) { return '<option value="' + esc(r._id) + '"' + (d.roomId === r._id ? ' selected' : '') + '>ルーム:' + esc(r.name) + '(' + r.memberCount + '人)</option>'; }).join('') +
        '</select><small id="nCount"></small></label>' +
        '<label class="field"><span>件名</span><input type="text" id="nSubject" maxlength="120" value="' + esc(d.subject || '') + '" placeholder="例:【1/16】新年セッション会のお知らせ"></label>' +
        '<label class="field"><span>本文</span><textarea id="nBody" rows="8" placeholder="日時・場所・申し込み方法など">' + esc(d.body || '') + '</textarea></label>' +
        '<label class="field"><span>メールに入れるリンク</span><input type="text" id="nLink" value="' + esc(d.link || link('/community')) + '"><small>押すとこのページが開きます。イベントから作った場合は、そのイベントの出欠画面が開きます。</small></label>' +
        '<button class="btn btn-accent" id="nSend">メールを送る</button><p class="msg" id="nMsg"></p></div>');
      function target() { var v = $('#nTarget').value; return v === 'all' ? ['all', ''] : ['room', v]; }
      function count() {
        var t = target(); $('#nCount').textContent = '人数を確認中…';
        call('countRecipients', t[0], t[1]).then(function (r) { $('#nCount').textContent = r.total + '人に届きます'; }).catch(function (e) { $('#nCount').textContent = errMsg(e); });
      }
      $('#nTarget').onchange = count; count();
      twoTap($('#nSend'), 'もう一度押すと送信', function () {
        var t = target(), subject = $('#nSubject').value.trim(), body = $('#nBody').value.trim(), lnk = $('#nLink').value.trim();
        var btn = $('#nSend'), msg = $('#nMsg');
        if (!subject || !body) { msg.textContent = '件名と本文を入れてください'; btn.disabled = false; btn.classList.remove('armed'); btn.textContent = 'メールを送る'; return; }
        var sent = 0, failed = 0;
        function step(offset) {
          return call('sendAnnouncement', t[0], t[1], subject, body, lnk, offset).then(function (r) {
            sent += r.sent; failed += r.failed;
            msg.className = 'msg ok'; msg.textContent = '送信中… ' + (sent + failed) + ' / ' + r.total + '人';
            return r.next == null ? r : step(r.next);
          });
        }
        step(0).then(function (r) {
          msg.className = failed ? 'msg' : 'msg ok';
          msg.textContent = sent + '人に送りました' + (failed ? '(' + failed + '人は送れませんでした。自動メールの設定を確認してください)' : '');
          btn.textContent = '送信しました';
        }).catch(function (e) { msg.className = 'msg'; msg.textContent = errMsg(e); btn.disabled = false; btn.classList.remove('armed'); btn.textContent = 'メールを送る'; });
      });
    }).catch(fail);
  }

  /* ---------- 管理 ---------- */
  function viewAdmin(tab) {
    var tabs = [['pending', '承認待ち'], ['notice', 'お知らせ'], ['members', 'メンバー'], ['rooms', 'ルーム'], ['log', '対応の記録'], ['qr', '会場QR']];
    var head = '<h1>管理</h1><div class="tabs no-print" role="tablist">' + tabs.map(function (t) {
      return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on" aria-selected="true"' : '') + '>' + t[1] + '</button>';
    }).join('') + '</div>';
    var reasonBox = '<div class="card stack no-print"><h2>退会・削除の理由</h2>' +
      '<label class="field"><span>理由</span><select id="reason">' + REASONS.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>メモ(記録に残る)</span><input type="text" id="note"></label>' +
      (tab === 'members' ? '<label class="row small"><input type="checkbox" id="hidePosts" checked> この人のチャットの書き込みをすべて非表示にする</label>' +
        '<label class="row small"><input type="checkbox" id="block"> Wixでもブロックする(レッスンの購入もできなくなります。悪質な場合だけ)</label>' : '') + '</div>';
    var reason = function () { return $('#reason').value + ($('#note').value.trim() ? ' / ' + $('#note').value.trim() : ''); };
    var show = function (body) {
      // 読み込み中に別のタブへ移っていたら、古いタブの中身では上書きしない
      var now = (location.hash.split('/')[2] || 'pending');
      if (location.hash.indexOf('#/admin') === 0 && now !== tab) return;
      frame(head + body, 'shield');
      $$('.tabs button').forEach(function (b) { b.onclick = function () { go('#/admin/' + b.dataset.t); }; });
    };
    loading();

    if (tab === 'pending') return call('listPending').then(function (list) {
      show('<div class="card">' + (list.length ? list.map(function (p) {
        return '<div class="list-row"><div class="grow"><b>' + esc(p.nickname || '(名前なし)') + '</b> <span class="small muted">' + esc(p.main || '') + '</span><div class="small">' + esc(p.applyNote || '') + '</div></div>' +
          '<button class="btn btn-sm btn-accent" data-id="' + esc(p.memberId) + '">承認</button></div>';
      }).join('') : '<p class="muted small">承認待ちの人はいません。</p>') + '</div>');
      $$('[data-id]').forEach(function (b) {
        b.onclick = function () { b.disabled = true; call('approveApplicant', b.dataset.id).then(function () { toast('承認しました'); viewAdmin('pending'); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; }); };
      });
    }).catch(fail);

    if (tab === 'members') return call('listMembers').then(function (list) {
      var label = { active: ['参加中', 'tag-good'], pending: ['承認待ち', 'tag-warn'], removed: ['退会', 'tag-gray'] };
      show(reasonBox + '<div class="card">' + list.map(function (p) {
        var l = label[p.communityStatus] || [p.communityStatus, 'tag-gray'];
        return '<div class="list-row"><div class="grow"><b>' + esc(p.nickname || '(名前なし)') + '</b> <span class="tag ' + l[1] + '">' + l[0] + '</span>' +
          (p.role === 'admin' ? ' <span class="tag">管理者</span>' : p.role === 'drumlab' ? ' <span class="tag tag-gray">Drum Lab.生</span>' : '') +
          '<div class="xsmall muted">' + (p.approvedBy === 'link' ? '招待リンクで参加' : p.approvedBy ? '管理者が承認' : '') + '</div></div>' +
          (p.communityStatus !== 'removed' && p.role !== 'admin' ? '<button class="btn btn-sm btn-danger" data-id="' + esc(p.memberId) + '">退会させる</button>' : '') + '</div>';
      }).join('') + '</div>');
      $$('[data-id]').forEach(function (b) {
        twoTap(b, 'もう一度押すと退会', function () {
          call('removeMember', b.dataset.id, $('#reason').value, $('#note').value.trim(), $('#block').checked, $('#hidePosts').checked)
            .then(function () { toast('退会させました'); viewAdmin('members'); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; });
        });
      });
    }).catch(fail);

    if (tab === 'rooms') return call('listAllRooms').then(function (list) {
      show(reasonBox + '<p class="small muted">「全体ルームにする」を押すと、参加中の全員がそのルームに入ります。これから参加する人も自動で入ります(全体ルームは1つだけ)。</p><div class="card">' + (list.length ? list.map(function (r) {
        return '<div class="list-row"><div class="grow"><b>' + esc(r.name) + '</b> ' + (r.isMain ? '<span class="tag">全体ルーム</span> ' : '') + '<span class="small muted">' + r.memberCount + '人 ・ ' + (r.visibility === 'PUBLIC' ? '全員に公開' : '招待した人だけ') + '</span></div>' +
          (r.isMain ? '' : '<button class="btn btn-sm" data-main="' + esc(r._id) + '">全体ルームにする</button>') +
          '<button class="btn btn-sm btn-danger" data-id="' + esc(r._id) + '">削除</button></div>';
      }).join('') : '<p class="muted small">ルームはまだありません。</p>') + '</div>');
      $$('[data-main]').forEach(function (b) {
        twoTap(b, 'もう一度押すと指定', function () {
          call('setMainRoom', b.dataset.main).then(function (r) { toast('全体ルームにしました(' + r.added + '人を追加)'); viewAdmin('rooms'); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; });
        });
      });
      $$('[data-id]').forEach(function (b) {
        twoTap(b, 'もう一度押すと削除', function () {
          call('deleteRoom', b.dataset.id, reason()).then(function () { toast('削除しました'); viewAdmin('rooms'); }).catch(function (e) { toast(errMsg(e)); b.disabled = false; });
        });
      });
    }).catch(fail);

    if (tab === 'notice') return noticeTab(show);

    if (tab === 'log') return call('listModLog').then(function (list) {
      var names = { 'approve-member': '承認', 'remove-member': '退会', 'delete-room': 'ルーム削除', 'delete-event': 'イベント削除', 'set-main-room': '全体ルームの指定', 'delete-message': 'メッセージを削除', 'announce': 'お知らせメール', 'hide-message': 'メッセージを非表示', 'show-message': 'メッセージを再表示' };
      show('<div class="card">' + (list.length ? list.map(function (l) {
        return '<div class="list-row"><div class="grow"><span class="xsmall muted">' + esc(fmt(l.date)) + '</span> <b>' + esc(names[l.action] || l.action) + '</b><div class="small">' + esc(l.detail) + '</div></div></div>';
      }).join('') : '<p class="muted small">記録はまだありません。</p>') + '</div>');
    }).catch(fail);

    // 会場QR
    var url = link('/community?apply=1');
    show('<p class="small muted no-print">セッション会の会場などに貼るポスターです。ここから申し込んだ人は「承認待ち」に並びます。</p>' +
      '<div class="poster"><h1>Player Lab Community</h1><p>地元のプレイヤーのコミュニティ。<br>スマホで読み取って参加を申し込めます。</p>' +
      (window.qrSvg ? '<div class="qr">' + window.qrSvg(url, '参加申し込みのQRコード') + '</div>' : '') +
      '<p class="xsmall muted">' + esc(url) + '</p></div><button class="btn btn-dark no-print" id="print">印刷する</button>');
    $('#print').onclick = function () { window.print(); };
  }

  boot();
})();
