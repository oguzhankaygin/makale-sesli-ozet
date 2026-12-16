import {say} from './bolumler.js'
const durak = new Set(('the a an this these that those it its their they them we our you your he she his her is are was were have has had be been being will can could may would should did do does not no more than as at on in into for to by of and or but with from which who when where how about each all both also between after before during over through such other there then than so if out up only some one two ve ile veya ya da ama fakat bir bu şu o için de ki gibi daha en çok az ise hem her olan olarak aynı kadar göre ne nasıl sonra önce ancak değil olarak böyle hiçbir hiç bazı tüm diğer onun bunu bunun bu bir bu da var mı mi birer böylece üzere arasında tarafından').split(' '))

export function analiz(bolumler) {
  const kaynak = bolumler.filter(b=>b.tur==='kaynakca')
  const metin = bolumler.filter(b=>b.tur!=='kaynakca').map(b=>b.metin).join('\n')
  const adet = new Map()
  let onceki = '', son = 0
  function ekle(s) { adet.set(s,(adet.get(s)||0)+1) }
  for (const m of metin.matchAll(/\p{L}+/gu)) {
    const kelime = m[0].length<=40 ? m[0].toLocaleLowerCase('tr') : ''
    if (kelime.length<2 || durak.has(kelime) || durak.has(m[0].toLowerCase())) onceki=''
    else {
      ekle(kelime)
      if (onceki && /^ +$/.test(metin.slice(son,m.index))) ekle(onceki+' '+kelime)
      onceki=kelime
    }
    son=m.index+m[0].length
  }
  const sozcuk=say(metin)
  const kaynakca=kaynak.reduce((n,b)=>{
    const satirlar=b.metin.split('\n')
    const baslar=satirlar.filter(s=>/^(?:\[\d+\]|\d+[.)] )|\(\d{4}[a-z]?\)/.test(s))
    return n+(baslar.length || satirlar.length)
  },0)
  return {sozcuk,okuma:sozcuk/200,dinleme:sozcuk/140,kaynakca,
    terimler:[...adet].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]).slice(0,12),
    sekiller:[...new Set(metin.match(/(?<!\p{L})(?:figure|fig\.|table|şekil|tablo)\s*\d+[a-z]?/giu)||[])],
    atif:metin.match(/\[\d{1,3}\]|\([^()\n]{0,100},\s{0,5}(?:19|20)\d\d[a-z]?\)|\p{L}\.?\s{1,5}\((?:19|20)\d\d[a-z]?\)/gu)?.length||0}
}
