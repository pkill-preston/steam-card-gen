const profileEl = document.getElementById('profile');
const formatEl = document.getElementById('format');
const langEl = document.getElementById('lang');
const badgeEl = document.getElementById('badge');
const generateBtn = document.getElementById('generate');
const downloadZipBtn = document.getElementById('downloadZip');
const statusEl = document.getElementById('status');
const previewImg = document.getElementById('previewImg');
const emptyEl = document.getElementById('empty');
const downloadPng = document.getElementById('downloadPng');
const metaEl = document.getElementById('meta');

let currentBlobUrl = null;

function setStatus(msg, isError = false) {
  statusEl.textContent = msg || '';
  statusEl.className = 'status' + (isError ? ' error' : '');
}

function setLoading(loading) {
  generateBtn.disabled = loading;
  downloadZipBtn.disabled = loading;
  generateBtn.textContent = loading ? 'Gerando...' : 'Gerar card';
}

function getProfile() {
  return profileEl.value.trim();
}

async function loadFormats() {
  try {
    const res = await fetch('/api/formats');
    const data = await res.json();
    const formats = data.formats || [];
    formatEl.innerHTML = '';
    for (const f of formats) {
      const opt = document.createElement('option');
      opt.value = f.name;
      opt.textContent = `${f.name} (${f.width}x${f.height}, ${f.layout})`;
      if (f.name === data.default) opt.selected = true;
      formatEl.appendChild(opt);
    }
  } catch {
    // fallback
    const fallback = ['desktop','ig-portrait','ig-square','ig-story','x-post','og-card'];
    formatEl.innerHTML = fallback.map((n) => `<option value="${n}">${n}</option>`).join('');
  }
}

async function loadBadges() {
  const profile = getProfile();
  const current = badgeEl.value;
  badgeEl.innerHTML = '<option value="profile">Selo do perfil (favorito)</option><option value="none">Sem selo</option>';
  if (!profile) return;
  try {
    const res = await fetch(`/api/badges?profile=${encodeURIComponent(profile)}`);
    if (!res.ok) return;
    const data = await res.json();
    for (const b of data.badges || []) {
      const opt = document.createElement('option');
      opt.value = b.name;
      opt.textContent = `${b.name}${b.xp ? ' · ' + b.xp : ''}`;
      badgeEl.appendChild(opt);
    }
    if (['profile', 'none'].includes(current) || [...badgeEl.options].some((o) => o.value === current)) {
      badgeEl.value = current;
    }
  } catch {}
}

function makeUrl(path) {
  const profile = getProfile();
  const params = new URLSearchParams();
  params.set('profile', profile);
  params.set('lang', langEl.value);
  params.set('badge', badgeEl.value || 'profile');
  if (path === '/api/card') params.set('format', formatEl.value);
  return `${path}?${params.toString()}`;
}

async function generate() {
  const profile = getProfile();
  if (!profile) {
    setStatus('Informe um perfil Steam.', true);
    profileEl.focus();
    return;
  }
  setLoading(true);
  setStatus('Buscando dados e renderizando...');
  metaEl.textContent = '';
  try {
    const url = makeUrl('/api/card');
    const res = await fetch(url);
    if (!res.ok) {
      let msg = `Erro ${res.status}`;
      try {
        const err = await res.json();
        msg = err.message || err.error || msg;
      } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
    currentBlobUrl = URL.createObjectURL(blob);
    previewImg.src = currentBlobUrl;
    previewImg.style.display = 'block';
    emptyEl.style.display = 'none';
    downloadPng.href = currentBlobUrl;
    downloadPng.download = `steam-card-${formatEl.value}.png`;
    downloadPng.classList.remove('disabled');
    const partial = res.headers.get('X-Card-Partial') === 'true';
    setStatus(partial ? 'Card gerado (perfil privado: dados parciais).' : 'Card gerado com sucesso.');
    metaEl.textContent = `${formatEl.value} • ${langEl.value}` + (partial ? ' • parcial' : '');
  } catch (err) {
    setStatus(err.message || 'Falha ao gerar o card.', true);
  } finally {
    setLoading(false);
  }
}

async function downloadZip() {
  const profile = getProfile();
  if (!profile) {
    setStatus('Informe um perfil Steam.', true);
    profileEl.focus();
    return;
  }
  setLoading(true);
  setStatus('Gerando ZIP com todos os formatos...');
  try {
    const url = makeUrl('/api/card/zip');
    const res = await fetch(url);
    if (!res.ok) {
      let msg = `Erro ${res.status}`;
      try { const err = await res.json(); msg = err.message || err.error || msg; } catch {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    const blobUrl = URL.createObjectURL(blob);
    a.href = blobUrl;
    a.download = 'steam-cards.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    setStatus('ZIP baixado.');
  } catch (err) {
    setStatus(err.message || 'Falha ao gerar ZIP.', true);
  } finally {
    setLoading(false);
  }
}

generateBtn.addEventListener('click', generate);
downloadZipBtn.addEventListener('click', downloadZip);
profileEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') generate(); });
profileEl.addEventListener('change', loadBadges);
profileEl.addEventListener('blur', loadBadges);
formatEl.addEventListener('change', () => { if (previewImg.src && !previewImg.src.startsWith('data:') && getProfile()) generate(); });
badgeEl.addEventListener('change', () => { if (previewImg.src && !previewImg.src.startsWith('data:') && getProfile()) generate(); });

loadFormats();
loadBadges();
