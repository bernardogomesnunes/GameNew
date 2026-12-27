// Runs in the page's head, before the game (scripts/lang/plugin.js fills in
// FILES and START, and gives this a file of its own). It finds the player's
// language: `?lang=` in the address, then the one they chose, then the
// browser's. English needs nothing more.
(function (FILES, START) {
  var here = document.currentScript.src, asked, kept, lang = 'en', i;
  var known = function (l) { l = String(l || '').slice(0, 2).toLowerCase(); return l === 'en' || FILES[l] ? l : null; };
  try { asked = new URLSearchParams(location.search).get('lang'); } catch (e) { /* none */ }
  try { kept = localStorage.getItem('duilt.language'); } catch (e) { /* private window */ }
  var list = [asked, kept].concat(navigator.languages || [navigator.language]);
  for (i = 0; i < list.length; i++) if (known(list[i])) { lang = known(list[i]); break; }
  window.DUILT_LANGUAGE = lang;
  if (lang === 'en') return;
  document.documentElement.lang = lang === 'pt' ? 'pt-PT' : lang;
  // Written, so the words are here before the game's code runs.
  document.write('<script src="' + here.replace(/[^/]*$/, '') + FILES[lang] + '"><\/script>');
  // The loading screen is up before the game: its words change as it arrives.
  var say = START[lang];
  var see = new MutationObserver(function () {
    var label = document.querySelector('#loading .ld-label');
    if (!label) return;
    see.disconnect();
    document.title = say.title;
    if (label.textContent === START.en.loading) label.textContent = say.loading;
    document.getElementById('loading').setAttribute('aria-label', say.label);
  });
  see.observe(document.documentElement, { childList: true, subtree: true });
})(__FILES__, __START__);
