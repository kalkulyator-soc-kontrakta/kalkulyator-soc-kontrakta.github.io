/* Платный доступ к готовым документам.
   Бесплатно: расчёт, вердикт по доходу, контроль сметы, чек-лист документов и порядок подачи.
   Платно: печатный бизнес-план и текст выступления на комиссии - то, с чем человек идёт защищаться.

   Как устроено: страница придумывает случайный код покупки (32 знака) и отдаёт его приёмнику оплат вместе с заказом.
   Робокасса подтверждает оплату приёмнику, страница спрашивает его по тому же коду и открывает документы.
   Расчёт и почта в приёмнике не хранятся. Коды старого образца (выданные вручную) проверяются по хэшам из codes.js. */
window.Доступ = (function () {
  'use strict';
  const КЛЮЧ = 'доступ-оплачен';
  const КОД = 'покупка-код';
  const ПОКУПКА = /^[0-9a-f]{32}$/;
  let вСессии = false;

  function читать(ключ) { try { return localStorage.getItem(ключ) || ''; } catch (e) { return ''; } }
  function писать(ключ, значение) { try { localStorage.setItem(ключ, значение); } catch (e) { /* приватный режим */ } }

  function есть() { return вСессии || читать(КЛЮЧ) === '1'; }
  function запомнить() { вСессии = true; писать(КЛЮЧ, '1'); }

  let кодВСессии = '';
  function кодПокупки() {
    const сохранённый = кодВСессии || читать(КОД);
    if (ПОКУПКА.test(сохранённый)) return сохранённый;
    кодВСессии = Array.from(crypto.getRandomValues(new Uint8Array(16))).map((b) => b.toString(16).padStart(2, '0')).join('');
    писать(КОД, кодВСессии);
    return кодВСессии;
  }
  function начатая() { const к = кодВСессии || читать(КОД); return ПОКУПКА.test(к) ? к : ''; }

  const адрес = (путь) => window.НАСТРОЙКИ.приёмник + путь;

  /** Оплачен ли код покупки. true - доступ открыт и запомнен. */
  function спросить(код) {
    return fetch(адрес('/license?product=' + window.НАСТРОЙКИ.товар + '&code=' + код), { cache: 'no-store' })
      .then((r) => r.json())
      .then((о) => {
        if (о.ready) { кодВСессии = код; писать(КОД, код); запомнить(); }
        return !!о.ready;
      });
  }

  /** Заказ: приёмник отвечает подписанной формой для страницы оплаты Робокассы. */
  function заказать(почта) {
    return fetch(адрес('/order'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: window.НАСТРОЙКИ.товар, code: кодПокупки(), email: почта, agree: true })
    }).then((r) => r.json().then((о) => {
      if (!r.ok || !о.action) throw new Error(о.error || 'Не удалось создать заказ');
      return о;
    }));
  }

  /** Проверка введённого кода: покупки (спросить приёмник) или старого образца (по хэшам). */
  function проверить(код) {
    const введён = String(код || '').trim();
    if (ПОКУПКА.test(введён.toLowerCase())) return спросить(введён.toLowerCase()).catch(() => false);
    const чистый = введён.toUpperCase();
    if (!чистый || !window.crypto || !crypto.subtle) return Promise.resolve(false);
    const данные = new TextEncoder().encode('soccontract-2026' + чистый);
    return crypto.subtle.digest('SHA-256', данные).then((буфер) => {
      const сплошной = Array.from(new Uint8Array(буфер)).map((b) => b.toString(16).padStart(2, '0')).join('');
      // Хэши на сайте лежат группами по 8 символов - так их не путает с номером документа
      // сканер безопасности; сравниваем в том же виде.
      const хэш = (сплошной.match(/.{8}/g) || []).join('-');
      const ок = (window.КОДЫ || []).indexOf(хэш) !== -1;
      if (ок) запомнить();
      return ок;
    });
  }

  return { есть, проверить, запомнить, заказать, спросить, начатая };
})();
