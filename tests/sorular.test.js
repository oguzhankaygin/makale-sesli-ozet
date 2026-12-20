import test from 'node:test'
import assert from 'node:assert/strict'
import {ayir,parcalar,sozlu,matematik,dogrula,disaAktar} from '../docs/lib/sorular.js'
import {pdfSayfaMetni,pdfSayfalariBirlestir,makaleDosyasiOku} from '../docs/lib/makale-dosya.js'
import {temizle} from '../docs/lib/temizle.js'

const tablo='Yıl\tNüfus\tArtış\n2020  83 milyon  %1\n2021  84 milyon  %2'
test('numara, öncül, şık biçimleri ve anahtar',()=>{
  const {bloklar,anahtar}=ayir('Ders\n1. Hangileri?\nI. Bir\nII. İki\nIII. Üç\nA) 2 B) 4 C) 6 D) 8 E) 10\n2) Kök\nA. bir\nB. iki\nSoru 3 Kök a) var b) yok\nS4. Kök (A) evet (B) hayır\nCevap anahtarı: 1-B 2-D 3-a 4-B')
  assert.deepEqual(bloklar.map(b=>b.no),[undefined,1,2,3,4])
  assert.deepEqual(bloklar[1].oncul,['Bir','İki','Üç'])
  assert.equal(bloklar[1].kok,'Hangileri?')
  assert.deepEqual(bloklar[1].siklar.map(s=>s.metin),['2','4','6','8','10'])
  assert.equal(bloklar[4].siklar[1].metin,'hayır')
  assert.deepEqual(anahtar,{1:'B',2:'D',3:'A',4:'B'})
})
test('düz metin ve eksik şıklar korunur',()=>{
  const s='1. Kök\nA) tek'
  assert.equal(ayir(s).bloklar[0].kok,s)
  assert.equal(ayir(tablo).bloklar[0].kok,tablo)
})
test('dosyadan tablo boşlukları ve tek başına soru numarası korunur',async()=>{
  const s='1.\n'+tablo+'\nA) 1 B) 2'
  const f=await makaleDosyasiOku(new File([s],'ders.txt'),{sinav:true})
  assert.equal(temizle(f.metin,{sinav:true}).metin,s)
  assert.equal(pdfSayfalariBirlestir([s],true),s)
  assert.equal(pdfSayfaMetni([0,100].map(x=>({str:'a',width:8,height:10,transform:[1,0,0,1,x,0]})),true),'a\ta')
})
test('tablo anlatımı kapatılabilir',()=>{
  assert.equal(sozlu(tablo),'Tablo, 3 sütun: Yıl, Nüfus, Artış. Satır 1: Yıl 2020, Nüfus 83 milyon, Artış %1. Satır 2: Yıl 2021, Nüfus 84 milyon, Artış %2.')
  assert.equal(sozlu(tablo,false),tablo)
  assert.equal(parcalar('Başlık\n'+tablo+'\nSon').length,3)
})
test('ses için matematik',()=>{
  assert.equal(matematik('x^2≤√π ≥ a/b ≠ 25%'),'x kare küçük eşit karekök pi büyük eşit a bölü b eşit değildir yüzde 25')
})
test('HTML ve Markdown, kaynak kodunu çalıştırmadan yapı ve simgeleri korur',()=>{
  const {bloklar}=ayir('1. <script> x^2\n'+tablo+'\nA) a B) b')
  const html=disaAktar(bloklar,true,true)
  for (const s of ['<h2>Soru 1</h2>','<ul><li>A) a','<table><caption>','<th scope="col">Yıl','&lt;script&gt; x^2']) assert.ok(html.includes(s))
  assert.doesNotMatch(html,/<script>/)
  assert.doesNotMatch(disaAktar(bloklar,false,true),/<table>/)
  assert.match(disaAktar(bloklar,true,false),/## Soru 1[\s\S]+\| Yıl \|[\s\S]+- A\) a/)
})
test('Claude JSON içinde her şık ve kök birebir kaynakta olmalı',()=>{
  const s={no:1,kok:'Nasıl?',siklar:['İyi','Kötü']}
  const sonuc=dogrula(JSON.stringify({sorular:[s,null,{...s,kok:'nasıl?'},{...s,siklar:['İyi','Başka']},{...s,siklar:[]}]}),'Nasıl? İyi Kötü')
  assert.equal(sonuc.atilan,4)
  assert.equal(sonuc.bloklar.length,1)
  assert.throws(()=>dogrula('{}',''))
  assert.throws(()=>dogrula('{',''))
})
test('kökten önceki öncüller yerinde kalır',()=>{
  const {bloklar,anahtar}=ayir('S1. I. Elma II. Armut\nHangisi?\na) I b) II\nCEVAP ANAHTARI: 1-B')
  assert.equal(anahtar[1],'B')
  assert.match(disaAktar(bloklar,true,true),/<ol type="I"><li>Elma<\/li><li>Armut<\/li><\/ol>\s*<p>Hangisi\?<\/p>/)
})
test('çelişki, yinelenen soru ve güvenli olmayan numara puanlanmaz',()=>{
  const s='1. Ne? A) a B) b\n'
  assert.deepEqual(ayir(s+'Cevap anahtarı: 1-A 1-B').anahtar,{})
  assert.deepEqual(ayir(s+s+'Cevap anahtarı: 1-A').anahtar,{})
  assert.equal(ayir('9'.repeat(500)+'. Ne? A) a B) b').bloklar[0].no,undefined)
  assert.equal(ayir('  '+s+'CEVAP\tANAHTARİ: 1-A').anahtar[1],'A')
})
test('kesir PDF kenarında korunur ve Unicode satırlar ayrılır',()=>{
  const sayfa='1. Hangisi?\nI. x\nII. y\nA) 2\nB)\n1/2'
  assert.equal(pdfSayfalariBirlestir([sayfa],true),sayfa)
  assert.equal(temizle('I\u0307l\u00a0\u00a0Yıl\u2028İzmir  2026',{sinav:true}).metin,'İl  Yıl\nİzmir  2026')
  assert.equal(matematik('x^2,5'),'x^2,5')
})
test('kesintili ve eksik öncüller yeniden numaralandırılmaz',()=>{
  for (const kok of ['II. İkinci\nHangisi?', 'I. İlk\nDevam\nII. Son\nHangisi?']) {
    const [b]=ayir('1. '+kok+'\nA) I B) II').bloklar
    assert.equal(b.kok,kok)
    assert.deepEqual(b.oncul,[])
  }
  assert.match(disaAktar(ayir('1. I. İlk II. Son\nHangisi? A) I B) II').bloklar,true,false),/- II\. Son/)
})
test('şık içindeki tablolar erişilebilir ve kaydırılabilir',()=>{
  const {bloklar}=ayir('1. Hangisi?\nA) '+tablo+'\nB) Yok')
  assert.match(disaAktar(bloklar,true,true),/<li>A\) <div tabindex="0" role="region" aria-label="Tablo"><table>/)
  assert.match(disaAktar(bloklar,true,false),/  \| Yıl \|/)
})
test('aşırı tablo tekrarı ve soru sayısı düz metne döner',()=>{
  const metin='Başlık'.repeat(2000)+'  Yıl\n'+'x  1\n'.repeat(1000)
  assert.equal(sozlu(metin),metin)
  assert.equal(ayir('1. a A) b B) c\n'.repeat(2001)).bloklar.length,1)
  assert.equal(ayir('').bloklar.length,0)
})
test('Claude yinelenen numara ve yarım Unicode karakterini reddeder',()=>{
  const s={no:1,kok:'🙂',siklar:['A','B']}
  assert.equal(dogrula(JSON.stringify({sorular:[s,s,{...s,no:2,kok:'\ud83d'}]}),'🙂 A B').atilan,2)
  assert.throws(()=>dogrula(' '.repeat(2000001),''),/çok uzun/)
  assert.throws(()=>dogrula(JSON.stringify({sorular:Array(2001).fill(s)}),''),/2.000 soru/)
})
test('ayrı satırdaki sayısal şık sayfa sırasıyla çakışsa bile korunur',()=>{
  const sayfalar=[1,2].map(n=>n+'. Hangisi?\nI. x\nII. y\nA) 2\nB)\n'+n)
  assert.equal(pdfSayfalariBirlestir(sayfalar,true),sayfalar.join('\n'))
})
