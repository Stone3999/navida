// ============================================================
//  Pega aquí los datos de tu proyecto de Supabase
//  (Project Settings → API)
// ============================================================
export const environment = {
  supabaseUrl: 'https://obnhtusbfbttcifxcozr.supabase.co',
  supabaseAnonKey: 'sb_publishable_1tosci749QdC3wBQJMgGJA_KjZV93-D',
  bucket: '_navida-media',
};

export const isSupabaseConfigured =
  environment.supabaseUrl.startsWith('https://') &&
  !environment.supabaseUrl.includes('TU-PROYECTO') &&
  environment.supabaseAnonKey.length > 40 &&
  !environment.supabaseAnonKey.includes('TU_ANON_KEY');
