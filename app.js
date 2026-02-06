(() => {
  const qs = s => document.querySelector(s);
  const qsa = s => document.querySelectorAll(s);

  /* ===== STATE ===== */
  const STORAGE_KEY = 'tb_state_v1';
  const initialState = {
    accounts: { cash: 9067, card: 2443, investments: 9067 },
    subscriptions: [] // пустой по умолчанию
  };

  let state = loadState();

  function loadState() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { localStorage.setItem(STORAGE_KEY, JSON.stringify(initialState)); return deepClone(initialState); }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.subscriptions)) parsed.subscriptions = [];
      if (!parsed.accounts) parsed.accounts = initialState.accounts;
      else parsed.accounts = Object.assign({}, initialState.accounts, parsed.accounts);
      return parsed;
    } catch (e) { localStorage.setItem(STORAGE_KEY, JSON.stringify(initialState)); return deepClone(initialState); }
  }

  function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function genId() { return '_' + Math.random().toString(36).slice(2,9); }
  function fmt(n) { return Number(n).toLocaleString('ru-RU', {maximumFractionDigits: 2}); }

  /* ===== NAVIGATION ===== */
  const navItems = qsa('.bottom-nav .nav-item');
  navItems.forEach(btn => btn.addEventListener('click', () => {
    navItems.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    showScreen(btn.dataset.screen);
  }));

  function showScreen(id) {
    qsa('.screen').forEach(s => s.classList.remove('active'));
    const screen = qs('#' + id);
    if (screen) screen.classList.add('active');
    if (id === 'screen-recurring') renderSubscriptions();
    if (id === 'screen-reports') drawChart();
  }

  /* ===== DASHBOARD ===== */
  function renderAccounts() {
    qs('#cashVal').textContent = '₽' + fmt(state.accounts.cash || 0);
    qs('#cardVal').textContent = '₽' + fmt(state.accounts.card || 0);
    qs('#investVal').textContent = '₽' + fmt(state.accounts.investments || 0);
    const net = (state.accounts.cash || 0) - (state.accounts.card || 0);
    qs('#netCash').textContent = '₽' + fmt(net);
    renderUpcomingPayments();
    updateMonthlySpend();
  }

  function updateMonthlySpend() {
    const monthly = state.subscriptions.reduce((sum, s) => s.active ? sum + (s.period === 'month' ? s.cost : s.cost/12) : sum, 0);
    qs('#monthlySpend').textContent = '₽' + fmt(Number(monthly.toFixed(2)));
    const delta = Math.round(Math.random() * 500 - 200);
    qs('#deltaText').textContent = `${delta >= 0 ? '↑' : '↓'} ₽${fmt(Math.abs(delta))} ${delta >= 0 ? 'больше' : 'меньше'} чем в прошлом месяце`;
  }

  function renderUpcomingPayments() {
    const container = qs('#upcomingCards');
    if (!container) return;
    container.innerHTML = '';
    const upcoming = state.subscriptions
      .filter(s => s.active && s.nextDate)
      .map(s => ({...s, when: new Date(s.nextDate)}))
      .sort((a,b) => a.when - b.when)
      .slice(0,3);

    if (!upcoming.length) {
      container.innerHTML = '<div class="card small">Нет ближайших платежей</div>';
      return;
    }

    upcoming.forEach(u => {
      const card = document.createElement('div');
      card.className = 'card small';
      card.innerHTML = `<div style="font-size:12px;color:#6f7f99">${u.when.toLocaleDateString()}</div>
                        <div style="font-weight:700">₽${fmt(u.cost)}</div>
                        <div style="font-size:12px;color:#8b97b2">${escapeHtml(u.name)}</div>`;
      container.appendChild(card);
    });
  }

  /* ===== SUBSCRIPTIONS CRUD ===== */
  const modal = qs('#modal');
  const form = qs('#subForm');
  const modalTitle = qs('#modalTitle');
  const saveBtn = qs('#saveBtn');

  if (qs('#addSubBtn')) qs('#addSubBtn').addEventListener('click', openModalForNew);
  if (qs('#closeModal')) qs('#closeModal').addEventListener('click', closeModal);
  if (qs('#cancelBtn')) qs('#cancelBtn').addEventListener('click', closeModal);

  function openModalForNew() {
    form.reset();
    const idInput = form.querySelector('[name=id]');
    if (idInput) idInput.value = '';
    modalTitle.textContent = 'Добавить подписку';
    saveBtn.textContent = 'Добавить';
    const nextDateInput = form.querySelector('[name=nextDate]');
    if (nextDateInput) nextDateInput.value = (new Date()).toISOString().slice(0,10);
    const activeInput = form.querySelector('[name=active]');
    if (activeInput) activeInput.checked = true;
    modal.classList.remove('hidden');
  }

  function openModalForEdit(id) {
    const s = state.subscriptions.find(x => x.id === id);
    if (!s) return alert('Подписка не найдена');
    form.querySelector('[name=id]').value = s.id;
    form.querySelector('[name=name]').value = s.name;
    form.querySelector('[name=descr]').value = s.descr || '';
    form.querySelector('[name=cost]').value = s.cost;
    form.querySelector('[name=period]').value = s.period;
    form.querySelector('[name=nextDate]').value = s.nextDate || (new Date()).toISOString().slice(0,10);
    form.querySelector('[name=active]').checked = !!s.active;
    modalTitle.textContent = 'Редактировать подписку';
    saveBtn.textContent = 'Сохранить';
    modal.classList.remove('hidden');
  }

  function closeModal() {
    modal.classList.add('hidden');
    form.reset();
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(form);
    const id = fd.get('id');
    const obj = {
      id: id || genId(),
      name: (fd.get('name')||'').trim(),
      descr: (fd.get('descr')||'').trim(),
      cost: parseFloat(fd.get('cost')) || 0,
      period: fd.get('period'),
      nextDate: fd.get('nextDate'),
      active: !!fd.get('active')
    };
    if (!obj.name) return alert('Введите название подписки');
    if (id) {
      const idx = state.subscriptions.findIndex(s => s.id === id);
      if (idx !== -1) state.subscriptions[idx] = obj;
    } else {
      state.subscriptions.unshift(obj);
    }
    saveState();
    closeModal();
    renderSubscriptions();
    renderAccounts();
    drawChart();
    const recurringBtn = qs('[data-screen="screen-recurring"]');
    if (recurringBtn) recurringBtn.click();
  });

  function deleteSubscription(id) {
    if (!confirm('Удалить подписку? Это действие необратимо.')) return;
    state.subscriptions = state.subscriptions.filter(s => s.id !== id);
    saveState();
    renderSubscriptions();
    renderAccounts();
    drawChart();
  }

  function renderSubscriptions() {
    const container = qs('#subscriptionsList');
    if (!container) return;
    container.innerHTML = '';
    if (!state.subscriptions.length) {
      container.innerHTML = '<div class="white-panel"><div class="muted" style="padding:12px;text-align:center">Нет подписок — нажмите «Добавить подписку»</div></div>';
      const rs = qs('#recurringSummary');
      if (rs) rs.textContent = '0 подписок · ₽0/yr';
      return;
    }

    state.subscriptions.forEach(s => {
      const el = document.createElement('div');
      el.className = 'sub-card';
      el.innerHTML = `
        <div class="sub-left">
          <div class="sub-icon">${escapeHtml((s.name||'S')[0].toUpperCase())}</div>
          <div class="sub-meta">
            <div class="sub-name">${escapeHtml(s.name)}</div>
            <div class="sub-sub">${escapeHtml(s.descr || (s.period==='month'?'Monthly':'Annual'))}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <div style="text-align:right;min-width:92px">
            <div class="sub-price">₽${fmt(s.cost)}</div>
            <div style="font-size:12px;color:#95a6c1">${s.period==='month'?'Monthly':'Annual'}</div>
          </div>
          <div class="sub-actions">
            <button class="icon-small edit-btn" data-id="${s.id}" title="Редактировать">✎</button>
            <button class="icon-small del-btn" data-id="${s.id}" title="Удалить">🗑</button>
          </div>
        </div>`;
      container.appendChild(el);
    });

    const total = state.subscriptions.reduce((sum,s)=>sum+(s.active?(s.period==='month'?s.cost*12:s.cost):0),0);
    const summaryEl = qs('#recurringSummary');
    if (summaryEl) summaryEl.textContent = `${state.subscriptions.length} subscriptions · ₽${fmt(total)}/yr`;

    qsa('.edit-btn').forEach(b => b.addEventListener('click', () => openModalForEdit(b.dataset.id)));
    qsa('.del-btn').forEach(b => b.addEventListener('click', () => deleteSubscription(b.dataset.id)));
  }

  /* ===== REPORTS ===== */
  function drawChart() { const canvas = qs('#barChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    const base = state.subscriptions.reduce((sum,s)=>sum+(s.active?(s.period==='month'?s.cost:s.cost/12):0),0);
    const values = Array.from({length:12}, (_,i)=>Math.max(0, base*(0.5+Math.abs(Math.sin(i*0.9))*0.6)*(0.6+Math.random()*0.6)));
    const w = canvas.width, h = canvas.height, pad=24;
    const colWidth = (w-pad*2)/values.length, barW = colWidth*0.6;
    const max = Math.max(...values,1)*1.2;

    values.forEach((v,i)=>{
      const x = pad+i*colWidth+(colWidth-barW)/2;
      const barH = (v/max)*(h-pad*2);
      const y = h-pad-barH;
      ctx.fillStyle = i===new Date().getMonth() ? '#0a6bff' : '#9fb9ff';
      roundRect(ctx,x,y,barW,barH,6,true,false);
    });

    ctx.fillStyle = '#7b8aa3';
    ctx.font = '11px Inter, system-ui';
    const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    values.forEach((_,i)=>{const x=pad+i*colWidth+colWidth/2; ctx.fillText(months[i], x-10, h-6);});

    const earnedSoFar = qs('#earnedSoFar');
    if (earnedSoFar) earnedSoFar.textContent='₽'+fmt(Math.round(base*0.9));
    const currentSpendEl = qs('#currentSpend');
    if (currentSpendEl) currentSpendEl.textContent='₽'+fmt(Math.round(base));
    const billsPaidEl = qs('#billsPaid');
    if (billsPaidEl) billsPaidEl.textContent='₽'+fmt(Math.min(base,302).toFixed(0));
  }

  function roundRect(ctx,x,y,w,h,r,fill,stroke){
    if(typeof r==='undefined') r=5; if(typeof stroke==='undefined') stroke=true;
    ctx.beginPath();
    ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
    if(fill) ctx.fill(); if(stroke) ctx.stroke();
  }

  function escapeHtml(s){ return (s+'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c])); }

  /* ===== INIT ===== */
  renderAccounts();
  renderSubscriptions();
  drawChart();
  const dashBtn = qs('[data-screen="screen-dashboard"]');
  if (dashBtn) dashBtn.classList.add('active');

  document.addEventListener('keydown', e => { if(e.key==='Escape') closeModal(); });

})();