import {temizle,gorselBasligi} from './temizle.js'
import {baslikBul} from './bolumler.js'

export const DOSYA_SINIRI = 20 * 1024 * 1024;
export const METIN_SINIRI = 200_000;
export const PDF_SAYFA_SINIRI = 60;

export function dosyaTuru(ad = '', mime = '') {
  const uzanti = ad.toLowerCase().match(/\.([a-z]+)$/)?.[1];
  if (uzanti) return ['pdf','docx','txt','md'].includes(uzanti) ? uzanti : null;
  return ({'application/pdf':'pdf', 'text/plain':'txt', 'text/markdown':'md',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'docx'})[mime] ?? null;
}

export function metniTemizle(metin, sinav=false) {
  const temiz = metin.normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f­​﻿]/g, '')
    .replace(sinav ? / /g : /[ \t ]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const karakterler = [...temiz.slice(0, 2 * METIN_SINIRI + 1)];
  const kisaltildi = karakterler.length > METIN_SINIRI;
  return { metin: kisaltildi ? karakterler.slice(0, METIN_SINIRI).join('') : temiz, kisaltildi };
}

const VARLIKLAR = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function varlikCoz(metin) {
  return metin.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (tum, ad) => {
    if (ad[0] === '#') {
      const kod = ad[1].toLowerCase() === 'x' ? parseInt(ad.slice(2), 16) : Number(ad.slice(1));
      return kod > 0 && kod <= 0x10ffff ? String.fromCodePoint(kod) : '';
    }
    return VARLIKLAR[ad.toLowerCase()] ?? tum;
  });
}

// word/document.xml içeriğinden paragraf, sekme ve satır sonlarını koruyarak metni çıkarır.
export function wordXmlMetni(xml) {
  const parcalar = [];
  const etiket = /<w:(t|tab|br|cr|p)(?=[\s/>])([^>]*?)(\/?)>|<\/w:(p|t)>/g;
  let icerik = false;
  let son = 0;
  for (const eslesme of xml.matchAll(etiket)) {
    if (icerik) parcalar.push(varlikCoz(xml.slice(son, eslesme.index)));
    const [, ad, , kapali, kapanan] = eslesme;
    icerik = false;
    if (kapanan === 'p') parcalar.push('\n');
    else if (ad === 't' && !kapali) icerik = true;
    else if (ad === 'tab') parcalar.push('\t');
    else if (ad === 'br' || ad === 'cr' || (ad === 'p' && kapali)) parcalar.push('\n');
    son = eslesme.index + eslesme[0].length;
  }
  return parcalar.join('');
}

export const ACIK_SINIR = 20 * 1024 * 1024;

// Açılan veri boyutu akış sırasında sınırlanır (ZIP bombasına karşı).
async function inflate(veri, sinir = ACIK_SINIR) {
  const okuyucu = new Blob([veri]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parcalar = [];
  let toplam = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    toplam += value.length;
    if (toplam > sinir) {
      await okuyucu.cancel();
      throw new Error('çok büyük');
    }
    parcalar.push(value);
  }
  const sonuc = new Uint8Array(toplam);
  let konum = 0;
  for (const parca of parcalar) { sonuc.set(parca, konum); konum += parca.length; }
  return sonuc;
}

// Yalnızca word/document.xml girdisini okuyan küçük bir ZIP okuyucu.
export async function docxMetni(arabellek) {
  const bayt = new Uint8Array(arabellek);
  const gorunum = new DataView(arabellek);
  const hata = new Error('Word dosyası okunamadı. Dosyayı .docx olarak yeniden kaydedin veya metni yapıştırın.');
  let eocd = -1;
  for (let i = bayt.length - 22; i >= Math.max(0, bayt.length - 65_557); i--) {
    if (gorunum.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw hata;
  const kayitSayisi = gorunum.getUint16(eocd + 10, true);
  const dizin = gorunum.getUint32(eocd + 16, true);
  let konum = dizin;
  const cozucu = new TextDecoder();
  for (let i = 0; i < kayitSayisi; i++) {
    if (konum + 46 > bayt.length || gorunum.getUint32(konum, true) !== 0x02014b50) throw hata;
    const yontem = gorunum.getUint16(konum + 10, true);
    const sikisik = gorunum.getUint32(konum + 20, true);
    const acik = gorunum.getUint32(konum + 24, true);
    const adUzunlugu = gorunum.getUint16(konum + 28, true);
    const ekUzunlugu = gorunum.getUint16(konum + 30, true);
    const yorumUzunlugu = gorunum.getUint16(konum + 32, true);
    const yerel = gorunum.getUint32(konum + 42, true);
    if (konum + 46 + adUzunlugu + ekUzunlugu + yorumUzunlugu > eocd) throw hata;
    const ad = cozucu.decode(bayt.subarray(konum + 46, konum + 46 + adUzunlugu));
    konum += 46 + adUzunlugu + ekUzunlugu + yorumUzunlugu;
    if (ad !== 'word/document.xml') continue;
    if (acik > ACIK_SINIR || yerel + 30 > bayt.length || gorunum.getUint32(yerel, true) !== 0x04034b50) throw hata;
    const basla = yerel + 30 + gorunum.getUint16(yerel + 26, true) + gorunum.getUint16(yerel + 28, true);
    if (basla + sikisik > dizin) throw hata;
    const veri = bayt.subarray(basla, basla + sikisik);
    let xml;
    if (yontem === 0) xml = veri;
    else if (yontem === 8) {
      try {
        xml = await inflate(veri);
      } catch {
        throw hata;
      }
    } else throw hata;
    if (xml.length !== acik) throw hata;
    return wordXmlMetni(cozucu.decode(xml));
  }
  throw hata;
}

// pdf.js getTextContent() öğelerini satırlara dizer.
export function pdfSayfaMetni(ogeler, sinav=false) {
  let son;
  return ogeler.map(oge => {
    const x = oge.transform?.[4];
    const bosluk = sinav && son != null && x - son > Math.max(5, oge.height * 0.8);
    if (oge.hasEOL) son = undefined;
    else if (oge.str?.trim()) son = x + oge.width;
    return (bosluk ? '\t' : '') + (oge.str ?? '') + (oge.hasEOL ? '\n' : '');
  }).join('');
}

const SAYFA_NO = /^(?:(?:page|sayfa)\s+|[-–]\s*)?\d{1,4}(?:\s*(?:[-–]|(?:\/|of|de|den)\s*\d{1,4}))?$/iu;

export function pdfSayfalariBirlestir(sayfalar, sinav=false) {
  const satirlar = sayfalar.map(sayfa => sayfa.normalize('NFC').split(/\r?\n/)
    .map(satir => sinav ? satir.trim() : satir.trim().replace(/\s+/gu, ' ')).filter(Boolean));
  // Üst/alt bilgi adayı yalnızca yeterince uzun sayfaların ilk ve son iki satırıdır;
  // üst ve alt bilgi ayrı sayılır, gövde ve kısa sayfalar olduğu gibi korunur.
  const KENAR = 2;
  const uygun = sayfa => sayfa.length >= 6;
  const aday = satir => {
    if (sinav && /^(?:\d+\s*\/\s*\d+$|S(?:oru)?\s*\d+|[A-E][.)]|\([A-E]\)|[IV]+[.)]|\d+[.)])/i.test(satir)) return false;
    if (satir.length > 80 || gorselBasligi(satir)) return false;
    const baslik = baslikBul(satir);
    return !baslik || (baslik.tur === 'diger' && !baslik.alt && !baslik.ek);
  };
  const uygunSayisi = satirlar.filter(uygun).length;
  // Tekrar eşiği uygun sayfaların yarısı (en az 3); ikinci satır yalnızca dıştaki satır da atıldıysa atılır.
  const kenar = KENAR;
  const esik = Math.max(3, Math.ceil(uygunSayisi / 2));
  const kenardaMi = (sayfa, i) => i < kenar || i >= sayfa.length - kenar;
  const ust = new Map(), alt = new Map();
  const say = (harita, liste) => { for (const satir of new Set(liste.filter(aday))) harita.set(satir, (harita.get(satir) ?? 0) + 1); };
  for (const sayfa of satirlar.filter(uygun)) {
    say(ust, sayfa.slice(0, kenar));
    say(alt, sayfa.slice(-kenar));
  }
  // Salt sayı satırı ancak sayfa sırasıyla tutarlıysa (numara = sayfa sırası + sabit fark, en az 2 sayfada)
  // sayfa numarasıdır; yıl, örneklem veya "-12" gibi değerler korunur.
  const sayiDegeri = satir => {
    const es = /^([-–]\s*)?(\d{1,4})(\s*[-–])?$/u.exec(satir);
    return !es || (es[1] && !es[3]) ? null : Number(es[2]);
  };
  const farklar = new Map();
  satirlar.forEach((sayfa, s) => {
    if (!uygun(sayfa)) return;
    const goruldu = new Set();
    sayfa.forEach((satir, i) => {
      const n = kenardaMi(sayfa, i) ? sayiDegeri(satir) : null;
      if (n === null || goruldu.has(n - s)) return;
      goruldu.add(n - s);
      farklar.set(n - s, (farklar.get(n - s) ?? 0) + 1);
    });
  });
  const sayfaNoMu = (satir, s) => {
    if (sinav && /^\d+\s*\/\s*\d+$/.test(satir)) return false;
    const n = sayiDegeri(satir);
    if (n !== null) return (farklar.get(n - s) ?? 0) >= Math.max(2, Math.ceil(uygunSayisi / 2));
    return /[\p{L}\/]/u.test(satir) && SAYFA_NO.test(satir);
  };
  const temiz = satirlar.flatMap((sayfa, s) => {
    if (!uygun(sayfa)) return sayfa;
    const atilir = (i, bolge, sinir = esik) => {
      const onceki = i ? sayfa[i-1] : satirlar[s-1]?.at(-1);
      if (sinav && /^(?:[A-E][.)]|\([A-E]\)|[IV]+[.)])$/i.test(onceki)) return false;
      return sayfaNoMu(sayfa[i], s) || (bolge.get(sayfa[i]) ?? 0) >= sinir;
    };
    // Dış satır doğrulanmış sayfa numarasıysa iç satırın tekrarı daha az sayfada yeterlidir (kısa belgeler).
    const icSinir = i => sayfaNoMu(sayfa[i], s) ? Math.max(2, Math.ceil(uygunSayisi / 2)) : esik;
    const son = sayfa.length - 1;
    const at = new Set();
    if (atilir(0, ust)) { at.add(0); if (atilir(1, ust, icSinir(0))) at.add(1); }
    if (atilir(son, alt)) { at.add(son); if (atilir(son - 1, alt, icSinir(son))) at.add(son - 1); }
    return sayfa.filter((_, i) => !at.has(i));
  });
  return temizle(temiz.join('\n'), {pdf:true,sinav}).metin;
}

let pdfjs;
async function pdfMetni(arabellek, sinav) {
  pdfjs ??= await import('./vendor/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;
  const yukleme = pdfjs.getDocument({ data: new Uint8Array(arabellek), isEvalSupported: false });
  try {
    const belge = await yukleme.promise;
    const sayfalar = [];
    for (let i = 1; i <= Math.min(belge.numPages, PDF_SAYFA_SINIRI); i++) {
      const sayfa = await belge.getPage(i);
      sayfalar.push(pdfSayfaMetni((await sayfa.getTextContent()).items, sinav));
    }
    return { ham: pdfSayfalariBirlestir(sayfalar, sinav), atlananSayfa: Math.max(0, belge.numPages - PDF_SAYFA_SINIRI) };
  } finally {
    await yukleme.destroy();
  }
}

export async function makaleDosyasiOku(dosya, {sinav=false}={}) {
  const tur = dosyaTuru(dosya.name, dosya.type);
  if (/\.doc$/i.test(dosya.name)) throw new Error('Eski .doc biçimi desteklenmiyor. Dosyayı .docx olarak kaydedin.');
  if (!tur) throw new Error('Yalnızca .pdf, .docx, .txt veya .md dosyası açılabilir.');
  if (dosya.size > DOSYA_SINIRI) throw new Error('Dosya 20 MB’tan büyük. Metni kopyalayıp yapıştırın.');
  let arabellek;
  try {
    arabellek = await dosya.arrayBuffer();
  } catch {
    throw new Error('Dosya okunamadı. Dosyayı yeniden seçin.');
  }
  let ham;
  let atlananSayfa = 0;
  if (tur === 'txt' || tur === 'md') ham = new TextDecoder().decode(arabellek);
  else if (tur === 'docx') ham = await docxMetni(arabellek);
  else {
    try {
      ({ ham, atlananSayfa } = await pdfMetni(arabellek, sinav));
    } catch (hata) {
      throw new Error(hata?.name === 'PasswordException'
        ? 'PDF parola korumalı. Parolasız bir kopya açın veya metni yapıştırın.'
        : 'PDF okunamadı. Metni kopyalayıp yapıştırın.');
    }
  }
  const sonuc = metniTemizle(ham, sinav);
  if (!sonuc.metin) {
    throw new Error(tur === 'pdf'
      ? 'PDF’te seçilebilir metin bulunamadı (taranmış görüntü olabilir). Metni elle yazın veya yapıştırın.'
      : 'Dosyada metin bulunamadı.');
  }
  return { ...sonuc, tur, atlananSayfa };
}
