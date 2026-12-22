// backend/rooms.web.js
// ルーム(プロジェクト)とルームの予定。
// チャットは chat.web.js(RoomMessages コレクション)。Wix Groups は使わない。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import wixData from 'wix-data';
import { PRESETS, CORE_PARTS } from 'backend/presets';
import { SUPPRESS, DAY, getProfile, isAdmin, isActive, logAction, addRoomMember, removeInvite, isRoomMember, inviteActiveMembers } from 'backend/helpers';

// プリセット一覧(「プロジェクトを始める」の選択肢)
export const listPresets = webMethod(Permissions.SiteMember, async () => {
  return Object.keys(PRESETS).map((id) => ({ value: id, label: PRESETS[id].name }));
});

// プロジェクトを始める:プリセット・名前・公開範囲・最初の日時と場所・最初に誘う仲間
export const createRoomFromPreset = webMethod(Permissions.SiteMember, async (presetId, name, visibility, start, place, inviteIds) => {
  const me = await currentMember.getMember();
  if (!(await isActive(me._id))) throw new Error('コミュニティに参加している人だけが作れます');
  const preset = PRESETS[presetId] || PRESETS.free;

  const room = await wixData.insert('Rooms', {
    preset: presetId,
    name: (name || preset.name).slice(0, 60),
    ownerId: me._id,
    memberIds: [me._id],
    memo: preset.memo,
    visibility: visibility === 'PUBLIC' ? 'PUBLIC' : 'PRIVATE'
  }, SUPPRESS);

  if (start) {
    await wixData.insert('RoomEvents', {
      roomId: room._id, title: room.name, start: new Date(start), place: place || '',
      deadline: new Date(new Date(start).getTime() - 3 * DAY), createdBy: me._id
    }, SUPPRESS);
  }
  const invited = await inviteActiveMembers(room, inviteIds, me._id);
  return { roomId: room._id, invited };
});

// ホーム画面:全体ルーム、自分が立ち上げたプロジェクト、進行中のプロジェクト、参加できる公開プロジェクト
export const listMyRooms = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  const prof = await getProfile(me._id);
  const lastRead = (prof && prof.lastRead) || {};
  const res = await wixData.query('Rooms').hasSome('memberIds', [me._id]).limit(100).find(SUPPRESS);
  const now = new Date();
  const cards = [];
  for (const room of res.items) {
    const ev = await wixData.query('RoomEvents').eq('roomId', room._id).gt('start', now).ascending('start').limit(1).find(SUPPRESS);
    const next = ev.items[0];
    const preset = PRESETS[room.preset] || PRESETS.free;
    let rsvp = null;
    let missing = [];
    let waiting = 0;
    if (next) {
      const answers = await wixData.query('SessionRSVP').eq('eventId', next._id).limit(1000).find(SUPPRESS);
      const mine = answers.items.find((a) => a.memberId === me._id);
      rsvp = mine ? preset.options[mine.answer] : null;
      if (preset.parts) {
        const parts = answers.items.filter((a) => a.answer === 0).map((a) => a.part);
        missing = CORE_PARTS.filter((p) => parts.indexOf(p) < 0);
      }
      waiting = (room.memberIds || []).length - answers.items.length;
    }

    // 未読の数と、最新のメッセージ
    const since = lastRead[room._id] ? new Date(lastRead[room._id]) : new Date(0);
    const unread = await wixData.query('RoomMessages').eq('roomId', room._id).gt('_createdDate', since)
      .ne('memberId', me._id).ne('hidden', true).ne('deleted', true).count(SUPPRESS);
    const last = await wixData.query('RoomMessages').eq('roomId', room._id).ne('hidden', true).ne('deleted', true)
      .descending('_createdDate').limit(1).find(SUPPRESS);
    let lastMessage = null;
    if (last.items[0]) {
      const lm = last.items[0];
      const who = lm.memberId === me._id ? null : await getProfile(lm.memberId);
      lastMessage = {
        name: lm.memberId === me._id ? 'あなた' : (who && who.nickname) || '',
        text: lm.text ? lm.text.slice(0, 40) : (lm.image ? '(画像)' : (lm.file ? '(PDF)' : '')),
        date: lm._createdDate
      };
    }

    cards.push({
      _id: room._id,
      name: room.name,
      presetName: preset.name,
      owned: room.ownerId === me._id,
      isMain: !!room.isMain,
      memberCount: (room.memberIds || []).length,
      nextEventId: next ? next._id : null,
      nextStart: next ? next.start : null,
      nextPlace: next ? next.place : '',
      myRsvp: rsvp,
      waiting: Math.max(0, waiting),
      missing,
      unread,
      lastMessage
    });
  }
  // 新しい動きがあったルームを上に
  const t = (c) => (c.lastMessage ? new Date(c.lastMessage.date).getTime() : 0);
  cards.sort((a, b) => t(b) - t(a));

  // 参加できる公開プロジェクト(コミュニティ全員に公開で、まだ入っていないもの)
  let open = [];
  if (prof && prof.communityStatus === 'active') {
    const pub = await wixData.query('Rooms').eq('visibility', 'PUBLIC').descending('_createdDate').limit(50).find(SUPPRESS);
    open = pub.items.filter((r) => !isRoomMember(r, me._id) && !r.isMain).slice(0, 20).map((r) => ({
      _id: r._id, name: r.name, presetName: (PRESETS[r.preset] || PRESETS.free).name, memberCount: (r.memberIds || []).length
    }));
  }

  // 自分に届いている招待
  const inv = await wixData.query('Rooms').hasSome('invitedIds', [me._id]).limit(50).find(SUPPRESS);
  const invites = [];
  for (const r of inv.items) {
    if (isRoomMember(r, me._id)) continue;
    const by = await getProfile((r.invitedBy || {})[me._id] || r.ownerId);
    const ev = await wixData.query('RoomEvents').eq('roomId', r._id).gt('start', now).ascending('start').limit(1).find(SUPPRESS);
    invites.push({
      _id: r._id, name: r.name, presetName: (PRESETS[r.preset] || PRESETS.free).name, memberCount: (r.memberIds || []).length,
      invitedBy: (by && by.nickname) || '', nextStart: ev.items[0] ? ev.items[0].start : null, nextPlace: ev.items[0] ? ev.items[0].place : ''
    });
  }

  const main = cards.find((c) => c.isMain) || null;
  const rest = cards.filter((c) => !c.isMain);
  return { main, owned: rest.filter((c) => c.owned), joined: rest.filter((c) => !c.owned), open, invites };
});

// 届いた招待に答える(accept が true なら参加、false なら断る)
export const respondToInvite = webMethod(Permissions.SiteMember, async (roomId, accept) => {
  const me = await currentMember.getMember();
  if (!(await isActive(me._id))) throw new Error('コミュニティに参加している人だけが使えます');
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room || (room.invitedIds || []).indexOf(me._id) < 0) return { ok: false, reason: 'この招待はもうありません' };
  if (accept) {
    await addRoomMember(room, me._id);
  } else {
    removeInvite(room, me._id);
    await wixData.update('Rooms', room, SUPPRESS);
  }
  return { ok: true, roomId: room._id, joined: !!accept };
});

// ルームのメモを書き換える(ルームのメンバーなら誰でも)
export const updateRoomMemo = webMethod(Permissions.SiteMember, async (roomId, memo) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!isRoomMember(room, me._id)) throw new Error('このルームのメンバーだけが書き換えられます');
  room.memo = String(memo || '').slice(0, 3000);
  await wixData.update('Rooms', room, SUPPRESS);
  return { ok: true, memo: room.memo };
});

// 公開プロジェクトに自分で参加する
export const joinPublicRoom = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  if (!(await isActive(me._id))) throw new Error('コミュニティに参加している人だけが参加できます');
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room || room.visibility !== 'PUBLIC') throw new Error('このプロジェクトには招待リンクから参加してください');
  await addRoomMember(room, me._id);
  return { ok: true, roomId: room._id };
});

// ルームの情報(チャット画面の上に出す)
export const getRoom = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return null;
  const admin = await isAdmin(me._id);
  const member = isRoomMember(room, me._id);
  if (!member && !admin) return null;
  const ev = await wixData.query('RoomEvents').eq('roomId', roomId).gt('start', new Date()).ascending('start').limit(1).find(SUPPRESS);
  const next = ev.items[0];
  return {
    _id: room._id, name: room.name, presetName: (PRESETS[room.preset] || PRESETS.free).name,
    memo: room.memo || '', memberCount: (room.memberIds || []).length, isMain: !!room.isMain,
    owned: room.ownerId === me._id, isMember: member, isAdmin: admin,
    canAddEvent: member && (!room.isMain || room.ownerId === me._id || admin),
    nextEventId: next ? next._id : null, nextStart: next ? next.start : null, nextPlace: next ? next.place : ''
  };
});

// ルームに予定を足す
export const addRoomEvent = webMethod(Permissions.SiteMember, async (roomId, title, start, place, deadlineDays) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!isRoomMember(room, me._id)) throw new Error('このルームのメンバーだけが追加できます');
  if (room.isMain && room.ownerId !== me._id && !(await isAdmin(me._id))) throw new Error('全体ルームの予定は管理者が追加します');
  return wixData.insert('RoomEvents', {
    roomId, title: title || room.name, start: new Date(start), place: place || '',
    deadline: new Date(new Date(start).getTime() - (deadlineDays || 3) * DAY), createdBy: me._id
  }, SUPPRESS);
});

// 予定を消す:作った人・ルームの作成者・管理者
export const deleteRoomEvent = webMethod(Permissions.SiteMember, async (eventId, reason) => {
  const me = await currentMember.getMember();
  const ev = await wixData.get('RoomEvents', eventId, SUPPRESS);
  if (!ev) return { ok: false };
  const room = await wixData.get('Rooms', ev.roomId, SUPPRESS);
  const admin = await isAdmin(me._id);
  if (ev.createdBy !== me._id && (!room || room.ownerId !== me._id) && !admin) throw new Error('削除できません');
  await removeAll('SessionRSVP', 'eventId', eventId);
  await wixData.remove('RoomEvents', eventId, SUPPRESS);
  if (admin && ev.createdBy !== me._id) await logAction(me._id, 'delete-event', ev.createdBy, ev.title + (reason ? ' 理由: ' + reason : ''));
  return { ok: true };
});

// ルームを消す:作った人か管理者だけ。チャット・予定・出欠・招待リンクも消える
export const deleteRoom = webMethod(Permissions.SiteMember, async (roomId, reason) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return { ok: false };
  const admin = await isAdmin(me._id);
  if (room.ownerId !== me._id && !admin) throw new Error('削除できるのは作った人か管理者だけです');

  const evs = await wixData.query('RoomEvents').eq('roomId', roomId).limit(1000).find(SUPPRESS);
  for (const ev of evs.items) await removeAll('SessionRSVP', 'eventId', ev._id);
  await removeAll('RoomEvents', 'roomId', roomId);
  await removeAll('RoomMessages', 'roomId', roomId);
  await removeAll('Invites', 'roomId', roomId);
  await wixData.remove('Rooms', roomId, SUPPRESS);
  if (room.ownerId !== me._id) await logAction(me._id, 'delete-room', room.ownerId, room.name + (reason ? ' 理由: ' + reason : ''));
  return { ok: true };
});

// 管理画面用:すべてのルーム
export const listAllRooms = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const res = await wixData.query('Rooms').limit(1000).find(SUPPRESS);
  return res.items.map((r) => ({ _id: r._id, name: r.name, memberCount: (r.memberIds || []).length, visibility: r.visibility, isMain: !!r.isMain }));
});

// 管理者:ルームを「全体ルーム」に指定する。参加中の全員をこのルームに入れる
// (これ以降に参加した人は、参加したときに自動で入る)
export const setMainRoom = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');

  // ほかの全体ルームの指定を外す(全体ルームは1つだけ)
  const olds = await wixData.query('Rooms').eq('isMain', true).limit(100).find(SUPPRESS);
  for (const old of olds.items) {
    if (old._id !== roomId) { old.isMain = false; await wixData.update('Rooms', old, SUPPRESS); }
  }

  const profiles = await wixData.query('MusicProfile').eq('communityStatus', 'active').limit(1000).find(SUPPRESS);
  const ids = room.memberIds || [];
  const added = profiles.items.map((p) => p.memberId).filter((id) => id && ids.indexOf(id) < 0);
  room.memberIds = ids.concat(added);
  room.isMain = true;
  await wixData.update('Rooms', room, SUPPRESS);
  await logAction(me._id, 'set-main-room', room.ownerId, room.name + '(' + added.length + '人を追加)');
  return { ok: true, added: added.length };
});

async function removeAll(collection, field, value) {
  const res = await wixData.query(collection).eq(field, value).limit(1000).find(SUPPRESS);
  if (res.items.length) await wixData.bulkRemove(collection, res.items.map((i) => i._id), SUPPRESS);
}

// ルームの名前を変える(立ち上げた人と管理者だけ)
export const renameRoom = webMethod(Permissions.SiteMember, async (roomId, name) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  if (room.ownerId !== me._id && !(await isAdmin(me._id))) throw new Error('名前を変えられるのは、立ち上げた人と管理者だけです');
  name = String(name || '').trim().slice(0, 60);
  if (!name) throw new Error('名前を入れてください');
  room.name = name;
  await wixData.update('Rooms', room, SUPPRESS);
  return { ok: true, name };
});

// 予定を編集する(作った人・ルームを立ち上げた人・管理者)。出欠の回答はそのまま残す
export const updateRoomEvent = webMethod(Permissions.SiteMember, async (eventId, title, start, place, deadlineDays) => {
  const me = await currentMember.getMember();
  const ev = await wixData.get('RoomEvents', eventId, SUPPRESS);
  if (!ev) throw new Error('予定が見つかりません');
  const room = await wixData.get('Rooms', ev.roomId, SUPPRESS);
  const admin = await isAdmin(me._id);
  if (ev.createdBy !== me._id && (!room || room.ownerId !== me._id) && !admin) throw new Error('編集できるのは、作った人・ルームを立ち上げた人・管理者だけです');
  const d = new Date(start);
  if (isNaN(d.getTime())) throw new Error('日時を選んでください');
  ev.title = String(title || '').trim().slice(0, 80) || (room ? room.name : ev.title);
  ev.start = d;
  ev.place = String(place || '').trim().slice(0, 100);
  ev.deadline = new Date(d.getTime() - (Number(deadlineDays) || 3) * DAY);
  await wixData.update('RoomEvents', ev, SUPPRESS);
  return { ok: true };
});
