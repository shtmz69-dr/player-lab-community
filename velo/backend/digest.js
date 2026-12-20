// backend/digest.js
// 1日1回のまとめメール。jobs.config から毎晩1回呼ばれる(ページからは呼べない)。
// その日に「自分が入っているルームに、他の人の新しい投稿」か「届いている招待」がある人にだけ送る。
// すでにチャットを開いて読んだ投稿は数えない。プロフィールで「受け取らない」にした人には送らない。
//
// 準備:Wix の自動メールで「会員に送る」メールを作り、ID を plc_digest にする。
//       変数:summary(ルームごとの新着の一覧)、count(新着の数)、link(コミュニティを開くURL)

import wixData from 'wix-data';
import { triggeredEmails } from 'wix-crm-backend';
import { SUPPRESS } from 'backend/helpers';

const TEMPLATE_ID = 'plc_digest';
const SITE_URL = 'https://www.example.com/community'; // ← 自分のサイトの /community のURLに書き換える
const DAY = 24 * 60 * 60 * 1000;

// 誰に何を送るかを決める(データを受け取って計算するだけ。テストしやすいよう分けてある)
export function buildDigests(profiles, rooms, messages, now) {
  const byRoom = {};
  messages.forEach((m) => { (byRoom[m.roomId] = byRoom[m.roomId] || []).push(m); });
  const out = [];
  profiles.forEach((p) => {
    if (p.communityStatus !== 'active' || p.digestOff === true || !p.memberId) return;
    if (p.lastDigestAt && now - new Date(p.lastDigestAt).getTime() < 20 * 3600e3) return; // 同じ日に2回送らない
    const lastRead = p.lastRead || {};
    const lines = [];
    let total = 0;
    rooms.forEach((r) => {
      if ((r.memberIds || []).indexOf(p.memberId) < 0) return;
      const read = lastRead[r._id] ? new Date(lastRead[r._id]).getTime() : 0;
      const n = (byRoom[r._id] || []).filter((m) => m.memberId !== p.memberId && new Date(m._createdDate).getTime() > read).length;
      if (n > 0) { lines.push('・' + r.name + ':新着 ' + n + '件'); total += n; }
    });
    const invites = rooms.filter((r) => (r.invitedIds || []).indexOf(p.memberId) >= 0 && (r.memberIds || []).indexOf(p.memberId) < 0);
    if (invites.length) lines.push('・招待が' + invites.length + '件届いています(' + invites.map((r) => r.name).join('、') + ')');
    if (lines.length) out.push({ profile: p, summary: lines.join('\n'), count: total });
  });
  return out;
}

// jobs.config から呼ばれる
export async function sendDailyDigest() {
  const now = Date.now();
  const messages = (await wixData.query('RoomMessages').gt('_createdDate', new Date(now - DAY)).ne('hidden', true).ne('deleted', true).limit(1000).find(SUPPRESS)).items;
  const rooms = (await wixData.query('Rooms').limit(1000).find(SUPPRESS)).items;
  const profiles = (await wixData.query('MusicProfile').eq('communityStatus', 'active').limit(1000).find(SUPPRESS)).items;
  const list = buildDigests(profiles, rooms, messages, now);

  let sent = 0;
  for (let i = 0; i < list.length; i += 10) {
    await Promise.all(list.slice(i, i + 10).map(async (d) => {
      try {
        await triggeredEmails.emailMember(TEMPLATE_ID, d.profile.memberId, {
          variables: { summary: d.summary, count: String(d.count), link: SITE_URL }
        });
        d.profile.lastDigestAt = new Date(now);
        await wixData.update('MusicProfile', d.profile, SUPPRESS);
        sent++;
      } catch (e) {
        console.error('まとめメールを送れませんでした', d.profile.memberId, e);
      }
    }));
  }
  console.log('まとめメール:' + sent + '人に送信(対象 ' + list.length + '人)');
  return { sent, target: list.length };
}
