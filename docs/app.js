import {sinavKur} from './sinav.js'
import {makaleDosyasiOku,METIN_SINIRI} from './lib/makale-dosya.js'
import {temizle} from './lib/temizle.js'
import {bolumle} from './lib/bolumler.js'
import {analiz} from './lib/analiz.js'
import {istemler,yanitiDogrula,birlestir} from './lib/claude.js'
import {cumleler,oynatici} from './lib/cumle.js'
import {markdown,sure,plan} from './lib/markdown.js'
import {makale,ornekYanit} from './lib/ornek.js'

const al=id=>document.getElementById(id)
const yaz=(id,s)=>{ al(id).textContent=s }
function ekle(ust,tip,icerik) {
  const eleman=document.createElement(tip)
  eleman.textContent=icerik
  ust.append(eleman)
  return eleman
}
function git(id) {
  al(id).focus({preventScroll:true})
  al(id).scrollIntoView({block:'start'})
}
function tema(koyu) {
  document.documentElement.classList.toggle('koyu',koyu)
  yaz('tema',koyu?'Açık tema':'Koyu tema')
}
tema(matchMedia('(prefers-color-scheme: dark)').matches)
al('tema').onclick=()=>tema(!document.documentElement.classList.contains('koyu'))

let kaynak='',bolumler=[],secilen=[],parcalar=[],yanitlar=[],anlatim,oynaticiApi
let sesler=[],sesAdi='',aktif
const anahtar='makale-sesli-ozet'
const hiz=()=>Number(al('hiz').value)
const dakika=()=>Number(al('sure').value)
const parca=()=>Number(al('parca').value)
let panoSirasi=0, okumaSirasi=0, pdf=false
function sifirla() {
  panoSirasi++
  okumaSirasi++
  sinav.temizle()
  al('ayarlar').hidden=al('dinle').hidden
  al('analiz').hidden=al('claude').hidden=true
  yaz('temizlik','')
  kaynak=''
  bolumler=[]
  secilen=[]
  parcalar=[]
  yanitlar=[]
  al('yanit').value=al('istem').value=''
  al('istem').hidden=true
  yaz('sonuc','')
}
al('metin').oninput=sifirla
al('sec').onclick=()=>al('dosya').click()
al('dosya').onchange=async e=>{
  const f=e.target.files[0]
  if (!f) return
  e.target.value=''
  if (al('metin').value && !confirm('Mevcut metin seçtiğin dosyayla değiştirilsin mi?')) return
  const sira=++okumaSirasi
  yaz('temizlik','Dosya okunuyor…')
  try {
    const sonuc=await makaleDosyasiOku(f,{sinav:al('mod').checked})
    if (sira!==okumaSirasi) return
    al('metin').value=sonuc.metin
    pdf=sonuc.tur==='pdf'
    hazirla()
    const bilgi=[]
    if (sonuc.atlananSayfa) bilgi.push(sonuc.atlananSayfa+' sayfa atlandı.')
    if (sonuc.kisaltildi) bilgi.push('Metin '+METIN_SINIRI.toLocaleString('tr')+' karaktere kısaltıldı.')
    if (bilgi.length) yaz('temizlik',bilgi.join(' ')+' '+al('temizlik').textContent)
  } catch (hata) {
    if (sira===okumaSirasi) yaz('temizlik',hata.message)
  }
}
al('ornek').onclick=()=>{ pdf=false; al('metin').value=makale; hazirla() }
al('hazirla').onclick=hazirla
function hazirla() {
  sifirla()
  if (al('mod').checked && al('metin').value.length>METIN_SINIRI &&
      (al('metin').value.length>2*METIN_SINIRI || [...al('metin').value].length>METIN_SINIRI))
    return yaz('temizlik','Sınav metni 200.000 karakteri aşıyor. Metni bölerek hazırla.')
  // PDF'ten gelen (sonradan düzenlenmiş olsa da) metin, sayı satırlarını koruyan PDF kipinde temizlenir.
  const t=temizle(al('metin').value,{pdf,sinav:al('mod').checked})
  kaynak=t.metin.trim()
  if (al('mod').checked && !kaynak) return yaz('temizlik','Önce sınav veya ders metnini ekle.')
  if (al('mod').checked) {
    oynaticiApi?.durdur()
    al('dinle').hidden=true
    al('ayarlar').hidden=false
    sinav.ac(kaynak)
    return
  }
  bolumler=bolumle(kaynak)
  if (!bolumler.length) return yaz('temizlik','Önce makale veya notlarını ekle.')
  yaz('temizlik',pdf ? 'PDF metni temizlendi.' : t.tire+' satır sonu tirelemesi düzeltildi. '+t.tekrar+' tekrarlı satır ve '+t.sayfa+' sayfa numarası kaldırıldı. '+t.harf+' bitişik harf düzeltildi, '+t.birlesen+' satır birleştirildi.')
  al('analiz').hidden=false
  al('demo').hidden=al('metin').value!==makale
  yaz('bolumler','')
  const kutular=bolumler.map(b=>{
    const etiket=ekle(al('bolumler'),'label','')
    const kutu=document.createElement('input')
    kutu.type='checkbox'
    kutu.disabled=b.tur==='kaynakca'
    kutu.checked=!kutu.disabled
    etiket.append(kutu,' '+b.baslik+' · '+b.sozcuk+' sözcük'+(kutu.disabled?' · atlanır':''))
    return kutu
  })
  function guncelle() {
    secilen=bolumler.filter((b,i)=>kutular[i].checked)
    const a=analiz(bolumler.filter((b,i)=>kutular[i].checked || b.tur==='kaynakca'))
    yaz('liste',secilen.length+' / '+bolumler.length+' bölüm seçildi · Düzenle')
    yaz('sureler',a.sozcuk+' sözcük · Okuma '+sure(a.okuma)+' · Dinleme '+sure(a.dinleme)+' · '+a.atif+' atıf · Yaklaşık '+a.kaynakca+' kaynak')
    yaz('terimler',a.terimler.map(([s,n])=>s+' ('+n+')').join(', ')||'Tekrar eden terim yok.')
    yaz('sekiller',a.sekiller.join(', ')||'Bulunamadı.')
    yaz('secim',secilen.length?'':'Dinlemek için en az bir bölüm seç.')
    al('dogrudan').disabled=al('ozet').disabled=!secilen.length
    al('claude').hidden=true
    yanitlar=[]
  }
  al('bolumler').onchange=guncelle
  guncelle()
  git('on')
}
al('dogrudan').onclick=()=>yukle({dogrudan:true,baslik:'Çalışma notları',kavramlar:[],
  bolumler:secilen.map(b=>({baslik:b.baslik,anlatim:b.metin,sinav_noktalari:[]}))})

function istemHazirla() {
  yanitlar=[]
  parcalar=istemler(secilen,{sure:dakika(),duzey:al('duzey').value})
  yaz('parca','')
  parcalar.forEach((_,i)=>ekle(al('parca'),'option',(i+1)+'/'+parcalar.length).value=i)
  yaz('sonuc','')
  parcaGoster()
}
function kisa() { return encodeURIComponent(parcalar[parca()].toWellFormed()).length<=1800 }
function parcaGoster() {
  panoSirasi++
  al('yanit').value=''
  al('istem').hidden=true
  al('istem').value=''
  yaz('pano','')
  yaz('yol',kisa()?'Açtığında istem adres üzerinden Claude’a iletilir ve tarayıcı geçmişinde görünebilir.':'Açtığında istem panoya kopyalanır. Claude’a kendin yapıştır.')
}
al('sure').onchange=al('duzey').onchange=istemHazirla
al('parca').onchange=parcaGoster
al('ozet').onclick=()=>{
  if (al('claude').hidden) istemHazirla()
  al('claude').hidden=false
  git('istemBaslik')
}
async function kopyala(s,id,durum) {
  const sira=++panoSirasi
  try {
    await navigator.clipboard.writeText(s)
    if (sira!==panoSirasi) return
    al(id).hidden=true
    yaz(durum,'Kopyalandı.')
  } catch {
    if (sira!==panoSirasi) return
    al(id).hidden=false
    al(id).value=s
    al(id).focus()
    al(id).select()
    yaz(durum,'Panoya erişilemedi. Seçili metni elle kopyala.')
  }
}
al('kopyala').onclick=()=>kopyala(parcalar[parca()],'istem','pano')
al('ac').onclick=()=>{
  const url='https://claude.ai/new'
  if (kisa()) window.open(url+'?q='+encodeURIComponent(parcalar[parca()].toWellFormed()),'_blank','noopener,noreferrer')
  else { al('kopyala').click(); window.open(url,'_blank','noopener,noreferrer') }
}
al('demo').onclick=()=>{ al('yanit').value=JSON.stringify(ornekYanit,null,2) }
al('dogrula').onclick=()=>{
  try {
    const x=yanitiDogrula(al('yanit').value,kaynak,dakika())
    yanitlar[parca()]=x
    const hazir=yanitlar.filter(Boolean)
    const a=birlestir(hazir,dakika())
    const eksik=parcalar.findIndex((_,i)=>!yanitlar[i])
    const hatalar=a.kaynak_alintilari.filter(k=>!k.dogrulandi)
    yaz('sonuc',hazir.length+'/'+parcalar.length+' parça doğrulandı. '+a.atilan+' öğe atıldı. '+a.sozcuk+' sözcük. '+
      (eksik<0?a.uyari:'Sıradaki parçayı seç → '+(eksik+1))+' Doğrulanamayan alıntı sayısı '+hatalar.length+'. '+hatalar.map(k=>k.bolum+' — '+k.alinti).join(' • '))
    if (eksik<0) yukle(a,false)
  } catch(e) { yaz('sonuc',e.message) }
}

const sentez=window.speechSynthesis
const motor={
  cancel(){ sentez?.cancel() },
  pause(){ sentez.pause() },
  resume(){ sentez.resume() },
  speak(p){
    const u=new SpeechSynthesisUtterance(p.text)
    Object.assign(u,p)
    sentez.speak(u)
  }
}
const sinav=sinavKur({al,yaz,git,ekle,kopyala,motor,hiz,ses:()=>sesler[al('ses').selectedIndex]})
al('mod').onchange=()=>{
  if (al('metin').value.trim()) hazirla()
  else sifirla()
}
function sesleriGetir() {
  const tr=v=>/^tr(?:-|_|$)/i.test(v.lang)
  sesler=(window.SpeechSynthesisUtterance && sentez?.getVoices() || []).filter(v=>v.localService).sort((a,b)=>Number(tr(b))-Number(tr(a)))
  yaz('ses','')
  for (const v of sesler) ekle(al('ses'),'option',v.name+' · '+v.lang).value=v.name
  if (sesler.some(v=>v.name===sesAdi)) al('ses').value=sesAdi
  const yok=!sesler.some(tr)
  yaz('uyari',yok?'Yerel Türkçe ses bulunamadı. Cihazına Türkçe ses yükle veya aşağıdaki metni oku ya da Markdown olarak indir.':'')
  sinav.sesDurumu(yok)
  for (const btn of al('kontrol').children) btn.disabled=yok
  ayarla()
}
function ayarla() {
  sinav.ayarla()
  oynaticiApi?.ayarla(hiz(),sesler[al('ses').selectedIndex])
  if (anlatim) {
    yaz('plan','')
    for (const s of plan(anlatim,hiz())) ekle(al('plan'),'li',s)
  }
}
function kaydet() {
  try {
    if (!al('sakla').checked) localStorage.removeItem(anahtar)
    else if (anlatim && !anlatim.dogrudan) {
      const {baslik,bolumler,kavramlar}=anlatim
      localStorage.setItem(anahtar,JSON.stringify({baslik,bolumler,kavramlar,hiz:hiz(),ses:al('ses').value}))
    }
    if (al('sakla').checked && anlatim?.dogrudan)
      return yaz('kayit','Doğrudan okunan kaynak kaydedilmez. Varsa son doğrulanmış anlatım korunur.')
    yaz('kayit',al('sakla').checked?'Saklama açık.':'Cihazdaki kayıt silindi.')
  } catch { yaz('kayit','Cihaz depolamasına erişilemedi.') }
}
al('sakla').onchange=kaydet
al('ses').onchange=al('hiz').onchange=()=>{ sesAdi=al('ses').value; ayarla(); kaydet() }
function yukle(a,odak=true) {
  oynaticiApi?.durdur()
  panoSirasi++
  anlatim=a
  al('ayarlar').hidden=al('dinle').hidden=false
  al('md').hidden=true
  yaz('cikti','')
  yaz('ad',a.baslik)
  const alan=al('okuma')
  alan.replaceChildren()
  const cumleDugumleri=a.bolumler.map(b=>{
    ekle(alan,'h3',b.baslik)
    const p=ekle(alan,'p','')
    const dugumler=cumleler(b.anlatim).map(s=>ekle(p,'span',s+' '))
    if (b.sinav_noktalari.length) {
      ekle(alan,'strong','Sınav noktaları')
      const ul=ekle(alan,'ul','')
      for (const s of b.sinav_noktalari) ekle(ul,'li',s)
    }
    return dugumler
  })
  if (a.kavramlar.length) ekle(alan,'h3','Kavram sözlüğü')
  for (const k of a.kavramlar) ekle(alan,'p',k.terim+(k.ingilizce?' ('+k.ingilizce+')':'')+' — '+k.aciklama)
  oynaticiApi=oynatici(a.bolumler,motor,p=>{
    aktif?.classList.remove('aktif')
    aktif=cumleDugumleri[p.bolum]?.[p.sira]
    if (aktif && p.durum!=='hazır') {
      aktif.classList.add('aktif')
      const fark=aktif.getBoundingClientRect().top-alan.getBoundingClientRect().top
      if (fark<0 || fark>alan.clientHeight-50) alan.scrollTop+=fark-30
    }
    al('ilerleme').max=p.toplam||1
    al('ilerleme').value=p.i
    yaz('oynat',p.durum==='duraklatıldı'?'Devam':'Oynat')
    const bilgi=p.bolum==null?'':('Bölüm '+(p.bolum+1)+'/'+a.bolumler.length+': '+a.bolumler[p.bolum].baslik+' · ')
    if (al('durum').textContent!==bilgi+p.durum) yaz('durum',bilgi+p.durum)
  })
  alan.scrollTop=0
  oynaticiApi.durdur()
  ayarla()
  if (al('sakla').checked) kaydet()
  if (odak) git('ad')
}
al('oynat').onclick=()=>oynaticiApi.oynat()
al('bekle').onclick=()=>oynaticiApi.duraklat()
al('dur').onclick=()=>oynaticiApi.durdur()
al('geri').onclick=()=>oynaticiApi.atla(-1)
al('ileri').onclick=()=>oynaticiApi.atla(1)
al('kopya').onclick=()=>kopyala(markdown(anlatim,hiz()),'md','cikti')
al('indir').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([markdown(anlatim,hiz())],{type:'text/markdown;charset=utf-8'}))
  link.download='anlatim.md'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
al('yazdir').onclick=()=>window.print()
al('sil').onclick=()=>{
  sinav.temizle()
  pdf=false
  panoSirasi++
  okumaSirasi++
  al('sakla').checked=false
  kaydet()
  oynaticiApi?.durdur()
  for (const alan of document.querySelectorAll('textarea')) alan.value=''
  location.reload()
}
try {
  const veri=JSON.parse(localStorage.getItem(anahtar))
  if (veri?.bolumler?.length) {
    sesAdi=veri.ses
    al('hiz').value=veri.hiz
    sesleriGetir()
    yukle(veri,false)
    al('sakla').checked=true
  }
} catch { yaz('kayit','Kayıt okunamadı.') }
sesleriGetir()
sentez?.addEventListener('voiceschanged',sesleriGetir)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>yaz('kayit','Çevrimdışı kurulum yapılamadı.'))
