/* Player Lab Community — 試作版
 * サーバーを使わず、データはブラウザの localStorage に保存します。
 * 画面は URL の # 以降(例: #/room/r2)で切り替えます。
 */
(function () {
  'use strict';

  var STORE_KEY = 'plc-demo-v2';
  var PARTS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo'];
  var PART_OPTIONS = ['Dr', 'Ba', 'Gt', 'Key', 'Vo', 'その他'];
  var LEVELS = ['はじめて', '1年未満', '1〜3年', '3年以上', '講師'];
  var GENRES = ['ロック', 'ジャズ', 'ファンク', 'フュージョン', 'メタル', 'J-POP', 'R&B・ソウル', 'ラテン', 'パンク', 'その他'];
  var INSTRUMENTS = ['ドラム', 'ベース', 'ギター', 'キーボード', 'ボーカル', 'その他'];
  var INST_TO_PART = { 'ドラム': 'Dr', 'ベース': 'Ba', 'ギター': 'Gt', 'キーボード': 'Key', 'ボーカル': 'Vo', 'その他': 'その他' };
  var DAY = 86400000;

  var PRESETS = [
    { id: 'session', name: 'セッション会', short: 'JAM', desc: '月例ジャム、オープンマイク', visibility: 'public', options: ['参加', '見学', '今回パス'], parts: true,
      memo: '曲リスト:\n- \n- \n\n持ち物:' },
    { id: 'band', name: 'バンド結成', short: 'BAND', desc: 'パート枠を決めてメンバー募集', visibility: 'invite', options: ['入りたい', '興味あり', '今回パス'], parts: true,
      memo: '募集パート: Dr / Ba / Gt / Key / Vo\n目標の本番日:\nやりたい曲:' },
    { id: 'live', name: '発表会・ライブ出演', short: 'LIVE', desc: '本番日・リハ・セットリスト', visibility: 'invite', options: ['出演', '未定', '不参加'], parts: true,
      memo: 'リハ日:\n集合時間:\n持ち物:\nセットリスト:\n出演順:' },
    { id: 'studio', name: 'スタジオ練習', short: 'STU', desc: '毎週・隔週の定期練習', visibility: 'invite', options: ['行ける', '遅れる', '行けない'], parts: false,
      memo: 'スタジオ:\n費用の割り勘:\n次回までの課題:' },
    { id: 'workshop', name: 'ワークショップ・講座', short: 'WS', desc: '定員つきの特別講座', visibility: 'public', options: ['申込', 'キャンセル待ち', '不参加'], parts: false,
      memo: '定員:\n講師:\n事前課題:' },
    { id: 'party', name: '打ち上げ・交流会', short: 'PARTY', desc: '日時・お店・会費', visibility: 'invite', options: ['参加', '不参加'], parts: false,
      memo: 'お店:\n会費:' },
    { id: 'free', name: 'フリー', short: 'FREE', desc: '名前と説明だけで始める', visibility: 'invite', options: ['参加', '不参加'], parts: false, memo: '' }
  ];
  var VIS_LABEL = { admin: '管理者', public: '公開', invite: '招待制' };

  // ---------- data ----------
  function seed() {
    var now = Date.now();
    function at(days, hour) { var d = new Date(now + days * DAY); d.setHours(hour, 0, 0, 0); return d.toISOString(); }
    function ago(mins) { return new Date(now - mins * 60000).toISOString(); }
    return {
      version: 1,
      currentUserId: 'u1',
      users: [
        { id: 'u0', name: '先生(管理者)', initial: '先', role: 'admin', status: 'active', main: 'ドラム', sub: '', level: '講師', genres: ['ジャズ', 'ファンク', 'フュージョン'], artists: ['[好きなアーティスト]'], wantSongs: [], bio: 'Player Lab の講師です。', drumlab: { days: null, bpm: null } },
        { id: 'u1', name: 'ゆうき', initial: 'ゆ', role: 'member', status: 'active', main: 'ドラム', sub: 'ベース', level: '1〜3年', genres: ['ファンク', 'フュージョン', 'J-POP'], artists: [], wantSongs: [], bio: 'セッション会によく行きます。', drumlab: { days: null, bpm: null } },
        { id: 'u2', name: 'けんた', initial: 'け', role: 'member', status: 'active', main: 'ギター', sub: '', level: '3年以上', genres: ['ファンク', 'ロック'], artists: [], wantSongs: [], bio: '', drumlab: { days: null, bpm: null } },
        { id: 'u3', name: 'あや', initial: 'あ', role: 'member', status: 'active', main: 'ボーカル', sub: 'キーボード', level: '1〜3年', genres: ['J-POP', 'R&B・ソウル'], artists: [], wantSongs: [], bio: '', drumlab: { days: null, bpm: null } },
        { id: 'u4', name: 'さき', initial: 'さ', role: 'guest', status: 'active', main: 'ベース', sub: '', level: '3年以上', genres: ['ファンク', 'ジャズ'], artists: [], wantSongs: [], bio: '外のセッション仲間です。', drumlab: null }
      ],
      rooms: [
        { id: 'r0', preset: 'free', name: 'Player Lab 本部', desc: 'コミュニティ全体のお知らせと年間イベント', visibility: 'admin', ownerId: 'u0', memo: '年間の予定はここでお知らせします。', members: [], muted: [], hidden: false, created: ago(60 * 24 * 30) },
        { id: 'r1', preset: 'session', name: '月例ジャムセッション', desc: '毎月のジャムセッション', visibility: 'public', ownerId: 'u0', memo: PRESETS[0].memo, members: ['u0', 'u1', 'u2', 'u3'], muted: [], hidden: false, created: ago(60 * 24 * 20) },
        { id: 'r2', preset: 'live', name: '発表会バンド「Low Tide」', desc: '春の発表会に出るバンド', visibility: 'invite', ownerId: 'u3', memo: 'リハ日:\n集合時間:\n持ち物: スティック、譜面\nセットリスト:\n出演順:', members: ['u1', 'u2', 'u3'], muted: [], hidden: false, created: ago(60 * 24 * 10) },
        { id: 'r4', preset: 'band', name: 'ファンクバンド メンバー募集', desc: '夏のライブに向けてファンクバンドを組みます', visibility: 'invite', ownerId: 'u1', memo: '募集パート: Ba / Key\n目標の本番日: 夏のライブ\nやりたい曲:', members: ['u1', 'u2'], muted: [], hidden: false, created: ago(60 * 24 * 2) },
        { id: 'r5', preset: 'studio', name: '日曜朝の基礎練スタジオ', desc: '月2回、朝に集まって基礎練', visibility: 'invite', ownerId: 'u1', memo: 'スタジオ: スタジオB\n費用の割り勘: 1人500円', members: ['u1', 'u3'], muted: [], hidden: false, created: ago(60 * 24 * 6) },
        { id: 'r3', preset: 'session', name: 'ファンク研究会', desc: 'ファンクの曲だけを集めたセッション', visibility: 'invite', ownerId: 'u2', memo: '曲リスト:\n- \n- ', members: ['u2', 'u4'], muted: [], hidden: false, created: ago(60 * 24 * 3) }
      ],
      messages: [
        { id: 'm1', roomId: 'r0', userId: 'u0', text: '全体セッションの出欠を受け付けています。締切までに回答をお願いします。', ts: ago(180), important: true },
        { id: 'm2', roomId: 'r1', userId: 'u0', text: '次回もよろしくお願いします。', ts: ago(60 * 26), important: false },
        { id: 'm3', roomId: 'r1', userId: 'u2', text: '次回の曲リストを貼りました。メモを見てください。', ts: ago(90), important: false },
        { id: 'm4', roomId: 'r1', userId: 'u3', text: 'ボーカルで参加します!', ts: ago(40), important: false },
        { id: 'm5', roomId: 'r2', userId: 'u3', text: '来週のスタジオ、19時からで確定です。', ts: ago(60 * 5), important: false },
        { id: 'm7', roomId: 'r4', userId: 'u2', text: 'ベースはさきさんに声をかけてみます。', ts: ago(30), important: false },
        { id: 'm8', roomId: 'r5', userId: 'u3', text: '次回は9時からで大丈夫です。', ts: ago(60 * 8), important: false },
        { id: 'm6', roomId: 'r3', userId: 'u2', text: 'さきさん、ありがとう。曲を決めましょう。', ts: ago(60 * 20), important: false }
      ],
      events: [
        { id: 'e1', roomId: 'r1', title: '月例ジャムセッション', date: at(6, 18), place: 'スタジオA', deadline: at(3, 23), note: '', repeat: 'none' },
        { id: 'e2', roomId: 'r0', title: '全体セッション', date: at(19, 17), place: '[会場名]', deadline: at(16, 23), note: '一年の締めくくりです。', repeat: 'none' },
        { id: 'e4', roomId: 'r4', title: '顔合わせスタジオ', date: at(9, 20), place: 'スタジオC', deadline: at(6, 23), note: '', repeat: 'none' },
        { id: 'e5', roomId: 'r5', title: '日曜朝の基礎練', date: at(7, 9), place: 'スタジオB', deadline: at(5, 23), note: '隔週', repeat: 'biweekly' },
        { id: 'e3', roomId: 'r2', title: 'Low Tide スタジオ練習', date: at(4, 19), place: 'スタジオB', deadline: at(3, 12), note: '', repeat: 'none' }
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u0', answer: 0, part: 'Dr' },
        { eventId: 'e1', userId: 'u2', answer: 0, part: 'Gt' },
        { eventId: 'e1', userId: 'u3', answer: 0, part: 'Vo' },
        { eventId: 'e2', userId: 'u2', answer: 0, part: 'Gt' },
        { eventId: 'e2', userId: 'u3', answer: 1, part: 'Vo' },
        { eventId: 'e3', userId: 'u3', answer: 0, part: 'Vo' },
        { eventId: 'e4', userId: 'u1', answer: 0, part: 'Dr' },
        { eventId: 'e4', userId: 'u2', answer: 0, part: 'Gt' },
        { eventId: 'e5', userId: 'u1', answer: 0, part: 'Dr' },
        { eventId: 'e5', userId: 'u3', answer: 0, part: 'Vo' }
      ],
      invites: [
        { id: 'i1', roomId: 'r3', fromId: 'u2', toId: 'u1', note: '来月のセッション、ドラムで入りませんか?', status: 'sent', ts: ago(120) }
      ],
      links: [],
      reads: { u1: { r1: ago(60 * 24), r2: ago(60), r4: ago(60), r5: ago(60) } }
    };
  }

  var db = load();
  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) { var d = JSON.parse(raw); if (d && d.version === 1) return d; }
    } catch (e) { /* storage unavailable: run in memory */ }
    return seed();
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function me() { return userById(db.currentUserId); }
  function userById(id) { return db.users.find(function (u) { return u.id === id; }); }
  function roomById(id) { return db.rooms.find(function (r) { return r.id === id; }); }
  function eventById(id) { return db.events.find(function (e) { return e.id === id; }); }
  function presetById(id) { return PRESETS.find(function (p) { return p.id === id; }) || PRESETS[6]; }
  function isAdmin(u) { u = u || me(); return u && u.role === 'admin'; }
  function activeUsers() { return db.users.filter(function (u) { return u.status === 'active'; }); }
  var WD = ['日', '月', '火', '水', '木', '金', '土'];
  function fmtDate(iso) {
    var d = new Date(iso);
    return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ') ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function fmtDay(iso) { var d = new Date(iso); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function fmtAgo(iso) {
    var m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 1) return 'たった今';
    if (m < 60) return m + '分前';
    if (m < 60 * 24) return Math.floor(m / 60) + '時間前';
    return fmtDay(iso);
  }
  function toLocalInput(iso) {
    var d = new Date(iso); var off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  }
  function fromLocalInput(v) { return v ? new Date(v).toISOString() : null; }
  function avatarInner(u) { return u.photo ? '<img src="' + esc(u.photo) + '" alt="">' : esc(u.initial); }
  function avatar(u, cls) {
    if (!u) return '';
    return '<a href="#/profile/' + esc(u.id) + '" class="avatar ' + (cls || 'avatar-sm') + (u.role === 'guest' && !u.photo ? ' avatar-light' : '') + '" aria-label="' + esc(u.name) + 'のプロフィール">' + avatarInner(u) + '</a>';
  }
  function roleLabel(u) { return u.role === 'admin' ? '管理者' : u.role === 'guest' ? 'メンバー' : 'Drum Lab.生'; }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  // ---------- permissions ----------
  function roomMembers(room) {
    if (room.visibility === 'admin') return activeUsers().map(function (u) { return u.id; }); // 全員が自動加入
    return room.members.filter(function (id) { var u = userById(id); return u && u.status === 'active'; });
  }
  function isMember(room, u) { u = u || me(); return roomMembers(room).indexOf(u.id) >= 0; }
  function canView(room, u) {
    u = u || me();
    if (isAdmin(u)) return true; // 管理者は招待制ルームも閲覧できる
    if (room.hidden) return false;
    if (isMember(room, u)) return true;
    if (room.visibility === 'public') return true;
    return false;
  }
  function canPost(room, u) {
    u = u || me();
    if (room.visibility === 'admin') return isAdmin(u);
    return isMember(room, u);
  }
  function canJoinPublic(room, u) { u = u || me(); return room.visibility === 'public' && !isMember(room, u); }
  function myRooms(u) {
    u = u || me();
    return db.rooms.filter(function (r) { return !r.hidden && isMember(r, u); });
  }
  function visibleEvents(u) {
    u = u || me();
    return db.events.filter(function (e) { var r = roomById(e.roomId); return r && canView(r, u) && (isMember(r, u) || r.visibility === 'public'); })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
  }
  function upcoming(list) { var now = Date.now(); return list.filter(function (e) { return new Date(e.date).getTime() > now - DAY / 2; }); }

  // ---------- unread / news ----------
  function lastRead(roomId) { var r = db.reads[db.currentUserId] || {}; return r[roomId] || '1970-01-01T00:00:00.000Z'; }
  function markRead(roomId) { db.reads[db.currentUserId] = db.reads[db.currentUserId] || {}; db.reads[db.currentUserId][roomId] = new Date().toISOString(); save(); }
  function unreadCount(room) {
    var t = lastRead(room.id);
    return db.messages.filter(function (m) { return m.roomId === room.id && m.userId !== db.currentUserId && m.ts > t; }).length;
  }
  function myRsvp(eventId, userId) { return db.rsvps.find(function (r) { return r.eventId === eventId && r.userId === (userId || db.currentUserId); }); }
  function pendingInvites() { return db.invites.filter(function (i) { return i.toId === db.currentUserId && i.status === 'sent'; }); }
  function news() {
    var items = [];
    db.rooms.forEach(function (r) {
      if (r.hidden || !isMember(r)) return;
      var t = lastRead(r.id);
      db.messages.filter(function (m) { return m.roomId === r.id && m.important && m.ts > t && m.userId !== db.currentUserId; })
        .forEach(function (m) { items.push({ kind: 'important', ts: m.ts, room: r, msg: m }); });
    });
    pendingInvites().forEach(function (i) { items.push({ kind: 'invite', ts: i.ts, invite: i }); });
    upcoming(visibleEvents()).forEach(function (e) {
      var r = roomById(e.roomId);
      if (!isMember(r)) return;
      if (!myRsvp(e.id) && new Date(e.deadline || e.date).getTime() > Date.now()) items.push({ kind: 'rsvp', ts: e.date, event: e });
    });
    myRooms().forEach(function (r) {
      var n = unreadCount(r);
      var hasImportantOnly = db.messages.filter(function (m) { return m.roomId === r.id && m.ts > lastRead(r.id) && m.userId !== db.currentUserId && !m.important; }).length;
      if (n && hasImportantOnly) {
        var last = db.messages.filter(function (m) { return m.roomId === r.id; }).slice(-1)[0];
        items.push({ kind: 'chat', ts: last.ts, room: r, count: n, last: last });
      }
    });
    return items;
  }

  // ---------- event helpers ----------
  function eventOptions(e) {
    var r = roomById(e.roomId);
    if (r && r.visibility === 'admin') return PRESETS[0].options; // 全体イベントは 参加 / 見学 / 今回パス
    return presetById(r ? r.preset : 'free').options;
  }
  function greet() { var h = new Date().getHours(); return h < 5 ? 'こんばんは' : h < 11 ? 'おはようございます' : h < 18 ? 'こんにちは' : 'こんばんは'; }
  function eventUsesParts(e) { var r = roomById(e.roomId); return r && (presetById(r.preset).parts || r.visibility === 'admin'); }
  function partCounts(e) {
    var counts = {}; PART_OPTIONS.forEach(function (p) { counts[p] = 0; });
    var watch = 0;
    db.rsvps.filter(function (r) { return r.eventId === e.id; }).forEach(function (r) {
      if (r.answer === 0) counts[r.part || 'その他'] = (counts[r.part || 'その他'] || 0) + 1;
      if (r.answer === 1 && eventOptions(e)[1] === '見学') watch++;
    });
    return { counts: counts, watch: watch };
  }
  function answerCounts(e) {
    var opts = eventOptions(e); var c = opts.map(function () { return 0; });
    db.rsvps.filter(function (r) { return r.eventId === e.id; }).forEach(function (r) { if (c[r.answer] != null) c[r.answer]++; });
    return c;
  }
  function partsHtml(e) {
    if (eventUsesParts(e)) {
      var pc = partCounts(e); var out = '';
      PARTS.forEach(function (p) {
        var n = pc.counts[p];
        out += '<span class="chip' + (n === 0 ? ' chip-need' : '') + '">' + p + ' ' + n + (n === 0 ? ' 募集中' : '') + '</span>';
      });
      if (pc.counts['その他']) out += '<span class="chip">その他 ' + pc.counts['その他'] + '</span>';
      if (pc.watch) out += '<span class="chip">見学 ' + pc.watch + '</span>';
      return '<div class="parts">' + out + '</div>';
    }
    var opts = eventOptions(e); var c = answerCounts(e);
    return '<div class="parts">' + opts.map(function (o, i) { return '<span class="chip">' + esc(o) + ' ' + c[i] + '</span>'; }).join('') + '</div>';
  }
  function rsvpHtml(e) {
    var r = roomById(e.roomId);
    if (!isMember(r)) {
      if (canJoinPublic(r)) return '<button class="btn btn-sm" data-join="' + esc(r.id) + '">ルームに参加して回答</button>';
      return '<span class="muted small">メンバーのみ回答できます</span>';
    }
    var mine = myRsvp(e.id); var opts = eventOptions(e);
    if (mine) {
      var label = opts[mine.answer] + (eventUsesParts(e) && mine.answer === 0 ? '(' + mine.part + ')' : '');
      return '<div class="row"><span class="chip chip-good">' + esc(label) + 'で回答済み</span><button class="link-btn" data-rsvp-edit="' + esc(e.id) + '">変更する</button></div>';
    }
    return '<div class="rsvp-buttons">' + opts.map(function (o, i) {
      return '<button class="btn ' + (i === 0 ? 'btn-accent' : '') + '" data-rsvp="' + esc(e.id) + '" data-answer="' + i + '">' + esc(o) + '</button>';
    }).join('') + '</div>';
  }
  function eventCard(e, opts) {
    opts = opts || {};
    var r = roomById(e.roomId);
    return '<article class="card event-card">' +
      '<div class="xsmall muted">' + fmtDate(e.date) + ' ・ ' + esc(e.place || '場所未定') + (opts.showRoom ? ' ・ <a href="#/room/' + esc(r.id) + '">' + esc(r.name) + '</a>' : '') + '</div>' +
      '<a class="event-title" href="#/event/' + esc(e.id) + '">' + esc(e.title) + '</a>' +
      partsHtml(e) + rsvpHtml(e) +
      '<div class="between" style="align-items:center">' + (e.deadline ? '<span class="xsmall muted">締切 ' + fmtDate(e.deadline) + '</span>' : '<span></span>') +
      (canDeleteEvent(e) ? '<button type="button" class="link-btn link-danger" data-del-event="' + esc(e.id) + '">削除</button>' : '') + '</div>' +
      '</article>';
  }

  // ---------- icons (inline SVG) ----------
  var ICON = {
    cal: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    chat: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    plus: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    user: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    drum: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="9" rx="8" ry="3"/><path d="M4 9v6c0 1.7 3.6 3 8 3s8-1.3 8-3V9M15 4l5-2M9 4L4 2"/></svg>',
    people: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/></svg>'
  };

  // ---------- 日時の入力(カレンダー + よく使う時間) ----------
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function nextDow(dow, weeksAhead) { var d = new Date(); d.setHours(0, 0, 0, 0); var add = (dow - d.getDay() + 7) % 7 || 7; d.setDate(d.getDate() + add + 7 * (weeksAhead || 0)); return d; }
  function whenFields(prefix, local, opts) {
    opts = opts || {};
    var date = local ? local.slice(0, 10) : '';
    var time = local ? local.slice(11, 16) : (opts.defaultTime || '19:00');
    var hh = time.slice(0, 2), mm = time.slice(3, 5);
    var hours = []; for (var h = 6; h <= 23; h++) hours.push(String(h).padStart(2, '0'));
    var mins = ['00', '15', '30', '45']; if (mins.indexOf(mm) < 0) mins.push(mm);
    return '<fieldset class="when"><legend class="small bold">' + esc(opts.label || '日時') + '</legend>' +
      '<div class="when-row"><label class="when-part"><span class="xsmall muted">日付</span><input type="date" name="' + prefix + '_date" value="' + esc(date) + '"' + (opts.required ? ' required' : '') + '></label>' +
      '<label class="when-part"><span class="xsmall muted">開始</span><span class="time-sel"><select name="' + prefix + '_h" aria-label="時">' + hours.map(function (x) { return '<option' + (x === hh ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select><span aria-hidden="true">:</span>' +
      '<select name="' + prefix + '_m" aria-label="分">' + mins.map(function (x) { return '<option' + (x === mm ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></span></label></div>' +
      (opts.hint ? '<small class="muted">' + esc(opts.hint) + '</small>' : '') + '</fieldset>';
  }
  function readWhen(fd, prefix) {
    var date = String(fd.get(prefix + '_date') || ''); if (!date) return '';
    return date + 'T' + fd.get(prefix + '_h') + ':' + fd.get(prefix + '_m');
  }
  function deadlineFields() {
    return '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">出欠の締切</legend><div class="checks">' +
      [['1', '前日'], ['3', '3日前'], ['7', '1週間前']].map(function (o) { return '<label class="check"><input type="radio" name="dl" value="' + o[0] + '"' + (o[0] === '3' ? ' checked' : '') + '> ' + o[1] + '</label>'; }).join('') + '</div></fieldset>';
  }

  // ---------- 画像 ----------
  // 試作版ではブラウザ内に保存するので、送る前に小さくします。
  function readImage(file, max, square, cb) {
    if (!file || !/^image\//.test(file.type)) { toast('画像ファイルを選んでください'); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sx = 0, sy = 0, sw = w, sh = h;
        if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; w = h = Math.min(max, s); }
        else { var k = Math.min(1, max / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k); }
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        cb(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () { toast('この画像は読み込めませんでした'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function msgPreview(m) { return m.hidden ? '(非表示の投稿)' : m.text || (m.image ? '画像を送りました' : ''); }
  function photoField(u) {
    return '<div class="field"><span>プロフィール画像</span><div class="row"><span id="photoPreview">' + avatar(u, 'avatar-lg') + '</span>' +
      '<label class="btn btn-sm">画像を選ぶ<input type="file" accept="image/*" id="photoInput" class="visually-hidden"></label>' +
      (u.photo ? '<button type="button" class="link-btn" data-photo-remove>画像を外す</button>' : '') + '</div><small>正方形に切り取って表示します</small></div>';
  }

  // ---------- pages ----------
  function newsRow(it) {
    var tag, title, sub, href;
    if (it.kind === 'important') { tag = '<span class="tag tag-dark">重要</span>'; title = it.msg.text; sub = it.room.name + ' ・ ' + fmtAgo(it.ts); href = '#/room/' + it.room.id; }
    else if (it.kind === 'invite') { var f = userById(it.invite.fromId), rr = roomById(it.invite.roomId); tag = '<span class="tag tag-accent">誘い</span>'; title = f.name + 'さんから「' + rr.name + '」へ'; sub = it.invite.note || '仲間に誘われています'; href = '#/invites'; }
    else if (it.kind === 'rsvp') { tag = '<span class="tag">出欠</span>'; title = it.event.title + ' ' + fmtDay(it.event.date) + ' 未回答'; sub = it.event.deadline ? '締切 ' + fmtDate(it.event.deadline) : ''; href = '#/event/' + it.event.id; }
    else { tag = '<span class="tag">会話</span>'; title = it.room.name + ' に' + it.count + '件'; sub = (userById(it.last.userId) || {}).name + ':' + msgPreview(it.last); href = '#/room/' + it.room.id; }
    return '<a class="list-row" href="' + href + '">' + tag + '<span class="grow"><span class="ellipsis bold small">' + esc(title) + '</span><span class="ellipsis xsmall muted">' + esc(sub) + '</span></span><span class="chev" aria-hidden="true">›</span></a>';
  }
  function roomRow(r) {
    var last = db.messages.filter(function (m) { return m.roomId === r.id; }).slice(-1)[0];
    var n = isMember(r) ? unreadCount(r) : 0;
    var lastText = last ? (userById(last.userId) || {}).name + ':' + msgPreview(last) : r.desc;
    return '<a class="list-row" href="#/room/' + esc(r.id) + '"><span class="room-icon">' + esc(r.visibility === 'admin' ? '本部' : presetById(r.preset).short) + '</span>' +
      '<span class="grow"><span class="ellipsis bold">' + esc(r.name) + '</span><span class="ellipsis small muted">' + esc(lastText) + '</span></span>' +
      '<span class="xsmall muted">' + VIS_LABEL[r.visibility] + '</span>' + (n ? '<span class="badge">' + n + '</span>' : '') + '</a>';
  }
  function presetGrid(linkMode) {
    return PRESETS.map(function (p) {
      return linkMode ? '<a class="preset" href="#/new/' + p.id + '"><span class="preset-name">' + esc(p.name) + '</span><span class="preset-desc">' + esc(p.desc) + '</span></a>'
        : '<button type="button" class="preset" data-preset="' + p.id + '"><span class="preset-name">' + esc(p.name) + '</span><span class="preset-desc">' + esc(p.desc) + '</span></button>';
    }).join('');
  }
  function labPanel(u) {
    if (!u.drumlab) return '<div class="lab"><span class="lab-label">Drum Lab.アプリ</span><span class="small">Drum Lab.生になると、練習記録がここに表示されます</span></div>';
    var d = u.drumlab.days == null ? '—' : u.drumlab.days, b = u.drumlab.bpm == null ? '—' : u.drumlab.bpm;
    return '<div class="lab"><span class="lab-label">Drum Lab.アプリの練習記録</span><div class="row" style="gap:28px"><div><div class="lab-num">' + esc(d) + '</div><div class="lab-label">今月の練習日</div></div><div><div class="lab-num">' + esc(b) + '</div><div class="lab-label">最高BPM</div></div></div><span class="lab-label">本番ではDrum Lab.アプリの記録が自動で入ります</span></div>';
  }
  function profileCard(u) {
    return '<section class="card stack"><div class="row">' + avatar(u, 'avatar-lg') + '<div><div class="bold" style="font-size:17px">' + esc(u.name) + '</div><div class="small muted">' + esc(u.main) + (u.sub ? '(サブ:' + esc(u.sub) + ')' : '') + '・' + esc(u.level) + '</div></div></div>' +
      '<div class="row" style="gap:6px">' + u.genres.map(function (g) { return '<span class="chip-outline">' + esc(g) + '</span>'; }).join('') + '</div>' +
      labPanel(u) + '<a href="#/me" class="small bold">プロフィールを編集</a></section>';
  }

  // ホームの主役:自分が立ち上げたプロジェクト → 進行中のプロジェクト
  function nextEvent(r) {
    var now = Date.now() - DAY / 2;
    return db.events.filter(function (e) { return e.roomId === r.id && new Date(e.date).getTime() > now; })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); })[0];
  }
  function projectCard(r, owned) {
    var ev = nextEvent(r);
    var n = unreadCount(r);
    var last = db.messages.filter(function (m) { return m.roomId === r.id; }).slice(-1)[0];
    var members = roomMembers(r).map(userById);
    var evHtml = '';
    if (ev) {
      var mine = myRsvp(ev.id);
      var status;
      if (owned) {
        var answered = db.rsvps.filter(function (x) { return x.eventId === ev.id; }).map(function (x) { return x.userId; });
        var waiting = roomMembers(r).filter(function (id) { return answered.indexOf(id) < 0; }).length;
        status = waiting ? '<span class="chip chip-need">未回答 ' + waiting + '人</span>' : '<span class="chip chip-good">全員回答済み</span>';
      } else {
        status = mine ? '<span class="chip chip-good">' + esc(eventOptions(ev)[mine.answer]) + '</span>' : '<span class="chip chip-need">出欠 未回答</span>';
      }
      var need = '';
      if (eventUsesParts(ev)) {
        var pc = partCounts(ev).counts;
        var missing = PARTS.filter(function (p) { return pc[p] === 0; });
        if (missing.length) need = '<span class="xsmall" style="color:var(--accent-dark)">' + missing.join('・') + ' 募集中</span>';
      }
      evHtml = '<div class="proj-event"><span class="proj-date">' + fmtDate(ev.date) + '</span><span class="small ellipsis">' + esc(ev.place || '場所未定') + '</span><div class="row" style="gap:6px">' + status + need + '</div></div>';
    } else {
      evHtml = '<div class="proj-event muted small">次の予定はまだありません</div>';
    }
    return '<a class="proj" href="#/room/' + esc(r.id) + '">' +
      '<div class="between" style="align-items:center"><span class="xsmall muted">' + esc(presetById(r.preset).name) + ' ・ ' + VIS_LABEL[r.visibility] + '</span>' + (n ? '<span class="badge">' + n + '</span>' : '') + '</div>' +
      '<span class="proj-name">' + esc(r.name) + '</span>' + evHtml +
      '<span class="small ellipsis muted">' + (last ? esc((userById(last.userId) || {}).name + ':' + msgPreview(last)) : 'まだ会話はありません') + '</span>' +
      '<span class="proj-members">' + members.slice(0, 5).map(function (m) { return '<span class="mini' + (m.role === 'guest' && !m.photo ? ' light' : '') + '" title="' + esc(m.name) + '">' + avatarInner(m) + '</span>'; }).join('') + (members.length > 5 ? '<span class="xsmall muted">+' + (members.length - 5) + '</span>' : '') + '<span class="xsmall muted" style="margin-left:6px">' + members.length + '人</span></span>' +
      '</a>';
  }
  function pageHome() {
    var u = me();
    var projects = myRooms().filter(function (r) { return r.visibility !== 'admin'; });
    var owned = projects.filter(function (r) { return r.ownerId === u.id; });
    var joined = projects.filter(function (r) { return r.ownerId !== u.id; });
    function byActivity(a, b) {
      var la = (db.messages.filter(function (m) { return m.roomId === a.id; }).slice(-1)[0] || { ts: a.created }).ts;
      var lb = (db.messages.filter(function (m) { return m.roomId === b.id; }).slice(-1)[0] || { ts: b.created }).ts;
      return lb < la ? -1 : lb > la ? 1 : 0;
    }
    owned.sort(byActivity); joined.sort(byActivity);
    var items = news();
    var important = items.filter(function (i) { return i.kind === 'important'; })[0];
    var invites = items.filter(function (i) { return i.kind === 'invite'; }).length;
    var bar = '';
    if (items.length) {
      bar = '<a class="newsbar" href="#/news"><span class="tag ' + (important ? 'tag-dark' : 'tag-accent') + '">' + (important ? '重要' : 'お知らせ') + '</span>' +
        '<span class="grow ellipsis small">' + esc(important ? important.msg.text : invites ? '仲間からの誘いが' + invites + '件届いています' : 'お知らせが' + items.length + '件あります') + '</span>' +
        '<span class="xsmall muted" style="white-space:nowrap">ほか ' + (items.length - 1) + '件 ›</span></a>';
    }
    var newCard = '<a class="proj proj-new" href="#/new"><span class="icon-box">' + ICON.plus + '</span><span class="bold">新しく立ち上げる</span><span class="xsmall muted">セッション会・バンド結成など7種類から選ぶだけ</span></a>';
    return '<div class="stack-lg">' + bar +
      '<div class="between" style="align-items:center"><h1>' + greet() + '、' + esc(u.name) + 'さん</h1><a class="btn btn-accent btn-pill home-new" href="#/new">＋ 新しく立ち上げる</a></div>' +
      '<section class="stack"><div class="between"><h2>自分が立ち上げたプロジェクト <span class="muted small">' + owned.length + '</span></h2></div>' +
      '<div class="proj-grid">' + owned.map(function (r) { return projectCard(r, true); }).join('') + newCard + '</div></section>' +
      '<section class="stack"><div class="between"><h2>進行中のプロジェクト <span class="muted small">' + joined.length + '</span></h2><a class="small" href="#/rooms">参加できるルームを探す</a></div>' +
      (joined.length ? '<div class="proj-grid">' + joined.map(function (r) { return projectCard(r, false); }).join('') + '</div>' : '<p class="empty">参加中のプロジェクトはありません。仲間に誘われると、ここに並びます。</p>') + '</section>' +
      '<nav class="quick" aria-label="そのほか">' +
      '<a href="#/events">' + ICON.cal + 'イベント</a><a href="#/friends">' + ICON.people + '仲間</a><a href="#/profile/' + esc(u.id) + '">' + ICON.user + 'プロフィール</a><a href="#/drumlab">' + ICON.drum + 'Drum Lab.アプリ</a><a href="#/room/r0">' + ICON.chat + 'Player Lab 本部</a>' +
      (isAdmin() ? '<a href="#/admin">' + ICON.user + '管理</a>' : '') + '</nav></div>';
  }
  function pageNews() {
    var items = news(); var inv = pendingInvites();
    return backLink() + '<h1 style="margin-bottom:16px">お知らせ</h1><div class="stack-lg">' +
      (inv.length ? '<section class="stack"><h2>届いた誘い</h2>' + inv.map(function (i) { return '<section class="card">' + inviteBlock(i) + '</section>'; }).join('') + '</section>' : '') +
      '<section class="stack"><h2>新着</h2>' + (items.length ? '<div class="list">' + items.filter(function (i) { return i.kind !== 'invite'; }).map(newsRow).join('') + '</div>' : '<p class="empty">新しいお知らせはありません</p>') + '</section></div>';
  }

  function inviteBlock(i) {
    var f = userById(i.fromId), r = roomById(i.roomId);
    return '<div class="stack"><div class="small"><b>' + esc(f.name) + '</b>さんから「' + esc(r.name) + '」に誘われています</div>' +
      (i.note ? '<div class="small" style="background:var(--ground);border-radius:10px;padding:8px 12px">' + esc(i.note) + '</div>' : '') +
      '<div class="row"><button class="btn btn-accent" style="flex:1" data-accept="' + esc(i.id) + '">入る</button><button class="btn" style="flex:1" data-decline="' + esc(i.id) + '">今回はやめておく</button></div></div>';
  }

  function backLink() { return '<a class="back" href="#/">← ホーム</a>'; }

  function pageRooms() {
    var mine = myRooms();
    var open = db.rooms.filter(function (r) { return !r.hidden && canJoinPublic(r); });
    var adminOnly = isAdmin() ? db.rooms.filter(function (r) { return !isMember(r) && r.visibility === 'invite'; }) : [];
    return backLink() + '<div class="page-head"><h1>ルーム</h1><a class="btn btn-accent btn-pill" href="#/new">＋ プロジェクトを始める</a></div>' +
      '<div class="stack-lg"><section class="stack"><h2>参加中</h2>' + (mine.length ? '<div class="list">' + mine.map(roomRow).join('') + '</div>' : '<p class="empty">参加中のルームはありません</p>') + '</section>' +
      (open.length ? '<section class="stack"><h2>参加できる公開ルーム</h2><div class="list">' + open.map(roomRow).join('') + '</div></section>' : '') +
      (adminOnly.length ? '<section class="stack"><h2>招待制ルーム(管理者として閲覧可)</h2><div class="list">' + adminOnly.map(roomRow).join('') + '</div></section>' : '') +
      '</div>';
  }

  var roomTab = {};
  function pageRoom(id) {
    var r = roomById(id);
    if (!r || !canView(r)) return backLink() + '<p class="empty">このルームは見られません。</p>';
    var member = isMember(r);
    if (member) markRead(r.id);
    var tab = roomTab[r.id] || 'chat';
    var p = presetById(r.preset);
    var head = '<a class="back" href="#/rooms">← ルーム一覧</a>' +
      '<div class="page-head"><div><div class="row" style="gap:8px"><span class="tag">' + VIS_LABEL[r.visibility] + '</span><span class="xsmall muted">' + esc(r.visibility === 'admin' ? '全員が自動で参加' : p.name) + '</span></div><h1>' + esc(r.name) + '</h1>' + (r.desc ? '<div class="small muted">' + esc(r.desc) + '</div>' : '') + '</div>' +
      '<div class="row">' +
      (member && r.visibility !== 'admin' ? '<button class="btn" data-invite-room="' + esc(r.id) + '">仲間を誘う</button>' : '') +
      (canJoinPublic(r) ? '<button class="btn btn-accent" data-join="' + esc(r.id) + '">このルームに参加</button>' : '') +
      (r.visibility === 'admin' ? '<button class="btn" data-mute="' + esc(r.id) + '">' + (r.muted.indexOf(db.currentUserId) >= 0 ? '通知をオンにする' : '通知をオフにする') + '</button>' : '') +
      (member && r.visibility !== 'admin' && r.ownerId !== db.currentUserId ? '<button class="btn" data-leave="' + esc(r.id) + '">退出</button>' : '') +
      (canDeleteRoom(r) ? '<button class="btn btn-danger-outline" data-del-room="' + esc(r.id) + '">ルームを削除</button>' : '') +
      '</div></div>' +
      (!member && isAdmin() ? '<p class="admin-view">管理者として閲覧しています(このルームのメンバーではありません)</p>' : '');
    var tabs = [['chat', 'チャット'], ['events', 'イベント'], ['memo', 'メモ'], ['members', 'メンバー']];
    var tabsHtml = '<div class="tabs" role="tablist">' + tabs.map(function (t) {
      return '<button class="tab' + (t[0] === tab ? ' active' : '') + '" role="tab" aria-selected="' + (t[0] === tab) + '" data-tab="' + t[0] + '" data-room="' + esc(r.id) + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    var body = '';
    if (tab === 'chat') {
      var msgs = db.messages.filter(function (m) { return m.roomId === r.id; });
      body = '<div class="chat" id="chat">' + (msgs.length ? msgs.map(function (m) {
        if (m.system) return '<div class="msg-system">' + esc(m.text) + '<span class="xsmall"> ・ ' + fmtAgo(m.ts) + '</span></div>';
        var u = userById(m.userId) || { name: '退会したユーザー', initial: '?' };
        if (m.hidden && !isAdmin()) return '<div class="msg-system">この投稿は管理者により非表示になりました</div>';
        var hideBtn = isAdmin() && m.userId !== db.currentUserId ? ' <button type="button" class="link-btn link-danger" data-hide-msg="' + esc(m.id) + '">' + (m.hidden ? '元に戻す' : '非表示') + '</button>' : '';
        return '<div class="msg' + (m.userId === db.currentUserId ? ' mine' : '') + (m.important ? ' important' : '') + '">' + avatar(u) +
          '<div class="msg-body"><div class="msg-meta">' + esc(u.name) + ' ・ ' + fmtAgo(m.ts) + (m.important ? ' ・ <b>重要</b>' : '') + (m.hidden ? ' ・ <b>非表示中</b>' : '') + hideBtn + '</div>' + (m.text ? '<div class="msg-text">' + esc(m.text) + '</div>' : '') + (m.image ? '<button type="button" class="msg-img" data-view-img="' + esc(m.id) + '" aria-label="画像を大きく見る"><img src="' + esc(m.image) + '" alt="送られた画像"></button>' : '') + '</div></div>';
      }).join('') : '<p class="empty">まだメッセージはありません。最初のひとことをどうぞ。</p>') + '</div>';
      if (canPost(r)) {
        body += '<form class="composer" data-post="' + esc(r.id) + '"><label class="sr" style="position:absolute;left:-9999px" for="msgInput">メッセージ</label><label class="btn img-btn" title="画像を送る"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/></svg><span class="visually-hidden">画像を送る</span><input type="file" accept="image/*" id="chatImage" class="visually-hidden" data-room="' + esc(r.id) + '"></label><textarea id="msgInput" name="text" placeholder="メッセージを入力(Ctrl+Enterで送信)" required></textarea>' +
          (r.visibility === 'admin' ? '<label class="check" style="min-height:44px"><input type="checkbox" name="important"> 重要</label>' : '') +
          '<button class="btn btn-accent" type="submit">送信</button></form>';
      } else if (r.visibility === 'admin') {
        body += '<p class="small muted">このルームに投稿できるのは管理者だけです。イベントの出欠は「イベント」タブから回答できます。</p>';
      } else if (canJoinPublic(r)) {
        body += '<p class="small muted">参加すると発言できます。</p>';
      }
    } else if (tab === 'events') {
      var evs = db.events.filter(function (e) { return e.roomId === r.id; }).sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
      body = '<div class="stack">' + ((member && r.visibility !== 'admin') || (r.visibility === 'admin' && isAdmin()) ? '<div><button class="btn btn-dark" data-new-event="' + esc(r.id) + '">＋ イベントを追加</button></div>' : '') +
        (evs.length ? '<div class="grid-2">' + evs.map(function (e) { return eventCard(e); }).join('') + '</div>' : '<p class="empty">イベントはまだありません</p>') + '</div>';
    } else if (tab === 'memo') {
      var canEdit = member && (r.visibility !== 'admin' || isAdmin());
      body = '<div class="stack"><p class="small muted">譜面・セットリスト・連絡事項など、みんなが見返す情報を置いておく場所です。</p>' +
        (canEdit ? '<form class="stack" data-memo="' + esc(r.id) + '"><textarea name="memo" rows="10" aria-label="メモ">' + esc(r.memo) + '</textarea><div><button class="btn btn-dark" type="submit">メモを保存</button></div></form>' : '<div class="memo">' + esc(r.memo || 'メモはまだありません') + '</div>') + '</div>';
    } else {
      var ms = roomMembers(r).map(userById);
      body = '<div class="list">' + ms.map(function (u) {
        return '<div class="list-row">' + avatar(u) + '<span class="grow"><span class="bold small">' + esc(u.name) + (u.id === r.ownerId ? ' <span class="tag">作成者</span>' : '') + '</span><span class="ellipsis xsmall muted">' + esc(u.main) + '・' + roleLabel(u) + '</span></span></div>';
      }).join('') + '</div>' + (r.visibility !== 'admin' && (isMember(r) || isAdmin()) ? '<div style="margin-top:14px"><button class="btn" data-link="' + esc(r.id) + '">招待リンクを作る(まだ登録していない仲間向け)</button></div>' : '');
    }
    return head + tabsHtml + body;
  }

  function pageEvents() {
    var list = upcoming(visibleEvents());
    var past = visibleEvents().filter(function (e) { return list.indexOf(e) < 0; });
    return backLink() + '<div class="page-head"><h1>イベント</h1></div><div class="stack-lg">' +
      (list.length ? '<div class="grid-2">' + list.map(function (e) { return eventCard(e, { showRoom: true }); }).join('') + '</div>' : '<p class="empty">これからのイベントはありません</p>') +
      (past.length ? '<section class="stack"><h2>終わったイベント</h2><div class="list">' + past.reverse().map(function (e) { return '<a class="list-row" href="#/event/' + esc(e.id) + '"><span class="grow"><span class="bold small">' + esc(e.title) + '</span><span class="xsmall muted ellipsis">' + fmtDate(e.date) + '</span></span></a>'; }).join('') + '</div></section>' : '') + '</div>';
  }

  function pageEvent(id) {
    var e = eventById(id); var r = e && roomById(e.roomId);
    if (!e || !canView(r)) return backLink() + '<p class="empty">このイベントは見られません。</p>';
    var opts = eventOptions(e);
    var answers = db.rsvps.filter(function (x) { return x.eventId === e.id; });
    var answered = answers.map(function (a) { return a.userId; });
    var notYet = roomMembers(r).filter(function (uid) { return answered.indexOf(uid) < 0; });
    return '<a class="back" href="#/room/' + esc(r.id) + '">← ' + esc(r.name) + '</a>' +
      '<div class="layout"><div class="layout-main stack-lg">' + eventCard(e) +
      (canDeleteEvent(e) ? '<div><button class="btn btn-danger-outline" data-del-event="' + esc(e.id) + '">このイベントを削除</button></div>' : '') +
      (e.note ? '<section class="card"><h2 style="font-size:16px">メモ</h2><p style="white-space:pre-wrap;margin:8px 0 0">' + esc(e.note) + '</p></section>' : '') +
      '<section class="stack"><h2>回答</h2><div class="list">' + (answers.length ? answers.map(function (a) {
        var u = userById(a.userId); if (!u) return '';
        return '<div class="list-row">' + avatar(u) + '<span class="grow"><span class="bold small">' + esc(u.name) + '</span>' + (a.comment ? '<span class="xsmall muted ellipsis">' + esc(a.comment) + '</span>' : '') + '</span><span class="chip">' + esc(opts[a.answer]) + (eventUsesParts(e) && a.answer === 0 ? '・' + esc(a.part) : '') + '</span></div>';
      }).join('') : '<p class="empty" style="padding:12px 16px">まだ回答はありません</p>') + '</div></section></div>' +
      '<aside class="layout-side stack"><section class="card stack"><h2 style="font-size:16px">未回答(' + notYet.length + '人)</h2>' +
      (notYet.length ? '<div class="row" style="gap:6px">' + notYet.map(function (uid) { return avatar(userById(uid)); }).join('') + '</div><p class="xsmall muted">本番では締切の前日に未回答の人へ自動でお知らせします。</p>' : '<p class="small muted">全員が回答しました</p>') +
      '</section></aside></div>';
  }

  var wizard = null;
  function pageNew(presetId) {
    if (!wizard || (presetId && wizard.preset !== presetId && wizard.step === 1)) wizard = { step: presetId ? 2 : 1, preset: presetId || null, data: {} };
    var steps = '<div class="steps"><span class="step' + (wizard.step === 1 ? ' on' : '') + '">1 何をやる?</span><span class="step' + (wizard.step === 2 ? ' on' : '') + '">2 いつ・どこで</span><span class="step' + (wizard.step === 3 ? ' on' : '') + '">3 仲間を誘う</span></div>';
    var head = backLink() + '<h1 style="margin-bottom:12px">プロジェクトを始める</h1>' + steps;
    if (wizard.step === 1) {
      return head + '<p class="small muted">やりたいことを1つ選ぶと、ルーム・出欠の選択肢・メモのひな形が自動で用意されます。</p><div class="grid-4">' + presetGrid(false) + '</div>';
    }
    var p = presetById(wizard.preset);
    if (wizard.step === 2) {
      var d = wizard.data;
      var vis = d.visibility || p.visibility;
      return head + '<form class="card stack" id="wizForm" style="max-width:640px">' +
        '<div class="row"><span class="tag tag-accent">' + esc(p.name) + '</span><button type="button" class="link-btn" data-wiz-back>選び直す</button></div>' +
        '<label class="field"><span>ルームの名前</span><input type="text" name="name" required value="' + esc(d.name || p.name) + '"></label>' +
        whenFields('w', d.date || '', { hint: '日付を空欄にすると、日時はあとから決められます' }) +
        (p.id === 'studio' ? '<label class="field"><span>繰り返し</span><select name="repeat"><option value="none">なし</option><option value="weekly">毎週</option><option value="biweekly">隔週</option></select></label>' : '') +
        '<label class="field"><span>場所</span><input type="text" name="place" value="' + esc(d.place || '') + '" placeholder="例: スタジオA"></label>' +
        '<label class="field"><span>ひとこと</span><input type="text" name="desc" value="' + esc(d.desc || '') + '" placeholder="例: 春の発表会に向けたバンドです"></label>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold" style="margin-bottom:6px">公開範囲</legend><div class="checks">' +
        '<label class="check"><input type="radio" name="visibility" value="public"' + (vis === 'public' ? ' checked' : '') + '> 公開(コミュニティの誰でも参加)</label>' +
        '<label class="check"><input type="radio" name="visibility" value="invite"' + (vis === 'invite' ? ' checked' : '') + '> 招待制(誘った人だけ)</label></div></fieldset>' +
        '<div class="small muted">出欠の選択肢: ' + p.options.map(esc).join(' / ') + (p.parts ? '(パート別に集計)' : '') + '</div>' +
        '<div class="row"><button class="btn btn-accent" type="submit">次へ</button></div></form>';
    }
    var others = activeUsers().filter(function (u) { return u.id !== db.currentUserId; });
    return head + '<form class="card stack" id="wizInvite" style="max-width:640px"><p class="small">誘いたい仲間を選んでください。あとからルームの中でも誘えます。</p>' +
      '<div class="checks">' + others.map(function (u) { return '<label class="check"><input type="checkbox" name="to" value="' + esc(u.id) + '"> ' + esc(u.name) + '(' + esc(u.main) + ')</label>'; }).join('') + '</div>' +
      '<label class="field"><span>ひとこと</span><input type="text" name="note" placeholder="例: 一緒にやりませんか?"></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">ルームを作る</button><button class="link-btn" type="button" data-wiz-prev>戻る</button></div></form>';
  }

  function pageProfile(id) {
    var u = userById(id);
    if (!u) return backLink() + '<p class="empty">見つかりません。</p>';
    var mineRooms = myRooms(u).filter(function (r) { return r.visibility !== 'admin'; });
    var isMe = u.id === db.currentUserId;
    return backLink() + '<div class="layout"><div class="layout-main stack-lg"><section class="card stack">' +
      '<div class="row">' + avatar(u, 'avatar-lg') + '<div style="flex:1"><h1>' + esc(u.name) + '</h1><div class="small muted">' + roleLabel(u) + '</div></div>' +
      (isMe ? '<a class="btn" href="#/me">編集</a><button class="btn" data-logout>ログアウト</button>' : '<button class="btn btn-accent" data-want="' + esc(u.id) + '">一緒にやりたい</button>') + '</div>' +
      (u.bio ? '<p style="margin:0">' + esc(u.bio) + '</p>' : '') +
      '<div class="table-wrap"><table><tbody>' +
      '<tr><th>担当楽器</th><td>' + esc(u.main) + (u.sub ? '(サブ:' + esc(u.sub) + ')' : '') + '</td></tr>' +
      '<tr><th>経験</th><td>' + esc(u.level) + '</td></tr>' +
      '<tr><th>好きなジャンル</th><td>' + (u.genres.length ? u.genres.map(function (g) { return '<span class="chip-outline">' + esc(g) + '</span>'; }).join(' ') : '—') + '</td></tr>' +
      '<tr><th>好きなアーティスト・曲</th><td>' + (u.artists.length ? u.artists.map(esc).join('、') : '—') + '</td></tr>' +
      '<tr><th>今やってみたい曲</th><td>' + (u.wantSongs.length ? u.wantSongs.map(esc).join('、') : '—') + '</td></tr>' +
      '</tbody></table></div></section>' +
      '<section class="stack"><h2>活動中のバンド・プロジェクト</h2>' + (mineRooms.length ? '<div class="list">' + mineRooms.map(function (r) { return canView(r) ? roomRow(r) : '<div class="list-row"><span class="room-icon">' + esc(presetById(r.preset).short) + '</span><span class="grow bold small">' + esc(r.name) + '</span><span class="xsmall muted">招待制</span></div>'; }).join('') + '</div>' : '<p class="empty">まだありません</p>') + '</section>' +
      '</div><aside class="layout-side">' + labPanel(u) + '</aside></div>';
  }

  function pageMe() {
    var u = me();
    function checks(name, list, sel, type) {
      return '<div class="checks">' + list.map(function (x) { return '<label class="check"><input type="' + (type || 'checkbox') + '" name="' + name + '" value="' + esc(x) + '"' + (sel.indexOf(x) >= 0 ? ' checked' : '') + '> ' + esc(x) + '</label>'; }).join('') + '</div>';
    }
    return backLink() + '<h1 style="margin-bottom:16px">プロフィールを編集</h1><form class="card stack" id="meForm" style="max-width:720px">' +
      photoField(u) + '<label class="field"><span>表示名</span><input type="text" name="name" required value="' + esc(u.name) + '"></label>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">担当楽器(メイン)</legend>' + checks('main', INSTRUMENTS, [u.main], 'radio') + '</fieldset>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">サブ楽器</legend>' + checks('sub', ['なし'].concat(INSTRUMENTS), [u.sub || 'なし'], 'radio') + '</fieldset>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">経験</legend>' + checks('level', LEVELS, [u.level], 'radio') + '</fieldset>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">好きなジャンル(いくつでも)</legend>' + checks('genres', GENRES, u.genres) + '</fieldset>' +
      '<label class="field"><span>好きなアーティスト・曲</span><input type="text" name="artists" value="' + esc(u.artists.join('、')) + '"><small>「、」で区切って最大5つ</small></label>' +
      '<label class="field"><span>今やってみたい曲</span><input type="text" name="wantSongs" value="' + esc(u.wantSongs.join('、')) + '"><small>「、」で区切って最大3曲。セッション会の曲決めに使われます</small></label>' +
      '<label class="field"><span>ひとこと(140字まで)</span><textarea name="bio" maxlength="140">' + esc(u.bio) + '</textarea></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">保存</button></div></form>';
  }

  function pageFriends() {
    var u = me();
    var f = pageFriends.filter || { inst: '', genre: '' };
    var list = activeUsers().filter(function (x) {
      if (x.id === u.id) return false;
      if (f.inst && x.main !== f.inst && x.sub !== f.inst) return false;
      if (f.genre && x.genres.indexOf(f.genre) < 0) return false;
      return true;
    });
    return backLink() + '<div class="page-head"><h1>仲間</h1></div>' +
      '<form class="row" id="friendFilter" style="margin-bottom:16px"><label class="field" style="flex:1 1 180px"><span>楽器</span><select name="inst"><option value="">すべて</option>' + INSTRUMENTS.map(function (i) { return '<option' + (f.inst === i ? ' selected' : '') + '>' + esc(i) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" style="flex:1 1 180px"><span>ジャンル</span><select name="genre"><option value="">すべて</option>' + GENRES.map(function (g) { return '<option' + (f.genre === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></label></form>' +
      '<div class="grid-2">' + (list.length ? list.map(function (x) {
        var common = x.genres.filter(function (g) { return u.genres.indexOf(g) >= 0; });
        return '<div class="card stack"><div class="row">' + avatar(x) + '<div style="flex:1;min-width:0"><a class="bold" style="color:var(--ink)" href="#/profile/' + esc(x.id) + '">' + esc(x.name) + '</a><div class="xsmall muted">' + esc(x.main) + (x.sub ? '・' + esc(x.sub) : '') + '・' + esc(x.level) + '・' + roleLabel(x) + '</div></div></div>' +
          (common.length ? '<div class="xsmall">好きなジャンルが同じ: ' + common.map(esc).join('、') + '</div>' : '') +
          '<div><button class="btn btn-sm" data-want="' + esc(x.id) + '">一緒にやりたい</button></div></div>';
      }).join('') : '<p class="empty">条件に合う仲間はいません</p>') + '</div>';
  }

  function pageInvites() {
    var list = pendingInvites();
    return backLink() + '<h1 style="margin-bottom:16px">届いた誘い</h1>' + (list.length ? '<div class="stack">' + list.map(function (i) { return '<section class="card">' + inviteBlock(i) + '</section>'; }).join('') + '</div>' : '<p class="empty">いま届いている誘いはありません</p>');
  }

  function pageDrumLab() {
    var u = me();
    return backLink() + '<h1 style="margin-bottom:16px">Drum Lab.アプリ</h1><div class="stack" style="max-width:560px">' + labPanel(u) +
      '<p class="small muted">本番では、Drum Lab.生の練習記録(練習日数・最高BPMなど)をDrum Lab.アプリから読み込んで表示します。今後、ほかのアプリやサービスともここでつなげていく想定です。試作版ではまだつながっていません。</p></div>';
  }

  function pagePoster() {
    var applyUrl = location.href.split('#')[0] + '#/apply';
    return '<div class="poster-actions no-print"><a class="back" href="#/admin">← 管理</a><button class="btn btn-accent" data-print>印刷する</button></div>' +
      '<article class="poster"><div class="poster-head"><span class="brand-dot" aria-hidden="true"></span><span>Player Lab Community</span></div>' +
      '<h1>地元の演奏者コミュニティに<br>参加しませんか?</h1>' +
      '<p class="poster-lead">セッション会やバンドの募集、ライブの出欠まで。<br>地元で音楽をする人たちが集まる場所です。</p>' +
      '<div class="poster-qr">' + (window.qrSvg ? window.qrSvg(applyUrl, '参加申し込みページのQRコード') : '') + '</div>' +
      '<ol class="poster-steps"><li><b>読み取る</b>スマホのカメラでQRコードを読み取る</li><li><b>申し込む</b>名前・メール・担当楽器を入れる</li><li><b>参加する</b>確認ができたらメールでお知らせ</li></ol>' +
      '<p class="poster-url">' + esc(applyUrl) + '</p></article>';
  }
  function pageAdmin() {
    if (!isAdmin()) return backLink() + '<p class="empty">管理者だけが見られるページです。上の「表示ユーザー」で管理者に切り替えてください。</p>';
    var pending = db.users.filter(function (u) { return u.status === 'pending'; }).length;
    var applyUrl = location.href.split('#')[0] + '#/apply';
    var roomsOpts = db.rooms.filter(function (r) { return r.visibility !== 'admin' && !r.hidden; }).map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('');
    return backLink() + '<h1 style="margin-bottom:16px">管理</h1><div class="stack-lg">' +
      '<section class="stack"><h2>新しい人を迎える</h2><div class="grid-3 welcome-tools">' +
      '<div class="card stack"><span class="tag tag-accent" style="align-self:flex-start">招待リンク</span><h3>メンバーが誘う</h3><p class="small muted">各ルームの「仲間を誘う」から、メンバーなら誰でもリンクとQRコードを作れます。リンクから来た人は<b>承認なし</b>ですぐ参加できます。</p></div>' +
      '<div class="card stack"><span class="tag tag-dark" style="align-self:flex-start">会場のQRコード</span><h3>参加の申し込み</h3><div class="qr-mini">' + (window.qrSvg ? window.qrSvg(applyUrl, '参加申し込みページのQRコード') : '') + '</div><p class="small muted">セッション会やライブの会場に置きます。ここから来た人は<b>管理者が承認</b>します。</p><a class="btn btn-dark" href="#/poster">印刷用ページを開く</a></div>' +
      '<div class="card stack"><span class="tag" style="align-self:flex-start">管理者から</span><h3>メールで招待</h3><form class="stack" id="adminInviteForm"><label class="field"><span>メールアドレス</span><input type="email" name="email" required placeholder="player@example.com"></label><label class="field"><span>入ってもらうルーム</span><select name="room">' + roomsOpts + '</select></label><button class="btn" type="submit">招待リンクを作る</button></form><p class="xsmall muted">本番では、Wixの「サイトに招待」でこのリンク入りのメールを送ります。</p></div>' +
      '</div>' + (pending ? '<p class="small"><span class="chip chip-need">承認待ち ' + pending + '人</span> 下の「メンバー」で確認してください。</p>' : '') + '</section>' +
      '<section class="stack"><h2>ルーム</h2><div class="card table-wrap" style="padding:0"><table><thead><tr><th>ルーム</th><th>公開範囲</th><th>メンバー</th><th>作成者</th><th></th></tr></thead><tbody>' +
      db.rooms.map(function (r) {
        return '<tr><td><a href="#/room/' + esc(r.id) + '">' + esc(r.name) + '</a>' + (r.hidden ? ' <span class="tag">非表示中</span>' : '') + '</td><td>' + VIS_LABEL[r.visibility] + '</td><td>' + roomMembers(r).length + '人</td><td>' + esc((userById(r.ownerId) || {}).name) + '</td><td>' +
          (r.visibility === 'admin' ? '' : '<button class="btn btn-sm btn-danger-outline" data-del-room="' + esc(r.id) + '">削除</button> <button class="btn btn-sm" data-hide="' + esc(r.id) + '">' + (r.hidden ? '表示する' : '非表示にする') + '</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section class="stack"><h2>イベント</h2><p class="small muted">問題のあるイベントは、ここから削除できます。削除するとルームのチャットに理由が表示されます。</p>' +
      (db.events.length ? '<div class="card table-wrap" style="padding:0"><table><thead><tr><th>イベント</th><th>ルーム</th><th>日時</th><th>回答</th><th></th></tr></thead><tbody>' +
      db.events.slice().sort(function (a, b) { return new Date(a.date) - new Date(b.date); }).map(function (e) {
        var r = roomById(e.roomId) || { name: '—' };
        return '<tr><td><a href="#/event/' + esc(e.id) + '">' + esc(e.title) + '</a></td><td>' + esc(r.name) + '</td><td>' + fmtDate(e.date) + '</td><td>' + db.rsvps.filter(function (x) { return x.eventId === e.id; }).length + '人</td><td><button class="btn btn-sm btn-danger-outline" data-del-event="' + esc(e.id) + '">削除</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="empty">イベントはありません</p>') + '</section>' +
      '<section class="stack"><h2>メンバー</h2><p class="small muted">「一時停止」はあとで戻せます。荒らしや規約違反には「退会させる」を使います。</p><div class="card table-wrap" style="padding:0"><table><thead><tr><th>名前</th><th>区分</th><th>楽器</th><th>状態</th><th></th></tr></thead><tbody>' +
      db.users.map(function (u) {
        var st = u.status === 'active' ? '利用中' : u.status === 'pending' ? '<span class="chip chip-need">承認待ち</span>' : u.status === 'removed' ? '<span class="chip">退会(' + esc(u.removedReason || '') + ')</span>' : '利用停止';
        var act = u.role === 'admin' || u.status === 'removed' ? '' : u.status === 'pending' ? '<button class="btn btn-sm btn-accent" data-approve="' + esc(u.id) + '">承認する</button>' :
          '<div class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn btn-sm" data-suspend="' + esc(u.id) + '">' + (u.status === 'active' ? '一時停止' : '利用再開') + '</button><button class="btn btn-sm btn-danger-outline" data-remove-member="' + esc(u.id) + '">退会させる</button></div>';
        var extra = u.approvedBy === 'link' ? '<div class="xsmall muted">招待リンクで自動承認(' + esc((userById(u.invitedBy) || {}).name || '') + 'さんの紹介)</div>' : u.status === 'pending' ? '<div class="xsmall muted">' + (u.invitedRoom ? '招待: ' + esc((userById(u.invitedBy) || {}).name || '') + 'さん →「' + esc((roomById(u.invitedRoom) || {}).name || '') + '」' : '申し込み' + (u.applyNote ? ':' + esc(u.applyNote) : '')) + '</div>' : '';
        return '<tr><td>' + esc(u.name) + extra + '</td><td>' + roleLabel(u) + '</td><td>' + esc(u.main) + '</td><td>' + st + '</td><td>' + act + '</td></tr>';
      }).join('') + '</tbody></table></div></section>' +
      '<section class="stack"><h2>対応の記録</h2>' + ((db.modLog || []).length ? '<div class="list">' + db.modLog.slice(0, 30).map(function (l) {
        var label = { 'remove-member': '退会', 'delete-room': 'ルーム削除', 'delete-event': 'イベント削除', 'hide-message': '投稿を非表示', 'show-message': '投稿を元に戻す' }[l.action] || l.action;
        var who = l.targetId ? (userById(l.targetId) || {}).name || '' : '';
        return '<div class="list-row"><span class="tag">' + esc(label) + '</span><span class="grow"><span class="small bold ellipsis">' + esc((who ? who + ' ・ ' : '') + (l.detail || '')) + '</span><span class="xsmall muted">' + fmtDate(l.ts) + ' ・ ' + esc((userById(l.by) || {}).name || '') + '</span></span></div>';
      }).join('') + '</div>' : '<p class="empty">まだ記録はありません</p>') + '</section>' +
      '<section class="card stack"><h2 style="font-size:16px">管理者ルームに投稿する</h2><p class="small muted">全メンバーに届くお知らせです。「重要」を付けると、通知をオフにしている人にも届きます。</p><a class="btn btn-dark" style="align-self:flex-start" href="#/room/r0">Player Lab 本部を開く</a></section></div>';
  }

  // ---------- modals ----------
  function openModal(html, onMount) {
    var root = $('#modalRoot');
    root.innerHTML = '<div class="modal-backdrop" data-close-modal><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    var first = root.querySelector('input, select, textarea, button'); if (first) first.focus();
    if (onMount) onMount(root.querySelector('.modal'));
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; }

  function rsvpModal(eventId, answer) {
    var e = eventById(eventId); var opts = eventOptions(e); var mine = myRsvp(eventId);
    var u = me(); var defPart = (mine && mine.part) || INST_TO_PART[u.main] || 'その他';
    var a = answer != null ? answer : mine ? mine.answer : 0;
    openModal('<h2>' + esc(e.title) + ' の出欠</h2><form class="stack" id="rsvpForm" data-event="' + esc(e.id) + '">' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">回答</legend><div class="checks">' + opts.map(function (o, i) { return '<label class="check"><input type="radio" name="answer" value="' + i + '"' + (i === a ? ' checked' : '') + '> ' + esc(o) + '</label>'; }).join('') + '</div></fieldset>' +
      (eventUsesParts(e) ? '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">パート(「' + esc(opts[0]) + '」の場合)</legend><div class="checks">' + PART_OPTIONS.map(function (p) { return '<label class="check"><input type="radio" name="part" value="' + p + '"' + (p === defPart ? ' checked' : '') + '> ' + p + '</label>'; }).join('') + '</div><small>プロフィールの担当楽器が最初から選ばれています</small></fieldset>' : '') +
      '<label class="field"><span>コメント(任意)</span><input type="text" name="comment" value="' + esc(mine && mine.comment || '') + '"></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">回答する</button><button class="btn" type="button" data-close-modal>閉じる</button></div></form>');
  }

  function inviteModal(roomId, presetUserId) {
    var r = roomById(roomId);
    var candidates = activeUsers().filter(function (u) { return !isMember(r, u); });
    var linkPart = '<div class="invite-link-box"><div class="small bold">まだ登録していない人を誘う</div><p class="xsmall muted">招待リンクから登録した人は、承認なしですぐこのルームに入れます。</p><button type="button" class="btn btn-dark btn-sm" data-link="' + esc(r.id) + '">招待リンク・QRコードを作る</button></div>';
    openModal('<h2>「' + esc(r.name) + '」に仲間を誘う</h2>' + linkPart + '<div class="small bold">登録済みの仲間を誘う</div>' + (candidates.length ? '<form class="stack" id="inviteForm" data-room="' + esc(r.id) + '"><div class="checks">' +
      candidates.map(function (u) { return '<label class="check"><input type="checkbox" name="to" value="' + esc(u.id) + '"' + (u.id === presetUserId ? ' checked' : '') + '> ' + esc(u.name) + '(' + esc(u.main) + ')</label>'; }).join('') + '</div>' +
      '<label class="field"><span>ひとこと</span><input type="text" name="note" placeholder="例: 来月のセッション、ベースで入りませんか?"></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">誘う</button><button class="btn" type="button" data-close-modal>閉じる</button></div></form>' : '<p class="small muted">誘える人がいません(全員参加済みです)。</p><button class="btn" data-close-modal>閉じる</button>'));
  }

  function wantModal(userId) {
    var u = userById(userId);
    var rooms = myRooms().filter(function (r) { return r.visibility !== 'admin' && !isMember(r, u); });
    if (!rooms.length) {
      openModal('<h2>' + esc(u.name) + 'さんと一緒にやる</h2><p class="small">誘えるルームがありません。新しくプロジェクトを始めて誘いましょう。</p><div class="row"><a class="btn btn-accent" href="#/new" data-close-modal>プロジェクトを始める</a><button class="btn" data-close-modal>閉じる</button></div>');
      return;
    }
    openModal('<h2>' + esc(u.name) + 'さんを誘う</h2><form class="stack" id="wantForm" data-user="' + esc(u.id) + '"><label class="field"><span>誘うルーム</span><select name="room">' +
      rooms.map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>ひとこと</span><input type="text" name="note" placeholder="例: 次のセッション、一緒にどうですか?"></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">誘う</button><button class="btn" type="button" data-close-modal>閉じる</button></div></form>');
  }

  function eventModal(roomId) {
    var r = roomById(roomId);
    openModal('<h2>イベントを追加</h2><form class="stack" id="eventForm" data-room="' + esc(r.id) + '">' +
      '<label class="field"><span>イベント名</span><input type="text" name="title" required value="' + esc(r.name) + '"></label>' +
      whenFields('ev', '', { required: true }) +
      '<label class="field"><span>場所</span><input type="text" name="place" placeholder="例: スタジオA"></label>' +
      deadlineFields() +
      '<label class="field"><span>メモ</span><input type="text" name="note"></label>' +
      '<div class="row"><button class="btn btn-accent" type="submit">追加</button><button class="btn" type="button" data-close-modal>閉じる</button></div></form>');
  }

  function inviteUrl(code) { return location.href.split('#')[0] + '#/join/' + code; }
  function linkModal(roomId) {
    var code = Math.random().toString(36).slice(2, 10);
    db.links.push({ code: code, roomId: roomId, createdBy: db.currentUserId, expires: new Date(Date.now() + 7 * DAY).toISOString() });
    save();
    var url = inviteUrl(code), r = roomById(roomId);
    openModal('<h2>「' + esc(r.name) + '」の招待リンク</h2>' +
      '<p class="small">まだ登録していない仲間に送ってください。リンクから登録した人は、<b>' + esc(me().name) + 'さんの紹介</b>として、管理者の承認なしですぐにこのルームに入れます。有効期限は7日間です。</p>' +
      '<input type="text" readonly value="' + esc(url) + '" id="linkUrl" aria-label="招待リンク">' +
      '<div class="row"><button class="btn btn-accent" data-copy-link>コピー</button><a class="btn" href="#/join/' + esc(code) + '" data-close-modal>リンク先を試す</a></div>' +
      '<details class="qr-details"><summary class="small bold">その場で誘うならQRコード</summary><div class="qr-box">' + (window.qrSvg ? window.qrSvg(url, '招待リンクのQRコード') : '') + '</div><p class="xsmall muted">相手のスマホのカメラで読み取ってもらいます。</p></details>' +
      '<div class="row"><button class="btn" data-close-modal>閉じる</button></div>');
  }

  // ---------- actions ----------
  function sendInvites(roomId, toIds, note) {
    var n = 0;
    toIds.forEach(function (to) {
      if (db.invites.some(function (i) { return i.roomId === roomId && i.toId === to && i.status === 'sent'; })) return;
      db.invites.push({ id: uid('i'), roomId: roomId, fromId: db.currentUserId, toId: to, note: note || '', status: 'sent', ts: new Date().toISOString() });
      n++;
    });
    save();
    return n;
  }

  document.addEventListener('click', function (ev) {
    var closer = ev.target.closest('[data-close-modal]');
    if (closer) {
      if (closer.classList.contains('modal-backdrop')) {
        if (ev.target === closer) { closeModal(); return; } // 背景をクリック
      } else {
        closeModal();
        if (closer.tagName !== 'A') return; // リンクはそのまま移動させる
      }
    }
    var el = ev.target.closest('button, a');
    if (!el) return;
    var d = el.dataset;
    if (d.rsvp) { rsvpModal(d.rsvp, Number(d.answer)); return; }
    if (d.rsvpEdit) { rsvpModal(d.rsvpEdit); return; }
    if (d.join) { var r = roomById(d.join); r.members.push(db.currentUserId); save(); toast('「' + r.name + '」に参加しました'); render(); return; }
    if (d.leave) { var rl = roomById(d.leave); if (confirmLeave(rl)) { rl.members = rl.members.filter(function (x) { return x !== db.currentUserId; }); save(); toast('退出しました'); location.hash = '#/rooms'; } return; }
    if (d.mute) { var rm = roomById(d.mute); var i = rm.muted.indexOf(db.currentUserId); if (i >= 0) rm.muted.splice(i, 1); else rm.muted.push(db.currentUserId); save(); toast(i >= 0 ? '通知をオンにしました' : '通知をオフにしました(「重要」は届きます)'); render(); return; }
    if (d.tab) { roomTab[d.room] = d.tab; render(); return; }
    if (d.inviteRoom) { inviteModal(d.inviteRoom); return; }
    if (d.want) { wantModal(d.want); return; }
    if (d.newEvent) { eventModal(d.newEvent); return; }
    if (d.link) { linkModal(d.link); return; }
    if (d.copyLink !== undefined) { var inp = $('#linkUrl'); inp.select(); try { navigator.clipboard.writeText(inp.value); } catch (e) { document.execCommand('copy'); } toast('コピーしました'); return; }
    if (d.accept) { var inv = db.invites.find(function (x) { return x.id === d.accept; }); inv.status = 'joined'; var ri = roomById(inv.roomId); if (ri.members.indexOf(inv.toId) < 0) ri.members.push(inv.toId); save(); toast('「' + ri.name + '」に入りました'); location.hash = '#/room/' + ri.id; render(); return; }
    if (d.decline) { var invd = db.invites.find(function (x) { return x.id === d.decline; }); invd.status = 'declined'; save(); toast('見送りました(相手には通知されません)'); render(); return; }
    if (d.preset) { wizard = { step: 2, preset: d.preset, data: {} }; render(); return; }
    if (d.wizBack !== undefined) { wizard = { step: 1, preset: null, data: {} }; location.hash = '#/new'; render(); return; }
    if (d.wizPrev !== undefined) { wizard.step = 2; render(); return; }
    if (d.hide) { var rh = roomById(d.hide); rh.hidden = !rh.hidden; save(); render(); return; }
    if (d.approve) { userById(d.approve).status = 'active'; save(); toast('承認しました'); render(); return; }
    if (d.suspend) { var us = userById(d.suspend); us.status = us.status === 'active' ? 'suspended' : 'active'; save(); render(); return; }
  });
  function confirmLeave(r) { return window.confirm('「' + r.name + '」から退出しますか?'); }

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && $('#modalRoot').innerHTML) closeModal();
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target.id === 'msgInput') { ev.preventDefault(); ev.target.form.requestSubmit(); }
  });

  document.addEventListener('change', function (ev) {
    if (ev.target.closest('#friendFilter')) {
      var f = ev.target.form; pageFriends.filter = { inst: f.inst.value, genre: f.genre.value }; render();
    }
  });

  document.addEventListener('submit', function (ev) {
    var f = ev.target; ev.preventDefault();
    var fd = new FormData(f);
    if (f.dataset.post) {
      var text = String(fd.get('text') || '').trim(); if (!text) return;
      db.messages.push({ id: uid('m'), roomId: f.dataset.post, userId: db.currentUserId, text: text, ts: new Date().toISOString(), important: !!fd.get('important') });
      markRead(f.dataset.post); save(); render();
      var box = $('#msgInput'); if (box) box.focus();
      return;
    }
    if (f.dataset.memo) { roomById(f.dataset.memo).memo = String(fd.get('memo') || ''); save(); toast('メモを保存しました'); return; }
    if (f.id === 'rsvpForm') {
      var eid = f.dataset.event; var ans = Number(fd.get('answer'));
      var existing = myRsvp(eid);
      var rec = existing || { eventId: eid, userId: db.currentUserId };
      rec.answer = ans; rec.part = String(fd.get('part') || INST_TO_PART[me().main] || 'その他'); rec.comment = String(fd.get('comment') || '');
      if (!existing) db.rsvps.push(rec);
      save(); closeModal(); toast('回答しました'); render(); return;
    }
    if (f.id === 'inviteForm') { var n = sendInvites(f.dataset.room, fd.getAll('to'), fd.get('note')); closeModal(); toast(n ? n + '人を誘いました' : '誘う人を選んでください'); return; }
    if (f.id === 'wantForm') { sendInvites(String(fd.get('room')), [f.dataset.user], fd.get('note')); closeModal(); toast('誘いました'); return; }
    if (f.id === 'eventForm') {
      var date = fromLocalInput(readWhen(fd, 'ev'));
      if (!date) { toast('日付を選んでください'); return; }
      var dl = new Date(new Date(date).getTime() - Number(fd.get('dl') || 3) * DAY).toISOString();
      db.events.push({ id: uid('e'), createdBy: db.currentUserId, roomId: f.dataset.room, title: String(fd.get('title')), date: date, place: String(fd.get('place') || ''), deadline: dl, note: String(fd.get('note') || ''), repeat: 'none' });
      save(); closeModal(); toast('イベントを追加しました'); render(); return;
    }
    if (f.id === 'wizForm') {
      wizard.data = { name: fd.get('name'), date: readWhen(fd, 'w'), place: fd.get('place'), desc: fd.get('desc'), visibility: fd.get('visibility') || 'invite', repeat: fd.get('repeat') || 'none' };
      wizard.step = 3; render(); return;
    }
    if (f.id === 'wizInvite') {
      var p = presetById(wizard.preset), w = wizard.data;
      var room = { id: uid('r'), preset: p.id, name: String(w.name), desc: String(w.desc || ''), visibility: w.visibility, ownerId: db.currentUserId, memo: p.memo, members: [db.currentUserId], muted: [], hidden: false, created: new Date().toISOString() };
      db.rooms.push(room);
      if (w.date) {
        var iso = fromLocalInput(w.date);
        db.events.push({ id: uid('e'), createdBy: db.currentUserId, roomId: room.id, title: room.name, date: iso, place: String(w.place || ''), deadline: new Date(new Date(iso).getTime() - 3 * DAY).toISOString(), note: w.repeat === 'weekly' ? '毎週' : w.repeat === 'biweekly' ? '隔週' : '', repeat: w.repeat });
      }
      var cnt = sendInvites(room.id, fd.getAll('to'), fd.get('note'));
      save(); wizard = null; toast('ルームを作りました' + (cnt ? '(' + cnt + '人を誘いました)' : ''));
      location.hash = '#/room/' + room.id; return;
    }
    if (f.id === 'meForm') {
      var u = me();
      u.name = String(fd.get('name')).trim() || u.name; u.initial = u.name.slice(0, 1);
      u.main = String(fd.get('main') || u.main); var sub = String(fd.get('sub') || 'なし'); u.sub = sub === 'なし' ? '' : sub;
      u.level = String(fd.get('level') || u.level); u.genres = fd.getAll('genres').map(String);
      u.artists = String(fd.get('artists') || '').split(/[、,]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5);
      u.wantSongs = String(fd.get('wantSongs') || '').split(/[、,]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3);
      u.bio = String(fd.get('bio') || '').slice(0, 140);
      save(); toast('プロフィールを保存しました'); location.hash = '#/profile/' + u.id; return;
    }
  });

  // ---------- 初めて来た人の登録 ----------
  // 入口は3つ:アカウントを持っている人(Drum Lab.生を含む)/招待リンク/参加の申し込み
  // パスワードは試作版では保存も送信もしません。
  function regState() { db.reg = db.reg || {}; return db.reg; }
  function demoNote(t) { return '<p class="demo-inline">試作版:' + t + '</p>'; }
  function authShell(inner) { return '<div class="auth">' + inner + '</div>'; }

  function pageWelcome() {
    return '<div class="stack-lg welcome">' +
      '<section class="hero"><span class="brand-dot" aria-hidden="true"></span><h1>Player Lab Community</h1>' +
      '<p>地元で音楽をする人たちの、ローカルな演奏者コミュニティ。<br>セッションやバンドを立ち上げて、チャットと出欠をひとつにまとめる場所です。</p>' +
      '<ul class="hero-points"><li><b>立ち上げる</b>セッション会やバンド結成を、選ぶだけで始められます</li><li><b>誘う</b>フレンド申請ではなく「仲間に誘う」でルームを共有します</li><li><b>そろえる</b>出欠はパート別に集まり、足りないパートがすぐ分かります</li></ul></section>' +
      '<h2>はじめ方を選んでください</h2>' +
      '<div class="grid-3 entry">' +
      '<section class="card stack"><span class="tag tag-dark" style="align-self:flex-start">アカウントをお持ちの方</span><h3>ログイン</h3><p class="small muted">Drum Lab.生の方は、Drum Lab.アプリと同じWixアカウントでそのまま入れます。新しい登録はいりません。</p><a class="btn btn-accent" href="#/login">ログイン</a></section>' +
      '<section class="card stack"><span class="tag tag-accent" style="align-self:flex-start">招待リンクをもらった方</span><h3>リンクから登録</h3><p class="small muted">仲間から届いたリンクやQRコードを開くと、登録画面に進みます。紹介なので承認待ちはなく、登録後すぐに誘われたルームに入れます。</p><button class="btn" data-sample-link>サンプルの招待リンクを開く</button></section>' +
      '<section class="card stack"><span class="tag" style="align-self:flex-start">はじめての方</span><h3>参加を申し込む</h3><p class="small muted">セッションやライブで知った方も歓迎です。管理者が確認してから、参加できるようになります。</p><a class="btn" href="#/apply">申し込む</a></section>' +
      '</div>' + demoNote('上の「表示ユーザー」を「未ログイン」にすると、いつでもこの画面に戻れます。') + '</div>';
  }

  function pageLogin() {
    return authShell('<div class="card stack auth-card"><div class="auth-head"><span class="brand-dot" aria-hidden="true"></span><span class="bold">Player Lab</span></div>' +
      '<h1>ログイン</h1><p class="small muted">Drum Lab.生の方は、Drum Lab.アプリと同じアカウントでログインできます。</p>' +
      '<button type="button" class="btn" data-social-login>Googleでログイン</button>' +
      '<div class="divider"><span>またはメールアドレスで</span></div>' +
      '<form class="stack" id="loginForm" autocomplete="off"><label class="field"><span>メールアドレス</span><input type="email" name="email" required placeholder="you@example.com"></label>' +
      '<label class="field"><span>パスワード</span><input type="password" name="pw" required autocomplete="off"></label>' +
      '<a class="small" href="#/login" data-forgot>パスワードを忘れた方</a>' +
      '<button class="btn btn-accent" type="submit">ログイン</button></form>' +
      '<p class="small">アカウントをお持ちでない方は <a href="#/apply">参加を申し込む</a></p>' +
      demoNote('入力した内容は送信も保存もされません。ログインすると、はじめてログインしたDrum Lab.生として進みます。本番ではWixのログイン画面に移動し、ログイン後にこのサイトへ戻ってきます。') + '</div>');
  }

  function signupForm(mode) {
    var r = regState();
    return '<form class="stack" id="signupForm" data-mode="' + mode + '" autocomplete="off">' +
      '<label class="field"><span>表示名</span><input type="text" name="name" required value="' + esc(r.name || '') + '" placeholder="例: たくや"><small>ほかのメンバーに表示される名前です</small></label>' +
      '<label class="field"><span>メールアドレス</span><input type="email" name="email" required value="' + esc(r.email || '') + '"></label>' +
      '<label class="field"><span>パスワード</span><input type="password" name="pw" required minlength="6" autocomplete="off"><small>6文字以上</small></label>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">担当楽器</legend><div class="checks">' + INSTRUMENTS.map(function (i, n) { return '<label class="check"><input type="radio" name="main" value="' + esc(i) + '"' + ((r.main ? r.main === i : n === 0) ? ' checked' : '') + '> ' + esc(i) + '</label>'; }).join('') + '</div></fieldset>' +
      (mode === 'apply' ? '<label class="field"><span>ひとこと(どこで知ったか・やってみたいこと)</span><textarea name="note" maxlength="200" placeholder="例: 〇〇のセッションで先生に教えてもらいました">' + esc(r.note || '') + '</textarea><small>管理者が承認するときの参考にします</small></label>' : '') +
      '<label class="check" style="border-radius:10px;align-items:flex-start"><input type="checkbox" name="agree" required style="margin-top:4px"> <span class="small"><a href="#/terms" target="_blank" rel="noopener">利用規約</a>に同意します。管理者はトラブル防止のため、招待制ルームを含むすべての会話を見ることがあります。</span></label>' +
      '<button class="btn btn-accent" type="submit">登録して確認メールを受け取る</button></form>';
  }

  function pageApply() {
    regState().mode = 'apply'; regState().code = null;
    return authShell('<div class="card stack auth-card"><a class="back" href="#/">← もどる</a><h1>参加を申し込む</h1>' +
      '<p class="small">Player Lab Community は、地元で音楽をする人たちのコミュニティです。申し込みのあと、管理者が確認してからご案内します。</p>' +
      '<ol class="mini-steps"><li class="on">登録</li><li>メール確認</li><li>管理者の承認</li><li>音楽プロフィール</li></ol>' +
      signupForm('apply') + demoNote('パスワードは保存されません。') + '</div>');
  }

  function pageJoin(code) {
    var link = db.links.find(function (l) { return l.code === code; });
    if (!link) return authShell('<div class="card stack auth-card"><h1>リンクが見つかりません</h1><p class="small">送ってくれた人に、もう一度リンクを作ってもらってください。</p><a class="btn" href="#/">トップへ</a></div>');
    if (new Date(link.expires).getTime() < Date.now()) return authShell('<div class="card stack auth-card"><h1>有効期限が切れています</h1><p class="small">招待リンクの有効期限は7日間です。送ってくれた人に、新しいリンクを作ってもらってください。</p><a class="btn" href="#/">トップへ</a></div>');
    var r = roomById(link.roomId), from = userById(link.createdBy) || { name: 'メンバー' };
    var st = regState(); st.mode = 'invite'; st.code = code;
    if (me()) {
      return authShell('<div class="card stack auth-card"><span class="tag tag-accent" style="align-self:flex-start">招待リンク</span><h1>「' + esc(r.name) + '」</h1>' +
        (isMember(r) ? '<p class="small">すでにこのルームのメンバーです。</p><a class="btn btn-accent" href="#/room/' + esc(r.id) + '">ルームを開く</a>' :
          '<p class="small">' + esc(from.name) + 'さんからの招待です。</p><button class="btn btn-accent" data-join-link="' + esc(code) + '">このルームに入る</button>') + '</div>');
    }
    var members = roomMembers(r).map(userById);
    return authShell('<div class="card stack auth-card"><span class="tag tag-accent" style="align-self:flex-start">招待リンク</span>' +
      '<h1>' + esc(from.name) + 'さんから<br>「' + esc(r.name) + '」に誘われています</h1>' +
      '<div class="row small muted">' + esc(presetById(r.preset).name) + ' ・ メンバー ' + members.length + '人</div>' +
      '<p class="small">' + esc(from.name) + 'さんの紹介なので、<b>管理者の承認なしで</b>登録後すぐにこのルームに入れます。ほかの公開ルームや全体のお知らせ(Player Lab 本部)も見られるようになります。</p>' +
      '<ol class="mini-steps"><li class="on">登録</li><li>メール確認</li><li>音楽プロフィール</li></ol>' +
      signupForm('invite') +
      '<p class="small">アカウントをお持ちの方(Drum Lab.生を含む)は <a href="#/login">ログイン</a> してから、もう一度このリンクを開いてください。</p>' +
      demoNote('パスワードは保存されません。') + '</div>');
  }

  function pageVerify() {
    var r = regState();
    if (!r.email) return pageWelcome();
    return authShell('<div class="card stack auth-card"><h1>メールを確認してください</h1>' +
      '<ol class="mini-steps"><li class="done">登録</li><li class="on">メール確認</li>' + (r.mode === 'invite' ? '' : '<li>管理者の承認</li>') + '<li>音楽プロフィール</li></ol>' +
      '<p class="small"><b>' + esc(r.email) + '</b> に確認コードを送りました。メールに書かれた6桁のコードを入力してください。</p>' +
      '<form class="stack" id="verifyForm"><label class="field"><span>確認コード</span><input type="text" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="000000" class="code-input"></label>' +
      '<button class="btn btn-accent" type="submit">確認する</button></form>' +
      '<button class="link-btn" data-resend style="align-self:flex-start">メールが届かないときは再送する</button>' +
      demoNote('メールは送られません。どんな6桁の数字でも進めます(例: 123456)。') + '</div>');
  }

  function pagePending(u) {
    var invited = u.invitedRoom && roomById(u.invitedRoom);
    return authShell('<div class="card stack auth-card"><h1>承認待ちです</h1>' +
      '<ol class="mini-steps"><li class="done">登録</li><li class="done">メール確認</li><li class="on">管理者の承認</li><li>音楽プロフィール</li></ol>' +
      '<p class="small">' + esc(u.name) + 'さん、登録ありがとうございます。管理者が確認して承認すると、メールでお知らせします。' + (invited ? '承認後は「' + esc(invited.name) + '」に入れます。' : '') + '</p>' +
      '<p class="small muted">ふつうは1〜2日以内にご案内します。</p>' +
      demoNote('上の「表示ユーザー」で「先生(管理者)」に切り替え、「管理」から承認できます。承認後にこの人へ戻すと、音楽プロフィールの設定に進みます。') + '</div>');
  }

  var onb = null;
  function pageOnboarding() {
    var u = me();
    if (!onb || onb.userId !== u.id) onb = { userId: u.id, step: 1 };
    var steps = '<ol class="mini-steps"><li class="' + (onb.step > 1 ? 'done' : 'on') + '">楽器</li><li class="' + (onb.step > 2 ? 'done' : onb.step === 2 ? 'on' : '') + '">好きな音楽</li><li class="' + (onb.step === 3 ? 'on' : '') + '">ひとこと</li></ol>';
    function radios(name, list, sel) { return '<div class="checks">' + list.map(function (x) { return '<label class="check"><input type="radio" name="' + name + '" value="' + esc(x) + '"' + (x === sel ? ' checked' : '') + '> ' + esc(x) + '</label>'; }).join('') + '</div>'; }
    var body;
    if (onb.step === 1) {
      body = '<h1>ようこそ、' + esc(u.name) + 'さん</h1><p class="small">はじめに、あなたの音楽のことを教えてください。3つの質問で終わります。あとからいつでも変えられます。</p>' + steps +
        '<form class="stack" id="onbForm" data-step="1">' + photoField(u) + '<label class="field"><span>表示名</span><input type="text" name="name" required value="' + esc(u.name) + '"></label>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">メインの楽器</legend>' + radios('main', INSTRUMENTS, u.main) + '</fieldset>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">サブの楽器</legend>' + radios('sub', ['なし'].concat(INSTRUMENTS), u.sub || 'なし') + '</fieldset>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">経験</legend>' + radios('level', LEVELS, u.level) + '</fieldset>' +
        '<button class="btn btn-accent" type="submit">次へ</button></form>';
    } else if (onb.step === 2) {
      body = '<h1>好きな音楽</h1>' + steps + '<form class="stack" id="onbForm" data-step="2">' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">好きなジャンル(いくつでも)</legend><div class="checks">' + GENRES.map(function (g) { return '<label class="check"><input type="checkbox" name="genres" value="' + esc(g) + '"' + (u.genres.indexOf(g) >= 0 ? ' checked' : '') + '> ' + esc(g) + '</label>'; }).join('') + '</div><small>同じジャンルが好きな仲間が見つけやすくなります</small></fieldset>' +
        '<label class="field"><span>好きなアーティスト・曲</span><input type="text" name="artists" value="' + esc(u.artists.join('、')) + '"><small>「、」で区切って最大5つ</small></label>' +
        '<div class="row"><button class="btn btn-accent" type="submit">次へ</button><button class="link-btn" type="button" data-onb-back>戻る</button></div></form>';
    } else {
      body = '<h1>最後にひとこと</h1>' + steps + '<form class="stack" id="onbForm" data-step="3">' +
        '<label class="field"><span>今やってみたい曲</span><input type="text" name="wantSongs" value="' + esc(u.wantSongs.join('、')) + '"><small>「、」で区切って最大3曲。セッション会の曲決めに使われます</small></label>' +
        '<label class="field"><span>ひとこと(140字まで)</span><textarea name="bio" maxlength="140" placeholder="例: ファンクが好きです。セッション会によく行きます">' + esc(u.bio) + '</textarea></label>' +
        (u.drumlab ? '<div class="lab"><span class="lab-label">Drum Lab.アプリ</span><span class="small">Drum Lab.アプリの練習記録が、プロフィールに自動で表示されます。</span></div>' : '') +
        '<div class="row"><button class="btn btn-accent" type="submit">はじめる</button><button class="link-btn" type="button" data-onb-back>戻る</button></div></form>';
    }
    return authShell('<div class="card stack auth-card">' + body + '</div>');
  }

  function pageTerms() {
    return authShell('<div class="card stack auth-card"><h1>利用規約(要約・試作)</h1><ul class="small">' +
      '<li>Player Lab Community は、地元で音楽をする人たちのコミュニティです。</li>' +
      '<li>管理者は、トラブル防止のため、招待制ルームを含むすべての会話を見ることがあります。</li>' +
      
      '<li>ほかのメンバーが嫌がる行為があった場合、管理者は利用を停止することがあります。</li></ul>' +
      demoNote('正式な規約は本番前に用意します。') + '</div>');
  }

  // 登録まわりのフォーム
  document.addEventListener('submit', function (ev) {
    var f = ev.target; var fd = new FormData(f);
    if (f.id === 'loginForm') {
      ev.preventDefault();
      // Drum Lab.生(すでにWix会員)が、はじめてこのツールにログインした想定
      var email = String(fd.get('email') || '');
      var nu = { id: uid('u'), name: 'はると', initial: 'は', role: 'member', status: 'active', profileDone: false, email: email, main: 'ドラム', sub: '', level: '1年未満', genres: [], artists: [], wantSongs: [], bio: '', drumlab: { days: null, bpm: null } };
      db.users.push(nu); db.currentUserId = nu.id; save();
      toast('ログインしました'); location.hash = '#/'; return;
    }
    if (f.id === 'signupForm') {
      ev.preventDefault();
      var r = regState();
      r.mode = f.dataset.mode; r.name = String(fd.get('name')).trim(); r.email = String(fd.get('email')).trim();
      r.main = String(fd.get('main') || 'その他'); r.note = String(fd.get('note') || '');
      save(); location.hash = '#/verify'; return;
    }
    if (f.id === 'verifyForm') {
      ev.preventDefault();
      var rs = regState();
      var g = { id: uid('u'), name: rs.name, initial: rs.name.slice(0, 1), role: 'guest', status: 'pending', profileDone: false, email: rs.email, applyNote: rs.note || '', main: rs.main, sub: '', level: '1〜3年', genres: [], artists: [], wantSongs: [], bio: '', drumlab: null };
      if (rs.mode === 'invite') {
        var link = db.links.find(function (l) { return l.code === rs.code; });
        if (link && new Date(link.expires).getTime() > Date.now()) {
          roomById(link.roomId).members.push(g.id); g.invitedRoom = link.roomId; g.invitedBy = link.createdBy;
          g.status = 'active'; g.approvedBy = 'link'; // 有効な招待リンクから来た人は、紹介として自動で承認
        }
      }
      db.users.push(g); db.currentUserId = g.id; db.reg = {}; save();
      toast(g.status === 'active' ? '登録できました。音楽プロフィールを設定しましょう' : 'メールアドレスを確認しました'); location.hash = '#/'; return;
    }
    if (f.id === 'onbForm') {
      ev.preventDefault();
      var u = me(); var step = Number(f.dataset.step);
      if (step === 1) {
        u.name = String(fd.get('name')).trim() || u.name; u.initial = u.name.slice(0, 1);
        u.main = String(fd.get('main') || u.main); var sub = String(fd.get('sub') || 'なし'); u.sub = sub === 'なし' ? '' : sub; u.level = String(fd.get('level') || u.level);
      } else if (step === 2) {
        u.genres = fd.getAll('genres').map(String);
        u.artists = String(fd.get('artists') || '').split(/[、,]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 5);
      } else {
        u.wantSongs = String(fd.get('wantSongs') || '').split(/[、,]/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 3);
        u.bio = String(fd.get('bio') || '').slice(0, 140);
        u.profileDone = true; save(); onb = null;
        toast('ようこそ、' + u.name + 'さん!');
        location.hash = u.invitedRoom ? '#/room/' + u.invitedRoom : '#/'; render(); return;
      }
      onb.step = step + 1; save(); render(); window.scrollTo(0, 0); return;
    }
  });
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('button, a'); if (!el) return;
    var d = el.dataset;
    if (d.sampleLink !== undefined) {
      var code = 'sample' + Math.random().toString(36).slice(2, 6);
      db.links.push({ code: code, roomId: 'r3', createdBy: 'u2', expires: new Date(Date.now() + 7 * DAY).toISOString() }); save();
      location.hash = '#/join/' + code; return;
    }
    if (d.joinLink) { var l = db.links.find(function (x) { return x.code === d.joinLink; }); var rr = roomById(l.roomId); if (rr.members.indexOf(db.currentUserId) < 0) rr.members.push(db.currentUserId); save(); toast('「' + rr.name + '」に入りました'); location.hash = '#/room/' + rr.id; return; }
    if (d.socialLogin !== undefined) { toast('試作版では、メールアドレスでのログインを試してください'); return; }
    if (d.forgot !== undefined) { ev.preventDefault(); toast('本番ではWixのパスワード再設定メールが届きます'); return; }
    if (d.resend !== undefined) { toast('確認メールを再送しました(試作版では送られません)'); return; }
    if (d.onbBack !== undefined) { onb.step = Math.max(1, onb.step - 1); render(); return; }
    if (d.logout !== undefined) { db.currentUserId = null; save(); toast('ログアウトしました'); location.hash = '#/'; render(); return; }
  });

  // ---------- 招待まわり ----------
  document.addEventListener('submit', function (ev) {
    if (ev.target.id !== 'adminInviteForm') return;
    ev.preventDefault();
    var fd = new FormData(ev.target);
    linkModal(String(fd.get('room')));
    toast(fd.get('email') + ' あての招待リンクを作りました');
  });
  document.addEventListener('click', function (ev) {
    if (ev.target.closest('[data-print]')) window.print();
  });

  // ---------- 日時・画像の操作 ----------
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('button'); if (!el) return;
    var d = el.dataset;
    if (d.viewImg) { var m = db.messages.find(function (x) { return x.id === d.viewImg; }); if (m) openModal('<img class="img-view" src="' + esc(m.image) + '" alt="送られた画像"><div class="row"><button class="btn" data-close-modal>閉じる</button></div>'); return; }
    if (d.photoRemove !== undefined) { var u = me(); delete u.photo; save(); render(); toast('プロフィール画像を外しました'); return; }
  });
  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.id === 'photoInput' && t.files && t.files[0]) {
      readImage(t.files[0], 256, true, function (url) {
        var u = me(), before = u.photo; u.photo = url;
        if (!save()) { u.photo = before; toast('ブラウザの保存容量がいっぱいです'); return; }
        var pv = $('#photoPreview'); if (pv) pv.innerHTML = avatar(u, 'avatar-lg');
        $('#meAvatar').innerHTML = avatarInner(u);
        toast('プロフィール画像を変えました');
      });
      return;
    }
    if (t.id === 'chatImage' && t.files && t.files[0]) {
      var roomId = t.dataset.room;
      readImage(t.files[0], 1280, false, function (url) {
        var box = $('#msgInput'); var text = box ? box.value.trim() : '';
        var msg = { id: uid('m'), roomId: roomId, userId: db.currentUserId, text: text, image: url, ts: new Date().toISOString(), important: false };
        db.messages.push(msg);
        if (!save()) { db.messages.pop(); toast('ブラウザの保存容量がいっぱいです。試作版では画像をたくさん保存できません'); return; }
        markRead(roomId); render(); toast('画像を送りました');
      });
    }
  });

  // ---------- 削除と管理者の対応 ----------
  var REMOVE_REASONS = ['荒らし・迷惑な投稿', '規約違反', '本人の希望', 'その他'];
  function canDeleteRoom(r) { return r && r.visibility !== 'admin' && (isAdmin() || r.ownerId === db.currentUserId); }
  function deleteRoomModal(roomId) {
    var r = roomById(roomId); if (!canDeleteRoom(r)) return;
    var nMembers = roomMembers(r).length, nMsgs = db.messages.filter(function (m) { return m.roomId === r.id; }).length, nEvents = db.events.filter(function (e) { return e.roomId === r.id; }).length;
    var asAdmin = r.ownerId !== db.currentUserId;
    openModal('<h2>ルームを削除しますか?</h2><p class="small"><b>' + esc(r.name) + '</b> を削除します。メンバー ' + nMembers + '人、チャット ' + nMsgs + '件、イベント ' + nEvents + '件がすべて消え、元に戻せません。</p>' +
      '<form class="stack" id="delRoomForm" data-room="' + esc(r.id) + '">' +
      (asAdmin ? '<label class="field"><span>削除の理由(作成者とメンバーに届きます)</span><input type="text" name="reason" placeholder="例: 規約に合わない内容だったため"></label>' : '') +
      '<label class="field"><span>確認のため、ルームの名前を入力してください</span><input type="text" name="confirm" required autocomplete="off" placeholder="' + esc(r.name) + '"></label>' +
      '<div class="row"><button class="btn btn-danger" type="submit">削除する</button><button class="btn" type="button" data-close-modal>やめる</button></div></form>');
  }
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('button'); if (el && el.dataset.delRoom) deleteRoomModal(el.dataset.delRoom);
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target; if (f.id !== 'delRoomForm') return;
    ev.preventDefault();
    var fd = new FormData(f), r = roomById(f.dataset.room); if (!r) return;
    if (String(fd.get('confirm')).trim() !== r.name) { toast('ルームの名前が一致しません'); return; }
    var asAdmin = r.ownerId !== db.currentUserId, reason = String(fd.get('reason') || '').trim();
    var evIds = db.events.filter(function (e) { return e.roomId === r.id; }).map(function (e) { return e.id; });
    db.rsvps = db.rsvps.filter(function (x) { return evIds.indexOf(x.eventId) < 0; });
    db.events = db.events.filter(function (e) { return e.roomId !== r.id; });
    db.messages = db.messages.filter(function (m) { return m.roomId !== r.id; });
    db.invites = db.invites.filter(function (i) { return i.roomId !== r.id; });
    db.links = db.links.filter(function (l) { return l.roomId !== r.id; });
    db.rooms = db.rooms.filter(function (x) { return x.id !== r.id; });
    if (asAdmin) {
      logAction({ action: 'delete-room', targetId: r.ownerId, detail: r.name + (reason ? ' 理由: ' + reason : '') });
      systemMessage('r0', '管理者がルーム「' + r.name + '」を削除しました。' + (reason ? '理由: ' + reason : ''));
    }
    save(); closeModal(); toast('ルームを削除しました');
    if (location.hash.indexOf('#/room/') === 0) location.hash = asAdmin ? '#/admin' : '#/'; else render();
  });
  function canDeleteEvent(e) {
    var r = roomById(e.roomId);
    return isAdmin() || e.createdBy === db.currentUserId || (r && r.ownerId === db.currentUserId);
  }
  function logAction(entry) {
    db.modLog = db.modLog || [];
    entry.ts = new Date().toISOString(); entry.by = db.currentUserId;
    db.modLog.unshift(entry);
  }
  function systemMessage(roomId, text) {
    db.messages.push({ id: uid('m'), roomId: roomId, userId: 'system', system: true, text: text, ts: new Date().toISOString(), important: false });
  }
  function deleteEventModal(eventId) {
    var e = eventById(eventId); if (!e) return;
    var answered = db.rsvps.filter(function (x) { return x.eventId === e.id; }).length;
    var asAdmin = isAdmin() && e.createdBy !== db.currentUserId && roomById(e.roomId).ownerId !== db.currentUserId;
    openModal('<h2>イベントを削除しますか?</h2><p class="small"><b>' + esc(e.title) + '</b>(' + fmtDate(e.date) + ')を削除します。' + (answered ? '回答済みの ' + answered + '人の出欠も消えます。' : '') + '元に戻すことはできません。</p>' +
      '<form class="stack" id="delEventForm" data-event="' + esc(e.id) + '">' +
      (asAdmin ? '<label class="field"><span>削除の理由(ルームに表示されます)</span><input type="text" name="reason" placeholder="例: 規約に合わない内容だったため"></label>' : '<label class="check" style="border-radius:10px"><input type="checkbox" name="notify" checked> ルームのチャットに「削除しました」と知らせる</label>') +
      '<div class="row"><button class="btn btn-danger" type="submit">削除する</button><button class="btn" type="button" data-close-modal>やめる</button></div></form>');
  }
  function removeMemberModal(userId) {
    var u = userById(userId); if (!u) return;
    var posts = db.messages.filter(function (m) { return m.userId === u.id && !m.hidden; }).length;
    openModal('<h2>' + esc(u.name) + 'さんを退会させますか?</h2>' +
      '<p class="small">退会させると、すべてのルームから外れ、ログインできなくなります。本番ではWixの会員管理で「ブロック」も行い、同じメールアドレスで登録し直せないようにします。</p>' +
      '<form class="stack" id="removeForm" data-user="' + esc(u.id) + '">' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small bold">理由</legend><div class="checks">' + REMOVE_REASONS.map(function (r, i) { return '<label class="check"><input type="radio" name="reason" value="' + esc(r) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(r) + '</label>'; }).join('') + '</div></fieldset>' +
      '<label class="field"><span>メモ(管理者だけが見られます)</span><input type="text" name="note" placeholder="例: 12/13 セッション会ルームで暴言"></label>' +
      '<label class="check" style="border-radius:10px"><input type="checkbox" name="hidePosts" checked> この人の投稿(' + posts + '件)をすべて非表示にする</label>' +
      '<div class="row"><button class="btn btn-danger" type="submit">退会させる</button><button class="btn" type="button" data-close-modal>やめる</button></div></form>');
  }
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('button'); if (!el) return;
    var d = el.dataset;
    if (d.delEvent) { deleteEventModal(d.delEvent); return; }
    if (d.removeMember) { removeMemberModal(d.removeMember); return; }
    if (d.hideMsg) {
      var m = db.messages.find(function (x) { return x.id === d.hideMsg; }); if (!m) return;
      m.hidden = !m.hidden;
      logAction({ action: m.hidden ? 'hide-message' : 'show-message', targetId: m.userId, roomId: m.roomId, detail: (m.text || '画像').slice(0, 40) });
      save(); render(); toast(m.hidden ? '投稿を非表示にしました' : '投稿を元に戻しました'); return;
    }
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (f.id === 'delEventForm') {
      ev.preventDefault();
      var fd = new FormData(f); var e = eventById(f.dataset.event); if (!e) return;
      var asAdmin = isAdmin() && e.createdBy !== db.currentUserId && roomById(e.roomId).ownerId !== db.currentUserId;
      db.events = db.events.filter(function (x) { return x.id !== e.id; });
      db.rsvps = db.rsvps.filter(function (x) { return x.eventId !== e.id; });
      var reason = String(fd.get('reason') || '').trim();
      if (asAdmin) {
        systemMessage(e.roomId, '管理者がイベント「' + e.title + '」(' + fmtDate(e.date) + ')を削除しました。' + (reason ? '理由: ' + reason : ''));
        logAction({ action: 'delete-event', roomId: e.roomId, detail: e.title + '(' + fmtDate(e.date) + ')' + (reason ? ' 理由: ' + reason : '') });
      } else if (fd.get('notify')) {
        systemMessage(e.roomId, me().name + 'さんがイベント「' + e.title + '」(' + fmtDate(e.date) + ')を削除しました。');
      }
      save(); closeModal(); toast('イベントを削除しました');
      if (location.hash.indexOf('#/event/') === 0) location.hash = '#/room/' + e.roomId; else render();
      return;
    }
    if (f.id === 'removeForm') {
      ev.preventDefault();
      var fd2 = new FormData(f); var u = userById(f.dataset.user); if (!u || u.role === 'admin') return;
      var now = Date.now();
      u.status = 'removed'; u.removedReason = String(fd2.get('reason')); u.removedAt = new Date().toISOString();
      db.rooms.forEach(function (r) { r.members = r.members.filter(function (id) { return id !== u.id; }); });
      db.invites.forEach(function (i) { if ((i.toId === u.id || i.fromId === u.id) && i.status === 'sent') i.status = 'cancelled'; });
      db.links.forEach(function (l) { if (l.createdBy === u.id) l.expires = new Date(now - 1000).toISOString(); });
      db.rsvps = db.rsvps.filter(function (x) { var e = eventById(x.eventId); return !(x.userId === u.id && e && new Date(e.date).getTime() > now); });
      var hidden = 0;
      if (fd2.get('hidePosts')) db.messages.forEach(function (m) { if (m.userId === u.id && !m.hidden) { m.hidden = true; hidden++; } });
      logAction({ action: 'remove-member', targetId: u.id, detail: u.removedReason + (fd2.get('note') ? ' / ' + fd2.get('note') : '') + (hidden ? '(投稿' + hidden + '件を非表示)' : '') });
      save(); closeModal(); toast(u.name + 'さんを退会させました'); render();
      return;
    }
  });

  // ---------- render / routing ----------
  function render() {
    var u = me();
    if (!u && db.currentUserId) { db.currentUserId = null; }
    var sel = $('#userSwitch');
    sel.innerHTML = '<option value=""' + (!u ? ' selected' : '') + '>未ログイン(初めて来た人)</option>' + db.users.map(function (x) { return '<option value="' + esc(x.id) + '"' + (u && x.id === u.id ? ' selected' : '') + '>' + esc(x.name) + '(' + roleLabel(x) + (x.status === 'pending' ? '・承認待ち' : x.status === 'suspended' ? '・停止中' : x.status === 'removed' ? '・退会' : x.profileDone === false ? '・初回設定前' : '') + ')</option>'; }).join('');
    document.body.classList.toggle('logged-out', !u);
    var av = $('#meAvatar'); if (u) { av.innerHTML = avatarInner(u); av.href = '#/profile/' + u.id; }
    $('#adminNav').hidden = !u || !isAdmin();

    var parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
    var page = parts[0] || 'home', arg = parts[1];
    if (page === 'terms') { $('#app').innerHTML = pageTerms(); return; }
    if (!u) {
      var pub = { login: pageLogin, apply: pageApply, verify: pageVerify, join: function () { return pageJoin(arg); } };
      $('#app').innerHTML = pub[page] ? pub[page]() : pageWelcome();
      return;
    }
    if (page === 'join') { $('#app').innerHTML = pageJoin(arg); return; }
    if (u.status === 'active' && u.profileDone === false) { $('#app').innerHTML = pageOnboarding(); return; }
    $all('.mainnav a').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === page || (page === '' && a.dataset.nav === 'home') || (page === 'room' && a.dataset.nav === 'rooms') || (page === 'event' && a.dataset.nav === 'events')); });

    var html;
    if (u.status === 'pending') html = pagePending(u);
    else if (u.status === 'removed') html = '<div class="card stack" style="max-width:520px;margin:24px auto"><h1>このアカウントは退会になりました</h1><p class="small">利用規約に沿って、管理者が退会の手続きをしました。</p></div>';
    else if (u.status === 'suspended') html = '<div class="card" style="max-width:520px;margin:24px auto"><h1>利用が停止されています</h1><p class="small">管理者にお問い合わせください。</p></div>';
    else switch (page) {
      case 'home': html = pageHome(); break;
      case 'rooms': html = pageRooms(); break;
      case 'room': html = pageRoom(arg); break;
      case 'events': html = pageEvents(); break;
      case 'event': html = pageEvent(arg); break;
      case 'new': html = pageNew(arg); break;
      case 'profile': html = pageProfile(arg); break;
      case 'me': html = pageMe(); break;
      case 'friends': html = pageFriends(); break;
      case 'invites': html = pageInvites(); break;
      case 'news': html = pageNews(); break;
      case 'drumlab': html = pageDrumLab(); break;
      case 'admin': html = pageAdmin(); break;
      case 'poster': html = isAdmin() ? pagePoster() : backLink() + '<p class="empty">管理者だけが見られるページです。</p>'; break;
      default: html = backLink() + '<p class="empty">ページが見つかりません。</p>';
    }
    $('#app').innerHTML = html;
    var chat = $('#chat'); if (chat) chat.scrollTop = chat.scrollHeight;
  }

  var lastPage = '';
  window.addEventListener('hashchange', function () {
    closeModal();
    var page = location.hash.split('/')[1] || '';
    if (page !== 'new') wizard = null;
    render();
    if (page !== lastPage) { window.scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
    lastPage = page;
  });
  $('#userSwitch').addEventListener('change', function (ev) { db.currentUserId = ev.target.value || null; save(); wizard = null; onb = null; location.hash = '#/'; render(); toast(me() ? me().name + 'さんとして表示中' : '未ログインの状態です'); });
  $('#resetData').addEventListener('click', function () {
    if (!window.confirm('試作版のデータをすべて初期状態に戻しますか?')) return;
    db = seed(); save(); wizard = null; location.hash = '#/'; render(); toast('初期状態に戻しました');
  });

  render();
})();
