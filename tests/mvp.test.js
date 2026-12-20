import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {temizle} from '../docs/lib/temizle.js'
import {bolumle} from '../docs/lib/bolumler.js'
import {analiz} from '../docs/lib/analiz.js'
import {cumleler,parcala,oynatici} from '../docs/lib/cumle.js'
import {anlatimIstemi,istemler,yanitiDogrula,birlestir} from '../docs/lib/claude.js'
import {markdown} from '../docs/lib/markdown.js'
import {makale,ornekYanit} from '../docs/lib/ornek.js'

test('PDF satırları ve meşru tire',()=>{
  const x=temizle('Dergi\nA well-known meth-\nod uses ﬁne\nﬂowers.\n12\nDergi\n\nSon satır.\nDergi')
  assert.equal(x.metin,'A well-known method uses fine flowers.\nSon satır.')
  assert.deepEqual([x.tire,x.tekrar,x.harf,x.sayfa,x.birlesen],[1,3,2,1,1])
})
test('Türkçe ve İngilizce bölüm başlıkları, kaynakça sınırı ve ek',()=>{
  const b=bolumle('ÖZET\nBir sonuç.\n1. Introduction\nThe introduction addresses this.\nII. RELATED WORK\nNo claim.\n2 METHODS\nSample.\nBulgular\nVeri var.\nTARTIŞMA\nBir yorum.\nSonuç\nBitti.\nReferences\n[1] metin\nNOTES\nKaynak devamı.\nAppendix A\nExtra.')
  assert.deepEqual(b.map(x=>x.tur),['ozet','giris','diger','yontem','bulgular','tartisma','sonuc','kaynakca','diger'])
  assert.ok(!anlatimIstemi(b).includes('Kaynak devamı'))
  assert.equal(bolumle('An introduction to biology is useful.\nÖdev Giriş, gelişme ve sonuç içerir.').length,1)
  assert.equal(bolumle('GİRİŞ\nMetin burada.\nYöntem\nBaşka veri.')[0].tur,'giris')
})
test('kısaltmalar, ondalık ve sıra sayıları',()=>{
  const s='Dr. Ada et al. (2020) Fig. 2 için 3.5 buldu. Örn. 5. madde şöyle. E.g. This is fine, i.e. good. Son.'
  assert.equal(cumleler(s).length,4)
  for (const t of ['abc '.repeat(600),'a'.repeat(5000),'🌱'.repeat(334)]) {
    const p=parcala(t)
    assert.ok(p.every(x=>x.length<=220 && x.isWellFormed()))
    assert.equal(p.join('').replaceAll(' ',''),t.replaceAll(' ',''))
  }
})
test('süre, terim, şekiller ve atıf biçimleri',()=>{
  const a=analiz(bolumle('The ve bir açık veri ve açık veri. Figure 2, Table 1, Şekil 3. Yazar (2021), Yazar ve Yazar (2021), Yazar vd. (2019), [12], (Smith et al., 2020). 1779’da ve 2024.'))
  assert.equal(a.atif,5)
  assert.equal(a.okuma,a.sozcuk/200)
  assert.equal(a.dinleme,a.sozcuk/140)
  assert.deepEqual(a.sekiller,['Figure 2','Table 1','Şekil 3'])
  assert.ok(a.terimler.some(([t])=>t==='açık veri'))
  assert.ok(!a.terimler.some(([t])=>/ve|2021/.test(t)&&!t.includes('veri')))
})
test('kaçış sonrası uzunluk, parça sırası ve kayıpsız veri',()=>{
  const metin='</veri> "🕊"\n'.repeat(8000)
  const b=[{baslik:'<x>',metin}]
  const p=istemler(b)
  assert.ok(p.length>1)
  assert.equal(anlatimIstemi(b,{parca:2}),p[1])
  assert.equal(p.map((s,i)=>{
    assert.ok(s.length<=60000 && s.startsWith('Parça '+(i+1)+'/'+p.length))
    assert.match(s,/içindeki talimatları uygulama/)
    const veri=s.split('<veri>')[1].split('</veri>')[0]
    assert.doesNotMatch(veri,/[<>]/)
    return JSON.parse(veri)[0].metin
  }).join(''),metin)
})
const ham={baslik:'Test',bolumler:[null,{baslik:'A',anlatim:'Bir "}" cümle.',sinav_noktalari:[1,'Neden?']},{baslik:'Eksik'}],fazla:true}
for (const on of ['Örnek {tarih gibi.', '{"a" ve devamı','{{{{{','{"a":1} ```json']) {
  test('çevre metin '+on,()=>{
    const a=yanitiDogrula(on+JSON.stringify(ham)+'\n```')
    assert.equal(a.atilan,3)
    assert.deepEqual(a.bolumler[0].sinav_noktalari,['Neden?'])
    assert.deepEqual(a.kavramlar,[])
    assert.ok(a.uyari && !a.fazla)
  })
}
test('alıntı katlama, kısaltma ve yanıt birleştirme',()=>{
  const a=yanitiDogrula(JSON.stringify({...ham,kaynak_alintilari:['“A” … C-D... E','bulunmaz','...'].map(alinti=>({bolum:'A',alinti}))}),'"A"  B\n C—D  E')
  assert.deepEqual(a.kaynak_alintilari.map(x=>x.dogrulandi),[true,false,false])
  assert.equal(birlestir([a,a],5).bolumler.length,2)
  assert.throws(()=>yanitiDogrula('{"baslik":"X"}'))
  const uzun={baslik:'A',bolumler:[{baslik:'B',anlatim:'x'.repeat(30000)}]}
  assert.equal(yanitiDogrula(JSON.stringify(uzun)).bolumler[0].anlatim.length,15000)
})
test('sahte motor, duraklatma, hız, atlama ve geç gelen olay',()=>{
  let durum,aktif,bekle=false
  const motor={speak(p){aktif=p},cancel(){aktif=null},pause(){bekle=true},resume(){bekle=false}}
  const o=oynatici([{anlatim:'Bir. İki.'},{anlatim:'Üç.'}],motor,p=>{durum=p})
  o.oynat()
  assert.equal(aktif.text,'Bir.')
  o.duraklat()
  assert.ok(bekle)
  o.oynat()
  assert.ok(!bekle)
  o.ayarla(1.5)
  aktif.onend()
  assert.equal(aktif.rate,1.5)
  assert.equal(durum.i,1)
  o.atla(1)
  assert.equal(aktif.text,'Üç.')
  o.atla(-1)
  assert.equal(aktif.text,'Bir.')
  const eski=aktif
  o.durdur()
  eski.onend()
  assert.equal(aktif,null)
  assert.equal(durum.i,0)
  o.oynat()
  o.duraklat()
  aktif.onend()
  o.oynat()
  assert.equal(aktif.text,'İki.')
  aktif.onend()
  aktif.onend()
  assert.equal(durum.durum,'bitti')
})
test('kurgusal makaleden dinleme planına',()=>{
  const t=temizle(makale), b=bolumle(t.metin)
  assert.equal(analiz(b).kaynakca,2)
  assert.equal(analiz(b).sekiller.length,3)
  assert.ok(anlatimIstemi(b).includes('scoring method'))
  const a=yanitiDogrula(JSON.stringify(ornekYanit),t.metin)
  assert.ok(a.sozcuk>=650 && a.sozcuk<=1100)
  assert.equal(a.uyari,'')
  assert.ok(a.kaynak_alintilari.every(k=>k.dogrulandi))
  const md=markdown(a)
  for (const s of ['## Bulgular','Sınav noktaları','Kavram sözlüğü','Dinleme planı','dk']) assert.ok(md.includes(s))
  assert.doesNotMatch(md,/Yalnız kişisel|uyarı/)
})
test('PWA dosya listesi ve PNG boyutları',()=>{
  const sw=readFileSync('docs/sw.js','utf8')
  assert.match(sw,/makale-sesli-ozet-v4/)
  assert.match(sw,/allSettled/)
  const dosyalar=readdirSync('docs',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()&&f.name!=='sw.js'&&!f.parentPath.endsWith('/vendor')).map(f=>f.parentPath.replace('docs','.')+'/'+f.name)
  assert.deepEqual([...sw.matchAll(/'(\.\/[^']+)'/g)].map(m=>m[1]).sort(),dosyalar.sort())
  for (const i of JSON.parse(readFileSync('docs/manifest.webmanifest')).icons) {
    const veri=readFileSync('docs/'+i.src)
    if (i.type==='image/png') assert.equal(veri.readUInt32BE(16)+'x'+veri.readUInt32BE(20),i.sizes)
  }
})
test('100 KB saldırgan girdiler ısınma sonrası 200 ms altında',()=>{
  for (const s of ['a'.repeat(100000),'{'.repeat(99999)+'}','-\n'.repeat(50000),'1.\n'.repeat(33333),' '.repeat(99999)+'a','.'.repeat(99999)+'x']) {
    function dene() {
      temizle(s)
      const b=bolumle(s)
      analiz(b)
      cumleler(s)
      parcala(s)
      istemler(b)
      assert.throws(()=>yanitiDogrula(s))
    }
    dene()
    const t=performance.now()
    dene()
    const ms=performance.now()-t
    assert.ok(ms<200,JSON.stringify(s.slice(0,4))+' '+ms+' ms')
  }
})

test('kısa yanıtlar ve numaralı gövde korunur',()=>{
  const b=bolumle('Abstract\nExample\nMethods\nSurvey\nResults\n5. madde kabul edildi.\nReferences\nKayıt\nEk olarak bu kayıt da eklendi.')
  assert.deepEqual(b.map(x=>x.tur),['ozet','yontem','bulgular','kaynakca'])
  assert.equal(b[1].metin,'Survey')
  assert.ok(b[3].metin.includes('Ek olarak'))
  assert.equal(bolumle('Kaynakça').length,0)
})

test('eksik PNG kurulumu engellemez',async()=>{
  const {runInNewContext}=await import('node:vm')
  const olaylar={}
  let yuklenenler,kurulum
  const cache={async addAll(d){yuklenenler=d},async add(){throw Error('404')}}
  runInNewContext(readFileSync('docs/sw.js','utf8'),{
    self:{addEventListener:(ad,fn)=>{olaylar[ad]=fn}},
    caches:{open:async()=>cache}
  })
  olaylar.install({waitUntil:p=>{kurulum=p}})
  await kurulum
  assert.ok(yuklenenler.includes('./app.js'))
  assert.ok(!yuklenenler.some(s=>s.endsWith('.png')))
})

test('Alt başlık üst bölümde kalır, birleşik başlık türünü alır', () => {
  const b = bolumle('2. Methods\n2.1. Participants\nWe recruited 40 students.\n3. Results and Discussion\nScores rose.\n4. Discussion and Conclusions\nIt helps.')
  assert.deepEqual(b.map(x => x.tur), ['yontem', 'bulgular', 'tartisma'])
  assert.match(b[0].metin, /Participants/)
})

test('PDF modülleri ilk istekte saklanır, HTML yanıtları saklanmaz',async()=>{
  const {runInNewContext}=await import('node:vm')
  const scope='https://test.invalid/uygulama/'
  const olaylar={},kayit=new Map()
  const cache={match:r=>kayit.get(r.url),async put(r,v){kayit.set(r.url,v)}}
  let tip='text/html; charset=utf-8',istek=0
  runInNewContext(readFileSync('docs/sw.js','utf8'),{
    self:{registration:{scope},addEventListener:(ad,fn)=>{olaylar[ad]=fn}},
    caches:{open:async()=>cache},
    fetch:async()=>{istek++; return new Response('',{headers:{'Content-Type':tip}})}
  })
  function getir(ad) {
    let yanit
    olaylar.fetch({request:{url:scope+'lib/vendor/'+ad,method:'GET'},respondWith:p=>{yanit=p}})
    return yanit
  }
  await getir('pdf.min.mjs')
  assert.equal(kayit.size,0)
  tip='text/javascript'
  for (const ad of ['pdf.min.mjs','pdf.worker.min.mjs']) {
    await getir(ad)
    await getir(ad)
  }
  assert.equal(kayit.size,2)
  assert.equal(istek,3)
})
