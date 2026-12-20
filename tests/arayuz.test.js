import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

class Alan {
  children=[]
  classList={toggle(){},contains(){},add(){},remove(){}}
  selectedIndex=0
  value=''
  append(...items){ this.children.push(...items) }
  replaceChildren(){ this.children=[] }
  focus(){}
  select(){}
  setAttribute(k,v){ this[k]=v }
  scrollIntoView(){}
  getBoundingClientRect(){ return {top:0} }
  click(){ this.onclick() }
}

test('arayüz bağlantıları, yerel ses, pano yedeği ve saklama izni',async()=>{
  const html=readFileSync('docs/index.html','utf8')
  const ui=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Alan()]))
  ui.hiz.value='1'
  ui.sure.value='5'
  ui.duzey.value='lisans'
  ui.parca.value='0'
  ui.claude.hidden=true
  const kayit=new Map()
  let ses,degisti,yerel=false
  globalThis.document={documentElement:new Alan(),getElementById:id=>ui[id],createElement:()=>new Alan(),querySelectorAll:()=>[]}
  globalThis.localStorage={getItem:k=>kayit.get(k)||null,setItem:(k,v)=>kayit.set(k,v),removeItem:k=>kayit.delete(k)}
  globalThis.matchMedia=()=>({matches:false})
  globalThis.location={reload(){}}
  globalThis.window=globalThis
  globalThis.SpeechSynthesisUtterance=class {}
  globalThis.speechSynthesis={
    getVoices:()=>[{name:'A',lang:'tr-TR',localService:yerel}],
    addEventListener:(e,f)=>{ degisti=f },
    speak:u=>{ ses=u },cancel(){}
  }
  await import('../docs/app.js')
  assert.match(ui.uyari.textContent,/Türkçe ses bulunamadı/)
  yerel=true
  degisti()
  assert.equal(ui.uyari.textContent,'')
  ui.ornek.click()
  ui.ozet.click()
  await ui.kopyala.onclick()
  assert.match(ui.istem.value,/<veri>/)
  ui.demo.click()
  ui.dogrula.click()
  assert.match(ui.sonuc.textContent,/1\/1 parça/)
  assert.equal(ui.dinle.hidden,false)
  ui.oynat.click()
  assert.equal(ses.voice.name,'A')
  assert.equal(kayit.size,0)
  ui.sakla.checked=true
  ui.sakla.onchange()
  const veri=[...kayit.values()][0]
  assert.doesNotMatch(veri,/kaynak_alintilari|Fictional classroom/)
  ui.dogrudan.click()
  assert.equal([...kayit.values()][0],veri)
  ui.metin.value='Giriş\n'+'Uzun metin. '.repeat(6000)
  ui.hazirla.click()
  ui.ozet.click()
  function yanit(i) {
    ui.parca.value=String(i)
    ui.parca.onchange()
    ui.yanit.value=JSON.stringify({baslik:'Ders',bolumler:[{baslik:'Kısım '+i,anlatim:'İçerik '+i}]})
    ui.dogrula.click()
  }
  yanit(1)
  assert.match(ui.sonuc.textContent,/1\/2 parça/)
  yanit(0)
  assert.match(ui.sonuc.textContent,/2\/2 parça/)
  const a=JSON.parse([...kayit.values()][0])
  assert.deepEqual(a.bolumler.map(b=>b.baslik),['Kısım 0','Kısım 1'])
  const sec=f=>ui.dosya.onchange({target:{files:[f]}})
  globalThis.confirm=()=>false
  await sec(new File(['İptal.'],'iptal.md'))
  assert.ok(ui.metin.value.startsWith('Giriş'))
  globalThis.confirm=()=>true
  let bitir
  const yavas={name:'eski.txt',arrayBuffer:()=>new Promise(resolve=>{bitir=()=>resolve(new TextEncoder().encode('Eski.').buffer)})}
  const eski=sec(yavas)
  assert.equal(ui.temizlik.textContent,'Dosya okunuyor…')
  await sec(new File(['Yeni.'],'yeni.txt'))
  bitir()
  await eski
  assert.equal(ui.metin.value,'Yeni.')
  const bekleyen=sec(yavas)
  ui.metin.value=''
  ui.metin.oninput()
  bitir()
  await bekleyen
  assert.equal(ui.metin.value,'')
  assert.equal(ui.temizlik.textContent,'')
  await sec(new File(['a'.repeat(200001)],'uzun.md'))
  assert.match(ui.temizlik.textContent,/kısaltıldı/)
  ui.mod.checked=true
  ui.mat.checked=true
  ui.metin.value='1. x^2 A) 4 B) 5\nCevap anahtarı: 1-A'
  const once=[...kayit.values()][0]
  ui.mod.onchange()
  const soru=ui.sorular.children[0]
  const [,kok,cubuk,grup]=soru.children
  cubuk.children[0].click()
  assert.equal(ses.text,'x kare')
  assert.equal(kok.textContent,'x^2')
  soru.onkeydown({altKey:true,key:'2',preventDefault(){}})
  assert.match(ses.text,/A şıkkı, 4/)
  cubuk.children[2].click()
  assert.match(ses.text,/A şıkkı, 4/)
  grup.children[1].children[0].children[0].children[0].onchange()
  ui.kontrolEt.click()
  assert.match(ui.puan.textContent,/Soru 1 doğru/)
  assert.equal([...kayit.values()][0],once)
  ui.tablo.onchange()
  ui.sorular.children[0].children[2].children[2].click()
  assert.match(ses.text,/A şıkkı, 4/)
  ui.json.value=JSON.stringify({sorular:[{no:1,kok:'x^2',siklar:['5','4']}]})
  ui.uygula.click()
  assert.equal(ui.kontrolEt.hidden,true)
  assert.equal(ui.puan.textContent,'')
  assert.match(ui.ozetBilgi.textContent,/0 soru için/)
  ui.tablo.checked=true
  ui.metin.value='1. Ne? A) Yıl  İl\n2025  İzmir\nB) Yok'
  ui.hazirla.click()
  const liste=ui.sorular.children[0].children[3].children[1]
  assert.equal(liste.role,'list')
  const [etiket,detay]=liste.children[0].children
  assert.equal(etiket.children[0]['aria-describedby'],detay.id)
  assert.equal(detay.children[0].tabIndex,0)
  assert.equal(detay.children[0].role,'region')
  let reddet
  navigator.clipboard={writeText:()=>new Promise((_,reject)=>{reddet=reject})}
  const pano=ui.istemAl.onclick()
  ui.metin.value='Yeni belge'
  ui.hazirla.click()
  reddet()
  await pano
  assert.equal(ui.sinavIstem.value,'')
  assert.equal(ui.sinavIstem.hidden,true)
  ui.metin.value=' '.repeat(5)
  ui.hazirla.click()
  assert.match(ui.temizlik.textContent,/sınav veya ders/)
  ui.metin.value='a'.repeat(200001)
  ui.hazirla.click()
  assert.match(ui.temizlik.textContent,/bölerek/)
  const son=sec(yavas)
  ui.sil.click()
  bitir()
  await son
  assert.notEqual(ui.metin.value,'Eski.')
  assert.equal(kayit.size,0)
})
