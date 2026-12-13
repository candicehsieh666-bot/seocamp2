/* ============================================================
   計算邏輯（分配回饋、保證金、進度）
   這個檔案不用改。日期、金額等設定都在 index.html 最上面的設定區。
   ============================================================ */
(function (root) {

    // 字串 → 32-bit 整數（固定、每台電腦算出來都一樣）
    function hashStr(s) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619) >>> 0;
        }
        return h >>> 0;
    }

    // 用種子洗牌：同一個種子、同一份名單，結果永遠一樣
    function seededShuffle(arr, seed) {
        const a = arr.slice();
        let s = hashStr(seed) || 1;
        const rand = () => {
            s = (s + 0x6D2B79F5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // "2026-12-27" → 台灣時間當天 23:59:59
    function toDeadline(ymd, time) {
        return new Date(`${ymd}T${time || '23:59:59'}+08:00`).getTime();
    }

    function md(ymd) {
        const [, m, d] = ymd.split('-').map(Number);
        return `${m}/${d}`;
    }

    // Firestore 時間戳 → 毫秒；還沒寫進伺服器的（剛送出）當作現在
    function tsOf(x, now) {
        const c = x && x.createdAt;
        if (c && typeof c.toMillis === 'function') return c.toMillis();
        if (typeof c === 'number') return c;
        return now != null ? now : Date.now();
    }

    // 某週的作業：每人只取最早交的那一份
    function weekSubs(assignments, week, now) {
        const byMid = new Map();
        assignments
            .filter(a => a.week === week)
            .sort((x, y) => tsOf(x, now) - tsOf(y, now) || (x.id < y.id ? -1 : 1))
            .forEach(a => { if (!byMid.has(a.mid)) byMid.set(a.mid, a); });
        return Array.from(byMid.values());
    }

    /* 分配回饋（每營、每週）
       1. 回饋者 = 準時交作業的學員（student）
       2. 主圈：回饋者用種子洗牌排成一圈，每人回饋後面 3 位
       3. 加派：學員遲交補交的作品，各挑 3 位目前負擔最少的回饋者
          陪跑參與者（guest，別營的教練）的作品不分配給學員，由本營教練回饋
       4. 回饋者不到 4 人：每人回饋其他所有人
       教練（coach）上傳的文章不分配，大家自由留言 */
    function allocate(campKey, week, subs, cfg, now) {
        const due = toDeadline(cfg.weeks[week].due, cfg.deadlineTime);
        const fbDue = toDeadline(cfg.weeks[week].feedbackDue, cfg.deadlineTime);
        const seed = `${campKey}-${week}`;
        const K = cfg.peersPerWeek;

        // 這一週設定成不互評（peerReview: false）：沒有人被分配，只有教練回饋
        const peerOff = cfg.weeks[week].peerReview === false;
        const giversSorted = subs
            .filter(a => !peerOff && a.role === 'student' && tsOf(a, now) <= due)
            .sort((x, y) => (x.mid < y.mid ? -1 : x.mid > y.mid ? 1 : 0));
        const ring = seededShuffle(giversSorted, seed);
        const n = ring.length;

        const duties = new Map();     // 回饋者 mid → [{ a: 作業, required }]
        const reviewers = new Map();  // 作業 id → [回饋者 mid]
        ring.forEach(g => duties.set(g.mid, []));
        const assign = (giverMid, a, required) => {
            duties.get(giverMid).push({ a, required });
            if (!reviewers.has(a.id)) reviewers.set(a.id, []);
            reviewers.get(a.id).push(giverMid);
        };

        const inRing = Math.min(K, Math.max(0, n - 1));
        ring.forEach((g, i) => {
            for (let k = 1; k <= inRing; k++) assign(g.mid, ring[(i + k) % n], true);
        });

        const extras = subs
            .filter(a => !peerOff && a.role === 'student' && tsOf(a, now) > due)
            .sort((x, y) => tsOf(x, now) - tsOf(y, now) || (x.id < y.id ? -1 : 1));

        const want = Math.min(K, n);
        const minMs = (cfg.lateAssignMinHours || 0) * 3600 * 1000;
        // 加派輪流：回饋者照固定順序排（跟週次無關），每週往後挪 3 位起算，
        // 所以加派的工作會一週一週輪到不同的人
        const stable = giversSorted.slice().sort((x, y) =>
            hashStr(`${campKey}|${x.mid}`) - hashStr(`${campKey}|${y.mid}`) || (x.mid < y.mid ? -1 : 1));
        const turn = new Map(stable.map((g, i) => [g.mid, ((i - week * K) % n + n) % n]));
        extras.forEach(x => {
            // 太晚補交（離回饋期限不到 N 小時）的作品照樣分配，但不扣分
            const required = (fbDue - Math.max(tsOf(x, now), due)) >= minMs;
            ring
                .filter(g => g.mid !== x.mid)
                .map(g => ({ g, load: duties.get(g.mid).length, tie: turn.get(g.mid) }))
                .sort((p, q) => p.load - q.load || p.tie - q.tie)
                .slice(0, want)
                .forEach(p => assign(p.g.mid, x, required));
        });

        return { due, fbDue, ring, duties, reviewers, extras };
    }

    // 某人某週的回饋進度
    function peerStats(alloc, comments, mid, now) {
        const list = (alloc && alloc.duties.get(mid)) || [];
        const fbDue = alloc ? alloc.fbDue : 0;
        const doneFor = (a) => comments.some(c =>
            c.assignmentId === a.id && c.mid === mid && tsOf(c, now) <= fbDue);
        const items = list.map(d => ({ ...d, done: doneFor(d.a) }));
        const req = items.filter(d => d.required);
        return {
            items,
            required: req.length,
            done: req.filter(d => d.done).length,
            remaining: req.filter(d => !d.done).map(d => d.a)
        };
    }

    // 保證金（只有 student 要算）
    function depositStatus(campKey, mid, data, allocs, cfg, now) {
        let missedWork = 0, lateWork = 0, missedFeedback = 0;
        const rows = cfg.weeks.map((w, i) => {
            const due = toDeadline(w.due, cfg.deadlineTime);
            const fbDue = toDeadline(w.feedbackDue, cfg.deadlineTime);
            const sub = weekSubs(data.assignments, i, now).find(a => a.mid === mid);

            let work = 'pending';
            if (sub) work = tsOf(sub, now) <= due ? 'ok' : 'late';
            else if (now > due) work = 'miss';
            if (work === 'miss') missedWork++;
            if (work === 'late') lateWork++;

            const st = peerStats(allocs[i], data.comments, mid, now);
            let fb = 'pending';
            let fbMissing = 0;
            if (now > due) {
                if (st.required === 0) fb = now > fbDue ? 'na' : 'pending';
                else if (st.done >= st.required) fb = 'ok';
                else if (now > fbDue) { fb = 'miss'; fbMissing = st.required - st.done; missedFeedback += fbMissing; }
            }
            return { week: i, due: w.due, feedbackDue: w.feedbackDue, work, fb, stats: st, sub, fbMissing };
        });
        const deducted = (missedWork + lateWork) * cfg.penaltyWork + missedFeedback * cfg.penaltyFeedback;
        return {
            rows, missedWork, lateWork, missedFeedback,
            deducted: Math.min(deducted, cfg.depositTotal),
            remaining: Math.max(0, cfg.depositTotal - deducted)
        };
    }

    root.CampLogic = { hashStr, seededShuffle, toDeadline, md, tsOf, weekSubs, allocate, peerStats, depositStatus };
})(typeof window !== 'undefined' ? window : globalThis);
