/**
 * Gapless ambient music controller powered by the Web Audio API.
 * The decoded buffer is looped sample-accurately, faded in/out, and only
 * unlocked after a real user gesture so mobile autoplay policies are respected.
 */
const MUSIC_TEXT = {
  zh: {
    idle: '音乐', playing: '音乐中', ariaOn: '关闭背景音乐', ariaOff: '开启背景音乐',
    titlePlaying: '背景音乐播放中：《悬城回声》· 点击关闭', titleError: '背景音乐加载失败，点击重试',
    titleOff: '点击开启背景音乐《悬城回声》', unsupportedAria: '当前浏览器不支持背景音乐',
    unsupportedTitle: '当前浏览器不支持 Web Audio 背景音乐'
  },
  en: {
    idle: 'Music', playing: 'Playing', ariaOn: 'Turn background music off', ariaOff: 'Turn background music on',
    titlePlaying: 'Now playing: Echoes of the Vertical City · Click to mute', titleError: 'Music failed to load · Click to retry',
    titleOff: 'Play the original soundtrack · Echoes of the Vertical City', unsupportedAria: 'This browser does not support background music',
    unsupportedTitle: 'Web Audio background music is not supported in this browser'
  }
};

export function createAmbientMusicController({
  src,
  button,
  labelElement,
  targetVolume = 0.34,
  storageKey = 'vertigo-showcase-music-enabled-v1',
  onError = null,
  initialLanguage = 'zh'
}) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let language = initialLanguage === 'en' ? 'en' : 'zh';
  const noop = {
    getState: () => ({ enabled: false, unlocked: false, loading: false, playing: false, error: 'unsupported' }),
    setLanguage(next) { language = next === 'en' ? 'en' : 'zh'; }
  };

  if (!button || !AudioContextClass) {
    if (button) {
      const text = MUSIC_TEXT[language];
      button.dataset.musicState = 'error';
      button.setAttribute('aria-label', text.unsupportedAria);
      button.title = text.unsupportedTitle;
    }
    return noop;
  }

  let enabled = readEnabledPreference();
  let unlocked = false;
  let loading = false;
  let error = null;
  let context = null;
  let masterGain = null;
  let audioBuffer = null;
  let rawBufferPromise = null;
  let currentVoice = null;
  let gestureArmed = false;
  let gestureHandler = null;
  let keyGestureHandler = null;
  let expectedDuration = 0;

  function readEnabledPreference() {
    try {
      const stored = localStorage.getItem(storageKey);
      return stored === null ? true : stored === 'true';
    } catch (preferenceError) {
      return true;
    }
  }

  function persistPreference() {
    try { localStorage.setItem(storageKey, String(enabled)); } catch (preferenceError) { /* 忽略隐私模式存储限制 */ }
  }

  function updateButton() {
    const playing = Boolean(currentVoice);
    const state = error
      ? 'error'
      : playing
        ? 'playing'
        : loading
          ? 'loading'
          : enabled
            ? (unlocked ? 'ready' : 'idle')
            : 'muted';
    const text = MUSIC_TEXT[language];
    button.dataset.musicState = state;
    button.classList.toggle('is-playing', playing);
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? text.ariaOn : text.ariaOff);
    button.title = playing ? text.titlePlaying : state === 'error' ? text.titleError : text.titleOff;
    if (labelElement) labelElement.textContent = playing ? text.playing : text.idle;
  }

  function ensureContext() {
    if (context) return context;
    context = new AudioContextClass();
    masterGain = context.createGain();
    masterGain.gain.value = targetVolume;
    masterGain.connect(context.destination);
    return context;
  }

  function fetchRawAudio() {
    if (rawBufferPromise) return rawBufferPromise;
    rawBufferPromise = fetch(src, { cache: 'force-cache' })
      .then(response => {
        if (!response.ok) throw new Error('音乐文件加载失败：HTTP ' + response.status);
        return response.arrayBuffer();
      })
      .catch(fetchError => {
        rawBufferPromise = null;
        throw fetchError;
      });
    return rawBufferPromise;
  }

  function decodeAudio(ctx, arrayBuffer) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const fail = decodeError => {
        if (settled) return;
        settled = true;
        reject(decodeError);
      };
      try {
        const maybePromise = ctx.decodeAudioData(arrayBuffer.slice(0), finish, fail);
        if (maybePromise && typeof maybePromise.then === 'function') maybePromise.then(finish, fail);
      } catch (decodeError) {
        fail(decodeError);
      }
    });
  }

  async function prepareBuffer(ctx) {
    if (audioBuffer) return audioBuffer;
    const raw = await fetchRawAudio();
    audioBuffer = await decodeAudio(ctx, raw);
    expectedDuration = audioBuffer.duration;
    return audioBuffer;
  }

  function startVoice(fadeSeconds = 2.6) {
    if (!enabled || !unlocked || !audioBuffer || !context || currentVoice) return;
    if (context.state === 'suspended') {
      context.resume().catch(() => { /* 浏览器仍要求手势时保持待机 */ });
    }
    const source = context.createBufferSource();
    const voiceGain = context.createGain();
    const now = context.currentTime;
    const safeFade = Math.max(0.08, fadeSeconds);

    source.buffer = audioBuffer;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = audioBuffer.duration;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(1, now + safeFade);
    source.connect(voiceGain);
    voiceGain.connect(masterGain);

    const voice = { source, gain: voiceGain, startedAt: now, fadeSeconds: safeFade };
    currentVoice = voice;
    source.onended = () => {
      if (currentVoice === voice) {
        currentVoice = null;
        updateButton();
      }
    };
    source.start(0);
    error = null;
    updateButton();
  }

  function stopVoice(fadeSeconds = 0.55) {
    if (!context || !currentVoice) {
      currentVoice = null;
      updateButton();
      return;
    }
    const voice = currentVoice;
    currentVoice = null;
    const now = context.currentTime;
    const safeFade = Math.max(0.06, fadeSeconds);
    try {
      const elapsed = Math.max(0, now - voice.startedAt);
      const progress = Math.min(1, elapsed / Math.max(0.08, voice.fadeSeconds));
      const currentGain = Math.max(0.0001, 0.0001 + (1 - 0.0001) * progress);
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(currentGain, now);
      voice.gain.gain.linearRampToValueAtTime(0.0001, now + safeFade);
    } catch (fadeError) {
      // 某些旧浏览器不支持对参数重新调度，直接停止即可。
    }
    window.setTimeout(() => {
      try { voice.source.stop(); } catch (stopError) { /* 已停止 */ }
      try { voice.source.disconnect(); } catch (disconnectError) { /* 已断开 */ }
      try { voice.gain.disconnect(); } catch (disconnectError) { /* 已断开 */ }
    }, Math.round(safeFade * 1000) + 60);
    updateButton();
  }

  function removeGestureListeners() {
    if (gestureHandler) window.removeEventListener('pointerdown', gestureHandler, true);
    if (keyGestureHandler) window.removeEventListener('keydown', keyGestureHandler, true);
    gestureArmed = false;
  }

  function armGestureUnlock() {
    if (gestureArmed || unlocked || !enabled) return;
    gestureArmed = true;
    gestureHandler = event => {
      if (event.target && button.contains(event.target)) return;
      unlockFromGesture();
    };
    keyGestureHandler = event => {
      if (event.target && button.contains(event.target)) return;
      if (event.repeat) return;
      unlockFromGesture();
    };
    window.addEventListener('pointerdown', gestureHandler, { capture: true, passive: true });
    window.addEventListener('keydown', keyGestureHandler, true);
  }

  async function unlockFromGesture() {
    if (loading) return;
    if (!enabled) {
      unlocked = false;
      removeGestureListeners();
      updateButton();
      return;
    }
    removeGestureListeners();
    loading = true;
    error = null;
    updateButton();

    try {
      // resume() 必须在用户手势调用栈中同步触发，才能通过手机浏览器自动播放策略。
      const ctx = ensureContext();
      const resumePromise = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      const bufferPromise = prepareBuffer(ctx);
      await Promise.all([resumePromise, bufferPromise]);
      unlocked = true;
      loading = false;
      if (enabled) startVoice(2.6);
      else updateButton();
    } catch (audioError) {
      loading = false;
      error = audioError;
      unlocked = false;
      updateButton();
      if (typeof onError === 'function') onError(audioError);
      if (enabled) armGestureUnlock();
    }
  }

  async function handleButtonClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (loading) return;
    if (!enabled) {
      enabled = true;
      persistPreference();
      error = null;
      updateButton();
      await unlockFromGesture();
      return;
    }
    if (!unlocked || !currentVoice) {
      await unlockFromGesture();
      return;
    }
    enabled = false;
    persistPreference();
    stopVoice(0.55);
  }

  button.addEventListener('click', handleButtonClick);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (currentVoice) stopVoice(0.32);
    } else if (enabled && unlocked && audioBuffer && !currentVoice) {
      startVoice(1.1);
    }
  });

  // 页面加载后只预取音频数据，不创建音频上下文；首次真实触摸/点击时再解锁播放。
  fetchRawAudio().catch(() => { /* 首次交互时会重试并显示错误状态 */ });
  updateButton();
  if (enabled) armGestureUnlock();

  return {
    getState() {
      return {
        enabled,
        unlocked,
        loading,
        playing: Boolean(currentVoice),
        contextState: context ? context.state : 'uninitialized',
        bufferDuration: expectedDuration,
        error: error ? String(error.message || error) : null,
        language
      };
    },
    setLanguage(next) {
      language = next === 'en' ? 'en' : 'zh';
      updateButton();
    },
    unlockFromGesture,
    setEnabled(value) {
      enabled = Boolean(value);
      persistPreference();
      if (!enabled) stopVoice(0.4);
      else if (unlocked) startVoice(1.6);
      else armGestureUnlock();
      updateButton();
    }
  };
}


