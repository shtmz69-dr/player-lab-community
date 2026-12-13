// backend/chat.web.js
// ルームのチャット(RoomMessages コレクション)。
// 画面はメッセージを数秒ごとに読みに来る(開いている間だけ)。

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import { mediaManager } from 'wix-media-backend';
import wixData from 'wix-data';
import { SUPPRESS, getProfile, isAdmin, logAction, isRoomMember } from 'backend/helpers';

const MAX_TEXT = 2000;
const MAX_IMAGE = 600000; // 画像(縮小後)のおおよその上限

// wix:image://v1/xxxx/name.jpg#... を、画面で表示できる https のURLにする
function imageUrl(wixUrl) {
  const m = /^wix:image:\/\/v1\/([^/]+)\//.exec(wixUrl || '');
  return m ? 'https://static.wixstatic.com/media/' + m[1] : (wixUrl || '');
}

async function openRoom(roomId, me) {
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  const admin = await isAdmin(me._id);
  if (!isRoomMember(room, me._id) && !admin) throw new Error('このルームのメンバーだけが見られます');
  return { room, admin };
}

// メッセージを読む。since(前回読んだ最後の時刻)があれば、それより新しいものだけ
export const listMessages = webMethod(Permissions.SiteMember, async (roomId, since) => {
  const me = await currentMember.getMember();
  const { admin } = await openRoom(roomId, me);

  let q = wixData.query('RoomMessages').eq('roomId', roomId);
  let items;
  if (since) {
    items = (await q.gt('_createdDate', new Date(since)).ascending('_createdDate').limit(100).find(SUPPRESS)).items;
  } else {
    items = (await q.descending('_createdDate').limit(100).find(SUPPRESS)).items.reverse();
  }

  // 書いた人の呼び名と写真(同じ人は1回だけ送る)
  const people = {};
  for (const m of items) {
    if (!people[m.memberId]) {
      const p = await getProfile(m.memberId);
      people[m.memberId] = { nickname: (p && p.nickname) || '(退会した人)', photo: (p && p.photo) || '' };
    }
  }

  // 新しいメッセージがあったときだけ「ここまで読んだ」を記録する
  if (items.length || !since) {
    const p = await getProfile(me._id);
    if (p) {
      p.lastRead = Object.assign({}, p.lastRead || {}, { [roomId]: new Date().toISOString() });
      await wixData.update('MusicProfile', p, SUPPRESS);
    }
  }

  return {
    me: me._id,
    isAdmin: admin,
    people,
    messages: items.map((m) => ({
      _id: m._id,
      memberId: m.memberId,
      date: m._createdDate,
      hidden: !!m.hidden,
      // 非表示のメッセージは、管理者にだけ中身を見せる
      text: m.hidden && !admin ? '' : (m.text || ''),
      image: m.hidden && !admin ? '' : (m.image || '')
    }))
  };
});

// メッセージを送る。image は画面で縮小した画像(data:image/jpeg;base64,...)
export const sendMessage = webMethod(Permissions.SiteMember, async (roomId, text, image) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!isRoomMember(room, me._id)) throw new Error('このルームのメンバーだけが送れます');
  const p = await getProfile(me._id);
  if (!p || p.communityStatus !== 'active') throw new Error('いまは送れません');

  text = String(text || '').trim().slice(0, MAX_TEXT);
  let url = '';
  if (image) {
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(image));
    if (!m || image.length > MAX_IMAGE) throw new Error('画像が大きすぎるか、使えない形式です');
    const info = await mediaManager.upload(
      '/player-lab-chat',
      Buffer.from(m[2], 'base64'),
      'chat-' + Date.now() + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]),
      { mediaOptions: { mimeType: 'image/' + m[1], mediaType: 'image' }, metadataOptions: { isPrivate: false, isVisitorUpload: false } }
    );
    url = imageUrl(info.fileUrl);
  }
  if (!text && !url) throw new Error('メッセージが空です');

  const saved = await wixData.insert('RoomMessages', { roomId, memberId: me._id, text, image: url, hidden: false }, SUPPRESS);
  return { _id: saved._id, date: saved._createdDate };
});

// 管理者:メッセージを非表示にする(消さずに残す)/元に戻す
export const hideMessage = webMethod(Permissions.SiteMember, async (messageId, hide, reason) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const m = await wixData.get('RoomMessages', messageId, SUPPRESS);
  if (!m) return { ok: false };
  m.hidden = hide !== false;
  m.hiddenReason = m.hidden ? (reason || '') : '';
  await wixData.update('RoomMessages', m, SUPPRESS);
  await logAction(me._id, m.hidden ? 'hide-message' : 'show-message', m.memberId, (m.text || '(画像)').slice(0, 40) + (reason ? ' 理由: ' + reason : ''));
  return { ok: true };
});
