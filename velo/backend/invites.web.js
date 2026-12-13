// backend/invites.web.js
// コミュニティへの参加と招待リンク。
//
// 前提:Wixの会員登録は「自動承認」のまま(レッスン購入や体験申し込みを止めないため)。
// コミュニティに入れるかどうかは、MusicProfile の communityStatus で別に管理する。
//   active  … 参加中(Drum Lab.生、招待リンクから来た人、承認された人)
//   pending … 承認待ち(会場QR・申し込みから来た人)
//   removed … 退会(荒らし・規約違反)
//
// 使うコレクション:Invites(権限は「管理者のみ」)、MusicProfile、Rooms

import { Permissions, webMethod } from 'wix-web-module';
import { authentication, currentMember } from 'wix-members-backend';
import { members } from 'wix-groups-backend';
import wixData from 'wix-data';
import { isAdmin, logAction, getProfile } from 'backend/helpers';

const SUPPRESS = { suppressAuth: true };
const LINK_DAYS = 7;

function randomCode() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// Drum Lab.生かどうか。My Drum Lab のデータの持ち方に合わせて書き換える
async function isDrumLabStudent(memberId) {
  // TODO: My Drum Lab のコレクション名と項目名に合わせる(例:'DrumLabStudents' に memberId があるか)
  return false;
}

// コミュニティのページを開いたときに呼ぶ:自分の状態を返す(プロフィールがなければ作る)
export const getMyCommunityStatus = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  let profile = await getProfile(me._id);
  if (!profile) {
    const student = await isDrumLabStudent(me._id);
    profile = await wixData.insert('MusicProfile', {
      memberId: me._id,
      nickname: (me.profile && me.profile.nickname) || '',
      role: student ? 'drumlab' : 'member',
      communityStatus: student ? 'active' : 'none', // none = まだ申し込んでいない
      profileDone: false
    }, SUPPRESS);
  }
  return { status: profile.communityStatus, role: profile.role, profileDone: !!profile.profileDone };
});

// ルームのメンバーが招待リンクを作る
export const createInviteLink = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  // TODO: me がこのルーム(グループ)のメンバーかを確認する

  const code = randomCode();
  await wixData.insert('Invites', {
    code, roomId, groupId: room.groupId, createdBy: me._id,
    expires: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000)
  }, SUPPRESS);
  return { code }; // ページ側で https://サイト/join?code=... の形にする
});

// 招待リンクの中身を見る(「〇〇さんから△△に誘われています」の表示用)
export const getInvite = webMethod(Permissions.Anyone, async (code) => {
  const invite = await findValidInvite(code);
  if (!invite) return { valid: false };
  const room = await wixData.get('Rooms', invite.roomId, SUPPRESS);
  return { valid: true, roomName: room ? room.name : '' };
});

// 招待リンクで参加する(ログイン済みの人が呼ぶ)
// 会員登録がまだの人は、/join ページでWixの登録画面を出してから、これを呼ぶ
export const joinWithInvite = webMethod(Permissions.SiteMember, async (code) => {
  const invite = await findValidInvite(code);
  if (!invite) return { ok: false, reason: 'リンクが無効か、期限が切れています' };
  const me = await currentMember.getMember();
  const profile = await ensureProfile(me);
  if (profile.communityStatus === 'removed') return { ok: false, reason: 'このアカウントは参加できません' };

  await members.addGroupMembers({ groupId: invite.groupId, memberIds: [me._id] }, SUPPRESS);
  await wixData.update('MusicProfile', Object.assign(profile, {
    communityStatus: 'active',
    invitedBy: profile.invitedBy || invite.createdBy,
    approvedBy: profile.approvedBy || 'link'
  }), SUPPRESS);
  return { ok: true, roomId: invite.roomId };
});

// 申し込み(会場QRなど、紹介なし):承認待ちにする
export const applyToCommunity = webMethod(Permissions.SiteMember, async (instrument, note) => {
  const me = await currentMember.getMember();
  const profile = await ensureProfile(me);
  if (profile.communityStatus === 'active') return { ok: true, status: 'active' };
  if (profile.communityStatus === 'removed') return { ok: false, reason: 'このアカウントは参加できません' };
  await wixData.update('MusicProfile', Object.assign(profile, {
    communityStatus: 'pending', main: instrument, applyNote: note || '', appliedAt: new Date()
  }), SUPPRESS);
  return { ok: true, status: 'pending' };
});

// 管理者:承認待ちの一覧
export const listPending = webMethod(Permissions.SiteMember, async () => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const res = await wixData.query('MusicProfile').eq('communityStatus', 'pending').ascending('appliedAt').find(SUPPRESS);
  return res.items.map((p) => ({ memberId: p.memberId, nickname: p.nickname, main: p.main, applyNote: p.applyNote, appliedAt: p.appliedAt }));
});

// 管理者:承認する
export const approveApplicant = webMethod(Permissions.SiteMember, async (memberId) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const profile = await getProfile(memberId);
  if (!profile) return { ok: false };
  await wixData.update('MusicProfile', Object.assign(profile, { communityStatus: 'active', approvedBy: me._id }), SUPPRESS);
  await logAction(me._id, 'approve-member', memberId, profile.applyNote || '');
  // TODO: 承認のお知らせメール(Wixの自動メール / triggeredEmails)
  return { ok: true };
});

async function ensureProfile(me) {
  const found = await getProfile(me._id);
  if (found) return found;
  return wixData.insert('MusicProfile', {
    memberId: me._id, nickname: (me.profile && me.profile.nickname) || '',
    role: 'member', communityStatus: 'none', profileDone: false
  }, SUPPRESS);
}

async function findValidInvite(code) {
  if (!code) return null;
  const res = await wixData.query('Invites').eq('code', code).gt('expires', new Date()).find(SUPPRESS);
  return res.items[0] || null;
}
