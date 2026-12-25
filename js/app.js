import { vertigoApp, THEMES } from './classic-city.js';
import { createAmbientMusicController } from './music.js';

const STORAGE_KEYS = {
  config: 'vertigo-showcase-config-v3',
  explore: 'vertigo-showcase-explore-v2',
  shareUrl: 'vertigo-showcase-share-url-v2',
  language: 'vertigo-showcase-language-v1'
};

const THEME_META_COLORS = { paper: '#E8E3D9', blueprint: '#0D3553', night: '#0F131B' };

const FALLBACK_CONTENT_ZH = {
  title: '错视之城',
  subtitle: '一座同时向三个方向生长的互动城市',
  author: '数字互动艺术成果',
  description: '这件作品以程序化建模重现“多重力错视空间”：楼梯、拱门、阳台与居民在三个方向同时生长。它不是一段预先录好的动画，而是一座每次打开都会重新生成的三维城市。',
  tags: ['3D 交互', '程序生成', '数字艺术', '手机体验']
};

const FALLBACK_CONTENT_EN = {
  title: 'City of Vertigo',
  subtitle: 'An interactive city that grows in three directions at once',
  author: 'Interactive Digital Art Showcase',
  description: 'This interactive installation recreates a multi-gravity optical illusion through procedural modeling: stairways, arches, balconies and inhabitants grow along three axes at once. It is not a pre-recorded animation, but a three-dimensional city rebuilt every time you open it.',
  tags: ['3D Interaction', 'Generative Art', 'Digital Art', 'Mobile Experience']
};

const TASKS = ['enter', 'rotate', 'zoom', 'regenerate', 'theme', 'share'];

const THEME_LABELS = {
  paper: { zh: '纸本手稿', en: 'Paper' },
  blueprint: { zh: '蓝晒建筑', en: 'Blueprint' },
  night: { zh: '夜光城市', en: 'Night' }
};

const VIEW_LABELS = {
  zh: ['斜俯视', '正俯视', '低机位', '侧逆光'],
  en: ['Diagonal', 'Top-down', 'Low Angle', 'Side Light']
};

const UI_TEXT = {
  zh: {
    siteTitleSuffix: '互动数字艺术成果',
    brandOverline: '互动 3D 展项',
    infoButton: '作品介绍', infoButtonAria: '查看作品介绍与探索任务',
    shareButton: '扫码打开', shareButtonAria: '生成二维码并用手机扫码打开',
    languageAria: '切换到英文字幕', languageSwitched: '已切换为中文',
    heroIndex: '互动数字展项', creditLabel: '创作', figuresLabel: '动态居民',
    gestureOrbit: '单指 360° 环绕', gestureZoom: '双指缩放', gestureTap: '轻点重生成',
    dockAria: '场景操作', newCity: '换一座城', changeView: '切换视角',
    autoRotateOn: '自动旋转', autoRotateOff: '已暂停',
    worldStatus: '第 {generation} 座城市 · {inhabitants} 位居民',
    aboutEyebrow: '关于这件作品', structuresLabel: '建筑单元', residentsLabel: '动态居民', gravityLabel: '重力方向', tagsAria: '作品标签',
    howEyebrow: '玩法说明', howTitle: '怎么玩',
    how1Title: '360° 拨动旋转', how1Body: '单指按住屏幕左右拨动，可连续环绕城市一整圈；上下拨动改变俯仰角度，松手后带惯性滑动。',
    how2Title: '捏合缩放', how2Body: '双指捏合或滚动滚轮，拉近查看居民、楼梯与建筑细节。',
    how3Title: '轻点重生成', how3Body: '点击场景空白处，或按“换一座城”，生成一座全新的随机城市。',
    how4Title: '切换视角与主题', how4Body: '用底部按钮切换四个构图视角与三套视觉主题，也可以开关自动旋转和背景音乐。',
    exploreEyebrow: '你的探索', exploreTitle: '探索记录', exploreNote: '探索记录只保存在当前设备，不会上传任何个人信息。',
    musicLabel: '背景音乐', musicCredit: '《悬城回声》 · 原创程序合成', editInfoButton: '编辑展示信息',
    closeInfoAria: '关闭作品介绍', closeEditAria: '关闭编辑展示信息', closeShareAria: '关闭扫码分享',
    editEyebrow: '把它变成你的作品', editTitle: '编辑展示信息', editSubtitle: '把默认内容替换成你的成果名称、署名和介绍，中英文内容可以分别编辑。',
    editContentLanguage: '编辑语言', editLangZh: '中文内容', editLangEn: '英文内容',
    editTitleLabel: '成果标题', editSubtitleLabel: '副标题', editAuthorLabel: '作者 / 署名', editThemeLabel: '默认主题',
    themePaper: '纸本手稿', themeBlueprint: '蓝晒建筑', themeNight: '夜光城市',
    editDescriptionLabel: '作品简介', editTagsLabel: '展示标签（用逗号分隔）',
    editNote: '保存后先作为当前设备的个性化预览。要让所有访客看到相同内容，请展开下方“发布用配置”，把内容写入 <code>site-config.js</code>，或把修改结果发给制作者。',
    resetDefaults: '恢复默认', saveChanges: '保存修改', publishConfig: '发布用配置', configOutputAria: '发布用配置代码', copyConfig: '复制配置代码',
    shareEyebrow: '分享这座城', shareTitle: '扫码打开这座城', shareDescription: '让朋友用手机相机或微信扫一扫。每个人打开后都会生成一座不同的随机城市，并可自由旋转、缩放、换主题和重新生成。',
    shareUrlLabel: '扫码打开地址', copyLink: '复制链接', systemShare: '系统分享', scanCaption: '扫码进入',
    loadingTitle: '正在搭建错视之城', loadingSub: '生成楼梯、拱门与三向重力居民',
    fallbackEyebrow: '需要 WEBGL', fallbackTitle: '当前浏览器无法显示 3D 场景', fallbackText: '请使用最新版 Chrome、Safari、Edge 或微信内置浏览器，并确认已开启硬件加速后重新打开。', reload: '重新加载',
    task_enter: '进入城市', task_rotate: '旋转视角', task_zoom: '缩放观察', task_regenerate: '换一座城', task_theme: '切换主题', task_share: '分享二维码',
    view_0: '斜俯视', view_1: '正俯视', view_2: '低机位', view_3: '侧逆光',
    explorePlus: '探索 +1：{task}', cityGenerated: '第 {generation} 座城已生成 · {inhabitants} 位居民', exploreCityGenerated: '探索 +1：第 {generation} 座城已生成 · {inhabitants} 位居民',
    themeSwitched: '已切换为「{theme}」主题', exploreThemeSwitched: '探索 +1：已切换为「{theme}」主题', viewSwitched: '视角已切换：{view}', autoOn: '自动旋转已开启', autoOff: '自动旋转已暂停',
    linkCopied: '链接已复制，可以发给朋友了', copyFailed: '复制失败，请长按地址手动复制', fillCompleteUrl: '请先填写可访问的完整网址', shareFallbackText: '来看看这座互动城市',
    shareUnsupportedCopied: '当前浏览器不支持系统分享，已复制链接', shareUnsupported: '当前浏览器不支持系统分享',
    titleRequired: '请填写成果标题', infoSavedLocal: '展示信息已保存到当前浏览器', defaultsRestored: '已恢复默认展示信息', configCopied: '发布用配置已复制', configCopyFailed: '复制失败，请手动选择代码复制', musicLoadFailed: '背景音乐加载失败，可点击音乐按钮重试',
    shareLocalHint: '这是本机地址，手机扫码无法访问。启动本地服务器时页面会自动使用局域网地址；部署到公网后则会自动使用公网地址。',
    shareLanHint: '局域网二维码：手机需要连接同一 Wi-Fi，扫码即可打开。要让任何地方的访客都能打开，需要发布到公网。',
    sharePublicHint: '公网二维码：任何人用手机扫一扫，都可以直接打开并操作。',
    qrInvalidInput: '请输入以 http:// 或 https:// 开头的完整网址', qrInvalidHint: '请输入可访问的完整网址，例如 https://example.com/',
    qrErrorText: '二维码生成失败，请直接复制上方链接。', qrErrorHint: '二维码组件未能加载，但链接仍可正常复制和分享。', qrAria: '扫码打开：{title}'
  },
  en: {
    siteTitleSuffix: 'Interactive Digital Art Showcase', brandOverline: 'INTERACTIVE 3D EXHIBIT',
    infoButton: 'About', infoButtonAria: 'View artwork information and exploration tasks', shareButton: 'Scan', shareButtonAria: 'Generate a QR code and open on a phone',
    languageAria: 'Switch to Chinese captions', languageSwitched: 'Captions switched to English', heroIndex: 'INTERACTIVE INSTALLATION', creditLabel: 'CREDIT', figuresLabel: 'LIVING FIGURES',
    gestureOrbit: 'Drag to orbit 360°', gestureZoom: 'Pinch to zoom', gestureTap: 'Tap to regenerate', dockAria: 'Scene controls', newCity: 'New City', changeView: 'Change View', autoRotateOn: 'Auto Rotate', autoRotateOff: 'Paused',
    worldStatus: 'City {generation} · {inhabitants} figures', aboutEyebrow: 'ABOUT THE WORK', structuresLabel: 'Structures', residentsLabel: 'Animated Figures', gravityLabel: 'Gravity Axes', tagsAria: 'Artwork tags',
    howEyebrow: 'HOW TO EXPLORE', howTitle: 'How to Play',
    how1Title: '360° Touch Orbit', how1Body: 'Drag with one finger to circle the city continuously; drag vertically to tilt the camera. Release to let inertia carry the motion.',
    how2Title: 'Pinch to Zoom', how2Body: 'Pinch with two fingers or use the mouse wheel to inspect figures, stairways and architectural details.',
    how3Title: 'Tap to Regenerate', how3Body: 'Tap an empty part of the scene or press “New City” to generate a completely new random city.',
    how4Title: 'Views, Themes & Sound', how4Body: 'Use the bottom dock to switch between four camera views and three visual themes, or toggle auto-rotation and the original soundtrack.',
    exploreEyebrow: 'YOUR JOURNEY', exploreTitle: 'Exploration', exploreNote: 'Exploration progress is stored only on this device. No personal data is uploaded.',
    musicLabel: 'MUSIC', musicCredit: '“Echoes of the Vertical City” · Original Procedural Score', editInfoButton: 'Edit Display Info',
    closeInfoAria: 'Close artwork information', closeEditAria: 'Close display information editor', closeShareAria: 'Close QR sharing',
    editEyebrow: 'MAKE IT YOURS', editTitle: 'Edit Display Info', editSubtitle: 'Replace the default text with your own title, credit and description. Chinese and English content are edited separately.',
    editContentLanguage: 'Content Language', editLangZh: 'Chinese content', editLangEn: 'English content',
    editTitleLabel: 'Title', editSubtitleLabel: 'Subtitle', editAuthorLabel: 'Author / Credit', editThemeLabel: 'Default Theme', themePaper: 'Paper', themeBlueprint: 'Blueprint', themeNight: 'Night',
    editDescriptionLabel: 'Description', editTagsLabel: 'Tags (comma separated)',
    editNote: 'Changes are first saved as a preview on this device. To show the same content to every visitor, open “Publish Config” below and write the code into <code>site-config.js</code>, then redeploy.',
    resetDefaults: 'Reset to Defaults', saveChanges: 'Save Changes', publishConfig: 'Publish Config', configOutputAria: 'Publish configuration code', copyConfig: 'Copy Config',
    shareEyebrow: 'SHARE THE CITY', shareTitle: 'Scan to Open', shareDescription: 'Ask a friend to scan with their phone camera or WeChat. Everyone gets a different random city that can be orbited, zoomed, re-themed and regenerated freely.',
    shareUrlLabel: 'QR Destination URL', copyLink: 'Copy Link', systemShare: 'Share', scanCaption: 'SCAN TO ENTER',
    loadingTitle: 'Building the City of Vertigo', loadingSub: 'Generating stairways, arches and three gravities',
    fallbackEyebrow: 'WEBGL REQUIRED', fallbackTitle: 'This browser cannot display the 3D scene', fallbackText: 'Please use a recent version of Chrome, Safari, Edge or the in-app WeChat browser with hardware acceleration enabled, then reload.', reload: 'Reload',
    task_enter: 'Enter the City', task_rotate: 'Orbit the View', task_zoom: 'Zoom In', task_regenerate: 'Generate a City', task_theme: 'Change Theme', task_share: 'Share the QR',
    view_0: 'Diagonal', view_1: 'Top-down', view_2: 'Low Angle', view_3: 'Side Light',
    explorePlus: 'Explored +1: {task}', cityGenerated: 'City {generation} generated · {inhabitants} figures', exploreCityGenerated: 'Explored +1: City {generation} generated · {inhabitants} figures',
    themeSwitched: 'Theme changed to “{theme}”', exploreThemeSwitched: 'Explored +1: Theme changed to “{theme}”', viewSwitched: 'View: {view}', autoOn: 'Auto-rotate on', autoOff: 'Auto-rotate paused',
    linkCopied: 'Link copied — ready to share', copyFailed: 'Copy failed. Press and hold the URL to copy it manually.', fillCompleteUrl: 'Please enter a complete, accessible URL first', shareFallbackText: 'Come explore this interactive city',
    shareUnsupportedCopied: 'System sharing is unavailable; the link has been copied instead', shareUnsupported: 'System sharing is not supported in this browser',
    titleRequired: 'Please enter a title', infoSavedLocal: 'Display information saved to this browser', defaultsRestored: 'Default display information restored', configCopied: 'Publish configuration copied', configCopyFailed: 'Copy failed. Select the code and copy it manually.', musicLoadFailed: 'Music failed to load. Tap the music button to retry.',
    shareLocalHint: 'This is a local-only address and cannot be opened by another phone. Start the local server to use a LAN URL, or deploy publicly to use a public URL.',
    shareLanHint: 'LAN QR code: the phone must be on the same Wi-Fi. Publish to a public host so anyone can scan it from anywhere.',
    sharePublicHint: 'Public QR code: anyone can scan it with a phone to open and interact immediately.',
    qrInvalidInput: 'Enter a complete URL beginning with http:// or https://', qrInvalidHint: 'Enter an accessible URL, for example https://example.com/',
    qrErrorText: 'QR generation failed. Copy the URL above instead.', qrErrorHint: 'The QR component could not load, but the link can still be copied and shared.', qrAria: 'Scan to open: {title}'
  }
};

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

const elements = {
  musicBtn: $('#musicBtn'), musicBtnLabel: $('#musicBtnLabel'),
  langBtn: $('#langBtn'), langZh: $('.lang-zh'), langEn: $('.lang-en'),
  infoBtn: $('#infoBtn'), shareBtn: $('#shareBtn'), regenBtn: $('#regenBtn'),
  viewBtn: $('#viewBtn'), themeBtn: $('#themeBtn'), themeBtnLabel: $('#themeBtnLabel'),
  autoBtn: $('#autoBtn'), autoBtnLabel: $('#autoBtnLabel'),
  heroResidents: $('#heroResidents'), statStructures: $('#statStructures'), statResidents: $('#statResidents'), worldStatus: $('#worldStatus'),
  tagList: $('#tagList'), taskChips: $('#taskChips'), exploreProgress: $('#exploreProgress'), exploreBar: $('#exploreBar'),
  editBtn: $('#editBtn'), editForm: $('#editForm'), editContentLanguage: $('#editContentLanguage'),
  editTitleInput: $('#editTitleInput'), editSubtitleInput: $('#editSubtitleInput'), editAuthorInput: $('#editAuthorInput'),
  editDescriptionInput: $('#editDescriptionInput'), editTagsInput: $('#editTagsInput'), editThemeInput: $('#editThemeInput'),
  resetConfigBtn: $('#resetConfigBtn'), configOutput: $('#configOutput'), copyConfigBtn: $('#copyConfigBtn'),
  modalLayer: $('#modalLayer'), infoModal: $('#infoModal'), editModal: $('#editModal'), shareModal: $('#shareModal'),
  qrCode: $('#qrCode'), shareUrlInput: $('#shareUrlInput'), qrHint: $('#qrHint'), copyLinkBtn: $('#copyLinkBtn'), nativeShareBtn: $('#nativeShareBtn'),
  toast: $('#toast'), gestureHint: $('#gestureHint'), loadingScreen: $('#loadingScreen'), webglFallback: $('#webglFallback')
};

let uiLanguage = loadLanguage();
let editContentLanguage = uiLanguage;
let config = loadConfig();
let explore = loadExplore();
let currentInfo = null;
let activeModal = null;
let lastFocusedElement = null;
let toastTimer = 0;
let hintTimer = 0;
let qrInputTimer = 0;
let shareUrlValue = '';
let musicController = null;

function t(key, vars = {}) {
  const dictionary = UI_TEXT[uiLanguage] || UI_TEXT.zh;
  const template = dictionary[key] ?? UI_TEXT.zh[key] ?? key;
  return String(template).replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

function loadLanguage() {
  try { return localStorage.getItem(STORAGE_KEYS.language) === 'en' ? 'en' : 'zh'; } catch (error) { return 'zh'; }
}

function saveLanguage() {
  try { localStorage.setItem(STORAGE_KEYS.language, uiLanguage); } catch (error) { /* 忽略 */ }
}

function rawSiteConfig() {
  return window.SITE_CONFIG && typeof window.SITE_CONFIG === 'object' ? window.SITE_CONFIG : {};
}

function defaultConfig() { return normalizeConfig(rawSiteConfig()); }

function loadConfig() {
  const defaults = defaultConfig();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.config);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const mergedEnglish = { ...defaults.translations.en, ...((parsed.translations && parsed.translations.en) || {}) };
    return normalizeConfig({ ...defaults, ...parsed, translations: { en: mergedEnglish } });
  } catch (error) {
    return defaults;
  }
}

function sanitizeContent(input, fallback) {
  const source = input && typeof input === 'object' ? input : {};
  let rawTags;
  if (Array.isArray(source.tags)) rawTags = source.tags;
  else if (typeof source.tags === 'string') rawTags = source.tags.split(/[,，]/);
  else rawTags = fallback.tags.slice();
  const tags = rawTags.map(tag => String(tag).trim()).filter(Boolean).slice(0, 8);
  return {
    title: cleanText(source.title, fallback.title, 48) || fallback.title,
    subtitle: cleanText(source.subtitle, fallback.subtitle, 96),
    author: cleanText(source.author, fallback.author, 48),
    description: cleanText(source.description, fallback.description, 420),
    tags: tags.length ? tags : fallback.tags.slice()
  };
}

function normalizeConfig(input) {
  const source = input && typeof input === 'object' ? input : {};
  const zh = sanitizeContent(source, FALLBACK_CONTENT_ZH);
  const enSource = source.translations && source.translations.en ? source.translations.en : {};
  const en = sanitizeContent(enSource, FALLBACK_CONTENT_EN);
  return {
    ...zh,
    theme: typeof source.theme === 'string' && source.theme in THEMES ? source.theme : 'paper',
    publicUrl: normalizeOptionalUrl(source.publicUrl),
    translations: { en }
  };
}

function cleanText(value, fallback = '', maxLength = 200) {
  if (typeof value !== 'string') return fallback;
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (error) {
    return false;
  }
}

function normalizeOptionalUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return isHttpUrl(trimmed) ? trimmed : '';
}

function saveConfig() {
  try { localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(config)); } catch (error) { /* 忽略 */ }
}

function getLocalizedContent(language = uiLanguage) {
  if (language === 'en') return config.translations.en;
  return { title: config.title, subtitle: config.subtitle, author: config.author, description: config.description, tags: config.tags };
}

function getContentForLanguage(language) {
  const source = getLocalizedContent(language);
  return { ...source, tags: source.tags.slice() };
}

function loadExplore() {
  const valid = new Set(TASKS);
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.explore) || '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter(id => valid.has(id)) : []);
  } catch (error) {
    return new Set();
  }
}

function saveExplore() {
  try { localStorage.setItem(STORAGE_KEYS.explore, JSON.stringify(Array.from(explore))); } catch (error) { /* 忽略 */ }
}

function getTaskLabel(taskId) { return t('task_' + taskId); }

function getThemeLabel(themeKey) {
  const labels = THEME_LABELS[themeKey] || THEME_LABELS.paper;
  return labels[uiLanguage] || labels.zh;
}

function getViewLabel(index) {
  const labels = VIEW_LABELS[uiLanguage] || VIEW_LABELS.zh;
  return labels[index] || labels[0];
}

function applyStaticTranslations() {
  $$('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
  $$('[data-i18n-html]').forEach(node => { node.innerHTML = t(node.dataset.i18nHtml); });
  $$('[data-i18n-aria]').forEach(node => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  document.documentElement.lang = uiLanguage === 'zh' ? 'zh-CN' : 'en';
  if (elements.tagList) elements.tagList.setAttribute('aria-label', t('tagsAria'));
}

function updateLanguageButton() {
  const isZh = uiLanguage === 'zh';
  if (elements.langZh) elements.langZh.classList.toggle('is-active', isZh);
  if (elements.langEn) elements.langEn.classList.toggle('is-active', !isZh);
  if (elements.langBtn) {
    elements.langBtn.setAttribute('aria-label', t('languageAria'));
    elements.langBtn.title = t('languageAria');
  }
}

function applyConfigToPage() {
  const content = getLocalizedContent();
  $$('[data-bind]').forEach(node => {
    const key = node.dataset.bind;
    if (typeof content[key] === 'string') node.textContent = content[key];
  });
  document.title = content.title + ' · ' + t('siteTitleSuffix');
  const descriptionMeta = document.querySelector('meta[name="description"]');
  if (descriptionMeta && content.description) descriptionMeta.setAttribute('content', content.description);
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', THEME_META_COLORS[config.theme] || THEME_META_COLORS.paper);
  elements.tagList.replaceChildren();
  content.tags.forEach(tag => {
    const span = document.createElement('span');
    span.className = 'tag';
    span.textContent = tag;
    elements.tagList.appendChild(span);
  });
  elements.qrCode.setAttribute('aria-label', t('qrAria', { title: content.title }));
  updateConfigOutput();
}

function fillEditForm(language = editContentLanguage) {
  if (!elements.editForm) return;
  const content = getContentForLanguage(language);
  elements.editContentLanguage.value = language;
  elements.editTitleInput.value = content.title;
  elements.editSubtitleInput.value = content.subtitle;
  elements.editAuthorInput.value = content.author;
  elements.editDescriptionInput.value = content.description;
  elements.editTagsInput.value = content.tags.join(uiLanguage === 'zh' ? '，' : ', ');
  elements.editThemeInput.value = config.theme;
}

function serializeConfig() {
  const tagsZh = config.tags.map(tag => JSON.stringify(tag)).join(', ');
  const en = config.translations.en;
  const tagsEn = en.tags.map(tag => JSON.stringify(tag)).join(', ');
  return [
    'window.SITE_CONFIG = Object.freeze({',
    '  title: ' + JSON.stringify(config.title) + ',',
    '  subtitle: ' + JSON.stringify(config.subtitle) + ',',
    '  author: ' + JSON.stringify(config.author) + ',',
    '  description: ' + JSON.stringify(config.description) + ',',
    '  tags: [' + tagsZh + '],',
    '  theme: ' + JSON.stringify(config.theme) + ',',
    '  publicUrl: ' + JSON.stringify(config.publicUrl) + ',',
    '  translations: {',
    '    en: {',
    '      title: ' + JSON.stringify(en.title) + ',',
    '      subtitle: ' + JSON.stringify(en.subtitle) + ',',
    '      author: ' + JSON.stringify(en.author) + ',',
    '      description: ' + JSON.stringify(en.description) + ',',
    '      tags: [' + tagsEn + ']',
    '    }',
    '  }',
    '});'
  ].join('\n');
}

function updateConfigOutput() {
  if (elements.configOutput) elements.configOutput.value = serializeConfig();
}

function updateWorldInfo(info) {
  currentInfo = info;
  if (!info) return;
  elements.heroResidents.textContent = uiLanguage === 'zh' ? info.inhabitants + ' 位' : String(info.inhabitants);
  elements.statResidents.textContent = String(info.inhabitants);
  elements.statStructures.textContent = String(info.structures);
  elements.worldStatus.textContent = t('worldStatus', { generation: info.generation, inhabitants: info.inhabitants });
}

function applyStateToUI(state) {
  if (!state) return;
  const theme = THEMES[state.theme] || THEMES.paper;
  document.documentElement.dataset.theme = theme.css;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', THEME_META_COLORS[state.theme] || THEME_META_COLORS.paper);
  elements.themeBtnLabel.textContent = getThemeLabel(state.theme);
  elements.autoBtn.classList.toggle('is-active', Boolean(state.autoRotate));
  elements.autoBtn.setAttribute('aria-pressed', String(Boolean(state.autoRotate)));
  if (elements.autoBtnLabel) elements.autoBtnLabel.textContent = t(state.autoRotate ? 'autoRotateOn' : 'autoRotateOff');
}

function renderExplore() {
  const doneCount = TASKS.filter(taskId => explore.has(taskId)).length;
  elements.exploreProgress.textContent = doneCount + ' / ' + TASKS.length;
  elements.exploreBar.style.width = Math.round((doneCount / TASKS.length) * 100) + '%';
  elements.taskChips.replaceChildren();
  TASKS.forEach(taskId => {
    const chip = document.createElement('span');
    chip.className = 'task-chip' + (explore.has(taskId) ? ' is-done' : '');
    chip.textContent = getTaskLabel(taskId);
    elements.taskChips.appendChild(chip);
  });
}

function markExplore(taskId, showNotification = true) {
  if (!TASKS.includes(taskId)) return false;
  if (explore.has(taskId)) return false;
  explore.add(taskId);
  saveExplore();
  renderExplore();
  if (taskId !== 'enter') hideGestureHint();
  if (showNotification) showToast(t('explorePlus', { task: getTaskLabel(taskId) }));
  return true;
}

function showToast(message, duration = 2100) {
  if (!elements.toast) return;
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('is-visible'), duration);
}

function hideGestureHint() {
  window.clearTimeout(hintTimer);
  if (elements.gestureHint) elements.gestureHint.classList.add('is-hidden');
}

function scheduleHintHide() {
  window.clearTimeout(hintTimer);
  hintTimer = window.setTimeout(hideGestureHint, 6800);
}

function handleWorldChange(info, source) {
  updateWorldInfo(info);
  const theme = THEMES[info.theme] || THEMES.paper;
  document.documentElement.dataset.theme = theme.css;

  if (source === 'init') {
    applyStateToUI(vertigoApp.getState());
    hideLoading();
    scheduleHintHide();
    return;
  }

  if (source === 'theme') {
    if (config.theme !== info.theme) {
      config = { ...config, theme: info.theme };
      saveConfig();
      if (activeModal === 'editModal') elements.editThemeInput.value = config.theme;
      updateConfigOutput();
    }
    applyStateToUI(vertigoApp.getState());
    const firstTime = markExplore('theme', false);
    showToast(t(firstTime ? 'exploreThemeSwitched' : 'themeSwitched', { theme: getThemeLabel(info.theme) }));
    return;
  }

  if (source === 'button' || source === 'tap') {
    const firstTime = markExplore('regenerate', false);
    showToast(t(firstTime ? 'exploreCityGenerated' : 'cityGenerated', { generation: info.generation, inhabitants: info.inhabitants }));
  }
}

function handleSceneExplore(taskId) { markExplore(taskId, true); }

function handleRegenerate() {
  hideGestureHint();
  vertigoApp.regenerate();
}

function handleViewCycle() {
  const view = vertigoApp.cycleView();
  showToast(t('viewSwitched', { view: getViewLabel(view.index) }));
}

function handleThemeCycle() { vertigoApp.cycleTheme(); }

function handleAutoToggle() {
  const enabled = vertigoApp.toggleAutoRotate();
  applyStateToUI(vertigoApp.getState());
  showToast(t(enabled ? 'autoOn' : 'autoOff'));
}

function handleLanguageClick() { changeLanguage(uiLanguage === 'zh' ? 'en' : 'zh'); }

function changeLanguage(nextLanguage, showNotification = true) {
  uiLanguage = nextLanguage === 'en' ? 'en' : 'zh';
  saveLanguage();
  document.documentElement.lang = uiLanguage === 'zh' ? 'zh-CN' : 'en';
  applyStaticTranslations();
  applyConfigToPage();
  if (musicController) musicController.setLanguage(uiLanguage);
  renderExplore();
  if (vertigoApp.getState) applyStateToUI(vertigoApp.getState());
  if (currentInfo) updateWorldInfo(currentInfo);
  updateLanguageButton();
  if (activeModal === 'shareModal') renderShareQr(elements.shareUrlInput.value, false);
  if (activeModal === 'editModal') {
    editContentLanguage = uiLanguage;
    fillEditForm(editContentLanguage);
  }
  if (showNotification) showToast(t('languageSwitched'));
}

function openModal(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (!activeModal) lastFocusedElement = document.activeElement;
  activeModal = id;
  elements.modalLayer.hidden = false;
  $$('.modal').forEach(modal => { modal.hidden = modal.id !== id; });

  if (id === 'infoModal') {
    renderExplore();
    if (currentInfo) updateWorldInfo(currentInfo);
  }
  if (id === 'editModal') {
    editContentLanguage = uiLanguage;
    fillEditForm(editContentLanguage);
    updateConfigOutput();
  }
  if (id === 'shareModal') {
    prepareShareModal();
    markExplore('share', false);
  }

  window.requestAnimationFrame(() => {
    const closeButton = target.querySelector('.modal-close');
    if (closeButton) closeButton.focus({ preventScroll: true });
  });
}

function closeModal() {
  if (!activeModal) return;
  activeModal = null;
  elements.modalLayer.hidden = true;
  $$('.modal').forEach(modal => { modal.hidden = true; });
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') lastFocusedElement.focus({ preventScroll: true });
  lastFocusedElement = null;
}

function trapModalFocus(event) {
  if (!activeModal || event.key !== 'Tab') return;
  const modal = document.getElementById(activeModal);
  if (!modal) return;
  const focusable = Array.from(modal.querySelectorAll('button, input, textarea, select, summary, [href], [tabindex]:not([tabindex="-1"])'))
    .filter(element => !element.disabled && element.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function getCandidateShareUrl() {
  const params = new URLSearchParams(window.location.search);
  const queryUrl = normalizeOptionalUrl(params.get('share') || '');
  if (queryUrl) return queryUrl;
  const configured = normalizeOptionalUrl(config.publicUrl);
  if (configured) return configured;
  const runtime = normalizeOptionalUrl(typeof window.__RUNTIME_SHARE_URL__ === 'string' ? window.__RUNTIME_SHARE_URL__ : '');
  if (runtime) return runtime;
  const isLocalHost = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname);
  if ((window.location.protocol === 'http:' || window.location.protocol === 'https:') && !isLocalHost) return window.location.href.split('#')[0];
  try {
    const saved = normalizeOptionalUrl(localStorage.getItem(STORAGE_KEYS.shareUrl) || '');
    if (saved) return saved;
  } catch (error) { /* 忽略 */ }
  return window.location.href.split('#')[0];
}

function prepareShareModal() {
  shareUrlValue = getCandidateShareUrl();
  elements.shareUrlInput.value = shareUrlValue;
  renderShareQr(shareUrlValue, false);
}

function describeShareUrl(value) {
  const hostname = new URL(value).hostname;
  const localHosts = ['localhost', '127.0.0.1', '::1', '[::1]'];
  const privateHost = hostname.startsWith('10.') || hostname.startsWith('192.168.') || /^172\.(1[6-9]|2\d|3[01])\./.test(hostname) || hostname.endsWith('.local');
  if (localHosts.includes(hostname)) return { ok: false, text: t('shareLocalHint') };
  if (privateHost) return { ok: true, text: t('shareLanHint') };
  return { ok: true, text: t('sharePublicHint') };
}

function renderShareQr(value, persist = true) {
  const trimmed = String(value || '').trim();
  shareUrlValue = trimmed;
  elements.qrCode.classList.remove('is-error');
  elements.qrCode.setAttribute('aria-label', t('qrAria', { title: getLocalizedContent().title }));
  if (!isHttpUrl(trimmed)) {
    elements.qrCode.classList.add('is-error');
    elements.qrCode.textContent = t('qrInvalidInput');
    elements.qrHint.textContent = t('qrInvalidHint');
    elements.qrHint.classList.remove('is-ok');
    return;
  }
  if (persist) {
    try { localStorage.setItem(STORAGE_KEYS.shareUrl, trimmed); } catch (error) { /* 忽略 */ }
  }
  try {
    if (typeof window.qrcode !== 'function') throw new Error('QR library unavailable');
    const qr = window.qrcode(0, 'M');
    qr.addData(trimmed);
    qr.make();
    elements.qrCode.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 4, scalable: true, alt: { text: t('qrAria', { title: getLocalizedContent().title }) } });
    const description = describeShareUrl(trimmed);
    elements.qrHint.textContent = description.text;
    elements.qrHint.classList.toggle('is-ok', description.ok);
  } catch (error) {
    elements.qrCode.classList.add('is-error');
    elements.qrCode.textContent = t('qrErrorText');
    elements.qrHint.textContent = t('qrErrorHint');
    elements.qrHint.classList.remove('is-ok');
  }
}

async function copyText(text) {
  const value = String(text || '').trim();
  if (!value) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch (error) { /* 使用回退方式 */ }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = document.execCommand('copy');
    textarea.remove();
    return copied;
  } catch (error) {
    return false;
  }
}

async function handleCopyLink() {
  const ok = await copyText(elements.shareUrlInput.value);
  showToast(ok ? t('linkCopied') : t('copyFailed'));
}

async function handleNativeShare() {
  const url = elements.shareUrlInput.value.trim();
  if (!isHttpUrl(url)) {
    showToast(t('fillCompleteUrl'));
    return;
  }
  const content = getLocalizedContent();
  if (navigator.share) {
    try {
      await navigator.share({ title: content.title, text: content.subtitle || t('shareFallbackText'), url });
      return;
    } catch (error) {
      if (error && error.name === 'AbortError') return;
    }
  }
  const copied = await copyText(url);
  showToast(copied ? t('shareUnsupportedCopied') : t('shareUnsupported'));
}

function parseTags(value) {
  return String(value || '').split(/[,，]/).map(tag => tag.trim()).filter(Boolean).slice(0, 8);
}

function handleEditSubmit(event) {
  event.preventDefault();
  const language = elements.editContentLanguage.value === 'en' ? 'en' : 'zh';
  const title = cleanText(elements.editTitleInput.value, '', 48);
  if (!title) {
    elements.editTitleInput.focus();
    showToast(t('titleRequired'));
    return;
  }
  const updatedContent = {
    title,
    subtitle: cleanText(elements.editSubtitleInput.value, '', 96),
    author: cleanText(elements.editAuthorInput.value, '', 48),
    description: cleanText(elements.editDescriptionInput.value, '', 420),
    tags: parseTags(elements.editTagsInput.value)
  };
  const previousTheme = config.theme;
  if (language === 'en') {
    const en = config.translations.en;
    config = {
      ...config,
      translations: {
        en: { ...en, ...updatedContent, tags: updatedContent.tags.length ? updatedContent.tags : en.tags }
      }
    };
  } else {
    config = {
      ...config,
      ...updatedContent,
      tags: updatedContent.tags.length ? updatedContent.tags : config.tags,
      theme: elements.editThemeInput.value,
      publicUrl: config.publicUrl
    };
  }
  config = normalizeConfig({ ...config, theme: elements.editThemeInput.value, publicUrl: config.publicUrl });
  saveConfig();
  applyConfigToPage();
  closeModal();
  if (config.theme !== previousTheme || vertigoApp.getState().theme !== config.theme) vertigoApp.setTheme(config.theme);
  else showToast(t('infoSavedLocal'));
}

function handleResetConfig() {
  const defaults = defaultConfig();
  const previousTheme = vertigoApp.getState().theme;
  config = defaults;
  editContentLanguage = uiLanguage;
  saveConfig();
  applyConfigToPage();
  closeModal();
  if (config.theme !== previousTheme) vertigoApp.setTheme(config.theme);
  else showToast(t('defaultsRestored'));
}

async function handleCopyConfig() {
  const ok = await copyText(elements.configOutput.value);
  showToast(ok ? t('configCopied') : t('configCopyFailed'));
}

function hideLoading() {
  if (!elements.loadingScreen || elements.loadingScreen.classList.contains('is-hidden')) return;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => elements.loadingScreen.classList.add('is-hidden'));
  });
  window.setTimeout(() => {
    if (elements.loadingScreen && elements.loadingScreen.parentNode) elements.loadingScreen.remove();
  }, 900);
}

function bindEvents() {
  elements.langBtn.addEventListener('click', handleLanguageClick);
  elements.infoBtn.addEventListener('click', () => openModal('infoModal'));
  elements.shareBtn.addEventListener('click', () => openModal('shareModal'));
  elements.regenBtn.addEventListener('click', handleRegenerate);
  elements.viewBtn.addEventListener('click', handleViewCycle);
  elements.themeBtn.addEventListener('click', handleThemeCycle);
  elements.autoBtn.addEventListener('click', handleAutoToggle);
  elements.editBtn.addEventListener('click', () => openModal('editModal'));
  elements.editContentLanguage.addEventListener('change', () => {
    editContentLanguage = elements.editContentLanguage.value === 'en' ? 'en' : 'zh';
    fillEditForm(editContentLanguage);
  });
  elements.editForm.addEventListener('submit', handleEditSubmit);
  elements.resetConfigBtn.addEventListener('click', handleResetConfig);
  elements.copyConfigBtn.addEventListener('click', handleCopyConfig);
  elements.copyLinkBtn.addEventListener('click', handleCopyLink);
  elements.nativeShareBtn.addEventListener('click', handleNativeShare);
  $$('[data-close-modal]').forEach(node => node.addEventListener('click', closeModal));

  elements.shareUrlInput.addEventListener('input', () => {
    window.clearTimeout(qrInputTimer);
    qrInputTimer = window.setTimeout(() => renderShareQr(elements.shareUrlInput.value, true), 100);
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeModal) {
      closeModal();
      return;
    }
    trapModalFocus(event);
    if (activeModal || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = event.key.toLowerCase();
    if (key === 'r') { event.preventDefault(); handleRegenerate(); }
    if (key === 'v') { event.preventDefault(); handleViewCycle(); }
    if (key === 't') { event.preventDefault(); handleThemeCycle(); }
    if (key === 'a') { event.preventDefault(); handleAutoToggle(); }
    if (key === 'm') { event.preventDefault(); elements.musicBtn.click(); }
    if (key === 'l') { event.preventDefault(); handleLanguageClick(); }
    if (key === 'i' || key === '?') { event.preventDefault(); openModal('infoModal'); }
    if (key === 's') { event.preventDefault(); openModal('shareModal'); }
  });
}

function boot() {
  document.documentElement.lang = uiLanguage === 'zh' ? 'zh-CN' : 'en';
  applyStaticTranslations();
  applyConfigToPage();
  renderExplore();
  markExplore('enter', false);
  document.documentElement.dataset.theme = THEMES[config.theme] ? THEMES[config.theme].css : 'paper';
  updateLanguageButton();
  bindEvents();

  musicController = createAmbientMusicController({
    src: 'assets/audio/echoes-of-vertical-city.mp3',
    button: elements.musicBtn,
    labelElement: elements.musicBtnLabel,
    targetVolume: 0.34,
    initialLanguage: uiLanguage,
    onError: error => {
      console.warn('Background music failed to load:', error);
      showToast(t('musicLoadFailed'), 2600);
    }
  });
  musicController.setLanguage(uiLanguage);

  vertigoApp.setHooks({ onWorldChange: handleWorldChange, onExplore: handleSceneExplore });

  try {
    vertigoApp.init(config.theme);
    vertigoApp.start();
  } catch (error) {
    console.error('3D scene failed to start:', error);
    hideLoading();
    if (elements.webglFallback) elements.webglFallback.hidden = false;
  }
}

boot();

