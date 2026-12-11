// Dev preview only: no request leaves the browser. Every network call gets an
// empty answer, so the preview can never read or change real data.
// Must be imported before anything that creates the Supabase client.
const realFetch = window.fetch.bind(window);
const empty = () => new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });

window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  // The dev server's own files (code, fonts, icons) are fine; everything else is blocked.
  if (url.startsWith(location.origin)) return realFetch(input, init);
  return empty();
};

export {};
