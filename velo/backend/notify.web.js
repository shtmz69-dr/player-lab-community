// backend/notify.web.js
// 管理者からの大事なお知らせを、参加者のメールアドレスに送る(Wix の自動メールを使う)。
//
// 準備:Wix のダッシュボードで「会員に送る」自動メールを1つ作り、そのメールIDを下の TEMPLATE_ID に入れる。
// メールの本文・件名で使える変数:subject(件名)、body(本文)、roomName(ルーム名)、link(開くURL)

import { Permissions, webMethod } from 'wix-web-module';
import { currentMember } from 'wix-members-backend';
import { triggeredEmails } from 'wix-crm-backend';
import wixData from 'wix-data';
import { SUPPRESS, isAdmin, logAction } from 'backend/helpers';

const TEMPLATE_ID = 'plc_notice'; // ← 作った自動メールのID に合わせる
const BATCH = 15;                 // 1回に送る人数(処理時間の上限があるため、分けて送る)

// 送る相手の一覧(参加中の人だけ)
async function recipients(target, roomId) {
  const res = await wixData.query('MusicProfile').eq('communityStatus', 'active').ascending('_createdDate').limit(1000).find(SUPPRESS);
  let ids = res.items.map((p) => p.memberId).filter(Boolean);
  let roomName = '';
  if (target === 'room') {
    const room = await wixData.get('Rooms', roomId, SUPPRESS);
    if (!room) throw new Error('ルームが見つかりません');
    const inRoom = room.memberIds || [];
    ids = ids.filter((id) => inRoom.indexOf(id) >= 0);
    roomName = room.name;
  }
  return { ids, roomName };
}

// 何人に届くか(送る前の確認用)
export const countRecipients = webMethod(Permissions.SiteMember, async (target, roomId) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  const r = await recipients(target, roomId);
  return { total: r.ids.length, roomName: r.roomName };
});

// お知らせを送る。offset 番目の人から BATCH 人ずつ送り、次に送る位置(next)を返す。
// 画面は next が null になるまで繰り返し呼ぶ
export const sendAnnouncement = webMethod(Permissions.SiteMember, async (target, roomId, subject, body, link, offset) => {
  const me = await currentMember.getMember();
  if (!(await isAdmin(me._id))) throw new Error('管理者だけが使えます');
  subject = String(subject || '').trim().slice(0, 120);
  body = String(body || '').trim().slice(0, 3000);
  link = /^https:\/\//.test(String(link || '')) ? String(link) : '';
  if (!subject || !body) throw new Error('件名と本文を入れてください');

  const { ids, roomName } = await recipients(target, roomId);
  const start = Math.max(0, Number(offset) || 0);
  const batch = ids.slice(start, start + BATCH);
  const results = await Promise.all(batch.map((memberId) =>
    triggeredEmails.emailMember(TEMPLATE_ID, memberId, {
      variables: { subject, body, roomName: roomName || 'Player Lab Community', link: link || '' }
    }).then(() => true).catch((e) => { console.error('お知らせメールを送れませんでした', memberId, e); return false; })
  ));
  const sent = results.filter(Boolean).length;
  const next = start + BATCH < ids.length ? start + BATCH : null;

  if (start === 0) {
    await logAction(me._id, 'announce', target === 'room' ? roomId : 'all', subject + '(' + ids.length + '人へ)');
  }
  return { sent, failed: batch.length - sent, next, total: ids.length };
});
