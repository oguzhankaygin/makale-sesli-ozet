import test from 'node:test'
import assert from 'node:assert/strict'
import {deflateRawSync} from 'node:zlib'
import {makaleDosyasiOku,pdfSayfaMetni,pdfSayfalariBirlestir,
  METIN_SINIRI,DOSYA_SINIRI,ACIK_SINIR} from '../docs/lib/makale-dosya.js'

function word(xml,yontem,acik=xml.length) {
  const ad=Buffer.from('word/document.xml')
  const veri=yontem===8 ? deflateRawSync(xml) : xml
  const yerel=Buffer.alloc(30),dizin=Buffer.alloc(46),son=Buffer.alloc(22)
  yerel.writeUInt32LE(0x04034b50)
  yerel.writeUInt16LE(yontem,8)
  yerel.writeUInt32LE(veri.length,18)
  yerel.writeUInt32LE(acik,22)
  yerel.writeUInt16LE(ad.length,26)
  dizin.writeUInt32LE(0x02014b50)
  yerel.copy(dizin,6,4,30)
  son.writeUInt32LE(0x06054b50)
  son.writeUInt16LE(1,8)
  son.writeUInt16LE(1,10)
  son.writeUInt32LE(dizin.length+ad.length,12)
  son.writeUInt32LE(yerel.length+ad.length+veri.length,16)
  return new File([yerel,ad,veri,dizin,ad,son],'a.docx')
}

test('Word sıkıştırmasız ve deflate, paragraflar ve XML karakterleri',async()=>{
  const xml=Buffer.from('<w:p><w:t>Özet</w:t></w:p><w:p><w:t>A &amp; B</w:t><w:br/><w:t>Son</w:t></w:p>')
  for (const yontem of [0,8])
    assert.equal((await makaleDosyasiOku(word(xml,yontem))).metin,'Özet\nA & B\nSon')
})

test('yanıltıcı boyutlu ZIP bombası ve bozuk arşiv reddedilir',async()=>{
  await assert.rejects(makaleDosyasiOku(word(Buffer.alloc(ACIK_SINIR+1),8,10)),/Word/)
  await assert.rejects(makaleDosyasiOku(new File(['bozuk'],'x.docx')),/Word/)
})

test('UTF-8, Unicode kesme, boyut ve dosya biçimi',async()=>{
  for (const ad of ['a.TXT','b.md']) {
    const sonuc=await makaleDosyasiOku(new File(['Özet\r\nİçerik'],ad))
    assert.equal(sonuc.metin,'Özet\nİçerik')
    assert.equal(sonuc.kisaltildi,false)
  }
  const tam='a'.repeat(METIN_SINIRI-1)+'😀'
  const sonuc=await makaleDosyasiOku(new File([tam+'b'],'a.md'))
  assert.equal(sonuc.kisaltildi,true)
  assert.equal(sonuc.metin,tam)
  await assert.rejects(makaleDosyasiOku({name:'a.txt',size:DOSYA_SINIRI+1}),/20 MB/)
  await assert.rejects(makaleDosyasiOku({name:'a.doc',type:'text/plain'}),/Eski .doc/)
  await assert.rejects(makaleDosyasiOku({name:'a.exe'}),/Yalnızca/)
})

const sayfa=satirlar=>pdfSayfaMetni(satirlar.map(str=>({str,hasEOL:true})))
test('PDF başlıkları, görsel satırlar ve tireleme',()=>{
  const basliklar=['Özet','Abstract','1. Giriş','2.1 Yöntem','Tablo 2.','Şekil 1.','Kaynakça','References']
  const ham=sayfa(['Bu çalış-','mada veri','toplandı.',...basliklar.flatMap(b=>[b,'Bir açıklama.'])])
  assert.equal(pdfSayfalariBirlestir([ham]),['Bu çalışmada veri toplandı.',...basliklar.flatMap(b=>[b,'Bir açıklama.'])].join('\n'))
})

test('PDF kenarları temizlenir, gövde ve kısa sayfalar korunur',()=>{
  const sayfalar=[1,2,3].map(i=>sayfa(['Dergi','Özet','Gövde satırı.', '123','Başka veri '+i+'.','Alt bilgi','Sayfa '+i]))
  const metin=pdfSayfalariBirlestir([...sayfalar,sayfa(['Dergi','45'])])
  assert.doesNotMatch(metin,/Alt bilgi|Sayfa/)
  assert.equal(metin.match(/Dergi/g).length,1)
  for (const s of ['123','Gövde satırı.','Özet']) assert.equal(metin.split('\n').filter(x=>x===s).length,3)
  assert.ok(metin.endsWith('\n45'))
})

function pdf(adet,metin) {
  const sayfalar=Array.from({length:adet},(_,i)=>(i+5)+' 0 R')
  const akis=metin ? 'BT /F1 12 Tf 10 50 Td (article text.) Tj ET' : ''
  const nesneler=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids ['+sayfalar.join(' ')+'] /Count '+adet+' >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length '+akis.length+' >>\nstream\n'+akis+'\nendstream',
    ...sayfalar.map(()=>'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 3 0 R >> >> /Contents 4 0 R >>')
  ]
  let veri='%PDF-1.4\n'
  const boyut=nesneler.length+1
  let tablo='xref\n0 '+boyut+'\n0000000000 65535 f \n'
  for (const [i,nesne] of nesneler.entries()) {
    tablo+=String(veri.length).padStart(10,'0')+' 00000 n \n'
    veri+=(i+1)+' 0 obj\n'+nesne+'\nendobj\n'
  }
  return new File([veri,tablo,'trailer\n<< /Root 1 0 R /Size '+boyut+' >>\nstartxref\n'+veri.length+'\n%%EOF'],'a.pdf')
}

test('yerel PDF.js ilk 60 sayfayı okur, metinsiz ve bozuk PDF’i bildirir',async()=>{
  const sonuc=await makaleDosyasiOku(pdf(61,true))
  assert.equal(sonuc.atlananSayfa,1)
  assert.equal(sonuc.metin.match(/article text/g).length,60)
  await assert.rejects(makaleDosyasiOku(pdf(1,false)),/taranmış/)
  await assert.rejects(makaleDosyasiOku(new File(['bozuk'],'a.pdf')),/PDF okunamadı/)
})

test('kenardaki yıl ve negatif değer korunur, sıralı sayfa numarası atılır', () => {
  const tek = pdfSayfalariBirlestir(['Bulgular\n2024\nkatılımcı sayısı arttı.\nOrtalama değişim\nşöyledir.\n-12']);
  assert.match(tek, /2024/);
  assert.match(tek, /-12/);
  const sayfalar = [1, 2, 3].map(no => `Gövde ${no} birinci satır.\nKontrol grubu\nikinci cümle burada.\nüçüncü cümle burada.\ndördüncü cümle burada.\nbeşinci cümle.\n${no + 4}`);
  const metin = pdfSayfalariBirlestir(sayfalar);
  assert.equal(metin.match(/Kontrol grubu/g)?.length, 3);
  assert.doesNotMatch(metin, /(^|\n)[567](\n|$)/);
});

test("iki sayfalık belgede sayfa numarasının yanındaki tekrar eden dergi satırı atılır", () => {
  const sayfa = no => `Gövde ${no} birinci.\nikinci satır.\nüçüncü satır.\ndördüncü satır.\nEğitim Dergisi, 2025\n${no}`;
  const metin = pdfSayfalariBirlestir([sayfa(1), sayfa(2)]);
  assert.doesNotMatch(metin, /Eğitim Dergisi/);
  assert.match(metin, /Gövde 2 birinci/);
});
