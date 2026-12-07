'use strict';

(() => {
  const actions = document.querySelector('#interpretation .result-actions');
  if (!actions) return;
  const result = document.createElement('a');
  result.className = 'btn btn-small btn-outline';
  result.dataset.plazaLink = 'result';
  actions.append(result);
  const localize = () => {
    const japanese = document.documentElement.lang === 'ja';
    const url = new URL('plaza/', document.baseURI);
    if (japanese) url.searchParams.set('lang', 'ja');
    result.textContent = japanese ? 'この和歌への気持ちを綴る' : '이 와카에 대한 마음 남기기';
    if (currentWaka) url.searchParams.set('card', currentWaka.deckId);
    result.href = url;
  };
  document.addEventListener('waka:work', localize);
  new MutationObserver(localize).observe(document.documentElement, {attributes:true,attributeFilter:['lang']});
  localize();
  const card = new URL(location.href).searchParams.get('view-card');
  if (card && /^[0-9]{1,3}$/.test(card) && byId.has(Number(card))) {
    switchTab('collection');
    openArchiveCard(byId.get(Number(card)));
  }
})();
