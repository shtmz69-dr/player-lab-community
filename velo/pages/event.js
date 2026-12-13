// ページコード:/event?id=...(イベントと出欠)
import wixLocationFrontend from 'wix-location-frontend';
import { getEventDetail, answerRsvp } from 'backend/rsvp.web';
import { deleteRoomEvent } from 'backend/rooms.web';

const WD = ['日', '月', '火', '水', '木', '金', '土'];
function fmt(d) {
  d = new Date(d);
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]}) ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

$w.onReady(async () => {
  const id = wixLocationFrontend.query.id;
  const ev = await getEventDetail(id);
  if (!ev) { $w('#title').text = 'このイベントは見られません'; $w('#answerBox').collapse(); return; }

  $w('#title').text = ev.title;
  $w('#when').text = `${fmt(ev.start)} ・ ${ev.place || '場所未定'}`;
  $w('#deadline').text = ev.deadline ? `締切 ${fmt(ev.deadline)}` : '';
  $w('#parts').text = ev.usesParts
    ? Object.keys(ev.counts).map((p) => `${p} ${ev.counts[p]}`).join(' ・ ') + (ev.missing.length ? `(${ev.missing.join('・')} 募集中)` : '')
    : `回答 ${ev.answeredCount}人`;
  $w('#openRoomButton').onClick(() => wixLocationFrontend.to(`/group/${ev.slug}`));

  if (!ev.isMember) { $w('#answerBox').collapse(); } else {
    $w('#answerRadio').options = ev.options.map((o, i) => ({ label: o, value: String(i) }));
    $w('#answerRadio').value = ev.myAnswer === null ? '0' : String(ev.myAnswer);
    $w('#partDropdown').options = ['Dr', 'Ba', 'Gt', 'Key', 'Vo', 'その他'].map((p) => ({ label: p, value: p }));
    if (ev.myPart) $w('#partDropdown').value = ev.myPart;
    if (!ev.usesParts) $w('#partDropdown').collapse();
    $w('#answerButton').onClick(async () => {
      await answerRsvp(ev._id, Number($w('#answerRadio').value), $w('#partDropdown').value, $w('#commentInput').value);
      $w('#message').text = '回答しました';
    });
  }

  if (ev.canDelete) {
    $w('#deleteButton').show();
    let armed = false; // 1回目で確認、2回目で削除
    $w('#deleteButton').onClick(async () => {
      if (!armed) { armed = true; $w('#deleteButton').label = 'もう一度押すと削除します'; return; }
      await deleteRoomEvent(ev._id, '');
      wixLocationFrontend.to('/community');
    });
  }
});
