// ============================================================
//  Pega aquí los datos de tu proyecto de Supabase
//  (Project Settings → API)
// ============================================================
export const environment = {
  supabaseUrl: 'https://obnhtusbfbttcifxcozr.supabase.co',
  supabaseAnonKey: 'TU_ANON_KEY',
  bucket: '_navida-media',
};

export const isSupabaseConfigured =
  environment.supabaseUrl.startsWith('https://') &&
  !environment.supabaseUrl.includes('TU-PROYECTO') &&
  environment.supabaseAnonKey.length > 40 &&
  !environment.supabaseAnonKey.includes('TU_ANON_KEY');
