// backend/invites.web.js
// 参加の状態・招待リンク・申し込み・プロフィール。
//
// 前提:Wixの会員登録は「自動承認」のまま。コミュニティに入れるかどうかは
// MusicProfile の communityStatus で管理する。
//   none(未申し込み) / pending(承認待ち) / active(参加中) / removed(退会)

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import { members as groupMembers } from 'wix-groups-backend';
import wixData from 'wix-data';
import { SUPPRESS, DAY, getProfile, isAdmin, logAction, addRoomMember } from 'backend/helpers';

const LINK_DAYS = 7;

function randomCode() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Drum Lab.生かどうか。My Drum Lab のデータの持ち方に合わせて書き換える
async function isDrumLabStudent(memberId) {
  // TODO: My Drum Lab のコレクション名と項目名に合わせる
  // 例:const res = await wixData.query('DrumLabStudents').eq('memberId', memberId).find(SUPPRESS);
  //     return res.items.length > 0;
  return false;
}

async function ensureProfile(me) {
  const found = await getProfile(me._id);
  if (found) return found;
  const student = await isDrumLabStudent(me._id);
  const created = await wixData.insert('MusicProfile', {
    memberId: me._id,
    nickname: (me.profile && me.profile.nickname) || '',
    role: student ? 'drumlab' : 'member',
    communityStatus: student ? 'active' : 'none',
    profileDone: false
  }, SUPPRESS);
  if (student) await addToMainRoom(me._id);
  return created;
}

// 全体ルーム(管理者が指定したルーム)に入れる。全体ルームがなければ何もしない
async function addToMainRoom(memberId) {
  const res = await wixData.query('Rooms').eq('isMain', true).limit(1).find(SUPPRESS);
  if (res.items[0]) await addRoomMember(res.items[0], memberId, groupMembers);
}

// コミュニティのページを開いたときに呼ぶ
export const getMyCommunityStatus = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  const p = await ensureProfile(me);
  return { status: p.communityStatus, role: p.role, profileDone: !!p.profileDone, nickname: p.nickname, photo: p.photo || '' };
});

// 自分のプロフィールを読む/保存する(初回設定とプロフィール編集)
export const getMyProfile = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  return ensureProfile(me);
});

export const saveMyProfile = webMethod(Permissions.SiteMember, async (data) => {
  const me = await currentMember.getMember();
  const p = await ensureProfile(me);
  const allowed = ['nickname', 'main', 'sub', 'level', 'genres', 'artists', 'wantSongs', 'bio', 'photo'];
  if (data.photo && (String(data.photo).indexOf('data:image/') !== 0 || data.photo.length > 200000)) throw new Error('写真が大きすぎます');
  allowed.forEach((k) => { if (data[k] !== undefined) p[k] = data[k]; });
  p.profileDone = true;
  return wixData.update('MusicProfile', p, SUPPRESS);
});

// ルームのメンバーが招待リンクを作る
export const createInviteLink = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  if ((room.memberIds || []).indexOf(me._id) < 0) throw new Error('このルームのメンバーだけが作れます');
  const code = randomCode();
  await wixData.insert('Invites', {
    code, roomId, createdBy: me._id, expires: new Date(Date.now() + LINK_DAYS * DAY)
  }, SUPPRESS);
  return { code };
});

// 招待リンクの中身(「△△に誘われています」の表示用)
export const getInvite = webMethod(Permissions.Anyone, async (code) => {
  const invite = await findValidInvite(code);
  if (!invite) return { valid: false };
  const room = await wixData.get('Rooms', invite.roomId, SUPPRESS);
  return { valid: true, roomName: room ? room.name : '' };
});

// 招待リンクで参加する(ログイン済みの人が呼ぶ)。承認なしで参加中になる
export const joinWithInvite = webMethod(Permissions.SiteMember, async (code) => {
  const invite = await findValidInvite(code);
  if (!invite) return { ok: false, reason: 'リンクが無効か、期限が切れています' };
  const me = await currentMember.getMember();
  const p = await ensureProfile(me);
  if (p.communityStatus === 'removed') return { ok: false, reason: 'このアカウントは参加できません' };

  const room = await wixData.get('Rooms', invite.roomId, SUPPRESS);
  if (!room) return { ok: false, reason: 'ルームが見つかりません' };
  await addRoomMember(room, me._id, groupMembers);

  p.communityStatus = 'active';
  p.invitedBy = p.invitedBy || invite.createdBy;
  p.approvedBy = p.approvedBy || 'link';
  await wixData.update('MusicProfile', p, SUPPRESS);
  if (!room.isMain) await addToMainRoom(me._id);
  return { ok: true, roomId: room._id, slug: room.slug, profileDone: !!p.profileDone };
});

// 申し込み(会場QRなど、紹介なし):承認待ちにする
export const applyToCommunity = webMethod(Permissions.SiteMember, async (instrument, note) => {
  const me = await currentMember.getMember();
  const p = await ensureProfile(me);
  if (p.communityStatus === 'active') return { ok: true, status: 'active' };
  if (p.communityStatus === 'removed') return { ok: false, reason: 'このアカウントは参加できません' };
  p.communityStatus = 'pending';
  p.main = instrument;
  p.applyNote = note || '';
  p.appliedAt = new Date();
  await wixData.update('MusicProfile', p, SUPPRESS);
  return { ok: true, status: 'pending' };
});

// 管理者:承認待ちの一覧
export const listPending = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const res = await wixData.query('MusicProfile').eq('communityStatus', 'pending').ascending('appliedAt').find(SUPPRESS);
  return res.items.map((p) => ({ _id: p._id, memberId: p.memberId, nickname: p.nickname, main: p.main, applyNote: p.applyNote }));
});

// 管理者:承認する
export const approveApplicant = webMethod(Permissions.SiteMember, async (memberId) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const p = await getProfile(memberId);
  if (!p) return { ok: false };
  p.communityStatus = 'active';
  p.approvedBy = me._id;
  await wixData.update('MusicProfile', p, SUPPRESS);
  await addToMainRoom(memberId);
  await logAction(me._id, 'approve-member', memberId, p.applyNote || '');
  return { ok: true };
});

async function findValidInvite(code) {
  if (!code) return null;
  const res = await wixData.query('Invites').eq('code', code).gt('expires', new Date()).find(SUPPRESS);
  return res.items[0] || null;
}
