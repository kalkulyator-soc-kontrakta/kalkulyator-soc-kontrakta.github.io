/* Ссылка с расчётом: переносит данные и код покупки в другой браузер или на другое устройство.
   Всё лежит после знака # - эта часть адреса на сервер не уходит, страница убирает её сразу после чтения. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Перенос = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const МЕТКА = '#raschet=';
  // Русская буква - один байт, иначе ссылка вдвое длиннее и мессенджеры её режут. Редкие знаки - как \uXXXX.
  function упаковать(данные) {
    const т = JSON.stringify(данные).replace(/[^\x00-\x7f\u0400-\u047f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    let б = '';
    for (let i = 0; i < т.length; i++) { const c = т.charCodeAt(i); б += String.fromCharCode(c < 128 ? c : c - 0x400 + 128); }
    return МЕТКА + btoa(б).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function распаковать(хвост) {
    if (String(хвост || '').indexOf(МЕТКА) !== 0) return null;
    try {
      const б = atob(хвост.slice(МЕТКА.length).replace(/-/g, '+').replace(/_/g, '/'));
      let т = '';
      for (let i = 0; i < б.length; i++) { const c = б.charCodeAt(i); т += String.fromCharCode(c < 128 ? c : c - 128 + 0x400); }
      const д = JSON.parse(т);
      return д && typeof д === 'object' ? д : null;
    } catch (e) { return null; }
  }
  /** Страница открыта внутри приложения (ВКонтакте и другие): скачивание и печать там часто закрыты. */
  function внутриПриложения(ua) {
    return /; wv\)|VKAndroidApp|com\.vk|vk_ios|VKiOS|FBAN|FBAV|Instagram/i.test(ua) || (/iPhone|iPad/.test(ua) && !/Safari\//.test(ua));
  }
  return { упаковать, распаковать, внутриПриложения, МЕТКА };
});
