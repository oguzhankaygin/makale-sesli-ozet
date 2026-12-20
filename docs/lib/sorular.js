const harfler='ABCDE'
const roma=['I','II','III','IV','V']

function soruAyir(no,metin) {
  const isaretler=[...metin.matchAll(/(?<!\S)(?:\(([a-e])\)|([a-e])[.)])\s*/gi)]
  const siklar=isaretler.map((m,i)=>({
    harf:(m[1]||m[2]).toUpperCase(),
    metin:metin.slice(m.index+m[0].length,isaretler[i+1]?.index).trim()
  }))
  if (siklar.length<2 || siklar.some((s,i)=>!s.metin || s.harf!==harfler[i])) return null
  const oncul=[],kok=[]
  let onculYeri
  const ham=metin.slice(0,isaretler[0].index).trim()
  if (!ham) return null
  for (const satir of ham.split(/\n|(?<! ) +(?=(?:I{1,3}|IV|V)[.)] )/)) {
    const m=satir.match(/^(I{1,3}|IV|V)[.)]\s*(.+)$/)
    if (m) {
      onculYeri??=kok.length
      if (m[1]!==roma[oncul.length] || kok.length!==onculYeri)
        return {no,kok:ham,oncul:[],siklar}
      oncul.push(m[2])
    }
    else if (satir || !oncul.length) kok.push(satir)
  }
  const govde=kok.join('\n').trim()
  return govde ? {no,kok:govde,oncul,onculYeri,siklar} : {no,kok:ham,oncul:[],siklar}
}

// Öncüller, soru kökünün başında veya iki paragraf arasında da olabilir.
export function soruSirasi(b) {
  if (!b.oncul.length) return [b.kok]
  const satirlar=b.kok.split('\n')
  return [satirlar.slice(0,b.onculYeri).join('\n'),b.oncul,
    satirlar.slice(b.onculYeri).join('\n')].filter(Boolean)
}

export function ayir(metin) {
  metin=metin.replace(/\r\n?|[\u2028\u2029]/g,'\n')
  const anahtar={},bloklar=[],cakisma=new Set(),numaralar=new Set()
  const son=metin.match(/(?<!\S)cevap[ \t]+anahtar[ıiİ](?:[ \t]*:)?((?:\s*\d+\s*[-–:]\s*[a-e][,;]?)+)\s*$/iu)
  if (son && metin.slice(0,son.index).trim()) {
    for (const [,no,harf] of son[1].matchAll(/(\d+)\s*[-–:]\s*([a-e])/gi)) {
      const n=Number(no)
      if (!Number.isSafeInteger(n) || n<1) continue
      if (anahtar[n] && anahtar[n]!==harf.toUpperCase()) cakisma.add(n)
      anahtar[n]=harf.toUpperCase()
    }
    metin=metin.slice(0,son.index)
  }
  const baslar=[...metin.matchAll(/^[ \t]*(?:soru[ \t]*(\d+)[.):]?|s?(\d+)[.)])(?!\d)[ \t]*/gim)]
  function duz(s) {
    if (s.trim()) bloklar.push({kok:s.trim(),oncul:[],siklar:[]})
  }
  if (baslar.length>2000) {
    duz(metin)
    return {bloklar,anahtar}
  }
  duz(metin.slice(0,baslar[0]?.index))
  baslar.forEach((m,i)=>{
    const parca=metin.slice(m.index,baslar[i+1]?.index)
    const no=Number(m[1]||m[2])
    if (numaralar.has(no)) cakisma.add(no)
    numaralar.add(no)
    const soru=Number.isSafeInteger(no) && no>0 && soruAyir(no,parca.slice(m[0].length))
    if (soru) bloklar.push(soru)
    else duz(parca)
  })
  for (const no of cakisma) delete anahtar[no]
  return {bloklar,anahtar}
}

export function parcalar(metin,tablo=true) {
  if (!tablo) return [metin]
  const ham=metin.split('\n')
  const satirlar=ham.map(s=>s.trim().split(/\t+| {2,}/).map(v=>v.trim()).filter(Boolean))
  const sonuc=[]
  let bas=0, kalan=1_000_000
  for (let i=0;i<satirlar.length;i++) {
    const baslik=satirlar[i]
    if (baslik.length<2 || !/\p{L}/u.test(baslik.join(''))) continue
    let j=i+1
    while (satirlar[j]?.length===baslik.length) j++
    if (j===i+1) continue
    // Uzun başlıkların her satırda tekrarlanması ses kuyruğunu katlayabilir.
    const tekrar=ham[i].length*(j-i-1)
    if (tekrar>kalan || baslik.length>64 || (j-i)*baslik.length>20_000) { i=j-1; continue }
    kalan-=tekrar
    if (i>bas) sonuc.push(ham.slice(bas,i).join('\n'))
    sonuc.push({baslik,satirlar:satirlar.slice(i+1,j)})
    bas=j
    i=j-1
  }
  if (bas<satirlar.length) sonuc.push(ham.slice(bas).join('\n'))
  return sonuc
}

export function sozlu(metin,tablo=true) {
  return parcalar(metin,tablo).map(p=>typeof p==='string'?p:
    'Tablo, '+p.baslik.length+' sütun: '+p.baslik.join(', ')+'. '+
    p.satirlar.map((s,i)=>'Satır '+(i+1)+': '+s.map((v,k)=>p.baslik[k]+' '+v).join(', ')+'.').join(' ')
  ).join('\n')
}

const simgeler={'√':'karekök','≤':'küçük eşit','≥':'büyük eşit','≠':'eşit değildir','π':'pi','%':'yüzde'}
export function matematik(s) {
  return s.replace(/(?<!\d)(\d+(?:[.,]\d+)?)%/g,'% $1').replace(/\^2(?!\d|[.,]\d)/g,' kare ')
    .replace(/(?<![\p{L}\d])([\p{L}\d]+) *\/ *([\p{L}\d]+)/gu,'$1 bölü $2')
    .replace(/[√≤≥≠π%]/g,c=>' '+simgeler[c]+' ').replace(/ +/g,' ').trim()
}

export function dogrula(json,kaynak) {
  if (json.length>2_000_000) throw Error('JSON çok uzun. Yanıtı bölerek doğrula.')
  let veri
  try { veri=JSON.parse(json) } catch { throw Error('Geçerli JSON yapıştır.') }
  if (!Array.isArray(veri?.sorular)) throw Error('Sorular dizisi bulunamadı.')
  if (veri.sorular.length>2000) throw Error('Tek seferde en fazla 2.000 soru doğrulanabilir.')
  const kullanilan=new Set()
  const varMi=s=>typeof s==='string' && s.isWellFormed() && s.trim() && kaynak.includes(s)
  const bloklar=[]
  for (const s of veri.sorular) {
    if (!Number.isSafeInteger(s?.no) || s.no<1 || kullanilan.has(s.no) || !varMi(s.kok) || !Array.isArray(s.siklar) ||
        s.siklar.length<2 || s.siklar.length>5 || !s.siklar.every(varMi)) continue
    kullanilan.add(s.no)
    bloklar.push({no:s.no,kok:s.kok,oncul:[],siklar:s.siklar.map((metin,i)=>({harf:harfler[i],metin}))})
  }
  return {bloklar,atilan:veri.sorular.length-bloklar.length}
}

export const baslik=b=>b.no==null?'Düz metin':'Soru '+b.no
const kacir=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function disaAktar(bloklar,tablo,html) {
  const satirlar=[html?`<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Çalışma belgesi</title><style>body{font:1.3rem/1.65 system-ui;color:#111;background:white;max-width:64ch;margin:auto;padding:1rem;overflow-wrap:anywhere}div{overflow:auto}p,li{white-space:pre-wrap}table{border-collapse:collapse;width:100%}th,td{border:1px solid;padding:.3em}h2{border-top:2px solid}</style><main><h1>Çalışma belgesi</h1>`:'# Çalışma belgesi']
  const md=s=>kacir(s).replace(/[\\`*_{}[\]()#+.!|~-]/g,'\\$&')
  function yaz(s) {
    for (const p of parcalar(s,tablo)) {
      if (typeof p==='string') {
        satirlar.push(html?'<p>'+kacir(p).replaceAll('\n','<br>')+'</p>':md(p).replaceAll('\n','  \n'))
      } else if (html) {
        const hucreler=p.baslik.map(h=>'<th scope="col">'+kacir(h)+'</th>').join('')
        satirlar.push('<div tabindex="0" role="region" aria-label="Tablo"><table><caption>Tablo</caption><thead><tr>'+hucreler+'</tr></thead><tbody>'+
          p.satirlar.map(r=>'<tr>'+r.map(v=>'<td>'+kacir(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>')
      } else {
        const satir=r=>'| '+r.map(md).join(' | ')+' |'
        satirlar.push('Tablo', [satir(p.baslik),'|'+ ' --- |'.repeat(p.baslik.length),...p.satirlar.map(satir)].join('\n'))
      }
    }
  }
  for (const b of bloklar) {
    satirlar.push(html?'<h2>'+baslik(b)+'</h2>':'## '+baslik(b))
    for (const parca of soruSirasi(b)) {
      if (typeof parca==='string') yaz(parca)
      else satirlar.push(html?'<ol type="I">'+b.oncul.map(s=>'<li>'+kacir(s)+'</li>').join('')+'</ol>':
        b.oncul.map((s,i)=>'- '+roma[i]+'. '+md(s)).join('\n'))
    }
    if (b.siklar.length) {
      const bas=satirlar.length
      for (const s of b.siklar) {
        const etiket=s.harf+') '
        if (tablo && parcalar(s.metin).some(p=>typeof p!=='string')) {
          satirlar.push((html?'<li>':'- ')+etiket)
          const ilk=satirlar.length
          yaz(s.metin)
          if (html) satirlar.push('</li>')
          else for (let i=ilk;i<satirlar.length;i++) satirlar[i]=satirlar[i].replace(/^/gm,'  ')
        } else satirlar.push(html?'<li>'+etiket+kacir(s.metin)+'</li>':'- '+etiket+md(s.metin).replaceAll('\n','\n  '))
      }
      if (html) satirlar.push('<ul>'+satirlar.splice(bas).join('')+'</ul>')
    }
  }
  if (html) satirlar.push('</main></html>')
  return satirlar.join('\n\n')
}
