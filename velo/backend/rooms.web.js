// backend/rooms.web.js
// ルーム(= Wix Groups のグループ)とルームのイベント。
// チャットは Wix Groups のグループページをそのまま使う。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import { groups } from 'wix-groups-backend';
import wixData from 'wix-data';
import { PRESETS, PARTS } from 'backend/presets';
import { members as groupMembers } from 'wix-groups-backend';
import { SUPPRESS, DAY, isAdmin, isActive, logAction } from 'backend/helpers';

// プリセット一覧(「プロジェクトを始める」のドロップダウン用)
export const listPresets = webMethod(Permissions.SiteMember, async () => {
  return Object.keys(PRESETS).map((id) => ({ value: id, label: PRESETS[id].name }));
});

// プロジェクトを始める:プリセット・名前・公開範囲・最初の日時と場所
export const createRoomFromPreset = webMethod(Permissions.SiteMember, async (presetId, name, visibility, start, place) => {
  const me = await currentMember.getMember();
  if (!(await isActive(me._id))) throw new Error('コミュニティに参加している人だけが作れます');
  const preset = PRESETS[presetId] || PRESETS.free;
  const isPublic = visibility === 'PUBLIC';

  const group = await groups.createGroup({
    name: name || preset.name,
    privacyStatus: isPublic ? 'PUBLIC' : 'PRIVATE'
  });

  const room = await wixData.insert('Rooms', {
    groupId: group._id,
    slug: group.slug,
    preset: presetId,
    name: group.name,
    ownerId: me._id,
    memberIds: [me._id],
    memo: preset.memo,
    visibility: isPublic ? 'PUBLIC' : 'PRIVATE'
  }, SUPPRESS);

  if (start) {
    await wixData.insert('RoomEvents', {
      roomId: room._id, title: room.name, start: new Date(start), place: place || '',
      deadline: new Date(new Date(start).getTime() - 3 * DAY), createdBy: me._id
    }, SUPPRESS);
  }
  return { roomId: room._id, slug: room.slug };
});

// ホーム画面:自分が立ち上げたプロジェクトと、進行中のプロジェクト
export const listMyRooms = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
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
        missing = PARTS.filter((p) => parts.indexOf(p) < 0);
      }
      waiting = (room.memberIds || []).length - answers.items.length;
    }
    cards.push({
      _id: room._id,
      name: room.name,
      slug: room.slug,
      presetName: preset.name,
      owned: room.ownerId === me._id,
      isMain: !!room.isMain,
      memberCount: (room.memberIds || []).length,
      nextEventId: next ? next._id : null,
      nextStart: next ? next.start : null,
      nextPlace: next ? next.place : '',
      myRsvp: rsvp,
      waiting: Math.max(0, waiting),
      missing
    });
  }
  const main = cards.find((c) => c.isMain) || null;
  const rest = cards.filter((c) => !c.isMain);
  return { main, owned: rest.filter((c) => c.owned), joined: rest.filter((c) => !c.owned) };
});

// ルームにイベントを足す
export const addRoomEvent = webMethod(Permissions.SiteMember, async (roomId, title, start, place, deadlineDays) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room || (room.memberIds || []).indexOf(me._id) < 0) throw new Error('このルームのメンバーだけが追加できます');
  if (room.isMain && room.ownerId !== me._id && !(await isAdmin(me._id))) throw new Error('全体ルームの予定は管理者が追加します');
  return wixData.insert('RoomEvents', {
    roomId, title: title || room.name, start: new Date(start), place: place || '',
    deadline: new Date(new Date(start).getTime() - (deadlineDays || 3) * DAY), createdBy: me._id
  }, SUPPRESS);
});

// イベントを消す:作った人・ルームの作成者・管理者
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

// ルームを消す:作った人か管理者だけ
export const deleteRoom = webMethod(Permissions.SiteMember, async (roomId, reason) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) return { ok: false };
  const admin = await isAdmin(me._id);
  if (room.ownerId !== me._id && !admin) throw new Error('削除できるのは作った人か管理者だけです');

  // TODO: deleteGroup の引数は公式リファレンスで確認する
  await groups.deleteGroup(room.groupId, SUPPRESS);
  const evs = await wixData.query('RoomEvents').eq('roomId', roomId).limit(1000).find(SUPPRESS);
  for (const ev of evs.items) await removeAll('SessionRSVP', 'eventId', ev._id);
  await removeAll('RoomEvents', 'roomId', roomId);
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
  for (let i = 0; i < added.length; i += 50) {
    await groupMembers.addGroupMembers({ groupId: room.groupId, memberIds: added.slice(i, i + 50) }, SUPPRESS);
  }
  await logAction(me._id, 'set-main-room', room.ownerId, room.name + '(' + added.length + '人を追加)');
  return { ok: true, added: added.length };
});

async function removeAll(collection, field, value) {
  const res = await wixData.query(collection).eq(field, value).limit(1000).find(SUPPRESS);
  if (res.items.length) await wixData.bulkRemove(collection, res.items.map((i) => i._id), SUPPRESS);
}
