/*
 * 오늘의 패턴 · 화면 동작
 * - 일기 쓰기: 패턴 만들기 → 미리보기 → 기록으로 저장
 * - 모아보기: 저장된 기록을 날짜순 격자로 보여주고, PNG 한 장씩 내려받기
 * - PNG 저장은 저장된 이미지를 그대로 내려받습니다. 패턴을 다시 만들지 않습니다.
 */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const { analyze } = window.DiaryAnalyzer;
  const { SIZE, renderTile, toPngBlob } = window.PatternRenderer;
  const DiaryStore = window.DiaryStore;

  const els = {
    form: $('#diary-form'),
    submit: $('#diary-form button[type="submit"]'),
    date: $('#diary-date'),
    text: $('#diary-text'),
    count: $('#char-count'),
    message: $('#form-message'),
    previewEmpty: $('#preview-empty'),
    preview: $('#preview'),
    swatch: $('#swatch'),
    mood: $('#an-mood'),
    save: $('#save-btn'),
    gallery: $('#gallery-grid'),
    galleryEmpty: $('#gallery-empty'),
    galleryCount: $('#gallery-count'),
    toast: $('#toast'),
  };

  let pending = null;      // 방금 만든 패턴 { text, analysis, blob, url, saved }
  let galleryUrls = [];    // 화면에 띄운 이미지 주소 (다시 그릴 때 정리)
  let toastTimer = null;

  // 한국 시간 기준 오늘 날짜 (YYYY-MM-DD)
  function kstToday() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function setMessage(text, kind) {
    els.message.textContent = text || '';
    els.message.className = 'message' + (kind ? ' ' + kind : '');
  }

  function showToast(text) {
    els.toast.textContent = text;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
  }

  // ---------- 일기 쓰기 ----------

  function showPreview() {
    const p = pending;
    const a = p.analysis;
    els.previewEmpty.hidden = true;
    els.preview.hidden = false;
    els.swatch.style.backgroundImage = `url("${p.url}")`;
    els.mood.textContent = a.moodText;
    els.save.textContent = p.saved ? '저장됨' : '기록으로 저장';
    els.save.disabled = p.saved || els.text.value !== p.text;
  }

  async function makePattern() {
    const raw = els.text.value;

    if (!raw.trim()) {
      setMessage('일기 내용이 비어 있어요. 오늘 있었던 일이나 떠오른 단어를 한두 문장 적어 주세요.', 'warn');
      els.text.focus();
      return;
    }
    if (!els.date.value) {
      setMessage('날짜를 선택해 주세요.', 'warn');
      return;
    }

    const analysis = analyze(raw);
    if (analysis.stats.tokenCount === 0) {
      setMessage('글자를 조금 더 적어 주세요. 기호만으로는 패턴을 만들 수 없어요.', 'warn');
      return;
    }

    setMessage('패턴을 만드는 중이에요…');
    els.submit.disabled = true;
    try {
      const canvas = renderTile(analysis);
      const blob = await toPngBlob(canvas);
      if (pending) URL.revokeObjectURL(pending.url);
      pending = { text: raw, analysis, blob, url: URL.createObjectURL(blob), saved: false };
      showPreview();
      setMessage('패턴이 만들어졌어요. 마음에 들면 저장해 보세요.', 'ok');
    } catch (err) {
      setMessage('패턴을 만들지 못했어요: ' + err.message, 'warn');
    } finally {
      els.submit.disabled = false;
    }
  }

  async function savePending() {
    const p = pending;
    if (!p || p.saved) return;
    if (els.text.value !== p.text) {
      setMessage('일기 내용이 바뀌었어요. ‘패턴 만들기’를 다시 눌러 주세요.', 'warn');
      return;
    }
    if (!els.date.value) {
      setMessage('날짜를 선택해 주세요.', 'warn');
      return;
    }

    els.save.disabled = true;
    try {
      const a = p.analysis;
      await DiaryStore.add({
        date: els.date.value,
        text: p.text,
        createdAt: new Date().toISOString(),
        mood: a.moodLabel,
        scenes: a.scenes.map((s) => s.label),
        keywords: a.keywords,
        blob: p.blob,
        width: SIZE,
        height: SIZE,
      });
      p.saved = true;
      els.save.textContent = '저장됨';
      setMessage('기록이 이 브라우저에 저장되었어요. ‘모아보기’에서 확인할 수 있어요.', 'ok');
      showToast('기록을 저장했어요');
    } catch (err) {
      els.save.disabled = false;
      setMessage('저장하지 못했어요: ' + err.message, 'warn');
    }
  }

  // ---------- 모아보기 ----------

  function downloadEntry(entry) {
    const url = URL.createObjectURL(entry.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `오늘의패턴_${entry.date}_${String(entry.id).slice(0, 6)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('PNG 파일을 내려받았어요');
  }

  // 하루의 원단 한 장을 패치워크 조각 하나로 만듭니다.
  // 조각 안에는 저장된 PNG 이미지만 있고, 날짜 라벨과 저장 버튼이 겹쳐 놓입니다.
  function buildPatch(entry) {
    const piece = el('figure', 'patch');
    piece.title = `${entry.date} · ${entry.mood}\n${entry.text}`;

    const url = URL.createObjectURL(entry.blob);
    galleryUrls.push(url);
    const img = el('img');
    img.src = url;
    img.alt = `${entry.date} ${entry.mood} 기분의 패턴 원단`;
    img.loading = 'lazy';

    const label = el('figcaption', 'patch-label', `${entry.date} · ${entry.mood}`);

    const button = el('button', 'patch-save', 'PNG 저장');
    button.type = 'button';
    button.setAttribute('aria-label', `${entry.date} 패턴 PNG 저장`);
    button.addEventListener('click', () => downloadEntry(entry));

    piece.append(img, label, button);
    return piece;
  }

  async function renderGallery() {
    galleryUrls.forEach((u) => URL.revokeObjectURL(u));
    galleryUrls = [];
    els.gallery.replaceChildren();

    let entries = [];
    try {
      entries = await DiaryStore.getAll();
    } catch (err) {
      els.galleryCount.textContent = '';
      els.galleryEmpty.textContent = '기록을 불러오지 못했어요: ' + err.message;
      els.galleryEmpty.hidden = false;
      return;
    }

    // 날짜 최신순, 같은 날짜는 저장 시각 최신순
    entries.sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });

    els.galleryCount.textContent = entries.length ? `총 ${entries.length}개의 기록` : '';
    els.galleryEmpty.textContent = '아직 저장된 기록이 없어요. ‘일기 쓰기’에서 첫 패턴을 만들어 보세요.';
    els.galleryEmpty.hidden = entries.length > 0;
    entries.forEach((entry) => els.gallery.appendChild(buildPatch(entry)));
  }

  // ---------- 화면 전환 ----------

  function route() {
    const view = location.hash === '#gallery' ? 'gallery' : 'write';
    $('#view-write').hidden = view !== 'write';
    $('#view-gallery').hidden = view !== 'gallery';
    document.querySelectorAll('.tab').forEach((tab) => {
      const on = tab.dataset.tab === view;
      tab.classList.toggle('active', on);
      if (on) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (view === 'gallery') renderGallery();
  }

  // 배너 배경: 고정된 샘플 문장으로 만든 원단 패턴을 천처럼 깝니다. (저장 기록과 무관)
  function paintBannerFabric() {
    const banner = $('#fabric-banner');
    if (!banner) return;
    const sample = analyze('바다 파도 소리를 들으며 친구와 웃었다.');
    banner.style.backgroundImage = `url("${renderTile(sample).toDataURL('image/png')}")`;
  }

  function init() {
    els.date.value = kstToday();
    paintBannerFabric();
    els.count.textContent = '0자';
    DiaryStore.requestPersistence();
    if (!DiaryStore.supported()) {
      setMessage('이 브라우저에서는 기록 저장을 쓸 수 없어요. 다른 브라우저를 사용해 주세요.', 'warn');
    }

    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      makePattern();
    });

    els.text.addEventListener('input', () => {
      els.count.textContent = `${els.text.value.length}자`;
      if (pending && els.text.value !== pending.text) {
        els.save.disabled = true;
        setMessage('일기 내용이 바뀌었어요. ‘패턴 만들기’를 다시 눌러 주세요.', 'warn');
      }
    });

    els.save.addEventListener('click', savePending);

    window.addEventListener('hashchange', route);
    route();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
