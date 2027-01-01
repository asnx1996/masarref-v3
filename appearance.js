/* Appearance preferences are local to this device, independent of account data. */
/* ثلاث ثيمات بس، كل وحدة ٦٠/٣٠/١٠: خلفية، لون ثانوي (النص والملخص)، ولون الأزرار.
   الدرجات نفسها بـui27.css (بلوك «الثيمات الثلاث»). */
const APPEARANCE_THEMES = {
  plant:  { name:'نبتة', en:'Plant', note:'كريمي، أسود، وأخضر غامق', noteEn:'Cream, black, deep green', background:'solid', accent:'#0D3721', chart:['#0D3721','#181818','#5E7A6A','#8C8C82','#A9B8AC'] },
  sun:    { name:'برتقالي', en:'Orange', note:'أبيض، أسود، وبرتقالي', noteEn:'White, black, orange', background:'solid', accent:'#F39A34', chart:['#F39A34','#0C0C0C','#8A8A8A','#F8C78D','#C4C4C4'] },
  wallet: { name:'محفظة', en:'Wallet', note:'كحلي، أبيض، وبنفسجي', noteEn:'Navy, white, purple', background:'solid', accent:'#4A39A3', chart:['#FFFFFF','#8F80DE','#C9C3F0','#6A59C8','#A9A7D6'], dark:true }
};
Object.entries(APPEARANCE_THEMES).forEach(([id,t]) => {
  PALETTES[id] = Object.assign(makePal(t.name, t.accent, '#B47725', '#287A57', '#C23B36'), { chart: t.chart });
});
const isModernAppearance = id => Object.hasOwn(APPEARANCE_THEMES, id);
const APPEARANCE_BACKGROUNDS = {
  solid: ['سادة', 'Solid'], glow: ['إضاءة ناعمة', 'Soft glow'],
  curves: ['انحناءات', 'Curves'], mesh: ['تدرّج حريري', 'Silk gradient'],
  dots: ['نقاط ناعمة', 'Soft dots'], linen: ['نسيج خفيف', 'Fine linen'],
  landscape: ['الشمس والجبال', 'Landscape']
};
const appearanceText = (ar, en) => typeof LANG !== 'undefined' && LANG.cur === 'en' ? en : ar;
function currentBackground(){
  const saved = LS.get('mas_background');
  return Object.hasOwn(APPEARANCE_BACKGROUNDS, saved) ? saved
    : (APPEARANCE_THEMES[curPaletteId()]?.background || 'glow');
}
function backgroundStrength(){
  const value = LS.get('mas_background_strength');
  const n = value === null ? 55 : Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 55;
}
let appearanceTransitionTimer;
function pauseAppearanceTransitions(){
  document.documentElement.classList.add('appearance-switching');
  clearTimeout(appearanceTransitionTimer);
  // A timer also releases the guard when a tab is in the background.
  appearanceTransitionTimer = setTimeout(() => {
    void document.body.offsetHeight;
    document.documentElement.classList.remove('appearance-switching');
  }, 80);
}
function syncAppearance(){
  const theme = curPaletteId();
  document.body.dataset.appearance = APPEARANCE_THEMES[theme] ? theme : 'classic';
  document.body.dataset.background = currentBackground();
  document.body.style.setProperty('--background-strength', backgroundStrength() / 100);
  document.body.classList.toggle('sky-on', currentBackground() === 'landscape');
}
function appearanceSettings(){
  const theme = curPaletteId(), background = currentBackground();
  return `<section class="appearance-settings" aria-labelledby="appearanceTitle">
    <div class="appearance-heading"><div><h3 id="appearanceTitle">${appearanceText('خلّيه على ذوقك', 'Make it yours')}</h3>
    <p>${appearanceText('اختار الثيم، وغيّر الخلفية مثل ما تحب.', 'Choose a theme, then make the background your own.')}</p></div>
    <span class="appearance-local">${appearanceText('ينحفظ تلقائياً', 'Saved automatically')}</span></div>
    <div class="theme-choices" role="group" aria-label="${appearanceText('الثيم', 'Theme')}">
    ${Object.entries(APPEARANCE_THEMES).map(([id,t]) => `<button type="button" class="theme-choice" data-theme-choice="${id}" aria-pressed="${theme===id}">
      <span class="theme-preview preview-${id}" aria-hidden="true"><span class="preview-top"><i></i><i></i></span><span class="preview-balance"><i></i><b>850,000</b></span><span class="preview-rows"><i></i><i></i><i></i></span><span class="preview-action"></span></span>
      <span class="theme-label"><b>${appearanceText(t.name,t.en)}</b><span class="theme-check" aria-hidden="true">${ic('check')}</span></span>
      <span class="theme-description">${appearanceText(t.note,t.noteEn)}</span></button>`).join('')}
    </div>
    <div class="background-heading"><h4>${appearanceText('الخلفية', 'Background')}</h4><span>${appearanceText('مستقلة عن لون الثيم', 'Independent of theme colors')}</span></div>
    <div class="background-choices" role="group" aria-label="${appearanceText('الخلفية', 'Background')}">
    ${Object.entries(APPEARANCE_BACKGROUNDS).map(([id,n]) => `<button type="button" data-background-choice="${id}" aria-pressed="${background===id}"><span class="background-swatch swatch-${id}" aria-hidden="true"></span><span>${appearanceText(...n)}</span><span class="background-check" aria-hidden="true">${ic('check')}</span></button>`).join('')}
    </div>
    <div id="backgroundStrengthControl" ${['solid','landscape'].includes(background)?'hidden':''}>
      <label for="backgroundStrength">${appearanceText('وضوح الخلفية', 'Background intensity')}</label>
      <div class="background-slider"><input type="range" id="backgroundStrength" min="0" max="100" step="5" value="${backgroundStrength()}"><output id="backgroundStrengthValue" for="backgroundStrength">${backgroundStrength()}%</output></div>
    </div>
  </section>`;
}
function refreshAppearanceControls(){
  const theme = curPaletteId(), background = currentBackground();
  document.querySelectorAll('[data-theme-choice]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeChoice === theme));
  document.querySelectorAll('[data-background-choice]').forEach(b => b.setAttribute('aria-pressed', b.dataset.backgroundChoice === background));
  if($('landscapeControls')) $('landscapeControls').hidden = background !== 'landscape';
  if($('backgroundStrengthControl')) $('backgroundStrengthControl').hidden = ['solid','landscape'].includes(background);
  if($('legacyDarkControl')) $('legacyDarkControl').hidden = !!APPEARANCE_THEMES[theme];
}
function bindAppearanceSettings(){
  document.querySelectorAll('[data-theme-choice]').forEach(button => {
    button.onclick = () => {
      // Keep the settings DOM and keyboard focus intact when applying colors.
      applyPalette(button.dataset.themeChoice);
      refreshAppearanceControls();
      toast(appearanceText('انحفظ الثيم ✓', 'Theme saved ✓'));
    };
  });
  document.querySelectorAll('[data-background-choice]').forEach(button => {
    button.onclick = () => {
      pauseAppearanceTransitions();
      LS.set('mas_background', button.dataset.backgroundChoice);
      syncAppearance();
      updateSky();
      refreshAppearanceControls();
      toast(appearanceText('انحفظت الخلفية ✓', 'Background saved ✓'));
    };
  });
  const slider = $('backgroundStrength');
  if(slider){
    slider.oninput = () => {
      document.body.style.setProperty('--background-strength', Number(slider.value) / 100);
      $('backgroundStrengthValue').textContent = slider.value + '%';
    };
    slider.onchange = () => LS.set('mas_background_strength', slider.value);
  }
}
