# Velo の組み方(Player Lab Community 本番用)

My Drum Lab と同じWixサイトに、Velo のコードを足していきます。
Dev Mode(開発者モード)はすでにオンなので、新しく設定することはありません。

このフォルダのコードは **書き始めのひな形** です。Wixのエディタに貼ってから、
コレクションやページの要素の名前を合わせ、プレビューで動作を確かめてください。

## 大事な前提:Wixの会員登録の設定は変えない

Wixの会員登録は **今のまま(自動承認)** にします。手動承認にすると、体験レッスンや
レッスン購入で会員登録した人まで承認待ちになり、すぐに買えなくなるためです。

コミュニティに入れるかどうかは、Wixの承認とは別に、`MusicProfile` の
`communityStatus` で管理します。

| communityStatus | 意味 | どうなるか |
| --- | --- | --- |
| `none` | Wix会員だが、コミュニティにはまだ申し込んでいない | 「参加を申し込む」を表示 |
| `pending` | 会場QR・申し込みから来て、承認待ち | 「承認待ちです」を表示 |
| `active` | 参加中(Drum Lab.生、招待リンクから来た人、承認された人) | コミュニティを使える |
| `removed` | 退会(荒らし・規約違反) | コミュニティに入れない |

コミュニティの各ページは、開いたときに `getMyCommunityStatus()` を呼び、`active` 以外なら
対応する画面に切り替えます。

## どこに何を置くか

Wixエディタ左の「コード」パネルには、置き場所が3つあります。

| 置き場所 | 何を書くか | このフォルダのファイル |
| --- | --- | --- |
| **ページコード**(各ページの下に出るコード欄) | 埋め込みの画面とバックエンドの橋渡し | `pages/community.js` |
| **バックエンド**(`backend/` フォルダ) | 参加・承認・グループ操作など、ブラウザに任せてはいけない処理 | `backend/*.js` |
| **パブリック**(`public/` フォルダ) | 複数のページで使う画面用の共通部品 | (まだなし) |

ファイル名の決まり:

- `〇〇.web.js` … ページから呼べるバックエンドの関数(`webMethod` で包んだもの)。
- `〇〇.js` … バックエンドの中だけで使う関数(`helpers.js`、`presets.js`)。ページからは呼べません。

## ファイルごとの役割

バックエンド(6ファイル):

| ファイル | 役割 | ページから呼ぶ関数 |
| --- | --- | --- |
| `backend/helpers.js` | 共通の関数(管理者かどうか、プロフィールの取得、記録、ルームへの追加) | (ページからは呼ばない) |
| `backend/presets.js` | 7つのプリセットの中身 | (ページからは呼ばない) |
| `backend/invites.web.js` | 参加状態、プロフィール、招待リンク、申し込み、承認 | `getMyCommunityStatus` `getMyProfile` `saveMyProfile` `createInviteLink` `getInvite` `joinWithInvite` `applyToCommunity` `listPending` `approveApplicant` |
| `backend/rooms.web.js` | ルーム(Wix Groups のグループ)とイベントの作成・一覧・削除 | `listPresets` `createRoomFromPreset` `listMyRooms` `addRoomEvent` `deleteRoomEvent` `deleteRoom` `listAllRooms` |
| `backend/rsvp.web.js` | イベントの詳細とパート別の出欠 | `getEventDetail` `answerRsvp` |
| `backend/chat.web.js` | ルームのチャット(読む・送る・管理者の非表示) | `listMessages` `sendMessage` `uploadChunk` `hideMessage` |
| `backend/people.web.js` | コミュニティのメンバー一覧、相手のプロフィール、ルームの参加者、ルームに招待(本人が承諾すると参加) | `listCommunityMembers` `getMemberProfile` `listRoomMembers` `inviteMembersToRoom` |
| `backend/notify.web.js` | 管理者のお知らせメール(Wix の自動メール `plc_notice` を使う) | `countRecipients` `sendAnnouncement` |
| `backend/digest.js` + `backend/jobs.config` | 毎晩20時(日本時間)のまとめメール(自動メール `plc_digest`)。新着や招待がある人だけに送る | `sendDailyDigest` |
| `backend/moderation.web.js` | メンバー一覧、退会処分、対応の記録 | `listMembers` `removeMember` `listModLog` |

ページ(Wixに作るのは1ページだけ):

| ページ | 置くもの | コード | 役割 |
| --- | --- | --- | --- |
| `/community`(メニューから開く) | HTML埋め込み 1つ(ID: `app`)。中身は `wix/embed.html` | `pages/community.js` | 画面はすべて埋め込みの中(GitHub Pages の `wix/app.js`)。ページコードは埋め込みとバックエンドの橋渡しだけ |

- 招待リンク:`/community?join=コード`(確認なしで参加)
- 会場QR:`/community?apply=1`(申し込み → 管理者が承認)
- ホーム・立ち上げ・出欠・予定の追加・プロフィール・管理は、埋め込みの中で切り替わる
- `wix/dev.html` は、Wixの代わりに仮のデータで答えるテスト用ページ

チャットは自前(`backend/chat.web.js` と `RoomMessages` コレクション)。Wix Groups は使いません。画面を開いている間、5秒ごとに新しいメッセージを読みに行きます。

## コレクション(CMS)

`cms` フォルダのCSVを、それぞれのコレクションにインポートできます(各CSVの2行目はサンプルなので、インポート後に削除)。
権限はすべて「管理者のみ」にし、読み書きはバックエンドから行います。

| コレクション | 主な項目 |
| --- | --- |
| `Rooms` | name, preset, groupId, slug, ownerId, memberIds(タグ), memo, visibility |
| `RoomEvents` | title, roomId, start(日時), place, deadline(日時), createdBy |
| `Invites` | code, roomId, createdBy, expires(日時) |
| `SessionRSVP` | eventId, roomId, memberId, answer(数値), part, comment |
| `MusicProfile` | memberId, nickname, role(admin / drumlab / member), communityStatus, profileDone(真偽値), main, sub, level, genres(タグ), artists(タグ), wantSongs(タグ), bio, invitedBy, approvedBy, applyNote, appliedAt(日時), removedReason |
| `ModLog` | by, action, targetId, detail |

最初の管理者は、`MusicProfile.csv` の1行目の「ここに自分の会員ID」を自分の会員IDに書き換えてからインポートします。

## 確認・書き換えが必要なところ

- `invites.web.js` の `isDrumLabStudent()`:My Drum Lab のデータ(コレクション名・項目名)に合わせて、Drum Lab.生を見分ける処理を書きます。
- `groups.deleteGroup` の引数は、公式リファレンスで確かめてください。
- `moderation.web.js` の `getMember` の指定(ブロックするときのメールアドレスの取得)は、公式リファレンスで確かめてください。
- 承認のお知らせメールは、Wixの自動メール(triggeredEmails)で送る想定で TODO にしています。

参考:
[register() と承認の仕組み](https://dev.wix.com/docs/velo/apis/wix-members-backend/authentication/new-members) ・
[createGroup()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/groups/create-group) ・
[addGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/add-group-members) ・
[removeGroupMembers()](https://dev.wix.com/docs/velo/apis/wix-groups-backend/members/remove-group-members)
