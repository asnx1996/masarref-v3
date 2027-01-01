// ============================================================
//  voice-expense — تسجيل صوتي ← حقول مصروف (ما يحفظ أي شي)
// ============================================================
//  الصوت يروح لـOpenAI يصير نص، والنص يروح لـClaude Sonnet يطلّع
//  المبلغ والتصنيف والتاريخ. النتيجة ترجع للنموذج، والمستخدم هو اللي
//  يتأكد ويضغط «سجّل المصروف». هاي الدالة ما تكتب بقاعدة البيانات،
//  وما تخزن الصوت ولا النص.
//
//  ليش Edge Function؟ المفتاحين مدفوعين — لو انحطوا بالواجهة أي واحد ياخذهم.
//
//  الأسرار (Supabase ← Edge Functions ← Secrets):
//    OPENAI_API_KEY        مفتاح OpenAI
//    ANTHROPIC_API_KEY     مفتاح Claude Console
//    VOICE_HOUSEHOLD_IDS   أرقام العوائل المسموحة، بينهن فارزة. التسجيل
//                          بالموقع مفتوح، فبدون هالقائمة أي حساب جديد
//                          يصرف من رصيدك. فارغة = الميزة مطفية للكل.
//
//  الرفع: supabase functions deploy voice-expense
// ============================================================

import { createClient } from 'jsr:@supabase/supabase-js@2';
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { extract, MAX_AUDIO_BYTES, readInput, transcribe, UserError } from './core.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST بس' }, 405);
  try {
    // ---------- ١) منو اللي يطلب؟ ----------
    const auth = req.headers.get('Authorization') || '';
    const token = auth.replace(/^Bearer\s+/i, '');
    if (!token) throw new UserError('الدخول مطلوب', 401);
    // بصلاحية المستخدم نفسه (RLS) — ما نحتاج مفتاح الخدمة هنا
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false }, global: { headers: { Authorization: auth } },
    });
    const { data: who, error: whoErr } = await db.auth.getUser(token);
    if (whoErr || !who?.user) throw new UserError('الدخول مطلوب', 401);

    // ---------- ٢) عائلته مسموحة؟ ----------
    const { data: me } = await db.from('profiles').select('household_id').eq('id', who.user.id).single();
    const allowed = (Deno.env.get('VOICE_HOUSEHOLD_IDS') || '').split(',').map((s) => s.trim()).filter(Boolean);
    const inList = !!me?.household_id && allowed.includes(me.household_id);
    const openai = Deno.env.get('OPENAI_API_KEY'), anthropic = Deno.env.get('ANTHROPIC_API_KEY');
    // الواجهة تسأل قبل ما تعرض الزر — بلا صوت وبلا كلفة
    if ((req.headers.get('content-type') || '').includes('application/json')) return json({ enabled: inList && !!openai && !!anthropic });
    if (!inList) throw new UserError('التسجيل بالصوت مو مفعّل لعائلتك', 403);
    if (!openai || !anthropic) throw new Error('missing API key secrets');

    // ---------- ٣) الصوت ← نص ← حقول ----------
    if (Number(req.headers.get('content-length') || 0) > MAX_AUDIO_BYTES + 50_000) throw new UserError('التسجيل طويل، خليه أقل من 30 ثانية', 413);
    const form = await req.formData().catch(() => { throw new UserError('ما وصل تسجيل'); });
    const input = readInput(form);
    const heard = await transcribe(input, openai);
    const claude = new Anthropic({ apiKey: anthropic, timeout: 25_000, maxRetries: 1 });
    return json(await extract(heard, input, claude));
  } catch (e) {
    if (e instanceof UserError) return json({ error: e.message }, e.status);
    // التفاصيل للسجل بس، بدون الصوت أو النص
    console.error('voice-expense', e instanceof Error ? e.message : e);
    return json({ error: 'ما كدرت أفهم التسجيل هسه، جرّب بعد شوية أو اكتبه بإيدك' }, 502);
  }
});
