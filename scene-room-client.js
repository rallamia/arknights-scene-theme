// 稀音（Scene）专属房间前端注入模块（借鉴 codex-sunroom-theme：原皮=夜间模式，别枝=日常护眼黄白模式，居中眼神跟随+眨眼+输入框 Q版小人小车）
(function () {
  'use strict';

  const GLOBAL_KEY = '__agSceneRoom';
  const STYLE_ID = 'ag-scene-room-css';
  const LAYER_ID = 'ag-scene-room-layer';
  const STAGE_CANVAS_ID = 'ag-scene-center-stage';
  const STORAGE_KEY = 'ag_scene_room_prefs_v5';

  try {
    if (window[GLOBAL_KEY] && typeof window[GLOBAL_KEY].destroy === 'function') {
      window[GLOBAL_KEY].destroy();
    }
  } catch (_) {}

  let adoptedSheet = null;
  try {
    if (Array.isArray(document.adoptedStyleSheets) && typeof CSSStyleSheet === 'function') {
      adoptedSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, adoptedSheet];
    }
  } catch (_) {}

  const ASSETS = window.__AG_SCENE_ASSETS__ || {};

  const DEFAULT_PREFS = {
    skin: 'betsushi', // 'default' (原皮·夜间) | 'defaultDay' (原皮·日常) | 'betsushi' (别枝·日常)
    daySkin: 'defaultDay', // 自动昼夜模式下白天偏好的亮色皮肤 ('defaultDay' | 'betsushi')
    autoDayNight: false, // 随本机时间自动切换日出/星夜皮肤
    bgStyle: 'window', // 'window' (窗景房间) | 'wink' (比框大头)
    useCustomBg: false, // 是否使用自选本地背景图
    customBgFeather: true, // 自选壁纸左侧柔和渐隐融入底色
    eyeTracking: true, // 背景稀音视线跟随鼠标与眨眼
    bgOpacity: 0.72, // 背景显示浓度 (0.15 ~ 0.95)
    companionMode: 'caret', // 'caret' | 'walk' | 'slider' | 'left' | 'center' | 'right' | 'doze' | 'off'
    companionPos: 0.25, // 手动位置滑杆 (0 ~ 1)
    customIcons: true, // 稀音/罗德岛风双色 SVG 界面图标包
    fontPreset: 'default', // 'default' | 'dengxian' | 'notoSerif' | 'kaiti' | 'custom'
    customFontName: '',
    showWhispers: true, // 工作时大稀音头侧冒出悄悄话气泡
    showProps: true, // 背景星星点点 + 窗边摇曳风铃与流云
    showAmbience: true,
    showGlass: true,
    showDockPill: true, // 左下角快捷小胶囊
    autoHideOverview: true, // 默认自动收起右上角概览浮窗（可随时点右上角原按钮或在此开关）
    panelOpen: false,
    migratedBatch1: true,
    shots: [],
    updatedAt: 0,
    updatedBy: 'client',
  };

  function resolveAutoDayNightSkin(p) {
    const hr = new Date().getHours();
    const isDay = hr >= 6 && hr < 19;
    if (!isDay) return 'default';
    return p.daySkin === 'betsushi' ? 'betsushi' : 'defaultDay';
  }

  let clientSyncDirty = false;
  let customBgSyncDirty = false;
  let applyingExternalState = false;

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      let merged = {
        ...DEFAULT_PREFS,
        ...parsed,
        shots: Array.isArray(parsed?.shots) ? parsed.shots.slice(0, 8) : [],
      };
      const diskPrefs = window.__AG_SCENE_DISK_STATE__?.prefs;
      if (diskPrefs && typeof diskPrefs === 'object') {
        if (!raw || Number(diskPrefs.updatedAt || 0) >= Number(merged.updatedAt || 0)) {
          merged = {
            ...DEFAULT_PREFS,
            ...merged,
            ...diskPrefs,
            shots: Array.isArray(diskPrefs.shots) ? diskPrefs.shots.slice(0, 8) : merged.shots,
          };
        }
      }
      if (!parsed?.migratedBatch1 && !diskPrefs?.migratedBatch1) {
        if (merged.companionMode === 'walk') merged.companionMode = 'caret';
        if (merged.skin === 'defaultDay' || merged.skin === 'betsushi') merged.daySkin = merged.skin;
        merged.migratedBatch1 = true;
        savePrefs(merged, false);
      }
      if (merged.autoDayNight) {
        merged.skin = resolveAutoDayNightSkin(merged);
      }
      return merged;
    } catch (_) {
      return { ...DEFAULT_PREFS };
    }
  }

  function savePrefs(prefsToSave, markDirty = true) {
    try {
      if (!applyingExternalState) {
        prefsToSave.updatedAt = Date.now();
        prefsToSave.updatedBy = 'client';
        if (markDirty) clientSyncDirty = true;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefsToSave));
    } catch (_) {}
  }

  const WHISPER_LINES = {
    thinking: [
      '……正在对焦这一段的逻辑，稍等我一下。',
      '小车记下要点了，正在顺着线索往下看……',
      '嗯，这处细节我再多核对一眼……',
      '快门还没按下，正在整理更好的改法。',
      '慢一点……慢一点才不会对焦跑偏。',
      '反光板架好了，再微调一下光圈看看……',
      '这一段线头有点多，摄影车正帮着举灯。',
      '……我数三下，思路大概就能显影出来了。',
      '等底片在显影液里多泡一会儿……急不得。',
      '小车的天线竖起来了，看来前面快要跑通了。',
      '别急，博士……树懒的步子虽然慢，但不会踩空。',
      '刚才那一页有点糊，正在换长焦镜头重新对焦。',
    ],
    done: [
      '这一步搞定啦。……博士过目看看合不合适？',
      '咔嚓，成片冲印好了！细节都留在上面了。',
      '……写完了哦。要不要趁热茶还没凉一起验一下？',
      '调焦结束……如果还有哪里看着别扭，随时告诉我。',
      '交卷啦。……这次应该没有过曝，也没漏掉边角。',
      '小车把底片送到桌边了……博士慢点看也没关系。',
      '……顺利收工。还要继续微调的话，快门随时准备着。',
      '刚才那处报错……已经连同杂光一起裁掉了。',
      '成片检查完毕……暗部和高光都还算听话。',
      '热水壶响到一半，正好把这段收尾写完。',
      '……嗯，稳稳当当落袋了。今天也记一笔好成绩。',
      '相机挂回脖子上啦……接下来听博士指挥。',
    ],
    idle: [
      '……工作辛苦了。偶尔也眨眨眼、看看窗外吧。',
      '镜头盖没忘摘……只是在等博士下一次敲键盘。',
      '风轻轻吹过来的时候，思路也会变顺呢。',
      '小车电量充足，随时可以继续拍照记录。',
      '这阵风很舒服……要是不想动，就发会儿呆吧。',
      '茶凉掉前，要不要先歇一会手腕？',
      '小车刚才拍到一张博士认真看屏幕的侧影……没开闪光灯哦。',
      '晴空、窗台、还有还没写完的那半行……都挺好。',
    ],
  };

  // 极低概率（~2.5%）触发的稀有暗房彩蛋悄悄话
  const WHISPER_EASTER_EGGS = [
    '【稀有暗房彩蛋】……嘘，刚才小车在显影盘里拍到了一个没写完就自己跑通的 Bug。……大概是萨尔贡的奇迹吧。',
    '【极低概率抓拍】博士其实……没发现吧？我的语速，已经比刚来罗德岛那天快了百分之零点五呢。',
    '【特写快门】……咔嚓。哎呀，忘了关掉静音快门——不过难得拍到博士笑起来的样子，这张底片我私藏啦。',
    '【小车暗号】……嘀嘟。刚刚三台摄影车偷偷开了个短会，一致同意给今天的博士贴一枚小红花。',
    '【秘密废片盒】……博士，其实我相册最里层，藏着好多张你低头忙着敲字时被风吹乱头发的照片……一张也没舍得删。',
    '【树懒特权】如果眼睛酸了……可以把椅背靠过来一点休息。只要别真的把我抱去跑圈就行，博士。',
  ];

  const LINES = {
    default: [
      '……啊，博士。夜深了，刚才在暗房调焦距。',
      '小车已经把刚才的画面拍下来了……慢慢看就好。',
      '跑起来……是不可能的。走两步，歇一下吧。',
      '咔嚓。……嗯，夜间长曝光的光线，刚刚好。',
      '镜头盖……没有忘摘，只是在发呆。',
      '困的话……可以趴在滑板上打个盹。',
    ],
    defaultDay: [
      '……早安，博士。晴天的窗台很亮，连小车的镜头都反着光。',
      '风铃响了……今天也要在暖呼呼的日光下慢慢工作吗？',
      '铃兰花盛开了呢，记得偶尔把视线从屏幕挪开歇一会。',
      '咔嚓。……嗯，晴空下的曝光刚刚好，拍下这一刻了。',
      '相机背带整理好了……博士有什么想记录的瞬间随时叫我。',
      '在柔光黄白界面里写字……眼睛应该没那么累吧。',
    ],
    betsushi: [
      '……风吹过树梢的声音，很适合在暖洋洋的白天发呆呢。',
      '这把伞……能挡住阳光，也能遮住一点不想动的心情。',
      '枯荣有时，愿好景长存……摄影车也是这么想的。',
      '落叶飘下来的时候……快门不用按太快。',
      '茶还温着……博士要一起坐会儿吗？',
      '在黄白色的纸页间工作……眼睛应该会舒服些吧。',
    ],
  };

  // 原皮·夜间 = 74de1c99夜光月色版；原皮·日常 = 74de1c99晴空护眼黄白版；别枝·日常 = 390a5e27樱庭春游版
  const NEW_DEF_EYES_DAY = [
    {
      upper: [1139, 376, 1148, 355, 1178, 354, 1191, 360],
      lower: [1140, 378, 1149, 396.5, 1188, 396.5, 1192, 373],
      lashTop: [1129, 384, 1141, 344, 1179, 344, 1193, 356],
      wipeBot: [1136, 385, 1147, 401, 1190, 401, 1193, 375],
      shut: [1137, 380, 1156, 388, 1178, 387, 1190, 375],
      iris: { cx: 1171.8, cy: 372.3, rx: 17.4, ry: 17.4 },
      irisTopCol: '#4F3832',
      scleraTop: '#C9B3AE',
      scleraMid: '#FBF2EE',
      scleraBot: '#FFF9F7',
      lidFallback: [246, 224, 214],
      botFallback: [251, 237, 233],
      castShadow: 'rgba(65, 42, 36, 0.30)',
      lashCol: '#4B322C',
      lashWidth: 3.1,
    },
    {
      upper: [1247, 327, 1260, 317.5, 1287, 317.5, 1301, 328],
      lower: [1247, 329, 1252, 365, 1295, 365, 1302, 331],
      lashTop: [1243, 328, 1258, 310, 1293, 310, 1314, 323],
      wipeBot: [1244, 335, 1251, 370, 1296, 370, 1306, 335],
      shut: [1247, 345, 1265, 354, 1288, 353, 1304, 340],
      iris: { cx: 1272.2, cy: 336.5, rx: 18.2, ry: 17.5 },
      irisTopCol: '#4B3530',
      scleraTop: '#C5AFA9',
      scleraMid: '#FAF0EC',
      scleraBot: '#FFF8F6',
      lidFallback: [242, 214, 204],
      botFallback: [251, 224, 215],
      castShadow: 'rgba(65, 42, 36, 0.28)',
      lashCol: '#4B322C',
      lashWidth: 3.2,
    },
  ];

  const SKIN_CONFIG = {
    default: {
      label: '原皮 · 夜间',
      mode: 'dark',
      accent: '#9BC44D',
      accentSoft: 'rgba(155, 196, 77, 0.24)',
      accentGlow: 'rgba(155, 196, 77, 0.14)',
      hudText: 'SCENE · R162 · NIGHT · 1/60s F2.8',
      bgKey: 'roomDefaultNight',
      chibiKey: 'chibiSceneDefault',
      roverKey: 'chibiRoverDefault',
      eyeBox: { x: 1120, y: 302, w: 204, h: 106 },
      eyeAnchor: { x: 1222, y: 354 },
      maxGx: 6.8,
      maxGyUp: 1.8,
      maxGyDown: 3.6,
      eyes: [
        {
          ...NEW_DEF_EYES_DAY[0],
          irisTopCol: '#382A25',
          scleraTop: '#6A5B56',
          scleraMid: '#968E8B',
          scleraBot: '#9F9794',
          lidFallback: [148, 138, 130],
          botFallback: [150, 143, 140],
          castShadow: 'rgba(20, 15, 12, 0.34)',
          lashCol: '#2B1F1B',
        },
        {
          ...NEW_DEF_EYES_DAY[1],
          irisTopCol: '#352823',
          scleraTop: '#685954',
          scleraMid: '#948C89',
          scleraBot: '#9D9592',
          lidFallback: [146, 132, 122],
          botFallback: [152, 136, 126],
          castShadow: 'rgba(20, 15, 12, 0.34)',
          lashCol: '#291D19',
        },
      ],
      ring: { x: 1378, y: 196, r: 21 },
      whisper: { x: 1418, y: 236 },
    },
    defaultDay: {
      label: '原皮 · 日常',
      mode: 'light',
      accent: '#5C7B22',
      accentSoft: 'rgba(92, 123, 34, 0.22)',
      accentGlow: 'rgba(155, 196, 77, 0.16)',
      hudText: 'RHODES ISLAND · R162 · 晴空',
      bgKey: 'roomDefaultDay',
      chibiKey: 'chibiSceneDefault',
      roverKey: 'chibiRoverDefault',
      eyeBox: { x: 1120, y: 302, w: 204, h: 106 },
      eyeAnchor: { x: 1222, y: 354 },
      maxGx: 6.8,
      maxGyUp: 1.8,
      maxGyDown: 3.6,
      eyes: NEW_DEF_EYES_DAY,
      ring: { x: 1378, y: 196, r: 21 },
      whisper: { x: 1418, y: 236 },
    },
    betsushi: {
      label: '别枝 · 日常',
      mode: 'light',
      accent: '#B84B39',
      accentSoft: 'rgba(184, 75, 57, 0.24)',
      accentGlow: 'rgba(165, 186, 82, 0.16)',
      hudText: 'RHODES ISLAND · R162 · 别枝',
      bgKey: 'roomBetsushiDay',
      chibiKey: 'chibiSceneBetsushi',
      roverKey: 'chibiRoverBetsushi',
      eyeBox: { x: 1058, y: 308, w: 188, h: 108 },
      eyeAnchor: { x: 1149, y: 361 },
      maxGx: 6.8,
      maxGyUp: 1.8,
      maxGyDown: 3.6,
      eyes: [
        {
          upper: [1076, 376, 1086, 362, 1110, 362, 1120, 369],
          lower: [1075, 378, 1081, 401, 1118, 401, 1122, 377],
          lashTop: [1067, 383, 1076, 350, 1112, 350, 1124, 366],
          wipeBot: [1072, 384, 1080, 405, 1119, 405, 1124, 381],
          shut: [1075, 386, 1091, 395, 1110, 394, 1121, 383],
          iris: { cx: 1099.5, cy: 378.8, rx: 17.0, ry: 15.6 },
          irisTopCol: '#503933',
          scleraTop: '#C4ACA6',
          scleraMid: '#F4EAE6',
          scleraBot: '#FAF3EF',
          lidFallback: [242, 212, 198],
          botFallback: [251, 214, 196],
          castShadow: 'rgba(72, 44, 38, 0.28)',
          lashCol: '#4F342E',
          lashWidth: 3.1,
        },
        {
          upper: [1177, 336, 1189, 326, 1213, 326, 1226, 335],
          lower: [1177, 338, 1183, 370, 1220, 370, 1227, 337],
          lashTop: [1170, 338, 1186, 316, 1217, 317, 1236, 332],
          wipeBot: [1174, 345, 1182, 374, 1222, 374, 1231, 343],
          shut: [1176, 352, 1193, 361, 1213, 360, 1228, 349],
          iris: { cx: 1198.0, cy: 344.8, rx: 17.4, ry: 16.4 },
          irisTopCol: '#4E3731',
          scleraTop: '#C0A6A0',
          scleraMid: '#F4EBE7',
          scleraBot: '#FAF3EF',
          lidFallback: [238, 202, 188],
          botFallback: [252, 206, 190],
          castShadow: 'rgba(72, 44, 38, 0.26)',
          lashCol: '#4C322C',
          lashWidth: 3.2,
        },
      ],
      ring: { x: 1312, y: 212, r: 21 },
      whisper: { x: 1352, y: 246 },
    },
  };

  let prefs = loadPrefs();
  let lineIndex = 0;
  let bubbleTimer = null;
  let domObserver = null;
  let isThinking = false;
  let isOverlayView = false;
  let rafId = null;

  // 视线跟随与眨眼状态（借鉴 sunroom companion.js）
  let mouseNormX = 0;
  let mouseNormY = 0;
  let gazeX = 0;
  let gazeY = 0;
  let targetGazeX = 0;
  let targetGazeY = 0;
  let lastActivityAt = performance.now();
  let typingUntil = 0;
  let nextBlinkAt = performance.now() + 2600;
  let blinkStart = -1;
  let starBurstStart = -1;

  // 输入框 Q版小人散步/光标跟随与互动状态
  let walkProgress = 0.14; // 0.04 ~ 0.94 along composer width
  let caretProgress = 0.14;
  let lastCaretClientX = null;
  let lastCaretUpdateAt = 0;
  let walkDir = 1;
  let hopUntil = 0;
  let lastTime = performance.now();
  let lastWhisperAt = 0;
  let whisperTimer = null;

  const imgCache = {};
  function getLoadedImage(key) {
    if (!ASSETS[key]) return null;
    if (!imgCache[key]) {
      const im = new Image();
      im.src = ASSETS[key];
      imgCache[key] = im;
    }
    return imgCache[key].complete && imgCache[key].naturalWidth > 0 ? imgCache[key] : null;
  }

  // IndexedDB 存储自选本地壁纸（避免超出 localStorage 容量上限）
  let customBgDataUrl = '';
  let customBgImg = null;
  function openSceneDb() {
    return new Promise((resolve, reject) => {
      try {
        const req = indexedDB.open('ag_scene_room_db', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }
  async function saveCustomBgToIdb(dataUrl) {
    const db = await openSceneDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('assets', 'readwrite');
      tx.objectStore('assets').put(dataUrl, 'localArt');
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    });
  }
  async function loadCustomBgFromIdb() {
    try {
      const db = await openSceneDb();
      return await new Promise((resolve) => {
        const tx = db.transaction('assets', 'readonly');
        const req = tx.objectStore('assets').get('localArt');
        req.onsuccess = () => { db.close(); resolve(req.result || ''); };
        req.onerror = () => { db.close(); resolve(''); };
      });
    } catch (_) {
      return '';
    }
  }
  function applyCustomBgDataUrl(dataUrl) {
    customBgDataUrl = dataUrl || '';
    if (!customBgDataUrl) {
      customBgImg = null;
      return;
    }
    const im = new Image();
    im.onload = () => { customBgImg = im; syncUi(); };
    im.src = customBgDataUrl;
  }
  loadCustomBgFromIdb().then((url) => {
    const diskBg = window.__AG_SCENE_DISK_STATE__?.customBgDataUrl;
    if (diskBg) {
      saveCustomBgToIdb(diskBg).catch(() => {});
      applyCustomBgDataUrl(diskBg);
    } else if (url) {
      applyCustomBgDataUrl(url);
    }
  });

  // 定制字体预设（已校验 Windows 本机真实可用中文字体，并严格保留代码块等宽字体）
  const FONT_PRESETS = {
    default: { label: '系统默认', stack: '' },
    dengxian: { label: '清润等线', stack: '"DengXian", "Noto Sans SC", "Microsoft YaHei UI", sans-serif' },
    notoSerif: { label: '铃兰手札', stack: '"Noto Serif SC", "FangSong_GB2312", "KaiTi", serif' },
    kaiti: { label: '温润楷书', stack: '"KaiTi", "FangSong_GB2312", "Noto Serif SC", serif' },
  };
  function resolveUiFontStack() {
    if (prefs.fontPreset === 'custom') {
      const clean = String(prefs.customFontName || '').replace(/["';{}<>\\]/g, '').trim();
      if (clean) return `"${clean}", "Noto Sans SC", "Microsoft YaHei UI", sans-serif`;
      return '';
    }
    return FONT_PRESETS[prefs.fontPreset]?.stack || '';
  }

  // AGY 适配版稀音/罗德岛双色手绘风 SVG 图标包（24×24 高对比实体双色软填充 + 相机/铃兰/徽章轮廓，深浅皮肤均鲜明可辨）
  const DUO_ICON_PATHS = {
    newChat:
      '<path d="M3.8 7.5A4.2 4.2 0 0 1 8 3.3h6.4a4.2 4.2 0 0 1 4.2 4.2v4.6a4.2 4.2 0 0 1-4.2 4.2H9.6l-3.9 3.2V16A4.2 4.2 0 0 1 3.8 12.1z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.85" stroke-linejoin="round"/><circle cx="9.1" cy="9.8" r="1.2" fill="var(--scene-icon-inner)"/><circle cx="13.5" cy="9.8" r="1.2" fill="var(--scene-icon-inner)"/><circle cx="17.6" cy="17.4" r="3.9" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M17.6 15.6v3.6M15.8 17.4h3.6" stroke="var(--scene-icon-inner)" stroke-width="1.8" stroke-linecap="round"/>',
    automation:
      '<rect x="3.5" y="4" width="14.5" height="16" rx="4.2" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="m11.4 6.8-4 6h3.2l-.9 4.5 4.4-6.2h-3.1z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-inner)" stroke-width="1.3" stroke-linejoin="round"/><path d="M19.5 4.2v3.6M17.7 6h3.6" stroke="var(--scene-icon-fill2)" stroke-width="1.9" stroke-linecap="round"/>',
    plugins:
      '<rect x="3.6" y="3.6" width="7.8" height="7.8" rx="2.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><rect x="13" y="13" width="7.4" height="7.4" rx="2.5" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><rect x="3.6" y="13" width="7.8" height="7.4" rx="2.5" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="m16.7 3.2 3.8 4.3-3.8 4.3-3.8-4.3z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.7" stroke-linejoin="round"/>',
    addFolder:
      '<path d="M3.4 7.4A2.8 2.8 0 0 1 6.2 4.6h3.5l2 2H17.8a2.8 2.8 0 0 1 2.8 2.8v7a2.8 2.8 0 0 1-2.8 2.8H6.2a2.8 2.8 0 0 1-2.8-2.8z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16.5" cy="15.8" r="3.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.65"/><path d="M16.5 14.1v3.4M14.8 15.8h3.4" stroke="var(--scene-icon-inner)" stroke-width="1.7" stroke-linecap="round"/>',
    sliders:
      '<path d="M4.2 8h15.6M4.2 16h15.6" stroke="var(--scene-icon-ink)" stroke-width="2.1" stroke-linecap="round"/><circle cx="8.8" cy="8" r="3.3" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><circle cx="15.4" cy="16" r="3.3" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/>',
    settings:
      '<path d="M12 2.8a2.1 2.1 0 0 1 2 1.4l.4 1.1a6.4 6.4 0 0 1 1.7 1l1.2-.4a2.1 2.1 0 0 1 2.5 1l1 1.7a2.1 2.1 0 0 1-.4 2.6l-1 .8a6 6 0 0 1 0 2l1 .8a2.1 2.1 0 0 1 .4 2.6l-1 1.7a2.1 2.1 0 0 1-2.5 1l-1.2-.4a6.4 6.4 0 0 1-1.7 1l-.4 1.1a2.1 2.1 0 0 1-2 1.4 2.1 2.1 0 0 1-2-1.4l-.4-1.1a6.4 6.4 0 0 1-1.7-1l-1.2.4a2.1 2.1 0 0 1-2.5-1l-1-1.7a2.1 2.1 0 0 1 .4-2.6l1-.8a6 6 0 0 1 0-2l-1-.8a2.1 2.1 0 0 1-.4-2.6l1-1.7a2.1 2.1 0 0 1 2.5-1l1.2.4a6.4 6.4 0 0 1 1.7-1l.4-1.1A2.1 2.1 0 0 1 12 2.8z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><circle cx="12" cy="12" r="3.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-inner)" stroke-width="1.7"/>',
    sidebarLeft:
      '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="3.8" fill="var(--scene-icon-fill2)" fill-opacity="0.35" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M7 4.2h3v15.6H7A3.8 3.8 0 0 1 3.2 16V8A3.8 3.8 0 0 1 7 4.2z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="m15.6 9.5-2.6 2.5 2.6 2.5" stroke="var(--scene-icon-ink)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>',
    sidebarRight:
      '<rect x="3.2" y="4.2" width="17.6" height="15.6" rx="3.8" fill="var(--scene-icon-fill1)" fill-opacity="0.35" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M14 4.2h3A3.8 3.8 0 0 1 20.8 8v8a3.8 3.8 0 0 1-3.8 3.8h-3z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="m8.4 9.5 2.6 2.5-2.6 2.5" stroke="var(--scene-icon-ink)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>',
    overview:
      '<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="3.8" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M7.8 8.5h8.4M7.8 12h6.4M7.8 15.5h4.5" stroke="var(--scene-icon-inner)" stroke-width="1.9" stroke-linecap="round"/><circle cx="16.2" cy="15.5" r="2.2" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.5"/>',
    search:
      '<circle cx="10.4" cy="10.4" r="6.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.9"/><path d="M7.8 8.1a3.2 3.2 0 0 1 3.6-1" stroke="var(--scene-icon-inner)" stroke-width="1.65" stroke-linecap="round"/><rect x="14.5" y="15.6" width="6.2" height="2.8" rx="1.4" transform="rotate(45 14.5 15.6)" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.65"/>',
    back:
      '<circle cx="12" cy="12" r="8.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="m13.9 7.8-4.4 4.2 4.4 4.2" stroke="var(--scene-icon-inner)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    forward:
      '<circle cx="12" cy="12" r="8.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="m10.1 7.8 4.4 4.2-4.4 4.2" stroke="var(--scene-icon-inner)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    addContext:
      '<rect x="3.8" y="3.8" width="16.4" height="16.4" rx="5.2" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M12 8v8M8 12h8" stroke="var(--scene-icon-inner)" stroke-width="2.1" stroke-linecap="round"/>',
    shield:
      '<path d="M12 3.2 4.8 6.4v5.5c0 4.8 3.1 8.4 7.2 9.7 4.1-1.3 7.2-4.9 7.2-9.7V6.4z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="m9 12.2 2.2 2.2 4-4.2" stroke="var(--scene-icon-inner)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
    mic:
      '<rect x="8.5" y="3.6" width="7" height="10.8" rx="3.5" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M5.8 11.4a6.2 6.2 0 0 0 12.4 0M12 17.6v3M9 20.6h6" stroke="var(--scene-icon-ink)" stroke-width="1.85" stroke-linecap="round"/>',
    voiceWave:
      '<path d="M4.5 10v4M12 4.5v15M19.5 10v4" stroke="var(--scene-icon-fill1)" stroke-width="2.3" stroke-linecap="round"/><path d="M8.2 7v10M15.8 7v10" stroke="var(--scene-icon-fill2)" stroke-width="2.3" stroke-linecap="round"/>',
    send:
      '<circle cx="12" cy="12" r="8.8" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.7"/><path d="M12 16.4V7.8M8 11.6l4-4 4 4" stroke="var(--scene-icon-inner)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    cancel:
      '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="3.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.9"/>',
    copy:
      '<rect x="8.5" y="7.5" width="10.5" height="12.5" rx="2.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M15.5 7.5V6A2.2 2.2 0 0 0 13.3 3.8H7A2.2 2.2 0 0 0 4.8 6v9.5A2.2 2.2 0 0 0 7 17.7h1.5" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75" stroke-linecap="round"/>',
    revert:
      '<circle cx="13.5" cy="14" r="5.8" fill="var(--scene-icon-fill1)" fill-opacity="0.55"/><path d="M8.5 7.5 4.8 11l3.7 3.5" stroke="var(--scene-icon-ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 11H14a4.8 4.8 0 1 1 0 9.6h-3" stroke="var(--scene-icon-ink)" stroke-width="2" stroke-linecap="round"/>',
    fork:
      '<circle cx="7" cy="6.5" r="2.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><circle cx="7" cy="17.5" r="2.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><circle cx="17" cy="9.5" r="2.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M7 9.2v5.6M17 12.2c0 2.9-2.5 4.1-6 4.1H9.6" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linecap="round"/>',
    thumbUp:
      '<path d="M7.5 11v8.5H5a1.5 1.5 0 0 1-1.5-1.5v-5.5A1.5 1.5 0 0 1 5 11zm0 0 3.2-6.5a1.8 1.8 0 0 1 3.3.9V9.5h4.2a2 2 0 0 1 1.9 2.5l-1.3 5.5a2 2 0 0 1-1.9 1.5H7.5z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/>',
    thumbDown:
      '<path d="M7.5 13V4.5H5A1.5 1.5 0 0 0 3.5 6v5.5A1.5 1.5 0 0 0 5 13zm0 0 3.2 6.5a1.8 1.8 0 0 0 3.3-.9v-4.1h4.2a2 2 0 0 0 1.9-2.5l-1.3-5.5A2 2 0 0 0 16.9 5H7.5z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/>',
    review:
      '<rect x="5" y="3.8" width="14" height="16.4" rx="2.8" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M9 11.5h6M12 8.5v6" stroke="var(--scene-icon-inner)" stroke-width="2" stroke-linecap="round"/>',
    archive:
      '<rect x="4" y="4.5" width="16" height="4.4" rx="1.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M5.5 8.9V18a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.9" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="m9.5 14 2.5 2.5L14.5 14M12 11.5v4.8" stroke="var(--scene-icon-inner)" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',
    more:
      '<circle cx="6.2" cy="12" r="2.2" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.65"/><circle cx="12" cy="12" r="2.2" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.65"/><circle cx="17.8" cy="12" r="2.2" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.65"/>',
    theme:
      '<path d="M18.6 14.3A7 7 0 0 1 9.7 5.4a7 7 0 1 0 8.9 8.9z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.85" stroke-linejoin="round"/><path d="M17.5 4.4v3.2M15.9 6h3.2" stroke="var(--scene-icon-fill1)" stroke-width="1.95" stroke-linecap="round"/>',
    collapse:
      '<circle cx="12" cy="12" r="8.2" fill="var(--scene-icon-fill1)" fill-opacity="0.48"/><path d="m7.5 15 4.5-4.5 4.5 4.5" stroke="var(--scene-icon-ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="m7.5 10.5 4.5-4.5 4.5 4.5" stroke="var(--scene-icon-ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    scrollUp:
      '<circle cx="12" cy="12" r="8.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M12 15.5V8.8M8.8 11.8 12 8.6l3.2 3.2" stroke="var(--scene-icon-inner)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    scrollDown:
      '<circle cx="12" cy="12" r="8.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M12 8.5v6.7M8.8 12.2 12 15.4l3.2-3.2" stroke="var(--scene-icon-inner)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    tableExpand:
      '<path d="M14.5 4.8h4.7v4.7M9.5 19.2H4.8v-4.7M19 5l-5.2 5.2M5 19l5.2-5.2" stroke="var(--scene-icon-ink)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    palette:
      '<path d="M12 3.2a8.8 8.8 0 0 0 0 17.6c1.5 0 2.5-1 2.5-2.2 0-.6-.2-1.1-.6-1.5-.4-.4-.6-.9-.6-1.5 0-1.1.9-2 2-2h2.2A4.5 4.5 0 0 0 20.8 11c0-4.4-4-7.8-8.8-7.8z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><circle cx="7.8" cy="10.8" r="1.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.1"/><circle cx="11.4" cy="7.6" r="1.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.1"/><circle cx="15.8" cy="9.2" r="1.4" fill="var(--scene-icon-inner)"/>',
    keyboard:
      '<rect x="2.8" y="6.2" width="18.4" height="11.6" rx="3" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M6.5 10h2M11 10h2M15.5 10h2" stroke="var(--scene-icon-inner)" stroke-width="1.9" stroke-linecap="round"/><rect x="7.5" y="13.2" width="9" height="2" rx="1" fill="var(--scene-icon-fill2)"/>',
    bell:
      '<path d="M6.5 10.5a5.5 5.5 0 0 1 11 0v4.2l1.6 2.1H4.9l1.6-2.1z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 3.2v1.8M9.8 17.8a2.2 2.2 0 0 0 4.4 0" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linecap="round"/>',
    sparkles:
      '<path d="M10.5 3.6 12.2 8.8 17.4 10.5 12.2 12.2 10.5 17.4 8.8 12.2 3.6 10.5 8.8 8.8z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.7" stroke-linejoin="round"/><path d="M17.8 14.2 18.8 16.8 21.4 17.8 18.8 18.8 17.8 21.4 16.8 18.8 14.2 17.8 16.8 16.8z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.4" stroke-linejoin="round"/>',
    chart:
      '<rect x="4" y="11" width="4" height="8.5" rx="1.5" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.7"/><rect x="10" y="5" width="4" height="14.5" rx="1.5" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.7"/><rect x="16" y="8.5" width="4" height="11" rx="1.5" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.7"/>',
    globe:
      '<circle cx="12" cy="12" r="8.5" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="3.8" ry="8.5" fill="var(--scene-icon-fill2)" fill-opacity="0.7" stroke="var(--scene-icon-ink)" stroke-width="1.55"/><path d="M3.8 12h16.4" stroke="var(--scene-icon-ink)" stroke-width="1.6"/>',
    terminal:
      '<rect x="3.2" y="4.5" width="17.6" height="15" rx="3.2" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="m7.4 9.6 3.2 2.4-3.2 2.4M12.5 14.8h4.2" stroke="var(--scene-icon-inner)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17.2" cy="8.2" r="1.3" fill="var(--scene-icon-fill2)"/>',
    folder:
      '<path d="M3.4 7.4A2.6 2.6 0 0 1 6 4.8h3.6l1.9 1.9H18a2.6 2.6 0 0 1 2.6 2.6v7.4A2.6 2.6 0 0 1 18 19.3H6a2.6 2.6 0 0 1-2.6-2.6z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.4 10.2h17.2" stroke="var(--scene-icon-ink)" stroke-width="1.5" opacity="0.6"/><rect x="13.5" y="13.2" width="4.4" height="3.2" rx="1" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.2"/>',
    briefcase:
      '<rect x="3.6" y="7.5" width="16.8" height="12" rx="3" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M8.8 7.5V5.4A1.6 1.6 0 0 1 10.4 3.8h3.2a1.6 1.6 0 0 1 1.6 1.6v2.1" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><rect x="9.5" y="11.2" width="5" height="3" rx="1.2" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.4"/>',
    tools:
      '<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4.2 16.8a1.9 1.9 0 0 0 2.7 2.7l5.3-5.3a4 4 0 0 0 5.2-5.2l-2.3 2.3-2.7-2.7z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75" stroke-linejoin="round"/><circle cx="17.8" cy="17.8" r="2.6" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.55"/>',
    info:
      '<circle cx="12" cy="12" r="8.8" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M12 11v5.2" stroke="var(--scene-icon-inner)" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="7.8" r="1.25" fill="var(--scene-icon-inner)"/>',
    close:
      '<circle cx="12" cy="12" r="8.8" fill="var(--scene-icon-fill1)" fill-opacity="0.45" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" stroke="var(--scene-icon-ink)" stroke-width="2" stroke-linecap="round"/>',
    monitor:
      '<rect x="3.5" y="4.5" width="17" height="11.5" rx="2.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8"/><path d="M9.5 16v3.2M14.5 16v3.2M7.5 19.2h9" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="10.2" r="2.4" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-inner)" stroke-width="1.4"/>',
    warn:
      '<path d="M12 3.8 20.4 18.6a1.4 1.4 0 0 1-1.2 2.1H4.8a1.4 1.4 0 0 1-1.2-2.1z" fill="var(--scene-icon-fill2)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5v4.5" stroke="var(--scene-icon-inner)" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.15" fill="var(--scene-icon-inner)"/>',
    addCircle:
      '<circle cx="12" cy="12" r="8.6" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.75"/><path d="M12 8.4v7.2M8.4 12h7.2" stroke="var(--scene-icon-inner)" stroke-width="2" stroke-linecap="round"/>',
    trash:
      '<path d="M5.5 7.5h13M9.2 7.5V5.4A1.4 1.4 0 0 1 10.6 4h2.8a1.4 1.4 0 0 1 1.4 1.4v2.1" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linecap="round"/><path d="M7.2 7.5 8 18.2A2 2 0 0 0 10 20h4a2 2 0 0 0 2-1.8l.8-10.7z" fill="var(--scene-icon-fill1)" stroke="var(--scene-icon-ink)" stroke-width="1.8" stroke-linejoin="round"/>',
    refresh:
      '<circle cx="12" cy="12" r="8.2" fill="var(--scene-icon-fill2)" fill-opacity="0.45"/><path d="M18.2 9.5A6.8 6.8 0 0 0 6.5 7.6M5.8 14.5a6.8 6.8 0 0 0 11.7 1.9" stroke="var(--scene-icon-ink)" stroke-width="1.95" stroke-linecap="round"/><path d="M18.6 5.5v4.2h-4.2M5.4 18.5v-4.2h4.2" stroke="var(--scene-icon-ink)" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/>',
  };

  function matchIconKey(svg) {
    if (!svg || svg.closest('#ag-scene-room-layer') || svg.classList.contains('ag-scene-duo-icon')) return '';
    const cls = typeof svg.className === 'string' ? svg.className : (svg.className?.baseVal || '');
    if (cls.includes('animate-spin')) return '';
    // 已替换隐藏的原 svg 处于 display:none 状态（rect 为 0），跳过尺寸过滤避免死循环撤销
    if (!svg.hasAttribute('data-ag-scene-orig-svg')) {
      const r = svg.getBoundingClientRect();
      if (r.width < 11 || r.height < 11 || r.width > 28) return '';
    }

    const inSettingsDlg = Boolean(svg.closest('.settings-modal-container, [aria-label="设置"][role="dialog"]'));
    const host = svg.closest('button, [role="button"], a, [role="radio"]');

    if (!host) {
      if (!inSettingsDlg) return '';
      if (svg.closest('[data-testid="settings-sidebar"] .agy-field')) return 'search';
      const pD = svg.querySelector('path')?.getAttribute('d') || '';
      if (pD.startsWith('M781.69-136.92')) return 'search';
      if (pD.startsWith('M450-290h60V-520')) return 'info';
      if (pD.startsWith('M74.62-140L480-840')) return 'warn';
      return '';
    }

    const testid = svg.getAttribute('data-testid') || host.getAttribute('data-testid') || '';
    if (testid.startsWith('window-control-') || testid === 'ag-prism-dock-trigger') return '';

    // 仅替换宿主控件中的第一个主图标（避开文本按钮尾部小下拉箭头）
    const firstSvg = host.querySelector('svg:not(.ag-scene-duo-icon)');
    if (firstSvg && firstSvg !== svg) return '';

    if (cls.includes('ag-icon-sparkles-pen') || testid === 'new-conversation-button') return 'newChat';
    if (cls.includes('ag-icon-zap-bolt') || testid === 'automations-button') return 'automation';
    if (cls.includes('ag-icon-settings-gear') || testid === 'settings-button') return 'settings';
    if (cls.includes('ag-icon-panel-left') || testid === 'sidebar-toggle') return 'sidebarLeft';
    if (cls.includes('ag-icon-panel-right') || testid === 'toggle-aux-sidebar') return 'sidebarRight';
    if (cls.includes('ag-icon-search') || testid === 'sidebar-search-button') return 'search';

    const byTestId = {
      'plugins-button': 'plugins',
      'plugins-nav-collapse-button': 'collapse',
      'plugins-nav-more-button': 'more',
      'plugin-sidebar-more-button': 'more',
      'sidebar-add-project-button': 'addFolder',
      'customize-sidebar-button': 'sliders',
      'conversation-archive-button': 'archive',
      'conversation-kebab': 'more',
      'titlebar-more-actions': 'more',
      'toggle-overview-panel': 'overview',
      'revert-button': 'revert',
      'changed-files-card-review': 'review',
      'markdown-table-expand': 'tableExpand',
      'markdown-table-menu': 'more',
      'add-context-button': 'addContext',
      'permissions-selector-trigger': 'shield',
      'voice-start-button': 'voiceWave',
      'send-button': 'send',
      'input-cancel-button': 'cancel',
      'settings-nav-item-General': 'settings',
      'settings-nav-item-Appearance': 'palette',
      'settings-nav-item-Voice': 'mic',
      'settings-nav-item-Shortcuts': 'keyboard',
      'settings-nav-item-Notifications': 'bell',
      'settings-nav-item-Models': 'sparkles',
      'settings-nav-item-Usage': 'chart',
      'settings-nav-item-Permissions': 'shield',
      'settings-nav-item-Browser': 'globe',
      'settings-nav-item-Credentials': 'terminal',
      'mode-option-non-technical': 'briefcase',
      'mode-option-developer': 'tools',
    };
    if (byTestId[testid]) return byTestId[testid];
    if (testid.startsWith('settings-nav-item-')) return 'folder';

    const aria = host.getAttribute('aria-label') || svg.getAttribute('aria-label') || '';
    if (inSettingsDlg) {
      if (aria === '关闭') return 'close';
      if (aria === '系统') return 'monitor';
      if (aria === '刷新配额和 AI 点数数据') return 'refresh';
      if (aria.startsWith('移除“')) return 'trash';
      if (aria.startsWith('为“')) return 'addCircle';
    }
    if (aria === '复制' || aria === '复制代码') return 'copy';
    if (aria === 'Fork 对话') return 'fork';
    if (aria === '答得好') return 'thumbUp';
    if (aria === '答得不好') return 'thumbDown';
    if (aria === '更多操作') return 'more';
    if (aria === '录制语音备忘录') return 'mic';
    if (aria === '后退') return 'back';
    if (aria === '前进') return 'forward';
    if (aria === '滚动到顶部') return 'scrollUp';
    if (aria === '滚动到底部') return 'scrollDown';
    if (/^(深色|浅色|自动)/.test(aria) || cls.includes('ag-th-moon')) return 'theme';
    return '';
  }

  let isSyncingIcons = false;
  function syncCustomIcons() {
    if (isSyncingIcons) return;
    isSyncingIcons = true;
    try {
      document.documentElement.classList.toggle('ag-scene-icons-on', Boolean(prefs.customIcons));
      if (!prefs.customIcons) return;

      // 清理失效的双色副本
      for (const dup of document.querySelectorAll('svg.ag-scene-duo-icon')) {
        const prev = dup.previousElementSibling;
        if (!prev || prev.tagName.toLowerCase() !== 'svg' || !prev.hasAttribute('data-ag-scene-orig-svg')) {
          dup.remove();
        }
      }

      for (const svg of document.querySelectorAll('svg')) {
        const key = matchIconKey(svg);
        if (!key) {
          if (svg.hasAttribute('data-ag-scene-orig-svg')) {
            svg.removeAttribute('data-ag-scene-orig-svg');
            if (svg.nextElementSibling?.classList?.contains('ag-scene-duo-icon')) {
              svg.nextElementSibling.remove();
            }
          }
          continue;
        }
        const next = svg.nextElementSibling;
        if (
          svg.getAttribute('data-ag-scene-orig-svg') === key &&
          next?.classList?.contains('ag-scene-duo-icon') &&
          next.getAttribute('data-ag-scene-duo-key') === key
        ) {
          continue;
        }
        if (next?.classList?.contains('ag-scene-duo-icon')) next.remove();
        const cs = getComputedStyle(svg);
        const rect = svg.getBoundingClientRect();
        const w = Math.max(13, Math.min(22, Math.round(rect.width) || 16));
        const h = Math.max(13, Math.min(22, Math.round(rect.height) || 16));
        const duo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        duo.setAttribute('class', 'ag-scene-duo-icon');
        duo.setAttribute('data-ag-scene-duo-key', key);
        duo.setAttribute('viewBox', '0 0 24 24');
        duo.setAttribute('fill', 'none');
        duo.setAttribute('aria-hidden', 'true');
        duo.style.width = w + 'px';
        duo.style.height = h + 'px';
        if (cs.position === 'absolute') {
          duo.style.position = 'absolute';
          if (cs.left && cs.left !== 'auto') duo.style.left = cs.left;
          if (cs.right && cs.right !== 'auto') duo.style.right = cs.right;
          if (cs.top && cs.top !== 'auto') duo.style.top = cs.top;
          if (cs.bottom && cs.bottom !== 'auto') duo.style.bottom = cs.bottom;
          if (cs.transform && cs.transform !== 'none') duo.style.transform = cs.transform;
        }
        duo.innerHTML = DUO_ICON_PATHS[key] || '';
        svg.setAttribute('data-ag-scene-orig-svg', key);
        svg.insertAdjacentElement('afterend', duo);
      }
    } finally {
      try { domObserver?.takeRecords?.(); } catch (_) {}
      isSyncingIcons = false;
    }
  }

  const styleEl = document.createElement('style');
  styleEl.id = STYLE_ID;
  document.head.appendChild(styleEl);

  const layer = document.createElement('div');
  layer.id = LAYER_ID;
  document.body.appendChild(layer);

  // 确保居中 Canvas 舞台严格挂载在壁纸层内；即使用户处于系统默认无壁纸主题也自动生成底层兜底容器
  function ensureCenterStageCanvas() {
    const nativeWp =
      document.querySelector('div[class*="-z-10"][class*="inset-0"]') ||
      [...document.querySelectorAll('img')]
        .find((i) => i.className.includes('object-cover') && i.getBoundingClientRect().width > 700)
        ?.closest('div[class*="-z-10"]');

    let wpContainer = nativeWp;
    if (nativeWp) {
      const staleFb = document.getElementById('ag-scene-wp-fallback');
      if (staleFb) staleFb.remove();
    } else {
      const anchor = document.querySelector('.agy-home, form, [contenteditable="true"]');
      const pane =
        anchor?.closest('div[class*="isolate"]') ||
        document.querySelector('div[class*="isolate"][class*="overflow-y-auto"]') ||
        document.querySelector('main');
      if (!pane || pane.getBoundingClientRect().width < 300) return null;
      if (getComputedStyle(pane).position === 'static') {
        pane.style.position = 'relative';
      }
      let fb = pane.querySelector(':scope > #ag-scene-wp-fallback');
      if (!fb) {
        fb = document.createElement('div');
        fb.id = 'ag-scene-wp-fallback';
        fb.setAttribute('aria-hidden', 'true');
        fb.style.cssText =
          'position:absolute;inset:0;z-index:-10;overflow:hidden;pointer-events:none;user-select:none;contain:strict;';
        pane.prepend(fb);
      }
      wpContainer = fb;
    }

    if (!wpContainer) return null;

    let stage = document.getElementById(STAGE_CANVAS_ID);
    if (!stage || !wpContainer.contains(stage)) {
      if (stage) stage.remove();
      stage = document.createElement('canvas');
      stage.id = STAGE_CANVAS_ID;
      stage.width = 1600;
      stage.height = 1000;
      stage.style.cssText =
        'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;pointer-events:none;z-index:2;';
      wpContainer.appendChild(stage);
    }
    return stage;
  }

  function updateCss() {
    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    const isLight = cfg.mode === 'light';
    const accent = cfg.accent;
    const hideAmbience = !prefs.showAmbience || isOverlayView;

    // 根据原皮(夜间) / 别枝(日常) 同步整套色彩系统（并覆盖 obsidian-prism adoptedStyleSheets）
    const themeOverrideCss = isLight
      ? `
        html,
        html:not(#_):not(#_):not(#_),
        html:not(#_):not(#_):not(#_) > body,
        html[data-ag-cs-style][data-ag-cs-palette],
        html[data-ag-cs-style][data-ag-cs-palette]:not([data-ag-cs-theme="light"]),
        html[data-ag-prism-native-skin="1"],
        body {
          color-scheme: light !important;
          --background: #F7F1E1 !important;
          --color-background: #F7F1E1 !important;
          --content: #F7F1E1 !important;
          --body-background: #F7F1E1 !important;
          --_cv: #F7F1E1 !important;
          --_cw: #EFE7D4 !important;
          --shell: #EFE7D4 !important;
          --shell-canvas: #EFE7D4 !important;
          --sidebar: #EFE7D4 !important;
          --sidebar-foreground: #353028 !important;
          --sidebar-secondary: rgba(53, 48, 40, 0.08) !important;
          --sidebar-muted: rgba(53, 48, 40, 0.045) !important;
          --color-sidebar-secondary: rgba(53, 48, 40, 0.08) !important;
          --ag-cs-sidebar: #EFE7D4 !important;
          --vscode-sideBar-background: #EFE7D4 !important;
          --vscode-titleBar-activeBackground: #EFE7D4 !important;
          --vscode-editor-background: #FBF6E8 !important;
          --vscode-panel-background: #F7F1E1 !important;
          --ag-prism-winbar-bg: #EFE7D4 !important;
          --ag-prism-winbar-fg: #353028 !important;
          --card: #FCF8EC !important;
          --color-card: #FCF8EC !important;
          --card-foreground: #353028 !important;
          --popover: #FCF8EC !important;
          --popover-foreground: #353028 !important;
          --glass: #FCF8EC !important;
          --glass-highlight: rgba(255, 255, 255, 0.65) !important;
          --glass-shadow: 0 14px 34px -12px rgba(74, 62, 42, 0.16), 0 2px 8px -2px rgba(74, 62, 42, 0.10) !important;
          --ag-prism-bg-card: rgba(252, 248, 236, 0.96) !important;
          --ag-prism-bg-pill: rgba(53, 48, 40, 0.06) !important;
          --ag-cs-panel-bg: rgba(252, 248, 236, 0.97) !important;
          --ag-cs-popover-bg: rgba(252, 248, 236, 0.98) !important;
          --ag-cs-pill-bg: rgba(239, 231, 212, 0.94) !important;
          --ag-cs-menu-bg: rgba(252, 248, 236, 0.96) !important;
          --ag-cs-menu-bg-l: rgba(252, 248, 236, 0.97) !important;
          --_fl: linear-gradient(176deg, rgba(255, 255, 255, 0.72), rgba(247, 241, 225, 0.85)) !important;
          --ag-cs-bubble: rgba(53, 48, 40, 0.05) !important;
          --_cg: rgba(252, 248, 236, 0.96) !important;
          --_sh: linear-gradient(176deg, rgba(255, 255, 255, 0.72), rgba(247, 241, 225, 0.85)) !important;
          --_tb: rgba(53, 48, 40, 0.04) !important;
          --_td: rgba(53, 48, 40, 0.10) !important;
          --_pd: rgba(53, 48, 40, 0.13) !important;
          --_tw: rgba(92, 123, 34, 0.07) !important;
          --_bs: inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
          --_cx: 0 1px 3px rgba(74, 62, 42, 0.08), 0 10px 26px -6px rgba(74, 62, 42, 0.12) !important;
          --ag-cs-tonal-0: #F7F1E1 !important;
          --ag-cs-tonal-1: #EFE7D4 !important;
          --ag-cs-tonal-2: #FCF8EC !important;
          --ag-cs-tonal-3: #E7DEC7 !important;
          --ag-cs-tonal-4: #EFE7D4 !important;
          --ag-cs-menu-sheen: none !important;
          --ag-cs-hover-wash: rgba(53, 48, 40, 0.06) !important;
          --ag-cs-specular: rgba(255, 255, 255, 0.65) !important;
          --ag-prism-va-prism-fill: linear-gradient(180deg, #FCF8EC 0%, #F4EDDA 100%) !important;
          --ag-prism-border-default: rgba(74, 67, 56, 0.16) !important;
          --ag-prism-border-strong: rgba(74, 67, 56, 0.28) !important;
          --ag-cs-border-1: rgba(74, 67, 56, 0.14) !important;
          --ag-cs-border-2: rgba(74, 67, 56, 0.22) !important;
          --ag-prism-shadow-surface: 0 10px 26px rgba(74, 62, 42, 0.14) !important;
          --onyx-frame: #EFE7D4 !important;
          --onyx-well: #FCF8EC !important;
          --onyx-raised: #FCF8EC !important;
          --onyx-selected: #E9E0C8 !important;
          --onyx-key: #E7DEC7 !important;
          --foreground: #353028 !important;
          --color-foreground: #353028 !important;
          --ag-prism-text-primary: #353028 !important;
          --secondary: #EAE1CC !important;
          --color-secondary: #EAE1CC !important;
          --secondary-foreground: #4A4338 !important;
          --color-secondary-foreground: #4A4338 !important;
          --muted: rgba(53, 48, 40, 0.05) !important;
          --color-muted: #EFE7D4 !important;
          --muted-foreground: #6E6557 !important;
          --color-muted-foreground: #6E6557 !important;
          --ag-prism-text-muted: #6E6557 !important;
          --ag-prism-text-placeholder: #8C8272 !important;
          --placeholder: #8C8272 !important;
          --color-placeholder: #8C8272 !important;
          --border: rgba(74, 67, 56, 0.14) !important;
          --color-border: rgba(74, 67, 56, 0.14) !important;
          --card-border: rgba(74, 67, 56, 0.12) !important;
          --card-edge: rgba(74, 67, 56, 0.12) !important;
          --glass-border: rgba(74, 67, 56, 0.14) !important;
          --primary: ${accent} !important;
          --color-primary: ${accent} !important;
          --primary-foreground: #FCF9F0 !important;
          --color-primary-foreground: #FCF9F0 !important;
          --ag-prism-accent: ${accent} !important;
          --ag-ns-cta-bg: ${accent} !important;
          --ag-ns-cta-fg: #FCF9F0 !important;
          --vscode-button-background: ${accent} !important;
          --link: #5D752A !important;
          --code-foreground: #8C631E !important;
          --color-code: #8C631E !important;
          --editor-code-block-background: #EFE8D4 !important;
          --vscode-editorGutter-background: #F4EDDA !important;
          --syntax-default-fg: #353028 !important;
          --syntax-comment: #7A7264 !important;
          --syntax-punctuation: #6E6557 !important;
          --syntax-property: #9E3B33 !important;
          --syntax-deleted: #B83B32 !important;
          --syntax-inserted: #4C6B18 !important;
          --syntax-tag: #9E3B33 !important;
          --syntax-constant: #A0522D !important;
          --syntax-number: #7A4B94 !important;
          --syntax-string: #4C6B18 !important;
          --syntax-attr-name: #5C7B22 !important;
          --syntax-builtin: #3A6B62 !important;
          --syntax-operator: #7D5C2B !important;
          --syntax-variable: #A46218 !important;
          --syntax-attr-value: #24637D !important;
          --syntax-keyword: #24637D !important;
          --syntax-function: #9E3B56 !important;
          --syntax-class-name: #9E3B56 !important;
          --syntax-regex: #A46218 !important;
        }
        html:not(#_):not(#_):not(#_) > body { background-color: #F7F1E1 !important; color: #353028 !important; }
        html:not(#_):not(#_):not(#_) :is(.md-code-surface, pre:not([data-ag-cs-rich-pre="1"]), pre > div:is(.border, .bg-muted), pre[class*="language-"]) {
          background: #EFE7D4 !important;
          background-color: #EFE7D4 !important;
          border-color: rgba(74, 67, 56, 0.16) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 2px 6px rgba(74, 62, 42, 0.06) !important;
          color: #353028 !important;
          text-shadow: none !important;
        }
        html:not(#_):not(#_):not(#_) :is(.md-code-surface > div.border-b:first-child, pre > div > [data-ag-cs-code-sticky="1"], pre > div > div.border-b:first-child) {
          background: #E6DEC8 !important;
          background-color: #E6DEC8 !important;
          border-bottom-color: rgba(74, 67, 56, 0.14) !important;
          color: #4A4338 !important;
        }
        html:not(#_):not(#_):not(#_) :is(.code-block, .code-block .line-content, pre code, pre[class*="language-"], code[class*="language-"]) {
          background: transparent !important;
          text-shadow: none !important;
          color: var(--syntax-default-fg, #353028) !important;
        }
        html:not(#_):not(#_):not(#_) :is([data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="artifact-view"], .prose, .markdown-body) :not(pre) > code {
          background: rgba(53, 48, 40, 0.08) !important;
          box-shadow: inset 0 0 0 1px rgba(74, 67, 56, 0.12) !important;
          color: #7D5516 !important;
          text-shadow: none !important;
        }
        html:not(#_):not(#_):not(#_) [data-testid="model-selector-panel"] :is([role="menuitem"], [data-ces-orch-row="1"])[data-ces-model-selected="true"] {
          background: rgba(92, 123, 34, 0.12) !important;
          color: #353028 !important;
          box-shadow: inset 0 0 0 1px rgba(92, 123, 34, 0.28) !important;
        }
        html:not(#_):not(#_):not(#_) [data-testid="model-selector-panel"] :is(.agy-overlay-item, [role="menuitem"]) .rounded-full:not(:empty):not([role="switch"]):not([role="switch"] .rounded-full) {
          background: rgba(92, 123, 34, 0.12) !important;
          border-color: rgba(92, 123, 34, 0.26) !important;
          color: #4C6B18 !important;
        }
        html:not(#_):not(#_):not(#_) :is(.agy-overlay-item, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [data-testid="slash-command-menu"] [role="option"], .agy-fastpick [role="option"]):not(.ag-scene-pill):is(:hover, [data-highlighted], [data-selected="true"], [aria-selected="true"]) {
          background: rgba(53, 48, 40, 0.08) !important;
          color: #353028 !important;
          box-shadow: inset 0 0 0 1px rgba(74, 67, 56, 0.16) !important;
        }
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"],
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"])[data-ag-cs-overview-shell="1"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"]).animate-overview-panel,
        html[data-ag-cs-style] [data-testid="step-plan"],
        html[data-ag-cs-style] [data-testid="step-plan"][data-ag-sp-running="1"],
        html[data-ag-cs-style][data-ag-cs-composer="on"] .surface-composer-card,
        html[data-ag-cs-style] [data-ag-cs-prism-box="1"] {
          background: rgba(252, 248, 236, 0.94) !important;
          background-image: linear-gradient(176deg, rgba(255, 255, 255, 0.72), rgba(247, 241, 225, 0.85)) !important;
          border-color: rgba(74, 67, 56, 0.16) !important;
          color: #353028 !important;
          box-shadow: 0 10px 26px rgba(74, 62, 42, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.75) !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"])[data-ag-cs-overview-shell="1"]::before,
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"]).animate-overview-panel::before,
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::before {
          background-color: rgba(252, 248, 236, 0.97) !important;
          background-image: none !important;
        }
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::after,
        html[data-ag-cs-style] [data-testid="step-plan"][data-ag-sp-running="1"]::after {
          background: none !important;
          background-color: transparent !important;
          background-image: none !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) [data-testid="user-message-bubble"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) .agy-user-bubble {
          background: #EFE7D4 !important;
          background-color: #EFE7D4 !important;
          background-image: linear-gradient(176deg, rgba(255, 255, 255, 0.55), rgba(239, 231, 212, 0.85)) !important;
          border-color: rgba(74, 67, 56, 0.16) !important;
          color: #353028 !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) .agy-user-bubble::before,
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) [data-testid="user-message-bubble"]::before {
          background-image: none !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"] {
          background-color: rgba(53, 48, 40, 0.08) !important;
          background-image: none !important;
          color: #353028 !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] .agy-composer-footer > div:nth-child(1) > button[aria-haspopup="menu"] {
          background: rgba(244, 237, 218, 0.94) !important;
          border-color: rgba(74, 67, 56, 0.16) !important;
          color: #353028 !important;
          box-shadow: 0 1px 2px rgba(74, 62, 42, 0.06) !important;
        }
        html[data-ag-cs-style] kbd,
        html[data-ag-cs-style] .agy-shortcut-keycap {
          background: #E7DEC7 !important;
          color: #5C5346 !important;
          border-color: rgba(74, 67, 56, 0.16) !important;
        }
        html #ag-prism-pulse-bar {
          --ch: #353028 !important;
          --mu: #6E6557 !important;
          --f: #28231D !important;
          --pv-tint: ${accent} !important;
        }
      `
      : `
        /* 原皮 · 夜间模式：温和战地深橄榄炭黑（#171B19） + 荧光柠檬绿点缀（覆盖 Prism 浅色预设干扰） */
        html,
        html:not(#_):not(#_):not(#_),
        html:not(#_):not(#_):not(#_) > body,
        html[data-ag-cs-style][data-ag-cs-palette],
        html[data-ag-cs-style][data-ag-cs-palette][data-ag-cs-theme="light"],
        html[data-ag-cs-style]:is([data-ag-cs-palette="obsidian"], [data-ag-cs-palette="warm"]):not([data-ag-cs-light-preset="alabaster"])[data-ag-cs-theme="light"],
        html[data-ag-cs-style]:is([data-ag-cs-palette="obsidian"], [data-ag-cs-palette="warm"])[data-ag-cs-light-preset="alabaster"][data-ag-cs-theme="light"],
        html[data-ag-prism-native-skin="1"],
        body {
          color-scheme: dark !important;
          --background: #171B19 !important;
          --color-background: #171B19 !important;
          --content: #171B19 !important;
          --body-background: #171B19 !important;
          --_cv: #171B19 !important;
          --_cw: #1B211E !important;
          --shell: #121513 !important;
          --shell-canvas: #121513 !important;
          --sidebar: #121513 !important;
          --sidebar-foreground: #E5E8E2 !important;
          --ag-cs-sidebar: #121513 !important;
          --vscode-sideBar-background: #121513 !important;
          --vscode-titleBar-activeBackground: #121513 !important;
          --vscode-editor-background: #181D1A !important;
          --vscode-editorGutter-background: #151A17 !important;
          --vscode-panel-background: #171B19 !important;
          --editor-code-block-background: #1B211E !important;
          --ag-prism-winbar-bg: #121513 !important;
          --ag-prism-winbar-fg: #D7DCD3 !important;
          --card: #202522 !important;
          --color-card: #202522 !important;
          --card-foreground: #E5E8E2 !important;
          --popover: #202522 !important;
          --popover-foreground: #E5E8E2 !important;
          --glass: #202522 !important;
          --ag-prism-bg-card: rgba(30, 35, 32, 0.94) !important;
          --ag-prism-bg-pill: rgba(255, 255, 255, 0.06) !important;
          --ag-cs-panel-bg: rgba(28, 33, 30, 0.95) !important;
          --ag-cs-popover-bg: rgba(28, 33, 30, 0.96) !important;
          --ag-cs-pill-bg: rgba(34, 40, 37, 0.92) !important;
          --ag-cs-menu-bg: rgba(26, 31, 28, 0.95) !important;
          --ag-cs-menu-bg-l: rgba(26, 31, 28, 0.96) !important;
          --ag-cs-bubble: rgba(255, 255, 255, 0.05) !important;
          --ag-cs-hover-wash: rgba(155, 196, 77, 0.12) !important;
          --ag-cs-run-wash: linear-gradient(90deg, rgba(155, 196, 77, 0.16), rgba(155, 196, 77, 0.04)) !important;
          --_cg: rgba(30, 35, 32, 0.95) !important;
          --_sh: linear-gradient(176deg, rgba(155, 196, 77, 0.05), rgba(18, 21, 19, 0.45)) !important;
          --_fl: none !important;
          --_k0: rgba(28, 33, 30, 0.94) !important;
          --_kb: rgba(155, 196, 77, 0.18) !important;
          --_tb: rgba(255, 255, 255, 0.038) !important;
          --_td: rgba(255, 255, 255, 0.095) !important;
          --_pd: rgba(229, 232, 226, 0.12) !important;
          --_tw: rgba(155, 196, 77, 0.08) !important;
          --_bs: inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
          --_cx: 0 1px 2px rgba(0, 0, 0, 0.45), 0 10px 28px -6px rgba(0, 0, 0, 0.55) !important;
          --_sp: 0 12px 28px rgba(0, 0, 0, 0.45) !important;
          --_s8: rgba(229, 232, 226, 0.18) !important;
          --_s9: rgba(229, 232, 226, 0.32) !important;
          --ag-cs-border-1: rgba(155, 196, 77, 0.16) !important;
          --ag-cs-border-2: rgba(155, 196, 77, 0.24) !important;
          --ag-prism-border-default: rgba(155, 196, 77, 0.18) !important;
          --ag-prism-border-strong: rgba(155, 196, 77, 0.30) !important;
          --ag-cs-tonal-0: #171B19 !important;
          --ag-cs-tonal-1: #1C211E !important;
          --ag-cs-tonal-2: #222824 !important;
          --ag-cs-tonal-3: #2A312D !important;
          --ag-cs-tonal-4: #313934 !important;
          --onyx-frame: #121513 !important;
          --onyx-well: #1D221F !important;
          --onyx-raised: #222824 !important;
          --onyx-key: #2C352E !important;
          --_k2: #2C352E !important;
          --ag-cs-dlg-bg: #171B19 !important;
          --ag-cs-dlg-nav-bg: #121513 !important;
          --ag-cs-dlg-nav-hov: rgba(155, 196, 77, 0.10) !important;
          --ag-cs-dlg-nav-act: rgba(155, 196, 77, 0.20) !important;
          --ag-ns-nav-bg: rgba(155, 196, 77, 0.20) !important;
          --ag-ns-nav-fg: #F2F6EE !important;
          --sidebar-secondary: rgba(155, 196, 77, 0.20) !important;
          --color-sidebar-secondary: rgba(155, 196, 77, 0.20) !important;
          --sidebar-muted: rgba(255, 255, 255, 0.05) !important;
          --color-sidebar-muted: rgba(255, 255, 255, 0.05) !important;
          --foreground: #E5E8E2 !important;
          --color-foreground: #E5E8E2 !important;
          --ag-prism-text-primary: #E5E8E2 !important;
          --secondary: #262E29 !important;
          --color-secondary: #262E29 !important;
          --secondary-foreground: #E2E7DF !important;
          --color-secondary-foreground: #E2E7DF !important;
          --muted: rgba(255, 255, 255, 0.05) !important;
          --color-muted: #1D221F !important;
          --muted-foreground: #9AA398 !important;
          --color-muted-foreground: #9AA398 !important;
          --ag-prism-text-muted: #9AA398 !important;
          --ag-prism-text-placeholder: #737E72 !important;
          --placeholder: #737E72 !important;
          --color-placeholder: #737E72 !important;
          --border: rgba(155, 196, 77, 0.16) !important;
          --color-border: rgba(155, 196, 77, 0.16) !important;
          --card-border: rgba(229, 232, 226, 0.11) !important;
          --primary: ${accent} !important;
          --color-primary: ${accent} !important;
          --primary-foreground: #141815 !important;
          --color-primary-foreground: #141815 !important;
          --ag-prism-accent: ${accent} !important;
          --ag-ns-cta-bg: ${accent} !important;
          --ag-ns-cta-fg: #141815 !important;
          --vscode-button-background: ${accent} !important;
          --link: #94B8B0 !important;
          --code-foreground: #E5C07B !important;
          --color-code: #E5C07B !important;
          --syntax-default-fg: #E5E8E2 !important;
          --syntax-comment: #7D897D !important;
          --syntax-punctuation: #B2BDB0 !important;
          --syntax-property: #E07D6B !important;
          --syntax-deleted: #E07268 !important;
          --syntax-inserted: #9BC44D !important;
          --syntax-tag: #E07D6B !important;
          --syntax-constant: #D8A064 !important;
          --syntax-number: #C5A3F2 !important;
          --syntax-string: #A8CF67 !important;
          --syntax-attr-name: #B8DA78 !important;
          --syntax-builtin: #94B8B0 !important;
          --syntax-operator: #D6CC9E !important;
          --syntax-variable: #E5C07B !important;
          --syntax-attr-value: #89B4E8 !important;
          --syntax-keyword: #89B4E8 !important;
          --syntax-function: #E5C07B !important;
          --syntax-class-name: #E5C07B !important;
          --syntax-regex: #D8A064 !important;
        }
        html:not(#_):not(#_):not(#_) > body { background-color: #171B19 !important; color: #E5E8E2 !important; }
        html:not(#_):not(#_):not(#_) :is(.md-code-surface, pre:not([data-ag-cs-rich-pre="1"]), pre > div:is(.border, .bg-muted), pre[class*="language-"]) {
          background: #1B211E !important;
          background-color: #1B211E !important;
          border-color: rgba(155, 196, 77, 0.20) !important;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04), 0 4px 12px rgba(0, 0, 0, 0.26) !important;
          color: #E5E8E2 !important;
          text-shadow: none !important;
        }
        html:not(#_):not(#_):not(#_) :is(.md-code-surface > div.border-b:first-child, pre > div > [data-ag-cs-code-sticky="1"], pre > div > div.border-b:first-child) {
          background: #232A26 !important;
          background-color: #232A26 !important;
          border-bottom-color: rgba(155, 196, 77, 0.16) !important;
          color: #B8C2B5 !important;
        }
        html:not(#_):not(#_):not(#_) :is(.code-block, .code-block .line-content, pre code, pre[class*="language-"], code[class*="language-"]) {
          background: transparent !important;
          text-shadow: none !important;
          color: var(--syntax-default-fg, #E5E8E2) !important;
        }
        html:not(#_):not(#_):not(#_) :is([data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="artifact-view"], .prose, .markdown-body) :not(pre) > code {
          background: rgba(155, 196, 77, 0.11) !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.18) !important;
          color: #E5C07B !important;
          text-shadow: none !important;
        }
        html:not(#_):not(#_):not(#_) :is([data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="artifact-view"], .prose, .markdown-body) blockquote {
          background-image: linear-gradient(90deg, rgba(155, 196, 77, 0.09) 0%, rgba(255, 255, 255, 0.03) 76%, transparent 98%) !important;
          color: #D2DACF !important;
        }
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"],
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"])[data-ag-cs-overview-shell="1"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"]).animate-overview-panel,
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"],
        html[data-ag-cs-style] [data-testid="step-plan"],
        html[data-ag-cs-style] [data-testid="step-plan"][data-ag-sp-running="1"],
        html[data-ag-cs-style][data-ag-cs-composer="on"] .surface-composer-card,
        html[data-ag-cs-style] [data-ag-cs-prism-box="1"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"]).agy-overlay:not([data-hover-card-popup]),
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"])[role="menu"] {
          background: rgba(26, 31, 28, 0.95) !important;
          background-image: linear-gradient(176deg, rgba(155, 196, 77, 0.045), rgba(20, 24, 21, 0.35)) !important;
          border-color: rgba(155, 196, 77, 0.22) !important;
          color: #E5E8E2 !important;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55) !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"])[data-ag-cs-overview-shell="1"]::before,
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not([data-ag-cs-palette="host"]) :not([data-ag-ext-plugin="1"]).animate-overview-panel::before,
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::before,
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::before {
          background-color: rgba(24, 29, 26, 0.96) !important;
          background-image: none !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::after,
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"][data-ag-overview-running="1"]::after,
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-testid="step-plan"][data-ag-sp-running="1"]::after,
        html[data-ag-cs-style] [data-testid="step-plan"][data-ag-sp-running="1"]::after {
          background: none !important;
          background-color: transparent !important;
          background-image: none !important;
        }
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"] *,
        html[data-ag-cs-style] .animate-overview-panel *,
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-ag-cs-overview-shell="1"] *,
        html[data-ag-cs-style][data-ag-cs-theme="light"] .animate-overview-panel * {
          color: #E5E8E2 !important;
        }
        html[data-ag-cs-style] [data-ag-cs-overview-shell="1"] .opacity-50,
        html[data-ag-cs-style] .animate-overview-panel .opacity-50,
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-ag-cs-overview-shell="1"] .opacity-50,
        html[data-ag-cs-style][data-ag-cs-theme="light"] .animate-overview-panel .opacity-50 {
          color: #B2BDB0 !important;
          opacity: 0.88 !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) [data-testid="user-message-bubble"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) .agy-user-bubble {
          background: #242B27 !important;
          background-color: #242B27 !important;
          background-image: linear-gradient(176deg, rgba(155, 196, 77, 0.08), rgba(20, 24, 21, 0.5)) !important;
          border-color: rgba(155, 196, 77, 0.24) !important;
          color: #E5E8E2 !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) .agy-user-bubble::before,
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) [data-testid="user-message-bubble"]::before {
          background-image: none !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"],
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) :is([data-testid="conversation-row-sidebar"], .agy-sidebar-row)[data-selected="true"][data-ag-cs-row-running="1"] {
          background: rgba(155, 196, 77, 0.14) !important;
          background-color: rgba(155, 196, 77, 0.14) !important;
          background-image: linear-gradient(90deg, rgba(155, 196, 77, 0.18), rgba(155, 196, 77, 0.04)) !important;
          color: #E5E8E2 !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.28) !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] .agy-composer-footer > div:nth-child(1) > button[aria-haspopup="menu"],
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-testid="add-context-button"],
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-testid="model-selector-trigger"] {
          background: rgba(34, 41, 37, 0.94) !important;
          border-color: rgba(155, 196, 77, 0.24) !important;
          color: #E5E8E2 !important;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35) !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-testid="input-cancel-button"],
        html[data-ag-cs-style][data-ag-cs-theme="light"] [data-testid="send-button"],
        html[data-ag-cs-style][data-ag-cs-theme="light"] .agy-send-button {
          background: ${accent} !important;
          color: #141815 !important;
        }
        html[data-ag-cs-style][data-ag-cs-theme="light"] .proceed-button {
          background: #222824 !important;
          border-color: rgba(155, 196, 77, 0.28) !important;
          color: #E5E8E2 !important;
        }
        html:not(#_):not(#_):not(#_) [data-testid="model-selector-panel"] :is([role="menuitem"], [data-ces-orch-row="1"])[data-ces-model-selected="true"] {
          background: rgba(155, 196, 77, 0.16) !important;
          color: #F2F6EE !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.34) !important;
        }
        html:not(#_):not(#_):not(#_) [data-testid="model-selector-panel"] :is(.agy-overlay-item, [role="menuitem"]) .rounded-full:not(:empty):not([role="switch"]):not([role="switch"] .rounded-full) {
          background: rgba(155, 196, 77, 0.16) !important;
          border-color: rgba(155, 196, 77, 0.34) !important;
          color: #B8DF6E !important;
        }
        html:not(#_):not(#_):not(#_) :is(.agy-overlay-item, [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [data-testid="slash-command-menu"] [role="option"], .agy-fastpick [role="option"]):not(.ag-scene-pill):is(:hover, [data-highlighted], [data-selected="true"], [aria-selected="true"]) {
          background: rgba(155, 196, 77, 0.13) !important;
          color: #F2F6EE !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.22) !important;
        }
        html:not(#_):not(#_) kbd,
        html:not(#_):not(#_) .agy-shortcut-keycap,
        html[data-ag-cs-style]:not(#_):not(#_) kbd,
        html[data-ag-cs-style]:not(#_):not(#_) .agy-shortcut-keycap {
          background: #242B27 !important;
          background-color: #242B27 !important;
          color: #DCE3D9 !important;
          border: 1px solid rgba(155, 196, 77, 0.28) !important;
        }
        html:not(#_):not(#_) div[role="dialog"].settings-modal-container,
        html[data-ag-cs-style]:not(#_):not(#_) div[role="dialog"][data-ag-cs-settings-dlg="1"] {
          background: #171B19 !important;
          background-color: #171B19 !important;
          color: #E5E8E2 !important;
          border-color: rgba(155, 196, 77, 0.22) !important;
        }
        html:not(#_):not(#_) [data-testid="settings-sidebar"] {
          background: #121513 !important;
          background-color: #121513 !important;
          border-color: rgba(155, 196, 77, 0.16) !important;
        }
        html:not(#_):not(#_) [data-testid="settings-sidebar"] :is(button, a, [data-testid^="settings-nav-item-"]):is([aria-current="page"], [aria-selected="true"], [data-ag-cs-nav-active="1"]),
        html[data-ag-cs-style][data-ag-cs-theme="light"]:not(#_):not(#_) div[role="dialog"][data-ag-cs-settings-dlg="1"] [data-ag-cs-settings-nav="1"] [data-ag-cs-nav-active="1"] {
          background: rgba(155, 196, 77, 0.20) !important;
          background-color: rgba(155, 196, 77, 0.20) !important;
          color: #F2F6EE !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.30) !important;
        }
        html:not(#_):not(#_) [data-slot="toggle-group"] > button[data-pressed],
        html[data-ag-cs-style]:not(#_):not(#_) [data-slot="toggle-group"] > button[data-pressed],
        html[data-ag-cs-style]:not(#_):not(#_) #ag-cs-settings-sec [role="group"]:not([data-ui-kind="switch"]) > button[data-pressed] {
          background: #2C352E !important;
          background-color: #2C352E !important;
          color: #F2F6EE !important;
          box-shadow: inset 0 0 0 1px rgba(155, 196, 77, 0.32) !important;
        }
        html #ag-prism-pulse-bar {
          --ch: #DCE2D8 !important;
          --mu: #9AA398 !important;
          --f: #F0F3ED !important;
          --pv-tint: ${accent} !important;
        }
      `;

    const glassCss = prefs.showGlass
      ? `
        form:focus-within,
        [class*="composer"]:focus-within {
          box-shadow: 0 0 0 1px ${cfg.accentSoft}, 0 8px 24px ${cfg.accentGlow} !important;
          transition: box-shadow 0.35s ease;
        }
        nav::before,
        aside::before {
          content: '';
          position: absolute;
          left: 3px;
          top: 56px;
          bottom: 56px;
          width: 4px;
          pointer-events: none;
          opacity: 0.24;
          background-image: repeating-linear-gradient(
            to bottom,
            ${accent} 0px,
            ${accent} 6px,
            transparent 6px,
            transparent 16px
          );
          border-radius: 2px;
        }
      `
      : '';

    const panelBg = isLight ? 'rgba(252, 248, 236, 0.97)' : 'rgba(24, 28, 26, 0.96)';
    const uiFg = isLight ? '#353028' : '#E5E8E2';
    const uiMuted = isLight ? '#6E6557' : '#9AA398';
    const segBg = isLight ? 'rgba(53, 48, 40, 0.07)' : 'rgba(255, 255, 255, 0.07)';
    const activeBtnFg = isLight ? '#FCF9F0' : '#141815';

    const uiFontStack = resolveUiFontStack();
    const fontCss = uiFontStack
      ? `
        html, body, :root {
          --font-sans: ${uiFontStack} !important;
          --ag-scene-ui-font: ${uiFontStack};
        }
        body, button, input, textarea, select, [contenteditable="true"], .agy-user-bubble, .prose {
          font-family: ${uiFontStack};
        }
        code, code *, pre, pre *, kbd, samp, .monaco-editor, .monaco-editor *, .cm-editor, .cm-editor *, [class*="font-mono"], #ag-scene-hud-text {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
        }
      `
      : '';

    const iconInk = isLight ? '#352D27' : '#F2F6EE';
    const iconInner = isLight ? '#352D27' : '#161B17';
    const iconFill1 =
      prefs.skin === 'default'
        ? '#86B640'
        : prefs.skin === 'betsushi'
        ? '#F4AEA0'
        : '#BEE378';
    const iconFill2 =
      prefs.skin === 'default'
        ? '#E2AC46'
        : prefs.skin === 'betsushi'
        ? '#C7E084'
        : '#FCE084';

    const iconCss = `
      html {
        --scene-icon-ink: ${iconInk};
        --scene-icon-inner: ${iconInner};
        --scene-icon-fill1: ${iconFill1};
        --scene-icon-fill2: ${iconFill2};
      }
      html.ag-scene-icons-on:not(#_):not(#_) svg[data-ag-scene-orig-svg] {
        display: none !important;
      }
      html:not(.ag-scene-icons-on):not(#_):not(#_) svg.ag-scene-duo-icon {
        display: none !important;
      }
      html.ag-scene-icons-on:not(#_):not(#_) svg.ag-scene-duo-icon {
        display: inline-block !important;
        visibility: visible !important;
        opacity: 1 !important;
        vertical-align: middle;
        flex-shrink: 0;
        pointer-events: none;
        transition: transform 0.16s ease;
      }
      [data-testid="plugin-sidebar-item-icon"] img {
        border-radius: 4px !important;
        object-fit: cover !important;
      }
      [data-testid="input-cancel-button"],
      [data-testid="send-button"],
      .agy-send-button {
        --scene-icon-ink: ${activeBtnFg};
        --scene-icon-inner: ${activeBtnFg};
        --scene-icon-fill1: rgba(255, 255, 255, 0.28);
        --scene-icon-fill2: ${isLight ? 'rgba(255, 255, 255, 0.30)' : 'rgba(20, 24, 21, 0.24)'};
      }
      button:hover svg.ag-scene-duo-icon,
      [role="button"]:hover svg.ag-scene-duo-icon {
        transform: scale(1.06);
      }
    `;

    const cssText = `
      ${themeOverrideCss}
      ${fontCss}
      ${iconCss}
      #${LAYER_ID} {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 45;
        font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
        --scene-accent: ${accent};
        --scene-accent-soft: ${cfg.accentSoft};
      }
      #${LAYER_ID} * { box-sizing: border-box; }

      .ag-scene-hud {
        position: absolute;
        inset: 46px 14px 14px 262px;
        pointer-events: none;
        opacity: ${hideAmbience ? '0' : '1'};
        transition: opacity 0.35s ease;
      }
      .ag-scene-corner {
        position: absolute;
        width: 16px;
        height: 16px;
        border-color: var(--scene-accent);
        opacity: 0.44;
      }
      .ag-scene-corner.tl { top: 0; left: 0; border-top: 2px solid; border-left: 2px solid; border-radius: 3px 0 0 0; }
      .ag-scene-corner.tr { top: 0; right: 0; border-top: 2px solid; border-right: 2px solid; border-radius: 0 3px 0 0; }
      .ag-scene-corner.bl { bottom: 0; left: 0; border-bottom: 2px solid; border-left: 2px solid; border-radius: 0 0 0 3px; }
      .ag-scene-corner.br { bottom: 0; right: 0; border-bottom: 2px solid; border-right: 2px solid; border-radius: 0 0 3px 0; }

      .ag-scene-hud-label {
        position: absolute;
        top: 6px;
        left: 24px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 10px;
        letter-spacing: 1.4px;
        color: var(--scene-accent);
        opacity: 0.58;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ag-scene-rec-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--scene-accent);
        animation: agSceneBreathe 4.5s ease-in-out infinite;
      }

      #ag-scene-particles {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        opacity: ${hideAmbience ? '0' : '0.60'};
        transition: opacity 0.35s ease;
      }

      .ag-scene-flash {
        position: fixed;
        inset: 0;
        background: #fff;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.12s ease-out;
        z-index: 9999;
      }
      .ag-scene-flash.active { opacity: 0.16; }

      /* 输入框顶边的小伙伴：官方 Q版稀音小人 + 摄影小车 */
      .ag-scene-companion {
        position: fixed;
        pointer-events: auto;
        display: ${prefs.companionMode !== 'off' && !isOverlayView ? 'flex' : 'none'};
        flex-direction: column;
        align-items: center;
        user-select: none;
        cursor: pointer;
        z-index: 55;
        transform-origin: bottom center;
      }
      .ag-scene-companion-sprites {
        display: flex;
        align-items: flex-end;
        gap: 2px;
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.20));
        transition: transform 0.2s ease;
      }
      .ag-scene-companion:hover .ag-scene-companion-sprites {
        transform: translateY(-2px);
      }
      .ag-scene-companion.hopping .ag-scene-companion-sprites {
        animation: agSceneHop 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ag-scene-companion img.chibi-char {
        height: 68px;
        width: auto;
        object-fit: contain;
        transition: transform 0.25s ease;
      }
      .ag-scene-companion.dozing img.chibi-char {
        transform: rotate(-6deg) translateY(3px);
      }
      .ag-scene-companion img.chibi-rover {
        height: 40px;
        width: auto;
        object-fit: contain;
        transition: transform 0.25s ease;
      }
      .ag-scene-zzz {
        position: absolute;
        top: -12px;
        right: 8px;
        font-size: 11px;
        font-weight: 700;
        color: var(--scene-accent);
        opacity: 0;
        pointer-events: none;
      }
      .ag-scene-companion.dozing .ag-scene-zzz {
        animation: agSceneZzz 2.6s ease-in-out infinite;
      }

      /* 对话气泡（跟随小伙伴上方） */
      .ag-scene-speech {
        position: absolute;
        bottom: calc(100% + 6px);
        left: 50%;
        transform: translateX(-50%) translateY(6px) scale(0.97);
        width: max-content;
        max-width: 250px;
        padding: 8px 12px;
        border-radius: 12px;
        background: ${panelBg};
        color: ${uiFg};
        border: 1px solid var(--scene-accent-soft);
        backdrop-filter: blur(10px);
        font-size: 12px;
        line-height: 1.48;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18);
        opacity: 0;
        transition: opacity 0.25s ease, transform 0.25s ease;
        pointer-events: none;
        white-space: normal;
        text-align: center;
      }
      .ag-scene-speech.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0) scale(1);
      }

      /* 大稀音发饰/头侧工作悄悄话气泡 */
      .ag-scene-head-whisper {
        position: fixed;
        pointer-events: auto;
        cursor: pointer;
        max-width: 248px;
        padding: 9px 13px;
        border-radius: 15px 15px 15px 5px;
        background: ${panelBg};
        color: ${uiFg};
        border: 1px solid var(--scene-accent-soft);
        backdrop-filter: blur(12px);
        font-size: 12px;
        line-height: 1.5;
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.06) inset;
        opacity: 0;
        transform: translateY(7px) scale(0.96);
        transition: opacity 0.3s ease, transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), left 0.25s ease, top 0.25s ease;
        z-index: 54;
        display: none;
        align-items: flex-start;
        gap: 6px;
      }
      .ag-scene-head-whisper.easter-egg {
        border-color: rgba(235, 184, 72, 0.72);
        box-shadow: 0 10px 28px rgba(235, 184, 72, 0.24), 0 0 0 1px rgba(235, 184, 72, 0.28) inset;
      }
      .ag-scene-head-whisper.easter-egg .ag-scene-head-whisper-spark {
        color: #EBB848;
      }
      .ag-scene-head-whisper.visible {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
      .ag-scene-head-whisper-spark {
        color: var(--scene-accent);
        font-size: 12px;
        line-height: 1.4;
        flex-shrink: 0;
      }
      .ag-scene-mini-btn {
        border: 1px solid var(--scene-accent-soft);
        background: var(--scene-accent-glow);
        color: var(--scene-accent);
        border-radius: 999px;
        padding: 1px 7px;
        font-size: 10px;
        cursor: pointer;
        margin-left: 6px;
        transition: opacity 0.15s ease, transform 0.15s ease;
      }
      .ag-scene-mini-btn:hover { opacity: 0.9; transform: translateY(-1px); }

      /* 左下控制胶囊 + 图3圆形头像徽章 */
      .ag-scene-dock-wrap {
        position: fixed;
        left: 274px;
        bottom: 18px;
        pointer-events: auto;
        display: ${!isOverlayView ? 'flex' : 'none'};
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        z-index: 9990;
      }
      .ag-scene-pill {
        display: ${prefs.showDockPill === false ? 'none' : 'flex'};
        align-items: center;
        gap: 7px;
        height: 34px;
        padding: 0 11px 0 4px;
        border-radius: 999px;
        background: ${panelBg};
        color: ${uiFg};
        border: 1px solid var(--scene-accent-soft);
        backdrop-filter: blur(10px);
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
        font-size: 11px;
        cursor: pointer;
        transition: border-color 0.2s ease, transform 0.2s ease;
      }
      .ag-scene-pill:hover {
        border-color: var(--scene-accent);
        transform: translateY(-1px);
      }
      .ag-scene-pill-avatar {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        object-fit: cover;
        border: 1.5px solid var(--scene-accent);
      }

      /* 图3：咔嚓自拍拍立得纪念小卡（点击小人/小车拍照时从镜头弹出） */
      .ag-scene-snap-card {
        position: absolute;
        bottom: calc(100% + 46px);
        left: 50%;
        transform: translateX(-50%) translateY(12px) rotate(-4deg) scale(0.88);
        width: 114px;
        padding: 6px 6px 10px 6px;
        border-radius: 8px;
        background: #FAF7EE;
        box-shadow: 0 14px 32px rgba(0, 0, 0, 0.28), 0 0 0 1px rgba(0, 0, 0, 0.08);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.3s ease, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ag-scene-snap-card.visible {
        opacity: 1;
        transform: translateX(-50%) translateY(0) rotate(-3deg) scale(1);
      }
      .ag-scene-snap-card img {
        display: block;
        width: 100%;
        height: 102px;
        object-fit: cover;
        border-radius: 4px;
      }
      .ag-scene-snap-cap {
        margin-top: 5px;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        font-size: 9px;
        color: #463C32;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .ag-scene-panel {
        width: 268px;
        max-height: calc(100vh - 94px);
        overflow-y: auto;
        padding: 13px;
        border-radius: 13px;
        background: ${panelBg};
        color: ${uiFg};
        border: 1px solid var(--scene-accent-soft);
        backdrop-filter: blur(14px);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.24);
        display: ${prefs.panelOpen ? 'flex' : 'none'};
        flex-direction: column;
        gap: 9px;
        font-size: 12px;
      }
      .ag-scene-panel-title {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.5px;
        color: var(--scene-accent);
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .ag-scene-seg {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 4px;
        background: ${segBg};
        padding: 3px;
        border-radius: 8px;
      }
      .ag-scene-seg.cols3 { grid-template-columns: repeat(3, 1fr); }
      .ag-scene-seg button {
        border: none;
        background: transparent;
        color: ${uiMuted};
        padding: 5px 4px;
        border-radius: 6px;
        font-size: 11px;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .ag-scene-seg button.active {
        background: var(--scene-accent);
        color: ${activeBtnFg};
        font-weight: 600;
      }
      .ag-scene-apply-btn {
        border: none;
        background: var(--scene-accent);
        color: ${activeBtnFg};
        border-radius: 6px;
        padding: 4px 8px;
        font-size: 11px;
        cursor: pointer;
        flex-shrink: 0;
        font-weight: 600;
      }
      .ag-scene-toggle {
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: pointer;
        padding: 1px 0;
        color: ${uiFg};
      }
      .ag-scene-toggle input[type="checkbox"] {
        accent-color: var(--scene-accent);
        cursor: pointer;
      }
      .ag-scene-slider-row {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .ag-scene-slider-row input[type="range"] {
        width: 100%;
        accent-color: var(--scene-accent);
        cursor: pointer;
      }
      .ag-scene-panel > * {
        flex-shrink: 0;
      }
      .ag-scene-shots {
        border-top: 1px solid ${segBg};
        padding-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        max-height: 82px;
        overflow-y: auto;
      }
      .ag-scene-shot-item {
        flex-shrink: 0;
        font-size: 10px;
        line-height: 1.4;
        color: ${uiMuted};
        display: flex;
        justify-content: space-between;
        gap: 6px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      @keyframes agSceneBreathe {
        0%, 100% { opacity: 0.35; }
        50% { opacity: 1; }
      }
      @keyframes agSceneHop {
        0% { transform: translateY(0) scale(1); }
        40% { transform: translateY(-10px) scale(1.06); }
        100% { transform: translateY(0) scale(1); }
      }
      @keyframes agSceneZzz {
        0%, 100% { opacity: 0.1; transform: translateY(2px); }
        50% { opacity: 0.9; transform: translateY(-5px); }
      }
      @media (prefers-reduced-motion: reduce) {
        .ag-scene-rec-dot, .ag-scene-zzz { animation: none !important; }
      }
      ${glassCss}
    `;

    if (adoptedSheet) {
      adoptedSheet.replaceSync(cssText);
      styleEl.textContent = '';
    } else {
      styleEl.textContent = cssText;
    }
    syncPulseBarShadowTheme();
  }

  // 同步第三方脉冲/上下文水瓶悬浮卡 Shadow DOM 内的深浅主题色，避免夜间模式下白底浅字
  function syncPulseBarShadowTheme() {
    const host = document.getElementById('ag-prism-pulse-bar');
    const sr = host?.shadowRoot;
    if (!sr) return;
    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    const isLight = cfg.mode === 'light';
    const css = isLight
      ? `
        :host(:not(#_)), :host([data-pv-light="1"]:not(#_)) {
          --scm: light !important;
          --pg: #F7F1E1 !important;
          --bg: #FCF8EC !important;
          --cd: #FCF8EC !important;
          --ce: #F4EDDA !important;
          --c: linear-gradient(160deg, rgba(252, 248, 236, 0.98), rgba(244, 237, 218, 0.98)) !important;
          --b: rgba(74, 67, 56, 0.16) !important;
          --sp: rgba(255, 255, 255, 0.72) !important;
          --s: 0 14px 36px rgba(74, 62, 42, 0.16) !important;
          --sh: rgba(74, 62, 42, 0.10) !important;
          --f: #353028 !important;
          --t: rgba(53, 48, 40, 0.08) !important;
          --d: rgba(74, 67, 56, 0.12) !important;
          --ch: #353028 !important;
          --mu: #6E6557 !important;
          --lb: #4A4338 !important;
          --hv: rgba(53, 48, 40, 0.06) !important;
          --ct: rgba(53, 48, 40, 0.05) !important;
          --mn: rgba(252, 248, 236, 0.98) !important;
          --sl: rgba(92, 123, 34, 0.14) !important;
          --rt: rgba(74, 67, 56, 0.18) !important;
          --pulse-scheme: light !important;
          --pulse-page: #F7F1E1 !important;
          --pulse-background: #FCF8EC !important;
          --pulse-card: #FCF8EC !important;
          --pulse-card-end: #F4EDDA !important;
          --pulse-foreground: #353028 !important;
          --pulse-chip: #353028 !important;
          --pulse-muted: #6E6557 !important;
          --pulse-subtle: #6E6557 !important;
          --pulse-label: #4A4338 !important;
          --pulse-hover: rgba(53, 48, 40, 0.06) !important;
          --pulse-hover-text: #28231D !important;
          --pulse-border: rgba(74, 67, 56, 0.16) !important;
          --pulse-separator: rgba(74, 67, 56, 0.12) !important;
          --pulse-track: rgba(53, 48, 40, 0.08) !important;
          --pulse-control: rgba(53, 48, 40, 0.05) !important;
          --pulse-menu: rgba(252, 248, 236, 0.98) !important;
          --pulse-selected: rgba(92, 123, 34, 0.14) !important;
        }
        :host(:not(#_)) .card,
        :host([data-pv-light="1"]:not(#_)) .card,
        :host(:not(#_)) #context-card,
        :host([data-pv-light="1"]:not(#_)) #context-card,
        :host(:not(#_)) #speed-card,
        :host([data-pv-light="1"]:not(#_)) #speed-card {
          background: linear-gradient(160deg, rgba(252, 248, 236, 0.98), rgba(244, 237, 218, 0.98)) !important;
          background-color: #FCF8EC !important;
          border-color: rgba(74, 67, 56, 0.18) !important;
          color: #353028 !important;
          box-shadow: 0 14px 36px rgba(74, 62, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.72) !important;
        }
        :host(:not(#_)) .pv-rail,
        :host([data-pv-light="1"]:not(#_)) .pv-rail {
          background: rgba(239, 231, 212, 0.92) !important;
          border-color: rgba(74, 67, 56, 0.15) !important;
          color: #6E6557 !important;
        }
      `
      : `
        :host(:not(#_)), :host([data-pv-light="1"]:not(#_)) {
          --scm: dark !important;
          --pg: #141815 !important;
          --bg: #181D1A !important;
          --cd: #1E2420 !important;
          --ce: #171C19 !important;
          --c: linear-gradient(160deg, rgba(30, 36, 32, 0.98), rgba(20, 24, 21, 0.98)) !important;
          --b: rgba(155, 196, 77, 0.22) !important;
          --sp: rgba(255, 255, 255, 0.06) !important;
          --s: 0 18px 46px rgba(0, 0, 0, 0.65) !important;
          --sh: rgba(0, 0, 0, 0.45) !important;
          --f: #E5E8E2 !important;
          --t: rgba(255, 255, 255, 0.08) !important;
          --d: rgba(155, 196, 77, 0.14) !important;
          --ch: #DCE2D8 !important;
          --mu: #9AA398 !important;
          --lb: #B8C2B5 !important;
          --hv: rgba(155, 196, 77, 0.12) !important;
          --ct: rgba(255, 255, 255, 0.06) !important;
          --mn: rgba(24, 29, 26, 0.98) !important;
          --sl: rgba(155, 196, 77, 0.18) !important;
          --rt: rgba(155, 196, 77, 0.22) !important;
          --pulse-scheme: dark !important;
          --pulse-page: #141815 !important;
          --pulse-background: #181D1A !important;
          --pulse-card: #1E2420 !important;
          --pulse-card-end: #171C19 !important;
          --pulse-foreground: #E5E8E2 !important;
          --pulse-chip: #DCE2D8 !important;
          --pulse-muted: #9AA398 !important;
          --pulse-subtle: #9AA398 !important;
          --pulse-label: #B8C2B5 !important;
          --pulse-hover: rgba(155, 196, 77, 0.12) !important;
          --pulse-hover-text: #F2F6EE !important;
          --pulse-border: rgba(155, 196, 77, 0.22) !important;
          --pulse-separator: rgba(155, 196, 77, 0.14) !important;
          --pulse-track: rgba(255, 255, 255, 0.08) !important;
          --pulse-control: rgba(255, 255, 255, 0.06) !important;
          --pulse-menu: rgba(24, 29, 26, 0.98) !important;
          --pulse-selected: rgba(155, 196, 77, 0.18) !important;
        }
        :host(:not(#_)) .card,
        :host([data-pv-light="1"]:not(#_)) .card,
        :host(:not(#_)) #context-card,
        :host([data-pv-light="1"]:not(#_)) #context-card,
        :host(:not(#_)) #speed-card,
        :host([data-pv-light="1"]:not(#_)) #speed-card {
          background: linear-gradient(160deg, rgba(30, 36, 32, 0.98), rgba(20, 24, 21, 0.98)) !important;
          background-color: #1E2420 !important;
          border-color: rgba(155, 196, 77, 0.24) !important;
          color: #E5E8E2 !important;
          box-shadow: 0 18px 46px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
        }
        :host(:not(#_)) .pv-rail,
        :host([data-pv-light="1"]:not(#_)) .pv-rail {
          background: rgba(20, 24, 21, 0.92) !important;
          border-color: rgba(155, 196, 77, 0.18) !important;
          color: #9AA398 !important;
        }
        :host(:not(#_)) .pv-rail .pv-hd,
        :host([data-pv-light="1"]:not(#_)) .pv-rail .pv-hd,
        :host(:not(#_)) .pv-rail .pv-ft,
        :host([data-pv-light="1"]:not(#_)) .pv-rail .pv-ft {
          color: #9AA398 !important;
        }
      `;
    let sEl = sr.getElementById('ag-scene-pulse-shadow-fix');
    if (!sEl) {
      sEl = document.createElement('style');
      sEl.id = 'ag-scene-pulse-shadow-fix';
      sr.appendChild(sEl);
    }
    if (sEl.textContent !== css) sEl.textContent = css;
  }

  layer.innerHTML = `
    <div class="ag-scene-flash" id="ag-scene-flash"></div>
    <canvas id="ag-scene-particles"></canvas>
    <div class="ag-scene-hud">
      <div class="ag-scene-corner tl"></div>
      <div class="ag-scene-corner tr"></div>
      <div class="ag-scene-corner bl"></div>
      <div class="ag-scene-corner br"></div>
      <div class="ag-scene-hud-label">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="opacity:0.9;">
          <polygon points="12 2 22 12 12 22 2 12"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
        <span class="ag-scene-rec-dot"></span>
        <span id="ag-scene-hud-text"></span>
      </div>
    </div>

    <!-- 大稀音发饰/头侧悄悄话云气泡 -->
    <div class="ag-scene-head-whisper" id="ag-scene-head-whisper" title="点击收起悄悄话">
      <span class="ag-scene-head-whisper-spark">✦</span>
      <span id="ag-scene-head-whisper-text"></span>
    </div>

    <!-- 输入框上沿：Q版稀音小人 + 六轮小车 + 拍照弹出图3纪念拍立得 -->
    <div class="ag-scene-companion" id="ag-scene-companion" title="点击和稀音/小车互动拍照">
      <div class="ag-scene-snap-card" id="ag-scene-snap-card">
        <img id="ag-scene-snap-img" alt="稀音自拍" />
        <div class="ag-scene-snap-cap">
          <span>咔嚓！WINK</span>
          <span id="ag-scene-snap-time">00:00</span>
        </div>
      </div>
      <div class="ag-scene-speech" id="ag-scene-speech"></div>
      <div class="ag-scene-zzz">zZz</div>
      <div class="ag-scene-companion-sprites">
        <img class="chibi-char" id="ag-scene-chibi-img" alt="稀音小人" />
        <img class="chibi-rover" id="ag-scene-rover-img" alt="移动摄影车" />
      </div>
    </div>

    <!-- 左下控制胶囊 -->
    <div class="ag-scene-dock-wrap" id="ag-scene-dock-wrap">
      <div class="ag-scene-panel" id="ag-scene-panel">
        <div class="ag-scene-panel-title">
          <span>SCENE // 稀音房间控制台</span>
          <button id="ag-scene-panel-close" style="border:none;background:none;color:inherit;opacity:0.6;cursor:pointer;font-size:13px;">✕</button>
        </div>

        <div class="ag-scene-seg cols3" id="ag-scene-skin-seg">
          <button data-skin="default">🌙 原皮·夜</button>
          <button data-skin="defaultDay">🌤️ 原皮·日</button>
          <button data-skin="betsushi">🌸 别枝·日</button>
        </div>

        <div class="ag-scene-seg" id="ag-scene-bgstyle-seg">
          <button data-bg="window">🪟 晴空窗景</button>
          <button data-bg="wink">🫰 比框大头</button>
        </div>

        <div style="font-size:11px;opacity:0.78;">输入框边小伙伴（小人 & 小车）</div>
        <div class="ag-scene-seg cols3" id="ag-scene-comp-seg">
          <button data-mode="caret">跟随光标</button>
          <button data-mode="walk">慢速散步</button>
          <button data-mode="slider">手动滑杆</button>
          <button data-mode="left">靠左</button>
          <button data-mode="doze">打盹</button>
          <button data-mode="off">隐藏</button>
        </div>

        <div class="ag-scene-slider-row" id="ag-scene-pos-row">
          <div style="display:flex;justify-content:space-between;font-size:11px;">
            <span>小伙伴停靠位置</span>
            <span id="ag-scene-pos-val">25%</span>
          </div>
          <input type="range" id="ag-scene-pos-slider" min="4" max="96" step="1" />
        </div>

        <div class="ag-scene-slider-row">
          <div style="display:flex;justify-content:space-between;font-size:11px;">
            <span>背景窗景/立绘浓度</span>
            <span id="ag-scene-op-val">72%</span>
          </div>
          <input type="range" id="ag-scene-op-slider" min="15" max="95" step="1" />
        </div>

        <div style="font-size:11px;opacity:0.78;">界面字体与自定义壁纸</div>
        <div class="ag-scene-seg cols2" id="ag-scene-font-seg" style="grid-template-columns:repeat(2,1fr);">
          <button data-font="default">系统默认</button>
          <button data-font="dengxian">清润等线</button>
          <button data-font="notoSerif">铃兰手札</button>
          <button data-font="kaiti">温润楷书</button>
        </div>

        <div style="display:flex;gap:4px;align-items:center;">
          <input type="text" id="ag-scene-custom-font" placeholder="自定义本机字体名（如 霞鹜文楷）" style="flex:1;min-width:0;border:1px solid var(--scene-accent-soft);background:transparent;color:inherit;border-radius:6px;padding:4px 6px;font-size:11px;outline:none;" />
          <button type="button" id="ag-scene-apply-font" class="ag-scene-apply-btn">应用</button>
        </div>

        <div style="display:flex;gap:5px;align-items:center;">
          <button type="button" id="ag-scene-bg-pick" style="flex:1;border:1px solid var(--scene-accent-soft);background:var(--scene-accent-glow);color:var(--scene-accent);border-radius:7px;padding:5px 6px;font-size:11px;cursor:pointer;font-weight:600;">🖼️ 自选本地壁纸</button>
          <button type="button" id="ag-scene-bg-reset" style="border:1px solid var(--scene-accent-soft);background:transparent;color:inherit;opacity:0.8;border-radius:7px;padding:5px 7px;font-size:11px;cursor:pointer;">恢复默认</button>
          <input type="file" id="ag-scene-bg-file" accept="image/png,image/jpeg,image/webp" style="display:none;" />
        </div>

        <label class="ag-scene-toggle" id="ag-scene-row-feather" style="display:none;">
          <span>自选壁纸左侧柔和渐隐</span>
          <input type="checkbox" id="ag-scene-chk-feather" />
        </label>

        <label class="ag-scene-toggle">
          <span>随本机时间切换昼夜皮肤</span>
          <input type="checkbox" id="ag-scene-chk-autodn" />
        </label>
        <label class="ag-scene-toggle">
          <span>稀音/罗德岛风双色界面图标</span>
          <input type="checkbox" id="ag-scene-chk-icons" />
        </label>
        <label class="ag-scene-toggle">
          <span>她的目光跟随鼠标 & 眨眼</span>
          <input type="checkbox" id="ag-scene-chk-eyes" />
        </label>
        <label class="ag-scene-toggle">
          <span><span>工作时头侧冒悄悄话</span><button type="button" class="ag-scene-mini-btn" id="ag-scene-whisper-test">试一句</button></span>
          <input type="checkbox" id="ag-scene-chk-whisper" />
        </label>
        <label class="ag-scene-toggle">
          <span>背景小元素 & 窗边摇曳挂饰</span>
          <input type="checkbox" id="ag-scene-chk-props" />
        </label>
        <label class="ag-scene-toggle">
          <span>取景框 & 漂浮光斑/落叶</span>
          <input type="checkbox" id="ag-scene-chk-ambience" />
        </label>
        <label class="ag-scene-toggle">
          <span>毛玻璃对焦框 & 胶片边</span>
          <input type="checkbox" id="ag-scene-chk-glass" />
        </label>
        <label class="ag-scene-toggle">
          <span>显示左下角快捷悬浮胶囊</span>
          <input type="checkbox" id="ag-scene-chk-dockpill" />
        </label>
        <label class="ag-scene-toggle">
          <span>自动收起右上角概览面板</span>
          <input type="checkbox" id="ag-scene-chk-hide-ov" />
        </label>

        <div class="ag-scene-shots" id="ag-scene-shots"></div>
      </div>

      <button class="ag-scene-pill" id="ag-scene-pill-btn" title="切换原皮夜间 / 别枝日常与小人设定">
        <img class="ag-scene-pill-avatar" id="ag-scene-pill-avatar" alt="稀音" />
        <span id="ag-scene-pill-label">别枝 · 日常</span>
        <span style="opacity:0.55;">⚙</span>
      </button>
    </div>
  `;

  const companionEl = layer.querySelector('#ag-scene-companion');
  const chibiImgEl = layer.querySelector('#ag-scene-chibi-img');
  const roverImgEl = layer.querySelector('#ag-scene-rover-img');
  const snapCardEl = layer.querySelector('#ag-scene-snap-card');
  const snapImgEl = layer.querySelector('#ag-scene-snap-img');
  const snapTimeEl = layer.querySelector('#ag-scene-snap-time');
  const pillAvatarEl = layer.querySelector('#ag-scene-pill-avatar');
  const speechEl = layer.querySelector('#ag-scene-speech');
  const hudTextEl = layer.querySelector('#ag-scene-hud-text');
  const pillLabelEl = layer.querySelector('#ag-scene-pill-label');
  const flashEl = layer.querySelector('#ag-scene-flash');
  const headWhisperEl = layer.querySelector('#ag-scene-head-whisper');
  const headWhisperTextEl = layer.querySelector('#ag-scene-head-whisper-text');
  const shotsBoxEl = layer.querySelector('#ag-scene-shots');
  const opSliderEl = layer.querySelector('#ag-scene-op-slider');
  const opValEl = layer.querySelector('#ag-scene-op-val');
  const posRowEl = layer.querySelector('#ag-scene-pos-row');
  const posSliderEl = layer.querySelector('#ag-scene-pos-slider');
  const posValEl = layer.querySelector('#ag-scene-pos-val');
  const customFontInputEl = layer.querySelector('#ag-scene-custom-font');
  const bgFileInputEl = layer.querySelector('#ag-scene-bg-file');
  const bgResetBtnEl = layer.querySelector('#ag-scene-bg-reset');
  const featherRowEl = layer.querySelector('#ag-scene-row-feather');
  let snapTimer = null;

  function renderShots() {
    if (!prefs.shots.length) {
      shotsBoxEl.innerHTML = '<div class="ag-scene-shot-item"><span>点一下输入框上的小人/小车拍照吧~</span></div>';
      return;
    }
    shotsBoxEl.innerHTML = prefs.shots
      .map((s) => `<div class="ag-scene-shot-item"><span>📷 ${s.title}</span><span style="opacity:0.7">${s.time}</span></div>`)
      .join('');
  }

  function syncUi() {
    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    updateCss();
    ensureCenterStageCanvas();
    hudTextEl.textContent = isThinking ? `${cfg.hudText} · REC` : cfg.hudText;
    pillLabelEl.textContent = cfg.label;

    if (ASSETS[cfg.chibiKey] && chibiImgEl.src !== ASSETS[cfg.chibiKey]) chibiImgEl.src = ASSETS[cfg.chibiKey];
    if (ASSETS[cfg.roverKey] && roverImgEl.src !== ASSETS[cfg.roverKey]) roverImgEl.src = ASSETS[cfg.roverKey];
    if (ASSETS.winkAvatar) {
      if (pillAvatarEl.src !== ASSETS.winkAvatar) pillAvatarEl.src = ASSETS.winkAvatar;
      if (snapImgEl.src !== ASSETS.winkAvatar) snapImgEl.src = ASSETS.winkAvatar;
    }

    layer.querySelectorAll('#ag-scene-skin-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.skin === prefs.skin);
    });
    layer.querySelectorAll('#ag-scene-bgstyle-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.bg === prefs.bgStyle);
    });
    layer.querySelectorAll('#ag-scene-comp-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === prefs.companionMode);
    });
    layer.querySelectorAll('#ag-scene-font-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.font === prefs.fontPreset);
    });
    if (customFontInputEl && document.activeElement !== customFontInputEl) {
      customFontInputEl.value = prefs.customFontName || '';
    }
    const hasCustomBgReady = Boolean(prefs.useCustomBg && customBgDataUrl);
    if (bgResetBtnEl) bgResetBtnEl.style.display = hasCustomBgReady ? 'inline-block' : 'none';
    if (featherRowEl) featherRowEl.style.display = hasCustomBgReady ? 'flex' : 'none';
    layer.querySelector('#ag-scene-chk-feather').checked = Boolean(prefs.customBgFeather);

    opSliderEl.value = Math.round(prefs.bgOpacity * 100);
    opValEl.textContent = `${Math.round(prefs.bgOpacity * 100)}%`;
    const posPct = Math.round(Math.max(0.04, Math.min(0.96, prefs.companionPos ?? 0.25)) * 100);
    posSliderEl.value = posPct;
    posValEl.textContent = `${posPct}%`;
    posRowEl.style.display = prefs.companionMode === 'off' ? 'none' : 'flex';
    layer.querySelector('#ag-scene-chk-autodn').checked = Boolean(prefs.autoDayNight);
    layer.querySelector('#ag-scene-chk-icons').checked = Boolean(prefs.customIcons);
    layer.querySelector('#ag-scene-chk-eyes').checked = prefs.eyeTracking;
    layer.querySelector('#ag-scene-chk-whisper').checked = Boolean(prefs.showWhispers);
    layer.querySelector('#ag-scene-chk-props').checked = prefs.showProps;
    layer.querySelector('#ag-scene-chk-ambience').checked = prefs.showAmbience;
    layer.querySelector('#ag-scene-chk-glass').checked = prefs.showGlass;
    layer.querySelector('#ag-scene-chk-dockpill').checked = prefs.showDockPill !== false;
    layer.querySelector('#ag-scene-chk-hide-ov').checked = prefs.autoHideOverview;

    syncCustomIcons();

    if (!prefs.showWhispers || isOverlayView) {
      headWhisperEl.classList.remove('visible');
      headWhisperEl.style.display = 'none';
    }
    companionEl.classList.toggle('dozing', prefs.companionMode === 'doze');
    renderShots();
  }

  let lastWhisperText = '';
  let lastEasterText = '';
  function pickWhisperLine(pool, lastPicked) {
    if (!pool || !pool.length) return '';
    if (pool.length === 1) return pool[0];
    let candidate = pool[Math.floor(Math.random() * pool.length)];
    for (let i = 0; i < 4 && candidate === lastPicked; i++) {
      candidate = pool[Math.floor(Math.random() * pool.length)];
    }
    return candidate;
  }

  function showHeadWhisper(kind = 'done', customText = '', force = false, forceEaster = false) {
    if ((!prefs.showWhispers && !force) || isOverlayView) return;
    let isEaster = Boolean(forceEaster);
    let text = customText;
    if (!text) {
      // 极低概率（2.5%）触发稀音暗房稀有彩蛋悄悄话
      if (isEaster || Math.random() < 0.025) {
        isEaster = true;
        text = pickWhisperLine(WHISPER_EASTER_EGGS, lastEasterText);
        lastEasterText = text;
      } else {
        const pool = WHISPER_LINES[kind] || WHISPER_LINES.done;
        text = pickWhisperLine(pool, lastWhisperText);
        lastWhisperText = text;
      }
    }
    lastWhisperAt = performance.now();
    headWhisperEl.classList.toggle('easter-egg', isEaster);
    const sparkEl = headWhisperEl.querySelector('.ag-scene-head-whisper-spark');
    if (sparkEl) sparkEl.textContent = isEaster ? '★' : '✦';
    headWhisperTextEl.textContent = text;
    headWhisperEl.style.display = 'flex';
    updateHeadWhisperPos();
    requestAnimationFrame(() => headWhisperEl.classList.add('visible'));
    clearTimeout(whisperTimer);
    whisperTimer = setTimeout(() => {
      headWhisperEl.classList.remove('visible');
      setTimeout(() => {
        if (!headWhisperEl.classList.contains('visible')) headWhisperEl.style.display = 'none';
      }, 320);
    }, isEaster ? 6800 : 5200);
  }
  headWhisperEl.addEventListener('click', () => {
    clearTimeout(whisperTimer);
    headWhisperEl.classList.remove('visible');
    setTimeout(() => {
      if (!headWhisperEl.classList.contains('visible')) headWhisperEl.style.display = 'none';
    }, 280);
  });

  function showSpeech(customText) {
    const pool = LINES[prefs.skin] || LINES.betsushi;
    const text = customText || pool[lineIndex % pool.length];
    lineIndex += 1;
    speechEl.textContent = text;
    speechEl.classList.add('visible');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      speechEl.classList.remove('visible');
    }, 4500);
  }

  function triggerCompanionShot() {
    hopUntil = performance.now() + 480;
    companionEl.classList.remove('hopping');
    void companionEl.offsetWidth;
    companionEl.classList.add('hopping');

    flashEl.classList.add('active');
    setTimeout(() => flashEl.classList.remove('active'), 110);

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const timeStr = `${hh}:${mm}`;
    const rawTitle = (document.title || 'Antigravity').replace(/\s*-\s*Antigravity.*$/i, '').slice(0, 14);
    prefs.shots.unshift({ time: timeStr, title: rawTitle || '日常瞬间', skin: prefs.skin });
    prefs.shots = prefs.shots.slice(0, 6);
    savePrefs(prefs);
    renderShots();
    showSpeech();

    // 弹出图3比手势取景框 Wink 拍立得快照小卡
    snapTimeEl.textContent = timeStr;
    snapCardEl.classList.add('visible');
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => snapCardEl.classList.remove('visible'), 3600);
  }

  // 事件绑定
  layer.querySelector('#ag-scene-pill-btn').addEventListener('click', () => {
    prefs.panelOpen = !prefs.panelOpen;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-panel-close').addEventListener('click', () => {
    prefs.panelOpen = false;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelectorAll('#ag-scene-skin-seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSkin = btn.dataset.skin;
      prefs.skin = nextSkin;
      if (nextSkin === 'defaultDay' || nextSkin === 'betsushi') {
        prefs.daySkin = nextSkin;
      }
      if (prefs.autoDayNight && resolveAutoDayNightSkin(prefs) !== nextSkin) {
        prefs.autoDayNight = false;
      }
      savePrefs(prefs);
      syncUi();
      const speechMap = {
        betsushi: '……切换为「别枝 · 日常」了，春天的樱庭与黄白纸页很柔和吧。',
        defaultDay: '……切换为「原皮 · 日常」了，晴空下的风铃和铃兰也很可爱呢。',
        default: '……切换为「原皮 · 夜间」了，月光暗房里适合静静写代码。',
      };
      showSpeech(speechMap[prefs.skin] || speechMap.betsushi);
    });
  });
  layer.querySelectorAll('#ag-scene-bgstyle-seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.bgStyle = btn.dataset.bg;
      savePrefs(prefs);
      syncUi();
    });
  });
  layer.querySelectorAll('#ag-scene-comp-seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.companionMode = btn.dataset.mode;
      savePrefs(prefs);
      syncUi();
    });
  });
  posSliderEl.addEventListener('input', (e) => {
    const val = Math.max(4, Math.min(96, Number(e.target.value)));
    prefs.companionPos = val / 100;
    prefs.companionMode = 'slider';
    posValEl.textContent = `${val}%`;
    savePrefs(prefs);
    layer.querySelectorAll('#ag-scene-comp-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === 'slider');
    });
  });
  opSliderEl.addEventListener('input', (e) => {
    prefs.bgOpacity = Math.max(0.15, Math.min(0.95, Number(e.target.value) / 100));
    opValEl.textContent = `${e.target.value}%`;
    savePrefs(prefs);
  });
  layer.querySelector('#ag-scene-chk-autodn').addEventListener('change', (e) => {
    prefs.autoDayNight = e.target.checked;
    if (prefs.autoDayNight) {
      prefs.skin = resolveAutoDayNightSkin(prefs);
    }
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-chk-icons').addEventListener('change', (e) => {
    prefs.customIcons = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelectorAll('#ag-scene-font-seg button').forEach((btn) => {
    btn.addEventListener('click', () => {
      prefs.fontPreset = btn.dataset.font;
      savePrefs(prefs);
      syncUi();
    });
  });
  layer.querySelector('#ag-scene-apply-font').addEventListener('click', () => {
    const val = (customFontInputEl?.value || '').trim();
    if (val) {
      prefs.customFontName = val;
      prefs.fontPreset = 'custom';
    } else {
      prefs.customFontName = '';
      prefs.fontPreset = 'default';
    }
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-bg-pick').addEventListener('click', () => {
    bgFileInputEl?.click();
  });
  bgFileInputEl?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const tmp = new Image();
      tmp.onload = async () => {
        try {
          const maxW = 1920, maxH = 1200;
          const sc = Math.min(1, maxW / tmp.naturalWidth, maxH / tmp.naturalHeight);
          const cw = Math.max(1, Math.round(tmp.naturalWidth * sc));
          const ch = Math.max(1, Math.round(tmp.naturalHeight * sc));
          const oc = document.createElement('canvas');
          oc.width = cw; oc.height = ch;
          oc.getContext('2d').drawImage(tmp, 0, 0, cw, ch);
          const encoded = oc.toDataURL('image/webp', 0.92);
          await saveCustomBgToIdb(encoded);
          prefs.useCustomBg = true;
          customBgSyncDirty = true;
          savePrefs(prefs);
          applyCustomBgDataUrl(encoded);
          showSpeech('……换上新窗景啦！喜欢这个视野吗？');
        } catch (_) {}
      };
      tmp.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
  bgResetBtnEl?.addEventListener('click', () => {
    prefs.useCustomBg = false;
    savePrefs(prefs);
    syncUi();
    showSpeech('……回到稀音的窗台立绘了。');
  });
  layer.querySelector('#ag-scene-chk-feather')?.addEventListener('change', (e) => {
    prefs.customBgFeather = e.target.checked;
    savePrefs(prefs);
  });
  layer.querySelector('#ag-scene-chk-eyes').addEventListener('change', (e) => {
    prefs.eyeTracking = e.target.checked;
    savePrefs(prefs);
  });
  layer.querySelector('#ag-scene-chk-whisper').addEventListener('change', (e) => {
    prefs.showWhispers = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-whisper-test').addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    showHeadWhisper('done', '', true);
  });
  layer.querySelector('#ag-scene-chk-props').addEventListener('change', (e) => {
    prefs.showProps = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-chk-ambience').addEventListener('change', (e) => {
    prefs.showAmbience = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-chk-glass').addEventListener('change', (e) => {
    prefs.showGlass = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-chk-dockpill').addEventListener('change', (e) => {
    prefs.showDockPill = e.target.checked;
    savePrefs(prefs);
    syncUi();
  });
  layer.querySelector('#ag-scene-chk-hide-ov').addEventListener('change', (e) => {
    prefs.autoHideOverview = e.target.checked;
    savePrefs(prefs);
    userOpenedOverview = false;
    if (prefs.autoHideOverview) {
      syncOverviewPanel(true);
    } else if (!document.querySelector('[data-testid="overview-panel-host-gutter"]')) {
      document.querySelector('[data-testid="toggle-overview-panel"]')?.click?.();
    }
  });

  companionEl.addEventListener('click', () => {
    if (prefs.companionMode === 'doze') {
      prefs.companionMode = 'walk';
      savePrefs(prefs);
      syncUi();
      showSpeech('……嗯？没睡着……只是在闭目养神。');
      return;
    }
    triggerCompanionShot();
  });

  // 鼠标视线与打字监听（按 object-fit: cover 真实映射画布眼部锚点，避免窗口比例变化或上方区域偏高）
  let lastPointerMoveAt = 0;
  function onPointerMove(e) {
    const now = performance.now();
    lastActivityAt = now;
    lastPointerMoveAt = now;
    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    const stageEl = document.getElementById(STAGE_CANVAS_ID);
    const rect = stageEl ? stageEl.getBoundingClientRect() : null;
    const easeCurve = (v) => Math.sign(v) * Math.pow(Math.min(1, Math.abs(v)), 0.72);
    if (rect && rect.width > 100 && rect.height > 100) {
      const scale = Math.max(rect.width / 1600, rect.height / 1000);
      const offX = rect.left + (rect.width - 1600 * scale) * 0.5;
      const offY = rect.top + (rect.height - 1000 * scale) * 0.5;
      const ox = offX + cfg.eyeAnchor.x * scale;
      const oy = offY + cfg.eyeAnchor.y * scale;
      const dx = e.clientX - ox;
      const dy = e.clientY - oy;
      const normX = dx / Math.max(180, rect.width * 0.25);
      const normY = dy < 0
        ? dy / Math.max(140, oy - rect.top)
        : dy / Math.max(160, (rect.bottom - oy) * 0.65);
      mouseNormX = easeCurve(normX);
      mouseNormY = easeCurve(normY);
    } else {
      mouseNormX = easeCurve((e.clientX / Math.max(1, window.innerWidth) - 0.68) * 2.8);
      mouseNormY = easeCurve((e.clientY / Math.max(1, window.innerHeight) - 0.36) * 2.2);
    }
  }

  function findActiveComposerCard() {
    const compCards = [...document.querySelectorAll('.surface-composer-card, form')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 200 && r.height > 40 && getComputedStyle(el).visibility !== 'hidden';
    });
    return compCards[compCards.length - 1] || null;
  }

  function measureCaretClientX(compCard) {
    if (!compCard) return null;
    const ce = compCard.querySelector('[contenteditable="true"]');
    if (!ce) return null;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const anchor = sel.anchorNode;
    if (!anchor || !ce.contains(anchor)) return null;
    try {
      const range = sel.getRangeAt(0);
      const rects = range.getClientRects();
      if (rects && rects.length > 0) {
        const r = rects[rects.length - 1];
        if (r.height > 2 || r.left > 0) return r.left;
      }
      const box = range.getBoundingClientRect();
      if (box && box.height > 2 && box.left > 0) return box.left;

      if (range.startContainer.nodeType === 3) {
        const txt = range.startContainer;
        const off = range.startOffset;
        const probe = document.createRange();
        if (off > 0) {
          probe.setStart(txt, off - 1);
          probe.setEnd(txt, off);
          const pr = probe.getBoundingClientRect();
          if (pr.height > 0 && pr.right > 0) return pr.right;
        }
        if (txt.length > 0) {
          probe.setStart(txt, 0);
          probe.setEnd(txt, 1);
          const pr = probe.getBoundingClientRect();
          if (pr.height > 0 && pr.left > 0) return pr.left;
        }
      } else if (range.startContainer.nodeType === 1) {
        const el = range.startContainer;
        const child = el.childNodes[Math.max(0, range.startOffset - 1)];
        if (child && child.nodeType === 1) {
          const cr = child.getBoundingClientRect();
          if (cr.height > 0 && cr.left > 0) return cr.left;
        }
        const er = el.getBoundingClientRect();
        if (er.height > 0) {
          const pl = parseFloat(getComputedStyle(el).paddingLeft) || 0;
          return er.left + (el === ce ? pl : 0);
        }
      }
      const cer = ce.getBoundingClientRect();
      return cer.left + (parseFloat(getComputedStyle(ce).paddingLeft) || 8);
    } catch (_) {
      return null;
    }
  }

  function onCaretUpdate() {
    const now = performance.now();
    lastActivityAt = now;
    const card = findActiveComposerCard();
    const x = measureCaretClientX(card);
    if (x != null && Number.isFinite(x)) {
      lastCaretClientX = x;
      lastCaretUpdateAt = now;
    }
  }
  function onKeyInput() {
    const now = performance.now();
    lastActivityAt = now;
    const card = findActiveComposerCard();
    const ce = card?.querySelector('[contenteditable="true"]');
    if (ce && (document.activeElement === ce || ce.contains(document.activeElement))) {
      typingUntil = now + 1800;
      requestAnimationFrame(onCaretUpdate);
    }
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('keydown', onKeyInput, { passive: true });
  document.addEventListener('selectionchange', onCaretUpdate, true);
  document.addEventListener('input', onCaretUpdate, true);
  document.addEventListener('keyup', onCaretUpdate, true);
  document.addEventListener('mouseup', onCaretUpdate, true);
  document.addEventListener('focusin', onCaretUpdate, true);

  // 星星点点铺在背景上的罗德岛 × 稀音小元素（错落分布在左侧留白、上缘、下缘与右侧边缘，避开稀音脸部与右上角菜单）
  const STARRY_DECALS = [
    // 左侧广阔留白区（阅读栏左侧与左侧柔和渐变窗帘区）
    { type: 'kettle', x: 130, y: 175, s: 1.08, r: -0.14, p: 0.2 },
    { type: 'star',   x: 265, y: 115, s: 0.85, r: 0.1,  p: 1.1 },
    { type: 'flower', x: 95,  y: 325, s: 0.98, r: 0.22, p: 2.3 },
    { type: 'camera', x: 280, y: 285, s: 0.95, r: -0.12,p: 0.8 },
    { type: 'rhodes', x: 190, y: 445, s: 1.02, r: 0.08, p: 3.1 },
    { type: 'film',   x: 115, y: 585, s: 0.96, r: -0.18,p: 1.7 },
    { type: 'star',   x: 330, y: 515, s: 0.78, r: 0,    p: 4.0 },
    { type: 'rover',  x: 245, y: 695, s: 0.95, r: -0.06,p: 2.9 },
    { type: 'kettle', x: 125, y: 815, s: 0.95, r: 0.12, p: 4.7 },
    { type: 'flower', x: 345, y: 845, s: 0.88, r: -0.2, p: 0.5 },
    { type: 'blower', x: 430, y: 745, s: 0.92, r: 0.18, p: 3.6 },
    { type: 'star',   x: 410, y: 195, s: 0.82, r: 0.12, p: 1.6 },
    { type: 'film',   x: 455, y: 395, s: 0.85, r: -0.1, p: 2.7 },
    // 中上、中下边缘与右下角留白
    { type: 'star',   x: 560, y: 95,  s: 0.9,  r: 0.2,  p: 2.0 },
    { type: 'flower', x: 720, y: 76,  s: 0.85, r: -0.15,p: 5.1 },
    { type: 'rhodes', x: 525, y: 885, s: 0.9,  r: 0.1,  p: 1.4 },
    { type: 'kettle', x: 690, y: 890, s: 0.92, r: -0.1, p: 2.8 },
    { type: 'star',   x: 1185,y: 905, s: 0.88, r: 0.15, p: 2.6 },
    { type: 'flower', x: 1475,y: 855, s: 0.92, r: 0.22, p: 4.9 },
    { type: 'star',   x: 1510,y: 640, s: 0.85, r: 0,    p: 0.4 },
  ];

  function drawStarryDecals(ctx, now, cfg) {
    if (!prefs.showProps) return;
    const isLight = cfg.mode === 'light';
    const primaryCol = cfg.accent;
    const secondaryCol = isLight ? '#5C7B22' : '#E5C07B';
    const goldCol = isLight ? '#C98A1E' : '#E5C07B';
    const kettleBlue = isLight ? '#2563EB' : '#7CB3FF';
    const inkCol = isLight ? '#463C32' : '#DCE2D8';

    for (const d of STARRY_DECALS) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0014 + d.p);
      const driftY = Math.sin(now * 0.0009 + d.p * 1.7) * 3.5;
      // 日常浅色背景需要更高的不透明度与填充色彩才能像手账印花一样清晰可爱
      const baseAlpha = (isLight ? 0.36 : 0.16) + pulse * (isLight ? 0.16 : 0.12);
      const lw = isLight ? 1.85 : 1.5;

      ctx.save();
      ctx.translate(d.x, d.y + driftY);
      ctx.rotate(d.r + Math.sin(now * 0.0007 + d.p) * 0.04);
      ctx.scale(d.s, d.s);
      ctx.globalAlpha = baseAlpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (d.type === 'kettle') {
        // 博士蓝白烧水壶 + 飘起小热气
        ctx.strokeStyle = kettleBlue;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-3, -15); ctx.quadraticCurveTo(-6, -20, -2, -24);
        ctx.moveTo(3, -16); ctx.quadraticCurveTo(0, -21, 4, -25);
        ctx.stroke();

        ctx.fillStyle = isLight ? '#FFFFFF' : '#E2E8F0';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(10, 10); ctx.lineTo(-10, 10); ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = kettleBlue;
        ctx.fillRect(-8.4, -3, 16.8, 8.5);
        ctx.beginPath();
        ctx.moveTo(-8, -7); ctx.lineTo(-14, -10); ctx.lineTo(-9, -2);
        ctx.moveTo(8, -6); ctx.quadraticCurveTo(15, -6, 14, 4); ctx.lineTo(9, 5);
        ctx.stroke();
      } else if (d.type === 'rhodes') {
        // 罗德岛菱形徽章
        ctx.strokeStyle = primaryCol;
        ctx.lineWidth = lw + 0.2;
        ctx.beginPath();
        ctx.moveTo(0, -14); ctx.lineTo(14, 0); ctx.lineTo(0, 14); ctx.lineTo(-14, 0); ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = primaryCol;
        ctx.globalAlpha = baseAlpha * 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(8, 0); ctx.lineTo(0, 8); ctx.lineTo(-8, 0); ctx.closePath();
        ctx.fill();
      } else if (d.type === 'flower') {
        // 稀音五瓣花发卡
        ctx.strokeStyle = isLight ? primaryCol : secondaryCol;
        ctx.fillStyle = isLight ? 'rgba(184, 75, 57, 0.22)' : 'rgba(229, 192, 123, 0.16)';
        ctx.lineWidth = lw;
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 4.6, 2.9, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = goldCol;
        ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'camera') {
        // 迷你单反相机
        ctx.fillStyle = isLight ? 'rgba(92, 123, 34, 0.18)' : 'rgba(220, 226, 216, 0.08)';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = lw;
        ctx.fillRect(-12, -7, 24, 15);
        ctx.strokeRect(-12, -7, 24, 15);
        ctx.beginPath(); ctx.moveTo(-6, -7); ctx.lineTo(-3, -11); ctx.lineTo(4, -11); ctx.lineTo(7, -7); ctx.stroke();
        ctx.beginPath(); ctx.arc(1, 0.5, 5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = secondaryCol;
        ctx.beginPath(); ctx.arc(-7, -3, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (d.type === 'film') {
        // 35mm 胶卷筒
        ctx.fillStyle = isLight ? 'rgba(70, 60, 50, 0.16)' : 'rgba(220, 226, 216, 0.08)';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = lw;
        ctx.fillRect(-7, -10, 14, 20);
        ctx.strokeRect(-7, -10, 14, 20);
        ctx.fillStyle = secondaryCol;
        ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = inkCol;
        ctx.fillRect(-4, -13, 8, 3);
        ctx.beginPath(); ctx.moveTo(7, -5); ctx.lineTo(13, -5); ctx.lineTo(11, 5); ctx.lineTo(7, 5); ctx.stroke();
      } else if (d.type === 'rover') {
        // 迷你移动摄影小车
        ctx.fillStyle = isLight ? 'rgba(201, 138, 30, 0.18)' : 'rgba(220, 226, 216, 0.08)';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = lw;
        ctx.fillRect(-7, -11, 14, 9);
        ctx.strokeRect(-7, -11, 14, 9);
        ctx.beginPath(); ctx.moveTo(4, -11); ctx.lineTo(4, -17); ctx.stroke();
        ctx.fillRect(-11, -1, 22, 7);
        ctx.strokeRect(-11, -1, 22, 7);
        ctx.fillStyle = primaryCol;
        ctx.beginPath(); ctx.arc(-2, -6.5, 2.7, 0, Math.PI * 2); ctx.fill();
        for (const wx of [-7, 0, 7]) {
          ctx.beginPath(); ctx.arc(wx, 8.5, 3, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (d.type === 'blower') {
        // 相机皮老虎气吹
        ctx.fillStyle = isLight ? 'rgba(92, 123, 34, 0.20)' : 'rgba(155, 196, 77, 0.12)';
        ctx.strokeStyle = inkCol;
        ctx.lineWidth = lw;
        ctx.beginPath(); ctx.ellipse(0, 4, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, -13); ctx.stroke();
      } else {
        // 四角小星芒 ✦
        ctx.fillStyle = pulse > 0.5 ? goldCol : primaryCol;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const r = k % 2 === 0 ? 8.5 : 2.5;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 窗边摇曳挂饰（罗德岛菱形/铃兰风铃 或 樱枝和风纸签）与极淡缓飘窗外云影
  function drawWindowChimeAndClouds(ctx, now, cfg, isWinkMode) {
    if (!prefs.showProps || isWinkMode) return;
    const isLight = cfg.mode === 'light';
    const isBetsushi = prefs.skin === 'betsushi';

    // 1. 窗外极轻薄流动光云（仅淡雅轮廓，避免干扰正文）
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const span = 1850;
      const cx = ((now * (0.008 + i * 0.004) + i * 680) % span) - 180;
      const cy = 96 + i * 62 + Math.sin(now * 0.0005 + i) * 5;
      const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 78);
      cg.addColorStop(0, isLight ? 'rgba(255, 255, 255, 0.24)' : 'rgba(180, 205, 195, 0.07)');
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 86, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 右上窗檐摇曳风铃挂饰（坐标 1492 避开 1418 原画星挂件与右上角概览按钮）
    const anchorX = isBetsushi ? 1496 : 1492;
    const sway = Math.sin(now * 0.00145) * 0.068 + Math.sin(now * 0.0031) * 0.022;
    const cordCol = isLight ? 'rgba(92, 82, 68, 0.55)' : 'rgba(210, 224, 210, 0.48)';

    ctx.save();
    ctx.translate(anchorX, 0);
    ctx.rotate(sway);
    ctx.lineCap = 'round';
    ctx.strokeStyle = cordCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 72);
    ctx.stroke();

    // 主饰件：原皮为罗德岛菱形晶徽 + 铃兰风铃；别枝为和风小伞铃 + 樱花短册
    ctx.translate(0, 82);
    if (isBetsushi) {
      ctx.fillStyle = 'rgba(184, 75, 57, 0.85)';
      ctx.strokeStyle = 'rgba(252, 245, 235, 0.88)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 短册纸签微摆
      ctx.save();
      ctx.translate(0, 8);
      ctx.rotate(sway * 0.85);
      ctx.strokeStyle = cordCol;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
      ctx.fillStyle = 'rgba(252, 247, 236, 0.90)';
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-5.5, 12, 11, 30);
      ctx.strokeRect(-5.5, 12, 11, 30);
      ctx.fillStyle = 'rgba(232, 155, 174, 0.85)';
      ctx.beginPath(); ctx.arc(0, 23, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = isLight ? 'rgba(92, 123, 34, 0.25)' : 'rgba(155, 196, 77, 0.28)';
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(9, 0); ctx.lineTo(0, 10); ctx.lineTo(-9, 0); ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(0, 10);
      ctx.rotate(sway * 0.9);
      ctx.strokeStyle = cordCol;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 16); ctx.stroke();
      ctx.fillStyle = isLight ? '#FCF8EC' : '#D5E3C8';
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-6, 26); ctx.quadraticCurveTo(-5, 15, 0, 15); ctx.quadraticCurveTo(5, 15, 6, 26); ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E5C07B';
      ctx.beginPath(); ctx.arc(0, 27, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 贝塞尔曲线与高精度眼部资产构建（一次性从立绘截取柔边虹膜并合成自然皮肤纹理，无重影无条纹）
  const eyeAssetsMap = new WeakMap();
  let eyeBoxBuf = null;

  function evalBezierY(c, t) { const u = 1 - t; return u*u*u*c[1] + 3*u*u*t*c[3] + 3*u*t*t*c[5] + t*t*t*c[7]; }
  function evalBezierX(c, t) { const u = 1 - t; return u*u*u*c[0] + 3*u*u*t*c[2] + 3*u*t*t*c[4] + t*t*t*c[6]; }
  function sampleCurveYAtX(c, targetX) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      if (evalBezierX(c, mid) < targetX) lo = mid; else hi = mid;
    }
    return evalBezierY(c, (lo + hi) * 0.5);
  }
  function traceBetween(c2d, top, bot) {
    c2d.beginPath();
    c2d.moveTo(top[0], top[1]);
    c2d.bezierCurveTo(top[2], top[3], top[4], top[5], top[6], top[7]);
    c2d.lineTo(bot[6], bot[7]);
    c2d.bezierCurveTo(bot[4], bot[5], bot[2], bot[3], bot[0], bot[1]);
    c2d.closePath();
  }

  function getEyeAssets(img, eye) {
    let perImg = eyeAssetsMap.get(img);
    if (!perImg) {
      perImg = new WeakMap();
      eyeAssetsMap.set(img, perImg);
    }
    let cached = perImg.get(eye);
    if (cached) return cached;

    // 1. 抽出柔边独立虹膜图层（上方预留 4.2px 暗虹膜延续以适应大幅下看，下半严格贴合不带眼白）
    const pad = 8;
    const w = Math.ceil(eye.iris.rx * 2 + pad * 2);
    const h = Math.ceil(eye.iris.ry * 2 + pad * 2);
    const ic = document.createElement('canvas');
    ic.width = w; ic.height = h;
    const icx = ic.getContext('2d');
    const ox = eye.iris.cx - w / 2;
    const oy = eye.iris.cy - h / 2;

    icx.save();
    // 沿上眼睑轮廓逐列平滑延展真瞳孔顶部 6px，彻底消除大角度下视时的横向接缝
    for (let ix = 0; ix < w; ix++) {
      const gx = ox + ix;
      if (Math.abs(gx - eye.iris.cx) > eye.iris.rx + 1) continue;
      const yu = sampleCurveYAtX(eye.upper, gx) + 1.8;
      icx.drawImage(img, gx, yu, 1, 2.5, ix, yu - oy - 6.0, 1, 8.2);
    }
    const topShade = icx.createLinearGradient(0, 0, 0, h * 0.45);
    topShade.addColorStop(0, eye.irisTopCol);
    topShade.addColorStop(0.6, 'rgba(0,0,0,0)');
    icx.fillStyle = topShade;
    icx.beginPath();
    icx.ellipse(w / 2, h / 2 - 2.0, eye.iris.rx * 0.98, eye.iris.ry * 1.08, 0, 0, Math.PI * 2);
    icx.fill();

    icx.translate(-ox, -oy);
    icx.beginPath();
    icx.moveTo(eye.upper[0], eye.upper[1] + 1.6);
    icx.bezierCurveTo(eye.upper[2], eye.upper[3] + 1.6, eye.upper[4], eye.upper[5] + 1.6, eye.upper[6], eye.upper[7] + 1.6);
    icx.bezierCurveTo(eye.lower[4], eye.lower[5], eye.lower[2], eye.lower[3], eye.lower[0], eye.lower[1]);
    icx.closePath();
    icx.clip();
    icx.drawImage(img, 0, 0);
    icx.restore();

    icx.globalCompositeOperation = 'destination-in';
    icx.save();
    icx.translate(w / 2, h / 2);
    // 完整保留虹膜外圈深色轮廓线，避免收缩蚀边导致瞳孔上浮；上方预留延展供下看
    icx.save();
    icx.beginPath();
    icx.rect(-w, 0, w * 2, h);
    icx.clip();
    icx.scale(eye.iris.rx + 0.15, eye.iris.ry + 0.15);
    const igBot = icx.createRadialGradient(0, 0, 0.84, 0, 0, 1.0);
    igBot.addColorStop(0, 'rgba(0,0,0,1)');
    igBot.addColorStop(0.91, 'rgba(0,0,0,0.97)');
    igBot.addColorStop(1, 'rgba(0,0,0,0)');
    icx.fillStyle = igBot;
    icx.beginPath(); icx.arc(0, 0, 1.0, 0, Math.PI * 2); icx.fill();
    icx.restore();

    icx.save();
    icx.beginPath();
    icx.rect(-w, -h, w * 2, h + 0.5);
    icx.clip();
    icx.scale(eye.iris.rx + 0.15, eye.iris.ry + 4.4);
    const igTop = icx.createRadialGradient(0, 0, 0.84, 0, 0, 1.0);
    igTop.addColorStop(0, 'rgba(0,0,0,1)');
    igTop.addColorStop(0.91, 'rgba(0,0,0,0.97)');
    igTop.addColorStop(1, 'rgba(0,0,0,0)');
    icx.fillStyle = igTop;
    icx.beginPath(); icx.arc(0, 0, 1.0, 0, Math.PI * 2); icx.fill();
    icx.restore();
    icx.restore();

    // 2. 逐列真实采样眼周上下肤色并做平滑滤镜，合成闭眼眼皮皮肤纹理
    const xMin = Math.floor(Math.min(eye.lashTop[0], eye.wipeBot[0])) - 6;
    const xMax = Math.ceil(Math.max(eye.lashTop[6], eye.wipeBot[6])) + 6;
    const yMin = Math.floor(Math.min(eye.lashTop[1], eye.lashTop[3], eye.lashTop[5], eye.lashTop[7])) - 6;
    const yMax = Math.ceil(Math.max(eye.wipeBot[1], eye.wipeBot[3], eye.wipeBot[5], eye.wipeBot[7])) + 6;
    const bw = xMax - xMin + 1;
    const bh = yMax - yMin + 1;

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = bw; srcCanvas.height = bh;
    const sctx = srcCanvas.getContext('2d');
    sctx.drawImage(img, xMin, yMin, bw, bh, 0, 0, bw, bh);
    const imgData = sctx.getImageData(0, 0, bw, bh).data;
    const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
    const lidRefLum = lum(...eye.lidFallback) * 0.94;
    const botRefLum = lum(...eye.botFallback) * 0.92;

    function sampleCleanRow(rowFn, offsetY, refLum, fallback) {
      const cols = new Array(bw);
      for (let x = 0; x < bw; x++) {
        const cy = rowFn(xMin + x) - yMin + offsetY;
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (let dx = -4; dx <= 4; dx++) {
          for (let dy = -1; dy <= 1; dy++) {
            const ix = Math.max(0, Math.min(bw - 1, Math.round(x + dx)));
            const iy = Math.max(0, Math.min(bh - 1, Math.round(cy + dy)));
            const idx = (iy * bw + ix) * 4;
            const r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2];
            if (lum(r, g, b) >= refLum) { sr += r; sg += g; sb += b; cnt++; }
          }
        }
        cols[x] = cnt >= 3 ? [sr / cnt, sg / cnt, sb / cnt] : [...fallback];
      }
      const smooth = new Array(bw);
      for (let x = 0; x < bw; x++) {
        let sr = 0, sg = 0, sb = 0, wsum = 0;
        for (let k = -6; k <= 6; k++) {
          const ix = Math.max(0, Math.min(bw - 1, x + k));
          const wt = Math.exp(-(k * k) / 14);
          sr += cols[ix][0] * wt; sg += cols[ix][1] * wt; sb += cols[ix][2] * wt;
          wsum += wt;
        }
        smooth[x] = [sr / wsum, sg / wsum, sb / wsum];
      }
      return smooth;
    }

    const topSmooth = sampleCleanRow((gx) => sampleCurveYAtX(eye.lashTop, gx), -2.5, lidRefLum, eye.lidFallback);
    const botSmooth = sampleCleanRow((gx) => sampleCurveYAtX(eye.wipeBot, gx), 2.5, botRefLum, eye.botFallback);

    const skinCanvas = document.createElement('canvas');
    skinCanvas.width = bw; skinCanvas.height = bh;
    const skCtx = skinCanvas.getContext('2d');
    const outData = skCtx.createImageData(bw, bh);
    for (let x = 0; x < bw; x++) {
      const yt = sampleCurveYAtX(eye.lashTop, xMin + x) - yMin;
      const yb = sampleCurveYAtX(eye.wipeBot, xMin + x) - yMin;
      // 柔和提暖顶部眼皮，防止发丝投影造成闭眼顶部发灰
      const topC = [
        topSmooth[x][0] * 0.55 + botSmooth[x][0] * 0.45,
        topSmooth[x][1] * 0.55 + botSmooth[x][1] * 0.45,
        topSmooth[x][2] * 0.55 + botSmooth[x][2] * 0.45,
      ];
      const botC = botSmooth[x];
      for (let y = 0; y < bh; y++) {
        const idx = (y * bw + x) * 4;
        const span = Math.max(1, yb - yt);
        const t = Math.max(0, Math.min(1, (y - yt) / span));
        outData.data[idx] = Math.round(topC[0] + (botC[0] - topC[0]) * t);
        outData.data[idx + 1] = Math.round(topC[1] + (botC[1] - topC[1]) * t);
        outData.data[idx + 2] = Math.round(topC[2] + (botC[2] - topC[2]) * t);
        outData.data[idx + 3] = 255;
      }
    }
    skCtx.putImageData(outData, 0, 0);

    const eyeW = Math.ceil(eye.upper[6] - eye.upper[0] + 16);
    const eyeH = Math.ceil(Math.max(eye.lower[3], eye.lower[5]) - Math.min(eye.upper[3], eye.upper[5]) + 14);
    const eyeBuf = document.createElement('canvas');
    eyeBuf.width = eyeW; eyeBuf.height = eyeH;
    const eyeMask = document.createElement('canvas');
    eyeMask.width = eyeW; eyeMask.height = eyeH;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = bw; maskCanvas.height = bh;
    const compCanvas = document.createElement('canvas');
    compCanvas.width = bw; compCanvas.height = bh;

    cached = {
      iris: { canvas: ic, w, h, ox, oy },
      skin: { canvas: skinCanvas, maskCanvas, compCanvas, x: xMin, y: yMin, w: bw, h: bh },
      eye: {
        buf: eyeBuf, mask: eyeMask,
        x: Math.floor(eye.upper[0] - 8),
        y: Math.floor(Math.min(eye.upper[3], eye.upper[5]) - 5),
        w: eyeW, h: eyeH,
      },
    };
    perImg.set(eye, cached);
    return cached;
  }

  function drawTaperedLash(c2d, c, maxW, col, alpha) {
    c2d.save();
    c2d.globalAlpha = alpha;
    c2d.fillStyle = col;
    const N = 22;
    const topPts = [];
    const botPts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = evalBezierX(c, t);
      const y = evalBezierY(c, t);
      const half = Math.sin(Math.pow(t, 0.88) * Math.PI) * maxW * 0.54 + 0.35;
      topPts.push([x, y - half * 0.65]);
      botPts.push([x, y + half * 0.55]);
    }
    c2d.beginPath();
    c2d.moveTo(topPts[0][0], topPts[0][1]);
    for (let i = 1; i < topPts.length; i++) c2d.lineTo(topPts[i][0], topPts[i][1]);
    for (let i = botPts.length - 1; i >= 0; i--) c2d.lineTo(botPts[i][0], botPts[i][1]);
    c2d.closePath();
    c2d.fill();
    c2d.restore();
  }

  function drawEyeLive2D(c2d, bgImg, eye, gx, gy, b) {
    const topY = Math.min(eye.upper[1], eye.upper[3], eye.upper[5], eye.upper[7]);
    const botY = Math.max(eye.lower[1], eye.lower[3], eye.lower[5], eye.lower[7]);
    const assets = getEyeAssets(bgImg, eye);

    const hasGaze = Math.abs(gx) > 0.08 || Math.abs(gy) > 0.08;
    if (b < 0.96 && (hasGaze || b > 0.02)) {
      const eb = assets.eye;
      const mctx = eb.mask.getContext('2d');
      mctx.clearRect(0, 0, eb.w, eb.h);
      mctx.save();
      mctx.translate(-eb.x, -eb.y);
      mctx.filter = 'blur(0.75px)';
      mctx.fillStyle = '#fff';
      traceBetween(mctx, eye.upper, eye.lower);
      mctx.fill();
      mctx.restore();

      const bctx = eb.buf.getContext('2d');
      bctx.clearRect(0, 0, eb.w, eb.h);
      bctx.save();
      bctx.translate(-eb.x, -eb.y);

      const sg = bctx.createLinearGradient(0, topY, 0, botY);
      sg.addColorStop(0, eye.scleraTop);
      sg.addColorStop(0.28, eye.scleraMid);
      sg.addColorStop(1, eye.scleraBot);
      bctx.fillStyle = sg;
      bctx.fillRect(eb.x, eb.y, eb.w, eb.h);

      const leftCornerG = bctx.createLinearGradient(eye.upper[0], 0, eye.upper[0] + (eye.upper[6] - eye.upper[0]) * 0.25, 0);
      leftCornerG.addColorStop(0, 'rgba(35, 22, 18, 0.20)');
      leftCornerG.addColorStop(1, 'rgba(35, 22, 18, 0)');
      bctx.fillStyle = leftCornerG;
      bctx.fillRect(eb.x, eb.y, eb.w, eb.h);

      const sp = assets.iris;
      bctx.drawImage(sp.canvas, sp.ox + gx, sp.oy + gy);

      const castG = bctx.createLinearGradient(0, topY - 1, 0, topY + (botY - topY) * 0.30);
      castG.addColorStop(0, eye.castShadow);
      castG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bctx.fillStyle = castG;
      bctx.fillRect(eb.x, eb.y, eb.w, eb.h);
      bctx.restore();

      bctx.globalCompositeOperation = 'destination-in';
      bctx.drawImage(eb.mask, 0, 0);
      bctx.globalCompositeOperation = 'source-over';

      c2d.drawImage(eb.buf, eb.x, eb.y);
    }

    if (b > 0.015) {
      const k = 1 - (1 - b) * (1 - b);
      const curUpper = eye.upper.map((v, i) => v + (eye.shut[i] - v) * k);
      const curLower = eye.wipeBot.map((v, i) => v + (eye.shut[i] - v) * k);

      const sk = assets.skin;
      const mctx = sk.maskCanvas.getContext('2d');
      mctx.clearRect(0, 0, sk.w, sk.h);
      mctx.save();
      mctx.translate(-sk.x, -sk.y);
      mctx.filter = 'blur(1.4px)';
      mctx.fillStyle = '#fff';
      traceBetween(mctx, eye.lashTop, curUpper);
      mctx.fill();
      if (k > 0.05) {
        traceBetween(mctx, curLower, eye.wipeBot);
        mctx.fill();
      }
      mctx.restore();

      const cctx = sk.compCanvas.getContext('2d');
      cctx.clearRect(0, 0, sk.w, sk.h);
      cctx.globalCompositeOperation = 'source-over';
      cctx.drawImage(sk.maskCanvas, 0, 0);
      cctx.globalCompositeOperation = 'source-in';
      cctx.drawImage(sk.canvas, 0, 0);
      cctx.globalCompositeOperation = 'source-over';

      c2d.drawImage(sk.compCanvas, sk.x, sk.y);

      drawTaperedLash(c2d, curUpper, eye.lashWidth, eye.lashCol, Math.min(1, k * 2.3));
    }
  }

  // 绘制背景（窗景图1/图2 或 图3比框大头）+ 眼神跟随与眨眼（与透明度滑条统一合成）+ 星星点点装饰 + 思考光环
  function drawCenterStage(now) {
    const stage = ensureCenterStageCanvas();
    if (!stage) return;
    const ctx = stage.getContext('2d');
    if (!ctx) return;

    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    const isWinkMode = prefs.bgStyle === 'wink';
    const usingCustomBg = Boolean(prefs.useCustomBg && !isWinkMode && customBgImg?.complete && customBgImg.naturalWidth > 0);
    const bgImg = usingCustomBg ? customBgImg : getLoadedImage(isWinkMode ? 'winkSticker' : cfg.bgKey);
    const isLight = cfg.mode === 'light';
    const bgSolid = isLight ? '#F7F1E1' : '#171B19';
    const bgAlpha = Math.max(0.15, Math.min(0.95, prefs.bgOpacity));

    ctx.clearRect(0, 0, 1600, 1000);
    ctx.fillStyle = bgSolid;
    ctx.fillRect(0, 0, 1600, 1000);

    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = bgAlpha;
      if (isWinkMode) {
        ctx.drawImage(bgImg, 430, 80, 740, 740);
      } else if (usingCustomBg) {
        const nw = bgImg.naturalWidth;
        const nh = bgImg.naturalHeight;
        const sc = Math.max(1600 / nw, 1000 / nh);
        const dw = nw * sc;
        const dh = nh * sc;
        ctx.drawImage(bgImg, (1600 - dw) * 0.5, (1000 - dh) * 0.5, dw, dh);
      } else {
        ctx.drawImage(bgImg, 0, 0, 1600, 1000);
      }
      ctx.restore();

      if (usingCustomBg && prefs.customBgFeather) {
        const fg = ctx.createLinearGradient(540, 0, 960, 0);
        fg.addColorStop(0, bgSolid);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, 960, 1000);
        ctx.fillStyle = bgSolid;
        ctx.fillRect(0, 0, 540, 1000);
        ctx.restore();
      }

      if (prefs.eyeTracking && !isWinkMode && !usingCustomBg) {
        const gyFromNorm = (ny) => (ny < 0 ? ny * cfg.maxGyUp : ny * cfg.maxGyDown);
        if (now - lastPointerMoveAt < 2800) {
          // 鼠标近期有移动时优先跟看光标（即使 AI 思考中也保持灵动视线跟随）
          targetGazeX = mouseNormX * cfg.maxGx;
          targetGazeY = gyFromNorm(mouseNormY);
        } else if (now < typingUntil) {
          targetGazeX = -cfg.maxGx * 0.15;
          targetGazeY = cfg.maxGyDown * 0.9; // 打字时微看下方输入框
        } else if (isThinking) {
          targetGazeX = -cfg.maxGx * 0.35;
          targetGazeY = 0.6; // AI 思考时温和专注看向左侧对话区，不再上翻
        } else if (now - lastActivityAt > 25000) {
          targetGazeX = -cfg.maxGx * 0.65; // 长时间闲置平视望向左侧
          targetGazeY = 0.4;
        } else {
          targetGazeX = mouseNormX * cfg.maxGx;
          targetGazeY = gyFromNorm(mouseNormY);
        }
        gazeX += (targetGazeX - gazeX) * 0.24;
        gazeY += (targetGazeY - gazeY) * 0.24;

        // 自然眨眼周期
        if (blinkStart < 0 && now >= nextBlinkAt) {
          blinkStart = now;
        }
        let blinkAmt = 0;
        if (blinkStart >= 0) {
          const dt = now - blinkStart;
          const dur = 210;
          if (dt >= dur) {
            blinkStart = -1;
            nextBlinkAt = now + (Math.random() < 0.2 ? 320 : 3200 + Math.random() * 2800);
          } else {
            const p = dt / dur;
            blinkAmt = p < 0.45 ? p / 0.45 : (1 - p) / 0.55;
          }
        }

        if (Math.abs(gazeX) > 0.08 || Math.abs(gazeY) > 0.08 || blinkAmt > 0.015) {
          const eb = cfg.eyeBox;
          if (!eyeBoxBuf) eyeBoxBuf = document.createElement('canvas');
          if (eyeBoxBuf.width !== eb.w || eyeBoxBuf.height !== eb.h) {
            eyeBoxBuf.width = eb.w;
            eyeBoxBuf.height = eb.h;
          }
          const ectx = eyeBoxBuf.getContext('2d');
          ectx.clearRect(0, 0, eb.w, eb.h);
          ectx.save();
          ectx.drawImage(bgImg, eb.x, eb.y, eb.w, eb.h, 0, 0, eb.w, eb.h);
          ectx.translate(-eb.x, -eb.y);
          for (const eye of cfg.eyes) {
            drawEyeLive2D(ectx, bgImg, eye, gazeX, gazeY, blinkAmt);
          }
          ectx.restore();

          // 先重置眼区为纯净底色，再以完全相同的 bgAlpha 贴回，彻底杜绝任何半透明重影或透出原瞳孔
          ctx.save();
          ctx.fillStyle = bgSolid;
          ctx.fillRect(eb.x, eb.y, eb.w, eb.h);
          ctx.globalAlpha = bgAlpha;
          ctx.drawImage(eyeBoxBuf, eb.x, eb.y);
          ctx.restore();
        }
      }
    }

    // 铺满全屏背景的星星点点罗德岛 × 稀音小元素 + 窗边摇曳挂饰与流云
    drawStarryDecals(ctx, now, cfg);
    drawWindowChimeAndClouds(ctx, now, cfg, isWinkMode);

    // AI 思考中：头顶发饰旁分段渐变旋转圆环（仿晴空之室转圈环）+ 完毕星芒
    const ringPos = isWinkMode ? { x: 942, y: 255, r: 24 } : cfg.ring;
    if (isThinking) {
      const { x, y, r } = ringPos;
      const spokes = 12;
      const head = (now * 0.009) % spokes;
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowBlur = 10;
      ctx.shadowColor = cfg.accentSoft;
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.8;
      for (let i = 0; i < spokes; i++) {
        const dist = (head - i + spokes) % spokes;
        const alpha = Math.max(0.14, 0.96 - (dist / spokes) * 0.82);
        const angle = (i * Math.PI * 2) / spokes - Math.PI / 2;
        ctx.save();
        ctx.rotate(angle);
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = cfg.accent;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.46);
        ctx.lineTo(0, -r * 0.96);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else if (starBurstStart >= 0) {
      const u = (now - starBurstStart) / 850;
      if (u >= 1) {
        starBurstStart = -1;
      } else {
        const { x, y, r } = ringPos;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8 + u * 0.8;
          const dist = r * 0.8 + u * 30;
          ctx.save();
          ctx.globalAlpha = (1 - u) * 0.85;
          ctx.fillStyle = cfg.accent;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * dist, y + Math.sin(a) * dist, 3.0 * (1 - u), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  function updateHeadWhisperPos() {
    if (!headWhisperEl || headWhisperEl.style.display === 'none') return;
    const stage = document.getElementById(STAGE_CANVAS_ID);
    const rect = stage ? stage.getBoundingClientRect() : null;
    const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
    const anchor = prefs.bgStyle === 'wink' ? { x: 995, y: 245 } : (cfg.whisper || { x: 1412, y: 214 });

    let vx = window.innerWidth - 280;
    let vy = 150;
    if (rect && rect.width > 100 && rect.height > 100) {
      const scale = Math.max(rect.width / 1600, rect.height / 1000);
      const offX = rect.left + (rect.width - 1600 * scale) * 0.5;
      const offY = rect.top + (rect.height - 1000 * scale) * 0.5;
      vx = offX + anchor.x * scale;
      vy = offY + anchor.y * scale;
    }

    const bw = headWhisperEl.offsetWidth || 220;
    const bh = headWhisperEl.offsetHeight || 48;
    let left = vx;
    let top = vy - bh * 0.5;

    // 避开右侧打开的概览面板，并夹紧在可见窗区内
    const ovPanel = document.querySelector('[data-testid="overview-panel-host-gutter"]');
    if (ovPanel) {
      const ovr = ovPanel.getBoundingClientRect();
      if (ovr.width > 20 && left + bw > ovr.left - 12 && top < ovr.bottom + 10) {
        left = ovr.left - bw - 14;
      }
    }
    const minLeft = rect ? rect.left + 80 : 280;
    left = Math.max(minLeft, Math.min(window.innerWidth - bw - 18, left));
    top = Math.max(72, Math.min(window.innerHeight - bh - 160, top));
    headWhisperEl.style.left = Math.round(left) + 'px';
    headWhisperEl.style.top = Math.round(top) + 'px';
  }

  // 更新输入框上沿小人 + 小车的位置与动作（兼容对话页与新建对话主页，支持跟随文本/鼠标光标、手动滑杆与散步）
  function updateCompanionPosition(now, dt) {
    if (prefs.companionMode === 'off' || isOverlayView) return;
    const compCard = findActiveComposerCard();
    const rect = compCard?.getBoundingClientRect();

    let baseLeft = 720;
    let baseWidth = 720;
    let topY = window.innerHeight - 110;
    if (rect && rect.width > 200) {
      baseLeft = rect.left;
      baseWidth = rect.width;
      topY = rect.top;
    }

    const compW = companionEl.offsetWidth || 105;
    const usableW = Math.max(40, baseWidth - compW - 24);
    let xOffset = 12;
    let bobY = 0;
    let flip = false;

    const isHomeView = Boolean(document.querySelector('.agy-home'));
    const minProgress = isHomeView ? 0.46 : 0.04;
    if (prefs.companionMode === 'caret') {
      const ce = compCard?.querySelector('[contenteditable="true"]');
      const sel = window.getSelection();
      const isFocusedInCe = Boolean(
        ce &&
          (document.activeElement === ce || ce.contains(document.activeElement)) &&
          sel &&
          sel.rangeCount > 0 &&
          sel.anchorNode &&
          ce.contains(sel.anchorNode)
      );
      const hasLiveCaret = isFocusedInCe;

      if (hasLiveCaret) {
        if (isFocusedInCe) {
          const liveX = measureCaretClientX(compCard);
          if (liveX != null && Number.isFinite(liveX)) lastCaretClientX = liveX;
        }
        let targetProg = isHomeView ? 0.56 : 0.14;
        if (lastCaretClientX != null) {
          targetProg = Math.max(0.02, Math.min(0.96, (lastCaretClientX - (baseLeft + 12) - compW * 0.42) / usableW));
        }
        const delta = targetProg - caretProgress;
        const prev = caretProgress;
        caretProgress += delta * Math.min(1, dt * 0.016 + 0.18);
        walkProgress = caretProgress; // 失焦转散步时无缝衔接，不瞬移
        if (Math.abs(delta) > 0.008) {
          flip = delta < 0;
          bobY = Math.abs(Math.sin(now * 0.012)) * -2.6;
        } else if (now < typingUntil) {
          bobY = Math.sin(now * 0.010) * 1.3;
        } else {
          bobY = Math.sin(now * 0.0022) * 0.8;
          flip = caretProgress < prev;
        }
        xOffset = 12 + usableW * caretProgress;
      } else {
        // 输入框没光标时，从当前停靠位置无缝切为悠闲散步；有光标后再立刻走回光标处
        if (walkProgress < minProgress) walkProgress = minProgress;
        walkProgress += walkDir * dt * 0.000032;
        if (walkProgress >= 0.94) { walkProgress = 0.94; walkDir = -1; }
        if (walkProgress <= minProgress) { walkProgress = minProgress; walkDir = 1; }
        caretProgress = walkProgress;
        bobY = Math.abs(Math.sin(now * 0.006)) * -3.5;
        flip = walkDir < 0;
        xOffset = 12 + usableW * walkProgress;
      }
    } else if (prefs.companionMode === 'slider') {
      const p = Math.max(0.04, Math.min(0.96, prefs.companionPos ?? 0.25));
      xOffset = 12 + usableW * p;
      bobY = Math.sin(now * 0.0024) * 0.9;
      flip = p > 0.65;
    } else if (prefs.companionMode === 'left') {
      xOffset = isHomeView ? 12 + usableW * 0.46 : 16;
    } else if (prefs.companionMode === 'center') {
      xOffset = 12 + usableW * (isHomeView ? 0.65 : 0.5);
    } else if (prefs.companionMode === 'right') {
      xOffset = 12 + usableW;
      flip = true;
    } else if (prefs.companionMode === 'doze') {
      xOffset = 12 + usableW * (isHomeView ? 0.52 : 0.12);
    } else {
      // 'walk'：打字时停步朝向输入框，平时慢悠悠散步（主页避开左侧“此计算机/项目”按钮）
      if (walkProgress < minProgress) walkProgress = minProgress;
      if (now < typingUntil) {
        bobY = Math.sin(now * 0.008) * 1.2;
      } else {
        walkProgress += walkDir * dt * 0.000032; // 树懒慢节奏散步
        if (walkProgress >= 0.94) { walkProgress = 0.94; walkDir = -1; }
        if (walkProgress <= minProgress) { walkProgress = minProgress; walkDir = 1; }
        bobY = Math.abs(Math.sin(now * 0.006)) * -3.5;
        flip = walkDir < 0;
      }
      xOffset = 12 + usableW * walkProgress;
    }

    companionEl.style.left = Math.round(baseLeft + xOffset) + 'px';
    companionEl.style.top = Math.round(topY - (companionEl.offsetHeight || 68) + 3 + bobY) + 'px';
    chibiImgEl.style.transform = flip ? 'scaleX(-1)' : 'scaleX(1)';
    roverImgEl.style.transform = flip ? 'scaleX(-1)' : 'scaleX(1)';
  }

  // 轻量粒子（原皮夜间：荧光绿/暖金慢光斑；别枝日常：秋叶飘落）
  const canvas = layer.querySelector('#ag-scene-particles');
  const pCtx = canvas.getContext('2d');
  const particles = Array.from({ length: 14 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 3 + Math.random() * 4.5,
    vy: 0.00015 + Math.random() * 0.00022,
    vx: (Math.random() - 0.5) * 0.00012,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.14 + Math.random() * 0.16,
  }));

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function tickFrame(now) {
    const dt = Math.min(50, Math.max(0, now - lastTime));
    lastTime = now;

    if (!isOverlayView) {
      drawCenterStage(now);
      updateCompanionPosition(now, dt);
      updateHeadWhisperPos();
    }

    if (prefs.showAmbience && !isOverlayView && pCtx) {
      const w = canvas.width;
      const h = canvas.height;
      pCtx.clearRect(0, 0, w, h);
      const isBetsushi = prefs.skin === 'betsushi';
      const isDefaultDay = prefs.skin === 'defaultDay';
      for (const p of particles) {
        p.y += isBetsushi ? p.vy * 1.3 : -p.vy * 0.65;
        p.x += Math.sin(now * 0.0006 + p.phase) * 0.00015 + p.vx;
        if (p.y > 1.05) p.y = -0.05;
        if (p.y < -0.05) p.y = 1.05;
        if (p.x > 1.05) p.x = -0.05;
        if (p.x < -0.05) p.x = 1.05;

        const px = p.x * w;
        const py = p.y * h;
        pCtx.save();
        pCtx.globalAlpha = p.alpha;
        if (isBetsushi) {
          pCtx.translate(px, py);
          pCtx.rotate(Math.sin(now * 0.001 + p.phase) * 0.8);
          pCtx.fillStyle = p.phase > 3.1 ? '#E89BAE' : '#8CA63C';
          pCtx.beginPath();
          pCtx.ellipse(0, 0, p.r * 1.25, p.r * 0.6, 0, 0, Math.PI * 2);
          pCtx.fill();
        } else {
          pCtx.fillStyle = isDefaultDay ? (p.phase > 3.1 ? '#E5C07B' : '#7FA638') : (p.phase > 3.1 ? '#E5C07B' : '#9BC44D');
          pCtx.beginPath();
          pCtx.arc(px, py, p.r * 1.5, 0, Math.PI * 2);
          pCtx.fill();
        }
        pCtx.restore();
      }
    } else if (pCtx) {
      pCtx.clearRect(0, 0, canvas.width, canvas.height);
    }

    rafId = requestAnimationFrame(tickFrame);
  }
  rafId = requestAnimationFrame(tickFrame);

  let userOpenedOverview = false;
  let lastOverviewToggleAt = 0;
  let lastHref = location.href;

  function onOverviewToggleClick(e) {
    if (!e.isTrusted) return;
    const tog = e.target?.closest?.('[data-testid="toggle-overview-panel"]');
    if (!tog) return;
    setTimeout(() => {
      userOpenedOverview = Boolean(document.querySelector('[data-testid="overview-panel-host-gutter"]'));
    }, 50);
  }
  document.addEventListener('click', onOverviewToggleClick, true);

  function syncOverviewPanel(forceCollapse = false) {
    if (!prefs.autoHideOverview || (!forceCollapse && userOpenedOverview)) return;
    const now = performance.now();
    if (!forceCollapse && now - lastOverviewToggleAt < 650) return;
    const ovPanel = document.querySelector('[data-testid="overview-panel-host-gutter"]');
    const togBtn = document.querySelector('[data-testid="toggle-overview-panel"]');
    if (ovPanel && togBtn) {
      lastOverviewToggleAt = now;
      togBtn.click();
    }
  }

  function checkDomState() {
    if (location.href !== lastHref) {
      lastHref = location.href;
      userOpenedOverview = false;
    }
    const hasStopBtn = Boolean(
      document.querySelector(
        '[data-testid="input-cancel-button"], [data-tooltip-id="input-send-button-cancel-tooltip"], [data-testid="permissions-selector-trigger"][aria-label*="正在运行"], [data-testid="permissions-selector-trigger"][aria-label*="running" i], button[aria-label*="Stop" i], button[aria-label*="停止" i], [data-testid*="stop" i]'
      )
    );
    const largeDialog = [...document.querySelectorAll('[role="dialog"]')].some((d) => {
      const r = d.getBoundingClientRect();
      return r.width > 420 && r.height > 320;
    });
    const hasSettingsOverlay = largeDialog || /^\/(view|settings)\b/i.test(location.pathname) || /settings/i.test(location.pathname);

    let dirty = false;
    if (prefs.autoDayNight) {
      const targetAutoSkin = resolveAutoDayNightSkin(prefs);
      if (targetAutoSkin !== prefs.skin) {
        prefs.skin = targetAutoSkin;
        savePrefs(prefs);
        dirty = true;
      }
    }
    const now = performance.now();
    if (hasStopBtn !== isThinking) {
      if (isThinking && !hasStopBtn) {
        starBurstStart = now;
        if (prefs.showWhispers && now - lastWhisperAt > 10000) {
          showHeadWhisper('done');
        }
      } else if (!isThinking && hasStopBtn) {
        if (prefs.showWhispers && now - lastWhisperAt > 16000 && Math.random() < 0.78) {
          showHeadWhisper('thinking');
        }
      }
      isThinking = hasStopBtn;
      const cfg = SKIN_CONFIG[prefs.skin] || SKIN_CONFIG.betsushi;
      hudTextEl.textContent = isThinking ? `${cfg.hudText} · REC` : cfg.hudText;
    } else if (isThinking && prefs.showWhispers && now - lastWhisperAt > 36000) {
      showHeadWhisper('thinking');
    }
    if (hasSettingsOverlay !== isOverlayView) {
      isOverlayView = hasSettingsOverlay;
      dirty = true;
    }
    ensureCenterStageCanvas();
    syncCustomIcons();
    syncOverviewPanel(false);
    syncPulseBarShadowTheme();
    if (dirty) syncUi();
  }

  domObserver = new MutationObserver(checkDomState);
  domObserver.observe(document.body, { childList: true, subtree: true });

  const autoSkinTimer = setInterval(() => {
    if (prefs.autoDayNight) {
      const target = resolveAutoDayNightSkin(prefs);
      if (target !== prefs.skin) {
        prefs.skin = target;
        savePrefs(prefs);
        syncUi();
      }
    }
  }, 60000);

  checkDomState();
  syncUi();

  window[GLOBAL_KEY] = {
    destroy() {
      try { cancelAnimationFrame(rafId); } catch (_) {}
      try { clearTimeout(bubbleTimer); } catch (_) {}
      try { clearTimeout(snapTimer); } catch (_) {}
      try { clearTimeout(whisperTimer); } catch (_) {}
      try { clearInterval(autoSkinTimer); } catch (_) {}
      try { domObserver?.disconnect(); } catch (_) {}
      try { document.removeEventListener('click', onOverviewToggleClick, true); } catch (_) {}
      try { window.removeEventListener('resize', resizeCanvas); } catch (_) {}
      try { window.removeEventListener('pointermove', onPointerMove); } catch (_) {}
      try { window.removeEventListener('keydown', onKeyInput); } catch (_) {}
      try { document.removeEventListener('selectionchange', onCaretUpdate, true); } catch (_) {}
      try { document.removeEventListener('input', onCaretUpdate, true); } catch (_) {}
      try { document.removeEventListener('keyup', onCaretUpdate, true); } catch (_) {}
      try { document.removeEventListener('mouseup', onCaretUpdate, true); } catch (_) {}
      try { document.removeEventListener('focusin', onCaretUpdate, true); } catch (_) {}
      try {
        document.documentElement.classList.remove('ag-scene-icons-on');
        document.querySelectorAll('svg.ag-scene-duo-icon').forEach((n) => n.remove());
        document.querySelectorAll('svg[data-ag-scene-orig-svg]').forEach((n) => n.removeAttribute('data-ag-scene-orig-svg'));
      } catch (_) {}
      try { document.getElementById(STAGE_CANVAS_ID)?.remove(); } catch (_) {}
      try { document.getElementById('ag-scene-wp-fallback')?.remove(); } catch (_) {}
      try { document.getElementById('ag-prism-pulse-bar')?.shadowRoot?.getElementById('ag-scene-pulse-shadow-fix')?.remove(); } catch (_) {}
      try {
        if (adoptedSheet && Array.isArray(document.adoptedStyleSheets)) {
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== adoptedSheet);
        }
      } catch (_) {}
      try { styleEl.remove(); } catch (_) {}
      try { layer.remove(); } catch (_) {}
      try { delete window[GLOBAL_KEY]; } catch (_) {}
    },
    setSkin(skin) {
      if (SKIN_CONFIG[skin]) {
        prefs.skin = skin;
        savePrefs(prefs);
        syncUi();
      }
    },
    showWhisper(text, forceEaster = false) {
      showHeadWhisper('done', text || '', true, Boolean(forceEaster));
    },
    getPrefs() {
      return { ...prefs };
    },
    drainClientState() {
      if (!clientSyncDirty && !customBgSyncDirty) return null;
      const out = {
        prefs: { ...prefs },
        ...(customBgSyncDirty ? { customBgDataUrl } : {}),
      };
      clientSyncDirty = false;
      customBgSyncDirty = false;
      return out;
    },
    async applyExternalState(ext = {}) {
      applyingExternalState = true;
      try {
        if (ext.prefs && typeof ext.prefs === 'object') {
          const prevSkin = prefs.skin;
          prefs = {
            ...DEFAULT_PREFS,
            ...prefs,
            ...ext.prefs,
            shots: Array.isArray(ext.prefs.shots) ? ext.prefs.shots.slice(0, 8) : prefs.shots,
          };
          if (prefs.autoDayNight) {
            prefs.skin = resolveAutoDayNightSkin(prefs);
          }
          if (prefs.autoHideOverview && !userOpenedOverview) {
            syncOverviewPanel(false);
          }
          savePrefs(prefs, false);
          if (prefs.skin !== prevSkin) {
            const speechMap = {
              betsushi: '……切换为「别枝 · 日常」了，春天的樱庭与黄白纸页很柔和吧。',
              defaultDay: '……切换为「原皮 · 日常」了，晴空下的风铃和铃兰也很可爱呢。',
              default: '……切换为「原皮 · 夜间」了，月光暗房里适合静静写代码。',
            };
            showSpeech(speechMap[prefs.skin] || speechMap.betsushi);
          }
        }
        if (typeof ext.customBgDataUrl === 'string' && ext.customBgDataUrl) {
          await saveCustomBgToIdb(ext.customBgDataUrl);
          applyCustomBgDataUrl(ext.customBgDataUrl);
        } else if (ext.clearCustomBg) {
          applyCustomBgDataUrl('');
        }
        syncUi();
        if (ext.command === 'snap') triggerCompanionShot();
        else if (ext.command === 'whisper') showHeadWhisper('done', '', true);
        else if (ext.command === 'togglePanel') {
          prefs.panelOpen = !prefs.panelOpen;
          savePrefs(prefs, false);
          syncUi();
        }
      } finally {
        applyingExternalState = false;
      }
    },
  };
})();
