// Połączenie ze wspólną bazą (Supabase -> Project Settings -> API Keys).
// Klucz "publishable" jest jawny z założenia — chroni go logowanie
// i reguły z pliku supabase/setup.sql. Klucza "secret" tu NIGDY nie wklejamy.
window.SPIZARNIA_CONFIG = {
  supabaseUrl: 'https://hncdhnitsioictdxsisc.supabase.co',
  supabaseKey: 'sb_publishable_JK0zjQi4EsN7j4mC6uUSxw_r7GSz4uE'
};
