// Set dark mode and language before the page draws, so there is no flash.
// A file (not inline) so the Content Security Policy can block inline scripts.
try {
  var t = localStorage.getItem('hostelry_theme');
  if (t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');
  if (localStorage.getItem('hostelry_lang') === 'ur') { document.documentElement.lang = 'ur'; document.documentElement.dir = 'rtl'; }
} catch (e) {}
