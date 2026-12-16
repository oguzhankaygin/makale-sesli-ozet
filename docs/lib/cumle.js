export function cumleler(metin) {
  const liste=[]
  let ilk=0
  for (const m of metin.matchAll(/(?<![.?!…])[.?!…]+[”"’)]*(?=\s|$)/gu)) {
    const son=m.index+m[0].length
    if (m[0]==='.') {
      const sol=metin.slice(Math.max(0,son-12),son)
      if (/(?:^|\s)(?:et al|e\.g|i\.e|fig|dr|vb|örn|ör|s|vd|prof|m\.ö|m\.s)\.$/iu.test(sol)) continue
      let i=son
      while (i<metin.length && /\s/.test(metin[i])) i++
      if (i<metin.length && /\p{Ll}/u.test(metin[i])) continue
    }
    liste.push(metin.slice(ilk,son).trim())
    ilk=son
  }
  if (metin.slice(ilk).trim()) liste.push(metin.slice(ilk).trim())
  return liste
}

export function parcala(cumle) {
  const liste=[]
  for (let i=0;i<cumle.length;) {
    let son=Math.min(i+220,cumle.length)
    if (son<cumle.length) {
      const bosluk=i+cumle.slice(i,son+1).lastIndexOf(' ')
      if (bosluk>i && bosluk>=son-110) son=bosluk
      if (/[\uD800-\uDBFF]/.test(cumle[son-1])) son--
    }
    const parca=cumle.slice(i,son).trim()
    if (parca) liste.push(parca)
    i=son
  }
  return liste
}

export function oynatici(bolumler, motor, bildir) {
  const kuyruk=bolumler.flatMap((b,bolum)=>cumleler(b.anlatim).flatMap((cumle,sira)=>
    parcala(cumle).map(metin=>({metin,cumle,bolum,sira}))))
  let beklerkenBitti=false
  let i=0, durum='hazır', nesil=0, hiz=1, ses
  function goster() { bildir({...kuyruk[i],i,toplam:kuyruk.length,durum}) }
  function iptal() {
    nesil++
    motor.cancel()
    if (durum==='duraklatıldı') motor.resume()
    beklerkenBitti=false
  }
  function oku() {
    if (i>=kuyruk.length) { durum='bitti'; goster(); return }
    durum='okunuyor'
    const kimlik=++nesil
    goster()
    motor.speak({text:kuyruk[i].metin,rate:hiz,voice:ses,lang:'tr-TR',
      onend() {
        if (kimlik!==nesil) return
        i++
        if (durum==='duraklatıldı') beklerkenBitti=true
        else oku()
      },
      onerror() { if (kimlik===nesil) { durum='ses hatası'; goster() } }
    })
  }
  return {
    ayarla(h,s) { hiz=h; ses=s },
    oynat() {
      if (durum==='okunuyor') return
      if (durum==='duraklatıldı') {
        durum='okunuyor'
        motor.resume()
        if (beklerkenBitti) { beklerkenBitti=false; oku() }
        else goster()
        return
      }
      if (i===kuyruk.length) i=0
      oku()
    },
    duraklat() { if (durum==='okunuyor') { durum='duraklatıldı'; motor.pause(); goster() } },
    durdur() { iptal(); i=0; durum='hazır'; goster() },
    atla(fark) {
      const hedef=Math.max(0,Math.min(bolumler.length-1,(kuyruk[i]?.bolum??bolumler.length)+fark))
      const yeni=kuyruk.findIndex(p=>p.bolum===hedef)
      if (yeni<0) return
      iptal()
      i=yeni
      oku()
    }
  }
}
