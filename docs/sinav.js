import {ayir,soruSirasi,baslik,parcalar,sozlu,matematik,dogrula,disaAktar} from './lib/sorular.js'
import {oynatici} from './lib/cumle.js'

export function sinavKur({al,yaz,git,ekle,kopyala,motor,hiz,ses}) {
  let belge,kaynak,oyuncu,sessiz
  const yanitlar=new Map()
  const sonOkuma=new Map()
  const tablo=()=>al('tablo').checked
  function dur() {
    oyuncu?.durdur()
    oyuncu=null
    yaz('sesDurum','')
  }
  function ayarla() { oyuncu?.ayarla(hiz(),ses()) }
  function sesDurumu(yok) {
    sessiz=yok
    if (yok) dur()
    for (const btn of document.querySelectorAll('#sorular .oku')) btn.disabled=yok
  }
  function oku(b,sik) {
    dur()
    sonOkuma.set(b,sik)
    const metin=sik?b.siklar.map(s=>s.harf+' şıkkı, '+sozlu(s.metin,tablo())).join('. '):
      soruSirasi(b).flatMap(p=>typeof p==='string'?sozlu(p,tablo()):
        p.map((s,i)=>(i+1)+' numaralı öncül, '+s)).join('. ')
    const anlatim=al('mat').checked?matematik(metin):metin
    oyuncu=oynatici([{anlatim}],motor,p=>yaz('sesDurum',baslik(b)+(sik?' şıkları':'')+' · '+p.durum))
    ayarla()
    oyuncu.oynat()
  }
  function icerik(alan,metin) {
    for (const p of parcalar(metin,tablo())) {
      if (typeof p==='string') { ekle(alan,'p',p); continue }
      const kutu=ekle(alan,'div','')
      kutu.className='tablo'
      kutu.tabIndex=0
      kutu.role='region'
      kutu.ariaLabel='Tablo'
      const t=ekle(kutu,'table','')
      ekle(t,'caption','Tablo')
      const bas=ekle(ekle(t,'thead',''),'tr','')
      for (const h of p.baslik) ekle(bas,'th',h).scope='col'
      const govde=ekle(t,'tbody','')
      for (const satir of p.satirlar) {
        const tr=ekle(govde,'tr','')
        for (const s of satir) ekle(tr,'td',s)
      }
    }
  }
  function goster() {
    dur()
    const {bloklar,anahtar}=belge
    const adet=bloklar.filter(b=>b.siklar.length).length
    yaz('ozetBilgi',adet+' soru bulundu. '+(adet<bloklar.length?'Ayrıştırılamayan bölümler düz metin olarak korundu. ':'')+
      'Ayrım tahminîdir. Kaynakla karşılaştır. İşaretler yalnızca bellekte tutulur.')
    const eslesen=bloklar.filter(b=>b.siklar.some(s=>s.harf===anahtar[b.no])).length
    al('kontrolEt').hidden=!eslesen
    if (adet) yaz('ozetBilgi',al('ozetBilgi').textContent+' '+eslesen+' soru için kullanılabilir cevap anahtarı var.')
    al('sorular').replaceChildren()
    let hedef=0
    bloklar.forEach((b,i)=>{
      if (hedef<=i) {
        hedef=i+1
        while (hedef<bloklar.length && !bloklar[hedef].siklar.length) hedef++
      }
      const sonraki=hedef
      const alan=ekle(al('sorular'),'section','')
      const h=ekle(alan,'h3',baslik(b))
      h.id='soru'+i
      h.tabIndex=-1
      for (const p of soruSirasi(b)) {
        if (typeof p==='string') { icerik(alan,p); continue }
        const ol=ekle(alan,'ol','')
        ol.type='I'
        for (const s of p) ekle(ol,'li',s)
      }
      const cubuk=ekle(alan,'div','')
      cubuk.className='satir'
      const tuslar=[al('kes')]
      function dugme(n,ad,islem) {
        const btn=ekle(cubuk,'button',ad)
        if (n<4) {
          btn.className=n===1?'ana oku':'oku'
          btn.disabled=sessiz
        }
        btn.onclick=islem
        tuslar[n]=btn
      }
      dugme(1,b.siklar.length?'Soruyu oku':'Metni oku',()=>oku(b,false))
      if (b.siklar.length) {
        dugme(2,'Şıkları oku',()=>oku(b,true))
        const grup=ekle(alan,'fieldset','')
        ekle(grup,'legend',baslik(b)+' için cevabın')
        const ul=ekle(grup,'ul','')
        ul.role='list'
        for (const s of b.siklar) {
          const li=ekle(ul,'li','')
          const label=ekle(li,'label','')
          const radio=ekle(label,'input','')
          radio.type='radio'
          radio.autocomplete='off'
          radio.name='cevap'+i
          radio.value=s.harf
          radio.checked=yanitlar.get(b)===s.harf
          radio.onchange=()=>{ yanitlar.set(b,s.harf); yaz('puan','') }
          const parca=parcalar(s.metin,tablo())
          if (parca.some(p=>typeof p!=='string')) {
            const id='sik'+i+s.harf
            radio.setAttribute('aria-describedby',id)
            label.append(' '+s.harf+')')
            const detay=ekle(li,'div','')
            detay.id=id
            icerik(detay,s.metin)
          } else label.append(' '+s.harf+') '+s.metin)
        }
      }
      dugme(3,'Tekrar oku',()=>oku(b,sonOkuma.get(b)))
      if (sonraki<bloklar.length) dugme(4,'Sonraki soru',()=>{ dur(); git('soru'+sonraki) })
      alan.onkeydown=e=>{
        if (!e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || !/^[0-4]$/.test(e.key) || !tuslar[e.key]) return
        e.preventDefault()
        if (!e.repeat) tuslar[e.key].click()
      }
    })
  }
  al('kes').onclick=dur
  al('tablo').onchange=goster
  al('kontrolEt').onclick=()=>{
    const sonuc=[]
    for (const b of belge.bloklar) {
      if (!b.siklar.length) continue
      const a=belge.anahtar[b.no]
      const durum=!b.siklar.some(s=>s.harf===a)?'anahtar yok':
        !yanitlar.has(b)?'boş':yanitlar.get(b)===a?'doğru':'yanlış, doğru cevap '+a
      sonuc.push(baslik(b)+' '+durum)
    }
    yaz('puan',sonuc.join('. '))
  }
  function indir(html) {
    const link=document.createElement('a')
    const veri=disaAktar(belge.bloklar,tablo(),html)
    link.href=URL.createObjectURL(new Blob([veri],{type:html?'text/html;charset=utf-8':'text/markdown;charset=utf-8'}))
    link.download=html?'ders.html':'ders.md'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  al('htmlIndir').onclick=()=>indir(true)
  al('mdIndir').onclick=()=>indir(false)
  al('istemAl').onclick=()=>kopyala('Belgedeki soruları sırayla, kök ve şık metinlerini aynen alarak, şık harflerini çıkararak yalnızca şu biçimde JSON olarak yaz. Temsilî biçim: {"sorular":[{"no":1,"kok":"...","siklar":["...","..."]}]}\n'+kaynak,'sinavIstem','sinavPano')
  al('uygula').onclick=()=>{
    try {
      const {bloklar,atilan}=dogrula(al('json').value,kaynak)
      yaz('bildir',bloklar.length+' soru kabul edildi. '+atilan+' soru atıldı. '+(bloklar.length?'Yalnızca kabul edilen sorular aşağıda gösteriliyor.':'Belge değiştirilmedi.'))
      if (bloklar.length) {
        // Metnin kaynakta bulunması şık harflerini ve soru numarasını doğrulamaz.
        const ilk=ayir(kaynak)
        const sorular=new Map(ilk.bloklar.map(b=>[b.no,b]))
        for (const b of bloklar) {
          const s=sorular.get(b.no)
          if (!s || s.kok!==b.kok || s.siklar.length!==b.siklar.length ||
              s.siklar.some((v,i)=>v.metin!==b.siklar[i].metin)) delete ilk.anahtar[b.no]
        }
        belge={bloklar,anahtar:ilk.anahtar}
        yaz('bildir',al('bildir').textContent+' Yalnızca özgün ayrımla numarası, kökü ve şık sırası eşleşen sorular kontrol edilebilir. Önceki işaretler silindi.')
        sonOkuma.clear()
        yanitlar.clear()
        yaz('puan','')
        goster()
      }
    } catch (e) { yaz('bildir',e.message) }
  }
  function temizle() {
    dur()
    belge=kaynak=null
    sonOkuma.clear()
    yanitlar.clear()
    al('sinav').hidden=true
    al('sorular').replaceChildren()
    al('yardim').open=false
    al('sinavIstem').hidden=true
    al('json').value=al('sinavIstem').value=''
    for (const id of ['bildir','puan','sinavPano']) yaz(id,'')
  }
  function ac(metin) {
    kaynak=metin
    belge=ayir(metin)
    al('sinav').hidden=false
    goster()
    git('sinavBaslik')
  }
  return {ac,temizle,ayarla,sesDurumu}
}
