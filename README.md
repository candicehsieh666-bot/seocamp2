# SEO × 社群陪跑營（第二屆）— 作業繳交區

營期 2026/12/14 – 2027/1/31，共 6 次作業：第 1、2 次都在 12/27 交，之後每週日交一次，最後一次 1/24（回饋到 1/31）。分成 SEO 陪跑營（Candice）與社群陪跑營（Irene）兩營，用 Google 登入，每個人只看得到自己報名的營隊，報兩營的人可以在畫面上方切換。

## 檔案

| 檔案 | 用途 |
|---|---|
| `index.html` | 整個網站。最上面有設定區（日期、作業名稱、保證金） |
| `logic.js` | 回饋分配、保證金計算（不用改） |
| `firestore-rules.txt` | 正式的資料庫安全規則（第一屆的規則也包在裡面，舊網站照常運作） |
| `firestore-rules-setup.txt` | 第一次建名單時用的暫時規則 |

資料庫沿用第一屆的 Firebase 專案 `seo-camp-4609d`，第二屆的資料放在 `camp2-portal`，跟第一屆互不影響。

## 第一次上線步驟

1. **開啟 Google 登入**：Firebase Console → Authentication → Sign-in method → Google → 啟用。
2. **確認網域**：Authentication → Settings → Authorized domains，要有 `candicehsieh666-bot.github.io`（GitHub Pages 的網址）。
3. **放上 GitHub**：建一個新的 repo，把這 4 個檔案放進去，到 Settings → Pages 開啟。
4. **暫時規則**：Firestore → Rules，貼上 `firestore-rules-setup.txt` 的內容 → 發布。
5. **建名單**：打開 `網址?setup=1`，用你的 Google 帳號登入，把所有人的名單貼進去 → 儲存（格式見下面）。
6. **換回正式規則**：Firestore → Rules，貼上 `firestore-rules.txt` → 發布。**這步一定要做**，不然大家可以改別人的資料。
7. 用一般網址（不加 `?setup=1`）重新登入，看到「管理」分頁就代表成功。

## 學員名單

之後要加人、改名單，不用進 Firebase：用管理員身分登入 → 「管理」→「學員名單」，改完按儲存。

一行一個人：`email, 姓名, 營隊`，管理員最後加 `admin`。

```
candice@gmail.com, Candice, seo:coach social:guest, admin
irene@gmail.com, Irene, seo:guest social:coach, admin
student1@gmail.com, 小明, seo
student2@gmail.com, 小華, social
student3@gmail.com, 阿美, both
```

- `seo` / `social` / `both`：學員，交作業、要互評、算保證金。
- `coach`：本營教練，可以上傳自己的文章（選填），大家自由留言，不分配、不算保證金。
- `guest`：參加別營的教練，每週交作業，由該營教練回饋（學員可以自由留言，不分配），不用互評、不算保證金。
- email 要是學員**登入用的 Google 帳號**。改 email 等於換一個人；改姓名沒關係，紀錄會跟著走。

## 回饋怎麼分配

每週作業截止（週日 23:59）後自動分配，不用手動操作：

1. **準時交作業**的學員排成一圈（每週隨機），每人回饋後面 3 位，所以每人也剛好被 3 位回饋。
2. 學員**遲交補上**的作品，從準時交的學員裡挑 3 位負責，輪流挑負擔最少的人（這週那 3 位會回饋 4 份）。
3. guest（SEO 營的 Irene、社群營的 Candice）的作品**不分配給學員**，由該營教練回饋，放在作品牆，用「教練」標籤標示，學員想留言可以自由留。
4. 沒交作業的學員那週不用回饋，也不會被分配到別人身上，所以不會有「被分配到不做事的人」的情況。
5. 遲交作品如果離回饋期限不到 72 小時才交，加派的回饋只是「請協助」，不扣分。

→ 每份學員交出的作品一定分配到 3 位回饋者；大家都準時交的話，每位學員剛好回饋 3 位。被分配的人沒寫的話會扣 $100，「管理 → 總覽」會用紅色 ✗ 標出是誰沒寫，方便在群組提醒。

## 改日期、改規則

打開 `index.html`，找「設定區」：

- `WEEKS`：每次作業的截止日、回饋期限（台灣時間 23:59）。兩次作業可以設同一天截止，畫面會一起顯示
- `CAMPS`：每營每週要交什麼、輸入框提示文字
- `DEPOSIT_TOTAL` / `PENALTY_WORK` / `PENALTY_FEEDBACK`：保證金規則

存檔推上 GitHub，1–2 分鐘後生效。**營期開始後不要改 `PEERS_PER_WEEK`**，分配會整個重排。

## 常見問題

- **在 LINE 分享網址時，請用這個版本**：`https://candicehsieh666-bot.github.io/seocamp2/?openExternalBrowser=1`。學員點了會直接用 Safari / Chrome 打開（LINE 內建瀏覽器沒辦法用 Google 登入）。
- **學員說登不進去**：多半是從 LINE / IG 裡直接點開。請他點右上角「⋯」選「用瀏覽器開啟」，或按登入頁的「複製網址」貼到 Safari / Chrome。
- **iPhone 登入後畫面跑到別的網頁**：登入其實成功了，是 Safari 跳到別的分頁。切回作業繳交區的分頁就好。
- **顯示「不在名單裡」**：他登入的 Google 帳號跟名單上的 email 不一樣。
- **學員連結貼錯**：截止前可以自己刪掉重交；截止後只有管理員能刪（避免回饋分配被打亂）。
