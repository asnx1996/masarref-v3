/* ============================================================
   voice.js — تسجيل المصروف بالصوت
   ------------------------------------------------------------
   يسجّل بالمتصفح ← دالة voice-expense بالسيرفر ← يعبّي نموذج
   «مصروف جديد». ما يحفظ أي شي: الحفظ يبقى بزر المستخدم.
   voiceButton(form, onFill) ينادى من openAdd() بـui27.js.
   ============================================================ */
(function(){
  const MAX_MS = 30000, L = (ar, en) => LANG.cur === 'en' ? en : ar;
  const MIC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6"/></svg>';
  const supported = () => !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  /* آيفون يسجّل mp4، والباقي webm */
  const pickType = () => ['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';

  async function send(blob){
    const epoch = sessionEpoch, body = new FormData();
    body.append('audio', new File([blob], 'expense', { type: blob.type.split(';')[0] }));
    body.append('today', todayISO());
    body.append('currency', CURRENCY);
    body.append('categories', JSON.stringify(((state.budget && state.budget.categories) || []).filter(c => c.type !== 'save').map(c => c.name)));
    const { data, error } = await sb.functions.invoke('voice-expense', { body });
    if(epoch !== sessionEpoch || !session) return null;
    if(error){
      let msg = '';
      try{ msg = (await error.context.json()).error; }catch(_){}
      throw new Error(msg || L('ما وصلت للخادم، جرّب مرة ثانية', 'Could not reach the server, try again'));
    }
    if(!data || data.error) throw new Error((data && data.error) || L('رد غير مفهوم', 'Unexpected reply'));
    return data;
  }

  /* الزر يطلع بس إذا السيرفر گال الميزة مفعّلة لهاي العائلة. الجواب «إي» ينحفظ
     لحد ما تنسد الصفحة؛ غيره ينسأل مرة ثانية بالفتحة الجاية. */
  let okFor = '';
  async function enabled(){
    const hh = session && session.hh;
    if(!hh || navigator.onLine === false) return false;
    if(okFor === hh) return true;
    try{
      const { data } = await sb.functions.invoke('voice-expense', { body:{ check:true } });
      if(data && data.enabled === true && session && session.hh === hh){ okFor = hh; return true; }
    }catch(_){}
    return false;
  }

  window.voiceButton = async function(form, onFill){
    if(!supported() || !(await enabled()) || !form.isConnected) return;
    const box = document.createElement('div'); box.className = 'qa-voice';
    box.innerHTML = `<button type="button" class="qa-mic">${MIC}<span></span></button><p class="qa-heard" role="status"></p>`;
    form.querySelector('h2').after(box);
    const btn = box.firstChild, lab = btn.querySelector('span'), note = box.lastChild;
    let rec = null, stream = null, tick = 0, mode = 'idle';
    const say = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); };
    const paint = (m, t) => { mode = m; box.dataset.mode = m; lab.textContent = t; btn.disabled = m === 'wait'; };
    const idle = () => paint('idle', L('سجّل بالصوت', 'Say it'));
    const release = () => { clearInterval(tick); if(stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
    const gone = () => !form.isConnected || !form.closest('.show');
    idle();

    async function start(){
      if(navigator.onLine === false) return say(L('التسجيل بالصوت يحتاج نت. اكتب المصروف وينحفظ بالجهاز.', 'Voice needs a connection. Type the expense and it stays on this device.'), true);
      paint('wait', L('افتح المايك…', 'Opening the mic…')); say('');
      try{ stream = await navigator.mediaDevices.getUserMedia({ audio:{ echoCancellation:true, noiseSuppression:true } }); }
      catch(e){
        idle();
        return say(e.name === 'NotAllowedError' ? L('المايك ممنوع. اسمح للموقع بيه من إعدادات المتصفح.', 'The microphone is blocked. Allow it in the browser settings.')
          : L('ما لگيت مايك بهذا الجهاز.', 'No microphone found on this device.'), true);
      }
      if(gone()) return release();
      const chunks = [], type = pickType();
      try{
        rec = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond:32000 }, type ? { mimeType:type } : {}));
        rec.ondataavailable = e => { if(e.data.size) chunks.push(e.data); };
        rec.onerror = () => { release(); idle(); say(L('وقف التسجيل، جرّب مرة ثانية.', 'Recording stopped, try again.'), true); };
        rec.onstop = () => { const ms = Date.now() - t0; release(); finish(new Blob(chunks, { type:rec.mimeType || type }), ms); };
        rec.start();
      }catch(_){ release(); idle(); return say(L('هذا المتصفح ما يكدر يسجّل.', 'This browser cannot record.'), true); }
      const t0 = Date.now();
      const show = () => {
        const s = Math.floor((Date.now() - t0) / 1000);
        /* انسد الشيت؟ المايك لازم ينطفي */
        if(gone()){ rec.onstop = null; rec.stop(); return release(); }
        if(Date.now() - t0 >= MAX_MS) return stop();
        paint('rec', L('خلصت', 'Done') + ' · 0:' + String(s).padStart(2, '0'));
      };
      show(); tick = setInterval(show, 250);
      say(L('احچي هسه: «خمسة آلاف بنزين»', 'Speak now: “five thousand for fuel”'));
    }
    const stop = () => { clearInterval(tick); if(rec && rec.state !== 'inactive') rec.stop(); };

    async function finish(blob, ms){
      if(gone()) return;
      if(ms < 500 || !blob.size){ idle(); return say(L('التسجيل قصير. اضغط، احچي، بعدين اضغط «خلصت».', 'Too short. Tap, speak, then tap Done.'), true); }
      paint('wait', L('دا أفهم…', 'Working it out…')); say('');
      try{
        const r = await send(blob);
        if(!r || gone()) return;
        onFill(r);
        const warn = [r.amount ? (r.check ? L('تأكد من المبلغ.', 'Check the amount.') : '') : L('ما سمعت مبلغ، اكتبه.', 'No amount heard, type it in.'),
          r.more ? L('سمعت أكثر من مصروف، عبّيت الأول بس.', 'Heard more than one expense; filled in the first only.') : ''].filter(Boolean).join(' ');
        say(L('سمعت: ', 'Heard: ') + '«' + r.heard + '»' + (warn ? ' — ' + warn : ''), !!warn);
      }catch(e){ if(!gone()) say(e.message, true); }
      finally{ idle(); }
    }
    btn.onclick = () => mode === 'rec' ? stop() : mode === 'idle' ? start() : 0;
  };
})();
