// Połączenie ze wspólną bazą (Supabase -> Project Settings -> API Keys).
// Klucz "publishable" / "anon" jest jawny z założenia — chroni go logowanie
// i reguły z pliku supabase/setup.sql. Klucza "service_role" tu NIE wklejamy.
window.SPIZARNIA_CONFIG = {
  supabaseUrl: '',
  supabaseKey: ''
};
