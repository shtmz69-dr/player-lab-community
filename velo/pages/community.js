// ページコード:/community(コミュニティのホーム)
// 参加の状態で画面を切り替え、参加中なら「立ち上げた/進行中のプロジェクト」を並べる。
import wixLocationFrontend from 'wix-location-frontend';
import wixWindowFrontend from 'wix-window-frontend';
import { getMyCommunityStatus, createInviteLink } from 'backend/invites.web';
import { listMyRooms } from 'backend/rooms.web';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
function fmt(d) {
  if (!d) return '次の予定はまだありません';
  d = new Date(d);
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]}) ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

$w.onReady(async () => {
  const st = await getMyCommunityStatus();
  if (st.status === 'active' && !st.profileDone) { wixLocationFrontend.to('/welcome-setup'); return; }
  const stateName = { active: 'active', pending: 'pending', removed: 'removed' }[st.status] || 'apply';
  $w('#statusBox').changeState(stateName);
  if (stateName !== 'active') {
    $w('#applyButton').onClick(() => wixLocationFrontend.to('/apply'));
    return;
  }

  $w('#greeting').text = `こんにちは、${st.nickname || ''}さん`;
  $w('#newProjectButton').onClick(() => wixLocationFrontend.to('/new-project'));
  if (st.role === 'admin') { $w('#adminButton').show(); $w('#adminButton').onClick(() => wixLocationFrontend.to('/community-admin')); }

  const { owned, joined } = await listMyRooms();
  setupRepeater('o', owned, true);
  setupRepeater('j', joined, false);
});

// 立ち上げたプロジェクト(o)と進行中のプロジェクト(j)は、同じ作りのリピーター
function setupRepeater(p, items, owned) {
  if (!items.length) { $w(`#${p}Repeater`).collapse(); $w(`#${p}Empty`).expand(); return; }
  $w(`#${p}Empty`).collapse();
  $w(`#${p}Repeater`).onItemReady(($item, it) => {
    $item(`#${p}Name`).text = it.name;
    $item(`#${p}Preset`).text = `${it.presetName} ・ ${it.memberCount}人`;
    $item(`#${p}Next`).text = it.nextStart ? `${fmt(it.nextStart)} ${it.nextPlace || ''}` : fmt(null);
    $item(`#${p}Status`).text = !it.nextEventId ? '' : owned
      ? (it.waiting ? `未回答 ${it.waiting}人` : '全員回答済み')
      : (it.myRsvp ? `回答済み:${it.myRsvp}` : '出欠 未回答');
    $item(`#${p}Missing`).text = it.missing.length ? `${it.missing.join('・')} 募集中` : '';
    $item(`#${p}OpenButton`).onClick(() => wixLocationFrontend.to(`/group/${it.slug}`)); // チャット(Wix Groups)
    if (it.nextEventId) {
      $item(`#${p}EventButton`).show();
      $item(`#${p}EventButton`).onClick(() => wixLocationFrontend.to(`/event?id=${it.nextEventId}`));
    } else {
      $item(`#${p}EventButton`).hide();
    }
    $item(`#${p}InviteButton`).onClick(async () => {
      const { code } = await createInviteLink(it._id);
      const url = `${wixLocationFrontend.baseUrl}/join?code=${code}`;
      await wixWindowFrontend.copyToClipboard(url);
      $item(`#${p}InviteButton`).label = 'リンクをコピーしました';
    });
  });
  $w(`#${p}Repeater`).data = items;
}
