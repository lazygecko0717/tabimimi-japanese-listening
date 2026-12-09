'use strict';

const paths = {
  headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h3a2 2 0 0 1 2 2v4H5a2 2 0 0 1-2-2zm18 0h-3a2 2 0 0 0-2 2v4h3a2 2 0 0 0 2-2z"/>',
  train: '<rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 3v8m-4 7-3 3m11-3 3 3M8.5 14.5h.01m7 0h.01"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  dining: '<path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 1-5 4-5 8h5m0-8v18"/>',
  hotel: '<path d="M3 20V6m0 10h18m0 4v-6a4 4 0 0 0-4-4h-6v6M3 14h8"/><circle cx="7" cy="10" r="1.8"/>',
  bag: '<path d="M5 8h14l2 12H3zM8 9V7a4 4 0 0 1 8 0v2"/>',
  coffee: '<path d="M4 8h13v4a6.5 6.5 0 0 1-13 0zm13 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 3v2m4-2v2"/>',
  previous: '<path d="M5 5v14m14-14L8 12l11 7z"/>',
  next: '<path d="M19 5v14M5 5l11 7-11 7z"/>',
  play: '<path fill="currentColor" d="m8 5 11 7-11 7z"/>',
  pause: '<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  repeat: '<path d="M20 8H7a4 4 0 0 0-4 4m14-7 3 3-3 3M4 16h13a4 4 0 0 0 4-4M7 13l-3 3 3 3"/>',
  language: '<path d="M3 5h12M9 3v2m4 0c0 5-3 8-9 11m2-8c1 3 3 5 6 7m1 6 4-10 4 10m-6-3h4"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.4"/>',
  sound: '<path d="M3 10v4h4l5 4V6l-5 4zm13-1a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>'
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">' + paths[name] + '</svg>';
}

const element = (id) => document.getElementById(id);
const audio = element('dialogue-audio');
const settings = {
  rate: Number(element('rate').value), repeat: false, bilingual: false
};
const state = {
  scene: scenes[0], index: 0, language: 'ja', active: false, finished: false,
  single: false, generation: 0, timer: null, clip: null
};
let lineButtons = [];

document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
element('unit-count').textContent = scenes.length + ' 個單元';

const sceneButtons = scenes.map((scene) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'unit';
  button.innerHTML = '<span class="unit-icon">' + icon(scene.icon) + '</span><span><strong>' +
    scene.title + '</strong><small>' + scene.category + '・' + scene.lines.length + ' 句</small></span>';
  button.addEventListener('click', () => {
    if (scene === state.scene) return;
    stopAudio();
    state.scene = scene;
    resetPosition(0);
    renderScene();
    updateControls('準備播放');
  });
  return button;
});
element('unit-list').replaceChildren(...sceneButtons);

function renderScene() {
  const scene = state.scene;
  element('playback-note').textContent = scene.tts
    ? '此單元使用裝置語音合成，鎖屏或切換 App 時可能停止。'
    : '支援裝置背景音訊與鎖屏控制（依瀏覽器而異）。開啟日中交替後，每句日文接著播放中文。';
  sceneButtons.forEach((button, index) => button.setAttribute('aria-current', String(scenes[index] === scene)));
  element('category').textContent = scene.category;
  element('scene-title').textContent = scene.title;
  element('japanese-title').textContent = scene.japanese;
  element('scene-summary').textContent = scene.summary;
  element('scene-illustration').innerHTML = icon(scene.icon);
  lineButtons = scene.lines.map(([japanese, chinese, reading], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'line';
    button.innerHTML = '<span class="line-number" aria-hidden="true">' + String(index + 1).padStart(2, '0') +
      '</span><span><span class="line-role">' + scene.roles[index % 2] +
      '</span><span class="line-japanese" lang="ja"></span><span class="line-translation"></span></span>' +
      '<span class="line-audio" title="播放這一句">' + icon('sound') + '</span>';
    button.querySelector('.line-japanese').textContent = japanese;
    button.querySelector('.line-translation').textContent = chinese;
    if (reading) { const hint = document.createElement('span'); hint.className = 'line-translation'; hint.lang = 'ja'; hint.textContent = reading; button.querySelector('.line-japanese').after(hint); }
    button.addEventListener('click', () => {
      stopAudio();
      resetPosition(index);
      startAudio(true);
    });
    return button;
  });
  const items = lineButtons.map((button) => {
    const item = document.createElement('li');
    item.append(button);
    return item;
  });
  element('lines').replaceChildren(...items);
}

function updateControls(message) {
  element('status').textContent = message;
  element('play').innerHTML = state.active ? icon('pause') + '暫停' : icon('play') + (state.clip && !state.finished ? '繼續播放' : '播放單元');
  syncMediaSession();
  const number = state.index + 1;
  element('position').textContent = '第 ' + number + ' / ' + state.scene.lines.length + ' 句';
  element('progress').max = state.scene.lines.length;
  element('progress').value = number;
  element('previous').disabled = state.index === 0;
  element('next').disabled = number === state.scene.lines.length;
  lineButtons.forEach((button, index) => {
    button.setAttribute('aria-current', String(index === state.index));
  });
}

function resetPosition(index) {
  state.clip = null;
  state.index = index;
  state.language = 'ja';
  state.finished = false;
  state.single = false;
}

function stopAudio() {
  state.generation += 1;
  state.active = false;
  clearTimeout(state.timer);
  audio.onended = null;
  audio.onerror = null;
  audio.pause();
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

function showError(message) {
  element('speech-error').textContent = message;
  element('speech-error').hidden = false;
}

function startAudio(single) {
  element('speech-error').hidden = true;
  if (state.finished) resetPosition(0);
  state.single = single;
  state.active = true;
  playClip(state.generation);
}

function playClip(generation) {
  if (!state.active || generation !== state.generation) return;
  const japanese = state.language === 'ja';
  if (state.scene.tts) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      stopAudio(); updateControls('語音無法播放'); showError('此瀏覽器不支援語音合成。'); return;
    }
    const utterance = new SpeechSynthesisUtterance(state.scene.lines[state.index][japanese ? 0 : 1]);
    utterance.lang = japanese ? 'ja-JP' : 'zh-TW';
    utterance.rate = settings.rate;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang === utterance.lang) || voices.find(v => v.lang.startsWith(japanese ? 'ja' : 'zh'));
    if (voice) utterance.voice = voice;
    utterance.onend = () => { if (generation === state.generation && state.active) advance(japanese, generation); };
    utterance.onerror = () => { if (generation !== state.generation) return; stopAudio(); updateControls('語音無法播放'); showError('請確認裝置已啟用日文及中文語音。'); };
    updateControls(japanese ? '播放日文' : '播放中文');
    window.speechSynthesis.speak(utterance);
    return;
  }
  const source = 'audio/' + state.scene.id + '/' + (state.index + 1) + '-' + state.language + '.mp3';
  const handleError = () => {
    if (generation !== state.generation) return;
    stopAudio();
    state.clip = null;
    updateControls('音檔無法播放');
    showError('請確認網路連線，再試一次。');
  };
  audio.onended = () => {
    if (generation !== state.generation) return;
    state.clip = null;
    advance(japanese, generation);
  };
  audio.onerror = handleError;
  if (state.clip !== source) {
    state.clip = source;
    audio.src = source;
  }
  audio.defaultPlaybackRate = settings.rate;
  audio.playbackRate = settings.rate;
  updateControls(japanese ? '播放日文' : '播放中文');
  audio.play().catch(handleError);
}

function advance(japanese, generation) {
  if (japanese && settings.bilingual) {
    state.language = 'zh';
  } else {
    state.language = 'ja';
    if (state.single) {
      state.active = false;
      state.single = false;
      updateControls('單句播放完畢');
      return;
    }
    if (state.index + 1 < state.scene.lines.length) {
      state.index += 1;
    } else if (settings.repeat) {
      state.index = 0;
    } else {
      state.active = false;
      state.finished = true;
      updateControls('單元播放完畢');
      return;
    }
  }
  if (!state.scene.tts) playClip(generation);
  else state.timer = setTimeout(() => playClip(generation), japanese && state.language === 'zh' ? 400 : 550);
}

element('play').addEventListener('click', () => {
  if (state.active) {
    stopAudio();
    updateControls('已暫停');
  } else {
    startAudio(state.single);
  }
});

function step(offset) {
  const target = state.index + offset;
  if (target < 0 || target >= state.scene.lines.length) return;
  const wasPlaying = state.active;
  stopAudio();
  resetPosition(target);
  if (wasPlaying) startAudio(false);
  else updateControls('準備播放');
}
element('previous').addEventListener('click', () => step(-1));
element('next').addEventListener('click', () => step(1));

element('rate').addEventListener('change', (event) => {
  settings.rate = Number(event.target.value);
  audio.defaultPlaybackRate = settings.rate;
  audio.playbackRate = settings.rate;
});

for (const id of ['repeat', 'bilingual']) {
  const button = element(id);
  button.addEventListener('click', () => {
    settings[id] = !settings[id];
    button.setAttribute('aria-pressed', String(settings[id]));
    if (id === 'bilingual' && !settings.bilingual && state.language === 'zh') {
      const wasPlaying = state.active;
      stopAudio();
      state.clip = null;
      state.language = 'ja';
      if (wasPlaying) startAudio(state.single);
      else updateControls('已暫停');
    }
  });
}

element('show-script').addEventListener('click', (event) => {
  const lines = element('lines');
  lines.hidden = !lines.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!lines.hidden));
  element('script-label').textContent = lines.hidden ? '顯示逐字稿' : '隱藏逐字稿';
});
function syncMediaSession() {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: state.scene.title + ' · ' + (state.index + 1) + '/' + state.scene.lines.length,
      artist: '旅日聽聽',
      album: state.scene.category,
      artwork: [{src: new URL('apple-touch-icon.png', location.href).href, sizes: '180x180', type: 'image/png'}]
    });
    navigator.mediaSession.playbackState = state.active ? 'playing' : 'paused';
  } catch (_) {}
}
if ('mediaSession' in navigator) {
  const actions = {
    play: () => { if (!state.active) startAudio(state.single); },
    pause: () => { stopAudio(); updateControls('已暫停'); },
    stop: () => { stopAudio(); updateControls('已暫停'); },
    previoustrack: () => step(-1),
    nexttrack: () => step(1)
  };
  for (const [action, handler] of Object.entries(actions)) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch (_) {}
  }
}
// Do not stop playback merely because the page is hidden.
window.addEventListener('pagehide', (event) => {
  if (event.persisted || !state.active) return;
  stopAudio();
  updateControls('已暫停');
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.active && !state.scene.tts && audio.paused && !audio.ended) {
    stopAudio(); updateControls('已暫停');
  }
});

renderScene();
updateControls('準備播放');
