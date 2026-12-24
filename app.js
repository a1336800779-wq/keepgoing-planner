/* ==========================================================================
   破壁日历 KeepGoing · INTJ 战略闯关系统 核心逻辑
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'keepgoing_planner_v1';

  const MILESTONES = [
    { days: 1, label: '🌱 第1天·起航' },
    { days: 3, label: '🔥 破3天魔咒' },
    { days: 7, label: '⭐ 7天小成' },
    { days: 14, label: '💎 14天进阶' },
    { days: 21, label: '👑 21天传说' }
  ];

  const RANKS = [
    { minLv: 1, title: '新手村旅人', avatar: '🧭' },
    { minLv: 2, title: '破局勇者', avatar: '⚔️' },
    { minLv: 3, title: '习惯骑士', avatar: '🛡️' },
    { minLv: 5, title: '战略领主', avatar: '♟️' },
    { minLv: 8, title: '时间架构师', avatar: '❖' },
    { minLv: 12, title: '传说自律大师', avatar: '👑' }
  ];

  const TAG_LABELS = {
    core: '⚔️ 主线',
    habit: '🔁 修炼',
    quick: '⚡ 支线'
  };

  const TASK_EXP = { core: 25, habit: 15, quick: 10 };

  const PRAISE_FULL = [
    '精密规划，完美执行！今天的你把掌控感拉到了满格！',
    '叮！今日副本三星完美通关，战利品已全部收入囊中！',
    '这就是系统化执行者的威力——你正在用复利碾压一切内耗！',
    '干得漂亮！每一次按计划收割，都在印证你强大的执行力！'
  ];

  const PRAISE_MINI = [
    '能量低谷期依然守住底线，这种冷静克制的韧性非常难得！',
    '保底通关也是战略胜利！不断链、不自责，明天满血再战！'
  ];

  const PRAISE_DAY3 = [
    '轰！！“坚持两天就放弃”的魔咒已被你彻底粉碎！真正的高手从第 3 天开始起飞！',
    '历史性突破！你用系统战胜了惰性，成功跨过第 3 天生死线！'
  ];

  const PRAISE_WEEKLY = [
    '从目标拆解到每日落地，分毫不差！把宏大目标一步步推到 100% 的掌控感，太帅了！',
    '本周战略目标彻底攻克！这就是长期主义者的终极浪漫——每一页、每一步都算数！',
    '史诗级收割！本周主线 100% 达成，你的大脑多巴胺和现实成果双丰收！'
  ];

  const DEFAULT_REWARDS = [
    { id: 'r-drink', icon: '🧋', name: '喝一杯喜欢的咖啡 / 奶茶', desc: '理直气壮地奖励高效执行的自己', cost: 60, type: 'treat' },
    { id: 'r-show', icon: '🎬', name: '安心刷剧 / 打游戏 1 小时', desc: '零负罪感享受高质量娱乐时光', cost: 80, type: 'treat' },
    { id: 'r-shield', icon: '🛡️', name: '防断签护盾卡 +1', desc: '关键时刻保住你的连击记录', cost: 100, type: 'shield' },
    { id: 'r-meal', icon: '🍲', name: '吃一顿丰盛的庆功大餐', desc: '攻克周目标后的专属嘉奖', cost: 180, type: 'treat' },
    { id: 'r-fx', icon: '🎆', name: '立刻放一场全屏大烟花', desc: '随时给自己来一点纯粹的快乐！', cost: 10, type: 'firework' }
  ];

  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  // ---------- 日期与周计算工具 ----------
  function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(key, delta) {
    const dt = parseDateKey(key);
    dt.setDate(dt.getDate() + delta);
    return formatDateKey(dt);
  }

  function getTodayKey() {
    return formatDateKey(new Date());
  }

  function isSundayKey(key) {
    return parseDateKey(key).getDay() === 0;
  }

  // 返回某日期所在周的周一 YYYY-MM-DD
  function getWeekKey(dateKey) {
    const dt = parseDateKey(dateKey);
    const offset = (dt.getDay() + 6) % 7; // 周一=0 ... 周日=6
    dt.setDate(dt.getDate() - offset);
    return formatDateKey(dt);
  }

  function getWeekRangeLabel(weekKey) {
    const start = parseDateKey(weekKey);
    const end = parseDateKey(addDays(weekKey, 6));
    return `${start.getMonth() + 1}/${start.getDate()} - ${end.getMonth() + 1}/${end.getDate()}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // ---------- 等级与称号 ----------
  function getLevelInfo(totalExp) {
    let level = 1;
    let remaining = Math.max(0, Math.floor(totalExp));
    while (true) {
      const need = 100 + level * 40;
      if (remaining >= need) {
        remaining -= need;
        level++;
      } else {
        const rank = [...RANKS].reverse().find((r) => level >= r.minLv) || RANKS[0];
        return {
          level,
          currentExp: remaining,
          needExp: need,
          percent: Math.min(100, Math.round((remaining / need) * 100)),
          title: rank.title,
          avatar: rank.avatar
        };
      }
    }
  }

  // ---------- 默认状态与存档加载 ----------
  function createDefaultState() {
    const today = getTodayKey();
    const weekKey = getWeekKey(today);
    const sampleWeeklyId = 'wk-default-1';

    return {
      settings: {
        theme: 'dark', // INTJ 深邃战术蓝图默认开启
        sound: true,
        effectStyle: 'firework'
      },
      rpg: {
        exp: 0,
        coins: 20,
        extraShields: 0,
        rewards: DEFAULT_REWARDS.map((r) => ({ ...r }))
      },
      dailyRoutines: [
        { id: 'rt-1', title: '晚间 3 分钟复盘与明日微调', tag: 'habit', time: '22:30', fallback: '选个心情点亮日历' }
      ],
      legacyTasks: [],
      weeklyGoalsByWeek: {
        [weekKey]: [
          {
            id: sampleWeeklyId,
            title: '本周深度阅读',
            target: 100,
            current: 0,
            unit: '页',
            completedRewardClaimed: false
          }
        ]
      },
      days: {
        [today]: {
          status: null,
          rewardClaimed: 'none',
          appliedRoutineIds: [],
          mood: '',
          note: '',
          tasks: [
            {
              id: 'welcome-read',
              title: '阅读 20 页（勾选后左侧周进度自动 +20）',
              tag: 'core',
              time: '21:00',
              fallback: '至少翻开读 2 页',
              done: false,
              expClaimed: false,
              weeklyGoalId: sampleWeeklyId,
              weeklyWeekKey: weekKey,
              weeklyAmount: 20
            }
          ]
        }
      },
      quotes: [
        { id: 'q-default-1', text: '允许不完美，只要不断链；每一次微小的推进都在重塑自己。', createdAt: today },
        { id: 'q-default-2', text: '先做 2 分钟，行动本身会带来动力。', createdAt: today }
      ],
      activeQuoteId: 'q-default-1',
      activeQuoteUpdatedAt: 0,
      insights: [],
      deletedIds: {},
      updatedAt: 0,
      shieldsUsed: 0
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const validStyles = ['firework', 'stamp', 'flame'];
      const style = validStyles.includes(parsed.settings?.effectStyle)
        ? parsed.settings.effectStyle
        : 'firework';

      // 若是旧版存档升级，默认切到深色（除非用户明确存过 intjMigrated）
      const theme = parsed.settings?.intjMigrated
        ? parsed.settings.theme || 'dark'
        : 'dark';

      const defaultQuotes = [
        { id: 'q-default-1', text: '允许不完美，只要不断链；每一次微小的推进都在重塑自己。', createdAt: getTodayKey() },
        { id: 'q-default-2', text: '先做 2 分钟，行动本身会带来动力。', createdAt: getTodayKey() }
      ];
      const quotes = Array.isArray(parsed.quotes) ? parsed.quotes : defaultQuotes;

      return {
        settings: {
          theme,
          sound: parsed.settings?.sound !== false,
          effectStyle: style,
          intjMigrated: true
        },
        rpg: {
          exp: Number(parsed.rpg?.exp) || 0,
          coins: parsed.rpg?.coins !== undefined ? Number(parsed.rpg.coins) : 20,
          extraShields: Number(parsed.rpg?.extraShields) || 0,
          rewards:
            Array.isArray(parsed.rpg?.rewards) && parsed.rpg.rewards.length > 0
              ? parsed.rpg.rewards
              : DEFAULT_REWARDS.map((r) => ({ ...r }))
        },
        dailyRoutines: Array.isArray(parsed.dailyRoutines)
          ? parsed.dailyRoutines
          : [{ id: 'rt-1', title: '晚间 3 分钟复盘与明日微调', tag: 'habit', time: '22:30', fallback: '选个心情点亮日历' }],
        legacyTasks: Array.isArray(parsed.legacyTasks) ? parsed.legacyTasks : [],
        weeklyGoalsByWeek:
          parsed.weeklyGoalsByWeek && typeof parsed.weeklyGoalsByWeek === 'object'
            ? parsed.weeklyGoalsByWeek
            : {},
        days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
        quotes,
        activeQuoteId: parsed.activeQuoteId || (quotes[0]?.id || ''),
        activeQuoteUpdatedAt: Number(parsed.activeQuoteUpdatedAt) || 0,
        insights: Array.isArray(parsed.insights) ? parsed.insights : [],
        deletedIds: parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
        updatedAt: Number(parsed.updatedAt) || 0,
        shieldsUsed: Number(parsed.shieldsUsed) || 0
      };
    } catch {
      return createDefaultState();
    }
  }

  let state = loadState();
  let selectedDateKey = getTodayKey();
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();
  let lastAnimatedDateKey = null;

  let focusTimer = {
    taskId: null,
    taskTitle: '',
    remainingSec: 120,
    running: false,
    intervalId: null
  };

  const SYNC_CFG_KEY = 'keepgoing_sync_cfg_v1';
  const GIST_FILENAME = 'keepgoing-sync-data.json';

  let syncConfig = (() => {
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      return raw ? JSON.parse(raw) : { token: '', gistId: '' };
    } catch {
      return { token: '', gistId: '' };
    }
  })();

  let cloudPushTimer = null;
  let localBackupFileHandle = null;
  let isSyncing = false;
  let pendingResync = false;

  function markDeleted(id) {
    if (!id) return;
    if (!state.deletedIds || typeof state.deletedIds !== 'object') state.deletedIds = {};
    state.deletedIds[id] = Date.now();
  }

  function saveSyncConfig() {
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(syncConfig));
  }

  function updateSyncStatusUI(mode, detailText) {
    const dot = document.getElementById('sync-status-dot');
    const label = document.getElementById('sync-btn-label');
    const detail = document.getElementById('sync-status-detail');
    if (!dot || !label) return;
    dot.className = `sync-dot ${mode}`;
    if (mode === 'synced') label.textContent = '☁️ 已同步';
    else if (mode === 'syncing') label.textContent = '🔄 同步中...';
    else if (mode === 'error') label.textContent = '⚠️ 同步异常';
    else label.textContent = '☁️ 同步 / 备份';
    if (detail && detailText) detail.textContent = detailText;
  }

  async function writeLocalAutoBackup() {
    if (!localBackupFileHandle) return;
    try {
      const writable = await localBackupFileHandle.createWritable();
      await writable.write(JSON.stringify(state, null, 2));
      await writable.close();
      const statusEl = document.getElementById('local-autobackup-status');
      if (statusEl) {
        statusEl.textContent = `✅ 已自动备份至电脑本地文件（${new Date().toLocaleTimeString()}）`;
      }
    } catch {
      // 用户可能撤销了权限或关闭了文件，静默忽略
    }
  }

  // ---------- 双向智能合并引擎（绝不因为一端修改就清空另一端数据） ----------
  function mergeArrayById(localArr, cloudArr, deletedIds, itemMerger) {
    const map = new Map();
    const put = (item, fromCloud) => {
      if (!item || !item.id || deletedIds[item.id]) return;
      if (!map.has(item.id)) {
        map.set(item.id, { ...item });
      } else {
        const prev = map.get(item.id);
        map.set(item.id, itemMerger ? itemMerger(prev, item, fromCloud) : { ...prev, ...item });
      }
    };
    (Array.isArray(localArr) ? localArr : []).forEach((it) => put(it, false));
    (Array.isArray(cloudArr) ? cloudArr : []).forEach((it) => put(it, true));
    return Array.from(map.values());
  }

  function mergeStates(local, cloud) {
    if (!cloud || typeof cloud !== 'object') return local;
    const localTime = Number(local.updatedAt) || 0;
    const cloudTime = Number(cloud.updatedAt) || 0;
    const cloudIsNewer = cloudTime > localTime;

    // 1. 合并删除墓碑（只保留最近 90 天，防止无限膨胀）
    const cutoff = Date.now() - 90 * 24 * 3600 * 1000;
    const deletedIds = {};
    const collectDel = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      Object.entries(obj).forEach(([k, ts]) => {
        const t = Number(ts) || Date.now();
        if (t >= cutoff) deletedIds[k] = Math.max(deletedIds[k] || 0, t);
      });
    };
    collectDel(local.deletedIds);
    collectDel(cloud.deletedIds);

    // 2. 合并每一天的计划、打卡状态、心情、复盘笔记
    const allDateKeys = new Set([
      ...Object.keys(local.days || {}),
      ...Object.keys(cloud.days || {})
    ]);
    const STATUS_RANK = { full: 3, mini: 2, shield: 1 };
    const mergedDays = {};

    allDateKeys.forEach((dk) => {
      const ld = local.days?.[dk];
      const cd = cloud.days?.[dk];
      if (!ld) {
        mergedDays[dk] = {
          ...cd,
          tasks: (cd.tasks || []).filter((t) => t && !deletedIds[t.id])
        };
        return;
      }
      if (!cd) {
        mergedDays[dk] = {
          ...ld,
          tasks: (ld.tasks || []).filter((t) => t && !deletedIds[t.id])
        };
        return;
      }

      const mergedTasks = mergeArrayById(ld.tasks, cd.tasks, deletedIds, (a, b) => {
        const aTs = Number(a.doneUpdatedAt) || 0;
        const bTs = Number(b.doneUpdatedAt) || 0;
        const mergedDone = aTs !== bTs ? (bTs > aTs ? Boolean(b.done) : Boolean(a.done)) : Boolean(a.done || b.done);
        return {
          ...(cloudIsNewer ? { ...a, ...b } : { ...b, ...a }),
          done: mergedDone,
          doneUpdatedAt: Math.max(aTs, bTs),
          expClaimed: Boolean(a.expClaimed || b.expClaimed)
        };
      });

      // 打卡状态以最近一次显式操作（statusUpdatedAt）为准，确保「取消已通关」不会被旧云端改回
      const lStatusTs = Number(ld.statusUpdatedAt) || 0;
      const cStatusTs = Number(cd.statusUpdatedAt) || 0;
      let mergedStatus;
      if (lStatusTs !== cStatusTs) {
        mergedStatus = cStatusTs > lStatusTs ? cd.status : ld.status;
      } else {
        const lRank = STATUS_RANK[ld.status] || 0;
        const cRank = STATUS_RANK[cd.status] || 0;
        mergedStatus = lRank === cRank ? (cloudIsNewer ? cd.status : ld.status) : lRank > cRank ? ld.status : cd.status;
      }
      const mergedReward =
        ld.rewardClaimed === 'full' || cd.rewardClaimed === 'full'
          ? 'full'
          : ld.rewardClaimed === 'mini' || cd.rewardClaimed === 'mini'
            ? 'mini'
            : 'none';

      const appliedRoutineIds = Array.from(
        new Set([...(ld.appliedRoutineIds || []), ...(cd.appliedRoutineIds || [])])
      );

      // 笔记不丢字：若一端为空则取另一端；若两边都有则取较新端
      const mergedNote = !ld.note ? (cd.note || '') : !cd.note ? ld.note : cloudIsNewer ? cd.note : ld.note;
      const mergedMood = !ld.mood ? (cd.mood || '') : !cd.mood ? ld.mood : cloudIsNewer ? cd.mood : ld.mood;

      mergedDays[dk] = {
        status: mergedStatus || null,
        statusUpdatedAt: Math.max(lStatusTs, cStatusTs),
        rewardClaimed: mergedReward,
        appliedRoutineIds,
        mood: mergedMood,
        note: mergedNote,
        tasks: mergedTasks
      };
    });

    // 3. 合并每周战略目标
    const allWeekKeys = new Set([
      ...Object.keys(local.weeklyGoalsByWeek || {}),
      ...Object.keys(cloud.weeklyGoalsByWeek || {})
    ]);
    const mergedWeekly = {};
    allWeekKeys.forEach((wk) => {
      mergedWeekly[wk] = mergeArrayById(
        local.weeklyGoalsByWeek?.[wk],
        cloud.weeklyGoalsByWeek?.[wk],
        deletedIds,
        (a, b) => ({
          ...(cloudIsNewer ? { ...a, ...b } : { ...b, ...a }),
          current: Math.max(Number(a.current) || 0, Number(b.current) || 0),
          completedRewardClaimed: Boolean(a.completedRewardClaimed || b.completedRewardClaimed)
        })
      );
    });

    // 4. 合并每日必做、历史遗留、语录库、心得感悟、奖励屋
    const mergedRoutines = mergeArrayById(local.dailyRoutines, cloud.dailyRoutines, deletedIds);
    const mergedLegacy = mergeArrayById(local.legacyTasks, cloud.legacyTasks, deletedIds);
    const mergedQuotes = mergeArrayById(local.quotes, cloud.quotes, deletedIds, (a, b) =>
      cloudIsNewer ? { ...a, ...b } : { ...b, ...a }
    );
    const mergedInsights = mergeArrayById(local.insights, cloud.insights, deletedIds, (a, b) =>
      cloudIsNewer ? { ...a, ...b } : { ...b, ...a }
    );
    const mergedRewards = mergeArrayById(local.rpg?.rewards, cloud.rpg?.rewards, deletedIds);

    const localQuoteTs = Number(local.activeQuoteUpdatedAt) || 0;
    const cloudQuoteTs = Number(cloud.activeQuoteUpdatedAt) || 0;
    let mergedActiveQuoteId;
    let mergedActiveQuoteTs;
    if (cloudQuoteTs !== localQuoteTs) {
      const useCloudQuote = cloudQuoteTs > localQuoteTs;
      mergedActiveQuoteId = useCloudQuote ? cloud.activeQuoteId : local.activeQuoteId;
      mergedActiveQuoteTs = Math.max(localQuoteTs, cloudQuoteTs);
    } else {
      // 兼容旧数据：若一方仍是默认语录而另一方已选了自定义语录，优先用自定义语录
      const localIsDef = !local.activeQuoteId || local.activeQuoteId.startsWith('q-default-');
      const cloudIsDef = !cloud.activeQuoteId || cloud.activeQuoteId.startsWith('q-default-');
      if (localIsDef && !cloudIsDef) mergedActiveQuoteId = cloud.activeQuoteId;
      else if (!localIsDef && cloudIsDef) mergedActiveQuoteId = local.activeQuoteId;
      else mergedActiveQuoteId = cloudIsNewer ? cloud.activeQuoteId || local.activeQuoteId : local.activeQuoteId || cloud.activeQuoteId;
      mergedActiveQuoteTs = localQuoteTs;
    }
    if (mergedActiveQuoteId && !mergedQuotes.some((q) => q.id === mergedActiveQuoteId)) {
      mergedActiveQuoteId = mergedQuotes[0]?.id || '';
    }

    return {
      settings: {
        ...local.settings,
        ...(cloudIsNewer ? cloud.settings || {} : {}),
        intjMigrated: true
      },
      rpg: {
        exp: Math.max(Number(local.rpg?.exp) || 0, Number(cloud.rpg?.exp) || 0),
        coins: cloudIsNewer ? Number(cloud.rpg?.coins ?? local.rpg?.coins ?? 20) : Number(local.rpg?.coins ?? 20),
        extraShields: Math.max(Number(local.rpg?.extraShields) || 0, Number(cloud.rpg?.extraShields) || 0),
        rewards: mergedRewards.length > 0 ? mergedRewards : DEFAULT_REWARDS.map((r) => ({ ...r }))
      },
      dailyRoutines: mergedRoutines,
      legacyTasks: mergedLegacy,
      weeklyGoalsByWeek: mergedWeekly,
      days: mergedDays,
      quotes: mergedQuotes,
      activeQuoteId: mergedActiveQuoteId,
      activeQuoteUpdatedAt: mergedActiveQuoteTs,
      insights: mergedInsights,
      deletedIds,
      shieldsUsed: Math.max(Number(local.shieldsUsed) || 0, Number(cloud.shieldsUsed) || 0),
      updatedAt: Math.max(localTime, cloudTime, Date.now())
    };
  }

  function scheduleCloudPush() {
    if (!syncConfig.token) return;
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(() => {
      syncWithCloud(false, true);
    }, 600);
  }

  async function pushStateToCloud(verbose = false, useKeepalive = false) {
    if (!syncConfig.token) return;
    updateSyncStatusUI('syncing', '正在上传最新合并存档到云端...');
    try {
      const headers = {
        Authorization: `Bearer ${syncConfig.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      };
      const payload = {
        description: '破壁日历 KeepGoing 私人云同步存档',
        public: false,
        files: {
          [GIST_FILENAME]: { content: JSON.stringify(state, null, 2) }
        }
      };

      const url = syncConfig.gistId
        ? `https://api.github.com/gists/${syncConfig.gistId}`
        : 'https://api.github.com/gists';

      const res = await fetch(url, {
        method: syncConfig.gistId ? 'PATCH' : 'POST',
        headers,
        body: JSON.stringify(payload),
        cache: 'no-store',
        keepalive: useKeepalive
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!syncConfig.gistId && data.id) {
        syncConfig.gistId = data.id;
        saveSyncConfig();
        const gistInput = document.getElementById('sync-gist-input');
        if (gistInput) gistInput.value = data.id;
      }

      const t = new Date().toLocaleTimeString();
      updateSyncStatusUI('synced', `☁️ 双向已合并同步（${t}）· 电脑与 iPhone 实时互通`);
      if (verbose) showToast('☁️ 双向智能合并同步成功！两边数据完整保留');
    } catch (err) {
      updateSyncStatusUI('error', `云同步失败：${err.message}（请检查网络或 Token 权限）`);
      if (verbose) showToast('❌ 云同步失败，请检查网络或 Token 权限');
    }
  }

  async function syncWithCloud(verbose = false, forcePush = false) {
    if (!syncConfig.token) {
      updateSyncStatusUI('offline', '未配置云同步 · 当前仅保存在本机浏览器');
      return;
    }
    if (!syncConfig.gistId) {
      await pushStateToCloud(verbose);
      return;
    }
    if (isSyncing) {
      pendingResync = true;
      return;
    }

    isSyncing = true;
    updateSyncStatusUI('syncing', '正在拉取云端并智能合并...');
    try {
      const res = await fetch(`https://api.github.com/gists/${syncConfig.gistId}?t=${Date.now()}`, {
        headers: {
          Authorization: `Bearer ${syncConfig.token}`,
          Accept: 'application/vnd.github+json'
        },
        cache: 'no-store'
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const raw = data.files?.[GIST_FILENAME]?.content;

      if (raw) {
        const cloudState = JSON.parse(raw);
        // 合并前在本机留一份安全快照
        try {
          localStorage.setItem('keepgoing_pre_sync_backup_v1', JSON.stringify(state));
        } catch {
          // ignore quota
        }

        const beforeLocalJson = JSON.stringify({ ...state, updatedAt: 0 });
        const beforeCloudJson = JSON.stringify({ ...cloudState, updatedAt: 0 });
        const merged = mergeStates(state, cloudState);
        const afterMergedJson = JSON.stringify({ ...merged, updatedAt: 0 });

        state = merged;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        writeLocalAutoBackup();

        if (afterMergedJson !== beforeLocalJson) {
          document.documentElement.setAttribute('data-theme', state.settings.theme);
          renderAll();
        }

        // 只要合并后比云端有新内容（或本地有改动），就立刻推回云端
        if (forcePush || afterMergedJson !== beforeCloudJson) {
          await pushStateToCloud(verbose);
        } else {
          updateSyncStatusUI('synced', `☁️ 已是最新（${new Date().toLocaleTimeString()}）· 电脑与 iPhone 互通`);
          if (verbose) showToast('☁️ 电脑与手机数据已完全同步！');
        }
      } else {
        await pushStateToCloud(verbose);
      }
    } catch (err) {
      updateSyncStatusUI('error', `同步检查失败：${err.message}`);
      if (verbose) showToast('❌ 云端同步失败，请检查网络或配置');
    } finally {
      isSyncing = false;
      if (pendingResync) {
        pendingResync = false;
        syncWithCloud(false, true);
      }
    }
  }

  function saveState(skipCloud = false) {
    state.settings.intjMigrated = true;
    state.updatedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    writeLocalAutoBackup();
    if (!skipCloud) scheduleCloudPush();
  }

  function ensureDay(key) {
    if (!state.days[key]) {
      state.days[key] = {
        status: null,
        rewardClaimed: 'none',
        appliedRoutineIds: [],
        mood: '',
        note: '',
        tasks: []
      };
    }
    const day = state.days[key];
    if (!Array.isArray(day.appliedRoutineIds)) day.appliedRoutineIds = [];
    if (!Array.isArray(day.tasks)) day.tasks = [];
    if (!day.rewardClaimed) {
      day.rewardClaimed = day.status === 'full' ? 'full' : day.status === 'mini' ? 'mini' : 'none';
    }
    return day;
  }

  // 自动将「每日固定必做」填入今天及未来日期（每条必做每日只自动填入一次）
  function syncAutoRoutinesForDate(dateKey) {
    if (dateKey < getTodayKey()) return;
    if (!state.dailyRoutines || state.dailyRoutines.length === 0) return;

    const day = ensureDay(dateKey);
    let changed = false;

    state.dailyRoutines.forEach((rt) => {
      if (!day.appliedRoutineIds.includes(rt.id)) {
        day.tasks.push({
          id: `auto-${rt.id}-${dateKey}`,
          routineId: rt.id,
          isAuto: true,
          title: rt.title,
          tag: rt.tag || 'habit',
          time: rt.time || '',
          fallback: rt.fallback || '',
          done: false,
          expClaimed: false
        });
        day.appliedRoutineIds.push(rt.id);
        changed = true;
      }
    });

    if (changed) saveState();
  }

  function ensureWeekGoals(weekKey) {
    if (!state.weeklyGoalsByWeek[weekKey]) {
      state.weeklyGoalsByWeek[weekKey] = [];
    }
    return state.weeklyGoalsByWeek[weekKey];
  }

  function isCompletedStatus(status) {
    return status === 'full' || status === 'mini' || status === 'shield';
  }

  // ---------- 游戏合成音效 ----------
  let audioCtx = null;
  function getAudioCtx() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playNote(ctx, freq, start, duration, type = 'triangle', volume = 0.12) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playGameSound(kind = 'clear') {
    if (!state.settings.sound) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (kind === 'weekly') {
        // 周战略目标 100% 史诗交响号角！
        const seq = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        seq.forEach((f, i) => playNote(ctx, f, now + i * 0.075, 0.42, 'triangle', 0.14));
        playNote(ctx, 523.25, now + 0.5, 0.85, 'sine', 0.12);
        playNote(ctx, 1046.5, now + 0.5, 0.85, 'triangle', 0.15);
      } else if (kind === 'clear') {
        playNote(ctx, 523.25, now + 0.0, 0.14, 'triangle', 0.14);
        playNote(ctx, 659.25, now + 0.11, 0.14, 'triangle', 0.14);
        playNote(ctx, 783.99, now + 0.22, 0.16, 'triangle', 0.15);
        playNote(ctx, 1046.5, now + 0.36, 0.55, 'triangle', 0.16);
        playNote(ctx, 523.25, now + 0.36, 0.55, 'sine', 0.09);
      } else if (kind === 'levelup') {
        const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
        seq.forEach((f, i) => playNote(ctx, f, now + i * 0.085, 0.36, 'triangle', 0.14));
      } else if (kind === 'mini') {
        playNote(ctx, 440, now, 0.15, 'triangle', 0.11);
        playNote(ctx, 554.37, now + 0.1, 0.18, 'triangle', 0.11);
        playNote(ctx, 659.25, now + 0.2, 0.36, 'triangle', 0.12);
      } else if (kind === 'coin') {
        playNote(ctx, 987.77, now, 0.09, 'sine', 0.12);
        playNote(ctx, 1318.51, now + 0.08, 0.26, 'sine', 0.12);
      } else if (kind === 'task') {
        playNote(ctx, 587.33, now, 0.1, 'sine', 0.1);
        playNote(ctx, 880, now + 0.07, 0.18, 'sine', 0.1);
      }
    } catch {
      // ignore
    }
  }

  // ---------- 飘字与屏幕震动 ----------
  const floatLayer = document.getElementById('float-text-layer');
  function spawnFloatText(x, y, text, cls = 'exp', delayMs = 0) {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = `float-pop ${cls}`;
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      floatLayer.appendChild(el);
      setTimeout(() => el.remove(), 1150);
    }, delayMs);
  }

  function triggerScreenShake() {
    document.body.classList.remove('hit-shake');
    void document.body.offsetWidth;
    document.body.classList.add('hit-shake');
    setTimeout(() => document.body.classList.remove('hit-shake'), 380);
  }

  // ---------- 全屏多波次大型烟花 Canvas 引擎 ----------
  const fxCanvas = document.getElementById('fx-canvas');
  const fxCtx = fxCanvas.getContext('2d');
  let particles = [];
  let shockwaves = [];
  let fxFrameId = null;

  function resizeFxCanvas() {
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeFxCanvas);
  resizeFxCanvas();

  function addShockwave(x, y, color = '#fbbf24', maxR = 160) {
    shockwaves.push({ x, y, r: 10, maxR, alpha: 0.95, color, width: 6 });
    ensureFxLoop();
  }

  function burstFirework(x, y, palette, count = 72, power = 8.5) {
    addShockwave(x, y, palette[0], 140);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const speed = (0.35 + Math.random() * 0.85) * power;
      particles.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4.5,
        color: palette[Math.floor(Math.random() * palette.length)],
        alpha: 1,
        decay: 0.011 + Math.random() * 0.01,
        gravity: 0.11,
        drag: 0.965,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.24,
        shape: Math.random() < 0.35 ? 'star' : 'trail',
        twinkle: Math.random() < 0.45
      });
    }
    ensureFxLoop();
  }

  function launchSideCannons(palette, countPerSide = 55) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    [
      { x: 20, y: h - 20, angleBase: -Math.PI / 3.4 },
      { x: w - 20, y: h - 20, angleBase: -Math.PI + Math.PI / 3.4 }
    ].forEach((s) => {
      for (let i = 0; i < countPerSide; i++) {
        const angle = s.angleBase + (Math.random() - 0.5) * 0.65;
        const speed = 11 + Math.random() * 11;
        particles.push({
          x: s.x,
          y: s.y,
          px: s.x,
          py: s.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 6 + Math.random() * 6,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          decay: 0.008 + Math.random() * 0.007,
          gravity: 0.22,
          drag: 0.982,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.32,
          shape: 'ribbon',
          twinkle: false
        });
      }
    });
    ensureFxLoop();
  }

  function launchGrandCelebration(originX, originY, style = 'firework', isMega = false) {
    const palettes = {
      firework: ['#fbbf24', '#38bdf8', '#f97316', '#ec4899', '#a78bfa', '#34d399', '#ffffff'],
      stamp: ['#fbbf24', '#10b981', '#38bdf8', '#f43f5e', '#f97316', '#fde047'],
      flame: ['#f97316', '#fbbf24', '#ef4444', '#fde047', '#fb923c', '#ffffff']
    };
    const pal = palettes[style] || palettes.firework;
    const w = window.innerWidth;
    const h = window.innerHeight;

    addShockwave(originX, originY, '#38bdf8', 220);
    burstFirework(originX, originY, pal, isMega ? 92 : 68, isMega ? 10.5 : 8.5);
    setTimeout(() => launchSideCannons(pal, isMega ? 78 : 54), 140);
    setTimeout(() => burstFirework(w * 0.25, h * 0.26, pal, 74, 9.2), 340);
    setTimeout(() => burstFirework(w * 0.75, h * 0.24, pal, 74, 9.2), 560);

    if (isMega) {
      setTimeout(() => {
        burstFirework(w * 0.5, h * 0.2, ['#fde047', '#38bdf8', '#ffffff', '#fbbf24', '#a78bfa'], 120, 12);
      }, 820);
    }
  }

  function ensureFxLoop() {
    if (!fxFrameId) fxFrameId = requestAnimationFrame(animateFx);
  }

  function drawStar(ctx, r) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function animateFx() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);

    shockwaves = shockwaves.filter((sw) => sw.alpha > 0.03);
    for (const sw of shockwaves) {
      sw.r += (sw.maxR - sw.r) * 0.14;
      sw.alpha *= 0.89;
      sw.width *= 0.94;
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      fxCtx.strokeStyle = sw.color;
      fxCtx.globalAlpha = sw.alpha;
      fxCtx.lineWidth = Math.max(1, sw.width);
      fxCtx.stroke();
      fxCtx.restore();
    }

    particles = particles.filter((p) => p.alpha > 0.02);
    for (const p of particles) {
      p.px = p.x;
      p.py = p.y;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.rotation += p.rotSpeed;
      p.alpha -= p.decay;

      const flicker = p.twinkle ? 0.55 + Math.random() * 0.45 : 1;
      fxCtx.save();
      fxCtx.globalAlpha = Math.max(0, p.alpha * flicker);
      fxCtx.fillStyle = p.color;
      fxCtx.strokeStyle = p.color;

      if (p.shape === 'trail') {
        fxCtx.lineWidth = p.size * 0.6;
        fxCtx.lineCap = 'round';
        fxCtx.beginPath();
        fxCtx.moveTo(p.px, p.py);
        fxCtx.lineTo(p.x, p.y);
        fxCtx.stroke();
      } else if (p.shape === 'star') {
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rotation);
        drawStar(fxCtx, p.size * 1.15);
      } else {
        fxCtx.translate(p.x, p.y);
        fxCtx.rotate(p.rotation);
        fxCtx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
      }
      fxCtx.restore();
    }

    if (particles.length > 0 || shockwaves.length > 0) {
      fxFrameId = requestAnimationFrame(animateFx);
    } else {
      fxFrameId = null;
      fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    }
  }

  // ---------- Toast ----------
  const toastContainer = document.getElementById('toast-container');
  function showToast(message) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // ---------- 通关荣耀弹窗 ----------
  const clearOverlay = document.getElementById('clear-overlay');
  const clearCard = document.getElementById('clear-card');

  function showStageClearOverlay({
    badge,
    stars,
    title,
    praise,
    expGain,
    coinGain,
    thirdText,
    leveledUp,
    newRankText,
    isWeeklyEpic = false
  }) {
    clearCard.classList.toggle('weekly-epic', isWeeklyEpic);
    document.getElementById('clear-badge-top').textContent = badge;
    document.getElementById('clear-stars').textContent = stars;
    document.getElementById('clear-title').textContent = title;
    document.getElementById('clear-praise').textContent = praise;
    document.getElementById('loot-exp').textContent = expGain > 0 ? `+${expGain}` : '已领取';
    document.getElementById('loot-coin').textContent = coinGain > 0 ? `+${coinGain}` : '已领取';
    document.getElementById('loot-streak').textContent = thirdText;

    const lvBox = document.getElementById('clear-levelup');
    if (leveledUp) {
      document.getElementById('clear-new-rank').textContent = newRankText;
      lvBox.classList.remove('hidden');
    } else {
      lvBox.classList.add('hidden');
    }

    clearOverlay.classList.remove('hidden');
  }

  function hideStageClearOverlay() {
    clearOverlay.classList.add('hidden');
  }

  // ---------- 周目标进度推进 & 100% 史诗庆典 ----------
  function applyWeeklyGoalDelta(weekKey, goalId, delta, originEl = null) {
    const goals = ensureWeekGoals(weekKey);
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) return false;

    const prevCurrent = goal.current;
    goal.current = Math.max(0, goal.current + delta);

    if (delta > 0 && originEl) {
      const rect = originEl.getBoundingClientRect();
      spawnFloatText(rect.left + 40, rect.top - 26, `🎯 周目标 +${delta}${goal.unit}`, 'weekly', 120);
    }

    // 首次达成 100%：触发周战略 BOSS 史诗通关庆典！
    if (goal.current >= goal.target && !goal.completedRewardClaimed && prevCurrent < goal.target) {
      goal.completedRewardClaimed = true;
      const prevLv = getLevelInfo(state.rpg.exp);
      const expGain = 250;
      const coinGain = 100;
      state.rpg.exp += expGain;
      state.rpg.coins += coinGain;
      const newLv = getLevelInfo(state.rpg.exp);

      saveState();
      renderAll();

      triggerScreenShake();
      launchGrandCelebration(window.innerWidth / 2, window.innerHeight * 0.42, 'firework', true);
      playGameSound('weekly');

      showStageClearOverlay({
        badge: '👑 周目标圆满达成',
        stars: '★ ★ ★ ★ ★',
        title: `🏆 周目标攻克：${goal.title}`,
        praise: pickRandom(PRAISE_WEEKLY),
        expGain,
        coinGain,
        thirdText: `${goal.current} / ${goal.target} ${goal.unit} (100%)`,
        leveledUp: newLv.level > prevLv.level,
        newRankText: `${newLv.level}级 ${newLv.title}`,
        isWeeklyEpic: true
      });
      return true;
    }

    return false;
  }

  // ---------- 统计计算 ----------
  function computeStats() {
    const completedKeys = Object.keys(state.days)
      .filter((k) => isCompletedStatus(state.days[k]?.status))
      .sort();

    const completedSet = new Set(completedKeys);
    const totalDays = completedKeys.length;

    let bestStreak = 0;
    let run = 0;
    for (let i = 0; i < completedKeys.length; i++) {
      if (i === 0) run = 1;
      else run = completedKeys[i] === addDays(completedKeys[i - 1], 1) ? run + 1 : 1;
      if (run > bestStreak) bestStreak = run;
    }

    const today = getTodayKey();
    const yesterday = addDays(today, -1);
    const dayBeforeYesterday = addDays(today, -2);

    let currentStreak = 0;
    let cursor = completedSet.has(today) ? today : completedSet.has(yesterday) ? yesterday : null;
    while (cursor && completedSet.has(cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }

    const shieldsAvailable = Math.max(
      0,
      1 + Math.floor(bestStreak / 3) + (state.rpg.extraShields || 0) - state.shieldsUsed
    );
    const canRepairYesterday =
      shieldsAvailable > 0 && !completedSet.has(yesterday) && completedSet.has(dayBeforeYesterday);

    const now = new Date();
    const ymPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-`;
    const monthDone = completedKeys.filter((k) => k.startsWith(ymPrefix)).length;
    const monthRate = Math.min(100, Math.round((monthDone / now.getDate()) * 100));

    return {
      totalDays,
      bestStreak,
      currentStreak,
      shieldsAvailable,
      canRepairYesterday,
      monthDone,
      monthRate,
      todayDone: completedSet.has(today)
    };
  }

  // ---------- 渲染：角色 HUD ----------
  function renderStats() {
    const stats = computeStats();
    const lv = getLevelInfo(state.rpg.exp);

    document.getElementById('hero-avatar').textContent = lv.avatar;
    document.getElementById('hero-level').textContent = `LV.${lv.level}`;
    document.getElementById('hero-title').textContent = lv.title;
    document.getElementById('hero-exp-bar').style.width = `${lv.percent}%`;
    document.getElementById('hero-exp-text').textContent = `${lv.currentExp} / ${lv.needExp} EXP`;

    document.getElementById('top-coins').textContent = state.rpg.coins;
    document.getElementById('stat-coins').textContent = state.rpg.coins;
    document.getElementById('shop-coins').textContent = state.rpg.coins;
    document.getElementById('top-routine-count').textContent = state.dailyRoutines.length;

    document.getElementById('stat-streak').textContent = stats.currentStreak;
    document.getElementById('stat-shields').textContent = stats.shieldsAvailable;
    document.getElementById('stat-total').textContent = stats.totalDays;
    document.getElementById('month-rate-hint').textContent = `最长连击 ${stats.bestStreak} 天 · 本月 ${stats.monthRate}%`;

    const hintEl = document.getElementById('streak-hint');
    if (stats.currentStreak === 0) hintEl.textContent = '通关今天，启动你的执行引擎！';
    else if (stats.currentStreak === 1) hintEl.textContent = '首战告捷！明天逼近第 3 天关口';
    else if (stats.currentStreak === 2) hintEl.textContent = '🔥 明天就是打破“两天魔咒”的决胜日！';
    else if (stats.currentStreak === 3) hintEl.textContent = '🎉 第 3 天魔咒已粉碎！系统运转完美';
    else hintEl.textContent = stats.todayDone ? '今日已锁链，复利效应加速中！' : '今天通关即可延续连击 COMBO！';

    document.getElementById('btn-use-shield').classList.toggle('hidden', !stats.canRepairYesterday);

    const nextMs = MILESTONES.find((m) => stats.currentStreak < m.days) || MILESTONES[MILESTONES.length - 1];
    const ratio = Math.min(100, Math.round((stats.currentStreak / nextMs.days) * 100));
    document.getElementById('next-milestone-label').textContent =
      stats.currentStreak >= 21 ? '👑 已解锁 21 天传说成就！' : `下一成就：${nextMs.label}`;
    document.getElementById('next-milestone-ratio').textContent = `${stats.currentStreak} / ${nextMs.days} 天`;
    document.getElementById('milestone-progress').style.width = `${ratio}%`;

    document.getElementById('badges-row').innerHTML = MILESTONES.map((m) => {
      const unlocked = stats.bestStreak >= m.days;
      return `<span class="milestone-badge ${unlocked ? 'unlocked' : ''}">${m.label}</span>`;
    }).join('');
  }

  // ---------- 渲染：左侧日历 ----------
  function renderCalendar() {
    const grid = document.getElementById('calendar-grid');
    document.getElementById('cal-month-title').textContent = `${viewYear}年 ${viewMonth + 1}月`;

    const ymPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const viewMonthCleared = Object.keys(state.days).filter(
      (k) => k.startsWith(ymPrefix) && isCompletedStatus(state.days[k]?.status)
    ).length;
    document.getElementById('month-chest-pill').textContent = `⭐ 本月已通关 ${viewMonthCleared} 关`;

    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const startDate = new Date(viewYear, viewMonth, 1 - startOffset);

    const todayKey = getTodayKey();
    const effectStyle = state.settings.effectStyle;

    let html = '';
    for (let i = 0; i < 42; i++) {
      const dt = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const key = formatDateKey(dt);
      const isOtherMonth = dt.getMonth() !== viewMonth;
      const isToday = key === todayKey;
      const isSelected = key === selectedDateKey;
      const isBoss = dt.getDay() === 0;
      const dayData = state.days[key];
      const status = dayData?.status || null;
      const tasks = dayData?.tasks || [];
      const doneTasks = tasks.filter((t) => t.done).length;

      const nextKey = addDays(key, 1);
      const isEndOfRow = (i + 1) % 7 === 0;
      const hasChainRight =
        !isEndOfRow && isCompletedStatus(status) && isCompletedStatus(state.days[nextKey]?.status);

      const classes = ['cal-cell'];
      if (isOtherMonth) classes.push('other-month');
      if (isToday) classes.push('is-today');
      if (isSelected) classes.push('is-selected');
      if (status) classes.push(`status-${status}`, `fx-${effectStyle}`);
      if (hasChainRight) classes.push('chain-right');
      if (lastAnimatedDateKey === key && status) classes.push('animate-burst');

      let centerHtml = '';
      if (status === 'full') {
        if (effectStyle === 'stamp') centerHtml = `<span class="stamp-seal">通关</span><span class="cal-stars">★★★</span>`;
        else if (effectStyle === 'flame') centerHtml = `<span>🔥</span><span class="cal-stars">★★★</span>`;
        else centerHtml = `<span>🏆</span><span class="cal-stars">★★★</span>`;
      } else if (status === 'mini') {
        centerHtml = `<span>🌙</span><span class="cal-stars mini">★★☆</span>`;
      } else if (status === 'shield') {
        centerHtml = `<span>🛡️</span>`;
      } else if (isBoss && !isOtherMonth) {
        centerHtml = `<span title="周日宝箱日：双倍金币" style="opacity:0.55;font-size:0.95rem;">🎁</span>`;
      }

      const quickIcon = status === 'full' ? '★' : status === 'mini' ? '🌙' : status === 'shield' ? '🛡' : '○';
      const taskSummary = tasks.length > 0 ? `${doneTasks}/${tasks.length}` : '';
      const moodHtml = dayData?.mood ? `<span>${dayData.mood}</span>` : '';

      html += `
        <div class="${classes.join(' ')}" data-date="${key}" role="gridcell" tabindex="0">
          <div class="cal-cell-top">
            <span class="cal-day-num">${dt.getDate()}${isBoss && !isOtherMonth ? '<span class="boss-tag">✨</span>' : ''}</span>
            <button type="button" class="cal-quick-check" data-quick-date="${key}" title="${status ? '取消通关' : '立即通关'}">${quickIcon}</button>
          </div>
          <div class="cal-center-badge">${centerHtml}</div>
          <div class="cal-cell-bottom">
            <span>${taskSummary}</span>
            ${moodHtml}
          </div>
        </div>
      `;
    }

    grid.innerHTML = html;
    lastAnimatedDateKey = null;
  }

  // ---------- 渲染：本周战略目标 & 每日关联下拉框 ----------
  function renderWeeklyGoals() {
    const weekKey = getWeekKey(selectedDateKey);
    const goals = ensureWeekGoals(weekKey);
    document.getElementById('week-range-label').textContent = `周 ${getWeekRangeLabel(weekKey)}`;

    const listEl = document.getElementById('weekly-list');
    if (goals.length === 0) {
      listEl.innerHTML = `
        <div class="task-empty">
          本周还没有战略目标 🗺️<br />
          <small>例如输入「阅读《思考，快与慢》」「100」「页」，即可与每日任务自动联动累加！</small>
        </div>
      `;
    } else {
      listEl.innerHTML = goals
        .map((g) => {
          const pct = Math.min(100, Math.round((g.current / g.target) * 100));
          const isDone = g.current >= g.target;
          return `
            <div class="weekly-card ${isDone ? 'completed' : ''}" data-weekly-id="${g.id}">
              <div class="weekly-card-top">
                <div class="weekly-name">
                  <span>${isDone ? '🏆' : '🎯'} ${escapeHtml(g.title)}</span>
                  ${isDone ? '<span class="weekly-done-tag">100% 已攻克</span>' : ''}
                </div>
                <div class="weekly-actions">
                  <button type="button" class="mini-action-btn" data-w-action="plus" title="手动推进 +10">+10${escapeHtml(g.unit)}</button>
                  <button type="button" class="mini-action-btn del" data-w-action="delete" title="删除周目标">✕</button>
                </div>
              </div>
              <div class="weekly-stats-row">
                <span>进度：<strong>${g.current}</strong> / ${g.target} ${escapeHtml(g.unit)}</span>
                <strong>${pct}%</strong>
              </div>
              <div class="weekly-bar-track">
                <div class="weekly-bar-fill" style="width: ${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    // 同步更新右侧每日任务表单中的「关联周目标」下拉框
    const select = document.getElementById('task-weekly-select');
    const prevVal = select.value;
    select.innerHTML =
      `<option value="">不关联周目标</option>` +
      goals
        .map(
          (g) =>
            `<option value="${g.id}" data-unit="${escapeHtml(g.unit)}">${escapeHtml(g.title)}（${g.current}/${g.target}${escapeHtml(g.unit)}）</option>`
        )
        .join('');

    if (goals.some((g) => g.id === prevVal)) {
      select.value = prevVal;
    }
    updateWeeklyAmountInputVisibility();
  }

  function updateWeeklyAmountInputVisibility() {
    const select = document.getElementById('task-weekly-select');
    const wrap = document.getElementById('task-weekly-amount-wrap');
    const unitHint = document.getElementById('task-weekly-unit-hint');
    if (select.value) {
      const opt = select.options[select.selectedIndex];
      unitHint.textContent = opt?.dataset?.unit || '次';
      wrap.classList.remove('hidden');
    } else {
      wrap.classList.add('hidden');
    }
  }

  // ---------- 渲染：右侧每日任务副本 ----------
  function renderPlanner() {
    syncAutoRoutinesForDate(selectedDateKey);

    const day = ensureDay(selectedDateKey);
    const todayKey = getTodayKey();
    const dt = parseDateKey(selectedDateKey);
    const isBoss = isSundayKey(selectedDateKey);

    let titleText = `${dt.getMonth() + 1}月${dt.getDate()}日`;
    if (selectedDateKey === todayKey) titleText = '今天';
    else if (selectedDateKey === addDays(todayKey, -1)) titleText = '昨天';
    else if (selectedDateKey === addDays(todayKey, 1)) titleText = '明天';

    document.getElementById('selected-date-title').textContent = titleText;
    document.getElementById('selected-date-sub').textContent =
      `${selectedDateKey} ${WEEKDAYS[dt.getDay()]}${isBoss ? ' · 🎁 双倍金币宝箱日' : ''}`;

    const badge = document.getElementById('selected-date-badge');
    const fullBtn = document.getElementById('btn-full-checkin');
    const miniBtn = document.getElementById('btn-mini-checkin');

    badge.className = 'status-pill ' + (day.status || 'pending');
    if (day.status === 'full') {
      badge.textContent = '★★★ 完美通关';
      fullBtn.textContent = '★ 已通关（点击取消）';
      fullBtn.classList.add('completed-state');
      miniBtn.textContent = '🌙 改为保底';
    } else if (day.status === 'mini') {
      badge.textContent = '★★☆ 保底通关';
      fullBtn.textContent = '🎆 冲刺三星通关';
      fullBtn.classList.remove('completed-state');
      miniBtn.textContent = '取消保底';
    } else if (day.status === 'shield') {
      badge.textContent = '🛡️ 护盾守阵';
      fullBtn.textContent = '🎆 补打为三星';
      fullBtn.classList.remove('completed-state');
      miniBtn.textContent = '🌙 改为保底';
    } else {
      badge.textContent = '待挑战';
      fullBtn.textContent = '🎆 确认今日通关';
      fullBtn.classList.remove('completed-state');
      miniBtn.textContent = '🌙 保底通关';
    }

    const tasks = day.tasks || [];
    const doneCount = tasks.filter((t) => t.done).length;
    document.getElementById('task-done-count').textContent = doneCount;
    document.getElementById('task-total-count').textContent = tasks.length;

    const listEl = document.getElementById('task-list');
    if (tasks.length === 0) {
      listEl.innerHTML = `
        <li class="task-empty">
          今日副本暂无任务 ⚔️<br />
          <small>写下核心任务，或在上方「🔁 每日必做」中设置每天自动填入的固定习惯。</small>
        </li>
      `;
    } else {
      listEl.innerHTML = tasks
        .map((task) => {
          const timeHtml = task.time ? `<span class="time-chip">🕒 ${escapeHtml(task.time)}</span>` : '';
          const fallbackHtml = task.fallback
            ? `<div class="task-fallback-line">🌙 保底版：${escapeHtml(task.fallback)}</div>`
            : '';
          const autoHtml = task.isAuto ? `<span class="tag-chip auto">🔁 自动</span>` : '';
          const legacyHtml = task.isLegacyCarry
            ? `<span class="tag-chip origin-date">📌 遗留${task.fromDate ? ` ${escapeHtml(task.fromDate.slice(5))}` : ''}</span>`
            : '';

          let weeklyHtml = '';
          if (task.weeklyGoalId && task.weeklyAmount) {
            const wk = task.weeklyWeekKey || getWeekKey(selectedDateKey);
            const goal = ensureWeekGoals(wk).find((g) => g.id === task.weeklyGoalId);
            if (goal) {
              weeklyHtml = `<span class="tag-chip weekly-link">🎯 ${escapeHtml(goal.title)} +${task.weeklyAmount}${escapeHtml(goal.unit)}</span>`;
            }
          }

          const expVal = TASK_EXP[task.tag] || 15;
          return `
            <li class="task-item ${task.done ? 'done' : ''}" data-task-id="${task.id}">
              <button type="button" class="task-checkbox" data-action="toggle" aria-label="切换完成状态">
                ${task.done ? '✓' : ''}
              </button>
              <div class="task-content">
                <div class="task-title-line">
                  <span class="tag-chip ${task.tag}">${TAG_LABELS[task.tag] || '⚔️ 主线'} +${expVal}</span>
                  ${autoHtml}
                  ${legacyHtml}
                  ${weeklyHtml}
                  ${timeHtml}
                  <span class="task-name">${escapeHtml(task.title)}</span>
                </div>
                ${fallbackHtml}
              </div>
              <div class="task-item-actions">
                ${
                  !task.done
                    ? `<button type="button" class="mini-action-btn" data-action="focus" title="2分钟破冰启动">🚀 2分</button>`
                    : ''
                }
                <button type="button" class="mini-action-btn del" data-action="delete" title="删除">✕</button>
              </div>
            </li>
          `;
        })
        .join('');
    }

    document.querySelectorAll('#mood-picker .mood-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mood === day.mood);
    });
    const noteEl = document.getElementById('daily-note');
    if (noteEl.value !== (day.note || '')) noteEl.value = day.note || '';
  }

  // ---------- 渲染：历史遗留任务区 ----------
  function renderLegacyTasks() {
    document.getElementById('legacy-count').textContent = state.legacyTasks.length;
    const listEl = document.getElementById('legacy-list');

    if (state.legacyTasks.length === 0) {
      listEl.innerHTML = `
        <li class="task-empty">
          遗留任务区空空如也 ✨<br />
          <small>当天未完成的任务可点「📦 遗留」收纳到这里，减轻焦虑、集中清算。</small>
        </li>
      `;
      return;
    }

    listEl.innerHTML = state.legacyTasks
      .map((item) => {
        const originLabel = item.fromDate ? `来自 ${item.fromDate.slice(5)}` : '历史遗留';
        return `
          <li class="task-item" data-legacy-id="${item.id}">
            <div class="task-content">
              <div class="task-title-line">
                <span class="tag-chip origin-date">📅 ${escapeHtml(originLabel)}</span>
                <span class="tag-chip ${item.tag || 'core'}">${TAG_LABELS[item.tag] || '⚔️ 主线'}</span>
                <span class="task-name">${escapeHtml(item.title)}</span>
              </div>
              ${item.fallback ? `<div class="task-fallback-line">🌙 保底版：${escapeHtml(item.fallback)}</div>` : ''}
            </div>
            <div class="task-item-actions">
              <button type="button" class="mini-action-btn" data-l-action="restore" title="调回当前选中日期的计划中">⚔️ 调回当日</button>
              <button type="button" class="mini-action-btn" data-l-action="complete" title="直接完成清算并拿 EXP">✓ 清算</button>
              <button type="button" class="mini-action-btn del" data-l-action="delete" title="战略放弃/删除">✕</button>
            </div>
          </li>
        `;
      })
      .join('');
  }

  // ---------- 渲染：每日固定必做管理列表 ----------
  function renderRoutinesModal() {
    const listEl = document.getElementById('routines-list');
    if (state.dailyRoutines.length === 0) {
      listEl.innerHTML = `<div class="task-empty">还没有设置每日固定必做事项。添加后每天自动填入！</div>`;
      return;
    }
    listEl.innerHTML = state.dailyRoutines
      .map(
        (rt) => `
          <div class="shop-item">
            <div class="shop-item-info">
              <span class="shop-item-icon">🔁</span>
              <div>
                <div class="shop-item-name">${escapeHtml(rt.title)} ${rt.time ? `<small class="muted-text">(${escapeHtml(rt.time)})</small>` : ''}</div>
                <div class="shop-item-desc">${TAG_LABELS[rt.tag] || '🔁 修炼'}${rt.fallback ? ` · 保底：${escapeHtml(rt.fallback)}` : ''}</div>
              </div>
            </div>
            <button type="button" class="mini-action-btn del" data-del-routine="${rt.id}">删除</button>
          </div>
        `
      )
      .join('');
  }

  // ---------- 渲染：奖励屋 ----------
  function renderShop() {
    document.getElementById('shop-coins').textContent = state.rpg.coins;
    const list = document.getElementById('shop-list');
    list.innerHTML = state.rpg.rewards
      .map((r) => {
        const canAfford = state.rpg.coins >= r.cost;
        return `
          <div class="shop-item">
            <div class="shop-item-info">
              <span class="shop-item-icon">${r.icon || '🎁'}</span>
              <div>
                <div class="shop-item-name">${escapeHtml(r.name)}</div>
                <div class="shop-item-desc">${escapeHtml(r.desc || '自定义现实奖励')}</div>
              </div>
            </div>
            <button type="button" class="shop-buy-btn" data-buy-id="${r.id}" ${canAfford ? '' : 'disabled'}>🪙 ${r.cost} 兑换</button>
          </div>
        `;
      })
      .join('');
  }

  // ---------- 渲染：个人激励与感悟箴言 ----------
  let editingQuoteId = null;

  function renderQuotes() {
    if (!Array.isArray(state.quotes)) state.quotes = [];
    const activeTextEl = document.getElementById('quote-active-text');
    const countPillEl = document.getElementById('quote-count-pill');
    const listEl = document.getElementById('quote-list');
    if (!activeTextEl || !listEl) return;

    const active = state.quotes.find((q) => q.id === state.activeQuoteId) || state.quotes[0];
    if (active && state.activeQuoteId !== active.id) {
      state.activeQuoteId = active.id;
    }

    activeTextEl.textContent = active
      ? active.text
      : '点这里写下第一句激励自己的话，或者记录此刻的感悟...';
    if (countPillEl) {
      countPillEl.textContent = `${state.quotes.length} 句 · 点击切换 ▾`;
    }

    if (state.quotes.length === 0) {
      listEl.innerHTML = `<li class="task-empty">语录库还是空的 ✨ 写下一句鼓励自己的话吧！</li>`;
      return;
    }

    listEl.innerHTML = state.quotes
      .map((q) => {
        const isActive = active && q.id === active.id;
        return `
          <li class="quote-item ${isActive ? 'active' : ''}" data-quote-id="${q.id}">
            <div class="quote-item-main" data-q-action="select">
              <div class="quote-item-text">${escapeHtml(q.text)}</div>
              <div class="quote-item-meta">
                <span>📅 ${escapeHtml(q.createdAt || '')}</span>
                ${isActive ? '<span class="quote-active-badge">● 当前展示</span>' : '<span>点击切换展示</span>'}
              </div>
            </div>
            <div class="quote-item-actions">
              <button type="button" class="mini-action-btn" data-q-action="edit" title="修改这句">✏️ 编辑</button>
              <button type="button" class="mini-action-btn del" data-q-action="delete" title="删除">✕</button>
            </div>
          </li>
        `;
      })
      .join('');
  }

  // ---------- 渲染：心得感悟记录区 ----------
  let editingInsightId = null;
  let activeInsightFilter = 'all';

  const INSIGHT_TAG_ICONS = {
    灵感: '💡',
    读书: '📚',
    成长: '🌱',
    复盘: '🧠',
    生活: '✨'
  };

  function formatDateTimeNow() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return `${formatDateKey(now)} ${hh}:${mm}`;
  }

  function renderInsights() {
    if (!Array.isArray(state.insights)) state.insights = [];
    const countEl = document.getElementById('insights-count');
    const listEl = document.getElementById('insights-list');
    if (!listEl) return;

    if (countEl) countEl.textContent = state.insights.length;

    document.querySelectorAll('#insight-filters .filter-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === activeInsightFilter);
    });

    const filtered =
      activeInsightFilter === 'all'
        ? state.insights
        : state.insights.filter((item) => item.tag === activeInsightFilter);

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <li class="task-empty">
          ${state.insights.length === 0 ? '还没有记录过心得感悟 📖<br /><small>平时灵光一闪、读书体会或复盘收获都可以随时记在这里！</small>' : '当前标签下还没有感悟记录'}
        </li>
      `;
      return;
    }

    listEl.innerHTML = filtered
      .map((item) => {
        const icon = INSIGHT_TAG_ICONS[item.tag] || '📝';
        return `
          <li class="insight-card" data-insight-id="${item.id}">
            <div class="insight-card-top">
              <div class="insight-meta">
                <span class="tag-chip weekly-link">${icon} ${escapeHtml(item.tag || '灵感')}</span>
                <span>🕒 ${escapeHtml(item.createdAt || '')}</span>
              </div>
              <div class="task-item-actions">
                <button type="button" class="mini-action-btn" data-i-action="edit" title="编辑">✏️ 编辑</button>
                <button type="button" class="mini-action-btn del" data-i-action="delete" title="删除">✕</button>
              </div>
            </div>
            <div class="insight-body">${escapeHtml(item.content)}</div>
          </li>
        `;
      })
      .join('');
  }

  function renderAll() {
    renderStats();
    renderQuotes();
    renderCalendar();
    renderInsights();
    renderWeeklyGoals();
    renderPlanner();
    renderLegacyTasks();
  }

  // ---------- 核心动作：日历通关结算 ----------
  function setDayStatus(dateKey, nextStatus, originEl = null) {
    const prevStats = computeStats();
    const prevLv = getLevelInfo(state.rpg.exp);
    const day = ensureDay(dateKey);
    const prevStatus = day.status;

    day.status = nextStatus;
    day.statusUpdatedAt = Date.now();
    if (nextStatus) lastAnimatedDateKey = dateKey;

    let expGain = 0;
    let coinGain = 0;
    const isBoss = isSundayKey(dateKey);
    const coinMult = isBoss ? 2 : 1;

    if (nextStatus === 'full' && day.rewardClaimed !== 'full') {
      if (day.rewardClaimed === 'mini') {
        expGain = 45;
        coinGain = 15 * coinMult;
      } else {
        expGain = 100;
        coinGain = 30 * coinMult;
      }
      day.rewardClaimed = 'full';
    } else if (nextStatus === 'mini' && day.rewardClaimed === 'none') {
      expGain = 55;
      coinGain = 15 * coinMult;
      day.rewardClaimed = 'mini';
    }

    if (expGain > 0 || coinGain > 0) {
      state.rpg.exp += expGain;
      state.rpg.coins += coinGain;
    }

    saveState();
    renderAll();

    if (nextStatus && nextStatus !== prevStatus && nextStatus !== 'shield') {
      const targetEl =
        originEl ||
        document.querySelector(`.cal-cell[data-date="${dateKey}"]`) ||
        document.getElementById('btn-full-checkin');
      const rect = targetEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const newStats = computeStats();
      const newLv = getLevelInfo(state.rpg.exp);
      const leveledUp = newLv.level > prevLv.level;
      const hitMilestone = MILESTONES.find(
        (m) => newStats.currentStreak === m.days && prevStats.currentStreak < m.days
      );

      if (hitMilestone) {
        const bonusCoins = hitMilestone.days * 15;
        state.rpg.coins += bonusCoins;
        coinGain += bonusCoins;
        saveState();
        renderStats();
      }

      const isMega = nextStatus === 'full' || leveledUp || Boolean(hitMilestone) || isBoss;

      triggerScreenShake();
      launchGrandCelebration(cx, cy, state.settings.effectStyle, isMega);

      if (expGain > 0) spawnFloatText(cx, cy - 10, `+${expGain} 经验`, 'exp', 0);
      if (coinGain > 0) spawnFloatText(cx + 28, cy - 28, `+${coinGain} 🪙`, 'coin', 120);
      if (newStats.currentStreak >= 2) {
        spawnFloatText(cx - 20, cy - 42, `🔥 ${newStats.currentStreak} 天连击！`, 'combo', 220);
      }

      if (leveledUp || hitMilestone) playGameSound('levelup');
      else if (nextStatus === 'full') playGameSound('clear');
      else playGameSound('mini');

      let badge = nextStatus === 'full' ? '🎉 今日通关' : '🌙 保底通关';
      let title = nextStatus === 'full' ? '今日副本完美通关！' : '保底通关 · 守住阵地！';
      let praise = nextStatus === 'full' ? pickRandom(PRAISE_FULL) : pickRandom(PRAISE_MINI);

      if (hitMilestone?.days === 3) {
        badge = '🔥 魔咒击碎 · 破壁成功';
        title = '🔥 击碎「第 3 天魔咒」！';
        praise = pickRandom(PRAISE_DAY3);
      } else if (hitMilestone) {
        badge = '🏆 里程碑成就解锁';
        title = `🏆 解锁成就：${hitMilestone.label}`;
        praise = `太震撼了！你已经连续通关 ${hitMilestone.days} 天，额外奉上里程碑赏金！`;
      } else if (isBoss && nextStatus === 'full') {
        badge = '🎁 周日宝箱关 · 双倍金币';
        title = '🎁 周日宝箱关大丰收！';
      }

      showStageClearOverlay({
        badge,
        stars: nextStatus === 'full' ? '★ ★ ★' : '★ ★ ☆',
        title,
        praise,
        expGain,
        coinGain,
        thirdText: `连击 ${newStats.currentStreak} 天`,
        leveledUp,
        newRankText: `${newLv.level}级 ${newLv.title}`,
        isWeeklyEpic: false
      });
    }
  }

  function toggleDateCheckin(dateKey, originEl = null) {
    const day = ensureDay(dateKey);
    if (day.status === 'full') {
      setDayStatus(dateKey, null, originEl);
      showToast('已取消当日通关状态');
    } else {
      setDayStatus(dateKey, 'full', originEl);
    }
  }

  // ---------- 2分钟破冰计时器 ----------
  function updateFocusUI() {
    const bar = document.getElementById('focus-bar');
    if (!focusTimer.taskId) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    document.getElementById('focus-task-name').textContent = focusTimer.taskTitle;
    const m = String(Math.floor(focusTimer.remainingSec / 60)).padStart(2, '0');
    const s = String(focusTimer.remainingSec % 60).padStart(2, '0');
    document.getElementById('focus-clock').textContent = `${m}:${s}`;
    document.getElementById('btn-focus-toggle').textContent = focusTimer.running ? '暂停' : '继续';
  }

  function startFocusTimer(task) {
    stopFocusInterval();
    focusTimer = { taskId: task.id, taskTitle: task.title, remainingSec: 120, running: true, intervalId: null };
    focusTimer.intervalId = setInterval(() => {
      if (!focusTimer.running) return;
      focusTimer.remainingSec--;
      if (focusTimer.remainingSec <= 0) {
        stopFocusInterval();
        focusTimer.running = false;
        focusTimer.remainingSec = 0;
        playGameSound('coin');
        showToast('🚀 2分钟破冰成功！最难的启动已完成！');
      }
      updateFocusUI();
    }, 1000);
    updateFocusUI();
    showToast('🚀 只需专注 2 分钟，时间到可随时停！');
  }

  function stopFocusInterval() {
    if (focusTimer.intervalId) {
      clearInterval(focusTimer.intervalId);
      focusTimer.intervalId = null;
    }
  }

  function closeFocusTimer() {
    stopFocusInterval();
    focusTimer.taskId = null;
    focusTimer.running = false;
    updateFocusUI();
  }

  // 完成单条任务时的 EXP / 周目标联动反馈
  function handleTaskCompleted(task, originEl) {
    if (!task.expClaimed) {
      const gain = TASK_EXP[task.tag] || 15;
      const prevLv = getLevelInfo(state.rpg.exp);
      state.rpg.exp += gain;
      state.rpg.coins += 5;
      task.expClaimed = true;
      const newLv = getLevelInfo(state.rpg.exp);

      if (originEl) {
        const rect = originEl.getBoundingClientRect();
        spawnFloatText(rect.left + 12, rect.top, `+${gain} 经验`, 'exp', 0);
        spawnFloatText(rect.left + 48, rect.top - 14, '+5 🪙', 'coin', 90);
      }

      if (newLv.level > prevLv.level) {
        playGameSound('levelup');
        launchGrandCelebration(window.innerWidth / 2, window.innerHeight / 2, 'firework', true);
        showToast(`🎉 恭喜升级！晋升为 ${newLv.level}级 ${newLv.title}！`);
      } else {
        playGameSound('task');
      }
    } else {
      playGameSound('task');
    }

    // 自动累加关联的周目标进度！
    if (task.weeklyGoalId && task.weeklyAmount > 0) {
      const wk = task.weeklyWeekKey || getWeekKey(selectedDateKey);
      return applyWeeklyGoalDelta(wk, task.weeklyGoalId, task.weeklyAmount, originEl);
    }
    return false;
  }

  // ---------- 事件绑定 ----------
  function bindEvents() {
    const themeBtn = document.getElementById('btn-theme');
    const soundBtn = document.getElementById('btn-sound');
    const fxSelect = document.getElementById('effect-style-select');

    function applySettingsUI() {
      document.documentElement.setAttribute('data-theme', state.settings.theme);
      document.getElementById('theme-icon').textContent = state.settings.theme === 'dark' ? '☀️' : '🌙';
      document.getElementById('sound-icon').textContent = state.settings.sound ? '🔊' : '🔇';
      fxSelect.value = state.settings.effectStyle;
    }
    applySettingsUI();

    // 全局鼠标点击梦幻星尘特效 + 空灵五声音阶水晶音效
    const CLICK_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    let clickNoteIdx = 0;
    const CLICK_PALETTE = ['#e879f9', '#c084fc', '#38bdf8', '#fde047', '#f472b6', '#ffffff'];

    function playClickCrystalSound() {
      if (!state.settings.sound) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const now = ctx.currentTime;
        // 💧 1 号：Q 弹清透的泡泡水滴声（带轻微自然音高起伏，连点更灵动）
        const pitchJitter = 0.94 + Math.random() * 0.12;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340 * pitchJitter, now);
        osc.frequency.exponentialRampToValueAtTime(860 * pitchJitter, now + 0.085);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
      } catch {
        // ignore
      }
    }

    function spawnClickSparkles(x, y) {
      const ringColor = CLICK_PALETTE[Math.floor(Math.random() * CLICK_PALETTE.length)];
      addShockwave(x, y, ringColor, 48);
      for (let i = 0; i < 11; i++) {
        const angle = (Math.PI * 2 * i) / 11 + (Math.random() - 0.5) * 0.45;
        const speed = 1.6 + Math.random() * 3.2;
        particles.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          size: 2.2 + Math.random() * 2.8,
          color: CLICK_PALETTE[Math.floor(Math.random() * CLICK_PALETTE.length)],
          alpha: 0.95,
          decay: 0.026 + Math.random() * 0.018,
          gravity: 0.04,
          drag: 0.94,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.25,
          shape: i % 2 === 0 ? 'star' : 'trail',
          twinkle: true
        });
      }
      ensureFxLoop();
    }

    document.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      spawnClickSparkles(e.clientX, e.clientY);
      playClickCrystalSound();
    });

    const celestialBtn = document.getElementById('celestial-switcher');
    const celestialLabel = document.getElementById('celestial-label');
    const skyWave = document.getElementById('sky-transition-wave');

    function syncCelestialLabel() {
      if (celestialLabel) {
        celestialLabel.textContent = state.settings.theme === 'dark' ? '🌙 夜间' : '☀️ 白天';
      }
    }
    syncCelestialLabel();

    function toggleDayNightWithAnimation(triggerEl) {
      const toDay = state.settings.theme === 'dark';
      state.settings.theme = toDay ? 'light' : 'dark';
      saveState();
      applySettingsUI();
      syncCelestialLabel();

      // 触发掠过全屏的昼夜光幕波纹动画
      if (skyWave) {
        skyWave.classList.remove('to-day', 'to-night');
        void skyWave.offsetWidth;
        skyWave.classList.add(toDay ? 'to-day' : 'to-night');
      }

      // 从太阳/月亮按钮处绽放日光金芒或月光星尘
      const target = triggerEl || celestialBtn || themeBtn;
      if (target) {
        const rect = target.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const pal = toDay
          ? ['#fde047', '#f59e0b', '#fb923c', '#ffffff', '#bae6fd']
          : ['#bae6fd', '#c4b5fd', '#fef08a', '#ffffff', '#818cf8'];
        burstFirework(cx, cy, pal, 34, 6.2);
      }

      playGameSound(toDay ? 'coin' : 'mini');
      applyWallpaperUI();
      showToast(toDay ? '☀️ 太阳升起 · 已切换为白天明亮模式' : '🌙 月亮升起 · 已切换为夜间柔光模式');
    }

    // 🖼️ 自定义壁纸与亮度/模糊度调节（单独存本机，不占云同步体积）
    const WP_KEY = 'keepgoing_wallpaper_v1';
    let wpData = (() => {
      try {
        const raw = localStorage.getItem(WP_KEY);
        return raw
          ? { dayImg: '', nightImg: '', brightDay: 105, brightNight: 68, blur: 0, ...JSON.parse(raw) }
          : { dayImg: '', nightImg: '', brightDay: 105, brightNight: 68, blur: 0 };
      } catch {
        return { dayImg: '', nightImg: '', brightDay: 105, brightNight: 68, blur: 0 };
      }
    })();

    const wpModal = document.getElementById('wallpaper-modal');
    const customPhotoEl = document.getElementById('custom-bg-photo');
    const customScrimEl = document.getElementById('custom-bg-scrim');
    const prevDayEl = document.getElementById('wp-preview-day');
    const prevNightEl = document.getElementById('wp-preview-night');
    const rangeDay = document.getElementById('range-bright-day');
    const rangeNight = document.getElementById('range-bright-night');
    const rangeBlur = document.getElementById('range-wp-blur');

    function saveWallpaperData() {
      try {
        localStorage.setItem(WP_KEY, JSON.stringify(wpData));
      } catch {
        showToast('⚠️ 图片体积略大，请换一张小一点的图片');
      }
    }

    function applyWallpaperUI() {
      const isDark = state.settings.theme === 'dark';
      const activeImg = isDark ? (wpData.nightImg || wpData.dayImg) : (wpData.dayImg || wpData.nightImg);

      if (activeImg && customPhotoEl && customScrimEl) {
        customPhotoEl.style.backgroundImage = `url("${activeImg}")`;
        customPhotoEl.style.setProperty('--wp-brightness', `${(isDark ? wpData.brightNight : wpData.brightDay) / 100}`);
        customPhotoEl.style.setProperty('--wp-blur', `${wpData.blur}px`);
        customPhotoEl.classList.remove('hidden');
        customScrimEl.classList.remove('hidden');
      } else if (customPhotoEl && customScrimEl) {
        customPhotoEl.classList.add('hidden');
        customScrimEl.classList.add('hidden');
      }

      if (prevDayEl) {
        prevDayEl.style.backgroundImage = wpData.dayImg ? `url("${wpData.dayImg}")` : '';
        prevDayEl.classList.toggle('has-img', Boolean(wpData.dayImg));
        prevDayEl.textContent = wpData.dayImg ? '' : '未设置（使用默认渐变）';
      }
      if (prevNightEl) {
        prevNightEl.style.backgroundImage = wpData.nightImg ? `url("${wpData.nightImg}")` : '';
        prevNightEl.classList.toggle('has-img', Boolean(wpData.nightImg));
        prevNightEl.textContent = wpData.nightImg ? '' : '未设置（自动复用白天图调暗）';
      }

      if (rangeDay) rangeDay.value = wpData.brightDay;
      if (rangeNight) rangeNight.value = wpData.brightNight;
      if (rangeBlur) rangeBlur.value = wpData.blur;
      const vDay = document.getElementById('val-bright-day');
      const vNight = document.getElementById('val-bright-night');
      const vBlur = document.getElementById('val-wp-blur');
      if (vDay) vDay.textContent = `${wpData.brightDay}%`;
      if (vNight) vNight.textContent = `${wpData.brightNight}%`;
      if (vBlur) vBlur.textContent = `${wpData.blur}px`;
    }

    function compressAndStoreWallpaper(file, slot) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 1920;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          if (slot === 'day') wpData.dayImg = dataUrl;
          else wpData.nightImg = dataUrl;
          saveWallpaperData();
          applyWallpaperUI();
          showToast(slot === 'day' ? '☀️ 白天壁纸已更换！' : '🌙 夜晚壁纸已更换！');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    const wpBtn = document.getElementById('btn-wallpaper');
    if (wpBtn && wpModal) {
      wpBtn.addEventListener('click', () => {
        applyWallpaperUI();
        wpModal.classList.remove('hidden');
      });
      document.getElementById('btn-close-wallpaper').addEventListener('click', () => wpModal.classList.add('hidden'));
      wpModal.addEventListener('click', (e) => {
        if (e.target === wpModal) wpModal.classList.add('hidden');
      });
      document.getElementById('input-wp-day').addEventListener('change', (e) => {
        compressAndStoreWallpaper(e.target.files?.[0], 'day');
        e.target.value = '';
      });
      document.getElementById('input-wp-night').addEventListener('change', (e) => {
        compressAndStoreWallpaper(e.target.files?.[0], 'night');
        e.target.value = '';
      });
      document.getElementById('btn-clear-wp-day').addEventListener('click', () => {
        wpData.dayImg = '';
        saveWallpaperData();
        applyWallpaperUI();
      });
      document.getElementById('btn-clear-wp-night').addEventListener('click', () => {
        wpData.nightImg = '';
        saveWallpaperData();
        applyWallpaperUI();
      });
      rangeDay.addEventListener('input', (e) => {
        wpData.brightDay = Number(e.target.value);
        saveWallpaperData();
        applyWallpaperUI();
      });
      rangeNight.addEventListener('input', (e) => {
        wpData.brightNight = Number(e.target.value);
        saveWallpaperData();
        applyWallpaperUI();
      });
      rangeBlur.addEventListener('input', (e) => {
        wpData.blur = Number(e.target.value);
        saveWallpaperData();
        applyWallpaperUI();
      });
    }
    applyWallpaperUI();

    themeBtn.addEventListener('click', (e) => toggleDayNightWithAnimation(e.currentTarget));
    if (celestialBtn) {
      celestialBtn.addEventListener('click', (e) => toggleDayNightWithAnimation(e.currentTarget));
    }

    soundBtn.addEventListener('click', () => {
      state.settings.sound = !state.settings.sound;
      saveState();
      applySettingsUI();
      if (state.settings.sound) playGameSound('coin');
    });

    fxSelect.addEventListener('change', (e) => {
      state.settings.effectStyle = e.target.value;
      saveState();
      renderCalendar();
      const rect = fxSelect.getBoundingClientRect();
      burstFirework(rect.left + rect.width / 2, rect.bottom + 40, ['#38bdf8', '#fbbf24', '#ec4899'], 55, 8);
    });

    document.getElementById('btn-close-clear').addEventListener('click', hideStageClearOverlay);
    clearOverlay.addEventListener('click', (e) => {
      if (e.target === clearOverlay) hideStageClearOverlay();
    });

    // 📱 手机端底部 4-Tab 导航 & 顶部「⋯」更多工具栏（电脑端完全隐藏不受影响）
    const mobileTabbar = document.getElementById('mobile-tabbar');
    const mobileMoreBtn = document.getElementById('btn-mobile-more');

    function setMobileTab(tabName) {
      document.body.dataset.mobileTab = tabName;
      document.querySelectorAll('#mobile-tabbar .m-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mtab === tabName);
      });
      document.body.classList.remove('mobile-more-open');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (!document.body.dataset.mobileTab) {
      document.body.dataset.mobileTab = 'today';
    }

    mobileTabbar?.addEventListener('click', (e) => {
      const btn = e.target.closest('.m-tab');
      if (!btn) return;
      setMobileTab(btn.dataset.mtab || 'today');
    });

    mobileMoreBtn?.addEventListener('click', () => {
      document.body.classList.toggle('mobile-more-open');
    });

    // 日历翻月 & 今天
    document.getElementById('btn-prev-month').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      renderCalendar();
    });

    document.getElementById('btn-next-month').addEventListener('click', () => {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      renderCalendar();
    });

    document.getElementById('btn-today').addEventListener('click', () => {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      selectedDateKey = formatDateKey(now);
      renderAll();
    });

    // 日历点击 / 快速通关 / 双击通关
    const calGrid = document.getElementById('calendar-grid');
    calGrid.addEventListener('click', (e) => {
      const quickBtn = e.target.closest('.cal-quick-check');
      if (quickBtn) {
        e.stopPropagation();
        selectedDateKey = quickBtn.dataset.quickDate;
        toggleDateCheckin(selectedDateKey, quickBtn);
        return;
      }
      const cell = e.target.closest('.cal-cell');
      if (!cell) return;
      selectedDateKey = cell.dataset.date;
      const dt = parseDateKey(selectedDateKey);
      viewYear = dt.getFullYear();
      viewMonth = dt.getMonth();
      renderAll();
    });

    calGrid.addEventListener('dblclick', (e) => {
      const cell = e.target.closest('.cal-cell');
      if (!cell) return;
      selectedDateKey = cell.dataset.date;
      toggleDateCheckin(selectedDateKey, cell);
    });

    // 右侧打卡按钮
    document.getElementById('btn-full-checkin').addEventListener('click', (e) => {
      toggleDateCheckin(selectedDateKey, e.currentTarget);
    });

    document.getElementById('btn-mini-checkin').addEventListener('click', (e) => {
      const day = ensureDay(selectedDateKey);
      if (day.status === 'mini') {
        setDayStatus(selectedDateKey, null, e.currentTarget);
        showToast('已取消保底通关状态');
      } else {
        setDayStatus(selectedDateKey, 'mini', e.currentTarget);
      }
    });

    // 护盾修补
    document.getElementById('btn-use-shield').addEventListener('click', () => {
      const stats = computeStats();
      if (!stats.canRepairYesterday) return;
      state.shieldsUsed++;
      setDayStatus(addDays(getTodayKey(), -1), 'shield');
      playGameSound('coin');
      showToast('🛡️ 护盾发动成功！昨天的断签已修补！');
    });

    // ✨ 个人激励与感悟箴言交互（增 / 删 / 改 / 点击展开选择历史句子 / 换一句）
    const quoteDrawer = document.getElementById('quote-drawer');
    const quoteInput = document.getElementById('quote-input');
    const quoteSubmitBtn = document.getElementById('btn-quote-submit');
    const quoteCancelBtn = document.getElementById('btn-quote-cancel-edit');

    function toggleQuoteDrawer(forceOpen = null) {
      if (!quoteDrawer) return;
      const shouldOpen = forceOpen !== null ? forceOpen : quoteDrawer.classList.contains('hidden');
      quoteDrawer.classList.toggle('hidden', !shouldOpen);
      if (shouldOpen) renderQuotes();
    }

    function resetQuoteEditState() {
      editingQuoteId = null;
      if (quoteInput) quoteInput.value = '';
      if (quoteSubmitBtn) quoteSubmitBtn.textContent = '+ 存入语录';
      if (quoteCancelBtn) quoteCancelBtn.classList.add('hidden');
    }

    document.getElementById('quote-current-trigger')?.addEventListener('click', () => toggleQuoteDrawer());
    document.getElementById('btn-quote-toggle-drawer')?.addEventListener('click', () => toggleQuoteDrawer());

    document.getElementById('btn-quote-next')?.addEventListener('click', () => {
      if (!state.quotes || state.quotes.length <= 1) {
        toggleQuoteDrawer(true);
        showToast('再多存几句感悟，就能一键轮换啦！');
        return;
      }
      const idx = state.quotes.findIndex((q) => q.id === state.activeQuoteId);
      const next = state.quotes[(idx + 1) % state.quotes.length];
      state.activeQuoteId = next.id;
      state.activeQuoteUpdatedAt = Date.now();
      saveState();
      renderQuotes();
    });

    quoteCancelBtn?.addEventListener('click', resetQuoteEditState);

    document.getElementById('quote-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = quoteInput.value.trim();
      if (!text) return;

      if (editingQuoteId) {
        const target = state.quotes.find((q) => q.id === editingQuoteId);
        if (target) {
          target.text = text;
          state.activeQuoteId = target.id;
          state.activeQuoteUpdatedAt = Date.now();
        }
        resetQuoteEditState();
        saveState();
        renderQuotes();
        showToast('✏️ 语录已更新');
      } else {
        const newQ = { id: 'q-' + Date.now(), text, createdAt: getTodayKey() };
        state.quotes.unshift(newQ);
        state.activeQuoteId = newQ.id;
        state.activeQuoteUpdatedAt = Date.now();
        quoteInput.value = '';
        saveState();
        renderQuotes();
        showToast('✨ 已存入语录库，旧句子也完整保留！');
      }
    });

    document.getElementById('quote-list')?.addEventListener('click', (e) => {
      const itemEl = e.target.closest('.quote-item');
      if (!itemEl) return;
      const qId = itemEl.dataset.quoteId;
      const actionBtn = e.target.closest('button[data-q-action]');
      const action = actionBtn ? actionBtn.dataset.qAction : 'select';

      if (action === 'select') {
        state.activeQuoteId = qId;
        state.activeQuoteUpdatedAt = Date.now();
        saveState();
        renderQuotes();
        toggleQuoteDrawer(false);
        showToast('✨ 已切换顶部展示的激励句子');
      } else if (action === 'edit') {
        const target = state.quotes.find((q) => q.id === qId);
        if (!target) return;
        editingQuoteId = qId;
        quoteInput.value = target.text;
        quoteSubmitBtn.textContent = '💾 保存修改';
        quoteCancelBtn.classList.remove('hidden');
        quoteInput.focus();
      } else if (action === 'delete') {
        markDeleted(qId);
        state.quotes = state.quotes.filter((q) => q.id !== qId);
        if (editingQuoteId === qId) resetQuoteEditState();
        if (state.activeQuoteId === qId) {
          state.activeQuoteId = state.quotes[0]?.id || '';
          state.activeQuoteUpdatedAt = Date.now();
        }
        saveState();
        renderQuotes();
      }
    });

    // 📖 心得感悟记录区交互（新增 / 编辑 / 删除 / 标签筛选 / Ctrl+Enter 快捷保存）
    const insightForm = document.getElementById('insight-form');
    const insightContent = document.getElementById('insight-content');
    const insightTag = document.getElementById('insight-tag');
    const insightSubmitBtn = document.getElementById('btn-insight-submit');
    const insightCancelBtn = document.getElementById('btn-insight-cancel');

    function resetInsightEdit() {
      editingInsightId = null;
      if (insightContent) insightContent.value = '';
      if (insightSubmitBtn) insightSubmitBtn.textContent = '+ 记录感悟';
      if (insightCancelBtn) insightCancelBtn.classList.add('hidden');
    }

    insightCancelBtn?.addEventListener('click', resetInsightEdit);

    insightContent?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        insightForm?.requestSubmit();
      }
    });

    insightForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const content = insightContent.value.trim();
      if (!content) return;
      const tag = insightTag.value || '灵感';
      if (!Array.isArray(state.insights)) state.insights = [];

      if (editingInsightId) {
        const target = state.insights.find((x) => x.id === editingInsightId);
        if (target) {
          target.content = content;
          target.tag = tag;
          target.updatedAt = formatDateTimeNow();
        }
        resetInsightEdit();
        saveState();
        renderInsights();
        showToast('✏️ 心得感悟已更新');
      } else {
        state.insights.unshift({
          id: 'ins-' + Date.now(),
          tag,
          content,
          createdAt: formatDateTimeNow()
        });
        insightContent.value = '';
        saveState();
        renderInsights();
        showToast('📖 已记下一条新的心得感悟！');
      }
    });

    document.getElementById('insight-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn) return;
      activeInsightFilter = btn.dataset.filter || 'all';
      renderInsights();
    });

    document.getElementById('insights-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-i-action]');
      if (!btn) return;
      const card = btn.closest('.insight-card');
      const id = card?.dataset?.insightId;
      if (!id) return;

      const action = btn.dataset.iAction;
      if (action === 'edit') {
        const target = state.insights.find((x) => x.id === id);
        if (!target) return;
        editingInsightId = id;
        insightContent.value = target.content;
        insightTag.value = target.tag || '灵感';
        insightSubmitBtn.textContent = '💾 保存修改';
        insightCancelBtn.classList.remove('hidden');
        insightContent.focus();
      } else if (action === 'delete') {
        markDeleted(id);
        state.insights = state.insights.filter((x) => x.id !== id);
        if (editingInsightId === id) resetInsightEdit();
        saveState();
        renderInsights();
      }
    });

    // 🗺️ 周目标新增与操作
    document.getElementById('weekly-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleEl = document.getElementById('weekly-title');
      const targetEl = document.getElementById('weekly-target');
      const unitEl = document.getElementById('weekly-unit');

      const title = titleEl.value.trim();
      const target = Math.max(1, Number(targetEl.value) || 100);
      const unit = unitEl.value.trim() || '次';
      if (!title) return;

      const weekKey = getWeekKey(selectedDateKey);
      ensureWeekGoals(weekKey).push({
        id: 'wk-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        title,
        target,
        current: 0,
        unit,
        completedRewardClaimed: false
      });

      titleEl.value = '';
      saveState();
      renderWeeklyGoals();
      showToast(`🗺️ 已立项本周目标：${title}（目标 ${target}${unit}）`);
    });

    document.getElementById('weekly-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-w-action]');
      if (!btn) return;
      const card = btn.closest('.weekly-card');
      const goalId = card.dataset.weeklyId;
      const weekKey = getWeekKey(selectedDateKey);
      const goals = ensureWeekGoals(weekKey);
      const action = btn.dataset.wAction;

      if (action === 'plus') {
        const triggered = applyWeeklyGoalDelta(weekKey, goalId, 10, btn);
        saveState();
        if (!triggered) {
          playGameSound('task');
          renderWeeklyGoals();
        }
      } else if (action === 'delete') {
        markDeleted(goalId);
        state.weeklyGoalsByWeek[weekKey] = goals.filter((g) => g.id !== goalId);
        saveState();
        renderWeeklyGoals();
        renderPlanner();
      }
    });

    document.getElementById('task-weekly-select').addEventListener('change', updateWeeklyAmountInputVisibility);

    // 接取每日任务（支持关联周目标）
    document.getElementById('task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInput = document.getElementById('task-title');
      const title = titleInput.value.trim();
      if (!title) return;

      const weeklySelect = document.getElementById('task-weekly-select');
      const weeklyGoalId = weeklySelect.value || '';
      const weeklyAmount = weeklyGoalId ? Math.max(1, Number(document.getElementById('task-weekly-amount').value) || 1) : 0;

      const day = ensureDay(selectedDateKey);
      day.tasks.push({
        id: 't-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        title,
        tag: document.getElementById('task-tag').value,
        time: document.getElementById('task-time').value,
        fallback: document.getElementById('task-fallback').value.trim(),
        done: false,
        expClaimed: false,
        weeklyGoalId,
        weeklyWeekKey: weeklyGoalId ? getWeekKey(selectedDateKey) : '',
        weeklyAmount
      });

      titleInput.value = '';
      document.getElementById('task-time').value = '';
      document.getElementById('task-fallback').value = '';
      saveState();
      renderCalendar();
      renderPlanner();
      titleInput.focus();
    });

    // 每日任务列表交互：勾选 / 2分钟 / 移入遗留 / 删除
    document.getElementById('task-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const item = btn.closest('.task-item');
      const taskId = item.dataset.taskId;
      const day = ensureDay(selectedDateKey);
      const task = day.tasks.find((t) => t.id === taskId);
      if (!task) return;

      const action = btn.dataset.action;
      if (action === 'toggle') {
        task.done = !task.done;
        task.doneUpdatedAt = Date.now();
        let weeklyEpicTriggered = false;

        if (task.done) {
          weeklyEpicTriggered = handleTaskCompleted(task, btn);
        } else if (task.weeklyGoalId && task.weeklyAmount > 0) {
          // 取消勾选时同步回退周进度，避免重复累加
          applyWeeklyGoalDelta(task.weeklyWeekKey || getWeekKey(selectedDateKey), task.weeklyGoalId, -task.weeklyAmount);
        }

        saveState();
        const allDone = day.tasks.length > 0 && day.tasks.every((t) => t.done);
        if (allDone && day.status !== 'full' && !weeklyEpicTriggered) {
          setDayStatus(selectedDateKey, 'full');
        } else {
          renderAll();
        }
      } else if (action === 'focus') {
        startFocusTimer(task);
      } else if (action === 'legacy') {
        markDeleted(taskId);
        day.tasks = day.tasks.filter((t) => t.id !== taskId);
        if (focusTimer.taskId === taskId) closeFocusTimer();
        state.legacyTasks.unshift({
          ...task,
          id: `leg-${selectedDateKey}-${task.id}`,
          fromDate: selectedDateKey,
          done: false
        });
        saveState();
        renderAll();
        showToast('📦 已移入「历史遗留任务区」，轻装上阵！');
      } else if (action === 'delete') {
        if (task.done && task.weeklyGoalId && task.weeklyAmount > 0) {
          applyWeeklyGoalDelta(task.weeklyWeekKey || getWeekKey(selectedDateKey), task.weeklyGoalId, -task.weeklyAmount);
        }
        markDeleted(taskId);
        day.tasks = day.tasks.filter((t) => t.id !== taskId);
        if (focusTimer.taskId === taskId) closeFocusTimer();
        saveState();
        renderAll();
      }
    });

    // 一键将当日所有未完成移入历史遗留区
    document.getElementById('btn-move-undone-legacy').addEventListener('click', () => {
      const day = ensureDay(selectedDateKey);
      const undone = day.tasks.filter((t) => !t.done);
      if (undone.length === 0) {
        showToast('今天没有未完成任务，太干脆了！');
        return;
      }
      undone.reverse().forEach((t) => {
        markDeleted(t.id);
        state.legacyTasks.unshift({
          ...t,
          id: `leg-${selectedDateKey}-${t.id}`,
          fromDate: selectedDateKey,
          done: false
        });
      });
      day.tasks = day.tasks.filter((t) => t.done);
      saveState();
      renderAll();
      showToast(`📦 已将 ${undone.length} 项未完成任务移入历史遗留区`);
    });

    // 📦 历史遗留任务区交互：调回当日 / 直接清算 / 删除
    document.getElementById('legacy-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-l-action]');
      if (!btn) return;
      const itemEl = btn.closest('.task-item');
      const legacyId = itemEl.dataset.legacyId;
      const item = state.legacyTasks.find((x) => x.id === legacyId);
      if (!item) return;

      const action = btn.dataset.lAction;
      if (action === 'restore') {
        markDeleted(legacyId);
        state.legacyTasks = state.legacyTasks.filter((x) => x.id !== legacyId);
        const day = ensureDay(selectedDateKey);
        day.tasks.push({ ...item, id: 'restored-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5), done: false, isLegacyCarry: true });
        saveState();
        renderAll();
        showToast(`⚔️ 已调回至 ${selectedDateKey} 的任务副本`);
      } else if (action === 'complete') {
        markDeleted(legacyId);
        state.legacyTasks = state.legacyTasks.filter((x) => x.id !== legacyId);
        handleTaskCompleted(item, btn);
        saveState();
        renderAll();
        showToast('✅ 历史遗留任务已清算，战利品到手！');
      } else if (action === 'delete') {
        markDeleted(legacyId);
        state.legacyTasks = state.legacyTasks.filter((x) => x.id !== legacyId);
        saveState();
        renderLegacyTasks();
      }
    });

    // 专注计时器按钮
    document.getElementById('btn-focus-toggle').addEventListener('click', () => {
      focusTimer.running = !focusTimer.running;
      updateFocusUI();
    });

    document.getElementById('btn-focus-done').addEventListener('click', (e) => {
      const day = ensureDay(selectedDateKey);
      const task = day.tasks.find((t) => t.id === focusTimer.taskId);
      if (task && !task.done) {
        task.done = true;
        const weeklyEpicTriggered = handleTaskCompleted(task, e.currentTarget);
        saveState();
        const allDone = day.tasks.every((t) => t.done);
        if (allDone && day.status !== 'full' && !weeklyEpicTriggered) {
          setDayStatus(selectedDateKey, 'full');
        } else {
          renderAll();
        }
      }
      closeFocusTimer();
    });

    document.getElementById('btn-focus-close').addEventListener('click', closeFocusTimer);

    // 🔁 每日固定必做管理弹窗
    const routinesModal = document.getElementById('routines-modal');
    function openRoutinesModal() {
      renderRoutinesModal();
      routinesModal.classList.remove('hidden');
    }
    document.getElementById('btn-routines').addEventListener('click', openRoutinesModal);
    document.getElementById('btn-open-routines-inline').addEventListener('click', openRoutinesModal);
    document.getElementById('btn-close-routines').addEventListener('click', () => routinesModal.classList.add('hidden'));
    routinesModal.addEventListener('click', (e) => {
      if (e.target === routinesModal) routinesModal.classList.add('hidden');
    });

    document.getElementById('routine-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleInput = document.getElementById('routine-title');
      const title = titleInput.value.trim();
      if (!title) return;

      state.dailyRoutines.push({
        id: 'rt-' + Date.now(),
        title,
        tag: document.getElementById('routine-tag').value,
        time: document.getElementById('routine-time').value,
        fallback: document.getElementById('routine-fallback').value.trim()
      });

      titleInput.value = '';
      document.getElementById('routine-time').value = '';
      document.getElementById('routine-fallback').value = '';

      // 立即自动填入当前日期（以及以后每一天）
      syncAutoRoutinesForDate(selectedDateKey);
      saveState();
      renderRoutinesModal();
      renderAll();
      showToast('🔁 已添加每日必做，以后每天自动填入！');
    });

    document.getElementById('routines-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-del-routine]');
      if (!btn) return;
      const rtId = btn.dataset.delRoutine;
      markDeleted(rtId);
      state.dailyRoutines = state.dailyRoutines.filter((r) => r.id !== rtId);
      saveState();
      renderRoutinesModal();
      renderStats();
      showToast('已移除该每日自动必做项');
    });

    // 心情与复盘
    document.getElementById('mood-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('.mood-btn');
      if (!btn) return;
      const day = ensureDay(selectedDateKey);
      day.mood = day.mood === btn.dataset.mood ? '' : btn.dataset.mood;
      saveState();
      renderCalendar();
      renderPlanner();
    });

    document.getElementById('daily-note').addEventListener('input', (e) => {
      ensureDay(selectedDateKey).note = e.target.value;
      saveState();
    });

    // 🎁 奖励屋
    const shopModal = document.getElementById('shop-modal');
    document.getElementById('btn-shop').addEventListener('click', () => {
      renderShop();
      shopModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-shop').addEventListener('click', () => shopModal.classList.add('hidden'));
    shopModal.addEventListener('click', (e) => {
      if (e.target === shopModal) shopModal.classList.add('hidden');
    });

    document.getElementById('shop-list').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-buy-id]');
      if (!btn) return;
      const reward = state.rpg.rewards.find((r) => r.id === btn.dataset.buyId);
      if (!reward || state.rpg.coins < reward.cost) return;

      state.rpg.coins -= reward.cost;
      if (reward.type === 'shield') {
        state.rpg.extraShields = (state.rpg.extraShields || 0) + 1;
        playGameSound('coin');
        showToast('🛡️ 兑换成功！护盾卡 +1');
      } else if (reward.type === 'firework') {
        shopModal.classList.add('hidden');
        playGameSound('clear');
        triggerScreenShake();
        launchGrandCelebration(window.innerWidth / 2, window.innerHeight / 2, 'firework', true);
      } else {
        playGameSound('clear');
        launchGrandCelebration(window.innerWidth / 2, window.innerHeight / 2, 'stamp', false);
        showToast(`🎁 兑换成功：【${reward.name}】！`);
      }

      saveState();
      renderStats();
      renderShop();
    });

    document.getElementById('add-reward-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('reward-name');
      const costInput = document.getElementById('reward-cost');
      const name = nameInput.value.trim();
      const cost = Math.max(10, Number(costInput.value) || 80);
      if (!name) return;

      state.rpg.rewards.unshift({ id: 'custom-' + Date.now(), icon: '🎁', name, desc: '你的专属现实犒劳', cost, type: 'treat' });
      nameInput.value = '';
      saveState();
      renderShop();
    });

    // ☁️ 云同步 & 💾 电脑本地备份弹窗
    const backupModal = document.getElementById('backup-modal');
    const tokenInput = document.getElementById('sync-token-input');
    const gistInput = document.getElementById('sync-gist-input');
    const bindLocalBtn = document.getElementById('btn-bind-local-file');

    if (typeof window.showSaveFilePicker !== 'function' && bindLocalBtn) {
      bindLocalBtn.classList.add('hidden');
    }

    document.getElementById('btn-backup').addEventListener('click', () => {
      tokenInput.value = syncConfig.token || '';
      gistInput.value = syncConfig.gistId || '';
      backupModal.classList.remove('hidden');
    });
    document.getElementById('btn-close-backup').addEventListener('click', () => backupModal.classList.add('hidden'));
    backupModal.addEventListener('click', (e) => {
      if (e.target === backupModal) backupModal.classList.add('hidden');
    });

    document.getElementById('btn-sync-now').addEventListener('click', async () => {
      const token = tokenInput.value.trim();
      const gistId = gistInput.value.trim();
      if (!token) {
        showToast('请先填入 GitHub Token（或点「粘贴配对码」）');
        return;
      }
      syncConfig = { token, gistId };
      saveSyncConfig();
      await syncWithCloud(true);
    });

    document.getElementById('btn-copy-pair').addEventListener('click', async () => {
      if (!syncConfig.token || !syncConfig.gistId) {
        showToast('请先点击「保存并立即同步」生成云端档案，再复制配对码');
        return;
      }
      const code = 'KGPAIR:' + btoa(JSON.stringify({ token: syncConfig.token, gistId: syncConfig.gistId }));
      try {
        await navigator.clipboard.writeText(code);
        showToast('📱 手机配对码已复制！发到微信/备忘录，在 iPhone 上点「粘贴配对码」即可秒连');
      } catch {
        window.prompt('请手动复制以下手机配对码：', code);
      }
    });

    document.getElementById('btn-paste-pair').addEventListener('click', async () => {
      let raw = '';
      try {
        raw = await navigator.clipboard.readText();
      } catch {
        raw = window.prompt('请粘贴从电脑复制的手机配对码（KGPAIR:...）：') || '';
      }
      raw = raw.trim();
      if (!raw.startsWith('KGPAIR:')) {
        raw = (window.prompt('请粘贴电脑生成的手机配对码（以 KGPAIR: 开头）：') || '').trim();
      }
      if (!raw.startsWith('KGPAIR:')) {
        showToast('❌ 配对码格式不正确');
        return;
      }
      try {
        const decoded = JSON.parse(atob(raw.slice(7)));
        if (!decoded.token || !decoded.gistId) throw new Error('missing');
        syncConfig = { token: decoded.token, gistId: decoded.gistId };
        saveSyncConfig();
        tokenInput.value = syncConfig.token;
        gistInput.value = syncConfig.gistId;
        await syncWithCloud(true);
      } catch {
        showToast('❌ 无法解析配对码，请重新复制');
      }
    });

    if (bindLocalBtn) {
      bindLocalBtn.addEventListener('click', async () => {
        try {
          localBackupFileHandle = await window.showSaveFilePicker({
            suggestedName: 'keepgoing-auto-backup.json',
            types: [{ description: 'JSON 备份文件', accept: { 'application/json': ['.json'] } }]
          });
          await writeLocalAutoBackup();
          showToast('📁 已绑定电脑本地备份文件！之后每次修改都会自动保存到电脑硬盘');
        } catch {
          // 用户取消选择
        }
      });
    }

    // 切回页面时自动双向合并；离开/关闭页面时立即保底上传防丢数据
    document.addEventListener('visibilitychange', () => {
      if (!syncConfig.token) return;
      if (document.visibilityState === 'visible') {
        syncWithCloud(false);
      } else if (document.visibilityState === 'hidden' && cloudPushTimer) {
        clearTimeout(cloudPushTimer);
        cloudPushTimer = null;
        pushStateToCloud(false, true);
      }
    });

    window.addEventListener('pagehide', () => {
      if (syncConfig.token && cloudPushTimer) {
        clearTimeout(cloudPushTimer);
        cloudPushTimer = null;
        pushStateToCloud(false, true);
      }
    });

    // 在线期间每 30 秒静默检查并双向合并一次，保证电脑和手机随时同步
    setInterval(() => {
      if (document.visibilityState === 'visible' && syncConfig.token && !isSyncing) {
        syncWithCloud(false);
      }
    }, 30000);

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `keepgoing-intj-save-${getTodayKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('💾 存档已导出');
    });

    document.getElementById('input-import-json').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed.days) throw new Error('无效');
          state = {
            ...createDefaultState(),
            ...parsed,
            settings: { ...state.settings, ...(parsed.settings || {}), intjMigrated: true },
            rpg: { ...state.rpg, ...(parsed.rpg || {}) }
          };
          saveState();
          applySettingsUI();
          renderAll();
          backupModal.classList.add('hidden');
          showToast('✅ 存档已恢复');
        } catch {
          showToast('❌ 存档文件格式不正确');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btn-load-demo').addEventListener('click', () => {
      const today = getTodayKey();
      const weekKey = getWeekKey(today);
      const d1 = addDays(today, -1);
      const d2 = addDays(today, -2);
      const demoWkId = 'wk-demo-book';

      state.rpg.exp = 110;
      state.rpg.coins = 85;
      state.dailyRoutines = [
        { id: 'rt-demo-1', title: '晚间 3 分钟系统复盘', tag: 'habit', time: '22:30', fallback: '选个心情点亮日历' }
      ];
      state.weeklyGoalsByWeek[weekKey] = [
        { id: demoWkId, title: '阅读《思考，快与慢》', target: 100, current: 80, unit: '页', completedRewardClaimed: false },
        { id: 'wk-demo-run', title: '本周体能训练', target: 120, current: 60, unit: '分钟', completedRewardClaimed: false }
      ];
      state.legacyTasks = [
        { id: 'leg-demo-1', title: '整理电脑桌面与知识库标签', tag: 'quick', fromDate: d2, fallback: '先整理 1 个文件夹', done: false, expClaimed: false }
      ];
      state.days[d2] = { status: 'full', rewardClaimed: 'full', appliedRoutineIds: ['rt-demo-1'], mood: '🙂', note: '第 1 天推进 40 页', tasks: [] };
      state.days[d1] = { status: 'full', rewardClaimed: 'full', appliedRoutineIds: ['rt-demo-1'], mood: '🔥', note: '第 2 天再推进 40 页，已达 80%！', tasks: [] };
      state.days[today] = {
        status: null,
        rewardClaimed: 'none',
        appliedRoutineIds: [],
        mood: '',
        note: '',
        tasks: [
          {
            id: 'demo-today-read',
            title: '完成今日阅读 20 页（勾选立即触发周目标 100% 史诗烟花！）',
            tag: 'core',
            time: '21:00',
            fallback: '至少读 5 页',
            done: false,
            expClaimed: false,
            weeklyGoalId: demoWkId,
            weeklyWeekKey: weekKey,
            weeklyAmount: 20
          }
        ]
      };

      selectedDateKey = today;
      saveState();
      renderAll();
      backupModal.classList.add('hidden');
      showToast('✨ 演示存档已加载：勾选今日「阅读 20 页」，即可瞬间把周目标推至 100% 触发史诗庆典！');
    });
  }

  // 自动将今天之前（昨天及更早）未完成的任务归集到「历史遗留任务区」
  function autoCollectPastUndoneToLegacy() {
    const today = getTodayKey();
    let moved = 0;
    Object.keys(state.days)
      .filter((k) => k < today)
      .sort()
      .forEach((dateKey) => {
        const day = state.days[dateKey];
        if (!day || !Array.isArray(day.tasks)) return;
        const undone = day.tasks.filter((t) => !t.done);
        if (undone.length === 0) return;
        undone.forEach((t) => {
          markDeleted(t.id);
          const legId = `leg-${dateKey}-${t.id}`;
          if (!state.deletedIds?.[legId] && !state.legacyTasks.some((x) => x.id === legId)) {
            state.legacyTasks.unshift({ ...t, id: legId, fromDate: t.fromDate || dateKey, done: false });
          }
          moved++;
        });
        day.tasks = day.tasks.filter((t) => t.done);
      });
    if (moved > 0) {
      saveState();
      showToast(`📦 已自动将往日 ${moved} 项未完成任务收入「历史遗留任务区」`);
    }
  }

  // ---------- 启动 ----------
  bindEvents();
  autoCollectPastUndoneToLegacy();
  renderAll();

  // 若已配置云同步，等首屏秒开渲染完毕后再异步静默同步，不阻塞启动
  if (syncConfig.token) {
    setTimeout(() => syncWithCloud(false), 300);
  } else {
    updateSyncStatusUI('offline', '未配置云同步 · 当前仅保存在本机浏览器');
  }

  // 注册 PWA Service Worker（在 HTTPS 或 localhost 下启用离线 App 能力）
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
