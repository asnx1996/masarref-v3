/* ============================================================
   ui27.js — واجهة 2027: «الجيوب»
   ------------------------------------------------------------
   طبقة عرض بس، فوق app.js: تلبس دوال الرسم وتعيد ترتيب الصفحة.
   ولا حساب مالي ينعاد هنا — كل رقم يجي من render() الأصلية
   (state._dash / state._dashFunds / billsItems) أو من الـDOM مالها.
   تنحمّل بعد appearance.js وقبل boot.js.
   ============================================================ */
(function(){
  /* ---------- الخط والثيم ---------- */
  FONTS.alexandria = { name:'الإسكندرية', stack:"'Alexandria','Rubik'", url:'' };
  /* مرة وحدة بكل جهاز: ننقل للشكل الجديد. بعدها أي ثيم يختاره المستخدم يبقى مثل ما هو */
  if(LS.get('mas_ui27') !== '1'){
    LS.set('mas_palette', document.body.classList.contains('dark') ? 'wallet' : 'plant');
    LS.set('mas_font', 'alexandria');
    LS.set('mas_ui27', '1');
  }

  /* قبل چان الليل = ثيم المحفظة. هسه كل ثيم إله ليل ونهار، فمرة وحدة
     ننقل: اللي شاشته داكنة تبقى داكنة، والباقي يبقى فاتح */
  /* الثيمات القديمة انحذفت: اللي چان على ثيم داكن يروح للمحفظة، والباقي للنبتة */
  const _old = LS.get('mas_palette');
  if(!Object.hasOwn(APPEARANCE_THEMES, _old)){
    LS.set('mas_palette', /^(pockynight|midnight|graphite|plum|evergreen|mocha|deepsea|ember|azure|nebula)$/.test(_old) || (document.body.classList.contains('dark') && _old !== 'pocky') ? 'wallet' : 'plant');
  }

  if(LS.get('mas_mode') !== '1'){
    DARK_ON = LS.get('mas_palette') === 'wallet';
    LS.set('mas_dark', DARK_ON ? 'on' : 'off'); LS.set('mas_mode', '1');
  }

  /* الشكل الهادي: مرة وحدة بكل جهاز نطفي هالة المؤشر وشيرلوك.
     ثنينهن يرجعن من الإعدادات ← المظهر، وبعدها ما نلمسهن. */
  if(LS.get('mas_calm') !== '1'){
    LS.set('mas_curglow', 'off'); LS.set('mas_holmes', 'off');
    try{ GLOW_ON = false; HOLMES_ON = false; holmesRefresh(); }catch(_){}
    LS.set('mas_calm', '1');
  }

  /* يشتغل ويّا app.js اللي بيه state.ready واللي قبله */
  const plainNum = v => typeof moneyText === 'function' ? moneyText(v) : String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬\s]/g, '');
  const isReady = () => 'ready' in state ? state.ready : !!state.budget;
  const main = $('appMain'), nav = $('appNav'), dash = $('tab-dash');
  document.body.classList.add('ui27');
  const el = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className = cls; if(html != null) e.innerHTML = html; return e; };
  const saveSet = () => new Set(((state.budget && state.budget.categories) || []).filter(c => c.type === 'save').map(c => c.name));
  /* نص مركّب بيه أرقام أو أسماء: نسختين هنا. النصوص الثابتة ترجمتها بـi18n.js */
  const EN = LANG.cur === 'en', L = (ar, en) => EN ? en : ar, days = n => n + (n === 1 ? ' day' : ' days'), cash = n => EN ? fmt(n).replace('د.ع', 'IQD') : fmt(n);
  const amt = n => (Number(n) || 0).toLocaleString('en-US');

  /* ---------- أيقونات التصنيفات — تنعرف من الاسم ---------- */
  const G = {
    food:'<path d="M3 4h2.2l2.3 11.2h10.2L20 7.5H6"/><circle cx="9" cy="19.3" r="1.5"/><circle cx="16.5" cy="19.3" r="1.5"/>',
    eat:'<path d="M7 3v7.5M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10.5V21M17 21v-7M17 14c-2 0-3-1.6-3-5s1.4-6 3-6z"/>',
    car:'<path d="M4 16.5v-4l2-5.6A2 2 0 0 1 7.9 5.5h8.2A2 2 0 0 1 18 6.9l2 5.6v4zM4 12.5h16"/><path d="M5.5 16.5v2M18.5 16.5v2M7.5 14.5h.01M16.5 14.5h.01"/>',
    home:'<path d="M3.5 11 12 3.8l8.5 7.2M6 9.5V20h12V9.5M10 20v-5.5h4V20"/>',
    kid:'<circle cx="12" cy="12" r="8.5"/><path d="M9 10.5h.01M15 10.5h.01M8.7 14.3a4.2 4.2 0 0 0 6.6 0M12 3.5c-1.4 1.6.4 2.6 1.4 1.7"/>',
    health:'<path d="M12 20s-8-4.7-8-10.6A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.4C20 15.300 12 20 12 20z"/><path d="M12 10.500v4M10 12.500h4"/>',
    cloth:'<path d="M8.500 4 3.500 7l2 4L7.500 10v10h9V10l2 1 2-4-5-3a3.500 3.500 0 0 1-7 0z"/>',
    net:'<path d="M3 9.500a13 13 0 0 1 18 0M6 13a8.600 8.600 0 0 1 12 0M9 16.400a4.300 4.300 0 0 1 6 0M12 19.800h.01"/>',
    power:'<path d="M13 3 5.500 13.500H12L11 21l7.500-10.500H12z"/>',
    gift:'<rect x="4" y="10" width="16" height="10.500" rx="1.500"/><path d="M3 7h18v3H3zM12 7v13.500M12 7S10.500 3 8.300 3.500 8 7 12 7zM12 7s1.500-4 3.700-3.500S16 7 12 7z"/>',
    school:'<path d="m12 4.500 10 4.500-10 4.500L2 9zM6 11v5c3 2.700 9 2.700 12 0v-5"/>',
    wallet:'<path d="M5 8h14v9.500a2.500 2.500 0 0 1-2.500 2.500h-9A2.500 2.500 0 0 1 5 17.500zM5 8l1.500-4h11L19 8M8.500 11.500h7"/>'
  };
  const RULES = [
    [/مطعم|مطاعم|طلع|كافي|قهو|چاي|عشا|غدا|restaurant|cafe/i,'eat'], [/سوق|أكل|اكل|مسوا|غذا|خضر|لحم|بقال|food|grocer/i,'food'],
    [/سيار|بنزين|تكسي|نقل|وقود|car|fuel/i,'car'], [/كهرب|مولد|غاز|power/i,'power'], [/نت|موبايل|انترنت|إنترنت|هاتف|net|phone/i,'net'],
    [/بيت|إيجار|ايجار|منزل|أثاث|home|rent/i,'home'], [/طفل|أطفال|اطفال|روض|حفا|kid/i,'kid'], [/صح|دوا|طبيب|دكتور|علاج|health/i,'health'],
    [/ملابس|لبس|حذاء|cloth/i,'cloth'], [/هدي|عيد|مناسب|gift/i,'gift'], [/مدرس|دراس|تعليم|كتب|جامع|school/i,'school']
  ];
  const iconFor = name => { const r = RULES.find(x => x[0].test(name || '')); return G[r ? r[1] : 'wallet']; };
  const gic = name => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${iconFor(name)}</svg>`;
  /* ---------- الهيدر ---------- */
  const head = document.querySelector('.head-top');
  head.insertBefore($('periodBar'), document.querySelector('.head-actions'));
  const tog = el('button', 'h-btn'); tog.type = 'button'; tog.id = 'btnNight';
  tog.className = ''; tog.innerHTML = BB8; tog.setAttribute('role', 'switch'); tog.setAttribute('aria-label', L('الوضع الليلي','Night mode'));
  const paintTog = () => { tog.setAttribute('aria-checked', document.body.classList.contains('dark')); };
  /* الزر يبدّل ليل ونهار لنفس الثيم — الثيم نفسه ما يتغيّر */
  tog.onclick = () => themeReveal(tog, () => { setDark(!DARK_ON); refreshAppearanceControls(); });
  /* ---------- الشروحات: تشتغل وتنطفي من «؟» أو من الإعدادات ---------- */
  let tips = LS.get('mas_tips') === 'on';
  const tipBtn = el('button', 'h-btn', '؟'); tipBtn.type = 'button'; tipBtn.id = 'btnTips';
  if(LANG.cur === 'en') tipBtn.textContent = '?';
  tipBtn.setAttribute('aria-label', L('الشروحات والتفاصيل','Explanations and details')); tipBtn.title = L('الشروحات والتفاصيل','Explanations and details');
  function paintTips(){
    document.body.classList.toggle('no-tips', !tips);
    tipBtn.setAttribute('aria-pressed', tips);
    const t = $('tipsToggle'); if(t) t.checked = tips;
    shortNotes();
  }
  function setTips(on){ tips = !!on; LS.set('mas_tips', tips ? 'on' : 'off'); paintTips(); toast(tips ? L('اشتغلت الشروحات','Explanations on') : L('انطفت الشروحات','Explanations off')); }
  tipBtn.onclick = () => setTips(!tips);
  /* سطر «المتاح = ...» تحت كل تصنيف: الرقم بس، والمعادلة كاملة ويّا الشروحات. التحذير يبقى دائماً */
  function shortNotes(){
    document.querySelectorAll('.cat-carry').forEach(n => {
      if(n.dataset.full == null){ n.dataset.full = n.textContent; n.classList.toggle('bad', n.textContent.includes('⚠')); }
      const full = n.dataset.full, save = !!n.closest('#saveRows');
      n.textContent = tips || n.classList.contains('bad') ? full : save ? '' : full.split('\n')[0].split(' = ')[0];
    });
  }
  document.querySelector('.head-actions').append(tipBtn, tog);
  const _applyDark = applyDark;
  applyDark = function(){ _applyDark(); paintTog(); drawPace(); };

  /* ---------- اللوحة: هيرو + جيوب + ثلاث لوحات ---------- */
  const hero = el('section', 'hero', `
    <div class="hero-main"><div id="heroNum"></div><p class="hero-day" id="heroDay"></p><div id="heroStats"></div></div>
    <figure class="pace"><figcaption id="paceCap"></figcaption><div class="pace-plot" id="pacePlot"></div></figure>`);
  dash.prepend(hero);
  const stats = [...document.querySelectorAll('.head-stats .hstat')];
  $('heroNum').append(stats[0]); $('heroStats').append(stats[1], stats[2]);
  document.querySelector('.head-stats').remove();
  const pockHead = el('div', 'sec', '<h2>الباقي بكل جيب</h2><div class="pk-filter" role="group" aria-label="' + L('فلتر الجيوب','Filter pockets') + '" hidden></div>');
  /* «الدخل» و«المصروف» بالملخص يودّون لمكانهم */
  [[stats[1], 'tab-budget'], [stats[2], 'tab-add']].forEach(([s, t]) => { s.tabIndex = 0; s.setAttribute('role', 'button'); s.onclick = () => gotoTab(t); s.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); gotoTab(t); } }; });
  const envWrap = $('envList').parentElement, sumWrap = $('summaryCard').parentElement;
  envWrap.prepend(pockHead);
  $('ovSeg').hidden = true;
  sumWrap.before(envWrap);

  /* ---------- مخطط الإيقاع: صرفك الفعلي مقابل الصرف الموزون ---------- */
  function paceData(){
    const b = state.budget, d = state._dash;
    if(!b || !d || !isReady()) return null;
    const a = hasPeriodDates(b) ? b.startDate : state.month + '-01';
    const z = hasPeriodDates(b) ? b.endDate : state.month + '-' + String(daysInMonth(state.month)).padStart(2,'0');
    const n = daysBetween(a, z), sv = saveSet(), day = Array(n).fill(0);
    state.expenses.forEach(e => { if(isFundMove(e, sv)) return; day[Math.max(0, Math.min(n-1, daysBetween(a, e.date) - 1))] += Number(e.amount) || 0; });
    const upto = Math.max(0, Math.min(n, d.prog.elapsed)); let s = 0;
    return { a, z, n, upto, cap:d.totalAvail, day, cum:day.slice(0, upto).map(v => s += v) };
  }
  const shortDate = iso => { const p = iso.split('-'); return Number(p[2]) + '/' + Number(p[1]); };
  let pace = null, drawn = '';
  function drawPace(){
    const box = $('pacePlot'); if(!box) return;
    pace = paceData();
    const W = box.clientWidth, H = box.clientHeight;
    if(!pace || !pace.upto || pace.cap <= 0 || W < 80){ box.innerHTML = ''; $('paceCap').textContent = ''; return; }
    const { n, upto, cap, cum } = pace, pad = 24, top = 10, max = Math.max(cap, cum[upto-1]) * 1.04;
    /* الوقت يمشي بنفس اتجاه القراية */
    const X = i => EN ? 7 + (i / n) * (W - 14) : W - 7 - (i / n) * (W - 14), Y = v => top + (1 - v / max) * (H - pad - top);
    const pts = [[X(0), Y(0)], ...cum.map((v,i) => [X(i+1), Y(v)])];
    const line = pts.map((p,i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    const end = pts[pts.length-1], diff = Math.round(cap * upto / n) - cum[upto-1];
    /* الخط ينرسم مرة وحدة لكل بيانات جديدة، مو بكل رفعة مؤشر */
    const sig = pace.a + cum.join(), cls = sig !== drawn ? ' draw' : ''; drawn = sig;
    box.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${L('مخطط الصرف التراكمي','Cumulative spending chart')}">
      <path class="p-area${cls}" d="${line}L${end[0].toFixed(1)} ${Y(0)}L${X(0)} ${Y(0)}Z"/>
      <path class="p-even" d="M${X(0)} ${Y(0)}L${X(n)} ${Y(cap)}"/>
      <path class="p-line${cls}" pathLength="1" d="${line}"/><path class="p-cur" id="pCur" d=""/>
      <circle class="p-dot" id="pDot" cx="${end[0]}" cy="${end[1]}" r="6"/>
      <text x="${W-4}" y="${H-4}" text-anchor="start" direction="rtl">${shortDate(EN ? pace.z : pace.a)}</text>
      <text x="4" y="${H-4}" text-anchor="end" direction="rtl">${shortDate(EN ? pace.a : pace.z)}</text></svg>`;
    $('paceCap').innerHTML = `<b class="${diff < 0 ? 'bad' : ''}">${diff >= 0 ? L('أقل من المعدل بـ' + fmt(diff), cash(diff) + ' under pace') : L('فوق المعدل بـ' + fmt(-diff), cash(-diff) + ' over pace')}</b><span><i></i>الصرف الموزون</span>`;
    pace.at = upto;
    pace.hit = x => pace.pick(Math.round((EN ? x - 7 : W - 7 - x) / (W - 14) * n));
    pace.pick = (i) => {
      i = pace.at = Math.max(1, Math.min(upto, i));
      $('pDot').setAttribute('cx', pts[i][0]); $('pDot').setAttribute('cy', pts[i][1]);
      $('pCur').setAttribute('d', `M${pts[i][0]} ${top}V${Y(0)}`);
      $('paceCap').innerHTML = `<b>${shortDate(addDays(pace.a, i-1))} · ${L('صرفت ' + fmt(pace.day[i-1]), 'spent ' + cash(pace.day[i-1]))}</b><span>${L('المجموع ' + fmt(cum[i-1]), 'Total ' + cash(cum[i-1]))}</span>`;
    };
  }
  $('pacePlot').addEventListener('pointermove', e => { if(pace && pace.hit) pace.hit(e.clientX - $('pacePlot').getBoundingClientRect().left); });
  $('pacePlot').addEventListener('pointerleave', drawPace);
  /* ضغطة على يوم بالرسم تفتح مصاريفه. بالكيبورد: الأسهم تمشي بالأيام و Enter يفتح */
  const plot = $('pacePlot'); plot.tabIndex = 0; plot.setAttribute('role', 'group'); plot.setAttribute('aria-label', L('الصرف يوم بيوم: الأسهم للتنقّل، و Enter لمصاريف اليوم','Spending by day: arrows to move, Enter for that day'));
  $('paceCap').setAttribute('aria-live', 'polite');
  plot.addEventListener('click', e => { if(pace && pace.hit){ pace.hit(e.clientX - plot.getBoundingClientRect().left); openDay(addDays(pace.a, pace.at - 1)); } });
  plot.addEventListener('blur', drawPace);
  plot.addEventListener('keydown', e => {
    if(!pace || !pace.pick) return;
    const next = EN ? 'ArrowRight' : 'ArrowLeft', prev = EN ? 'ArrowLeft' : 'ArrowRight';
    if(e.key === next) pace.pick(pace.at + 1); else if(e.key === prev) pace.pick(pace.at - 1); else if(e.key === 'Enter') openDay(addDays(pace.a, pace.at - 1)); else return;
    e.preventDefault();
  });
  let lastW = 0;
  const paceObs = new ResizeObserver(() => { const w = $('pacePlot').clientWidth; if(w !== lastW){ lastW = w; drawPace(); } });
  paceObs.observe($('pacePlot'));

  /* العملة مكتوبة بالملخص فوق — الصفوف والبطاقات تاخذ الرقم بس */
  const bare = t => t.replace(/\s*(د\.ع|IQD)\s*/g, ' ').trim();

  /* ---------- الجيب: أيقونة واسم، الباقي، وشريط الصرف ---------- */
  function dressPockets(){
    document.querySelectorAll('#envList > .env').forEach(env => {
      const nm = env.querySelector('.env-name'), top = env.querySelector('.env-top'), l = env.querySelector('.env-left');
      if(!nm || env.querySelector('.pk-body')) return;
      const over = l.classList.contains('over'), used = parseFloat(env.querySelector('.bar i').style.width) || 0;
      env.dataset.i = (env.querySelector('.env-head').getAttribute('onclick').match(/\d+/) || [''])[0];
      env.classList.toggle('is-over', over);
      env.classList.toggle('is-done', !over && used >= 100);
      env.classList.toggle('is-low', !over && used >= 80 && used < 100);
      top.prepend(el('span', 'pk-ic', gic(nm.firstChild.textContent.trim())));
      /* ممكن المترجم سبقنا على هاي العقدة */
      const txt = l.textContent.trim(), m = txt.match(/^(?:باقي|Left|تجاوز|Over)\s+(.+)$/);
      if(m) l.innerHTML = (over ? `<small>${L('تجاوز','Over')}</small> ` : '') + esc(bare(m[1]));
      const cap = env.querySelector('.env-sub span:last-child'), c = cap && cap.textContent.match(/^(?:المتاح|Available)\s+(.+)$/);
      if(c) cap.textContent = L('من ','of ') + bare(c[1]);
      const body = el('div', 'pk-body'), host = env.querySelector('.env-head') || env;
      body.append(...[...host.childNodes]); host.append(body);
      const fix = env.querySelector('.env-fix');
      if(fix){ fix.setAttribute('aria-label', fix.textContent.replace(EMO, '')); fix.textContent = L('غطّيه','Cover'); }
    });
    paintFilter();
  }

  /* ---------- فلتر الجيوب: يطلع بس إذا أكو شي يحتاج انتباه ---------- */
  let only = '';
  const KINDS = [['', L('الكل','All'), '.env'], ['low', L('قرب يخلص','Running low'), '.is-low'], ['over', L('تجاوز','Over'), '.is-over']];
  function paintFilter(){
    const box = pockHead.querySelector('.pk-filter'), all = [...document.querySelectorAll('#envList > .env')], n = s => all.filter(e => e.matches(s)).length;
    if(only && !n(KINDS.find(k => k[0] === only)[2])) only = '';
    box.hidden = !n('.is-low,.is-over');
    const had = document.activeElement && document.activeElement.dataset && box.contains(document.activeElement) ? document.activeElement.dataset.k : null;
    box.innerHTML = KINDS.filter(k => n(k[2])).map(k => `<button type="button" data-k="${k[0]}" aria-pressed="${only === k[0]}">${k[1]}<b>${n(k[2])}</b></button>`).join('');
    box.querySelectorAll('button').forEach(b => { b.onclick = () => { only = b.dataset.k; slide(all, paintFilter); }; if(b.dataset.k === had) b.focus(); });
    const sel = KINDS.find(k => k[0] === only)[2];
    all.forEach(e => { e.hidden = !e.matches(sel); });
  }
  /* البطاقات تمشي لمكانها الجديد بدل ما تقفز */
  function slide(cards, change){
    const was = new Map(cards.filter(c => !c.hidden).map(c => [c, c.getBoundingClientRect()]));
    change(); if(!motionOn()) return;
    cards.filter(c => !c.hidden).forEach(c => {
      const a = was.get(c), b = c.getBoundingClientRect(), opt = { duration:520, easing:'cubic-bezier(.22,.8,.2,1)' };
      if(!a) c.animate([{ opacity:0 }, { opacity:1 }], opt);
      else if(a.left !== b.left || a.top !== b.top) c.animate([{ transform:`translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform:'none' }], opt);
    });
  }

  /* ---------- تفاصيل الجيب: شيت فوق الصفحة، فالبطاقات ما تتحرك من مكانها.
     الأرقام كلها منسوخة من البطاقة اللي رسمها app.js ---------- */
  const moves = list => list.slice().sort((a,b) => String(b.date||'').localeCompare(String(a.date||''))).map(e => expRowHtml(e, saveSet())).join('');
  window.toggleEnv = i => {
    const c = ((state.budget && state.budget.categories) || [])[i], card = document.querySelector(`#envList > .env[data-i="${i}"]`);
    if(!c || !card) return;
    const part = s => card.querySelector(s).cloneNode(true), left = catLeft(c.name), days2 = state._dash ? state._dash.prog.left : 0;
    const list = state.expenses.filter(e => e.category === c.name);
    modalOpen(`<div class="pks ${[...card.classList].filter(x => /^is-/.test(x)).join(' ')}"><h2><span class="pk-ic">${gic(c.name)}</span>${esc(c.name)}</h2><div class="pks-num"></div><div class="pks-info"></div>
      ${left > 0 && days2 > 0 ? `<p class="pks-day">${L(`يكفيك <b>${fmt(Math.floor(left / days2))}</b> باليوم لنهاية الفترة`, `Enough for <b>${cash(Math.floor(left / days2))}</b> a day until the period ends`)}</p>` : ''}
      ${state.locked ? '' : `<div class="pks-act"><button type="button" class="btn" id="pksAdd">${L('سجّل مصروف','Add expense')}</button>${left < 0 ? `<button type="button" class="btn ghost" id="pksFix">${L('غطّيه من صندوق','Cover from a fund')}</button>` : ''}</div>`}
      <h3>${L('الحركات','Activity')}</h3><div class="pks-list">${list.length ? moves(list) : `<p class="none">${L('ماكو حركات بهاي الفترة.','Nothing here this period.')}</p>`}</div></div>`);
    const box = document.querySelector('.pks');
    box.querySelector('.pks-num').append(part('.env-left'), part('.bar'), part('.env-sub'));
    box.querySelector('.pks-info').append(...[...card.querySelectorAll('.env-carry')].map(n => n.cloneNode(true)));
    if($('pksAdd')) $('pksAdd').onclick = () => openAdd({ category:c.name });
    if($('pksFix')) $('pksFix').onclick = () => openCoverDeficit(c.name);
  };
  function openDay(iso){
    const sv = saveSet(), list = state.expenses.filter(e => e.date === iso && !isFundMove(e, sv)), sum = list.reduce((a,e) => a + (Number(e.amount) || 0), 0);
    modalOpen(`<div class="pks"><h2>${esc(dayName(iso))}</h2><div class="pks-num"><span class="env-left">${amt(sum)}</span></div>
      ${state.locked ? '' : `<div class="pks-act"><button type="button" class="btn" id="pksAdd">${L('سجّل مصروف بهاليوم','Add expense on this day')}</button></div>`}
      <div class="pks-list">${list.length ? moves(list) : `<p class="none">${L('ما صرفت شي بهاليوم.','No spending on this day.')}</p>`}</div></div>`);
    if($('pksAdd')) $('pksAdd').onclick = () => openAdd({ date:iso });
  }

  /* ---------- اللوحات الثلاث تحت الجيوب ---------- */
  const ring = (pct, done) => { const c = 2 * Math.PI * 20; return `<svg class="ring${done ? ' done' : ''}" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="rv" cx="24" cy="24" r="20" stroke-dasharray="${(c * pct / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 24 24)"/></svg>`; };
  renderDashView = function(){
    const box = $('summaryCard'); if(!box) return;
    if(session && _billsSeen !== state.month){ _billsSeen = state.month; loadBills().then(renderDashView).catch(() => {}); }
    const funds = state._dashFunds || [], sv = saveSet();
    const recent = state.expenses.filter(e => !isFundMove(e, sv)).slice(0, 5);
    const bills = billsItems.slice().sort((a,b) => (a.paid - b.paid) || ((a.dueDay||99) - (b.dueDay||99)));
    const due = billsItems.filter(b => !b.paid).reduce((s,b) => s + (Number(b.amount)||0), 0);
    const sec = (title, side, body, go, label) => `<section class="panel"><div class="sec"><h2>${title}</h2><span>${side}</span></div>${body}<button type="button" class="more" onclick="${go}">${label}</button></section>`;
    box.onclick = null;
    box.innerHTML =
      sec('آخر المصاريف', '', recent.length ? recent.map(e => expRowHtml(e, sv)).join('') : '<p class="none">ماكو مصاريف بهاي الفترة. سجّل أول مصروف من زر الإضافة.</p>', "gotoTab('tab-add')", 'كل المصاريف') +
      sec('صناديق الادخار', funds.length ? fmt(state._fundTotal || 0) : '', funds.length ? funds.slice(0, 5).map(f => {
        const pct = f.goal > 0 ? Math.max(0, Math.min(100, Math.round(f.bal / f.goal * 100))) : 0, done = f.goal > 0 && f.bal >= f.goal;
        return `<button type="button" class="fundrow" onclick="gotoFunds()"><span class="rwrap">${ring(pct, done)}<b>${f.goal > 0 ? (done ? ic('check') : pct + L('٪','%')) : '—'}</b></span><span class="fr-t"><b>${esc(f.name)}</b></span><b class="fr-a">${amt(f.bal)}</b></button>`; }).join('') : '<p class="none">ماكو صناديق بعد. ضيف أول صندوق من الميزانية.</p>', funds.length ? 'gotoFunds()' : "gotoTab('tab-budget')", funds.length ? 'كل الصناديق' : 'افتح الميزانية') +
      (BILLS_ON && billsItems.length ? sec('الفواتير', billsItems.length ? (due > 0 ? 'باقي ' + fmt(due) : 'كلها مدفوعة') : '', bills.length ? bills.map(b => `<div class="billrow${b.paid ? ' paid' : ''}"><button type="button" class="tick" aria-pressed="${!!b.paid}" aria-label="${b.paid ? L('رجّعها غير مدفوعة','Mark unpaid') : L('أشّرها مدفوعة','Mark paid')}: ${esc(b.name)}" onclick="toggleBill('${b.id}',${!b.paid})">${b.paid ? ic('check') : ''}</button><span class="fr-t"><b>${esc(b.name)}</b>${b.dueDay ? `<small>يوم ${b.dueDay}</small>` : ''}</span><b class="fr-a">${amt(b.amount)}</b></div>`).join('') : '<p class="none">ماكو فواتير هالشهر.</p>', "gotoTab('tab-bills')", 'إدارة الفواتير') : '');
  };
  const _renderBills = renderBills;
  renderBills = function(){ _renderBills(); tidy(); if(dash.classList.contains('active')) renderDashView(); };

  /* ---------- صف الحركة: أيقونة التصنيف بلونه ---------- */
  const _row = expRowHtml;
  expRowHtml = function(e, sv){
    const t = el('div', '', _row(e, sv)), k = kindOf(e, sv), tag = KIND_UI[k] ? KIND_UI[k].tag : '', dot = t.querySelector('.cat-dot');
    if(k === 'spend'){ dot.innerHTML = gic(e.category); }
    else dot.innerHTML = ic(/xfer/.test(k) ? 'swap' : /adv|rep/.test(k) ? 'clock' : 'bank');
    t.querySelector('.meta').innerHTML = `<span class="m-date">${esc(shortDate(e.date))} · </span>${esc(e.category || L('بلا تصنيف','No category'))}${e.by ? `<span class="m-by"> · ${esc(e.by)}</span>` : ''}${tag && !(e.desc || '').includes(tag.replace(' · ', '')) ? tag : ''}`;
    const am = t.querySelector('.amt'); am.textContent = bare(am.textContent);
    return t.innerHTML;
  };
  /* عناوين الأيام بسجل الحركات */
  const _list = renderExpenseList;
  const dayName = iso => { const t = todayISO(); return iso === t ? L('اليوم','Today') : iso === addDays(t, -1) ? L('أمس','Yesterday') : new Date(iso + 'T12:00').toLocaleDateString(L('ar-IQ-u-nu-latn','en-GB'), { weekday:'long', day:'numeric', month:'long' }); };
  renderExpenseList = function(){
    _list();
    const by = new Map(state.expenses.map(e => [String(e.id), e])), rows = [...document.querySelectorAll('#expList > .exp[data-id]')], sum = {};
    rows.forEach(r => { const e = by.get(r.dataset.id); if(e) sum[e.date] = (sum[e.date] || 0) + Number(e.amount); });
    let last = '';
    rows.forEach(r => { const e = by.get(r.dataset.id); if(e && e.date !== last){ last = e.date; r.before(el('div', 'dayhead', `<b>${esc(dayName(last))}</b><span>${fmt(sum[last])}</span>`)); } });
  };
  /* app.js ربط النسخة القديمة بالفلاتر وقت التحميل — نعيد الربط */
  $('fltText').removeEventListener('input', _list); $('fltText').addEventListener('input', () => renderExpenseList());
  $('fltBy').removeEventListener('change', _list); $('fltBy').addEventListener('change', () => renderExpenseList());

  /* ---------- الإيموجي اللي بأول العناوين الثابتة ينشال (أسماءك ما تنلمس) ---------- */
  const EMO = /^[\s\u{2190}-\u{2BFF}\u{1F000}-\u{1FAFF}\u{FE0F}\u{200D}]+/u;
  function tidy(){
    main.querySelectorAll('h2,label,.bl-stat>span:first-child,.goal-line>span:first-child,.fund-name,.bl-verdict,.env-carry,.chip-btn,.bm-chip,.st-lbl,.set-sec,.goal-lbl').forEach(n => { const t = n.firstChild; if(t && t.nodeType === 3 && EMO.test(t.data)) t.data = t.data.replace(EMO, ''); });
    main.querySelectorAll('.save-head').forEach(n => { const t = n.firstChild; if(t && t.nodeType === 3) t.data = L('صناديق الادخار','Savings funds'); });
    const fx = $('fixInfo'); if(fx) fx.classList.toggle('calm', !!(state.budget && state.budget.fixedDate));
    shortNotes();
    document.querySelectorAll('#saveList .fund').forEach(f => { f.querySelectorAll('.bar i').forEach(i => i.style.removeProperty('background')); });
  }

  setInterval(() => { if(state._insights) state._insights = state._insights.map(t => t.replace(EMO, '')); }, 1000);
  const _insight = renderInsightCard;
  renderInsightCard = function(){ state._insights = (state._insights || []).map(t => t.replace(EMO, '')); _insight(); };
  const _period = renderPeriodBar;
  renderPeriodBar = function(){
    _period();
    const b = state.budget;
    if(!hasPeriodDates(b)) return;
    const left = monthProgress(state.month, b).left;
    $('pbRange').textContent = shortDate(b.startDate) + L(' ← ',' → ') + shortDate(b.endDate) + (left > 0 ? L(' · باقي ' + arCount(left, 'يوم', 'يومين', 'أيام', 'يوم'), ' · ' + days(left) + ' left') : L(' · انتهت',' · ended'));
  };

  const _render = render;
  render = function(){
    state._envOpen = null;      /* تفاصيل الجيب صارت بشيت، مو جوّا البطاقة */
    _render();
    const d = state._dash;
    if(d){
      const left = d.prog.left;
      $('heroDay').innerHTML = !isReady() ? '' : left > 0 ? L(`تكدر تصرف <b>${fmt(d.canDaily)}</b> باليوم، وباقي ${arCount(left, 'يوم واحد', 'يومين', 'أيام', 'يوم')}`, `You can spend <b>${cash(d.canDaily)}</b> a day, ${days(left)} left`) : 'هاي الفترة انتهت';
      const inc = stats[1].querySelector('.val'), sp = stats[2].querySelector('.val');
      if(inc && sp) $('heroStats').hidden = !isReady();
    }
    if(dash.classList.contains('active')) dressPockets();
    if(isReady()) rollNumber(stats[0].querySelector('.val'));
    drawPace(); tidy();
  };

  /* ---------- التنقّل: ٤ أماكن + زر إضافة بالنص، والباقي بـ«المزيد» ---------- */
  const q = t => nav.querySelector(`[data-tab="${t}"]`);
  const label = (b, t) => { [...b.childNodes].filter(n => n.nodeType === 3).forEach(n => n.remove()); b.append(el('span', '', t)); };
  label(q('tab-dash'), 'الرئيسية'); label(q('tab-add'), 'المصاريف'); label(q('tab-save'), 'الادخار'); label(q('tab-budget'), 'الميزانية'); label(q('tab-bills'), 'الفواتير');
  label(q('tab-recon'), 'المطابقة'); label(q('tab-ledger'), 'الدفتر'); label(q('tab-audit'), 'التدقيق'); label(q('tab-settings'), 'الإعدادات');
  q('tab-add').querySelector('use').setAttribute('href', '#i-list');
  const plus = el('button', 'n-add', ic('plus') + '<span>مصروف جديد</span>'); plus.type = 'button'; plus.setAttribute('aria-label', L('مصروف جديد','New expense'));
  const more = el('button', 'n-more', ic('grid') + '<span>المزيد</span>'); more.type = 'button';
  q('tab-dash').querySelector('use').setAttribute('href', '#i-wallet');
  nav.append(plus, more);
  const MORE = { 'tab-budget':'الراتب وتقسيمه', 'tab-bills':'الفواتير الشهرية', 'tab-recon':'عدّ فلوسك وقارنها', 'tab-ledger':'كل حساب وحركاته', 'tab-audit':'تأكد من الأرصدة', 'tab-settings':'الشكل والعائلة والنسخ' };
  more.onclick = () => {
    modalOpen('<h2>المزيد</h2><div class="moregrid">' + Object.keys(MORE).filter(t => q(t).style.display !== 'none').map(t => `<button type="button" onclick="modalClose();gotoTab('${t}')">${q(t).querySelector('svg').outerHTML}<b>${q(t).textContent.trim()}</b><small>${MORE[t]}</small></button>`).join('') + `</div><div class="set-toggle"><span class="st-lbl">${L('الشروحات والتفاصيل','Explanations and details')}</span><label class="switch"><input type="checkbox" id="moreTips" aria-label="${L('الشروحات والتفاصيل','Explanations and details')}" ${tips ? 'checked' : ''}><span class="track"></span><span class="knob"></span></label></div><button type="button" class="btn ghost" id="moreOut">خروج</button>`);
    $('moreTips').onchange = e => setTips(e.target.checked);
    $('moreOut').onclick = () => $('btnLogout').click();
  };
  const _goto = gotoTab;
  gotoTab = function(id){ document.body.dataset.view = id; _goto(id); more.classList.toggle('active', id in MORE); if(id === 'tab-dash'){ dressPockets(); renderDashView(); drawPace(); } tidy(); };
  document.body.dataset.view = 'tab-dash';

  /* ---------- شيت الإضافة السريعة ---------- */
  function openAdd(pre){
    if(!isReady() || inFlight) return toast('انتظر تحميل الفترة', true);
    if(state.locked) return toast('الفترة مقفلة. افتح فترة ثانية حتى تسجّل.', true);
    pre = pre || {};
    let cat = pre.category || '';
    const cats = (state.budget.categories || []).filter(c => c.type !== 'save');
    modalOpen(`<form id="qaForm" class="qa" autocomplete="off"><h2>مصروف جديد</h2>
      <label class="qa-amt" for="qaAmt"><input id="qaAmt" type="text" inputmode="numeric" placeholder="0" aria-label="المبلغ"><span>${esc((CURRENCIES[CURRENCY] || CURRENCIES.iqd).sym.replace('د.ع', L('د.ع','IQD')))}</span></label>
      <div class="qa-cats" role="group" aria-label="التصنيف">${cats.map((c,i) => `<button type="button" data-i="${i}" aria-pressed="${c.name === cat}"><i>${gic(c.name)}</i>${esc(c.name)}</button>`).join('')}</div>
      <p class="qa-left" id="qaLeft" aria-live="polite"></p>
      <label for="qaDesc">التفاصيل</label><input id="qaDesc" type="text" placeholder="شنو اشتريت؟" value="${esc(pre.desc || '')}">
      <label for="qaDate">التاريخ</label><input id="qaDate" type="date" value="${pre.date || periodDefaultDate(state.budget, state.month)}">
      <button class="btn" type="submit">سجّل المصروف</button></form>`);
    const a = $('qaAmt'), hint = () => {
      const l = $('qaLeft'); if(!cat){ l.textContent = ''; return; }
      const left = catLeft(cat) - num(a.value);
      l.className = 'qa-left' + (left < 0 ? ' bad' : ''); l.textContent = left < 0 ? L(`يتجاوز «${cat}» بـ${fmt(-left)}`, `“${cat}” goes over by ${cash(-left)}`) : L(`يبقى بـ«${cat}» ${fmt(left)}`, `${cash(left)} left in “${cat}”`);
    };
    a.addEventListener('input', () => { const s = plainNum(a.value).replace(/[^\d.]/g, ''); const p = s.split('.'); a.value = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p.length > 1 ? '.' + p[1] : ''); hint(); });
    document.querySelectorAll('.qa-cats button').forEach(b => { b.onclick = () => { const n = cats[b.dataset.i].name; cat = cat === n ? '' : n; document.querySelectorAll('.qa-cats button').forEach(x => x.setAttribute('aria-pressed', cats[x.dataset.i].name === cat)); hint(); }; });
    /* الصوت يعبّي بس — الحفظ يبقى بزر «سجّل المصروف».
       كل تسجيل يشيل اللي عبّاه التسجيل اللي قبله، حتى ما يبقى مبلغ قديم
       ويّا مصروف جديد. اللي كتبه المستخدم بإيده ما ينمسح. */
    let said = {};
    if(window.voiceButton) voiceButton($('qaForm'), r => {
      const put = (f, v, k) => { if(v || (k in said && f.value === said[k])) f.value = v || ''; if(v) said[k] = f.value; else delete said[k]; };
      put(a, r.amount ? amt(r.amount) : '', 'amount'); put($('qaDesc'), r.desc, 'desc');
      if(r.date) $('qaDate').value = r.date;
      const want = r.category || (said.cat && cat === said.cat ? '' : cat);
      if(want !== cat){ const i = cats.findIndex(c => c.name === (want || cat)); if(i >= 0) document.querySelector(`.qa-cats button[data-i="${i}"]`).click(); }
      said.cat = r.category || ''; hint();
      const on = document.querySelector('.qa-cats [aria-pressed=true]'); if(on) on.scrollIntoView({ block:'nearest', inline:'center' });
    });
    hint(); setTimeout(() => a.focus(), 120);
    let busy = false;
    $('qaForm').onsubmit = async ev => {
      ev.preventDefault();
      const amount = num(a.value); if(busy) return; if(amount <= 0){ a.focus(); return toast('دخّل المبلغ', true); }
      busy = true; loading(true);
      const month = state.month;
      try{
        const res = await apiPost({ action:'addExpense', month, date:$('qaDate').value || todayISO(), amount, desc:$('qaDesc').value.trim(), category:cat });
        if(guardAuth(res)) return;
        if(!res.ok) throw new Error(res.error || 'خطأ');
        modalClose(); sndSad(); try{ holmesReact('expense'); }catch(_){}
        toast(res.pending ? L('انحفظ بالجهاز، ','Saved on this device, ') + (res.error || L('بانتظار المزامنة','waiting to sync')) : 'انحفظ المصروف ✓', !!res.error);
        if(month === state.month) await loadMonth(month);
      }catch(err){ toast(L('ما انحفظ، ومدخلاتك بعدها موجودة: ','Not saved; your entry is still here: ') + err.message, true); }
      finally{ busy = false; loading(false); }
    };
  }
  /* الباقي بالتصنيف: من دالة app.js نفسها */
  const catLeft = name => catAvailable(name);
  plus.onclick = () => openAdd();
  const _quick = window.useQuick;
  window.useQuick = id => { const it = quickItems.find(x => x.id === id); if(it && !quickEditing && !(it.amount > 0)) return openAdd({ desc:it.label, category:it.category }); return _quick(id); };
  /* الإعدادات: مفتاح الشروحات أول قسم المظهر، وعنوان لكود العائلة حتى يبقى مفهوم بدون الشرح */
  const _settings = renderSettings;
  renderSettings = function(){
    _settings();
    const look = document.querySelector('#settingsBody [data-g="look"] .sa-body'), code = document.querySelector('#settingsBody .famcode');
    if(look){
      look.prepend(el('div', 'set-toggle', `<span class="st-lbl">${L('الشروحات والتفاصيل','Explanations and details')}</span><label class="switch"><input type="checkbox" id="tipsToggle" aria-label="${L('الشروحات والتفاصيل','Explanations and details')}" ${tips ? 'checked' : ''}><span class="track"></span><span class="knob"></span></label>`));
      $('tipsToggle').onchange = e => setTips(e.target.checked);
    }
    if(code) code.before(el('label', '', L('كود العائلة','Family code')));
    tidy();
  };
  paintTips(); paintTog();
})();
