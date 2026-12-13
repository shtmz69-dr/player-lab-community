// ページコード:/apply(参加の申し込み。会場QRコードの行き先)
import wixLocationFrontend from 'wix-location-frontend';
import { authentication } from 'wix-members-frontend';
import { applyToCommunity } from 'backend/invites.web';

$w.onReady(() => {
  $w('#instrumentDropdown').options = ['ドラム', 'ベース', 'ギター', 'キーボード', 'ボーカル', 'その他'].map((x) => ({ label: x, value: x }));
  $w('#applyButton').onClick(async () => {
    if (!$w('#instrumentDropdown').value) { $w('#message').text = '担当楽器を選んでください'; return; }
    $w('#applyButton').disable();
    if (!authentication.loggedIn()) await authentication.promptLogin({ mode: 'signup' });
    const r = await applyToCommunity($w('#instrumentDropdown').value, $w('#noteInput').value);
    if (!r.ok) { $w('#message').text = r.reason; $w('#applyButton').enable(); return; }
    if (r.status === 'active') { wixLocationFrontend.to('/community'); return; }
    $w('#message').text = '申し込みを受け付けました。管理者が確認したら参加できるようになります。';
  });
});
