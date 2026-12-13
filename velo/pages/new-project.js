// ページコード:/new-project(プロジェクトを始める)
import wixLocationFrontend from 'wix-location-frontend';
import { listPresets, createRoomFromPreset } from 'backend/rooms.web';

$w.onReady(async () => {
  $w('#presetDropdown').options = await listPresets();
  $w('#presetDropdown').value = 'session';
  $w('#visibilityRadio').options = [
    { label: '公開(コミュニティの誰でも参加)', value: 'PUBLIC' },
    { label: '招待制(誘った人だけ)', value: 'PRIVATE' }
  ];
  $w('#visibilityRadio').value = 'PRIVATE';
  const hours = [];
  for (let h = 6; h <= 23; h++) hours.push({ label: String(h).padStart(2, '0'), value: String(h).padStart(2, '0') });
  $w('#hourDropdown').options = hours;
  $w('#hourDropdown').value = '19';
  $w('#minuteDropdown').options = ['00', '15', '30', '45'].map((m) => ({ label: m, value: m }));
  $w('#minuteDropdown').value = '00';

  $w('#createButton').onClick(async () => {
    const date = $w('#datePicker').value; // 日付を選ばなければ、日時はあとで決める
    let start = null;
    if (date) {
      start = new Date(date);
      start.setHours(Number($w('#hourDropdown').value), Number($w('#minuteDropdown').value), 0, 0);
    }
    $w('#createButton').disable();
    $w('#message').text = '作成しています…';
    try {
      await createRoomFromPreset($w('#presetDropdown').value, $w('#nameInput').value, $w('#visibilityRadio').value, start, $w('#placeInput').value);
      wixLocationFrontend.to('/community');
    } catch (e) {
      $w('#message').text = 'うまく作れませんでした:' + e.message;
      $w('#createButton').enable();
    }
  });
});
