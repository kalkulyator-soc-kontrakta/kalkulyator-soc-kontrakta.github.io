/* Файл Word из документа, который уже показан на странице. Собирается в браузере, наружу ничего не уходит. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Файл = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ШИРИНА = 10204; // лист A4 минус поля по 15 мм, в двадцатых долях пункта
  const esc = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const есть = (у, к) => у.classList && у.classList.contains(к);

  /** Строчная разметка: жирный, перенос, места «впишите». о - {b, i, sz, color, nowrap, план}. */
  function куски(узел, о) {
    let r = '';
    узел.childNodes.forEach((у) => {
      if (у.nodeType === 3) {
        let т = у.nodeValue.replace(/[ \t\r\n]+/g, ' ');
        if (!т) return;
        if (о.nowrap) т = т.replace(/ /g, '\u00a0');
        r += '<w:r><w:rPr>' + (о.b ? '<w:b/>' : '') + (о.i ? '<w:i/>' : '') + (о.color ? '<w:color w:val="' + о.color + '"/>' : '') +
          (о.sz ? '<w:sz w:val="' + о.sz + '"/><w:szCs w:val="' + о.sz + '"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(т) + '</w:t></w:r>';
      } else if (у.nodeType === 1) {
        const т = у.tagName;
        if (т === 'BR') r += '<w:r><w:br/></w:r>';
        else if (т === 'I' && о.план && есть(узел, 'впиши')) return; // в плане на бумаге остаётся чистая строка
        else r += куски(у, Object.assign({}, о, т === 'B' || т === 'STRONG' ? { b: true } : т === 'I' || т === 'EM' ? { i: true, sz: 18, color: '444444' } : {}));
      }
    });
    return r;
  }
  const абзац = (свойства, r) => '<w:p><w:pPr>' + свойства + '</w:pPr>' + r + '</w:p>';
  const отступ = (до, после, строка) => '<w:spacing w:before="' + до + '" w:after="' + после + '" w:line="' + (строка || 276) + '" w:lineRule="auto"/>';
  const ЧЕРТА = '<w:pBdr><w:left w:val="single" w:sz="16" w:space="10" w:color="000000"/></w:pBdr>';

  /** Ширина колонок по содержимому: самое длинное слово помещается целиком, остаток делится по объёму текста. */
  function колонки(строки) {
    const n = Math.max.apply(null, строки.map((с) => с.reduce((a, я) => a + (я.colSpan || 1), 0))); const мин = []; const вес = [];
    for (let k = 0; k < n; k++) {
      мин[k] = 0; вес[k] = 1;
      строки.forEach((с) => {
        if (!с[k] || с.some((я) => я.colSpan > 1)) return;
        const т = с[k].textContent.trim();
        const слово = есть(с[k], 'r') ? т.length : Math.max.apply(null, т.split(/\s+/).map((x) => x.length));
        мин[k] = Math.max(мин[k], слово * 122 + 260); вес[k] = Math.max(вес[k], Math.min(т.length, 60));
      });
    }
    const занято = мин.reduce((a, b) => a + b, 0);
    if (занято >= ШИРИНА) return мин.map((x) => Math.floor(x * ШИРИНА / занято));
    const сумма = вес.reduce((a, b) => a + b, 0);
    return мин.map((x, k) => Math.floor(x + (ШИРИНА - занято) * вес[k] / сумма));
  }

  function таблица(т, о) {
    const ряды = Array.from(т.querySelectorAll('tr')); const ячейки = ряды.map((р) => Array.from(р.children));
    const w = колонки(ячейки); const итог = есть(т, 'sum'); const цел = есть(т, 'half') || есть(т, 'smeta') || итог;
    const край = (имя, sz, цвет) => '<w:' + имя + ' w:val="' + (sz ? 'single' : 'nil') + '"' + (sz ? ' w:sz="' + sz + '" w:space="0" w:color="' + цвет + '"' : '') + '/>';
    const рамка = ['top', 'left', 'bottom', 'right'].map((x) => край(x, итог ? 12 : 4, '000000')).join('') + край('insideH', 4, итог ? '999999' : '000000') + край('insideV', итог ? 0 : 4, '000000');
    return '<w:tbl><w:tblPr><w:tblW w:w="' + w.reduce((a, b) => a + b, 0) + '" w:type="dxa"/><w:tblBorders>' + рамка + '</w:tblBorders><w:tblLayout w:type="fixed"/>' +
      '<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="110" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="110" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
      '<w:tblGrid>' + w.map((x) => '<w:gridCol w:w="' + x + '"/>').join('') + '</w:tblGrid>' +
      ряды.map((р, i) => '<w:tr><w:trPr><w:cantSplit/>' + (р.parentNode.tagName === 'THEAD' ? '<w:tblHeader/>' : '') + '</w:trPr>' + ячейки[i].map((я, j) => {
        const k = ячейки[i].slice(0, j).reduce((a, x) => a + (x.colSpan || 1), 0); const через = я.colSpan || 1;
        const шапка = я.tagName === 'TH'; const право = есть(я, 'r');
        return '<w:tc><w:tcPr><w:tcW w:w="' + w.slice(k, k + через).reduce((a, b) => a + b, 0) + '" w:type="dxa"/>' + (через > 1 ? '<w:gridSpan w:val="' + через + '"/>' : '') + (шапка ? '<w:shd w:val="clear" w:color="auto" w:fill="EEEEEE"/>' : '') + '</w:tcPr>' +
          абзац((цел && i < ряды.length - 1 ? '<w:keepNext/>' : '') + отступ(0, 0, 252) + '<w:jc w:val="' + (право ? 'right' : 'left') + '"/>',
            куски(я, { план: о.план, b: шапка || есть(р, 'total'), sz: есть(я, 'c') ? 19 : 21, color: есть(я, 'c') ? '333333' : '', nowrap: право })) + '</w:tc>';
      }).join('') + '</w:tr>').join('') + '</w:tbl>' + абзац(отступ(0, 60, 120), '');
  }

  function тело(корень) {
    const списки = []; // вид каждого списка: своя нумерация с единицы
    const о = { план: false, речь: false };
    const блоки = (узел, цитата) => Array.from(узел.children).map((у) => {
      const т = у.tagName; const sz = цитата ? 28 : 0; const пол = цитата ? ЧЕРТА : ''; const сдвиг = цитата ? '<w:ind w:left="260"/>' : '';
      if (т === 'H1') return абзац('<w:pStyle w:val="Heading1"/>', куски(у, о));
      if (т === 'H2') return абзац('<w:pStyle w:val="Heading2"/>' + (есть(у, 'new') ? '<w:pageBreakBefore/>' : ''), куски(у, о));
      if (т === 'TABLE') return таблица(у, о);
      if (т === 'UL' || т === 'OL') {
        списки.push(т === 'OL' ? 1 : есть(у, 'box') ? 2 : 0); const id = списки.length;
        return Array.from(у.children).map((п) => абзац('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="' + id + '"/></w:numPr>' + пол + отступ(0, есть(у, 'qa') || т === 'OL' ? 120 : 80), куски(п, Object.assign({ sz: sz }, о)))).join('');
      }
      if (т === 'P') {
        const вид = есть(у, 'sub') ? { до: 0, п: 240, jc: 'center', sz: 20, color: '333333' } : есть(у, 'delo') ? { до: 0, п: 120, jc: 'center', sz: 28, b: true }
          : есть(у, 'note') ? { до: 0, п: 140, jc: 'both', sz: 19, color: '333333' } : есть(у, 'sign') ? { до: 480, п: 140, jc: 'left' }
            : есть(у, 'who') ? { до: 0, п: 160, jc: 'left', line: 400 } : { до: 0, п: 140, jc: цитата ? 'left' : 'both', sz: sz };
        if (вид.jc === 'both' && у.querySelector('br')) вид.jc = 'left'; // иначе строки перед переносом растягиваются
        const кТаблице = у.nextElementSibling && у.nextElementSibling.tagName === 'TABLE' ? '<w:keepNext/>' : '';
        return абзац(кТаблице + пол + отступ(вид.до, вид.п, вид.line) + сдвиг + '<w:jc w:val="' + вид.jc + '"/>', куски(у, Object.assign({}, о, { b: вид.b, sz: вид.sz, color: вид.color })));
      }
      if (у.children.length) {
        if (есть(у, 'plan')) о.план = true;
        return блоки(у, цитата || т === 'BLOCKQUOTE');
      }
      return у.textContent.trim() ? абзац(отступ(0, 140), куски(у, о)) : '';
    }).join('');
    return { xml: блоки(корень, false), списки: списки };
  }

  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'; const ШАПКА = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ШРИФТ = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>';
  function части(корень, название) {
    const д = тело(корень);
    const стиль = (n, sz, jc, до, п) => '<w:style w:type="paragraph" w:styleId="Heading' + n + '"><w:name w:val="heading ' + n + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>' + отступ(до, п) + '<w:jc w:val="' + jc + '"/><w:outlineLvl w:val="' + (n - 1) + '"/></w:pPr><w:rPr><w:b/><w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr></w:style>';
    const вид = (id, f, t) => '<w:abstractNum w:abstractNumId="' + id + '"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="' + f + '"/><w:lvlText w:val="' + t + '"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="425" w:hanging="425"/></w:pPr>' + (id === 2 ? '<w:rPr><w:rFonts w:ascii="Segoe UI Symbol" w:hAnsi="Segoe UI Symbol" w:cs="Segoe UI Symbol"/></w:rPr>' : '') + '</w:lvl></w:abstractNum>';
    return {
      '[Content_Types].xml': ШАПКА + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>',
      '_rels/.rels': ШАПКА + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>',
      'docProps/core.xml': ШАПКА + '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + esc(название) + '</dc:title></cp:coreProperties>',
      'word/_rels/document.xml.rels': ШАПКА + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>',
      'word/styles.xml': ШАПКА + '<w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr>' + ШРИФТ + '<w:sz w:val="23"/><w:szCs w:val="23"/><w:lang w:val="ru-RU"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' + стиль(1, 34, 'center', 0, 80) + стиль(2, 26, 'left', 280, 100) + '</w:styles>',
      'word/numbering.xml': ШАПКА + '<w:numbering ' + NS + '>' + вид(0, 'bullet', '•') + вид(1, 'decimal', '%1.') + вид(2, 'bullet', '☐') + д.списки.map((v, i) => '<w:num w:numId="' + (i + 1) + '"><w:abstractNumId w:val="' + v + '"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>').join('') + '</w:numbering>',
      'word/document.xml': ШАПКА + '<w:document ' + NS + '><w:body>' + д.xml + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="851" w:right="851" w:bottom="1021" w:left="851" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>'
    };
  }

  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function crc32(б) { let c = 0xFFFFFFFF; for (let i = 0; i < б.length; i++) c = CRC[(c ^ б[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  /** Архив без сжатия: docx - это zip с XML внутри. */
  function zip(файлы) {
    const код = new TextEncoder(); const куски = []; const опись = []; let где = 0; let длина = 0;
    const числа = (пары) => { const б = new Uint8Array(пары.reduce((a, п) => a + п[1], 0)); const в = new DataView(б.buffer); let i = 0; пары.forEach(([x, n]) => { if (n === 2) в.setUint16(i, x, true); else в.setUint32(i, x, true); i += n; }); return б; };
    Object.keys(файлы).forEach((имя) => {
      const и = код.encode(имя); const д = код.encode(файлы[имя]);
      const общее = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x21, 2], [crc32(д), 4], [д.length, 4], [д.length, 4], [и.length, 2], [0, 2]];
      const местный = числа([[0x04034b50, 4]].concat(общее));
      const центр = числа([[0x02014b50, 4], [20, 2]].concat(общее, [[0, 2], [0, 2], [0, 2], [0, 4], [где, 4]]));
      куски.push(местный, и, д); опись.push(центр, и); где += местный.length + и.length + д.length; длина += центр.length + и.length;
    });
    const n = Object.keys(файлы).length;
    const все = куски.concat(опись, [числа([[0x06054b50, 4], [0, 2], [0, 2], [n, 2], [n, 2], [длина, 4], [где, 4], [0, 2]])]);
    const r = new Uint8Array(все.reduce((a, б) => a + б.length, 0)); let i = 0; все.forEach((б) => { r.set(б, i); i += б.length; });
    return r;
  }

  const ТИП = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function скачать(корень, название) {
    const url = URL.createObjectURL(new Blob([zip(части(корень, название))], { type: ТИП }));
    const a = document.createElement('a'); a.href = url; a.download = название + '.docx'; a.hidden = true;
    (корень.closest('dialog') || document.body).appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return { скачать: скачать, zip: zip, crc32: crc32 };
});
