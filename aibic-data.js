/* Aibic Merkezi Veri Kaynağı (aibic-data.js)
 * Site genelinde soru, kelime, kavram sayıları ve Hicrî/Milâdî vefat tarihleri için tek kaynak.
 */
(function (global) {
  'use strict';

  const COUNTS = {
    ydsQuestions: 1076,
    ydsVocab: 1037,
    ydsGrammar: 17,
    belagatConcepts: 104,
    belagatSources: 2140,
    belagatReadings: 26,
    belagatBooks: 281,
    haritaFigures: 105,
    haritaCities: 57,
    haritaPapers: 115,
    lehceWords: 737
  };

  /* Merkezi âlim ve şair vefat tarihleri (Hicrî / Milâdî kesin eşleşmeler) */
  const SCHOLARS = {
    'ebu-ubeyde': { name: 'Ebû Ubeyde Ma‘mer b. el-Müsennâ', deathH: 209, deathM: 824, deathLabel: 'ö. 209/824' },
    'ibn-sinan-hafaci': { name: 'İbn Sinân el-Hafâcî', deathH: 466, deathM: 1073, deathLabel: 'ö. 466/1073' },
    'ibn-resik': { name: 'İbn Reşîk el-Kayrevânî', deathH: 456, deathM: 1064, deathLabel: 'ö. 456/1064' },
    'el-cahiz': { name: 'el-Câhiz', deathH: 255, deathM: 869, deathLabel: 'ö. 255/869' },
    'ibn-kuteybe': { name: 'İbn Kuteybe', deathH: 276, deathM: 889, deathLabel: 'ö. 276/889' },
    'ibnul-mutezz': { name: 'İbnü’l-Mu‘tez', deathH: 296, deathM: 908, deathLabel: 'ö. 296/908' },
    'kudame-b-cafer': { name: 'Kudâme b. Ca‘fer', deathH: 337, deathM: 948, deathLabel: 'ö. 337/948' },
    'ebu-hilal-askeri': { name: 'Ebû Hilâl el-Askerî', deathH: 400, deathM: 1009, deathLabel: 'ö. 400/1009' },
    'bakillani': { name: 'el-Bâkıllânî', deathH: 403, deathM: 1013, deathLabel: 'ö. 403/1013' },
    'abdulkahir-curcani': { name: 'Abdülkâhir el-Cürcânî', deathH: 471, deathM: 1078, deathLabel: 'ö. 471/1078' },
    'zemahseri': { name: 'ez-Zemahşerî', deathH: 538, deathM: 1144, deathLabel: 'ö. 538/1144' },
    'fahreddin-razi': { name: 'Fahreddin er-Râzî', deathH: 606, deathM: 1210, deathLabel: 'ö. 606/1210' },
    'sekkaki': { name: 'es-Sekkâkî', deathH: 626, deathM: 1229, deathLabel: 'ö. 626/1229' },
    'ibnul-esir': { name: 'Ziyâeddin İbnü’l-Esîr', deathH: 637, deathM: 1239, deathLabel: 'ö. 637/1239' },
    'hatib-kazvini': { name: 'Hatîb el-Kazvînî', deathH: 739, deathM: 1338, deathLabel: 'ö. 739/1338' },
    'teftazani': { name: 'Sa‘deddin et-Teftâzânî', deathH: 792, deathM: 1390, deathLabel: 'ö. 792/1390' },
    'sibeveyhi': { name: 'Sîbeveyhi', deathH: 180, deathM: 796, deathLabel: 'ö. 180/796' },
    'halil-b-ahmed': { name: 'Halîl b. Ahmed', deathH: 175, deathM: 791, deathLabel: 'ö. 175/791' },
    'ferra': { name: 'el-Ferrâ', deathH: 207, deathM: 822, deathLabel: 'ö. 207/822' },
    'muberred': { name: 'el-Müberred', deathH: 285, deathM: 898, deathLabel: 'ö. 285/898' },
    'ibn-cinni': { name: 'İbn Cinnî', deathH: 392, deathM: 1002, deathLabel: 'ö. 392/1002' },
    'mutenebbi': { name: 'el-Mütenebbî', deathH: 354, deathM: 965, deathLabel: 'ö. 354/965' },
    'ebu-temmam': { name: 'Ebû Temmâm', deathH: 231, deathM: 846, deathLabel: 'ö. 231/846' },
    'buhturi': { name: 'el-Buhtürî', deathH: 284, deathM: 897, deathLabel: 'ö. 284/897' },
    'ebu-nuvas': { name: 'Ebû Nüvâs', deathH: 198, deathM: 814, deathLabel: 'ö. 198/814' },
    'maarri': { name: 'Ebü’l-Alâ el-Maarrî', deathH: 449, deathM: 1057, deathLabel: 'ö. 449/1057' }
  };

  /* İsim eşleşmesi için normalize yardımcı */
  function normKey(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[’'`‘]/g, '')
      .replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u')
      .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g')
      .replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ı/g, 'i')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function findScholar(nameOrId) {
    if (!nameOrId) return null;
    if (SCHOLARS[nameOrId]) return SCHOLARS[nameOrId];
    const n = normKey(nameOrId);
    if (!n) return null;
    if (n.includes('ebu ubeyde') || n.includes('mamer')) return SCHOLARS['ebu-ubeyde'];
    if (n.includes('ibn sinan') || n.includes('hafaci')) return SCHOLARS['ibn-sinan-hafaci'];
    if (n.includes('ibn resik') && !n.includes('husri')) return SCHOLARS['ibn-resik'];
    for (const k in SCHOLARS) {
      const sn = normKey(SCHOLARS[k].name);
      if (n === sn || n.includes(sn) || sn.includes(n)) return SCHOLARS[k];
    }
    return null;
  }

  /* Milâdî yıldan Hicrî yıl tahmini (622 sonrası kesin kayıt yoksa) */
  function gregorianToHijri(mYear) {
    const m = Number(mYear);
    if (!isFinite(m) || m < 622) return null;
    return Math.round((m - 622) * (33 / 32));
  }

  /**
   * Vefat tarihini Hicrî/Milâdî birlikte biçimlendirir: ör. "ö. 209/824"
   * @param {number|string} deathM - Milâdî vefat yılı
   * @param {number|string} [deathH] - Hicrî vefat yılı (opsiyonel)
   * @param {string} [nameOrId] - Bilinen âlim kaydını kontrol etmek için ad/kimlik
   * @param {string} [lang] - 'tr' | 'ar' | 'en'
   */
  function formatDeathDate(deathM, deathH, nameOrId, lang) {
    const sc = findScholar(nameOrId);
    const l = lang || (document.documentElement.getAttribute('lang') || 'tr').slice(0, 2);
    const prefix = l === 'ar' ? 'ت ' : (l === 'en' ? 'd. ' : 'ö. ');

    if (sc && sc.deathH && sc.deathM) {
      return prefix + sc.deathH + '/' + sc.deathM;
    }

    const m = parseInt(deathM, 10);
    if (!isFinite(m)) return '';
    let h = deathH != null ? parseInt(deathH, 10) : null;
    if (!isFinite(h) && m >= 622) {
      h = gregorianToHijri(m);
    }
    if (h && m >= 622) {
      return prefix + h + '/' + m;
    }
    // 622 öncesi (Câhiliye) şairler için Milâdî yıl
    return prefix + m;
  }

  function formatNumber(n, lang) {
    const l = lang || (document.documentElement.getAttribute('lang') || 'tr').slice(0, 2);
    try {
      return Number(n).toLocaleString(l === 'en' ? 'en-US' : 'tr-TR');
    } catch (_) {
      return String(n);
    }
  }

  function applyCounts(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-aibic-count]').forEach(function (el) {
      const key = el.getAttribute('data-aibic-count');
      if (key && Object.prototype.hasOwnProperty.call(COUNTS, key)) {
        el.textContent = formatNumber(COUNTS[key]);
      }
    });
  }

  global.AIBIC_DATA = {
    counts: COUNTS,
    scholars: SCHOLARS,
    findScholar: findScholar,
    gregorianToHijri: gregorianToHijri,
    formatDeathDate: formatDeathDate,
    formatNumber: formatNumber,
    applyCounts: applyCounts
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { applyCounts(); });
  } else {
    applyCounts();
  }
})(window);
