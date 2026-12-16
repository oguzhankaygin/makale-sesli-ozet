import {say} from './bolumler.js'
export function sure(dk) {
  const sn=Math.round(dk*60)
  return Math.floor(sn/60)+' dk '+sn%60+' sn'
}
export function plan(a,hiz=1) {
  return a.bolumler.map(b=>b.baslik+' — '+sure(say(b.anlatim)/140/hiz))
}
export function markdown(a,hiz=1) {
  const satir=['# '+a.baslik]
  for (const b of a.bolumler) {
    satir.push('## '+b.baslik,b.anlatim)
    if (b.sinav_noktalari.length)
      satir.push('### Sınav noktaları',b.sinav_noktalari.map(s=>'- '+s).join('\n'))
  }
  if (a.kavramlar.length) satir.push('## Kavram sözlüğü',...a.kavramlar.map(k=>
    '**'+k.terim+'**'+(k.ingilizce?' ('+k.ingilizce+')':'')+' — '+k.aciklama))
  satir.push('## Dinleme planı ('+hiz+'×)',plan(a,hiz).map(s=>'- '+s).join('\n'))
  return satir.join('\n\n')
}
