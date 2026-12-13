// backend/invites.web.js
// 招待リンクと登録。
// ・招待リンクから来た人 → 登録と同時に自動承認して、誘われたグループ(ルーム)に入れる
// ・申し込み(会場QRなど)の人 → 登録だけ。承認は管理者がWixの会員管理で行う
//
// 前提:Wixの「会員登録の設定」は「手動で承認した人だけ」にしておく。
// 使うコレクション:Invites(権限は「管理者のみ」にして、フロントから読ませない)

import { Permissions, webMethod } from 'wix-web-module';
import { authentication, currentMember } from 'wix-members-backend';
import { members } from 'wix-groups-backend';
import wixData from 'wix-data';

const SUPPRESS = { suppressAuth: true };
const LINK_DAYS = 7;

function randomCode() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// ルームのメンバーが招待リンクを作る
export const createInviteLink = webMethod(Permissions.SiteMember, async (roomId) => {
  const me = await currentMember.getMember();
  const room = await wixData.get('Rooms', roomId, SUPPRESS);
  if (!room) throw new Error('ルームが見つかりません');
  // TODO: me がこのルーム(グループ)のメンバーかを確認する(members.listMemberships など)

  const code = randomCode();
  await wixData.insert('Invites', {
    code,
    roomId,
    groupId: room.groupId,
    createdBy: me._id,
    expires: new Date(Date.now() + LINK_DAYS * 24 * 60 * 60 * 1000)
  }, SUPPRESS);
  return { code }; // ページ側で https://サイト/join?code=... の形にする
});

// 招待リンクの中身を見る(登録画面に「〇〇さんから△△に誘われています」と出す用)
export const getInvite = webMethod(Permissions.Anyone, async (code) => {
  const invite = await findValidInvite(code);
  if (!invite) return { valid: false };
  const room = await wixData.get('Rooms', invite.roomId, SUPPRESS);
  return { valid: true, roomName: room ? room.name : '', invitedBy: invite.createdBy };
});

// 招待リンクからの登録:登録 → 自動承認 → グループに追加 → ログイン用のトークンを返す
export const registerWithInvite = webMethod(Permissions.Anyone, async (code, email, password, nickname, instrument) => {
  const invite = await findValidInvite(code);
  if (!invite) return { ok: false, reason: 'リンクが無効か、期限が切れています' };

  const registration = await authentication.register(email, password, {
    contactInfo: { firstName: nickname }
  });
  // 手動承認の設定なので approvalToken が返る。招待リンクの人だけここで承認する
  const sessionToken = await authentication.approveByToken(registration.approvalToken);
  const memberId = registration.member._id;

  await members.addGroupMembers({ groupId: invite.groupId, memberIds: [memberId] }, SUPPRESS);

  await wixData.insert('MusicProfile', {
    memberId, nickname, main: instrument, role: 'member',
    invitedBy: invite.createdBy, inviteCode: code, approvedBy: 'link'
  }, SUPPRESS);

  return { ok: true, sessionToken, roomId: invite.roomId };
});

// 申し込み(紹介なし):登録だけして承認待ちにする
export const applyForMembership = webMethod(Permissions.Anyone, async (email, password, nickname, instrument, note) => {
  const registration = await authentication.register(email, password, {
    contactInfo: { firstName: nickname }
  });
  await wixData.insert('MusicProfile', {
    memberId: registration.member._id, nickname, main: instrument, role: 'member', applyNote: note || ''
  }, SUPPRESS);
  return { ok: true, status: registration.status }; // 'PENDING' のはず
});

async function findValidInvite(code) {
  if (!code) return null;
  const res = await wixData.query('Invites').eq('code', code).gt('expires', new Date()).find(SUPPRESS);
  return res.items[0] || null;
}
