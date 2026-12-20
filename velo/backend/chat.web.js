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
const CHUNK = 260000;      // PDF を分けて送るときの1回分(base64の文字数)
const MAX_CHUNKS = 45;     // PDF は 8MB くらいまで

// wix:image://v1/xxxx/name.jpg#... を、画面で表示できる https のURLにする
function imageUrl(wixUrl) {
  const m = /^wix:image:\/\/v1\/([^/]+)\//.exec(wixUrl || '');
  return m ? 'https://static.wixstatic.com/media/' + m[1] : (wixUrl || '');
}

// PDF:wix:document://v1/ugd/xxxx.pdf/name.pdf を https のURLにする
function documentUrl(wixUrl) {
  const m = /^wix:document:\/\/v1\/(ugd\/[^/]+)/.exec(wixUrl || '');
  return m ? 'https://static.wixstatic.com/' + m[1] : (wixUrl || '');
}

async function openRoom(roomId, me) {
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  const admin = await isAdmin(me._id);
  if (!isRoomMember(room, me._id) && !admin) throw new Error('このルームのメンバーだけが見られます');
  return { room, admin };
}

// メッセージを読む。since(前回読んだ最後の時刻)があれば、それより後に「書かれた・変わった」ものだけ
// (削除や非表示も、ほかの人の画面にすぐ反映されるように、更新日時で見る)
export const listMessages = webMethod(Permissions.SiteMember, async (roomId, since) => {
  const me = await currentMember.getMember();
  const { admin } = await openRoom(roomId, me);

  let q = wixData.query('RoomMessages').eq('roomId', roomId);
  let items;
  if (since) {
    items = (await q.gt('_updatedDate', new Date(since)).ascending('_createdDate').limit(100).find(SUPPRESS)).items;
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
      updated: m._updatedDate,
      deleted: !!m.deleted,
      hidden: !!m.hidden,
      // 非表示のメッセージは、管理者にだけ中身を見せる
      text: m.hidden && !admin ? '' : (m.text || ''),
      image: m.hidden && !admin ? '' : (m.image || ''),
      file: m.hidden && !admin ? '' : (m.file || ''),
      fileName: m.hidden && !admin ? '' : (m.fileName || ''),
      fileSize: m.fileSize || 0
    }))
  };
});

// PDF を分けて受け取る(1回で送れる量に上限があるため)。最後に sendMessage で組み立てる
export const uploadChunk = webMethod(Permissions.SiteMember, async (uploadId, index, data) => {
  const me = await currentMember.getMember();
  const p = await getProfile(me._id);
  if (!p || p.communityStatus !== 'active') throw new Error('いまは送れません');
  if (typeof data !== 'string' || data.length > CHUNK + 1000 || !/^[A-Za-z0-9+/=]*$/.test(data)) throw new Error('ファイルの形が正しくありません');
  if (!(index >= 0 && index < MAX_CHUNKS)) throw new Error('ファイルが大きすぎます(8MBまで)');
  if (index === 0) {
    // 1時間以上前の、送りかけのまま残ったものを片付ける
    const old = await wixData.query('UploadChunks').eq('memberId', me._id).lt('_createdDate', new Date(Date.now() - 3600e3)).limit(1000).find(SUPPRESS);
    if (old.items.length) await wixData.bulkRemove('UploadChunks', old.items.map((i) => i._id), SUPPRESS);
  }
  await wixData.insert('UploadChunks', { uploadId: String(uploadId), idx: index, data, memberId: me._id }, SUPPRESS);
  return { ok: true };
});

async function assemblePdf(me, file) {
  const res = await wixData.query('UploadChunks').eq('uploadId', String(file.uploadId)).eq('memberId', me._id)
    .ascending('idx').limit(1000).find(SUPPRESS);
  const parts = res.items;
  if (!parts.length || parts.length !== file.count) throw new Error('ファイルを受け取れませんでした。もう一度送ってください');
  const buf = Buffer.from(parts.map((x) => x.data).join(''), 'base64');
  await wixData.bulkRemove('UploadChunks', parts.map((x) => x._id), SUPPRESS);
  if (buf.slice(0, 5).toString() !== '%PDF-') throw new Error('PDFファイルだけ送れます');
  const name = String(file.name || 'file.pdf').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  const info = await mediaManager.upload(
    '/player-lab-chat/files', buf, /\.pdf$/i.test(name) ? name : name + '.pdf',
    { mediaOptions: { mimeType: 'application/pdf', mediaType: 'document' }, metadataOptions: { isPrivate: false, isVisitorUpload: false } }
  );
  return { url: documentUrl(info.fileUrl), name, size: buf.length };
}

// メッセージを送る。image は画面で縮小した画像(data:image/jpeg;base64,...)
// file は PDF({ uploadId, count, name }。中身は uploadChunk で先に送っておく)
export const sendMessage = webMethod(Permissions.SiteMember, async (roomId, text, image, file) => {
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
  let pdf = null;
  if (file && file.uploadId) pdf = await assemblePdf(me, file);
  if (!text && !url && !pdf) throw new Error('メッセージが空です');

  const saved = await wixData.insert('RoomMessages', {
    roomId, memberId: me._id, text, image: url,
    file: pdf ? pdf.url : '', fileName: pdf ? pdf.name : '', fileSize: pdf ? pdf.size : 0,
    hidden: false
  }, SUPPRESS);
  return { _id: saved._id, date: saved._createdDate };
});

// メッセージを削除する(書いた本人か管理者)。中身を消して「削除しました」だけ残す
export const deleteMessage = webMethod(Permissions.SiteMember, async (messageId) => {
  const me = await currentMember.getMember();
  const m = await wixData.get('RoomMessages', messageId, SUPPRESS);
  if (!m || m.deleted) return { ok: true };
  const admin = await isAdmin(me._id);
  if (m.memberId !== me._id && !admin) throw new Error('削除できるのは、書いた本人と管理者だけです');
  const before = (m.text || (m.fileName ? '(PDF) ' + m.fileName : '(画像)')).slice(0, 40);
  Object.assign(m, { deleted: true, deletedBy: me._id, text: '', image: '', file: '', fileName: '', fileSize: 0 });
  await wixData.update('RoomMessages', m, SUPPRESS);
  if (m.memberId !== me._id) await logAction(me._id, 'delete-message', m.memberId, before);
  return { ok: true };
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
  await logAction(me._id, m.hidden ? 'hide-message' : 'show-message', m.memberId, (m.text || (m.fileName ? '(PDF) ' + m.fileName : '(画像)')).slice(0, 40) + (reason ? ' 理由: ' + reason : ''));
  return { ok: true };
});
