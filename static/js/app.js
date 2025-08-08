const routes = {
  main: document.getElementById('view-main'),
  lab: document.getElementById('view-lab'),
  chest: document.getElementById('view-chest'),
};

const toastEl = document.getElementById('toast');
const celebrationEl = document.getElementById('celebration');

function showView(name) {
  Object.values(routes).forEach(v => v.classList.remove('active'));
  const key = name.replace('#', '') || 'main';
  (routes[key] || routes.main).classList.add('active');
}

function navigateTo(hash) {
  window.location.hash = hash;
  showView(hash);
}

function showToast(message, timeout = 1800) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), timeout);
}

// WebAudio success sound (no asset needed)
function playSuccessSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.06 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.3);
  });
}

function randomBetween(min, max) { return Math.random() * (max - min) + min; }

function celebrate() {
  celebrationEl.classList.remove('hidden');
  const colors = ['#6bc7ff', '#a78bfa', '#5df2a8', '#ff6b6b', '#ffd36b'];
  const pieces = 120;
  for (let i = 0; i < pieces; i++) {
    const div = document.createElement('div');
    div.className = 'confetti';
    div.style.background = colors[Math.floor(Math.random() * colors.length)];
    div.style.left = randomBetween(0, 100) + 'vw';
    div.style.top = '-10px';
    const fall = celebrationEl.animate([
      { transform: `translateY(-20px) rotate(0deg)`, opacity: 1 },
      { transform: `translateY(${randomBetween(100, 140)}vh) rotate(${randomBetween(180,720)}deg)`, opacity: 0.9 },
    ], { duration: randomBetween(1000, 2400), easing: 'ease-out' });
    celebrationEl.appendChild(div);
    fall.onfinish = () => div.remove();
  }
  setTimeout(() => celebrationEl.classList.add('hidden'), 2400);
  playSuccessSound();
}

// API helpers
async function api(path, options) {
  const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options));
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// Cockpit rendering
async function loadCockpit() {
  const todoList = document.getElementById('todo-list');
  const inProgressList = document.getElementById('inprogress-list');
  todoList.innerHTML = '';
  inProgressList.innerHTML = '';

  try {
    const { items } = await api('/quests');
    items.forEach(item => {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = `
        <div>
          <div class="title">${item.name || '(Untitled)'} ${item.story_score ? `· ⭐ ${item.story_score}` : ''} ${item.effort ? `· Effort ${item.effort}` : ''}</div>
          <div class="meta">${item.tags && item.tags.length ? item.tags.join(', ') : ''}</div>
        </div>
        <div class="actions">
          <button class="success" data-complete="${item.id}">Mark Done</button>
        </div>
      `;
      const container = item.status === '⚙️ In Progress' ? inProgressList : todoList;
      container.appendChild(el);
    });
  } catch (e) {
    showToast('Failed to load quests');
  }
}

// Lab view
async function loadLab() {
  const list = document.getElementById('lab-list');
  list.innerHTML = '';
  try {
    const { items } = await api('/lab_items');
    items.forEach(item => {
      const el = document.createElement('div');
      el.className = 'card lab-item';
      el.innerHTML = `
        <div>
          <div class="title">${item.name || '(Untitled)'}</div>
          <div class="meta">Click to review</div>
          <div class="lab-details" style="display:none">
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
              <label>Story Score <input type="number" min="1" max="10" step="1" value="${item.story_score || ''}" class="score-input select"></label>
              <label>Effort 
                <select class="effort-select select">
                  <option value="">Select</option>
                  <option value="S" ${item.effort === 'S' ? 'selected' : ''}>S</option>
                  <option value="M" ${item.effort === 'M' ? 'selected' : ''}>M</option>
                  <option value="L" ${item.effort === 'L' ? 'selected' : ''}>L</option>
                  <option value="XL" ${item.effort === 'XL' ? 'selected' : ''}>XL</option>
                </select>
              </label>
              <button class="primary approve-btn" data-id="${item.id}">✓ Approve</button>
              <button class="danger archive-btn" data-id="${item.id}">✕ Archive</button>
            </div>
          </div>
        </div>
      `;
      el.addEventListener('click', (ev) => {
        // prevent collapsing when clicking buttons
        if (ev.target.closest('button')) return;
        const details = el.querySelector('.lab-details');
        const showing = details.style.display !== 'none';
        details.style.display = showing ? 'none' : 'block';
      });
      list.appendChild(el);
    });
  } catch (e) {
    showToast('Failed to load lab items');
  }
}

// Chest view
async function loadChest() {
  const list = document.getElementById('chest-list');
  list.innerHTML = '';
  try {
    const { items } = await api('/rewards');
    items.forEach(item => {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = `
        <div>
          <div class="title">${item.name || '(Untitled)'}</div>
          <div class="meta">${item.status}</div>
        </div>
      `;
      list.appendChild(el);
    });
  } catch (e) {
    showToast('Failed to load rewards');
  }
}

// Event delegation
function bindGlobalEvents() {
  document.body.addEventListener('click', async (e) => {
    const navBtn = e.target.closest('[data-route]');
    if (navBtn) {
      navigateTo(navBtn.getAttribute('data-route'));
      if (navBtn.getAttribute('data-route') === '#main') loadCockpit();
      if (navBtn.getAttribute('data-route') === '#lab') loadLab();
      if (navBtn.getAttribute('data-route') === '#chest') loadChest();
      return;
    }

    const completeBtn = e.target.closest('[data-complete]');
    if (completeBtn) {
      const id = completeBtn.getAttribute('data-complete');
      try {
        await api(`/complete/${id}`, { method: 'POST' });
        celebrate();
        showToast("Quest Conquered! You've earned a chance to open your Treasure Chest!", 3000);
        setTimeout(() => navigateTo('#chest'), 1200);
        loadCockpit();
      } catch (err) {
        showToast('Failed to complete quest');
      }
      return;
    }

    if (e.target.id === 'modal-close') {
      toggleModal(false);
      return;
    }

    const approveBtn = e.target.closest('.approve-btn');
    if (approveBtn) {
      const card = approveBtn.closest('.card');
      const score = card.querySelector('.score-input').value;
      const effort = card.querySelector('.effort-select').value;
      try {
        await api(`/review/${approveBtn.getAttribute('data-id')}`, {
          method: 'POST',
          body: JSON.stringify({ decision: 'approved', story_score: Number(score), effort })
        });
        showToast('Approved and moved to To Do');
        loadLab();
      } catch (e) {
        showToast('Failed to approve');
      }
      return;
    }

    const archiveBtn = e.target.closest('.archive-btn');
    if (archiveBtn) {
      try {
        await api(`/review/${archiveBtn.getAttribute('data-id')}`, {
          method: 'POST',
          body: JSON.stringify({ decision: 'archived' })
        });
        showToast('Item archived');
        loadLab();
      } catch (e) {
        showToast('Failed to archive');
      }
    }
  });

  // Keyboard: 'C' opens modal; Cmd/Ctrl+Enter submits
  document.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      toggleModal(true);
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      const modal = document.getElementById('creation-modal');
      if (!modal.classList.contains('hidden')) {
        document.getElementById('creation-form').requestSubmit();
      }
    }
  });
}

function toggleModal(show) {
  const modal = document.getElementById('creation-modal');
  if (show) {
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    const nameInput = document.getElementById('name-input');
    nameInput.value = '';
    nameInput.focus();
    // default destination per type
    syncDestinationDefaults();
  } else {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  }
}

function syncDestinationDefaults() {
  const type = document.querySelector('input[name="type"]:checked').value;
  const dests = document.querySelectorAll('input[name="destination"]');
  dests.forEach(d => d.checked = false);
  if (type === 'Quest 💎') {
    document.querySelector('input[name="destination"][value="lab"]').checked = true;
  } else {
    document.querySelector('input[name="destination"][value="chest"]').checked = true;
  }
}

function bindCreationForm() {
  document.getElementById('creation-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('name-input').value.trim();
    const type = document.querySelector('input[name="type"]:checked').value;
    const destination = document.querySelector('input[name="destination"]:checked').value;
    if (!name) return;
    try {
      await api('/create', { method: 'POST', body: JSON.stringify({ name, type, destination }) });
      toggleModal(false);
      showToast(type === 'Quest 💎' && destination === 'lab' ? '💡 Idea sent to The Lab!' : 'Created!');
      // Refresh current view if relevant
      if (window.location.hash === '#lab') loadLab();
      if (!window.location.hash || window.location.hash === '#main') loadCockpit();
      if (window.location.hash === '#chest') loadChest();
    } catch (e) {
      showToast('Failed to create');
    }
  });
  document.querySelectorAll('input[name="type"]').forEach(r => r.addEventListener('change', syncDestinationDefaults));
}

function initRouting() {
  window.addEventListener('hashchange', () => showView(window.location.hash));
  showView(window.location.hash || '#main');
}

function init() {
  document.querySelectorAll('[data-route]').forEach(btn => btn.addEventListener('click', () => {}));
  bindGlobalEvents();
  bindCreationForm();
  initRouting();
  // initial data load
  loadCockpit();
}

init();