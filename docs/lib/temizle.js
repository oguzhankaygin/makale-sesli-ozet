import {baslikBul} from './bolumler.js'

export function temizle(girdi) {
  let tire = 0, tekrar = 0, sayfa = 0, harf = 0, birlesen = 0
  const satirlar = girdi.replace(/[ﬁﬂ]/g,c => {
    harf++
    return c === 'ﬁ' ? 'fi' : 'fl'
  }).split(/\r\n?|\n/).map(s=>s.trim())
  const adet = new Map()
  for (const s of satirlar)
    if (s.length <= 80 && /\p{L}/u.test(s)) adet.set(s,(adet.get(s)||0)+1)
  const sonuc = []
  let paragraf = [], kaynak = false
  function kapat() {
    if (paragraf.length) sonuc.push(paragraf.join(''))
    paragraf = []
  }
  for (const s of satirlar) {
    if (!s) { kapat(); continue }
    if (/^(?:page |sayfa )?\d{1,4}(?:\s*\/\s*\d{1,4})?$/i.test(s)) { sayfa++; continue }
    if (adet.get(s)>=3) { tekrar++; continue }
    if (!/[\p{L}\d]/u.test(s) || /^\d{1,5}[.)]$/.test(s)) continue
    const b = baslikBul(s)
    if (b?.ek) kaynak = false
    if (b?.tur==='kaynakca') kaynak = true
    const son = paragraf.at(-1)
    if (son && /\p{L}-$/u.test(son) && /^\p{Ll}/u.test(s)) {
      paragraf[paragraf.length-1] = son.slice(0,-1)
      paragraf.push(s)
      tire++
    } else if (b || kaynak || /^[-•*] /.test(s)) {
      kapat()
      sonuc.push(s)
    } else {
      if (son) { paragraf.push(' '); birlesen++ }
      paragraf.push(s)
    }
  }
  kapat()
  return {metin:sonuc.join('\n'),tire,tekrar,sayfa,harf,birlesen}
}
