const turler = new Map()
for (const [tur, adlar] of Object.entries({
  ozet:'abstract|özet', giris:'introduction|giriş|gırış',
  yontem:'method|methods|methodology|materials and methods|yöntem|yöntemler|materyal ve yöntem',
  bulgular:'results|findings|bulgular', tartisma:'discussion|tartışma',
  sonuc:'conclusion|conclusions|sonuç|sonuçlar', kaynakca:'references|bibliography|kaynakça'
})) for (const ad of adlar.split('|')) turler.set(ad,tur)

export const say = s => s.match(/\S+/gu)?.length || 0

export function baslikBul(s) {
  if (s.length > 95 || !/\p{L}/u.test(s)) return
  const baslik = s.replace(/^#{1,6}\s*/, '').replace(/[:.]$/, '')
  const ad = baslik.replace(/^(?:\d+(?:\.\d+){0,6}|[IVXLCDM]+)[.)]?\s+/u,'')
  const numarali = ad !== baslik && !/[.!?;,]$/.test(s) && !/^\p{Ll}/u.test(ad)
  const kucuk = ad.toLocaleLowerCase('tr')
  // "Discussion and Conclusions", "Results and Discussion" gibi birleşik başlıklar ilk anahtar sözcüğün türünü alır.
  const birlesik = say(ad) <= 6 && !/[.!?;,]$/.test(s)
    ? /(?<!\p{L})(abstract|özet|introduction|giriş|methods?|methodology|yöntemler?|results|findings|bulgular|discussion|tartışma|conclusions?|sonuçlar?|references|kaynakça)(?!\p{L})/u.exec(kucuk)?.[1]
    : undefined
  const tur = turler.get(kucuk) || turler.get(ad.toLowerCase()) || (birlesik && turler.get(birlesik))
  const alt = /^\d+\.\d+/.test(baslik)
  const ek = !/[.!?;,]$/.test(s) && /^(?:appendix|appendices|ek|ekler)(?:$|[ :.-])/iu.test(ad)
  if (tur || ek || s.startsWith('#') || numarali ||
      (!/[.!?;,]$/.test(s) && (s === s.toLocaleUpperCase('tr') ||
       /^(?:Related work|Literature review|Future work|Araştırma sorusu|Kuramsal çerçeve|Veri analizi|Sınırlılıklar)$/iu.test(s) ||
       /^(?:\p{Lu}[\p{L}-]*)(?: (?:\p{Lu}[\p{L}-]*|ve|of|and|the)){0,5}$/u.test(s))))
    return {baslik,tur:tur || 'diger',ek,alt}
}

export function bolumle(metin) {
  const liste = []
  let mevcut = {baslik:'Metin',tur:'diger'}, satirlar = []
  function bitir() {
    const metin = satirlar.join('\n').trim()
    if (metin) liste.push({...mevcut,metin,sozcuk:say(metin)})
    satirlar = []
  }
  const satirListesi = metin.split('\n').map(s=>s.trim()).filter(Boolean)
  const basliklar = satirListesi.map(baslikBul)
  for (const [i,s] of satirListesi.entries()) {
    const b = basliklar[i]
    // Kısa bir yanıtı sonraki bölüm başlığına dönüştürüp kaybetme.
    const govde = b?.tur==='diger' && !b.ek && !s.startsWith('#') &&
      (i===satirListesi.length-1 || basliklar[i+1]) && mevcut.tur!=='diger'
    // "2.1. Participants" gibi alt başlık üst bölümün içinde kalır; bölüm türü kaybolmaz.
    if (b?.alt && b.tur === 'diger' && mevcut.tur !== 'diger' && mevcut.tur !== 'kaynakca') { satirlar.push(s); continue }
    if (b && !govde && (mevcut.tur !== 'kaynakca' || b.ek)) {
      bitir()
      mevcut = {baslik:b.baslik,tur:b.tur}
    } else if (s) satirlar.push(s)
  }
  bitir()
  if (!liste.length && mevcut.tur!=='kaynakca' && metin.trim()) return [{baslik:'Metin',tur:'diger',metin:metin.trim(),sozcuk:say(metin)}]
  return liste
}
