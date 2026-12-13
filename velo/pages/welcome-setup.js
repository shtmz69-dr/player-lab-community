// ページコード:/welcome-setup(音楽プロフィールの初回設定。プロフィール編集にも使える)
import wixLocationFrontend from 'wix-location-frontend';
import { getMyProfile, saveMyProfile } from 'backend/invites.web';

const INSTRUMENTS = ['ドラム', 'ベース', 'ギター', 'キーボード', 'ボーカル', 'その他'];
const LEVELS = ['はじめて', '1年未満', '1〜3年', '3年以上', '講師'];
const GENRES = ['ロック', 'ジャズ', 'ファンク', 'フュージョン', 'メタル', 'J-POP', 'R&B・ソウル', 'ラテン', 'パンク', 'その他'];
const opt = (list) => list.map((x) => ({ label: x, value: x }));

$w.onReady(async () => {
  $w('#mainDropdown').options = opt(INSTRUMENTS);
  $w('#subDropdown').options = opt(['なし'].concat(INSTRUMENTS));
  $w('#levelRadio').options = opt(LEVELS);
  $w('#genresCheckbox').options = opt(GENRES);

  const p = await getMyProfile();
  $w('#nicknameInput').value = p.nickname || '';
  if (p.main) $w('#mainDropdown').value = p.main;
  $w('#subDropdown').value = p.sub || 'なし';
  if (p.level) $w('#levelRadio').value = p.level;
  $w('#genresCheckbox').value = p.genres || [];
  $w('#artistsInput').value = (p.artists || []).join('、');
  $w('#songsInput').value = (p.wantSongs || []).join('、');
  $w('#bioInput').value = p.bio || '';

  $w('#saveButton').onClick(async () => {
    const split = (s, n) => String(s || '').split(/[、,]/).map((x) => x.trim()).filter(Boolean).slice(0, n);
    await saveMyProfile({
      nickname: $w('#nicknameInput').value,
      main: $w('#mainDropdown').value,
      sub: $w('#subDropdown').value === 'なし' ? '' : $w('#subDropdown').value,
      level: $w('#levelRadio').value,
      genres: $w('#genresCheckbox').value,
      artists: split($w('#artistsInput').value, 5),
      wantSongs: split($w('#songsInput').value, 3),
      bio: String($w('#bioInput').value || '').slice(0, 140)
    });
    wixLocationFrontend.to('/community');
  });
});
